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
  
  voucherCode: String,
  
  pointsUsed: {
    type: Number,
    required: true
  },
  
  status: {
    type: String,
    enum: ['active', 'used', 'expired'],
    default: 'active'
  },
  
  usedAt: Date,
  usedInOrder: String,
  
  expiresAt: {
    type: Date,
    required: true
  },
  
  redeemedAt: {
    type: Date,
    default: Date.now
  }
});

// Generate unique redeem ID
redeemedVoucherSchema.pre('save', function(next) {
  if (!this.redeemId) {
    this.redeemId = 'RDM-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
  }
  next();
});

module.exports = mongoose.model('RedeemedVoucher', redeemedVoucherSchema);
