require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/product.model');

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI missing'); process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  const p = await Product.findOne({}).exec();
  if (!p) { console.error('No products'); await mongoose.disconnect(); process.exit(1); }
  console.log('Before:', p.productName, 'rating=', p.rating);
  p.rating = 4;
  await p.save();
  console.log('Updated:', p.productName, 'rating=', p.rating);
  await mongoose.disconnect();
}
run().catch(err=>{ console.error(err); process.exit(1); });
