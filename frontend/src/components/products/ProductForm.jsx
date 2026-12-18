import { useEffect, useState } from 'react';

const SUPPORTED_UNITS = ['piece', 'kg', 'gram', 'litre', 'ml', 'box', 'pack'];

const buildInitialValues = (initialData) => ({
  name: initialData?.name ?? '',
  sku: initialData?.sku ?? '',
  description: initialData?.description ?? '',
  category: initialData?.category ?? '',
  price: initialData?.price !== undefined && initialData?.price !== null ? String(initialData.price) : '',
  costPrice:
    initialData?.costPrice !== undefined && initialData?.costPrice !== null
      ? String(initialData.costPrice)
      : '',
  minStockLevel:
    initialData?.minStockLevel !== undefined && initialData?.minStockLevel !== null
      ? String(initialData.minStockLevel)
      : '5',
  unit: initialData?.unit || 'piece',
});

const validateFields = (values) => {
  const errors = {};

  if (!values.name.trim()) {
    errors.name = 'Product name is required.';
  }

  if (!values.sku.trim()) {
    errors.sku = 'SKU is required.';
  }

  if (!values.category.trim()) {
    errors.category = 'Category is required.';
  }

  if (values.price.trim() === '') {
    errors.price = 'Selling price is required.';
  } else {
    const parsedPrice = Number(values.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      errors.price = 'Selling price must be 0 or greater.';
    }
  }

  if (values.costPrice.trim() === '') {
    errors.costPrice = 'Cost price is required.';
  } else {
    const parsedCost = Number(values.costPrice);
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      errors.costPrice = 'Cost price must be 0 or greater.';
    }
  }

  if (values.minStockLevel.trim() !== '') {
    const parsedMinStock = Number(values.minStockLevel);
    if (!Number.isInteger(parsedMinStock) || parsedMinStock < 0) {
      errors.minStockLevel = 'Minimum stock level must be a non-negative whole number.';
    }
  }

  if (!SUPPORTED_UNITS.includes(values.unit)) {
    errors.unit = 'Please select a valid unit.';
  }

  return errors;
};

function ProductForm({
  isOpen,
  mode = 'create',
  initialData = null,
  submitting = false,
  serverError = '',
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState(() => buildInitialValues(initialData));
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      setValues(buildInitialValues(initialData));
      setFieldErrors({});
    }
  }, [isOpen, initialData, mode]);

  if (!isOpen) return null;

  const isEdit = mode === 'edit';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (submitting) return;

    const validationErrors = validateFields(values);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    const payload = {
      name: values.name.trim(),
      sku: values.sku.trim().toUpperCase(),
      description: values.description.trim(),
      category: values.category.trim(),
      price: Number(values.price),
      costPrice: Number(values.costPrice),
      minStockLevel: values.minStockLevel.trim() === '' ? 5 : Number(values.minStockLevel),
      unit: values.unit,
    };

    onSubmit(payload);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <p className="modal-eyebrow">{isEdit ? 'Edit Catalog Item' : 'New Catalog Item'}</p>
            <h3 id="product-form-title" className="modal-title">
              {isEdit ? 'Edit Product' : 'Add Product'}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close product form"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <form className="product-form" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="alert-banner alert-error" role="alert">
              <p className="alert-detail">{serverError}</p>
            </div>
          )}

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="product-name" className="form-label">
                Product Name <span className="required-mark">*</span>
              </label>
              <input
                id="product-name"
                name="name"
                type="text"
                className={`form-input ${fieldErrors.name ? 'form-input-error' : ''}`}
                placeholder="e.g. Wireless Optical Mouse"
                value={values.name}
                onChange={handleChange}
                disabled={submitting}
                required
              />
              {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="product-sku" className="form-label">
                SKU <span className="required-mark">*</span>
              </label>
              <input
                id="product-sku"
                name="sku"
                type="text"
                className={`form-input ${fieldErrors.sku ? 'form-input-error' : ''}`}
                placeholder="e.g. SW-MOUSE-001"
                value={values.sku}
                onChange={handleChange}
                disabled={submitting}
                required
              />
              {fieldErrors.sku && <span className="field-error">{fieldErrors.sku}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="product-category" className="form-label">
                Category <span className="required-mark">*</span>
              </label>
              <input
                id="product-category"
                name="category"
                type="text"
                className={`form-input ${fieldErrors.category ? 'form-input-error' : ''}`}
                placeholder="e.g. Electronics"
                value={values.category}
                onChange={handleChange}
                disabled={submitting}
                required
              />
              {fieldErrors.category && <span className="field-error">{fieldErrors.category}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="product-unit" className="form-label">
                Unit
              </label>
              <select
                id="product-unit"
                name="unit"
                className={`form-input ${fieldErrors.unit ? 'form-input-error' : ''}`}
                value={values.unit}
                onChange={handleChange}
                disabled={submitting}
              >
                {SUPPORTED_UNITS.map((unitOption) => (
                  <option key={unitOption} value={unitOption}>
                    {unitOption}
                  </option>
                ))}
              </select>
              {fieldErrors.unit && <span className="field-error">{fieldErrors.unit}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="product-price" className="form-label">
                Selling Price (₹) <span className="required-mark">*</span>
              </label>
              <input
                id="product-price"
                name="price"
                type="number"
                min="0"
                step="0.01"
                className={`form-input ${fieldErrors.price ? 'form-input-error' : ''}`}
                placeholder="0.00"
                value={values.price}
                onChange={handleChange}
                disabled={submitting}
                required
              />
              {fieldErrors.price && <span className="field-error">{fieldErrors.price}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="product-cost-price" className="form-label">
                Cost Price (₹) <span className="required-mark">*</span>
              </label>
              <input
                id="product-cost-price"
                name="costPrice"
                type="number"
                min="0"
                step="0.01"
                className={`form-input ${fieldErrors.costPrice ? 'form-input-error' : ''}`}
                placeholder="0.00"
                value={values.costPrice}
                onChange={handleChange}
                disabled={submitting}
                required
              />
              {fieldErrors.costPrice && <span className="field-error">{fieldErrors.costPrice}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="product-min-stock" className="form-label">
                Minimum Stock Level
              </label>
              <input
                id="product-min-stock"
                name="minStockLevel"
                type="number"
                min="0"
                step="1"
                className={`form-input ${fieldErrors.minStockLevel ? 'form-input-error' : ''}`}
                placeholder="5"
                value={values.minStockLevel}
                onChange={handleChange}
                disabled={submitting}
              />
              {fieldErrors.minStockLevel && (
                <span className="field-error">{fieldErrors.minStockLevel}</span>
              )}
            </div>

            <div className="form-field form-field-full">
              <label htmlFor="product-description" className="form-label">
                Description
              </label>
              <textarea
                id="product-description"
                name="description"
                rows="3"
                className="form-input form-textarea"
                placeholder="Optional product description..."
                value={values.description}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
          </div>

          <p className="form-note">
            {isEdit
              ? 'Stock quantity cannot be edited here. Use Inventory Stock-In or Adjustments to update quantities.'
              : 'New products start with 0 stock quantity. Use Inventory Stock-In after creation to add opening stock.'}
          </p>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onCancel}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting
                ? isEdit
                  ? 'Saving Changes...'
                  : 'Creating Product...'
                : isEdit
                  ? 'Save Changes'
                  : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProductForm;
