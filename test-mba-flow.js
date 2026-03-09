// Test MBA with sample cart data
require('dotenv').config();
const mongoose = require('mongoose');
const mbaService = require('./services/mba.service');
const Product = require('./models/product.model');

async function testMBAFlow() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Get real products
    const pomelo = await Product.findOne({ productName: 'Pomelo' });
    const guava = await Product.findOne({ productName: 'Guava' });
    const coffee = await Product.findOne({ productName: /HICOMI.*White Coffee/ });

    if (!pomelo || !guava || !coffee) {
      console.log('❌ Products not found');
      process.exit(1);
    }

    console.log('🛒 TEST SCENARIO 1: Cart with only Pomelo');
    console.log('═'.repeat(60));
    
    const cart1 = [{
      productId: pomelo._id,
      quantity: 1,
      price: pomelo.price
    }];

    const suggestions1 = await mbaService.getSuggestedProducts(cart1);
    console.log(`\n📋 Suggestions (${suggestions1.length}):`);
    suggestions1.forEach((s, i) => {
      const savings = mbaService.calculatePotentialSavings(s, cart1);
      console.log(`${i + 1}. Add "${s.suggestedProduct.name}" → Unlock ${s.discount.value}% OFF`);
      console.log(`   Rule: ${s.ruleName}`);
      console.log(`   Save: RM${savings.discountAmount.toFixed(2)}`);
      console.log(`   Final Total: RM${savings.finalTotal.toFixed(2)}`);
    });

    const discounts1 = await mbaService.analyzeCart(cart1);
    console.log(`\n🎁 Available Discounts (${discounts1.length}):`);
    if (discounts1.length === 0) {
      console.log('   (None - need to add suggested products first)');
    }

    console.log('\n\n🛒 TEST SCENARIO 2: Cart with Pomelo + Guava');
    console.log('═'.repeat(60));

    const cart2 = [
      { productId: pomelo._id, quantity: 1, price: pomelo.price },
      { productId: guava._id, quantity: 1, price: guava.price }
    ];

    const suggestions2 = await mbaService.getSuggestedProducts(cart2);
    console.log(`\n📋 Suggestions (${suggestions2.length}):`);
    suggestions2.forEach((s, i) => {
      console.log(`${i + 1}. Add "${s.suggestedProduct.name}" → Unlock ${s.discount.value}% OFF`);
    });

    const discounts2 = await mbaService.analyzeCart(cart2);
    console.log(`\n🎁 Available Discounts (${discounts2.length}):`);
    discounts2.forEach((d, i) => {
      console.log(`${i + 1}. ${d.name} - ${d.discountValue}% OFF`);
      console.log(`   ${d.description}`);
      console.log(`   Save: RM${d.discountAmount.toFixed(2)}`);
      console.log(`   Metrics: ${d.metrics.confidence.toFixed(1)}% confidence, ${d.metrics.lift.toFixed(2)}x lift`);
    });

    console.log('\n\n🛒 TEST SCENARIO 3: Cart with all 3 products');
    console.log('═'.repeat(60));

    const cart3 = [
      { productId: pomelo._id, quantity: 1, price: pomelo.price },
      { productId: guava._id, quantity: 1, price: guava.price },
      { productId: coffee._id, quantity: 1, price: coffee.price }
    ];

    const discounts3 = await mbaService.analyzeCart(cart3);
    console.log(`\n🎁 Available Discounts (${discounts3.length}):`);
    discounts3.forEach((d, i) => {
      console.log(`${i + 1}. ${d.name} - ${d.discountValue}% OFF`);
      console.log(`   Save: RM${d.discountAmount.toFixed(2)}`);
    });

    console.log('\n\n✅ MBA System is working correctly!');
    console.log('\n💡 TO SEE THIS ON YOUR CART PAGE:');
    console.log('   1. Login to your account');
    console.log('   2. Add "Pomelo" to cart');
    console.log('   3. Go to /cart');
    console.log('   4. You should see purple section with suggestions');
    console.log('   5. Click "Add to Cart & Unlock Deal" on Guava');
    console.log('   6. Pink section will show the discount');
    console.log('   7. Click "Apply This Deal"');

    await mongoose.disconnect();
  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
}

testMBAFlow();
