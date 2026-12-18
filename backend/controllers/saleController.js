const mongoose = require('mongoose');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const InventoryMovement = require('../models/InventoryMovement');

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const roundCurrency = (value) => Math.round(value * 100) / 100;

const isValidObjectIdString = (value) =>
  typeof value === 'string' &&
  OBJECT_ID_REGEX.test(value.trim()) &&
  mongoose.Types.ObjectId.isValid(value.trim());

/**
 * Validate and normalize requested sale items.
 * Rejects missing/empty arrays, invalid product IDs, non-positive-integer quantities, and duplicates.
 */
const validateSaleItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: 'Sale must include at least one item.' };
  }

  const normalizedItems = [];
  const seenProductIds = new Set();

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];

    if (!item || typeof item !== 'object') {
      return { error: `Sale item at index ${i} must be an object.` };
    }

    const rawProductId = item.product;
    const productId = typeof rawProductId === 'string' ? rawProductId.trim() : String(rawProductId || '');

    if (!isValidObjectIdString(productId)) {
      return { error: `Invalid product ID at item index ${i}.` };
    }

    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      return { error: `Quantity at item index ${i} must be a positive integer.` };
    }

    const normalizedKey = productId.toLowerCase();
    if (seenProductIds.has(normalizedKey)) {
      return { error: `Duplicate product ID (${productId}) in sale items.` };
    }

    seenProductIds.add(normalizedKey);
    normalizedItems.push({
      productId,
      quantity: item.quantity,
    });
  }

  return { normalizedItems };
};

/**
 * Parse and validate optional pagination query parameters.
 */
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
    // Ignore abort errors so the primary failure reason is preserved
  }
};

/**
 * Record a new sale atomically inside a MongoDB transaction.
 * POST /api/sales
 */
const createSale = async (req, res, next) => {
  const rawItems = req.body && typeof req.body === 'object' ? req.body.items : undefined;
  const { error: validationError, normalizedItems } = validateSaleItems(rawItems);

  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError,
    });
  }

  let session;

  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const productIds = normalizedItems.map((item) => item.productId);
    const products = await Product.find({ _id: { $in: productIds } }).session(session);
    const productMap = new Map(products.map((product) => [String(product._id).toLowerCase(), product]));

    for (const item of normalizedItems) {
      const product = productMap.get(item.productId.toLowerCase());

      if (!product || !product.isActive) {
        await safeAbortTransaction(session);
        return res.status(404).json({
          success: false,
          message: `Product not found or inactive: ${item.productId}.`,
        });
      }

      if (product.quantity < item.quantity) {
        await safeAbortTransaction(session);
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.name} (${product.sku}). Available: ${product.quantity}, requested: ${item.quantity}.`,
        });
      }
    }

    const saleItems = [];
    const movementSeeds = [];
    let totalAmount = 0;

    for (const item of normalizedItems) {
      const product = productMap.get(item.productId.toLowerCase());

      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: product._id,
          isActive: true,
          quantity: { $gte: item.quantity },
        },
        {
          $inc: { quantity: -item.quantity },
        },
        {
          returnDocument: 'after',
          session,
        }
      );

      if (!updatedProduct) {
        await safeAbortTransaction(session);
        return res.status(409).json({
          success: false,
          message: `Insufficient stock or inactive product during update for ${product.name} (${product.sku}).`,
        });
      }

      const unitPrice = product.price;
      const lineTotal = roundCurrency(item.quantity * unitPrice);
      totalAmount = roundCurrency(totalAmount + lineTotal);

      saleItems.push({
        product: product._id,
        productName: product.name,
        sku: product.sku,
        quantity: item.quantity,
        unitPrice,
        lineTotal,
      });

      movementSeeds.push({
        product: product._id,
        movementType: 'SALE',
        quantity: item.quantity,
        previousQuantity: updatedProduct.quantity + item.quantity,
        newQuantity: updatedProduct.quantity,
      });
    }

    const sale = new Sale({
      items: saleItems,
      totalAmount,
    });
    await sale.save({ session });

    const movementDocs = movementSeeds.map((movement) => ({
      ...movement,
      reason: `Sale ${sale._id}`,
      sale: sale._id,
    }));
    await InventoryMovement.create(movementDocs, {
      session,
      ordered: true,
    });

    await session.commitTransaction();

    return res.status(201).json({
      success: true,
      message: 'Sale recorded successfully.',
      data: sale,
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
 * Retrieve sales history sorted newest first with optional pagination.
 * GET /api/sales
 */
const getSales = async (req, res, next) => {
  try {
    const { error: paginationError, page, limit } = parsePagination(req.query);

    if (paginationError) {
      return res.status(400).json({
        success: false,
        message: paginationError,
      });
    }

    const skip = (page - 1) * limit;

    const [sales, totalRecords] = await Promise.all([
      Sale.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      Sale.countDocuments(),
    ]);

    const totalPages = Math.ceil(totalRecords / limit);

    return res.status(200).json({
      success: true,
      message: 'Sales retrieved successfully.',
      data: {
        sales,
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
  createSale,
  getSales,
};
