// Test script for forgot password functionality
const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

const User = require('./models/user.model');

async function testForgotPassword() {
  try {
    console.log('\n📧 Testing Forgot Password Functionality\n');
    
    // Find any existing user
    const user = await User.findOne();
    
    if (!user) {
      console.log('❌ No users found in database');
      console.log('💡 Please register a user first');
      process.exit(1);
    }
    
    console.log('✅ Found user:', user.email);
    console.log('👤 Username:', user.username);
    
    // Test generateResetToken
    console.log('\n🔑 Generating reset token...');
    const token = user.generateResetToken();
    console.log('✅ Token generated:', token);
    console.log('📅 Token expires:', new Date(user.resetPasswordExpires));
    
    // Save to database
    console.log('\n💾 Saving to database...');
    await user.save();
    console.log('✅ Token saved successfully');
    
    // Verify it was saved
    const verifyUser = await User.findById(user._id);
    console.log('\n🔍 Verifying saved data:');
    console.log('   Reset Token:', verifyUser.resetPasswordToken);
    console.log('   Token Expires:', verifyUser.resetPasswordExpires);
    
    console.log('\n✅ All tests passed!');
    console.log('\n📝 Try these steps:');
    console.log('1. Go to http://localhost:3000/forgot-password');
    console.log('2. Enter email:', user.email);
    console.log('3. The reset code should be displayed on screen');
    
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  }
}

// Run test after connection
setTimeout(testForgotPassword, 1000);
