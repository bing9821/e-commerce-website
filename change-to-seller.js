// change-to-seller.js - Update user role to seller
const mongoose = require('mongoose');
require('dotenv').config();

const User = require('./models/user.model');

async function changeToSeller() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Get the user's email
    const email = process.argv[2];
    
    if (!email) {
      console.log('❌ Please provide email address');
      console.log('Usage: node change-to-seller.js your-email@example.com');
      process.exit(1);
    }

    // Find and update the user
    const user = await User.findOne({ email: email.toLowerCase() });
    
    if (!user) {
      console.log(`❌ No user found with email: ${email}`);
      process.exit(1);
    }

    console.log(`\n📧 Found user: ${user.username} (${user.email})`);
    console.log(`Current role: ${user.role}`);

    // Update role to seller
    user.role = 'seller';
    await user.save();

    console.log(`✅ Role updated to: ${user.role}`);
    console.log('\n🎉 You can now access the seller portal!');
    console.log('👉 Login and go to: http://localhost:3000/products/new');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

changeToSeller();
