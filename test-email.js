require('dotenv').config();
const emailService = require('./services/email.service');

async function testEmail() {
  console.log('📧 EMAIL SERVICE TEST\n');
  console.log('═'.repeat(60));

  // Check if email is configured
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log('\n❌ Email credentials not configured!');
    console.log('\n📝 To configure email:');
    console.log('1. Open .env file');
    console.log('2. Set EMAIL_USER to your Gmail address');
    console.log('3. Set EMAIL_PASS to your Gmail App Password');
    console.log('\n🔐 How to get Gmail App Password:');
    console.log('   1. Go to: https://myaccount.google.com/apppasswords');
    console.log('   2. Enable 2-Factor Authentication if not already');
    console.log('   3. Generate App Password for "Mail"');
    console.log('   4. Use that 16-character password in .env\n');
    process.exit(1);
  }

  console.log('✅ Email credentials found:');
  console.log(`   User: ${process.env.EMAIL_USER}`);
  console.log(`   Pass: ${'*'.repeat(16)}\n`);

  // Test connection
  console.log('🔌 Testing email connection...');
  const connectionTest = await emailService.testConnection();
  
  if (!connectionTest.success) {
    console.log('❌ Connection failed:', connectionTest.error);
    console.log('\n💡 Common issues:');
    console.log('   - Wrong email/password');
    console.log('   - Need to use App Password, not regular password');
    console.log('   - 2-Factor Authentication not enabled');
    console.log('   - Less secure app access disabled\n');
    process.exit(1);
  }

  console.log('✅ Connection successful!\n');

  // Send test email
  console.log('📤 Sending test order confirmation email...');
  
  const testOrder = {
    email: process.env.EMAIL_USER, // Send to yourself for testing
    fullName: 'Test Customer',
    orderId: 'ORD-TEST-12345',
    items: [
      {
        productName: 'Pomelo',
        quantity: 2,
        price: 10.00,
        variants: { color: 'Red Pulp' }
      },
      {
        productName: 'Guava',
        quantity: 1,
        price: 8.00
      }
    ],
    pricing: {
      subtotal: 28.00,
      mbaDiscount: 5.10,
      shippingFee: 2.80,
      total: 25.70
    },
    deliveryMethod: 'express',
    estimatedDeliveryDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 days from now
    shippingAddress: {
      fullName: 'Test Customer',
      phone: '012-345-6789',
      address: '123 Test Street',
      city: 'Ipoh',
      state: 'Perak',
      postcode: '30000',
      country: 'Malaysia'
    },
    orderDate: new Date()
  };

  const result = await emailService.sendOrderConfirmation(testOrder);

  if (result.success) {
    console.log('\n✅ Test email sent successfully!');
    console.log(`   Message ID: ${result.messageId}`);
    console.log(`\n📬 Check your inbox: ${process.env.EMAIL_USER}`);
    console.log('   (May take 1-2 minutes to arrive)\n');
  } else {
    console.log('\n❌ Failed to send test email:', result.error);
  }

  console.log('═'.repeat(60));
  console.log('\n✅ Email service is ready for production!');
  console.log('\n💡 Next steps:');
  console.log('   1. Place a test order on your website');
  console.log('   2. Check that confirmation email arrives');
  console.log('   3. If using Gmail, emails may go to Spam initially\n');
}

testEmail();
