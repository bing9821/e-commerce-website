const mongoose = require('mongoose');
const Order = require('../models/order.model');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function exportTransactions() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('📦 Connected to MongoDB');

    // Fetch all completed orders
    const orders = await Order.find({ status: 'completed' })
      .sort({ createdAt: -1 })
      .lean();

    console.log(`📊 Found ${orders.length} completed orders\n`);

    // ═══════════════════════════════════════════════════════════
    // 📄 EXPORT 1: Transaction Summary CSV
    // ═══════════════════════════════════════════════════════════
    const summaryRows = [
      ['Order ID', 'User ID', 'Total Amount (RM)', 'Number of Items', 'Status', 'Date']
    ];

    orders.forEach(order => {
      summaryRows.push([
        order._id.toString(),
        order.userId.toString(),
        order.totalAmount.toFixed(2),
        order.items.length,
        order.status,
        order.createdAt.toISOString().split('T')[0]
      ]);
    });

    const summaryCSV = summaryRows.map(row => row.join(',')).join('\n');
    const summaryPath = path.join(__dirname, '../exports/transaction_summary.csv');
    
    // Create exports directory if it doesn't exist
    if (!fs.existsSync(path.join(__dirname, '../exports'))) {
      fs.mkdirSync(path.join(__dirname, '../exports'));
    }
    
    fs.writeFileSync(summaryPath, summaryCSV);
    console.log('✅ Created: exports/transaction_summary.csv');

    // ═══════════════════════════════════════════════════════════
    // 📄 EXPORT 2: Detailed Items CSV
    // ═══════════════════════════════════════════════════════════
    const detailRows = [
      ['Order ID', 'User ID', 'Product Name', 'Quantity', 'Price (RM)', 'Subtotal (RM)', 'Order Date']
    ];

    orders.forEach(order => {
      order.items.forEach(item => {
        detailRows.push([
          order._id.toString(),
          order.userId.toString(),
          `"${item.productName}"`, // Quotes for CSV compatibility
          item.quantity,
          item.price.toFixed(2),
          (item.price * item.quantity).toFixed(2),
          order.createdAt.toISOString().split('T')[0]
        ]);
      });
    });

    const detailCSV = detailRows.map(row => row.join(',')).join('\n');
    const detailPath = path.join(__dirname, '../exports/transaction_details.csv');
    fs.writeFileSync(detailPath, detailCSV);
    console.log('✅ Created: exports/transaction_details.csv');

    // ═══════════════════════════════════════════════════════════
    // 📄 EXPORT 3: Market Basket Analysis CSV
    // ═══════════════════════════════════════════════════════════
    const basketRows = [
      ['Order ID', 'Product List', 'Total Items', 'Total Amount (RM)', 'Date']
    ];

    orders.forEach(order => {
      const productList = order.items.map(item => 
        `${item.productName} (x${item.quantity})`
      ).join('; ');

      basketRows.push([
        order._id.toString(),
        `"${productList}"`,
        order.items.reduce((sum, item) => sum + item.quantity, 0),
        order.totalAmount.toFixed(2),
        order.createdAt.toISOString().split('T')[0]
      ]);
    });

    const basketCSV = basketRows.map(row => row.join(',')).join('\n');
    const basketPath = path.join(__dirname, '../exports/market_basket.csv');
    fs.writeFileSync(basketPath, basketCSV);
    console.log('✅ Created: exports/market_basket.csv');

    // ═══════════════════════════════════════════════════════════
    // 📊 SUMMARY
    // ═══════════════════════════════════════════════════════════
    console.log('\n' + '═'.repeat(60));
    console.log('📈 EXPORT SUMMARY');
    console.log('═'.repeat(60));
    console.log(`Total Orders Exported: ${orders.length}`);
    console.log(`Total Items Sold: ${orders.reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0)}`);
    console.log(`Total Revenue: RM${orders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2)}`);
    console.log(`\nDate Range: ${orders[orders.length - 1]?.createdAt.toDateString()} to ${orders[0]?.createdAt.toDateString()}`);
    console.log('═'.repeat(60));
    console.log('\n📂 Files created in: exports/');
    console.log('  1. transaction_summary.csv - Order overview');
    console.log('  2. transaction_details.csv - Item-level details');
    console.log('  3. market_basket.csv - For basket analysis\n');

    mongoose.connection.close();
  } catch (error) {
    console.error('❌ Error exporting transactions:', error);
    process.exit(1);
  }
}

exportTransactions();
