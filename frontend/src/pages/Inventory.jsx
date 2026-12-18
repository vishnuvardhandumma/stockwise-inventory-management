import { useCallback, useEffect, useMemo, useState } from 'react';
import { getProducts } from '../services/productService.js';
import {
  adjustStock,
  getInventoryHistory,
  stockIn,
} from '../services/inventoryService.js';
import { formatDateTime, formatNumber } from '../utils/formatters.js';

const MOVEMENT_TYPE_OPTIONS = [
  { value: 'STOCK_IN', label: 'Stock In' },
  { value: 'STOCK_OUT', label: 'Stock Out' },
  { value: 'SALE', label: 'Sale' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
];

const MOVEMENT_BADGE_CLASSES = {
  STOCK_IN: 'badge badge-success',
  SALE: 'badge badge-primary',
  STOCK_OUT: 'badge badge-warning',
  ADJUSTMENT: 'badge badge-neutral',
};

const MOVEMENT_LABELS = {
  STOCK_IN: 'Stock In',
  SALE: 'Sale',
  STOCK_OUT: 'Stock Out',
  ADJUSTMENT: 'Adjustment',
};

const DEFAULT_PAGE_LIMIT = 10;
const PAGE_LIMIT_OPTIONS = [5, 10, 20];

const getStockStatus = (product) => {
  if (product.quantity === 0) {
    return { label: 'Out of Stock', badgeClass: 'badge badge-danger' };
  }
  if (product.quantity <= product.minStockLevel) {
    return { label: 'Low Stock', badgeClass: 'badge badge-warning' };
  }
  return { label: 'In Stock', badgeClass: 'badge badge-success' };
};

function Inventory() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [overviewSearch, setOverviewSearch] = useState('');

  // Stock In form state
  const [stockInProductId, setStockInProductId] = useState('');
  const [stockInQuantity, setStockInQuantity] = useState('');
  const [stockInReason, setStockInReason] = useState('');
  const [stockInError, setStockInError] = useState('');
  const [stockInSubmitting, setStockInSubmitting] = useState(false);

  // Stock Adjustment form state
  const [adjustProductId, setAdjustProductId] = useState('');
  const [adjustNewQuantity, setAdjustNewQuantity] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustError, setAdjustError] = useState('');
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);

  // Page-level feedback banner
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Movement history state
  const [historyData, setHistoryData] = useState({
    movements: [],
    totalRecords: 0,
    currentPage: 1,
    totalPages: 0,
    limit: DEFAULT_PAGE_LIMIT,
  });
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(DEFAULT_PAGE_LIMIT);
  const [historyProductFilter, setHistoryProductFilter] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState('');
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const loadProducts = useCallback(async (isCancelled = () => false) => {
    setProductsLoading(true);
    setProductsError('');

    try {
      const list = await getProducts();
      if (isCancelled()) return;
      setProducts(list);
    } catch (error) {
      if (isCancelled()) return;
      setProducts([]);
      setProductsError(error.message || 'Failed to load active products.');
    } finally {
      if (!isCancelled()) {
        setProductsLoading(false);
      }
    }
  }, []);

  const loadHistory = useCallback(
    async (
      targetPage = historyPage,
      targetLimit = historyLimit,
      targetProductId = historyProductFilter,
      targetMovementType = historyTypeFilter,
      isCancelled = () => false
    ) => {
      setHistoryLoading(true);
      setHistoryError('');

      try {
        const result = await getInventoryHistory(targetPage, targetLimit, {
          productId: targetProductId,
          movementType: targetMovementType,
        });
        if (isCancelled()) return;
        setHistoryData(result);
      } catch (error) {
        if (isCancelled()) return;
        setHistoryError(error.message || 'Failed to load inventory movement history.');
      } finally {
        if (!isCancelled()) {
          setHistoryLoading(false);
        }
      }
    },
    [historyPage, historyLimit, historyProductFilter, historyTypeFilter]
  );

  useEffect(() => {
    let cancelled = false;
    loadProducts(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadProducts]);

  useEffect(() => {
    let cancelled = false;
    loadHistory(
      historyPage,
      historyLimit,
      historyProductFilter,
      historyTypeFilter,
      () => cancelled
    );
    return () => {
      cancelled = true;
    };
  }, [historyPage, historyLimit, historyProductFilter, historyTypeFilter, loadHistory]);

  const filteredOverviewProducts = useMemo(() => {
    const query = overviewSearch.trim().toLowerCase();
    if (!query) return products;
    return products.filter(
      (product) =>
        product.name?.toLowerCase().includes(query) ||
        product.sku?.toLowerCase().includes(query) ||
        product.category?.toLowerCase().includes(query)
    );
  }, [products, overviewSearch]);

  const selectedAdjustProduct = useMemo(
    () => products.find((product) => product._id === adjustProductId) || null,
    [products, adjustProductId]
  );

  const handleRefreshAll = () => {
    loadProducts();
    loadHistory(historyPage, historyLimit, historyProductFilter, historyTypeFilter);
  };

  const handleStockInSubmit = async (event) => {
    event.preventDefault();
    if (stockInSubmitting) return;

    setStockInError('');
    setFeedback({ type: '', message: '' });

    if (!stockInProductId) {
      setStockInError('Please select an active product.');
      return;
    }

    const trimmedQty = stockInQuantity.trim();
    const parsedQty = Number(trimmedQty);
    if (!trimmedQty || !Number.isInteger(parsedQty) || parsedQty < 1) {
      setStockInError('Quantity received must be a positive whole number (1 or greater).');
      return;
    }

    setStockInSubmitting(true);

    try {
      const result = await stockIn(stockInProductId, parsedQty, stockInReason);
      const updatedProduct = result?.product;

      setStockInProductId('');
      setStockInQuantity('');
      setStockInReason('');
      setFeedback({
        type: 'success',
        message: `Added ${formatNumber(parsedQty)} ${updatedProduct?.unit || 'units'} to "${updatedProduct?.name || 'product'}". Updated stock: ${formatNumber(updatedProduct?.quantity ?? 0)}.`,
      });

      setHistoryPage(1);
      await Promise.all([
        loadProducts(),
        loadHistory(1, historyLimit, historyProductFilter, historyTypeFilter),
      ]);
    } catch (error) {
      setStockInError(error.message || 'Failed to record stock-in.');
    } finally {
      setStockInSubmitting(false);
    }
  };

  const handleAdjustSubmit = async (event) => {
    event.preventDefault();
    if (adjustSubmitting) return;

    setAdjustError('');
    setFeedback({ type: '', message: '' });

    if (!selectedAdjustProduct) {
      setAdjustError('Please select an active product.');
      return;
    }

    const trimmedQty = adjustNewQuantity.trim();
    const parsedQty = Number(trimmedQty);
    if (trimmedQty === '' || !Number.isInteger(parsedQty) || parsedQty < 0) {
      setAdjustError('New physical quantity must be a non-negative whole number (0 or greater).');
      return;
    }

    if (parsedQty === selectedAdjustProduct.quantity) {
      setAdjustError(
        `New quantity (${parsedQty}) matches current stock (${selectedAdjustProduct.quantity}). Enter a different quantity to adjust.`
      );
      return;
    }

    if (!adjustReason.trim()) {
      setAdjustError('A reason is required for manual stock adjustments.');
      return;
    }

    setAdjustSubmitting(true);

    try {
      const result = await adjustStock(adjustProductId, parsedQty, adjustReason);
      const updatedProduct = result?.product;

      setAdjustProductId('');
      setAdjustNewQuantity('');
      setAdjustReason('');
      setFeedback({
        type: 'success',
        message: `Adjusted "${updatedProduct?.name || 'product'}" stock from ${formatNumber(selectedAdjustProduct.quantity)} to ${formatNumber(updatedProduct?.quantity ?? parsedQty)}.`,
      });

      setHistoryPage(1);
      await Promise.all([
        loadProducts(),
        loadHistory(1, historyLimit, historyProductFilter, historyTypeFilter),
      ]);
    } catch (error) {
      setAdjustError(error.message || 'Failed to adjust stock.');
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const handleHistoryProductFilterChange = (event) => {
    setHistoryProductFilter(event.target.value);
    setHistoryPage(1);
  };

  const handleHistoryTypeFilterChange = (event) => {
    setHistoryTypeFilter(event.target.value);
    setHistoryPage(1);
  };

  const handleHistoryLimitChange = (event) => {
    setHistoryLimit(Number(event.target.value));
    setHistoryPage(1);
  };

  const handleClearHistoryFilters = () => {
    setHistoryProductFilter('');
    setHistoryTypeFilter('');
    setHistoryPage(1);
  };

  const totalPages = historyData.totalPages || 1;
  const canGoPrev = historyData.currentPage > 1 && !historyLoading;
  const canGoNext = historyData.currentPage < historyData.totalPages && !historyLoading;
  const hasHistoryFilters = Boolean(historyProductFilter || historyTypeFilter);

  return (
    <div className="inventory-page">
      <section className="dashboard-intro-card">
        <div className="dashboard-intro-row">
          <div>
            <p className="dashboard-eyebrow">Stock Control &amp; Audit</p>
            <h2 className="dashboard-heading">Inventory Management</h2>
            <p className="dashboard-description">
              Monitor current stock levels, record incoming stock deliveries, perform physical stock adjustments, and review the full movement audit log.
            </p>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleRefreshAll}
            disabled={productsLoading || historyLoading}
          >
            {productsLoading || historyLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </section>

      {feedback.message && (
        <div
          className={`alert-banner ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
        >
          <p className={feedback.type === 'error' ? 'alert-detail' : 'alert-success-text'}>
            {feedback.message}
          </p>
          <button
            type="button"
            className="btn-dismiss"
            onClick={() => setFeedback({ type: '', message: '' })}
            aria-label="Dismiss notification"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Section A: Inventory Overview */}
      <section className="panel-card" aria-labelledby="inventory-overview-title">
        <div className="panel-header products-toolbar-header">
          <div className="products-title-group">
            <h3 id="inventory-overview-title" className="section-title">Inventory Overview</h3>
            <span className="section-tag">
              {productsLoading
                ? 'Loading...'
                : `${filteredOverviewProducts.length} ${filteredOverviewProducts.length === 1 ? 'item' : 'items'}`}
            </span>
          </div>

          <div className="products-filters">
            <div className="filter-search">
              <label htmlFor="inventory-overview-search" className="sr-only">
                Search inventory by product name, SKU, or category
              </label>
              <input
                id="inventory-overview-search"
                type="search"
                className="form-input filter-input"
                placeholder="Search name, SKU, or category..."
                value={overviewSearch}
                onChange={(event) => setOverviewSearch(event.target.value)}
              />
            </div>

            {overviewSearch.trim() && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setOverviewSearch('')}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {productsLoading ? (
          <div className="state-box" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading inventory levels...</p>
          </div>
        ) : productsError ? (
          <div className="state-box state-box-error" role="alert">
            <p>{productsError}</p>
            <button type="button" className="btn-retry" onClick={() => loadProducts()}>
              Retry
            </button>
          </div>
        ) : filteredOverviewProducts.length === 0 ? (
          <div className="reserved-box">
            <p className="reserved-title">
              {overviewSearch.trim() ? 'No Matching Inventory Items' : 'No Active Products Found'}
            </p>
            <p className="reserved-copy">
              {overviewSearch.trim()
                ? 'Try adjusting your search query to view matching products.'
                : 'Add products in the Products module to begin managing stock levels.'}
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th className="text-right">Available Qty</th>
                  <th className="text-right">Min Stock Level</th>
                  <th>Unit</th>
                  <th>Stock Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredOverviewProducts.map((product) => {
                  const status = getStockStatus(product);

                  return (
                    <tr key={product._id}>
                      <td className="cell-strong">{product.name}</td>
                      <td>
                        <span className="sku-chip">{product.sku}</span>
                      </td>
                      <td>{product.category}</td>
                      <td className="text-right cell-strong">{formatNumber(product.quantity)}</td>
                      <td className="text-right">{formatNumber(product.minStockLevel)}</td>
                      <td>{product.unit}</td>
                      <td>
                        <span className={status.badgeClass}>{status.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sections B & C: Stock In & Stock Adjustment */}
      <div className="inventory-forms-grid">
        {/* Section B: Stock In */}
        <section className="panel-card" aria-labelledby="stock-in-title">
          <div className="panel-header">
            <h3 id="stock-in-title" className="section-title">Stock In</h3>
            <span className="section-tag">Add Stock</span>
          </div>

          <form className="inventory-form" onSubmit={handleStockInSubmit} noValidate>
            {stockInError && (
              <div className="alert-banner alert-error" role="alert">
                <p className="alert-detail">{stockInError}</p>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="stockin-product" className="form-label">
                Product <span className="required-mark">*</span>
              </label>
              <select
                id="stockin-product"
                className="form-input"
                value={stockInProductId}
                onChange={(event) => {
                  setStockInProductId(event.target.value);
                  setStockInError('');
                }}
                disabled={productsLoading || stockInSubmitting}
              >
                <option value="">
                  {productsLoading ? 'Loading active products...' : '-- Select active product --'}
                </option>
                {products.map((product) => (
                  <option key={product._id} value={product._id}>
                    {product.name} ({product.sku}) — Current: {product.quantity} {product.unit}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="stockin-quantity" className="form-label">
                Quantity Received <span className="required-mark">*</span>
              </label>
              <input
                id="stockin-quantity"
                type="number"
                min="1"
                step="1"
                className="form-input"
                placeholder="e.g. 10"
                value={stockInQuantity}
                onChange={(event) => {
                  setStockInQuantity(event.target.value);
                  setStockInError('');
                }}
                disabled={stockInSubmitting}
              />
            </div>

            <div className="form-field">
              <label htmlFor="stockin-reason" className="form-label">
                Reason (Optional)
              </label>
              <input
                id="stockin-reason"
                type="text"
                className="form-input"
                placeholder="e.g. New stock received from supplier"
                value={stockInReason}
                onChange={(event) => setStockInReason(event.target.value)}
                disabled={stockInSubmitting}
              />
            </div>

            <div className="inventory-form-actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={productsLoading || stockInSubmitting}
              >
                {stockInSubmitting ? 'Recording Stock In...' : 'Record Stock In'}
              </button>
            </div>
          </form>
        </section>

        {/* Section C: Stock Adjustment */}
        <section className="panel-card" aria-labelledby="stock-adjustment-title">
          <div className="panel-header">
            <h3 id="stock-adjustment-title" className="section-title">Stock Adjustment</h3>
            <span className="section-tag">Physical Count</span>
          </div>

          <form className="inventory-form" onSubmit={handleAdjustSubmit} noValidate>
            {adjustError && (
              <div className="alert-banner alert-error" role="alert">
                <p className="alert-detail">{adjustError}</p>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="adjust-product" className="form-label">
                Product <span className="required-mark">*</span>
              </label>
              <select
                id="adjust-product"
                className="form-input"
                value={adjustProductId}
                onChange={(event) => {
                  setAdjustProductId(event.target.value);
                  setAdjustError('');
                }}
                disabled={productsLoading || adjustSubmitting}
              >
                <option value="">
                  {productsLoading ? 'Loading active products...' : '-- Select active product --'}
                </option>
                {products.map((product) => (
                  <option key={product._id} value={product._id}>
                    {product.name} ({product.sku}) — Current: {product.quantity} {product.unit}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="adjust-current-qty" className="form-label">
                  Current Quantity
                </label>
                <input
                  id="adjust-current-qty"
                  type="text"
                  className="form-input form-input-readonly"
                  value={
                    selectedAdjustProduct
                      ? `${formatNumber(selectedAdjustProduct.quantity)} ${selectedAdjustProduct.unit}`
                      : '—'
                  }
                  readOnly
                />
              </div>

              <div className="form-field">
                <label htmlFor="adjust-new-qty" className="form-label">
                  New Physical Quantity <span className="required-mark">*</span>
                </label>
                <input
                  id="adjust-new-qty"
                  type="number"
                  min="0"
                  step="1"
                  className="form-input"
                  placeholder="e.g. 20"
                  value={adjustNewQuantity}
                  onChange={(event) => {
                    setAdjustNewQuantity(event.target.value);
                    setAdjustError('');
                  }}
                  disabled={adjustSubmitting}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="adjust-reason" className="form-label">
                Reason <span className="required-mark">*</span>
              </label>
              <input
                id="adjust-reason"
                type="text"
                className="form-input"
                placeholder="e.g. Physical stock verification"
                value={adjustReason}
                onChange={(event) => {
                  setAdjustReason(event.target.value);
                  setAdjustError('');
                }}
                disabled={adjustSubmitting}
              />
            </div>

            <div className="inventory-form-actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={productsLoading || adjustSubmitting}
              >
                {adjustSubmitting ? 'Applying Adjustment...' : 'Apply Adjustment'}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Section D: Inventory Movement History */}
      <section className="panel-card" aria-labelledby="inventory-history-title">
        <div className="panel-header products-toolbar-header">
          <div className="products-title-group">
            <h3 id="inventory-history-title" className="section-title">Inventory Movement History</h3>
            <span className="section-tag">
              {historyLoading
                ? 'Loading...'
                : `${formatNumber(historyData.totalRecords)} ${historyData.totalRecords === 1 ? 'movement' : 'movements'}`}
            </span>
          </div>

          <div className="products-filters">
            <div>
              <label htmlFor="history-product-filter" className="sr-only">
                Filter movements by product
              </label>
              <select
                id="history-product-filter"
                className="form-input filter-select"
                value={historyProductFilter}
                onChange={handleHistoryProductFilterChange}
                disabled={historyLoading}
              >
                <option value="">All Products</option>
                {products.map((product) => (
                  <option key={product._id} value={product._id}>
                    {product.name} ({product.sku})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="history-type-filter" className="sr-only">
                Filter movements by type
              </label>
              <select
                id="history-type-filter"
                className="form-input filter-select"
                value={historyTypeFilter}
                onChange={handleHistoryTypeFilterChange}
                disabled={historyLoading}
              >
                <option value="">All Movement Types</option>
                {MOVEMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sales-pagination-size">
              <label htmlFor="history-page-limit" className="form-label">
                Per Page
              </label>
              <select
                id="history-page-limit"
                className="form-input sales-limit-select"
                value={historyLimit}
                onChange={handleHistoryLimitChange}
                disabled={historyLoading}
              >
                {PAGE_LIMIT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            {hasHistoryFilters && (
              <button
                type="button"
                className="btn-secondary"
                onClick={handleClearHistoryFilters}
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {historyLoading ? (
          <div className="state-box" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading inventory movement history...</p>
          </div>
        ) : historyError ? (
          <div className="state-box state-box-error" role="alert">
            <p>{historyError}</p>
            <button
              type="button"
              className="btn-retry"
              onClick={() =>
                loadHistory(
                  historyPage,
                  historyLimit,
                  historyProductFilter,
                  historyTypeFilter
                )
              }
            >
              Retry
            </button>
          </div>
        ) : historyData.movements.length === 0 ? (
          <div className="reserved-box">
            <p className="reserved-title">
              {hasHistoryFilters ? 'No Matching Movements Found' : 'No Inventory Movements Recorded'}
            </p>
            <p className="reserved-copy">
              {hasHistoryFilters
                ? 'Try clearing or changing the product or movement type filters.'
                : 'Stock-in entries, sales deductions, and adjustments will appear here.'}
            </p>
            {hasHistoryFilters && (
              <button
                type="button"
                className="btn-secondary"
                onClick={handleClearHistoryFilters}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>Product Name</th>
                    <th>SKU</th>
                    <th>Movement Type</th>
                    <th className="text-right">Qty Changed</th>
                    <th className="text-right">Previous Qty</th>
                    <th className="text-right">New Qty</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {historyData.movements.map((movement) => {
                    const badgeClass =
                      MOVEMENT_BADGE_CLASSES[movement.movementType] || 'badge badge-neutral';
                    const movementLabel =
                      MOVEMENT_LABELS[movement.movementType] || movement.movementType;
                    const unitSuffix = movement.product?.unit ? ` ${movement.product.unit}` : '';

                    return (
                      <tr key={movement._id}>
                        <td className="cell-muted">{formatDateTime(movement.createdAt)}</td>
                        <td className="cell-strong">
                          {movement.product?.name || 'Unavailable Product'}
                        </td>
                        <td>
                          <span className="sku-chip">{movement.product?.sku || '—'}</span>
                        </td>
                        <td>
                          <span className={badgeClass}>{movementLabel}</span>
                        </td>
                        <td className="text-right">
                          {formatNumber(movement.quantity)}
                          {unitSuffix}
                        </td>
                        <td className="text-right">{formatNumber(movement.previousQuantity)}</td>
                        <td className="text-right cell-strong">
                          {formatNumber(movement.newQuantity)}
                        </td>
                        <td>{movement.reason || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span className="pagination-info">
                Page {historyData.currentPage} of {totalPages} (
                {formatNumber(historyData.totalRecords)} total)
              </span>

              <div className="pagination-controls">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setHistoryPage((prev) => Math.max(1, prev - 1))}
                  disabled={!canGoPrev}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setHistoryPage((prev) => prev + 1)}
                  disabled={!canGoNext}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default Inventory;
