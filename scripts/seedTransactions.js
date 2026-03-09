const mongoose = require('mongoose');
const Order = require('../models/order.model');
const Product = require('../models/product.model');
require('dotenv').config();

// ⭐ Transaction Generator
async function seedTransactions() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('📦 Connected to MongoDB');

    // Clear existing orders (optional - comment out if you want to keep existing data)
    await Order.deleteMany({});
    console.log('🗑️  Cleared existing orders');

    // ⭐ Fetch all products
    const products = {
      // Fruits
      pomelo: await Product.findOne({ productName: /^Pomelo$/i, category: 'fruits' }),
      guava: await Product.findOne({ productName: /^Guava$/i, category: 'fruits' }),
      
      // Bundles (ALL 4)
      pomeloBundle: await Product.findOne({ productName: /Red.*White.*Pomelo/i, isBundle: true }),
      ipohSet: await Product.findOne({ productName: /Ipoh Nostalgia/i, isBundle: true }),
      goldenCrunchCombo: await Product.findOne({ productName: /Golden Crunch.*Fillet/i, isBundle: true }),
      fruitPairBundle: await Product.findOne({ productName: /Guava.*Pomelo.*Fresh Pair/i, isBundle: true }),
      
      // Snacks
      shatKekMa: await Product.findOne({ productName: /Shat Kek Ma/i }),
      durianPuff: await Product.findOne({ productName: /Durian Puff/i }),
      sesameBiscuit: await Product.findOne({ productName: /Sesame Crispy/i }),
      shrimpChip: await Product.findOne({ productName: /Shrimp Chip/i }),
      heongPeah: await Product.findOne({ productName: /Heong Peah/i }),
      groundnut: await Product.findOne({ productName: /Groundnut/i }),
      fishFillet: await Product.findOne({ productName: /Fish Fillet/i }),
      fishSkin: await Product.findOne({ productName: /Fish Skin/i }),
      
      // Drinks
      hicomiCoffee: await Product.findOne({ productName: /HICOMI.*White Coffee/i }),
      whiteCoffe: await Product.findOne({ productName: /Chang Jiang.*White Coffee/i }),
      kopiO: await Product.findOne({ productName: /Kopi O/i }),
      tehTarik: await Product.findOne({ productName: /Teh Tarik/i }),
      cappuccino: await Product.findOne({ productName: /Cappuccino/i })
    };

    // Check if all products exist
    const missingProducts = Object.entries(products)
      .filter(([key, value]) => !value)
      .map(([key]) => key);
    
    if (missingProducts.length > 0) {
      console.log('⚠️  Missing products:', missingProducts);
      console.log('Please ensure all products are seeded first!');
      process.exit(1);
    }

    console.log('✅ All products found');

    // ⭐ Generate fake user IDs
    const userIds = Array(50).fill(null).map(() => new mongoose.Types.ObjectId());

    // Helper function to create order
    const createOrder = (items, daysAgo = 0) => ({
      userId: userIds[Math.floor(Math.random() * userIds.length)],
      items: items.map(item => ({
        productId: item.product._id,
        productName: item.product.productName,
        quantity: item.quantity,
        price: item.product.finalPrice || item.product.price
      })),
      totalAmount: items.reduce((sum, item) => 
        sum + (item.product.finalPrice || item.product.price) * item.quantity, 0
      ),
      status: 'completed',
      createdAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 - Math.random() * 12 * 60 * 60 * 1000)
    });

    const transactions = [];

    // ═══════════════════════════════════════════════════════════
    // 🏆 PATTERN 1: BEST SELLERS (30 transactions)
    // ═══════════════════════════════════════════════════════════
    console.log('📊 Generating Pattern 1: Best Sellers...');
    
    // Pomelo only (10 orders) - Best selling fruit
    for (let i = 0; i < 10; i++) {
      transactions.push(createOrder([
        { product: products.pomelo, quantity: Math.random() > 0.5 ? 2 : 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // Heong Peah only (10 orders) - Best selling snack
    for (let i = 0; i < 10; i++) {
      transactions.push(createOrder([
        { product: products.heongPeah, quantity: Math.random() > 0.5 ? 2 : 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // White Coffee only (10 orders) - Best selling drink
    for (let i = 0; i < 10; i++) {
      transactions.push(createOrder([
        { product: products.whiteCoffe, quantity: Math.random() > 0.5 ? 3 : 2 }
      ], Math.floor(Math.random() * 30)));
    }

    // ═══════════════════════════════════════════════════════════
    // 🛒 PATTERN 2: FREQUENTLY BOUGHT TOGETHER (25 transactions)
    // ═══════════════════════════════════════════════════════════
    console.log('📊 Generating Pattern 2: Frequently Bought Together...');
    
    // Full combo: Guava, Sesame Biscuit, Fish Fillet, Fish Skin, Groundnut, Pomelo, White Coffee (10 orders)
    for (let i = 0; i < 10; i++) {
      transactions.push(createOrder([
        { product: products.guava, quantity: 1 },
        { product: products.sesameBiscuit, quantity: 1 },
        { product: products.fishFillet, quantity: 1 },
        { product: products.fishSkin, quantity: 1 },
        { product: products.groundnut, quantity: 1 },
        { product: products.pomelo, quantity: 1 },
        { product: products.whiteCoffe, quantity: 2 }
      ], Math.floor(Math.random() * 30)));
    }

    // Partial combo 1: Pomelo + Guava + White Coffee (5 orders)
    for (let i = 0; i < 5; i++) {
      transactions.push(createOrder([
        { product: products.pomelo, quantity: 1 },
        { product: products.guava, quantity: 1 },
        { product: products.whiteCoffe, quantity: 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // Partial combo 2: Fish Fillet + Fish Skin + Sesame Biscuit (5 orders)
    for (let i = 0; i < 5; i++) {
      transactions.push(createOrder([
        { product: products.fishFillet, quantity: 1 },
        { product: products.fishSkin, quantity: 1 },
        { product: products.sesameBiscuit, quantity: 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // Partial combo 3: Groundnut + White Coffee + Heong Peah (5 orders)
    for (let i = 0; i < 5; i++) {
      transactions.push(createOrder([
        { product: products.groundnut, quantity: 1 },
        { product: products.whiteCoffe, quantity: 2 },
        { product: products.heongPeah, quantity: 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // ═══════════════════════════════════════════════════════════
    // 📦 PATTERN 3: BUNDLE PURCHASES (20 transactions)
    // ═══════════════════════════════════════════════════════════
    console.log('📊 Generating Pattern 3: Bundle Purchases...');
    
    // Red and White Pomelo Bundle (5 orders)
    for (let i = 0; i < 5; i++) {
      transactions.push(createOrder([
        { product: products.pomeloBundle, quantity: 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // Ipoh Nostalgia Set Bundle (5 orders)
    for (let i = 0; i < 5; i++) {
      transactions.push(createOrder([
        { product: products.ipohSet, quantity: 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // Golden Crunch & Fillet Combo Bundle (5 orders)
    for (let i = 0; i < 5; i++) {
      transactions.push(createOrder([
        { product: products.goldenCrunchCombo, quantity: 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // Guava-Pomelo Fresh Pair Bundle (5 orders)
    for (let i = 0; i < 5; i++) {
      transactions.push(createOrder([
        { product: products.fruitPairBundle, quantity: 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // ═══════════════════════════════════════════════════════════
    // 🎲 PATTERN 4: RANDOM MIX (15 transactions)
    // ═══════════════════════════════════════════════════════════
    console.log('📊 Generating Pattern 4: Random Mix...');
    
    const allProducts = Object.values(products);
    
    for (let i = 0; i < 15; i++) {
      const numItems = Math.floor(Math.random() * 3) + 2; // 2-4 items
      const selectedProducts = [];
      
      for (let j = 0; j < numItems; j++) {
        const randomProduct = allProducts[Math.floor(Math.random() * allProducts.length)];
        if (!selectedProducts.find(p => p.product._id.equals(randomProduct._id))) {
          selectedProducts.push({
            product: randomProduct,
            quantity: Math.random() > 0.7 ? 2 : 1
          });
        }
      }
      
      transactions.push(createOrder(selectedProducts, Math.floor(Math.random() * 30)));
    }

    // ═══════════════════════════════════════════════════════════
    // 👤 PATTERN 5: SINGLE ITEM PURCHASES (10 transactions)
    // ═══════════════════════════════════════════════════════════
    console.log('📊 Generating Pattern 5: Single Item Purchases...');
    
    const singleItemProducts = [
      products.guava, products.shatKekMa, products.durianPuff, products.shrimpChip,
      products.kopiO, products.tehTarik, products.cappuccino, products.hicomiCoffee,
      products.sesameBiscuit, products.groundnut, products.fishFillet, products.fishSkin
    ];
    
    for (let i = 0; i < 10; i++) {
      const randomProduct = singleItemProducts[Math.floor(Math.random() * singleItemProducts.length)];
      transactions.push(createOrder([
        { product: randomProduct, quantity: 1 }
      ], Math.floor(Math.random() * 30)));
    }

    // ═══════════════════════════════════════════════════════════
    // 💾 INSERT ALL TRANSACTIONS
    // ═══════════════════════════════════════════════════════════
    console.log(`\n💾 Inserting ${transactions.length} transactions...`);
    
    await Order.insertMany(transactions);
    
    console.log('✅ Successfully seeded transactions!');

    // ═══════════════════════════════════════════════════════════
    // 📈 DISPLAY SUMMARY
    // ═══════════════════════════════════════════════════════════
    console.log('\n' + '═'.repeat(60));
    console.log('📈 TRANSACTION SUMMARY');
    console.log('═'.repeat(60));
    console.log(`Total Transactions: ${transactions.length}`);
    console.log(`\n📊 Pattern Distribution:`);
    console.log(`  🏆 Best Sellers:              30 (30%)`);
    console.log(`  🛒 Frequently Bought Together: 25 (25%)`);
    console.log(`  📦 Bundle Purchases:          20 (20%)`);
    console.log(`  🎲 Random Mix:                15 (15%)`);
    console.log(`  👤 Single Items:              10 (10%)`);
    console.log('═'.repeat(60));
    
    console.log('\n✅ Seeding complete!');
    
    mongoose.connection.close();
  } catch (error) {
    console.error('❌ Error seeding transactions:', error);
    process.exit(1);
  }
}

// Run the seeder
seedTransactions();
