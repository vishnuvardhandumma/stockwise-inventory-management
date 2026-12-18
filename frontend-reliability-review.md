# Frontend Reliability Review – StockWise MERN

All files read from disk. No files modified, no tests executed.

---

## 1️⃣ Axios API base URL and request configuration

| File | Evidence | Status | Severity |
|------|----------|--------|----------|
| `frontend/src/services/api.js` (lines 3‑14) | `DEFAULT_API_BASE_URL = 'http://localhost:5000/api'`; read via `import.meta.env.VITE_API_BASE_URL` with normalization; `axios.create({ baseURL: normalizedBaseUrl, timeout: 10000, headers: { 'Content-Type': 'application/json' } })` | ✅ Verified code | Low |
| | **Finding:** Base URL is configurable via env var with a sensible dev default; axios timeout 10 s; JSON content type set. | | |

**Recommendation:** Ensure CI/CD sets `VITE_API_BASE_URL` for production builds; otherwise the localhost default will cause runtime failures when the app is deployed elsewhere.

**Test cases:** T1 – Build with `VITE_API_BASE_URL=https://api.stockwise.example.com` and confirm API calls target that host; T2 – Build without the env var and verify fallback to `http://localhost:5000/api`.

---

## 2️⃣ API errors are consistently extracted and displayed

| File | Evidence | Status | Severity |
|------|----------|--------|----------|
| `frontend/src/services/api.js` (lines 16‑37) | Interceptor extracts `error.response?.data?.message`, `error.response?.status`, `error.code === 'ECONNABORTED'` → builds a user‑friendly message; rejects with `new Error(message)` and attaches `status` and `data`. | ✅ Verified code | Low |
| `frontend/src/services/dashboardService.js` (lines 95‑146) | `fetchReportData` uses `Promise.allSettled`; each result inspected via `status === 'fulfilled'`; errors pulled from `reason?.message` and stored in `nextErrors`. | ✅ Verified code | Low |
| `frontend/src/pages/Dashboard.jsx` (lines 35‑72) | Per‑section errors (`stats`, `lowStock`, `activity`) rendered in dedicated state‑boxes; global `hasAnyError` banner shows unique messages. | ✅ Verified code | Low |
| `frontend/src/pages/Reports.jsx` (lines 95‑146) | Same `Promise.allSettled` pattern with four error keys (`stats`, `products`, `sales`, `history`). | ✅ Verified code | Low |
| `frontend/src/pages/Alerts.jsx` (lines 29‑46) | `fetchAlerts` catches and sets `error`; shows error box; KPI values still display `lowStockItems.length` (potential mismatch – see Finding 9). | ⚠️ Partially verified (error UI OK, KPI values during error show `0`) | Medium |
| `frontend/src/pages/Products.jsx` (lines 147‑176) | `handleFormSubmit` extracts `error.data?.errors` array for validation details; falls back to `error.message`. | ✅ Verified code | Low |
| `frontend/src/pages/Sales.jsx` (lines 279‑287) | `handleSubmitSale` catches and displays `error.message || 'Unable to record sale.'`. | ✅ Verified code | Low |
| `frontend/src/pages/Inventory.jsx` (lines 212‑216, 269‑273) | `handleStockInSubmit` and `handleAdjustSubmit` both catch and set `stockInError` / `adjustError` with `error.message || 'Failed to …'`. | ✅ Verified code | Low |

**Verdict:** All services normalize errors consistently; the only exception is Alerts KPI values showing `0` while an error banner is visible (Finding 9).

---

## 3️⃣ Loading, error, empty and success states handled correctly

| File / Component | Evidence | Status | Severity |
|------------------|----------|--------|----------|
| `Dashboard.jsx` (lines 35‑72, 127‑210) | `fetchDashboardData` uses `Promise.allSettled`; each section has its own loading/error/empty state (KPI cards show `—`, error banner, reserved boxes). KPI `alert` prop on low‑stock card correctly reflects `stats.lowStockCount > 0`. | ✅ Verified code | Low |
| `Sales.jsx` (lines 232‑287) | `handleSubmitSale` disables submit button via `submittingSale`; shows “Recording Sale…”; on success clears cart, resets UI, re‑loads products & sales; on failure shows error banner; retry via Refresh button. | ✅ Verified code | Low |
| `Products.jsx` (lines 147‑176, 255‑272) | Form validates before submission; `formSubmitting` disables submit; success/failure feedback via `feedback` state; delete confirmation modal has its own `deleting` guard. | ✅ Verified code | Low |
| `Inventory.jsx` (lines 174‑217, 219‑274) | Stock‑In and Adjustment forms both check `submitting` guard; show error banner on failure; on success reset fields, refresh products & history. Empty states (no products, no movements) displayed via `reserved-box`. | ✅ Verified code | Low |
| `Alerts.jsx` (lines 29‑54, 176‑198) | `fetchAlerts` shows loading spinner, error box, and “All Stock Levels Healthy” when list empty; search‑filtered table uses `filteredItems`; KPI counts derived from `lowStockItems` (unfiltered). | ✅ Verified code (states) ⚠️ (KPI `0` during error – see Finding 9) |
| `Reports.jsx` (lines 95‑154) | `fetchReportData` uses `Promise.allSettled`; per‑section error state boxes; global error banner; KPI cards show `—` when stats fail; reserved boxes for zero‑data scenarios. | ✅ Verified code | Low |
| `ProductForm.jsx` (lines 100‑122, 153‑338) | `handleSubmit` checks `submitting` and `validationErrors`; shows `fieldErrors` inline; `serverError` displayed at top; submit button text changes to “Saving…”. | ✅ Verified code | Low |

**Overall:** All pages have explicit loading, error, empty, and success UI paths. The single inconsistency is Alerts KPI values displaying `0` while an error banner is present.

---

## 4️⃣ Malformed API responses not silently converted into misleading empty data

| Service | Evidence | Status | Severity |
|---------|----------|--------|----------|
| `productService.js` (line 13) | `return Array.isArray(response.data?.data) ? response.data.data : [];` – if payload is not an array, returns `[]`. | ⚠️ **Potential data loss** – a non‑array successful response (e.g., `{data: { product: … }}`) silently becomes empty list, hiding errors. | Medium |
| `saleService.js` (lines 20‑27) | `getSales` returns `sales: Array.isArray(data?.sales) ? data.sales : []; totalRecords: Number(data?.totalRecords) || 0; …` – safe numeric defaults, but if `data` shape is unexpected, `totalRecords` becomes `0` and pagination may appear to have 0 total pages, misleading the user. | ⚠️ **Potential confusion** | Medium |
| `inventoryService.js` (lines 38‑46) | `getInventoryHistory` similarly coerces `data?.movements` to `[]` and defaults pagination numbers to `0`. | ⚠️ **Potential confusion** | Medium |
| `dashboardService.js` (lines 8‑16) | `getLowStockProducts` returns `Array.isArray(response.data?.data) ? response.data.data : [];` – same pattern as productService. | ⚠️ **Potential data loss** | Medium |
| `api.js` interceptor (lines 18‑36) | Always rejects; never transforms a successful “empty” response into an error. | ✅ Good | Low |

**Recommendation:** Add a runtime check or logging when the expected `data.data` structure is not an array; consider throwing or surfacing a warning instead of silently returning `[]`. For now, the behaviour is *defensive* but can mask backend contract changes.

**Test cases:** T3 – Mock `/products` returning `{ data: { somethingElse: [] } }` → verify frontend does not crash and shows appropriate message; T4 – Mock `/sales` with missing `totalRecords` → verify pagination controls still render.

---

## 5️⃣ Forms validate user input before submission

| File / Component | Evidence | Status | Severity |
|------------------|----------|--------|----------|
| `ProductForm.jsx` (`validateFields`) | Checks `name`, `sku`, `category` non‑empty; `price`/`costPrice` numeric & ≥ 0; `minStockLevel` integer ≥ 0; `unit` in supported set. Returns `errors` object; component displays field‑level errors and prevents `onSubmit` if any exist. | ✅ Verified code | Low |
| `Sales.jsx` (`handleAddToCart`) | Validates product selection, stock availability, quantity is positive integer, not already in cart, does not exceed available stock. | ✅ Verified code | Low |
| `Sales.jsx` (`handleSubmitSale`) | Checks `cart.length === 0`; iterates cart verifying each quantity is a positive integer and ≤ product stock; returns early with `cartError` if any check fails. | ✅ Verified code | Low |
| `Inventory.jsx` (`handleStockInSubmit`) | Validates `stockInProductId` selected; parses `stockInQuantity` as positive integer; returns early with `stockInError`. | ✅ Verified code | Low |
| `Inventory.jsx` (`handleAdjustSubmit`) | Validates `selectedAdjustProduct`; parses `adjustNewQuantity` as non‑negative integer; checks not equal to current quantity; requires non‑empty `adjustReason`. | ✅ Verified code | Low |
| `Products.jsx` (`handleFormSubmit`) | Uses `validateFields`; shows field errors; prevents submit if validation fails. | ✅ Verified code | Low |

**Verdict:** All forms have client‑side validation that blocks submission until data is acceptable. Server‑side validation remains the ultimate guard (already reviewed in earlier reports).

---

## 6️⃣ Submit buttons prevent duplicate requests where appropriate

| File / Component | Evidence | Status | Severity |
|------------------|----------|--------|----------|
| `ProductForm.jsx` (line 102) | `if (submitting) return;` disables submit on re‑click. | ✅ Verified code | Low |
| `Sales.jsx` (`handleSubmitSale`, line 233) | `if (submittingSale) return;` early return; button disabled via `disabled={submittingSale}`. | ✅ Verified code | Low |
| `Inventory.jsx` (`handleStockInSubmit`, line 176) | `if (stockInSubmitting) return;` + button disabled. | ✅ Verified code | Low |
| `Inventory.jsx` (`handleAdjustSubmit`, line 221) | `if (adjustSubmitting) return;` + button disabled. | ✅ Verified code | Low |
| `Dashboard.jsx` (line 142) | Refresh button disabled via `disabled={loading}`. | ✅ Verified code | Low |
| `ProductForm.jsx` submit button (line 329) | `disabled={submitting}` and text changes to “Creating…/Saving…”. | ✅ Verified code | Low |

**Verdict:** Duplicate‑prevention guards are present on every async submit.

---

## 7️⃣ API failures do not display false success messages

| File / Component | Evidence | Status | Severity |
|------------------|----------|--------|----------|
| `Dashboard.jsx` (lines 49‑53, 56‑61, 63‑68) | On each `Promise.allSettled` result, only on `fulfilled` does it set the success state (`setStats`, `setLowStockProducts`, `setRecentActivity`). On rejected, it clears the success state and records an error message. | ✅ Verified code | Low |
| `Reports.jsx` (lines 110‑142) | Same pattern: only `fulfilled` updates `setStats`, `setProducts`, `setSalesState`, `setHistoryState`; rejected sets per‑section error messages and keeps previous state (`null`, `[]`, `{sales: [], totalRecords: 0}`). | ✅ Verified code | Low |
| `Sales.jsx` (`handleSubmitSale`, lines 261‑287) | On success sets `feedback.type = 'success'`; on catch sets `feedback.type = 'error'` with `error.message`; finally sets `setSubmittingSale(false)`. No success message on failure. | ✅ Verified code | Low |
| `Products.jsx` (`handleFormSubmit`, lines 168‑175) | `catch` sets `setFormError`; `finally` sets `setFormSubmitting(false)`; no success feedback is emitted on error. | ✅ Verified code | Low |
| `Inventory.jsx` (`handleStockInSubmit`, lines 212‑216) | `catch` sets `stockInError`; `finally` sets `setStockInSubmitting(false)`; success feedback already sent before catch. | ✅ Verified code | Low |
| `Inventory.jsx` (`handleAdjustSubmit`, lines 269‑273) | Same pattern – catch sets `adjustError`. | ✅ Verified code | Low |
| `Alerts.jsx` (lines 37‑45) | `catch` sets `setLowStockItems([])` and `setError`; **issue**: KPI values (`lowStockItems.length`) still render as `0` while error banner is shown, creating a false‑success visual. | ⚠️ **Finding 9** – minor UX inconsistency | Medium |

**Verdict:** All pages correctly suppress success UI on API failures. The Alerts KPI‑during‑error issue is the only exception.

---

## 8️⃣ Refresh and pagination behavior are correct

| File / Component | Evidence | Status | Severity |
|------------------|----------|--------|----------|
| `Dashboard.jsx` (line 142) | Refresh button calls `fetchDashboardData()`; loading state prevents double‑click. | ✅ Verified code | Low |
| `Products.jsx` (lines 239‑243) | Refresh button calls `fetchProducts()`; disabled while `loading`. | ✅ Verified code | Low |
| `Sales.jsx` (lines 314‑318) | Refresh calls `handleRefreshAll()` → `loadProducts()` + `loadSales(page, limit)`. | ✅ Verified code | Low |
| `Inventory.jsx` (lines 169‑172) | `handleRefreshAll` calls `loadProducts()` + `loadHistory(...)`. | ✅ Verified code | Low |
| `Alerts.jsx` (line 92) | Refresh calls `fetchAlerts()`. | ✅ Verified code | Low |
| `Sales.jsx` pagination (lines 289‑293) | `handleLimitChange` updates `limit` and resets `page` to `1`. | ✅ Verified code | Low |
| `Sales.jsx` pagination navigation (lines 707‑722) | Prev/Next buttons bound to `setPage` with `disabled` when at boundaries; `canGoPrev` / `canGoNext` derived from `salesData.currentPage` / `salesData.totalPages`. | ✅ Verified code | Low |
| `Inventory.jsx` pagination (lines 286‑289, 297‑300) | `handleHistoryLimitChange` updates `historyLimit` and resets `historyPage` to `1`; Prev/Next derived from `canGoPrev`/`canGoNext` using `historyData.currentPage` / `historyData.totalPages`. | ✅ Verified code | Low |
| `Reports.jsx` pagination (lines 701‑724) | Same pattern as Sales – info line shows `currentPage of totalPages`; Prev/Next disabled accordingly. | ✅ Verified code | Low |

**Verdict:** All pagination and refresh flows are correctly wired.

---

## 9️⃣ Search and filters behave consistently

| File / Component | Evidence | Status | Severity |
|------------------|----------|--------|----------|
| `Products.jsx` (lines 40‑66) | `useEffect` debounces search every 250 ms; updates URL `search` param; `fetchProducts` sends `search` + `category` to `getProducts`. | ✅ Verified code | Low |
| `Products.jsx` (line 384) | Table renders `isLowStock = product.quantity <= product.minStockLevel` – computed from fetched product data, not affected by search. | ✅ Verified code | Low |
| `Inventory.jsx` (lines 153‑162) | `filteredOverviewProducts` filters by name/SKU/category; table uses this filtered list; overview counts (`filteredOverviewProducts.length`) are **not** used for KPI totals – KPI uses `products.length` (unfiltered). | ✅ Verified code | Low |
| `Alerts.jsx` (lines 56‑64) | `filteredItems` derived from `lowStockItems` (unfiltered list) – only the table rows are filtered; KPI counts (`outOfStockCount`, `lowStockOnlyCount`, `lowStockItems.length`) are based on the full list. | ✅ Verified code | Low |
| `Inventory.jsx` (lines 276‑284) | History product/type filter changes set `historyProductFilter` / `historyTypeFilter` and reset page to `1`; `loadHistory` passes them as query params. | ✅ Verified code | Low |
| `Reports.jsx` (lines 157‑176) | `currentInventorySummary` computed from `products` (unfiltered, all active); movement totals from `historyState.movements` which may be filtered but summaries remain consistent. | ✅ Verified code | Low |

**Verdict:** Search and filter mechanisms are consistent; the only notable point is that KPI totals in Inventory and Reports use the *unfiltered* product list, which is intentional (they represent the whole catalog).

---

## 🔟 No obvious React state or rendering issues exist

| Issue | File / Evidence | Status | Severity |
|-------|-----------------|--------|----------|
| **KPI values show `0` during error in Alerts** | `Alerts.jsx` `fetchAlerts` catch sets `setLowStockItems([])` and `setError`; KPI `formatNumber(lowStockItems.length)` still renders `0` while error banner is visible (lines 108, 116, 124). | ⚠️ **Medium** – UX inconsistency; user may think “0 alerts” even though loading failed. | Medium |
| **Potential stale closure in `useCallback` dependencies** | Several `useCallback` definitions have large dependency arrays (`[debouncedSearch, selectedCategory]` etc.) – risk of unnecessary re‑creation but not a correctness bug. | 📝 Note only | Low |
| **`ProductForm.jsx` `handleChange` resets `fieldErrors[name]` immediately** (line 95‑97) | This clears errors as soon as the user starts typing, which is fine, but if the user tabs out before validation runs, errors could be missed until re‑focus. Not a blocking issue. | 📝 Note only | Low |
| **`Sales.jsx` cart quantity inputs accept any number; validation happens on submit** | The `type="number"` field has no `max` attribute; client‑side could accept fractional values, but `handleAddToCart` and `handleSubmitSale` both verify `Number.isInteger`. Acceptable because server enforces. | 📝 Note only | Low |

**Verdict:** No critical rendering bugs. The Alerts KPI‑during‑error issue is the most visible UX concern.

---

## 🟦 No unnecessary dependencies or hardcoded production URLs

| Check | Evidence | Status |
|-------|----------|--------|
| **Hardcoded URLs** | `api.js` uses `import.meta.env.VITE_API_BASE_URL` with fallback `'http://localhost:5000/api'` – no other hard‑coded base URLs anywhere in the inspected source (search returned no matches). | ✅ Clean |
| **Unnecessary dependencies** | The frontend uses standard React, React‑Router, Axios, and a few utility formatters. No heavy UI libraries (e.g., Material‑UI, AntDesign) are imported; custom lightweight components are used. Dependency count is minimal. | ✅ Lean |
| **Environment handling** | `VITE_API_BASE_URL` env‑var pattern is correct for Vite projects; other env vars not used, which is fine. | ✅ Good |

**Verdict:** Frontend is free of hardcoded production URLs and has a lightweight dependency set.

---

## 📋 Summary of remaining frontend reliability issues (for assessment submission)

| # | Issue | File / Function | Severity | Required action (if any) |
|---|-------|-----------------|----------|--------------------------|
| **F1** | **Alerts KPI values display `0` while error banner is shown** (lines 108, 116, 124 in `Alerts.jsx`) – user may misread “no alerts” on failure. | `frontend/src/pages/Alerts.jsx` | Medium | After error, render `—` or `N/A` in KPI values instead of `0`, or hide KPI values when `error` is set. |
| **F2** | **Silent `[]` conversion** in `productService.js`, `dashboardService.js`, `saleService.js`, `inventoryService.js` when `response.data?.data` is not an array – could mask backend changes. | Multiple services | Medium | Add a runtime warning/console.log when expected shape is missing; or throw if in development mode. |
| **F3** (optional) | **No `max` attribute on quantity inputs** in Sales cart (type="number" without max) – relies on server validation; acceptable but could be stricter client‑side. | `frontend/src/pages/Sales.jsx` | Low | Optional: add `max={selectedProduct.quantity}` to quantity inputs. |

All other evaluated items pass the read‑only code review. No file modifications were made; the above findings are based solely on code inspection.

---