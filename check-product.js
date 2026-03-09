require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/product.model.js');

async function checkProduct() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');
    
    const product = await Product.findOne({ productName: /durian/i }).lean();
    
    if (product) {
      console.log('📦 Product Name:', product.productName);
      console.log('🆔 Product ID:', product._id);
      console.log('📷 Images stored:', JSON.stringify(product.images, null, 2));
      console.log('📊 Total images:', product.images?.length || 0);
    } else {
      console.log('❌ Product not found');
    }
    
    await mongoose.disconnect();
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

checkProduct();
