const Product = require('../models/Product');

const ALLOWED_PRODUCT_FIELDS = [
  'name',
  'sku',
  'description',
  'category',
  'price',
  'costPrice',
  'minStockLevel',
  'unit',
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const pickAllowedFields = (source, allowedFields = ALLOWED_PRODUCT_FIELDS) => {
  const safeSource = source && typeof source === 'object' ? source : {};
  const result = {};

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(safeSource, field) && safeSource[field] !== undefined) {
      result[field] = safeSource[field];
    }
  }

  return result;
};

const getRestrictedFieldErrors = (source, contextLabel) => {
  const safeSource = source && typeof source === 'object' ? source : {};
  const errors = [];

  if (Object.prototype.hasOwnProperty.call(safeSource, 'quantity') && safeSource.quantity !== undefined) {
    errors.push({
      field: 'quantity',
      message:
        contextLabel === 'create'
          ? 'Stock quantity cannot be set during product creation. New products start with quantity 0; use Inventory Stock-In to add stock.'
          : 'Stock quantity cannot be modified via the Product API. Use Inventory Stock-In or Stock Adjustment instead.',
    });
  }

  if (Object.prototype.hasOwnProperty.call(safeSource, 'isActive') && safeSource.isActive !== undefined) {
    errors.push({
      field: 'isActive',
      message:
        contextLabel === 'create'
          ? 'Product status (isActive) cannot be set during creation.'
          : 'Product status (isActive) cannot be modified through update. Use the delete endpoint to deactivate a product.',
    });
  }

  return errors;
};

/**
 * Create a new product with initial quantity locked to 0 and isActive locked to true.
 * POST /api/products
 */
const createProduct = async (req, res, next) => {
  try {
    const restrictedErrors = getRestrictedFieldErrors(req.body, 'create');
    if (restrictedErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: restrictedErrors.map((err) => err.message).join(' '),
        errors: restrictedErrors,
      });
    }

    const productData = {
      ...pickAllowedFields(req.body),
      quantity: 0,
      isActive: true,
    };

    const product = await Product.create(productData);

    return res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Fetch all active products with optional search (name or SKU) and category filter.
 * GET /api/products
 */
const getProducts = async (req, res, next) => {
  try {
    const { search, category } = req.query;
    const filter = { isActive: true };

    if (typeof search === 'string' && search.trim()) {
      const safeSearch = escapeRegex(search.trim());
      const searchRegex = new RegExp(safeSearch, 'i');
      filter.$or = [{ name: searchRegex }, { sku: searchRegex }];
    }

    if (typeof category === 'string' && category.trim()) {
      const safeCategory = escapeRegex(category.trim());
      filter.category = new RegExp(`^${safeCategory}$`, 'i');
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Products retrieved successfully.',
      data: products,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Fetch a single active product by ID.
 * GET /api/products/:id
 */
const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, isActive: true });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Product retrieved successfully.',
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Update an active product by ID using Mongoose validators.
 * Rejects quantity and isActive modifications and disallows _id, createdAt, updatedAt.
 * PUT /api/products/:id
 */
const updateProduct = async (req, res, next) => {
  try {
    const restrictedErrors = getRestrictedFieldErrors(req.body, 'update');
    if (restrictedErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: restrictedErrors.map((err) => err.message).join(' '),
        errors: restrictedErrors,
      });
    }

    const updates = pickAllowedFields(req.body);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid product fields provided for update.',
      });
    }

    const updatedProduct = await Product.findOneAndUpdate(
      { _id: req.params.id, isActive: true },
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      data: updatedProduct,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Soft delete an active product by setting isActive to false.
 * DELETE /api/products/:id
 */
const deleteProduct = async (req, res, next) => {
  try {
    const deletedProduct = await Product.findOneAndUpdate(
      { _id: req.params.id, isActive: true },
      { $set: { isActive: false } },
      { returnDocument: 'after' }
    );

    if (!deletedProduct) {
      return res.status(404).json({
        success: false,
        message: 'Product not found or already inactive.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Product deleted successfully.',
      data: deletedProduct,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
