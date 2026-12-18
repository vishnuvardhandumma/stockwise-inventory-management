import { useCallback, useEffect, useMemo, useState } from 'react';
import { getProducts } from '../services/productService.js';
import { createSale, getSales } from '../services/saleService.js';
import { formatDateTime, formatINR, formatNumber } from '../utils/formatters.js';

const DEFAULT_PAGE_LIMIT = 10;
const PAGE_LIMIT_OPTIONS = [2, 5, 10, 20];

const shortenId = (id) => {
  if (!id || typeof id !== 'string') return '—';
  return id.length > 8 ? `...${id.slice(-8)}` : id;
};

function Sales() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');

  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantityInput, setQuantityInput] = useState('1');
  const [cart, setCart] = useState([]);
  const [cartError, setCartError] = useState('');

  const [submittingSale, setSubmittingSale] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [salesData, setSalesData] = useState({
    sales: [],
    totalRecords: 0,
    currentPage: 1,
    totalPages: 0,
    limit: DEFAULT_PAGE_LIMIT,
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_LIMIT);
  const [salesLoading, setSalesLoading] = useState(true);
  const [salesError, setSalesError] = useState('');

  const [selectedSale, setSelectedSale] = useState(null);

  const loadProducts = useCallback(async (isCancelled = () => false) => {
    setProductsLoading(true);
    setProductsError('');

    try {
      const list = await getProducts();
      if (isCancelled()) return;
      setProducts(list);
      setCart((prevCart) =>
        prevCart.map((cartItem) => {
          const latest = list.find((p) => p._id === cartItem.product._id);
          return latest ? { ...cartItem, product: latest } : cartItem;
        })
      );
    } catch (error) {
      if (isCancelled()) return;
      setProductsError(error.message || 'Failed to load active products.');
    } finally {
      if (!isCancelled()) {
        setProductsLoading(false);
      }
    }
  }, []);

  const loadSales = useCallback(
    async (targetPage = page, targetLimit = limit, isCancelled = () => false) => {
      setSalesLoading(true);
      setSalesError('');

      try {
        const result = await getSales(targetPage, targetLimit);
        if (isCancelled()) return;
        setSalesData(result);
      } catch (error) {
        if (isCancelled()) return;
        setSalesError(error.message || 'Failed to load sales history.');
      } finally {
        if (!isCancelled()) {
          setSalesLoading(false);
        }
      }
    },
    [page, limit]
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
    loadSales(page, limit, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [page, limit, loadSales]);

  const selectedProduct = useMemo(
    () => products.find((p) => p._id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const estimatedTotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const qty = Number(item.quantity);
        if (!Number.isInteger(qty) || qty < 1) return sum;
        return sum + qty * Number(item.product.price || 0);
      }, 0),
    [cart]
  );

  const handleRefreshAll = () => {
    loadProducts();
    loadSales(page, limit);
  };

  const handleAddToCart = (event) => {
    event.preventDefault();
    setCartError('');
    setFeedback({ type: '', message: '' });

    if (!selectedProduct) {
      setCartError('Please select an active product.');
      return;
    }

    if (cart.some((item) => item.product._id === selectedProduct._id)) {
      setCartError(
        `"${selectedProduct.name}" is already in the cart. Update its quantity directly in the cart table below.`
      );
      return;
    }

    if (selectedProduct.quantity <= 0) {
      setCartError(
        `"${selectedProduct.name}" is currently out of stock (0 ${selectedProduct.unit} available).`
      );
      return;
    }

    const trimmedQty = quantityInput.trim();
    const parsedQty = Number(trimmedQty);

    if (!trimmedQty || !Number.isInteger(parsedQty) || parsedQty < 1) {
      setCartError('Quantity must be a positive whole number (1 or greater).');
      return;
    }

    if (parsedQty > selectedProduct.quantity) {
      setCartError(
        `Requested quantity (${parsedQty}) exceeds available stock (${selectedProduct.quantity} ${selectedProduct.unit}) for ${selectedProduct.name}.`
      );
      return;
    }

    setCart((prev) => [...prev, { product: selectedProduct, quantity: parsedQty }]);
    setSelectedProductId('');
    setQuantityInput('1');
  };

  const handleCartQuantityChange = (productId, rawValue) => {
    setCartError('');

    const targetItem = cart.find((item) => item.product._id === productId);
    if (!targetItem) return;

    const trimmed = String(rawValue).trim();
    const parsed = Number(trimmed);

    if (!trimmed || !Number.isInteger(parsed) || parsed < 1) {
      setCartError(
        `Quantity for "${targetItem.product.name}" must be a positive whole number.`
      );
      setCart((prev) =>
        prev.map((item) =>
          item.product._id === productId ? { ...item, quantity: rawValue } : item
        )
      );
      return;
    }

    if (parsed > targetItem.product.quantity) {
      setCartError(
        `Quantity for "${targetItem.product.name}" cannot exceed available stock (${targetItem.product.quantity} ${targetItem.product.unit}).`
      );
      setCart((prev) =>
        prev.map((item) =>
          item.product._id === productId ? { ...item, quantity: rawValue } : item
        )
      );
      return;
    }

    setCart((prev) =>
      prev.map((item) =>
        item.product._id === productId ? { ...item, quantity: parsed } : item
      )
    );
  };

  const handleStepCartQuantity = (productId, delta) => {
    const targetItem = cart.find((item) => item.product._id === productId);
    if (!targetItem) return;
    const current = Number.isInteger(Number(targetItem.quantity))
      ? Number(targetItem.quantity)
      : 1;
    const nextQty = current + delta;
    if (nextQty < 1 || nextQty > targetItem.product.quantity) return;
    setCartError('');
    setCart((prev) =>
      prev.map((item) =>
        item.product._id === productId ? { ...item, quantity: nextQty } : item
      )
    );
  };

  const handleRemoveFromCart = (productId) => {
    setCartError('');
    setCart((prev) => prev.filter((item) => item.product._id !== productId));
  };

  const handleClearCart = () => {
    setCartError('');
    setCart([]);
  };

  const handleSubmitSale = async () => {
    if (submittingSale) return;

    setCartError('');
    setFeedback({ type: '', message: '' });

    if (cart.length === 0) {
      setCartError('Cannot submit an empty cart. Please add at least one product.');
      return;
    }

    for (const item of cart) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        setCartError(
          `Invalid quantity for "${item.product.name}". Quantity must be a positive whole number.`
        );
        return;
      }
      if (qty > item.product.quantity) {
        setCartError(
          `Quantity for "${item.product.name}" (${qty}) exceeds available stock (${item.product.quantity}).`
        );
        return;
      }
    }

    setSubmittingSale(true);

    try {
      const payloadItems = cart.map((item) => ({
        product: item.product._id,
        quantity: Number(item.quantity),
      }));

      const recordedSale = await createSale(payloadItems);

      setCart([]);
      setSelectedProductId('');
      setQuantityInput('1');
      setFeedback({
        type: 'success',
        message: `Sale ${shortenId(recordedSale?._id)} recorded successfully for ${formatINR(recordedSale?.totalAmount ?? 0)}.`,
      });

      setPage(1);
      await Promise.all([loadProducts(), loadSales(1, limit)]);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Unable to record sale.',
      });
    } finally {
      setSubmittingSale(false);
    }
  };

  const handleLimitChange = (event) => {
    const nextLimit = Number(event.target.value);
    setLimit(nextLimit);
    setPage(1);
  };

  const totalPages = salesData.totalPages || 1;
  const canGoPrev = salesData.currentPage > 1 && !salesLoading;
  const canGoNext = salesData.currentPage < salesData.totalPages && !salesLoading;

  return (
    <div className="sales-page">
      <section className="dashboard-intro-card">
        <div className="dashboard-intro-row">
          <div>
            <p className="dashboard-eyebrow">Point of Sale &amp; History</p>
            <h2 className="dashboard-heading">Sales Management</h2>
            <p className="dashboard-description">
              Record multi-item sales with server-authoritative pricing and atomic stock deduction, and review past transactions.
            </p>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleRefreshAll}
            disabled={productsLoading || salesLoading}
          >
            {productsLoading || salesLoading ? 'Refreshing...' : 'Refresh'}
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
            aria-label="Dismiss message"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Section A: Create New Sale */}
      <section className="panel-card" aria-labelledby="create-sale-title">
        <div className="panel-header">
          <h3 id="create-sale-title" className="section-title">Create New Sale</h3>
          <span className="section-tag">
            {cart.length} {cart.length === 1 ? 'item' : 'items'} in cart
          </span>
        </div>

        {productsError && (
          <div className="state-box state-box-error" role="alert">
            <p>{productsError}</p>
            <button type="button" className="btn-retry" onClick={() => loadProducts()}>
              Retry Loading Products
            </button>
          </div>
        )}

        <form className="sale-add-form" onSubmit={handleAddToCart} noValidate>
          <div className="sale-picker-grid">
            <div className="form-field">
              <label htmlFor="sale-product-select" className="form-label">
                Select Active Product <span className="required-mark">*</span>
              </label>
              <select
                id="sale-product-select"
                className="form-input"
                value={selectedProductId}
                onChange={(event) => {
                  setSelectedProductId(event.target.value);
                  setCartError('');
                }}
                disabled={productsLoading || submittingSale}
              >
                <option value="">
                  {productsLoading ? 'Loading active products...' : '-- Choose a product --'}
                </option>
                {products.map((product) => (
                  <option key={product._id} value={product._id}>
                    {product.name} ({product.sku}) — {formatINR(product.price)} — Stock: {product.quantity} {product.unit}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field sale-qty-field">
              <label htmlFor="sale-quantity-input" className="form-label">
                Quantity <span className="required-mark">*</span>
              </label>
              <input
                id="sale-quantity-input"
                type="number"
                min="1"
                step="1"
                className="form-input"
                value={quantityInput}
                onChange={(event) => {
                  setQuantityInput(event.target.value);
                  setCartError('');
                }}
                disabled={submittingSale}
              />
            </div>

            <div className="sale-add-btn-wrap">
              <button
                type="submit"
                className="btn-secondary sale-add-btn"
                disabled={productsLoading || submittingSale}
              >
                Add to Cart
              </button>
            </div>
          </div>

          {selectedProduct && (
            <div className="selected-product-summary" aria-live="polite">
              <div className="summary-pill">
                <span className="summary-pill-label">Product</span>
                <span className="summary-pill-value">{selectedProduct.name}</span>
              </div>
              <div className="summary-pill">
                <span className="summary-pill-label">SKU</span>
                <span className="sku-chip">{selectedProduct.sku}</span>
              </div>
              <div className="summary-pill">
                <span className="summary-pill-label">Selling Price</span>
                <span className="summary-pill-value">{formatINR(selectedProduct.price)}</span>
              </div>
              <div className="summary-pill">
                <span className="summary-pill-label">Available Stock</span>
                <span
                  className={
                    selectedProduct.quantity <= selectedProduct.minStockLevel
                      ? 'qty-warning'
                      : 'summary-pill-value'
                  }
                >
                  {formatNumber(selectedProduct.quantity)} {selectedProduct.unit}
                </span>
              </div>
            </div>
          )}

          {cartError && (
            <div className="alert-banner alert-error" role="alert">
              <p className="alert-detail">{cartError}</p>
            </div>
          )}
        </form>

        {cart.length === 0 ? (
          <div className="reserved-box">
            <p className="reserved-title">Sale Cart is Empty</p>
            <p className="reserved-copy">
              Select an active product above and click &ldquo;Add to Cart&rdquo; to build a sale.
            </p>
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th className="text-right">Unit Price (Est.)</th>
                    <th className="text-right">Available</th>
                    <th>Quantity</th>
                    <th className="text-right">Est. Subtotal</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {cart.map((item) => {
                    const numericQty = Number(item.quantity);
                    const isValidQty =
                      Number.isInteger(numericQty) &&
                      numericQty >= 1 &&
                      numericQty <= item.product.quantity;
                    const estSubtotal = isValidQty
                      ? numericQty * Number(item.product.price || 0)
                      : 0;

                    return (
                      <tr key={item.product._id}>
                        <td className="cell-strong">{item.product.name}</td>
                        <td>
                          <span className="sku-chip">{item.product.sku}</span>
                        </td>
                        <td className="text-right">{formatINR(item.product.price)}</td>
                        <td className="text-right">
                          {formatNumber(item.product.quantity)} {item.product.unit}
                        </td>
                        <td>
                          <div className="cart-qty-control">
                            <button
                              type="button"
                              className="qty-step-btn"
                              onClick={() => handleStepCartQuantity(item.product._id, -1)}
                              disabled={submittingSale || !isValidQty || numericQty <= 1}
                              aria-label={`Decrease quantity for ${item.product.name}`}
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min="1"
                              max={item.product.quantity}
                              step="1"
                              className={`form-input cart-qty-input ${!isValidQty ? 'form-input-error' : ''}`}
                              aria-label={`Quantity for ${item.product.name}`}
                              value={item.quantity}
                              onChange={(event) =>
                                handleCartQuantityChange(item.product._id, event.target.value)
                              }
                              disabled={submittingSale}
                            />
                            <button
                              type="button"
                              className="qty-step-btn"
                              onClick={() => handleStepCartQuantity(item.product._id, 1)}
                              disabled={
                                submittingSale ||
                                !isValidQty ||
                                numericQty >= item.product.quantity
                              }
                              aria-label={`Increase quantity for ${item.product.name}`}
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="text-right cell-strong">{formatINR(estSubtotal)}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn-table-delete"
                            onClick={() => handleRemoveFromCart(item.product._id)}
                            disabled={submittingSale}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="sale-summary-bar">
              <div className="sale-estimate-block">
                <span className="sale-estimate-label">Estimated Total</span>
                <span className="sale-estimate-value">{formatINR(estimatedTotal)}</span>
                <span className="sale-estimate-note">
                  Estimate only — final unit prices, totals, and stock availability are calculated and enforced by the backend.
                </span>
              </div>

              <div className="sale-submit-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleClearCart}
                  disabled={submittingSale}
                >
                  Clear Cart
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleSubmitSale}
                  disabled={submittingSale}
                >
                  {submittingSale ? 'Recording Sale...' : 'Complete Sale'}
                </button>
              </div>
            </div>
          </>
        )}

        {cart.length === 0 && (
          <div className="sale-empty-submit-row">
            <span className="sale-estimate-note">
              Estimate only — final unit prices and totals are always computed by the server.
            </span>
            <button
              type="button"
              className="btn-primary"
              onClick={handleSubmitSale}
              disabled={submittingSale}
            >
              {submittingSale ? 'Recording Sale...' : 'Complete Sale'}
            </button>
          </div>
        )}
      </section>

      {/* Section B: Sales History */}
      <section className="panel-card" aria-labelledby="sales-history-title">
        <div className="panel-header products-toolbar-header">
          <div className="products-title-group">
            <h3 id="sales-history-title" className="section-title">Sales History</h3>
            <span className="section-tag">
              {salesLoading
                ? 'Loading...'
                : `${formatNumber(salesData.totalRecords)} ${salesData.totalRecords === 1 ? 'record' : 'records'}`}
            </span>
          </div>

          <div className="sales-pagination-size">
            <label htmlFor="sales-page-limit" className="form-label">
              Per Page
            </label>
            <select
              id="sales-page-limit"
              className="form-input sales-limit-select"
              value={limit}
              onChange={handleLimitChange}
              disabled={salesLoading}
            >
              {PAGE_LIMIT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>

        {salesLoading ? (
          <div className="state-box" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading sales history...</p>
          </div>
        ) : salesError ? (
          <div className="state-box state-box-error" role="alert">
            <p>{salesError}</p>
            <button
              type="button"
              className="btn-retry"
              onClick={() => loadSales(page, limit)}
            >
              Retry
            </button>
          </div>
        ) : salesData.sales.length === 0 ? (
          <div className="reserved-box">
            <p className="reserved-title">No Sales Recorded Yet</p>
            <p className="reserved-copy">
              Completed sales will appear here with line-item breakdowns and authoritative server totals.
            </p>
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sale ID</th>
                    <th>Date &amp; Time</th>
                    <th className="text-right">Number of Items</th>
                    <th className="text-right">Total Amount</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {salesData.sales.map((sale) => {
                    const lineCount = Array.isArray(sale.items) ? sale.items.length : 0;

                    return (
                      <tr key={sale._id}>
                        <td>
                          <span className="sku-chip" title={sale._id}>
                            {shortenId(sale._id)}
                          </span>
                        </td>
                        <td className="cell-muted">{formatDateTime(sale.createdAt)}</td>
                        <td className="text-right">
                          {formatNumber(lineCount)} {lineCount === 1 ? 'item' : 'items'}
                        </td>
                        <td className="text-right cell-strong">{formatINR(sale.totalAmount)}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn-table-edit"
                            onClick={() => setSelectedSale(sale)}
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span className="pagination-info">
                Page {salesData.currentPage} of {totalPages} ({formatNumber(salesData.totalRecords)}{' '}
                total)
              </span>

              <div className="pagination-controls">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  disabled={!canGoPrev}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPage((prev) => prev + 1)}
                  disabled={!canGoNext}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Sale Details Modal */}
      {selectedSale && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sale-details-title"
        >
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <p className="modal-eyebrow">Transaction Receipt</p>
                <h3 id="sale-details-title" className="modal-title">
                  Sale Details
                </h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedSale(null)}
                aria-label="Close sale details"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            <div className="sale-details-body">
              <div className="sale-meta-grid">
                <div className="sale-meta-item">
                  <span className="summary-pill-label">Sale ID</span>
                  <span className="sku-chip">{selectedSale._id}</span>
                </div>
                <div className="sale-meta-item">
                  <span className="summary-pill-label">Sale Date</span>
                  <span className="cell-strong">{formatDateTime(selectedSale.createdAt)}</span>
                </div>
              </div>

              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product Name</th>
                      <th>SKU</th>
                      <th className="text-right">Quantity</th>
                      <th className="text-right">Unit Price</th>
                      <th className="text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedSale.items || []).map((item, idx) => (
                      <tr key={item._id || `${item.product}-${idx}`}>
                        <td className="cell-strong">{item.productName}</td>
                        <td>
                          <span className="sku-chip">{item.sku}</span>
                        </td>
                        <td className="text-right">{formatNumber(item.quantity)}</td>
                        <td className="text-right">{formatINR(item.unitPrice)}</td>
                        <td className="text-right cell-strong">{formatINR(item.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="sale-grand-total-row">
                <span>Grand Total</span>
                <strong>{formatINR(selectedSale.totalAmount)}</strong>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => setSelectedSale(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Sales;
