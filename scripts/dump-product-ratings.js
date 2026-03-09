require('dotenv').config();
const mongoose = require('mongoose');
const path = require('path');

const Product = require(path.join(__dirname, '..', 'models', 'product.model'));

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI missing in .env');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
  const products = await Product.find({}).select('productName rating').lean();
  console.log(`Found ${products.length} products:`);
  products.forEach(p => console.log(p.productName, '=> rating:', p.rating));
  await mongoose.disconnect();
}

run().catch(err => { console.error(err); process.exit(1); });
