// Debug MBA matching between CSV and Database
require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const csv = require('csv-parser');
const path = require('path');
const Product = require('./models/product.model');

async function debugMBA() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Read CSV rules
    console.log('📋 Reading MBA rules from CSV...\n');
    const csvPath = path.join(__dirname, 'data/market_basket_analysis.csv');
    const csvProducts = new Set();
    
    await new Promise((resolve) => {
      fs.createReadStream(csvPath)
        .pipe(csv())
        .on('data', (row) => {
          if (row['Product A']) csvProducts.add(row['Product A'].trim());
          if (row['Product B']) csvProducts.add(row['Product B'].trim());
        })
        .on('end', resolve);
    });

    console.log('🔍 UNIQUE PRODUCTS IN CSV:');
    console.log('═'.repeat(60));
    Array.from(csvProducts).sort().forEach(name => {
      console.log(`   "${name}"`);
    });
    console.log('\n');

    // Check database for matching products
    console.log('🗄️  CHECKING DATABASE FOR MATCHES:');
    console.log('═'.repeat(60));
    
    for (const csvName of csvProducts) {
      // Try exact match first
      const exactMatch = await Product.findOne({ 
        productName: csvName 
      }).select('productName _id');
      
      if (exactMatch) {
        console.log(`✅ "${csvName}" → FOUND: "${exactMatch.productName}" (${exactMatch._id})`);
      } else {
        // Try case-insensitive regex
        const regexMatch = await Product.findOne({ 
          productName: { $regex: new RegExp(csvName, 'i') }
        }).select('productName _id');
        
        if (regexMatch) {
          console.log(`⚠️  "${csvName}" → PARTIAL: "${regexMatch.productName}" (${regexMatch._id})`);
        } else {
          console.log(`❌ "${csvName}" → NOT FOUND`);
          
          // Try to find similar products
          const keywords = csvName.toLowerCase().split(' ');
          const similar = await Product.find({
            productName: { $regex: new RegExp(keywords.join('|'), 'i') }
          }).select('productName').limit(3);
          
          if (similar.length > 0) {
            console.log(`   💡 Similar products found:`);
            similar.forEach(p => console.log(`      - "${p.productName}"`));
          }
        }
      }
    }

    console.log('\n');
    console.log('🔧 RECOMMENDATION:');
    console.log('═'.repeat(60));
    console.log('Update CSV product names to match exact database names, OR');
    console.log('Update fuzzy matching logic in mba.service.js to be more flexible');
    console.log('\n');

    await mongoose.disconnect();
  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
}

debugMBA();
