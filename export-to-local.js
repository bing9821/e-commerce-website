// export-to-local.js - Copy data from Atlas to Local MongoDB
const mongoose = require('mongoose');
require('dotenv').config();

// Models
const Product = require('./models/product.model');
const User = require('./models/user.model');

const atlasURI = process.env.MONGODB_URI;
const localURI = 'mongodb://localhost:27017/niukee_local';

async function exportData() {
  try {
    console.log('📡 Connecting to Atlas...');
    await mongoose.connect(atlasURI);
    console.log('✅ Connected to Atlas');

    // Fetch all data
    console.log('📥 Fetching products...');
    const products = await Product.find({}).lean();
    console.log(`   Found ${products.length} products`);

    console.log('📥 Fetching users...');
    const users = await User.find({}).lean();
    console.log(`   Found ${users.length} users`);

    // Disconnect from Atlas
    await mongoose.disconnect();
    console.log('👋 Disconnected from Atlas');

    // Connect to Local
    console.log('\n📡 Connecting to Local MongoDB...');
    await mongoose.connect(localURI);
    console.log('✅ Connected to Local MongoDB');

    // Import data
    if (products.length > 0) {
      console.log('📤 Importing products...');
      await Product.deleteMany({}); // Clear existing
      await Product.insertMany(products);
      console.log(`   ✅ Imported ${products.length} products`);
    }

    if (users.length > 0) {
      console.log('📤 Importing users...');
      await User.deleteMany({}); // Clear existing
      await User.insertMany(users);
      console.log(`   ✅ Imported ${users.length} users`);
    }

    console.log('\n🎉 Export completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('1. Update your .env file to use local MongoDB:');
    console.log('   MONGODB_URI=mongodb://localhost:27017/niukee_local');
    console.log('2. Restart your server: node server.js');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

exportData();
