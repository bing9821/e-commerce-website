const mongoose = require('mongoose');
const Order = require('../models/order.model');
const Product = require('../models/product.model');
require('dotenv').config();

async function verifyTransactions() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  console.log('📊 TRANSACTION VERIFICATION\n');
  console.log('═'.repeat(60));
  
  // Total orders
  const totalOrders = await Order.countDocuments({ status: 'completed' });
  console.log(`Total Orders: ${totalOrders}\n`);
  
  // Calculate top selling products from orders
  const productSales = {};
  const allOrders = await Order.find({ status: 'completed' });
  
  allOrders.forEach(order => {
    order.items.forEach(item => {
      const productId = item.productId.toString();
      if (!productSales[productId]) {
        productSales[productId] = {
          name: item.productName,
          quantity: 0
        };
      }
      productSales[productId].quantity += item.quantity;
    });
  });
  
  const sortedProducts = Object.entries(productSales)
    .sort((a, b) => b[1].quantity - a[1].quantity)
    .slice(0, 10);
  
  console.log('🏆 TOP 10 BEST SELLERS:');
  sortedProducts.forEach(([id, data], i) => {
    console.log(`  ${i + 1}. ${data.name}: ${data.quantity} sold`);
  });
  
  console.log('\n═'.repeat(60));
  
  // Frequently bought together
  const pomelo = await Product.findOne({ productName: /^Pomelo$/i, category: 'fruits' });
  const guava = await Product.findOne({ productName: /^Guava$/i });
  
  const ordersWithPomelo = await Order.countDocuments({
    'items.productId': pomelo._id,
    status: 'completed'
  });
  
  const ordersWithGuava = await Order.countDocuments({
    'items.productId': guava._id,
    status: 'completed'
  });
  
  const ordersWithBoth = await Order.countDocuments({
    $and: [
      { 'items.productId': pomelo._id },
      { 'items.productId': guava._id }
    ],
    status: 'completed'
  });
  
  console.log('\n🔗 ASSOCIATION ANALYSIS: Pomelo + Guava');
  console.log(`  Orders with Pomelo: ${ordersWithPomelo}`);
  console.log(`  Orders with Guava: ${ordersWithGuava}`);
  console.log(`  Orders with BOTH: ${ordersWithBoth}`);
  
  const support = (ordersWithBoth / totalOrders * 100).toFixed(2);
  const confidence = (ordersWithBoth / ordersWithPomelo * 100).toFixed(2);
  const lift = (confidence / 100) / (ordersWithGuava / totalOrders);
  
  console.log(`\n  📊 Market Basket Metrics:`);
  console.log(`    Support: ${support}% (How often they appear together)`);
  console.log(`    Confidence: ${confidence}% (If buy Pomelo, also buy Guava)`);
  console.log(`    Lift: ${lift.toFixed(2)} (${lift > 1 ? 'Strong positive' : 'Weak'} association)`);
  
  console.log('\n═'.repeat(60));
  
  // Fish Fillet + Fish Skin analysis
  const fishFillet = await Product.findOne({ productName: /Fish Fillet/i });
  const fishSkin = await Product.findOne({ productName: /Fish Skin/i });
  
  const ordersWithFillet = await Order.countDocuments({
    'items.productId': fishFillet._id,
    status: 'completed'
  });
  
  const ordersWithSkin = await Order.countDocuments({
    'items.productId': fishSkin._id,
    status: 'completed'
  });
  
  const ordersWithBothFish = await Order.countDocuments({
    $and: [
      { 'items.productId': fishFillet._id },
      { 'items.productId': fishSkin._id }
    ],
    status: 'completed'
  });
  
  console.log('\n🔗 ASSOCIATION ANALYSIS: Fish Fillet + Fish Skin');
  console.log(`  Orders with Fish Fillet: ${ordersWithFillet}`);
  console.log(`  Orders with Fish Skin: ${ordersWithSkin}`);
  console.log(`  Orders with BOTH: ${ordersWithBothFish}`);
  
  const supportFish = (ordersWithBothFish / totalOrders * 100).toFixed(2);
  const confidenceFish = (ordersWithBothFish / ordersWithFillet * 100).toFixed(2);
  const liftFish = (confidenceFish / 100) / (ordersWithSkin / totalOrders);
  
  console.log(`\n  📊 Market Basket Metrics:`);
  console.log(`    Support: ${supportFish}%`);
  console.log(`    Confidence: ${confidenceFish}%`);
  console.log(`    Lift: ${liftFish.toFixed(2)}`);
  
  console.log('\n═'.repeat(60));
  
  // White Coffee + Heong Peah analysis
  const whiteCoffee = await Product.findOne({ productName: /Chang Jiang.*White Coffee/i });
  const heongPeah = await Product.findOne({ productName: /Heong Peah/i });
  
  const ordersWithCoffee = await Order.countDocuments({
    'items.productId': whiteCoffee._id,
    status: 'completed'
  });
  
  const ordersWithHeong = await Order.countDocuments({
    'items.productId': heongPeah._id,
    status: 'completed'
  });
  
  const ordersWithBothSnack = await Order.countDocuments({
    $and: [
      { 'items.productId': whiteCoffee._id },
      { 'items.productId': heongPeah._id }
    ],
    status: 'completed'
  });
  
  console.log('\n🔗 ASSOCIATION ANALYSIS: White Coffee + Heong Peah');
  console.log(`  Orders with White Coffee: ${ordersWithCoffee}`);
  console.log(`  Orders with Heong Peah: ${ordersWithHeong}`);
  console.log(`  Orders with BOTH: ${ordersWithBothSnack}`);
  
  const supportSnack = (ordersWithBothSnack / totalOrders * 100).toFixed(2);
  const confidenceSnack = (ordersWithBothSnack / ordersWithCoffee * 100).toFixed(2);
  const liftSnack = (confidenceSnack / 100) / (ordersWithHeong / totalOrders);
  
  console.log(`\n  📊 Market Basket Metrics:`);
  console.log(`    Support: ${supportSnack}%`);
  console.log(`    Confidence: ${confidenceSnack}%`);
  console.log(`    Lift: ${liftSnack.toFixed(2)}`);
  
  console.log('\n═'.repeat(60));
  
  // Sample transactions
  console.log('\n📦 SAMPLE TRANSACTIONS (First 5):');
  const sampleOrders = await Order.find({ status: 'completed' })
    .limit(5)
    .sort({ createdAt: -1 });
  
  sampleOrders.forEach((order, i) => {
    console.log(`\n  Order ${i + 1}:`);
    console.log(`    Items: ${order.items.map(item => `${item.productName} (x${item.quantity})`).join(', ')}`);
    console.log(`    Total: RM${order.totalAmount.toFixed(2)}`);
    console.log(`    Date: ${order.createdAt.toDateString()}`);
  });
  
  console.log('\n═'.repeat(60));
  console.log('\n✅ Verification complete!');
  console.log('\n💡 Next Steps:');
  console.log('  1. Use this data for market basket analysis');
  console.log('  2. Build recommendation system based on Lift values');
  console.log('  3. Create "Frequently Bought Together" section');
  console.log('  4. Analyze customer purchase patterns\n');
  
  mongoose.connection.close();
}

verifyTransactions();
