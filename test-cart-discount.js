require('dotenv').config();
const mongoose = require('mongoose');
const Cart = require('./models/cart.model');
const Product = require('./models/product.model'); // Load Product model
const mbaService = require('./services/mba.service');

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/niukee_local')
  .then(async () => {
    console.log('✅ Connected to MongoDB\n');
    
    // Find a cart with items
    const cart = await Cart.findOne({ 'items.0': { $exists: true } })
      .populate('items.productId');
    
    if (!cart) {
      console.log('❌ No cart found');
      mongoose.disconnect();
      return;
    }
    
    console.log('🛒 CART ITEMS:');
    console.log('═══════════════════════════════════════');
    cart.items.forEach((item, i) => {
      console.log(`  ${i+1}. ${item.productId.productName}`);
      console.log(`     Quantity: ${item.quantity}x`);
      console.log(`     Price: RM${item.productId.finalPrice || item.productId.price}`);
    });
    
    console.log('\n🔍 ANALYZING FOR MBA DISCOUNTS...');
    console.log('═══════════════════════════════════════');
    const discounts = await mbaService.analyzeCart(cart.items);
    
    if (discounts.length > 0) {
      console.log(`✅ Found ${discounts.length} applicable discount(s):\n`);
      discounts.forEach((d, i) => {
        console.log(`  ${i+1}. ${d.name}`);
        console.log(`     Discount: -RM${d.discountAmount.toFixed(2)}`);
        console.log(`     Type: ${d.discountType}`);
        console.log(`     Confidence: ${(d.metrics.confidence * 100).toFixed(1)}%\n`);
      });
      
      // Apply best discount
      const best = mbaService.getBestDiscount(discounts);
      cart.mbaDiscount = {
        ruleId: best.ruleId,
        name: best.name,
        description: best.description,
        amount: best.discountAmount,
        metrics: best.metrics
      };
      
      await cart.save();
      console.log(`💾 APPLIED BEST DISCOUNT: ${best.name}`);
      
      // Calculate totals
      let subtotal = 0;
      cart.items.forEach(item => {
        const price = item.productId.finalPrice || item.productId.price;
        subtotal += price * item.quantity;
      });
      
      console.log('\n💰 CART SUMMARY:');
      console.log('═══════════════════════════════════════');
      console.log(`  Subtotal:  RM${subtotal.toFixed(2)}`);
      console.log(`  Discount:  -RM${cart.mbaDiscount.amount.toFixed(2)} ✅`);
      console.log(`  Total:     RM${(subtotal - cart.mbaDiscount.amount).toFixed(2)}`);
      console.log('═══════════════════════════════════════');
      console.log(`\n🎉 You saved RM${cart.mbaDiscount.amount.toFixed(2)} with combo deals!\n`);
      
    } else {
      console.log('❌ No discounts found for current cart items');
      console.log('\nTip: Try adding products like:');
      console.log('  - Pomelo + Guava (30% off combo)');
      console.log('  - Coffee + Biscuits (combo deals)');
    }
    
    mongoose.disconnect();
    console.log('\n✅ Test complete!');
  })
  .catch(err => {
    console.error('❌ Error:', err);
    mongoose.disconnect();
  });
