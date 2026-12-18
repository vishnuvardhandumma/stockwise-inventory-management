# StockWise – Test Cases & Verification Record

This document records the tests actually executed across the StockWise MERN application, separated into **Passed**, **Failed**, and **Not Tested** based on observed execution results.

---

## 1. Passed Tests

### A. Environment, Build & Syntax Checks
| ID | Scope | Check Performed | Observed Result |
|---|---|---|---|
| ENV-01 | Backend Health | `GET http://localhost:5000/api/health` | **Passed** — `HTTP 200 OK`, `database: "connected"` (MongoDB Atlas) |
| ENV-02 | Frontend Build | `npm run build` in `frontend/` | **Passed** — Exit code `0`, `114` modules transformed (`338.51 kB` JS, `24.00 kB` CSS) |
| ENV-03 | Backend Syntax | `node --check` on all 16 backend `.js` files | **Passed** — Exit code `0` on all models, controllers, routes, middleware, `app.js`, and `server.js` |
| ENV-04 | Security Audit | `npm audit` in `backend/` and `frontend/` | **Passed** — `0` vulnerabilities in both packages |

### B. Live Backend API & Database Verification (`http://localhost:5000/api`)
| ID | Module | Test Case | Observed Result |
|---|---|---|---|
| API-01 | Product Create | `POST /api/products` without `quantity` | **Passed** — `HTTP 201`; `quantity` defaulted to `0`, `isActive: true` |
| API-02 | Product Security | `POST /api/products` with client-supplied `quantity` or `isActive` | **Passed** — `HTTP 400 Bad Request` rejected both fields |
| API-03 | Product Update | `PUT /api/products/:id` with valid `name` & `price` | **Passed** — `HTTP 200`; updated cleanly while preserving `quantity` |
| API-04 | Product Security | `PUT /api/products/:id` with `quantity` or `isActive` | **Passed** — `HTTP 400 Bad Request`; stock remained unchanged |
| API-05 | Soft Delete | `DELETE /api/products/:id` & block inactive `GET`/`PUT`/`DELETE` | **Passed** — 1st `DELETE` `HTTP 200`; subsequent `GET`/`PUT`/2nd `DELETE` `HTTP 404`; `PUT isActive:true` `HTTP 400` |
| API-06 | Sales Transaction | Multi-item `POST /api/sales` (2 products) with `{ session, ordered: true }` | **Passed** — `HTTP 201`, 1 `Sale` with 2 items (`totalAmount: 990`), both stocks deducted, 2 `SALE` movements created |
| API-07 | Sales Rollback | Multi-item `POST /api/sales` with insufficient stock on 2nd item | **Passed** — `HTTP 400`; transaction aborted, 0 partial stock deductions, sale count unchanged |
| API-08 | Sales Transaction | Single-item `POST /api/sales` and `GET /api/sales` pagination | **Passed** — `HTTP 201` on sale; `page=1&limit=2` / `page=2&limit=2` returned accurate slices |
| API-09 | Inventory Stock-In | Reject `0`/`-3` (`400`); valid `+15` stock-in (`200`) | **Passed** — Updated `0 → 15` and recorded `STOCK_IN` movement |
| API-10 | Inventory Adjustment | Reject negative, unchanged, missing reason (`400`); valid `15 → 20` and `20 → 0` (`200`) | **Passed** — Recorded `ADJUSTMENT` movements with exact absolute differences |
| API-11 | Inventory History | Filter by `productId`, `movementType`, and paginate | **Passed** — Accurate filtered counts including `SALE` movements |
| API-12 | Low-Stock API | `GET /api/dashboard/low-stock` with low-stock (`4 <= 5`) and temporary `0`-qty item | **Passed** — Surfaced both low-stock and out-of-stock (`0`-qty) products |

### C. Final Interactive Browser E2E Verification (`http://localhost:5173`, `1280x800` & `390x844`)
| ID | Route / Area | Interactive Test Performed | Observed Result |
|---|---|---|---|
| UI-01 | `/` Dashboard | Load KPI cards, Low-Stock Alerts table, Recent Activity table, sidebar navigation | **Passed** — 6 KPIs (`1`, `4`, `₹1,400.00`, `₹3,788.00`, `5`, `1`), `USB Keyboard` alert, and recent movements rendered; `0` console/network errors |
| UI-02 | `/products` Products | Display `USB Keyboard`, search by name & SKU, clear search, create temp item (no quantity input), edit temp item (no quantity input), soft-delete temp item | **Passed** — Search/filter, create/edit forms (quantity omitted), and `Confirm Soft Delete` modal all passed; catalog restored to `USB Keyboard` only |
| UI-03 | `/sales` Sales | Product selector, empty-cart validation, `0` & over-stock (`99`) validation, add/remove cart items, `View Details` modal on existing sale | **Passed** — All validations triggered expected messages; receipt modal showed full sale details without creating unnecessary sales |
| UI-04 | `/inventory` Inventory | Inventory Overview (`Low Stock` badge), Stock-In validation (empty product, `0` qty), Adjustment validation (unchanged qty `4`, missing reason), History pagination & filters | **Passed** — Validations rejected bad inputs (`USB Keyboard` untouched at `4`); `17` movements paginated (`Page 1 of 2` / `Page 2 of 2`) and filtered by product (`3`) and `Sale` (`6`) |
| UI-05 | `/alerts` Alerts | Low-stock summary cards (`1` total, `0` out-of-stock, `1` low-stock), search filter, Refresh button, `Restock` link to `/inventory` | **Passed** — Rendered `USB Keyboard` alert, filtered on search, refreshed cleanly, and navigated to `/inventory` |
| UI-06 | `/reports` Reports | Business Overview KPIs matching Dashboard, Sales Report (`5` sales, `12` units, `₹3,788.00`), Current vs Historical Inventory, 3 real-data charts | **Passed** — All metrics and bar charts matched live backend API responses |
| UI-07 | `/settings` Settings | Workspace Information System Details cards & 6 Main Modules cards | **Passed** — Displayed `StockWise`, `Inventory Management System`, `React + Vite`, `Node.js + Express`, `MongoDB`, and all 6 modules |
| UI-08 | Navbar | Search submission (`Keyboard` → `/products?search=Keyboard`), clear search (`/products`), notification bell → `/alerts` | **Passed** — URL-synchronized search, clear button, and bell routing all functioned with `0` console errors |
| UI-09 | Responsive (`390x844`) | Mobile sidebar drawer toggle, `<main>` viewport fit, wide-table horizontal scroll inside cards | **Passed** — Drawer opened/closed cleanly; `<main>` width `390.4px` with horizontal table scrolling and no broken layout |

---

## 2. Failed Tests

- **None** in the final verified build (`0` console errors, `0` failed network requests across initial and navigation captures).
  *(Note: An earlier multi-item sale browser test in Phase 7 failed due to Mongoose 9 requiring `ordered: true` in `InventoryMovement.create(..., { session })`; that defect was fixed in `backend/controllers/saleController.js` and subsequently verified passing in `API-06` and `API-07`.)*

---

## 3. Not Tested (In Browser UI)

The following edge cases were **verified via live API (`API-06`–`API-12`)** rather than executed as destructive/mutating actions inside the final Phase 10.5 browser session (to avoid altering `USB Keyboard` stock or inserting unnecessary sales):

1. Submitting an actual multi-item sale through `/sales` in the browser UI (verified via live API in `API-06`).
2. Submitting an actual Stock-In or Stock Adjustment mutation through `/inventory` in the browser UI (verified via live API in `API-09` and `API-10`).
3. Rendering an `Out of Stock` (`0` quantity) badge in `/alerts` and `/inventory` in the browser UI (verified via live API in `API-10` and `API-12`).
4. Empty-state rendering in `/reports` when zero sales or zero movements exist in the database (code-inspected fallback boxes; database currently holds 5 sales and 17 movements).
