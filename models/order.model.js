const mongoose = require('mongoose');

// Generate unique order ID
function generateOrderId() {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 7);
  return `ORD-${timestamp}-${random}`.toUpperCase();
}

const orderItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  productName: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  price: {
    type: Number,
    required: true
  },
  image: String,
  variants: {
    color: String,
    size: String
  }
});

const orderSchema = new mongoose.Schema({
  orderId: {
    type: String,
    unique: true,
    default: generateOrderId
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  items: [orderItemSchema],
  pricing: {
    subtotal: {
      type: Number,
      required: true
    },
    mbaDiscount: { type: Number, default: 0 },      // ⭐ MBA discount
    voucherDiscount: { type: Number, default: 0 },  // ⭐ Voucher discount
    shippingFee: {
      type: Number,
      required: true,
      default: 0
    },
    total: {
      type: Number,
      required: true
    }
  },
  
  // ⭐ POINTS EARNED
  pointsEarned: {
    type: Number,
    default: 0
  },
  
  pointsAwarded: {
    type: Boolean,
    default: false
  },
  
  // ⭐ REDEEMED VOUCHER
  redeemedVoucher: {
    redeemId: String,
    voucherCode: String,
    discount: Number
  },
  
  // ⭐ MBA DISCOUNT TRACKING
  mbaDiscountApplied: {
    type: {
      ruleId: String,
      name: String,
      amount: Number,
      metrics: {
        confidence: Number,
        lift: Number,
        support: Number
      }
    },
    required: false
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
    default: 'pending'
  },
  
  statusHistory: [{
    status: String,
    timestamp: { type: Date, default: Date.now },
    note: String
  }],
  shippingAddress: {
    fullName: String,
    phone: String,
    address: String,
    city: String,
    state: String,
    postcode: String,
    country: {
      type: String,
      default: 'Malaysia'
    }
  },
  delivery: {
    method: {
      type: String,
      enum: ['pickup', 'express', 'standard'],
      required: true
    },
    zone: String,
    estimatedTime: String,
    hasFruits: {
      type: Boolean,
      default: false
    },
    preferredDate: Date,
    preferredTimeSlot: String,
    // ⭐ TRACKING INFO
    trackingNumber: String,
    courierService: String,
    shippedAt: Date,
    deliveredAt: Date
  },
  estimatedDeliveryDate: Date,
  paymentMethod: {
    type: String,
    enum: ['card', 'online-banking', 'e-wallet', 'paypal', 'cod'],
    required: true
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  notes: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Calculate estimated delivery date before saving
orderSchema.pre('save', function(next) {
  if (this.isNew && this.delivery.method !== 'pickup') {
    const today = new Date();
    const deliveryDays = this.delivery.method === 'express' ? 2 : 5;
    const estimatedDate = new Date(today.setDate(today.getDate() + deliveryDays));
    this.estimatedDeliveryDate = estimatedDate;
  }
  next();
});

// Add status to history
orderSchema.methods.updateStatus = function(newStatus, note = '') {
  this.status = newStatus;
  this.statusHistory.push({
    status: newStatus,
    timestamp: new Date(),
    note: note
  });
  
  if (newStatus === 'shipped') {
    this.delivery.shippedAt = new Date();
  } else if (newStatus === 'delivered') {
    this.delivery.deliveredAt = new Date();
  }
};

// Index for faster queries
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1 });
orderSchema.index({ 'items.productId': 1 });

module.exports = mongoose.model('Order', orderSchema);
