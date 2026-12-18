const express = require('express');
const {
  getDashboardStats,
  getLowStockProducts,
  getRecentActivity,
} = require('../controllers/dashboardController');

const router = express.Router();

router.get('/stats', getDashboardStats);
router.get('/low-stock', getLowStockProducts);
router.get('/recent-activity', getRecentActivity);

module.exports = router;
