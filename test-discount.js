// Quick test to verify discount calculation
require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/product.model.js');

async function testDiscount() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Test discount calculation
    const testProduct = new Product({
      productName: 'Test Discount Product',
      price: 41,
      discount: 7.31,
      category: 'bundle',
      isBundle: true,
      images: ['/uploads/test.jpg']
    });

    console.log('\n📊 Testing Discount Calculation:');
    console.log('Original Price:', testProduct.price);
    console.log('Discount:', testProduct.discount + '%');
    console.log('Final Price (virtual):', testProduct.finalPrice);
    console.log('Expected:', (41 - (41 * 0.0731)).toFixed(2));

    // Save and retrieve to test virtuals
    await testProduct.save();
    console.log('\n✅ Product saved to database');

    const retrieved = await Product.findById(testProduct._id);
    console.log('\n📊 Retrieved from Database:');
    console.log('Original Price:', retrieved.price);
    console.log('Discount:', retrieved.discount + '%');
    console.log('Final Price:', retrieved.finalPrice);

    // Test JSON conversion
    const json = retrieved.toJSON();
    console.log('\n📊 JSON Output:');
    console.log(JSON.stringify({
      price: json.price,
      discount: json.discount,
      finalPrice: json.finalPrice
    }, null, 2));

    // Cleanup
    await Product.findByIdAndDelete(testProduct._id);
    console.log('\n🗑️  Test product deleted');

    await mongoose.connection.close();
    console.log('✅ Test completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
}

testDiscount();
