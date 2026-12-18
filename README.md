# StockWise – Inventory Management System

StockWise is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) Inventory Management System built with Vite and Mongoose 9. It provides product catalog management, transactional multi-item sales processing, auditable stock-in and physical adjustment workflows, in-app low-stock alerts, and operational reporting.

---

## Core Features

1. **Dashboard (`/`)**
   - Live KPIs from MongoDB (`totalProducts`, `totalAvailableStock`, `inventoryValue` in INR, `totalSalesRevenue` in INR, `totalSales`, `lowStockCount`).
   - Low-stock alert preview and recent inventory activity feed (latest 10 movements).

2. **Product Management (`/products`)**
   - Create, read, update, and soft-delete products (`isActive: false`).
   - Search by product name or SKU, including URL-synchronized search from the top Navbar, and filter by category.
   - Unique uppercase SKU enforcement and server-side protection against direct stock `quantity` or `isActive` modification through Product endpoints.

3. **Sales Management (`/sales`)**
   - Multi-item cart with positive-integer quantity and available-stock validation.
   - Server-authoritative pricing using `Product.price`, server-computed line totals and grand total, atomic stock deduction, and MongoDB transaction rollback on insufficient stock.
   - Paginated sales history with a detailed line-item receipt modal.

4. **Inventory Management (`/inventory`)**
   - Active inventory overview with `In Stock`, `Low Stock`, and `Out of Stock` status badges.
   - Transactional **Stock In** (`STOCK_IN`) and **Stock Adjustment** (`ADJUSTMENT`) workflows with `previousQuantity` and `newQuantity` tracking.
   - Paginated movement history filterable by product and movement type (`STOCK_IN`, `STOCK_OUT`, `SALE`, `ADJUSTMENT`).

5. **Low-Stock Alerts (`/alerts`)**
   - In-app restock monitor distinguishing `Out of Stock` (zero quantity) and `Low Stock` (quantity less than or equal to `minStockLevel`) products.
   - Search, refresh, and direct navigation to Inventory Management.

6. **Reports & Analytics (`/reports`)**
   - Business Overview, Sales Report, and Current vs. Historical Inventory Report.
   - Data-driven horizontal bar charts for sales revenue by date, movements by type, and current stock by product.

7. **Workspace Information (`/settings`)**
   - Read-only system overview displaying application metadata, technology stack, and main modules.

---

## Technology Stack

- **Frontend:** React 18, Vite 6, JavaScript (JSX), HTML5, CSS3, Axios, React Router DOM 7.
- **Backend:** Node.js, Express 4, REST API (CommonJS).
- **Database:** MongoDB Atlas / MongoDB with Mongoose 9.

---

## Project Folder Structure

```text
stockwise-inventory-management/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── dashboardController.js
│   │   ├── inventoryController.js
│   │   ├── productController.js
│   │   └── saleController.js
│   ├── middleware/
│   │   ├── errorMiddleware.js
│   │   └── validateRequest.js
│   ├── models/
│   │   ├── InventoryMovement.js
│   │   ├── Product.js
│   │   └── Sale.js
│   ├── routes/
│   │   ├── dashboardRoutes.js
│   │   ├── inventoryRoutes.js
│   │   ├── productRoutes.js
│   │   └── saleRoutes.js
│   ├── utils/
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   │   ├── Navbar.jsx
│   │   │   │   └── Sidebar.jsx
│   │   │   ├── dashboard/
│   │   │   └── products/
│   │   │       └── ProductForm.jsx
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   │   ├── Alerts.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Inventory.jsx
│   │   │   ├── Products.jsx
│   │   │   ├── Reports.jsx
│   │   │   ├── Sales.jsx
│   │   │   └── Settings.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   ├── dashboardService.js
│   │   │   ├── inventoryService.js
│   │   │   ├── productService.js
│   │   │   └── saleService.js
│   │   ├── utils/
│   │   │   └── formatters.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
├── docs/
│   ├── api-documentation.md
│   ├── architecture.md
│   ├── codezero-usage.md
│   └── test-cases.md
├── screenshots/
│   ├── dashboard.png
│   ├── products.png
│   ├── sales.png
│   ├── inventory.png
│   ├── alerts.png
│   ├── reports.png
│   └── settings.png
├── frontend-reliability-review.md
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js:** `v20.19.0` or later (developed and verified on `v22.14.0`).
- **npm:** Version `10.x`.
- **MongoDB:** MongoDB Atlas cluster or a local MongoDB replica set. A replica-set-capable deployment is required for multi-document transactions.

---

## Installation & Setup

### 1. Install Backend Dependencies

```bash
cd backend
npm install
```

### 2. Configure Backend Environment

Copy `backend/.env.example` to `backend/.env` and configure your own values:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=<your-mongodb-connection-string>
CLIENT_URL=http://localhost:5173
```

Never commit `.env` files or real credentials to Git.

### 3. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 4. Configure Frontend Environment

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## Running the Application

### Start the Backend Server

From the project root:

```bash
cd backend
npm run dev
```

The Express API connects to MongoDB before starting the server.

Default API URL: `http://localhost:5000`

Verify the backend health using:

```text
GET http://localhost:5000/api/health
```

### Start the Frontend Development Server

Open another terminal from the project root:

```bash
cd frontend
npm run dev
```

Open the local URL printed by Vite. The default is:

```text
http://localhost:5173
```

### Build the Frontend for Production

```bash
cd frontend
npm run build
```

---

## API Overview

| Module | Method & Endpoint | Purpose |
|---|---|---|
| Health | `GET /api/health` | API and MongoDB connection status |
| Products | `POST /api/products` | Create an active product with quantity initialized to zero |
| Products | `GET /api/products` | List active products with search and category filters |
| Products | `GET /api/products/:id` | Get one active product |
| Products | `PUT /api/products/:id` | Update product details; quantity and isActive changes are rejected |
| Products | `DELETE /api/products/:id` | Soft-delete an active product |
| Sales | `POST /api/sales` | Record a transactional sale and decrement stock |
| Sales | `GET /api/sales` | Paginated sales history |
| Inventory | `POST /api/inventory/stock-in` | Transactional stock addition |
| Inventory | `POST /api/inventory/adjustment` | Transactional physical stock adjustment |
| Inventory | `GET /api/inventory/history` | Paginated inventory movement history |
| Dashboard | `GET /api/dashboard/stats` | Aggregated catalog, stock, and sales KPIs |
| Dashboard | `GET /api/dashboard/low-stock` | Active products with quantity less than or equal to minimum stock level |
| Dashboard | `GET /api/dashboard/recent-activity` | Latest 10 inventory movement records |

For complete request and response schemas, parameters, and validation rules, see [API Documentation](docs/api-documentation.md).

---

## Main Frontend Routes

| Route | Module |
|---|---|
| `/` | Dashboard |
| `/products` | Product Management |
| `/sales` | Sales Management & History |
| `/inventory` | Inventory Overview, Stock-In, Adjustments & History |
| `/alerts` | Low-Stock Alerts |
| `/reports` | Reports & Visual Analytics |
| `/settings` | Read-Only Workspace Information |

The Products page supports the `?search=` query parameter.

---

## Security & Data Consistency

- **Environment Security:** Actual `.env` files are excluded through `.gitignore`. Environment variables are loaded through `dotenv`.
- **CORS Configuration:** The backend uses `CLIENT_URL` for production CORS configuration. Localhost and 127.0.0.1 development origins are allowed only outside production.
- **Stock Integrity:** Product creation and update endpoints reject client-supplied `quantity` and `isActive` fields. Stock changes are handled through Sales and Inventory APIs.
- **Auditable Inventory:** Stock operations create corresponding `InventoryMovement` records.
- **Overselling Prevention:** Sales use MongoDB transactions, atomic conditional stock updates, and server-computed pricing. Multi-item inventory movement creation uses ordered insertion within the transaction.
- **Error Handling:** The backend handles validation, duplicate-key, cast, and other API errors with appropriate HTTP status codes.

### Future Enhancements

The following features are outside the current project scope:

- User authentication and role-based access control (RBAC).
- Automated external email and SMS notifications.
- Additional reporting and analytics capabilities.

---

## Documentation

- [System Architecture](docs/architecture.md)
- [API Documentation](docs/api-documentation.md)
- [Test Cases & Verification Record](docs/test-cases.md)
- [CodeZero Usage Documentation](docs/codezero-usage.md)
- [Frontend Reliability Review](frontend-reliability-review.md)

---

## Application Screenshots

The following screenshots were captured from the running StockWise application.

| Module | Screenshot |
|---|---|
| Dashboard | [View Dashboard](screenshots/dashboard.png) |
| Product Management | [View Products](screenshots/products.png) |
| Sales Management | [View Sales](screenshots/sales.png) |
| Inventory Management | [View Inventory](screenshots/inventory.png) |
| Low-Stock Alerts | [View Alerts](screenshots/alerts.png) |
| Reports & Analytics | [View Reports](screenshots/reports.png) |
| Workspace Information | [View Settings](screenshots/settings.png) |

---

## Project Status

StockWise includes the seven application modules described above, with backend APIs, MongoDB integration, frontend interfaces, documentation, and recorded verification results.

See `docs/test-cases.md` for the detailed test execution record and `docs/codezero-usage.md` for the CodeZero-assisted review history.