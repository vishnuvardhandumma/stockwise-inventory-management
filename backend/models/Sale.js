const mongoose = require('mongoose');

const isPositiveInteger = (value) => Number.isInteger(value) && value >= 1;

const saleItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: [true, 'Product reference is required.'],
  },
  productName: {
    type: String,
    required: [true, 'Product name snapshot is required.'],
    trim: true,
  },
  sku: {
    type: String,
    required: [true, 'Product SKU snapshot is required.'],
    trim: true,
    uppercase: true,
  },
  quantity: {
    type: Number,
    required: [true, 'Item quantity is required.'],
    min: [1, 'Item quantity must be at least 1.'],
    validate: {
      validator: isPositiveInteger,
      message: 'Item quantity must be a positive integer.',
    },
  },
  unitPrice: {
    type: Number,
    required: [true, 'Unit price is required.'],
    min: [0, 'Unit price cannot be negative.'],
  },
  lineTotal: {
    type: Number,
    required: [true, 'Line total is required.'],
    min: [0, 'Line total cannot be negative.'],
  },
});

const saleSchema = new mongoose.Schema(
  {
    items: {
      type: [saleItemSchema],
      required: [true, 'Sale must include at least one item.'],
      validate: {
        validator: (value) => Array.isArray(value) && value.length > 0,
        message: 'Sale must contain at least one item.',
      },
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total amount is required.'],
      min: [0, 'Total amount cannot be negative.'],
    },
  },
  {
    timestamps: true,
  }
);

saleSchema.index({ createdAt: -1 });
saleSchema.index({ 'items.product': 1 });

const Sale = mongoose.model('Sale', saleSchema);

module.exports = Sale;
