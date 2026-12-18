# StockWise – CodeZero Usage Documentation

**Status:** Five genuine CodeZero-assisted tasks completed and documented.

## Purpose

This document records actual CodeZero-assisted reviews performed during development of StockWise for the Software Developer Intern technical assessment.

The recorded tasks include code reviews, security checks, business-logic verification, and frontend reliability analysis. Findings were reviewed separately, and verification is distinguished from CodeZero's own observations.

---

## Task 1 – Product API Security Review

**Files inspected:**
- `backend/controllers/productController.js`
- `backend/models/Product.js`
- `backend/routes/productRoutes.js`
- `backend/middleware/errorMiddleware.js` (follow-up review)

**Prompt summary:** Review the Product API for input validation, restricted fields, duplicate SKU handling, validation errors, soft deletion, and potential security issues.

**CodeZero findings:**
- Reviewed product creation and update field restrictions.
- Initially raised concerns about duplicate SKU and validation errors potentially returning HTTP 500.
- A follow-up inspection of `errorMiddleware.js` confirmed that duplicate-key errors return HTTP 409, while Mongoose validation and cast errors are handled with HTTP 400.
- Confirmed that production error responses do not expose stack traces.

**Files modified by CodeZero:** None.

**Independent verification:** Product API security tests were executed separately. Tests covered restricted quantity and `isActive` fields, product updates, stock operations, soft deletion, and inactive-product access.

**Result:** Review completed. Initial error-handling concerns were rechecked against the actual middleware.

---

## Task 2 – Sales Transaction Integrity Review

**Files inspected:**
- `backend/controllers/saleController.js`
- `backend/models/Sale.js`
- `backend/models/InventoryMovement.js`
- `backend/routes/saleRoutes.js`
- `backend/middleware/errorMiddleware.js`

**Prompt summary:** Review sales validation, server-side price calculation, stock deduction, transaction integrity, rollback, concurrency protection, and pagination.

**CodeZero findings:**
- Reviewed validation of sale items and product IDs.
- Checked duplicate product rejection and positive integer quantities.
- Reviewed server-side price and total calculations.
- Inspected atomic stock updates and transaction handling.
- Reviewed creation of sales and inventory movement records within the transaction.
- Reviewed pagination and session cleanup.

**Files modified by CodeZero:** None.

**Independent verification:** Live API tests separately verified successful single-item and multi-item sales, stock deduction, movement creation, insufficient-stock rejection, transaction rollback, and pagination.

**Result:** Review completed. A separate concurrency stress test was not performed as part of this review.

---

## Task 3 – Inventory Movement Integrity Review

**Files inspected:**
- `backend/controllers/inventoryController.js`
- `backend/routes/inventoryRoutes.js`
- `backend/models/InventoryMovement.js`
- `backend/controllers/productController.js`
- `backend/controllers/saleController.js`

**Prompt summary:** Review stock-in, stock adjustment, inventory movement records, transaction consistency, product validation, and movement history.

**CodeZero findings:**
- Reviewed positive quantity validation for stock-in.
- Checked adjustment quantity and reason validation.
- Inspected STOCK_IN, ADJUSTMENT, and SALE movement creation.
- Reviewed previous and new quantity tracking.
- Checked transactional updates and atomic stock operations.
- Reviewed movement history filters and pagination.

**Files modified by CodeZero:** None.

**Independent verification:** Separate API tests verified stock-in, stock adjustment, movement history, movement-type filters, and pagination.

**Result:** Review completed. A dedicated concurrent inventory-update stress test was not performed.

---

## Task 4 – Low-stock Alerts and Dashboard Review

**Files inspected:**
- `backend/controllers/dashboardController.js`
- `backend/routes/dashboardRoutes.js`
- `backend/models/Product.js`
- `frontend/src/pages/Alerts.jsx`
- `frontend/src/pages/Dashboard.jsx`
- `frontend/src/services/dashboardService.js`

**Prompt summary:** Review low-stock calculations, out-of-stock handling, dashboard statistics, alert counts, loading and error states, and refresh behavior.

**CodeZero findings:**
- Reviewed the low-stock condition using quantity less than or equal to minimum stock level.
- Checked handling of out-of-stock and inactive products.
- Reviewed dashboard inventory and sales statistics.
- Identified an issue where alert KPI values could display zero during an API error.
- Identified permissive handling of malformed low-stock API responses.

**Files modified by CodeZero:** None.

**Independent verification:** Dashboard and low-stock API behavior had been tested separately. The alert KPI error-display issue was subsequently corrected in a separate Antigravity-assisted change.

**Result:** Review completed. Findings were used to guide subsequent reliability improvements.

---

## Task 5 – Frontend Reliability Review

**Files inspected:**
- Frontend API service modules
- Dashboard, Products, Sales, Inventory, Alerts, and Reports pages
- ProductForm component
- API configuration

**Prompt summary:** Review frontend API integration, error handling, response validation, loading states, pagination, form behavior, and hardcoded API URLs.

**CodeZero findings:**
- Reviewed Axios configuration and API error handling.
- Inspected service and page-level loading and error states.
- Identified permissive handling of malformed API responses in service modules.
- Reconfirmed the alert KPI error-display issue.
- Reviewed pagination, search, form validation, and environment-based API configuration.

**Files created by CodeZero:**
- `frontend-reliability-review.md`

**Application source files modified by CodeZero:** None.

**Independent verification:** The findings were reviewed separately. Subsequent frontend service corrections were performed with Antigravity, followed by reported syntax checks, production build, validation checks, and read-only backend integration checks.

**Result:** Review completed. The generated reliability report is retained in the project root.

---

## Follow-up: Frontend Reliability Corrections

The findings from the frontend reviews were addressed in a separate Antigravity-assisted correction step.

The following service modules were updated:

- `frontend/src/services/api.js`
- `frontend/src/services/productService.js`
- `frontend/src/services/dashboardService.js`
- `frontend/src/services/saleService.js`
- `frontend/src/services/inventoryService.js`

The corrections centralised response validation, rejected malformed object payloads, and validated pagination fields without silently replacing invalid values with defaults.

These changes are documented separately from the five CodeZero tasks and are not claimed as CodeZero-generated modifications.

---

## Summary

| Task | Activity | CodeZero application files modified |
|---|---|---|
| 1 | Product API security review | None |
| 2 | Sales transaction review | None |
| 3 | Inventory integrity review | None |
| 4 | Dashboard and alerts review | None |
| 5 | Frontend reliability review | None |

**Important:** CodeZero findings and independently executed tests are recorded separately. No test execution, code modification, or successful verification is attributed to CodeZero unless it actually occurred.