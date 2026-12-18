const Product = require('../models/Product');
const Sale = require('../models/Sale');
const InventoryMovement = require('../models/InventoryMovement');

const RECENT_ACTIVITY_LIMIT = 10;

const roundCurrency = (value) => Math.round((Number(value) || 0) * 100) / 100;

/**
 * Retrieve aggregated dashboard statistics across active products and sales.
 * GET /api/dashboard/stats
 */
const getDashboardStats = async (req, res, next) => {
  try {
    const [productAgg, salesAgg] = await Promise.all([
      Product.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            totalProducts: { $sum: 1 },
            totalAvailableStock: { $sum: '$quantity' },
            inventoryValue: { $sum: { $multiply: ['$quantity', '$costPrice'] } },
            lowStockCount: {
              $sum: {
                $cond: [{ $lte: ['$quantity', '$minStockLevel'] }, 1, 0],
              },
            },
          },
        },
      ]),
      Sale.aggregate([
        {
          $group: {
            _id: null,
            totalSalesRevenue: { $sum: '$totalAmount' },
            totalSales: { $sum: 1 },
          },
        },
      ]),
    ]);

    const productStats = productAgg[0] || {
      totalProducts: 0,
      totalAvailableStock: 0,
      inventoryValue: 0,
      lowStockCount: 0,
    };

    const salesStats = salesAgg[0] || {
      totalSalesRevenue: 0,
      totalSales: 0,
    };

    return res.status(200).json({
      success: true,
      message: 'Dashboard statistics retrieved successfully.',
      data: {
        totalProducts: productStats.totalProducts,
        totalAvailableStock: productStats.totalAvailableStock,
        inventoryValue: roundCurrency(productStats.inventoryValue),
        lowStockCount: productStats.lowStockCount,
        totalSalesRevenue: roundCurrency(salesStats.totalSalesRevenue),
        totalSales: salesStats.totalSales,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Retrieve active products whose quantity is at or below minStockLevel, lowest stock first.
 * GET /api/dashboard/low-stock
 */
const getLowStockProducts = async (req, res, next) => {
  try {
    const lowStockProducts = await Product.find({
      isActive: true,
      $expr: { $lte: ['$quantity', '$minStockLevel'] },
    })
      .select('name sku category quantity minStockLevel unit')
      .sort({ quantity: 1, name: 1 });

    return res.status(200).json({
      success: true,
      message: 'Low-stock products retrieved successfully.',
      data: lowStockProducts,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Retrieve the latest 10 inventory movement records sorted newest first.
 * GET /api/dashboard/recent-activity
 */
const getRecentActivity = async (req, res, next) => {
  try {
    const activities = await InventoryMovement.find()
      .populate('product', 'name sku unit')
      .sort({ createdAt: -1 })
      .limit(RECENT_ACTIVITY_LIMIT);

    return res.status(200).json({
      success: true,
      message: 'Recent activity retrieved successfully.',
      data: activities,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getDashboardStats,
  getLowStockProducts,
  getRecentActivity,
};
