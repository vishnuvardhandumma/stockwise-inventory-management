const mongoose = require('mongoose');
const Product = require('../models/Product');
const InventoryMovement = require('../models/InventoryMovement');

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const ALLOWED_MOVEMENT_TYPES = ['STOCK_IN', 'STOCK_OUT', 'SALE', 'ADJUSTMENT'];
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const isValidObjectIdString = (value) =>
  typeof value === 'string' &&
  OBJECT_ID_REGEX.test(value.trim()) &&
  mongoose.Types.ObjectId.isValid(value.trim());

const parsePagination = (query = {}) => {
  let page = DEFAULT_PAGE;
  let limit = DEFAULT_LIMIT;

  if (query.page !== undefined) {
    const parsedPage = Number(query.page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      return { error: 'Query parameter "page" must be a positive integer.' };
    }
    page = parsedPage;
  }

  if (query.limit !== undefined) {
    const parsedLimit = Number(query.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > MAX_LIMIT) {
      return { error: `Query parameter "limit" must be an integer between 1 and ${MAX_LIMIT}.` };
    }
    limit = parsedLimit;
  }

  return { page, limit };
};

const safeAbortTransaction = async (session) => {
  if (!session) return;
  try {
    if (typeof session.inTransaction !== 'function' || session.inTransaction()) {
      await session.abortTransaction();
    }
  } catch (abortError) {
    // Ignore abort errors so the original failure reason is preserved
  }
};

/**
 * Add stock to an active product inside a MongoDB transaction.
 * POST /api/inventory/stock-in
 */
const stockIn = async (req, res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { productId, quantity, reason } = body;

  const normalizedProductId = typeof productId === 'string' ? productId.trim() : '';
  if (!isValidObjectIdString(normalizedProductId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid productId is required.',
    });
  }

  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({
      success: false,
      message: 'Quantity must be a positive integer.',
    });
  }

  if (reason !== undefined && typeof reason !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Reason must be a string.',
    });
  }

  const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim() : undefined;
  let session;

  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const product = await Product.findById(normalizedProductId).session(session);
    if (!product || !product.isActive) {
      await safeAbortTransaction(session);
      return res.status(404).json({
        success: false,
        message: `Product not found or inactive: ${normalizedProductId}.`,
      });
    }

    const updatedProduct = await Product.findOneAndUpdate(
      { _id: product._id, isActive: true },
      { $inc: { quantity } },
      { returnDocument: 'after', session }
    );

    if (!updatedProduct) {
      await safeAbortTransaction(session);
      return res.status(409).json({
        success: false,
        message: `Product became unavailable during stock-in: ${normalizedProductId}.`,
      });
    }

    const newQuantity = updatedProduct.quantity;
    const previousQuantity = newQuantity - quantity;

    const movement = new InventoryMovement({
      product: product._id,
      movementType: 'STOCK_IN',
      quantity,
      previousQuantity,
      newQuantity,
      ...(cleanReason ? { reason: cleanReason } : {}),
    });
    await movement.save({ session });

    await session.commitTransaction();

    return res.status(200).json({
      success: true,
      message: 'Stock added successfully.',
      data: {
        product: updatedProduct,
        movement,
      },
    });
  } catch (error) {
    await safeAbortTransaction(session);
    return next(error);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

/**
 * Manually adjust product stock to a new non-negative quantity inside a MongoDB transaction.
 * POST /api/inventory/adjustment
 */
const adjustStock = async (req, res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { productId, newQuantity, reason } = body;

  const normalizedProductId = typeof productId === 'string' ? productId.trim() : '';
  if (!isValidObjectIdString(normalizedProductId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid productId is required.',
    });
  }

  if (!Number.isInteger(newQuantity) || newQuantity < 0) {
    return res.status(400).json({
      success: false,
      message: 'newQuantity must be a non-negative integer.',
    });
  }

  if (typeof reason !== 'string' || !reason.trim()) {
    return res.status(400).json({
      success: false,
      message: 'A non-empty reason is required for stock adjustments.',
    });
  }

  const cleanReason = reason.trim();
  let session;

  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const product = await Product.findById(normalizedProductId).session(session);
    if (!product || !product.isActive) {
      await safeAbortTransaction(session);
      return res.status(404).json({
        success: false,
        message: `Product not found or inactive: ${normalizedProductId}.`,
      });
    }

    const previousQuantity = product.quantity;
    const quantityDifference = Math.abs(newQuantity - previousQuantity);

    if (quantityDifference === 0) {
      await safeAbortTransaction(session);
      return res.status(400).json({
        success: false,
        message: 'Adjusted quantity matches current stock level; no change to record.',
      });
    }

    const updatedProduct = await Product.findOneAndUpdate(
      {
        _id: product._id,
        isActive: true,
        quantity: previousQuantity,
      },
      {
        $set: { quantity: newQuantity },
      },
      {
        returnDocument: 'after',
        runValidators: true,
        session,
      }
    );

    if (!updatedProduct) {
      await safeAbortTransaction(session);
      return res.status(409).json({
        success: false,
        message: `Stock changed concurrently or product became inactive: ${normalizedProductId}.`,
      });
    }

    const movement = new InventoryMovement({
      product: product._id,
      movementType: 'ADJUSTMENT',
      quantity: quantityDifference,
      previousQuantity,
      newQuantity: updatedProduct.quantity,
      reason: cleanReason,
    });
    await movement.save({ session });

    await session.commitTransaction();

    return res.status(200).json({
      success: true,
      message: 'Stock adjusted successfully.',
      data: {
        product: updatedProduct,
        movement,
      },
    });
  } catch (error) {
    await safeAbortTransaction(session);
    return next(error);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

/**
 * Retrieve inventory movement history sorted newest first with optional filters and pagination.
 * GET /api/inventory/history
 */
const getInventoryHistory = async (req, res, next) => {
  try {
    const query = req.query && typeof req.query === 'object' ? req.query : {};
    const { error: paginationError, page, limit } = parsePagination(query);

    if (paginationError) {
      return res.status(400).json({
        success: false,
        message: paginationError,
      });
    }

    const filter = {};

    if (query.productId !== undefined) {
      if (typeof query.productId !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Query parameter "productId" must be a valid ObjectId string.',
        });
      }

      const trimmedProductId = query.productId.trim();
      if (trimmedProductId) {
        if (!isValidObjectIdString(trimmedProductId)) {
          return res.status(400).json({
            success: false,
            message: 'Query parameter "productId" is not a valid ObjectId.',
          });
        }
        filter.product = trimmedProductId;
      }
    }

    if (query.movementType !== undefined) {
      if (typeof query.movementType !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Query parameter "movementType" must be a string.',
        });
      }

      const normalizedType = query.movementType.trim().toUpperCase();
      if (normalizedType) {
        if (!ALLOWED_MOVEMENT_TYPES.includes(normalizedType)) {
          return res.status(400).json({
            success: false,
            message: `Invalid movementType. Allowed values: ${ALLOWED_MOVEMENT_TYPES.join(', ')}.`,
          });
        }
        filter.movementType = normalizedType;
      }
    }

    const skip = (page - 1) * limit;

    const [movements, totalRecords] = await Promise.all([
      InventoryMovement.find(filter)
        .populate('product', 'name sku unit')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      InventoryMovement.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalRecords / limit);

    return res.status(200).json({
      success: true,
      message: 'Inventory history retrieved successfully.',
      data: {
        movements,
        totalRecords,
        currentPage: page,
        totalPages,
        limit,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  stockIn,
  adjustStock,
  getInventoryHistory,
};
