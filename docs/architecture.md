# StockWise – System Architecture

## 1. Overview

StockWise is a three-tier MERN (MongoDB, Express.js, React.js, Node.js) Inventory Management System designed to maintain accurate, auditable stock levels across product catalog management, multi-item sales processing, manual stock adjustments, in-app restock alerts, and operational reporting.

---

## 2. High-Level Request / Response Flow

```text
+-------------------------------------------------------+
|             React 18 + Vite 6 Frontend                |
|  - AppShell (Sidebar, Navbar, React Router 7 Routes)  |
|  - Pages: Dashboard, Products, Sales, Inventory,      |
|           Alerts, Reports, Settings                   |
|  - Services: api.js (Axios + error interceptor)       |
|              dashboardService, productService,        |
|              saleService, inventoryService            |
+---------------------------+---------------------------+
                            | HTTP / JSON (CORS-checked)
                            v
+-------------------------------------------------------+
|          Node.js + Express 4 REST API (CommonJS)      |
|  - app.js: CORS, express.json(), /api/health, routers |
|  - routes/: /api/products, /api/sales,                |
|             /api/inventory, /api/dashboard            |
|  - controllers/: validation, business rules,          |
|                  Mongoose transactions                |
|  - middleware/errorMiddleware.js: notFound &          |
|                  centralized errorHandler             |
+---------------------------+---------------------------+
                            | Mongoose 9 ODM
                            v
+-------------------------------------------------------+
|               MongoDB Atlas Database                  |
|  Collections: products, sales, inventorymovements     |
+-------------------------------------------------------+
```

---

## 3. Implemented Backend Architecture (`backend/`)

- **`server.js`:** Loads `.env` via `dotenv`, runs `connectDB()` (`config/db.js`) before calling `app.listen(PORT)`, and handles `SIGINT`/`SIGTERM` shutdown.
- **`app.js`:** Configures CORS (`CLIENT_URL`, plus `localhost`/`127.0.0.1` ports when `NODE_ENV !== 'production'`), `express.json()`, `GET /api/health` (returning Mongoose `readyState`), mounts the 4 API routers, and registers `notFound` and `errorHandler` last.
- **`config/db.js`:** Validates `MONGO_URI` and connects to MongoDB via `mongoose.connect(...)`.
- **`middleware/errorMiddleware.js`:** Normalizes JSON parse failures (`400`), `CastError` (`400`), duplicate key `11000` (`409`), Mongoose `ValidationError` (`400`), and custom status codes into `{ success: false, message, errors? }` (stack traces included only when `NODE_ENV === 'development'`).
- **`middleware/validateRequest.js`:** Reusable `express-validator` helper (available in middleware; current routes validate inside controllers and Mongoose schemas).

---

## 4. Database Schemas (Actual Implementation)

### 4.1 `Product` (`backend/models/Product.js`)
| Field | Type | Constraints / Defaults |
|---|---|---|
| `name` | `String` | Required, trimmed |
| `sku` | `String` | Required, trimmed, uppercase, unique index (`{ sku: 1 }`) |
| `description` | `String` | Optional, trimmed |
| `category` | `String` | Required, trimmed |
| `price` | `Number` | Required, `min: 0` (selling price) |
| `costPrice` | `Number` | Required, `min: 0` |
| `quantity` | `Number` | Default `0`, non-negative integer (`min: 0`) |
| `minStockLevel` | `Number` | Default `5`, non-negative integer (`min: 0`) |
| `unit` | `String` | Default `'piece'`, lowercase, trimmed, enum: `piece`, `kg`, `gram`, `litre`, `ml`, `box`, `pack` |
| `isActive` | `Boolean` | Default `true` |
| `createdAt` / `updatedAt` | `Date` | Mongoose `{ timestamps: true }` |

### 4.2 `Sale` (`backend/models/Sale.js`)
| Field | Type | Constraints / Defaults |
|---|---|---|
| `items` | `[saleItemSchema]` | Required, non-empty array (`length >= 1`) |
| `items[].product` | `ObjectId` (`Product`) | Required |
| `items[].productName` | `String` | Required, trimmed snapshot |
| `items[].sku` | `String` | Required, trimmed, uppercase snapshot |
| `items[].quantity` | `Number` | Required, positive integer (`min: 1`) |
| `items[].unitPrice` | `Number` | Required, `min: 0` (server snapshot of `Product.price`) |
| `items[].lineTotal` | `Number` | Required, `min: 0` (`quantity * unitPrice`) |
| `totalAmount` | `Number` | Required, `min: 0` (sum of `lineTotal`) |
| `createdAt` / `updatedAt` | `Date` | Mongoose `{ timestamps: true }` |

Indexes: `{ createdAt: -1 }`, `{ 'items.product': 1 }`.

### 4.3 `InventoryMovement` (`backend/models/InventoryMovement.js`)
| Field | Type | Constraints / Defaults |
|---|---|---|
| `product` | `ObjectId` (`Product`) | Required |
| `movementType` | `String` | Required, uppercase, trimmed, enum: `STOCK_IN`, `STOCK_OUT`, `SALE`, `ADJUSTMENT` |
| `quantity` | `Number` | Required, positive integer (`min: 1`, magnitude of change) |
| `previousQuantity` | `Number` | Required, non-negative integer (`min: 0`) |
| `newQuantity` | `Number` | Required, non-negative integer (`min: 0`) |
| `reason` | `String` | Optional, trimmed |
| `sale` | `ObjectId` (`Sale`) | Optional reference linking `SALE` movements to a `Sale` |
| `createdAt` / `updatedAt` | `Date` | Mongoose `{ timestamps: true }` |

Indexes: `{ product: 1, createdAt: -1 }`, `{ movementType: 1, createdAt: -1 }`, `{ createdAt: -1 }`.

---

## 5. Core Operational Flows

### 5.1 Soft-Delete & Product API Protection (`productController.js`)
- `POST /api/products` rejects client-supplied `quantity` or `isActive` (`400`) and forces `quantity: 0`, `isActive: true`.
- `PUT /api/products/:id` rejects `quantity` and `isActive` (`400`), strips `_id`/`createdAt`/`updatedAt`, runs Mongoose validators, and only matches `{ _id, isActive: true }` (`404` for inactive products).
- `GET /api/products` and `GET /api/products/:id` only return `isActive: true` products (`404` for inactive IDs).
- `DELETE /api/products/:id` sets `isActive: false` on active products (`200`), returning `404` if missing or already inactive while preserving historical `Sale` and `InventoryMovement` documents.

### 5.2 Sales Transaction & Atomic Stock Update Flow (`saleController.js`)
1. Validates `req.body.items` as a non-empty array of unique 24-hex `Product` ObjectIds and positive-integer quantities (`400` on invalid/duplicate inputs).
2. Starts a Mongoose session and transaction (`mongoose.startSession()`, `session.startTransaction()`).
3. Loads requested products inside `session`, verifying each exists, `isActive: true` (`404` otherwise), and `quantity >= requested` (`400` otherwise).
4. Computes `unitPrice = product.price`, `lineTotal`, and `totalAmount` strictly on the server (ignoring any client-supplied prices).
5. Atomically decrements each product using:
   ```js
   Product.findOneAndUpdate(
     { _id: product._id, isActive: true, quantity: { $gte: item.quantity } },
     { $inc: { quantity: -item.quantity } },
     { returnDocument: 'after', session }
   )
   ```
   Aborting with `409` if any update returns `null`.
6. Saves `Sale` (`{ session }`) and inserts all `SALE` `InventoryMovement` documents via `InventoryMovement.create(movementDocs, { session, ordered: true })`.
7. Commits on full success, aborts on any error, and always closes `session.endSession()` in `finally`.

### 5.3 Inventory Stock-In & Adjustment Flow (`inventoryController.js`)
- **`POST /api/inventory/stock-in`:** Validates `productId` and positive-integer `quantity`, runs inside a transaction, atomically increments stock via `$inc`, records a `STOCK_IN` `InventoryMovement` with `previousQuantity` and `newQuantity`, and commits.
- **`POST /api/inventory/adjustment`:** Validates `productId`, non-negative integer `newQuantity`, and required non-empty `reason`; rejects unchanged quantity (`400`); atomically sets `quantity: newQuantity` guarded by `{ _id, isActive: true, quantity: previousQuantity }` (`409` on concurrent change); and records an `ADJUSTMENT` `InventoryMovement` with `quantity: Math.abs(newQuantity - previousQuantity)`.

### 5.4 Dashboard & Reporting Flow (`dashboardController.js`)
- **`GET /api/dashboard/stats`:** Runs concurrent MongoDB aggregations on active `Product` documents (`totalProducts`, `totalAvailableStock`, `inventoryValue = sum(quantity * costPrice)`, `lowStockCount`) and `Sale` documents (`totalSalesRevenue`, `totalSales`).
- **`GET /api/dashboard/low-stock`:** Queries `{ isActive: true, $expr: { $lte: ['$quantity', '$minStockLevel'] } }`, sorted lowest quantity first.
- **`GET /api/dashboard/recent-activity`:** Queries the latest 10 `InventoryMovement` records sorted by `{ createdAt: -1 }` with populated `product` (`name`, `sku`, `unit`).

---

## 6. Implemented Frontend Architecture (`frontend/src/`)

- **`App.jsx` & Layout:** `AppShell` coordinates `Sidebar`, `Navbar` (URL-synchronized `/products?search=...` search and `/alerts` bell button), and React Router routes (`/`, `/products`, `/sales`, `/inventory`, `/alerts`, `/reports`, `/settings`).
- **Pages:**
  - `Dashboard.jsx` — KPI cards, low-stock table, recent activity table, and placeholder for dedicated historical chart endpoints.
  - `Products.jsx` + `components/products/ProductForm.jsx` — Catalog CRUD, URL-synced search, category filter, and soft-delete modal without any `quantity` input.
  - `Sales.jsx` — Multi-item cart, server-authoritative submission, paginated sales history, and receipt details modal.
  - `Inventory.jsx` — Active inventory overview (`In Stock` / `Low Stock` / `Out of Stock`), Stock-In form, Stock Adjustment form, and filtered/paginated movement history.
  - `Alerts.jsx` — In-app low-stock and out-of-stock alert monitor with search and Inventory links.
  - `Reports.jsx` — Business overview, sales report, current vs. historical inventory report, and client-rendered bar charts from live API data.
  - `Settings.jsx` — Read-only Workspace Information page.
- **Services & Utilities:** `services/api.js` (Axios instance with `VITE_API_BASE_URL` and error normalization), domain service modules (`dashboardService.js`, `productService.js`, `saleService.js`, `inventoryService.js`), and `utils/formatters.js` (`en-IN` INR currency, number, and date-time formatters).
