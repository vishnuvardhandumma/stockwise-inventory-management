const express = require('express');
const {
  stockIn,
  adjustStock,
  getInventoryHistory,
} = require('../controllers/inventoryController');

const router = express.Router();

router.post('/stock-in', stockIn);
router.post('/adjustment', adjustStock);
router.get('/history', getInventoryHistory);

module.exports = router;
