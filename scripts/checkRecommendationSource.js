#!/usr/bin/env node

/**
 * Check Recommendation Sources for a Product
 * 
 * Usage: node scripts/checkRecommendationSource.js <productId>
 * Example: node scripts/checkRecommendationSource.js 694242916e82472407eef99e
 */

const mongoose = require('mongoose');
const Product = require('../models/product.model');
const Order = require('../models/order.model');

const productId = process.argv[2];

if (!productId) {
  console.log('❌ Please provide a product ID');
  console.log('Usage: node scripts/checkRecommendationSource.js <productId>');
  process.exit(1);
}

async function checkRecommendationSource() {
  try {
    await mongoose.connect('mongodb://localhost:27017/niukee_local');
    console.log('✅ Connected to database\n');

    // Get the product
    const product = await Product.findById(productId);
    if (!product) {
      console.log('❌ Product not found');
      process.exit(1);
    }

    console.log('🔍 Analyzing recommendations for:', product.productName);
    console.log('   Category:', product.category);
    console.log('   Price: RM' + product.price);
    console.log('   Rating:', product.rating, '⭐\n');

    // Find orders containing this product
    const orders = await Order.find({
      'items.productId': productId,
      status: 'completed'
    });

    console.log('📊 Found', orders.length, 'completed orders with this product\n');

    if (orders.length === 0) {
      console.log('ℹ️  No order history found. Recommendations will be based on:');
      console.log('   1. Same category products');
      console.log('   2. Best sellers\n');
      process.exit(0);
    }

    // Count co-occurrences
    const coProducts = {};
    orders.forEach(order => {
      order.items.forEach(item => {
        const itemId = item.productId.toString();
        if (itemId !== productId.toString()) {
          if (!coProducts[itemId]) {
            coProducts[itemId] = {
              name: item.productName,
              count: 0
            };
          }
          coProducts[itemId].count++;
        }
      });
    });

    console.log('🛒 FREQUENTLY BOUGHT TOGETHER (Association Rules):');
    console.log('   Based on', orders.length, 'transactions\n');

    if (Object.keys(coProducts).length === 0) {
      console.log('   No co-purchases found.\n');
    } else {
      // Sort by frequency
      const sorted = Object.entries(coProducts).sort((a, b) => b[1].count - a[1].count);
      
      // Fetch product details for all co-purchased products
      const productIds = sorted.map(([id]) => id);
      const products = await Product.find({ _id: { $in: productIds } });
      const productMap = {};
      products.forEach(p => {
        productMap[p._id.toString()] = p;
      });

      sorted.forEach(([id, data], index) => {
        const prod = productMap[id];
        const support = (data.count / orders.length * 100).toFixed(1);
        console.log(`   ${index + 1}. ${data.name}`);
        console.log(`      Co-purchased: ${data.count} times (${support}% support)`);
        console.log(`      Category: ${prod.category}`);
        console.log(`      Price: RM${prod.price} | Rating: ${prod.rating}⭐`);
        console.log('');
      });
    }

    // Check same category products
    console.log('\n📦 SAME CATEGORY PRODUCTS:');
    const sameCategory = await Product.find({
      category: product.category,
      _id: { $ne: productId },
      isActive: true
    }).sort({ rating: -1 }).limit(5);

    if (sameCategory.length === 0) {
      console.log('   No other products in this category\n');
    } else {
      sameCategory.forEach((prod, index) => {
        console.log(`   ${index + 1}. ${prod.productName}`);
        console.log(`      Price: RM${prod.price} | Rating: ${prod.rating}⭐`);
      });
    }

    console.log('\n\n💡 RECOMMENDATION PRIORITY:');
    console.log('   1️⃣  Frequently Bought Together (from order history)');
    console.log('   2️⃣  Same Category products (sorted by rating)');
    console.log('   3️⃣  Best Sellers (sorted by rating)');
    console.log('\n✅ Check complete!\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

checkRecommendationSource();

app.post('/order/create', (req, res) => {
  // your order creation logic here
  res.json({ success: true, order: {/* ... */} });
});
