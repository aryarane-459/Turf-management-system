/**
 * Booking model schema.
 * Links a user to a turf slot with approval status.
 */

const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    turfId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Turf',
      required: [true, 'Turf ID is required'],
      index: true,
    },
    slotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Slot',
      required: [true, 'Slot ID is required'],
      unique: true,
    },
    slotIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Slot' }],
      default: [],
    },
    hours: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    bookingDate: {
      type: Date,
      default: Date.now,
    },
    bookingStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
      default: 'pending',
      index: true,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    paymentMethod: {
      type: String,
      enum: ['Card', 'UPI', 'Net Banking', 'Wallet', 'Cash'],
      default: 'Card',
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending', 'failed', 'refunded'],
      default: 'paid',
    },
    players: {
      type: Number,
      default: 10,
    },
    platformFee: {
      type: Number,
      default: 30,
    },
    taxAmount: {
      type: Number,
      default: 0,
    },
    isAutoApproved: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Booking', bookingSchema);
