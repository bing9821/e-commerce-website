const mongoose = require('mongoose');

function round2(v) {
  const n = Number(v) || 0;
  return Math.round(n * 100) / 100;
}

const ProductSchema = new mongoose.Schema({
  productName: { type: String, required: true, trim: true },

  // ⭐ PRICE = Original price (before discount)
  price: { type: Number, required: true, min: 0, set: v => round2(v) },

  // ⭐ Discount percentage (0-100)
  discount: { 
    type: Number, 
    min: 0, 
    max: 100, 
    default: 0,
    set: v => round2(v)
  },

  description: { type: String },

  rating: { type: Number, default: 0, min: 0, max: 5 },

  // ⭐ NEW: Number of reviews
  reviewCount: {
    type: Number,
    min: 0,
    default: 0
  },

  category: { 
    type: String,
    enum: ['fruits', 'snacks', 'drinks', 'bundle', 'new'],
    default: 'fruits'
  },

  // ⭐ NEW: Is this a bundle product?
  isBundle: {
    type: Boolean,
    default: false
  },

  // ⭐ NEW: Bundle images (for 2-image layout)
  bundleImages: {
    type: [String],
    default: []
  },

  images: { type: [String], default: [] },

  isActive: { type: Boolean, default: true },

  // ⭐ NEW: Product Variants
  hasVariants: {
    type: Boolean,
    default: false
  },
  
  variants: [{
    type: {
      type: String,  // 'color' or 'size'
      required: true
    },
    name: {
      type: String,  // 'Red Pulp', 'White Pulp', 'Small', 'Medium', 'Large'
      required: true
    },
    priceModifier: {
      type: Number,  // +5 for large, +0 for small, etc.
      default: 0
    }
  }],

  createdAt: { type: Date, default: Date.now },

  // ⭐ NEW: Updated timestamp
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  toJSON: { getters: true, virtuals: true },
  toObject: { getters: true, virtuals: true }
});

// ⭐ VIRTUAL: Auto-calculate final price after discount
ProductSchema.virtual('finalPrice').get(function() {
  if (this.discount > 0) {
    const discountAmount = this.price * (this.discount / 100);
    return round2(this.price - discountAmount);
  }
  return this.price;
});

// Update timestamp on save
ProductSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Product', ProductSchema);
