const mongoose = require('mongoose');

const MOVEMENT_TYPES = ['STOCK_IN', 'STOCK_OUT', 'SALE', 'ADJUSTMENT'];

const isPositiveInteger = (value) => Number.isInteger(value) && value >= 1;
const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;

const inventoryMovementSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required.'],
    },
    movementType: {
      type: String,
      required: [true, 'Movement type is required.'],
      trim: true,
      uppercase: true,
      enum: {
        values: MOVEMENT_TYPES,
        message: `Movement type must be one of: ${MOVEMENT_TYPES.join(', ')}.`,
      },
    },
    quantity: {
      type: Number,
      required: [true, 'Movement quantity is required.'],
      min: [1, 'Quantity must be at least 1.'],
      validate: {
        validator: isPositiveInteger,
        message: 'Quantity must be a positive integer.',
      },
    },
    previousQuantity: {
      type: Number,
      required: [true, 'Previous quantity is required.'],
      min: [0, 'Previous quantity cannot be negative.'],
      validate: {
        validator: isNonNegativeInteger,
        message: 'Previous quantity must be a non-negative integer.',
      },
    },
    newQuantity: {
      type: Number,
      required: [true, 'New quantity is required.'],
      min: [0, 'New quantity cannot be negative.'],
      validate: {
        validator: isNonNegativeInteger,
        message: 'New quantity must be a non-negative integer.',
      },
    },
    reason: {
      type: String,
      trim: true,
    },
    sale: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sale',
    },
  },
  {
    timestamps: true,
  }
);

inventoryMovementSchema.index({ product: 1, createdAt: -1 });
inventoryMovementSchema.index({ movementType: 1, createdAt: -1 });
inventoryMovementSchema.index({ createdAt: -1 });

const InventoryMovement = mongoose.model('InventoryMovement', inventoryMovementSchema);

module.exports = InventoryMovement;
