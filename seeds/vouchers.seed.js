const mongoose = require('mongoose');
const Voucher = require('../models/voucher.model');

const sampleVouchers = [
  {
    code: 'SAVE5',
    name: 'RM5 OFF Voucher',
    description: 'Get RM5 off on your next purchase',
    discountType: 'fixed',
    discountValue: 5,
    minPurchase: 30,
    pointsCost: 50,
    stock: 100,
    validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
    isActive: true
  },
  {
    code: 'SAVE10',
    name: 'RM10 OFF Voucher',
    description: 'Get RM10 off on orders above RM50',
    discountType: 'fixed',
    discountValue: 10,
    minPurchase: 50,
    pointsCost: 100,
    stock: 50,
    validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    isActive: true
  },
  {
    code: 'PERCENT10',
    name: '10% OFF Voucher',
    description: 'Get 10% off on your entire order',
    discountType: 'percentage',
    discountValue: 10,
    minPurchase: 40,
    maxDiscount: 15,
    pointsCost: 150,
    stock: 30,
    validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    isActive: true
  },
  {
    code: 'FREESHIP',
    name: 'Free Shipping Voucher',
    description: 'Free shipping on any order',
    discountType: 'fixed',
    discountValue: 0, // Will be calculated based on shipping fee
    minPurchase: 0,
    pointsCost: 80,
    stock: -1, // Unlimited
    validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    isActive: true
  },
  {
    code: 'VIP20',
    name: '20% OFF VIP Voucher',
    description: 'Exclusive 20% discount for VIP members',
    discountType: 'percentage',
    discountValue: 20,
    minPurchase: 100,
    maxDiscount: 30,
    pointsCost: 300,
    stock: 10,
    validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    isActive: true
  }
];

async function seedVouchers() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/niukee');
    
    // Clear existing vouchers
    await Voucher.deleteMany({});
    
    // Insert sample vouchers
    await Voucher.insertMany(sampleVouchers);
    
    console.log('✅ Vouchers seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding vouchers:', error);
    process.exit(1);
  }
}

seedVouchers();
