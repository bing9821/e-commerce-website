const mongoose = require('mongoose');

const redeemedVoucherSchema = new mongoose.Schema({
  redeemId: {
    type: String,
    unique: true,
    required: true
  },
  
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  voucherId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Voucher',
    required: true
  },
  
  voucherCode: {
    type: String,
    required: true
  },
  
  pointsSpent: {
    type: Number,
    required: true
  },
  
  status: {
    type: String,
    enum: ['active', 'used', 'expired'],
    default: 'active'
  },
  
  redeemedAt: {
    type: Date,
    default: Date.now
  },
  
  expiresAt: {
    type: Date,
    required: true
  },
  
  usedAt: Date,
  
  orderId: String // Order where voucher was used
});

// Generate unique redeem ID
redeemedVoucherSchema.pre('save', function(next) {
  if (!this.redeemId) {
    this.redeemId = 'RDM-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
  }
  next();
});

// Index for faster queries
redeemedVoucherSchema.index({ userId: 1, status: 1 });
redeemedVoucherSchema.index({ voucherCode: 1 });
redeemedVoucherSchema.index({ expiresAt: 1 });

module.exports = mongoose.model('RedeemedVoucher', redeemedVoucherSchema);
