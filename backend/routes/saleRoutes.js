const express = require('express');
const { createSale, getSales } = require('../controllers/saleController');

const router = express.Router();

router.route('/').post(createSale).get(getSales);

module.exports = router;
