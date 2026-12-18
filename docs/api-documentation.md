# StockWise – REST API Documentation

**Base URL (Development):** `http://localhost:5000/api`  
**Content-Type:** `application/json`

All error responses follow the centralized error format from `backend/middleware/errorMiddleware.js` and controllers:

```json
{
  "success": false,
  "message": "Human-readable error description",
  "errors": [
    { "field": "fieldName", "message": "Field-specific validation message" }
  ]
}
```
*(Note: `errors` is included when field-level details are available; `stack` is included only when `NODE_ENV=development`.)*

---

## 1. Health Check

### `GET /api/health`
Verifies Express API availability and Mongoose connection state.

- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "status": "ok",
    "service": "stockwise-backend",
    "database": "connected",
    "timestamp": "2026-12-18T03:33:33.916Z"
  }
  ```

---

## 2. Products (`/api/products`)

Handled by `backend/routes/productRoutes.js` and `backend/controllers/productController.js`.

### 2.1 `POST /api/products`
Creates a new active product. Initial `quantity` is locked to `0` and `isActive` is locked to `true`.

- **Request Body:**
  | Field | Type | Required | Rules |
  |---|---|---|---|
  | `name` | String | Yes | Trimmed |
  | `sku` | String | Yes | Trimmed, converted to uppercase, unique |
  | `category` | String | Yes | Trimmed |
  | `price` | Number | Yes | `>= 0` |
  | `costPrice` | Number | Yes | `>= 0` |
  | `description` | String | No | Trimmed |
  | `minStockLevel` | Number | No | Non-negative integer, defaults to `5` |
  | `unit` | String | No | One of `piece`, `kg`, `gram`, `litre`, `ml`, `box`, `pack` (default `piece`) |

- **Rejected Fields:** Supplying `quantity` or `isActive` returns `400 Bad Request`.
- **Success (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Product created successfully.",
    "data": {
      "_id": "6b240b09dc0bd71838905178",
      "name": "USB Keyboard",
      "sku": "SW-KEYBOARD-001",
      "description": "Standard USB keyboard",
      "category": "Electronics",
      "price": 599,
      "costPrice": 350,
      "quantity": 0,
      "minStockLevel": 5,
      "unit": "piece",
      "isActive": true,
      "createdAt": "2026-12-17T16:17:13.378Z",
      "updatedAt": "2026-12-17T16:17:13.378Z"
    }
  }
  ```
- **Error Status Codes:**
  - `400`: Mongoose validation error or restricted field (`quantity` / `isActive`) supplied.
  - `409`: Duplicate `sku` (`11000`).

### 2.2 `GET /api/products`
Lists all active (`isActive: true`) products sorted newest first (`createdAt: -1`).

- **Query Parameters:**
  - `search` (optional String): Case-insensitive regex match on `name` or `sku` (regex metacharacters escaped).
  - `category` (optional String): Case-insensitive exact match on `category`.
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Products retrieved successfully.",
    "data": [ /* Product objects */ ]
  }
  ```

### 2.3 `GET /api/products/:id`
Fetches a single active product (`isActive: true`) by ObjectId.

- **Success (`200 OK`):** `{ "success": true, "message": "Product retrieved successfully.", "data": { /* Product */ } }`
- **Error Status Codes:**
  - `400`: Invalid ObjectId (`CastError`).
  - `404`: Product not found or inactive.

### 2.4 `PUT /api/products/:id`
Updates allowed details on an active (`isActive: true`) product using Mongoose validators.

- **Request Body:** Any subset of `name`, `sku`, `description`, `category`, `price`, `costPrice`, `minStockLevel`, `unit`. (`_id`, `createdAt`, `updatedAt` are ignored; `quantity` and `isActive` are rejected.)
- **Success (`200 OK`):** `{ "success": true, "message": "Product updated successfully.", "data": { /* Updated Product */ } }`
- **Error Status Codes:**
  - `400`: Validation failure, restricted field (`quantity` / `isActive`) supplied, no valid fields provided, or invalid ObjectId.
  - `404`: Product not found or inactive.
  - `409`: Duplicate `sku`.

### 2.5 `DELETE /api/products/:id`
Soft-deletes an active product by setting `isActive: false`. Historical sales and inventory movements remain intact.

- **Success (`200 OK`):** `{ "success": true, "message": "Product deleted successfully.", "data": { /* Product with isActive: false */ } }`
- **Error Status Codes:**
  - `400`: Invalid ObjectId.
  - `404`: Product not found or already inactive (`"Product not found or already inactive."`).

---

## 3. Sales (`/api/sales`)

Handled by `backend/routes/saleRoutes.js` and `backend/controllers/saleController.js`.

### 3.1 `POST /api/sales`
Records a single- or multi-item sale atomically inside a MongoDB transaction. Unit prices and totals are computed strictly on the server from `Product.price`. Deducts stock via atomic `$gte` conditional updates and creates `SALE` `InventoryMovement` documents (`ordered: true`).

- **Request Body:**
  ```json
  {
    "items": [
      { "product": "6b240b09dc0bd71838905178", "quantity": 2 }
    ]
  }
  ```
- **Validation Rules:**
  - `items` must be a non-empty array.
  - Each `item.product` must be a valid 24-hex ObjectId; duplicate product IDs in the same request are rejected.
  - Each `item.quantity` must be a positive integer (`>= 1`).
- **Success (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Sale recorded successfully.",
    "data": {
      "_id": "6b240b61dc0bd71838905179",
      "items": [
        {
          "product": "6b240b09dc0bd71838905178",
          "productName": "USB Keyboard",
          "sku": "SW-KEYBOARD-001",
          "quantity": 2,
          "unitPrice": 599,
          "lineTotal": 1198
        }
      ],
      "totalAmount": 1198,
      "createdAt": "2026-12-17T16:18:41.970Z",
      "updatedAt": "2026-12-17T16:18:41.970Z"
    }
  }
  ```
- **Error Status Codes:**
  - `400`: Invalid/empty `items`, invalid ObjectId, invalid `quantity`, duplicate product IDs, or insufficient stock.
  - `404`: Requested product not found or inactive.
  - `409`: Concurrent stock depletion during atomic update.

### 3.2 `GET /api/sales`
Retrieves paginated sales history sorted newest first (`createdAt: -1`).

- **Query Parameters:**
  - `page` (optional positive integer, default `1`)
  - `limit` (optional integer `1–100`, default `10`)
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Sales retrieved successfully.",
    "data": {
      "sales": [ /* Sale objects */ ],
      "totalRecords": 5,
      "currentPage": 1,
      "totalPages": 1,
      "limit": 10
    }
  }
  ```
- **Error Status Codes:**
  - `400`: Invalid `page` or `limit`.

---

## 4. Inventory (`/api/inventory`)

Handled by `backend/routes/inventoryRoutes.js` and `backend/controllers/inventoryController.js`.

### 4.1 `POST /api/inventory/stock-in`
Adds stock to an active product inside a MongoDB transaction and creates a `STOCK_IN` `InventoryMovement` record.

- **Request Body:**
  ```json
  {
    "productId": "6b240b09dc0bd71838905178",
    "quantity": 10,
    "reason": "New stock received from supplier"
  }
  ```
- **Validation Rules:** `productId` must be a valid ObjectId; `quantity` must be a positive integer (`>= 1`); `reason` is optional (must be a string if provided).
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Stock added successfully.",
    "data": {
      "product": { /* Updated Product */ },
      "movement": {
        "product": "6b240b09dc0bd71838905178",
        "movementType": "STOCK_IN",
        "quantity": 10,
        "previousQuantity": 28,
        "newQuantity": 38,
        "reason": "New stock received from supplier"
      }
    }
  }
  ```
- **Error Status Codes:** `400` (invalid input), `404` (product not found/inactive), `409` (concurrent unavailability).

### 4.2 `POST /api/inventory/adjustment`
Adjusts an active product's stock to a target physical count inside a MongoDB transaction and creates an `ADJUSTMENT` `InventoryMovement` record with `quantity = Math.abs(newQuantity - previousQuantity)`.

- **Request Body:**
  ```json
  {
    "productId": "6b240b09dc0bd71838905178",
    "newQuantity": 20,
    "reason": "Physical stock verification"
  }
  ```
- **Validation Rules:**
  - `productId` must be a valid ObjectId.
  - `newQuantity` must be a non-negative integer (`>= 0`).
  - `reason` is required (non-empty string).
  - Unchanged quantity (`newQuantity === product.quantity`) is rejected with `400`.
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Stock adjusted successfully.",
    "data": {
      "product": { /* Updated Product */ },
      "movement": {
        "product": "6b240b09dc0bd71838905178",
        "movementType": "ADJUSTMENT",
        "quantity": 13,
        "previousQuantity": 38,
        "newQuantity": 25,
        "reason": "Physical stock verification"
      }
    }
  }
  ```
- **Error Status Codes:** `400` (validation failure or unchanged quantity), `404` (product not found/inactive), `409` (concurrent stock modification).

### 4.3 `GET /api/inventory/history`
Retrieves paginated `InventoryMovement` records sorted newest first (`createdAt: -1`) with populated `product` (`name`, `sku`, `unit`).

- **Query Parameters:**
  - `page` (optional positive integer, default `1`)
  - `limit` (optional integer `1–100`, default `10`)
  - `productId` (optional valid ObjectId string)
  - `movementType` (optional: `STOCK_IN`, `STOCK_OUT`, `SALE`, `ADJUSTMENT`)
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Inventory history retrieved successfully.",
    "data": {
      "movements": [ /* Populated InventoryMovement objects */ ],
      "totalRecords": 15,
      "currentPage": 1,
      "totalPages": 2,
      "limit": 10
    }
  }
  ```
- **Error Status Codes:** `400` (invalid `page`, `limit`, `productId`, or `movementType`).

---

## 5. Dashboard (`/api/dashboard`)

Handled by `backend/routes/dashboardRoutes.js` and `backend/controllers/dashboardController.js`.

### 5.1 `GET /api/dashboard/stats`
Aggregates active catalog, stock, and sales KPIs.

- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Dashboard statistics retrieved successfully.",
    "data": {
      "totalProducts": 1,
      "totalAvailableStock": 4,
      "inventoryValue": 1400,
      "lowStockCount": 1,
      "totalSalesRevenue": 3788,
      "totalSales": 5
    }
  }
  ```

### 5.2 `GET /api/dashboard/low-stock`
Returns active products where `quantity <= minStockLevel`, sorted lowest stock first (`quantity: 1, name: 1`).

- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Low-stock products retrieved successfully.",
    "data": [
      {
        "_id": "6b240b09dc0bd71838905178",
        "name": "USB Keyboard",
        "sku": "SW-KEYBOARD-001",
        "category": "Electronics",
        "quantity": 4,
        "minStockLevel": 5,
        "unit": "piece"
      }
    ]
  }
  ```

### 5.3 `GET /api/dashboard/recent-activity`
Returns the latest 10 `InventoryMovement` records sorted newest first (`createdAt: -1`) with populated `product` (`name`, `sku`, `unit`).

- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Recent activity retrieved successfully.",
    "data": [ /* Up to 10 InventoryMovement objects */ ]
  }
  ```
