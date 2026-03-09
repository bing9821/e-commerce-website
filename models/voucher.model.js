const mongoose = require('mongoose');

const voucherSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true
  },
  
  name: {
    type: String,
    required: true
  },
  
  description: String,
  
  discountType: {
    type: String,
    enum: ['percentage', 'fixed'],
    required: true
  },
  
  discountValue: {
    type: Number,
    required: true
  },
  
  minPurchase: {
    type: Number,
    default: 0
  },
  
  maxDiscount: Number, // For percentage discounts
  
  pointsCost: {
    type: Number,
    required: true
  },
  
  stock: {
    type: Number,
    default: -1 // -1 = unlimited
  },
  
  validFrom: {
    type: Date,
    default: Date.now
  },
  
  validUntil: Date,
  
  isActive: {
    type: Boolean,
    default: true
  },
  
  usageLimit: {
    type: Number,
    default: 1 // Per user
  },
  
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Voucher', voucherSchema);
