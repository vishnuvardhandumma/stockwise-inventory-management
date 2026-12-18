const mongoose = require('mongoose');

const SUPPORTED_UNITS = ['piece', 'kg', 'gram', 'litre', 'ml', 'box', 'pack'];

const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required.'],
      trim: true,
    },
    sku: {
      type: String,
      required: [true, 'Product SKU is required.'],
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Product category is required.'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Product price is required.'],
      min: [0, 'Product price cannot be negative.'],
    },
    costPrice: {
      type: Number,
      required: [true, 'Product cost price is required.'],
      min: [0, 'Product cost price cannot be negative.'],
    },
    quantity: {
      type: Number,
      default: 0,
      min: [0, 'Quantity cannot be negative.'],
      validate: {
        validator: isNonNegativeInteger,
        message: 'Quantity must be a non-negative integer.',
      },
    },
    minStockLevel: {
      type: Number,
      default: 5,
      min: [0, 'Minimum stock level cannot be negative.'],
      validate: {
        validator: isNonNegativeInteger,
        message: 'Minimum stock level must be a non-negative integer.',
      },
    },
    unit: {
      type: String,
      default: 'piece',
      trim: true,
      lowercase: true,
      enum: {
        values: SUPPORTED_UNITS,
        message: `Unit must be one of: ${SUPPORTED_UNITS.join(', ')}.`,
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ sku: 1 }, { unique: true });

const Product = mongoose.model('Product', productSchema);

module.exports = Product;
