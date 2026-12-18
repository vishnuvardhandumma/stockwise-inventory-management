import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductForm from '../components/products/ProductForm.jsx';
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProducts,
  updateProduct,
} from '../services/productService.js';
import { formatINR, formatNumber } from '../utils/formatters.js';

function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
  const [selectedCategory, setSelectedCategory] = useState('');

  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [formModal, setFormModal] = useState({
    isOpen: false,
    mode: 'create',
    product: null,
  });
  const [loadingProductId, setLoadingProductId] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setSearchTerm(urlSearch);
    setDebouncedSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);

      const trimmed = searchTerm.trim();
      if (trimmed !== urlSearch.trim()) {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            if (trimmed) {
              next.set('search', trimmed);
            } else {
              next.delete('search');
            }
            return next;
          },
          { replace: true }
        );
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, urlSearch, setSearchParams]);

  const fetchProducts = useCallback(
    async (isCancelled = () => false) => {
      setLoading(true);
      setListError('');

      try {
        const data = await getProducts({
          search: debouncedSearch,
          category: selectedCategory,
        });

        if (isCancelled()) return;
        setProducts(data);

        setCategories((prev) => {
          const merged = new Set(prev);
          data.forEach((item) => {
            if (item.category) merged.add(item.category);
          });
          return Array.from(merged).sort((a, b) => a.localeCompare(b));
        });
      } catch (error) {
        if (isCancelled()) return;
        setProducts([]);
        setListError(error.message || 'Failed to load products.');
      } finally {
        if (!isCancelled()) {
          setLoading(false);
        }
      }
    },
    [debouncedSearch, selectedCategory]
  );

  useEffect(() => {
    let cancelled = false;
    fetchProducts(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchProducts]);

  const openCreateModal = () => {
    setFormError('');
    setFormModal({
      isOpen: true,
      mode: 'create',
      product: null,
    });
  };

  const openEditModal = async (productId) => {
    setLoadingProductId(productId);
    setFormError('');
    setFeedback({ type: '', message: '' });

    try {
      const latestProduct = await getProductById(productId);
      setFormModal({
        isOpen: true,
        mode: 'edit',
        product: latestProduct,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Failed to load product details for editing.',
      });
    } finally {
      setLoadingProductId('');
    }
  };

  const closeFormModal = () => {
    if (formSubmitting) return;
    setFormModal({ isOpen: false, mode: 'create', product: null });
    setFormError('');
  };

  const handleFormSubmit = async (payload) => {
    setFormSubmitting(true);
    setFormError('');

    try {
      if (formModal.mode === 'edit' && formModal.product?._id) {
        const updated = await updateProduct(formModal.product._id, payload);
        setFeedback({
          type: 'success',
          message: `Product "${updated?.name || payload.name}" updated successfully.`,
        });
      } else {
        const created = await createProduct(payload);
        setFeedback({
          type: 'success',
          message: `Product "${created?.name || payload.name}" created successfully.`,
        });
      }

      setFormModal({ isOpen: false, mode: 'create', product: null });
      await fetchProducts();
    } catch (error) {
      const validationDetails = Array.isArray(error.data?.errors)
        ? error.data.errors.map((err) => err.message).join(' ')
        : '';
      setFormError(validationDetails || error.message || 'Unable to save product.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const openDeleteDialog = (product) => {
    setDeleteError('');
    setDeleteTarget(product);
  };

  const closeDeleteDialog = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError('');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?._id || deleting) return;
    setDeleting(true);
    setDeleteError('');

    try {
      await deleteProduct(deleteTarget._id);
      const removedName = deleteTarget.name;
      setDeleteTarget(null);
      setFeedback({
        type: 'success',
        message: `Product "${removedName}" was soft-deleted and removed from active inventory.`,
      });
      await fetchProducts();
    } catch (error) {
      setDeleteError(error.message || 'Failed to delete product.');
    } finally {
      setDeleting(false);
    }
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setSelectedCategory('');
    if (searchParams.has('search')) {
      const next = new URLSearchParams(searchParams);
      next.delete('search');
      setSearchParams(next, { replace: true });
    }
  };

  const hasActiveFilters = Boolean(searchTerm.trim() || selectedCategory);

  return (
    <div className="products-page">
      <section className="dashboard-intro-card">
        <div className="dashboard-intro-row">
          <div>
            <p className="dashboard-eyebrow">Catalog Management</p>
            <h2 className="dashboard-heading">Products</h2>
            <p className="dashboard-description">
              Manage active catalog items, pricing, minimum stock thresholds, and unique SKUs. Stock quantities are controlled exclusively through Inventory operations.
            </p>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => fetchProducts()}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={openCreateModal}
            >
              + Add Product
            </button>
          </div>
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

      <section className="panel-card" aria-labelledby="products-list-title">
        <div className="panel-header products-toolbar-header">
          <div className="products-title-group">
            <h3 id="products-list-title" className="section-title">Product Catalog</h3>
            <span className="section-tag">
              {loading ? 'Loading...' : `${products.length} ${products.length === 1 ? 'product' : 'products'}`}
            </span>
          </div>

          <div className="products-filters">
            <div className="filter-search">
              <label htmlFor="product-search" className="sr-only">
                Search by product name or SKU
              </label>
              <input
                id="product-search"
                type="search"
                className="form-input filter-input"
                placeholder="Search by name or SKU..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <div>
              <label htmlFor="product-category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="product-category-filter"
                className="form-input filter-select"
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn-secondary"
                onClick={handleClearFilters}
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="state-box" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading products...</p>
          </div>
        ) : listError ? (
          <div className="state-box state-box-error" role="alert">
            <p>{listError}</p>
            <button
              type="button"
              className="btn-retry"
              onClick={() => fetchProducts()}
            >
              Retry
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="reserved-box">
            <p className="reserved-title">
              {hasActiveFilters ? 'No Matching Products Found' : 'No Products Available'}
            </p>
            <p className="reserved-copy">
              {hasActiveFilters
                ? 'Try adjusting your search query or clearing the category filter.'
                : 'Your active product catalog is empty. Click "Add Product" to create your first item.'}
            </p>
            {hasActiveFilters ? (
              <button type="button" className="btn-secondary" onClick={handleClearFilters}>
                Reset Filters
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={openCreateModal}>
                + Add Product
              </button>
            )}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th className="text-right">Selling Price</th>
                  <th className="text-right">Cost Price</th>
                  <th className="text-right">Available Qty</th>
                  <th className="text-right">Min Stock</th>
                  <th>Unit</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const isLowStock = product.quantity <= product.minStockLevel;
                  const isFetchingEdit = loadingProductId === product._id;

                  return (
                    <tr key={product._id}>
                      <td>
                        <div className="cell-strong">{product.name}</div>
                        {product.description && (
                          <div className="product-desc-sub">{product.description}</div>
                        )}
                      </td>
                      <td>
                        <span className="sku-chip">{product.sku}</span>
                      </td>
                      <td>{product.category}</td>
                      <td className="text-right cell-strong">{formatINR(product.price)}</td>
                      <td className="text-right">{formatINR(product.costPrice)}</td>
                      <td className="text-right">
                        <span className={isLowStock ? 'qty-warning' : 'cell-strong'}>
                          {formatNumber(product.quantity)}
                        </span>
                      </td>
                      <td className="text-right">{formatNumber(product.minStockLevel)}</td>
                      <td>{product.unit}</td>
                      <td>
                        <span className={`badge ${product.isActive ? 'badge-success' : 'badge-neutral'}`}>
                          {product.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn-table-edit"
                            onClick={() => openEditModal(product._id)}
                            disabled={Boolean(loadingProductId)}
                          >
                            {isFetchingEdit ? 'Loading...' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            className="btn-table-delete"
                            onClick={() => openDeleteDialog(product)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ProductForm
        isOpen={formModal.isOpen}
        mode={formModal.mode}
        initialData={formModal.product}
        submitting={formSubmitting}
        serverError={formError}
        onSubmit={handleFormSubmit}
        onCancel={closeFormModal}
      />

      {deleteTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-product-title"
        >
          <div className="modal-card modal-card-compact">
            <div className="modal-header">
              <div>
                <p className="modal-eyebrow">Confirm Soft Delete</p>
                <h3 id="delete-product-title" className="modal-title">
                  Delete Product
                </h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeDeleteDialog}
                disabled={deleting}
                aria-label="Close delete confirmation"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            <div className="confirm-body">
              {deleteError && (
                <div className="alert-banner alert-error" role="alert">
                  <p className="alert-detail">{deleteError}</p>
                </div>
              )}

              <p className="confirm-text">
                Are you sure you want to delete <strong>{deleteTarget.name}</strong> (
                <span className="sku-chip">{deleteTarget.sku}</span>)?
              </p>
              <p className="confirm-note">
                This performs a <strong>soft delete</strong>: the product will be marked inactive and hidden from the active catalog, while existing sales and inventory movement records remain preserved in the database.
              </p>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={closeDeleteDialog}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Confirm Soft Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Products;
