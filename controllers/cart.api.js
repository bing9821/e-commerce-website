const express = require('express');
const router = express.Router();
const Product = require('../models/product.model.js');

// Ensure session cart
function ensureCart(req) {
  if (!req.session.cart) req.session.cart = [];
  return req.session.cart;
}

// POST /api/cart/add
router.post('/add', async (req, res) => {
  try {
    const { productId, qty, price, variants } = req.body || {};
    if (!productId) return res.status(400).json({ ok: false, message: 'productId required' });

    // Check if user is logged in
    if (!req.session.user) {
      return res.status(401).json({ ok: false, message: 'Please login to add items to cart' });
    }

    const product = await Product.findById(productId).lean();
    if (!product) return res.status(404).json({ ok: false, message: 'Product not found' });

    const quantity = Math.max(1, parseInt(qty) || 1);
    const userId = req.session.user._id;
    
    console.log('🔍 Add to cart request:', { 
      userId, 
      userIdType: typeof userId,
      productId, 
      quantity,
      sessionUser: req.session.user 
    });

    // Use the price sent from frontend (includes variant modifiers) or fallback to base price
    const unitPrice = price ? Number(price) : Number(product.finalPrice || product.price || 0);

    // Find or create cart for this user
    const Cart = require('../models/cart.model');
    const mongoose = require('mongoose');
    
    // Convert userId to ObjectId if it's a string
    const userObjectId = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
    
    console.log('🔍 Looking for cart with userId:', userObjectId);
    let cart = await Cart.findOne({ userId: userObjectId });

    if (!cart) {
      console.log('📝 Creating new cart for user:', userObjectId);
      cart = new Cart({ userId: userObjectId, items: [] });
    } else {
      console.log('📦 Found existing cart with', cart.items.length, 'items');
    }

    // Check if same product with same variants exists
    const variantKey = variants ? `${variants.color || 'none'}_${variants.size || 'none'}` : 'none';
    const existingIndex = cart.items.findIndex(item => 
      String(item.productId) === String(productId) && 
      (item.variants ? `${item.variants.color || 'none'}_${item.variants.size || 'none'}` : 'none') === variantKey
    );

    if (existingIndex > -1) {
      // Same product with same variants - increase quantity
      cart.items[existingIndex].quantity = Math.min(999, cart.items[existingIndex].quantity + quantity);
      // Update category if missing
      if (!cart.items[existingIndex].category) {
        const product = await Product.findById(productId);
        cart.items[existingIndex].category = product.category;
      }
    } else {
      // New item or different variant combination
      const product = await Product.findById(productId);
      cart.items.push({
        productId: productId,
        quantity: quantity,
        price: unitPrice,
        category: product.category,
        variants: variants || null
      });
    }

    console.log('💾 Saving cart to database:', { userId, itemsCount: cart.items.length });
    await cart.save();
    console.log('✅ Cart saved successfully');
    
    // ⭐ AUTOMATICALLY CHECK FOR MBA DISCOUNTS AFTER ADDING
    console.log('🔍 Checking for MBA discounts...');
    
    // Populate cart items for MBA analysis
    await cart.populate('items.productId');
    
    const mbaService = require('../services/mba.service');
    const discounts = await mbaService.analyzeCart(cart.items);
    
    if (discounts.length > 0) {
      console.log(`✅ Found ${discounts.length} applicable discount(s)`);
      
      // Apply the best discount automatically
      const bestDiscount = mbaService.getBestDiscount(discounts);
      
      cart.mbaDiscount = {
        ruleId: bestDiscount.ruleId,
        name: bestDiscount.name,
        description: bestDiscount.description,
        amount: bestDiscount.discountAmount,
        metrics: bestDiscount.metrics
      };
      
      await cart.save();
      
      console.log(`🎁 Applied discount: ${bestDiscount.name} (-RM${bestDiscount.discountAmount.toFixed(2)})`);
      
      // Calculate total quantity across all items
      const totalQuantity = cart.items.reduce((sum, item) => sum + item.quantity, 0);
      
      return res.json({ 
        ok: true, 
        cartCount: totalQuantity,
        discountApplied: true,
        discount: {
          name: bestDiscount.name,
          amount: bestDiscount.discountAmount
        }
      });
    } else {
      console.log('ℹ️ No discounts available yet');
      
      // Clear any existing discount if no longer applicable
      if (cart.mbaDiscount) {
        cart.mbaDiscount = null;
        await cart.save();
        console.log('❌ Cleared old discount - no longer applicable');
      }
    }
    
    // Calculate total quantity across all items
    const totalQuantity = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    
    return res.json({ ok: true, cartCount: totalQuantity, discountApplied: false });
  } catch (e) {
    console.error('❌ API /cart/add error:', e);
    return res.status(500).json({ ok: false, message: 'Server error' });
  }
});

// POST /api/cart/remove - remove by productId and variants
router.post('/remove', async (req, res) => {
  try {
    const { productId, variants } = req.body || {};
    if (!productId) return res.status(400).json({ ok: false, message: 'productId required' });

    if (!req.session.user) {
      return res.status(401).json({ ok: false, message: 'Please login' });
    }

    const Cart = require('../models/cart.model');
    const mongoose = require('mongoose');
    const userObjectId = typeof req.session.user._id === 'string' ? new mongoose.Types.ObjectId(req.session.user._id) : req.session.user._id;
    const cart = await Cart.findOne({ userId: userObjectId });

    if (!cart) {
      return res.json({ ok: true });
    }

    // Remove item from cart
    // Match by productId AND variants to handle same product with different variants
    const initialLength = cart.items.length;
    cart.items = cart.items.filter(item => {
      const itemProductId = item.productId?._id || item.productId;
      const productMatches = String(itemProductId) === String(productId);
      
      if (!productMatches) return true; // Keep items with different productId
      
      // If productId matches, check variants
      const itemColor = item.variants?.color || '';
      const itemSize = item.variants?.size || '';
      const targetColor = variants?.color || '';
      const targetSize = variants?.size || '';
      
      // Keep only if variants don't match
      return itemColor !== targetColor || itemSize !== targetSize;
    });
    await cart.save();

    const removed = initialLength - cart.items.length;
    console.log(`✅ Removed ${removed} item(s), remaining: ${cart.items.length}`);
    
    // ⭐ RE-ANALYZE MBA DISCOUNTS AFTER REMOVAL
    let discountLost = false;
    let lostDiscountInfo = null;
    let readdSuggestion = null;
    
    if (cart.items.length > 0) {
      await cart.populate('items.productId');
      const mbaService = require('../services/mba.service');
      const discounts = await mbaService.analyzeCart(cart.items);
      
      // Check if previously applied discount is still valid
      if (cart.mbaDiscount) {
        const stillValid = discounts.find(d => d.ruleId === cart.mbaDiscount.ruleId);
        if (!stillValid) {
          // Discount no longer valid - save info before clearing
          lostDiscountInfo = {
            name: cart.mbaDiscount.name,
            amount: cart.mbaDiscount.amount,
            discountValue: cart.mbaDiscount.metrics?.confidence || 30
          };
          discountLost = true;
          
          // Find what product to re-add
          const suggestions = await mbaService.getSuggestedProducts(cart.items);
          if (suggestions.length > 0) {
            const bestSuggestion = mbaService.getBestSuggestion(suggestions);
            if (bestSuggestion) {
              const savings = mbaService.calculatePotentialSavings(bestSuggestion, cart.items);
              readdSuggestion = {
                productId: bestSuggestion.suggestedProduct._id,
                productName: bestSuggestion.suggestedProduct.name,
                productImage: bestSuggestion.suggestedProduct.image,
                productPrice: bestSuggestion.suggestedProduct.price,
                discountName: bestSuggestion.discount.name,
                discountValue: bestSuggestion.discount.value,
                potentialSavings: savings.discountAmount,
                ruleId: bestSuggestion.ruleId
              };
            }
          }
          
          // Clear discount
          cart.mbaDiscount = null;
          await cart.save();
          console.log('❌ Cleared invalid discount after item removal');
        }
      }
    } else {
      // Cart is empty - clear any discount
      if (cart.mbaDiscount) {
        lostDiscountInfo = {
          name: cart.mbaDiscount.name,
          amount: cart.mbaDiscount.amount
        };
        discountLost = true;
        cart.mbaDiscount = null;
        await cart.save();
        console.log('❌ Cleared discount - cart is empty');
      }
    }
    
    return res.json({ 
      ok: true, 
      discountLost,
      lostDiscountInfo,
      readdSuggestion
    });
  } catch (e) {
    console.error('API /cart/remove error:', e);
    return res.status(500).json({ ok: false });
  }
});

// GET /api/cart/count - get total items in cart
router.get('/count', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.json({ ok: true, count: 0 });
    }

    const Cart = require('../models/cart.model');
    const mongoose = require('mongoose');
    const userObjectId = typeof req.session.user._id === 'string' ? new mongoose.Types.ObjectId(req.session.user._id) : req.session.user._id;
    const cart = await Cart.findOne({ userId: userObjectId });
    
    if (!cart) {
      return res.json({ ok: true, count: 0 });
    }

    const totalItems = cart.items.reduce((sum, item) => sum + (item.quantity || 0), 0);
    return res.json({ ok: true, count: totalItems });
  } catch (e) {
    console.error('API /cart/count error:', e);
    return res.status(500).json({ ok: false, count: 0 });
  }
});

// PUT /api/cart/update - Update item quantity in database cart
router.put('/update', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ success: false, message: 'Login required' });
    }
    
    const { productId, quantity } = req.body;
    if (!productId || quantity === undefined) {
      return res.status(400).json({ success: false, message: 'Missing productId or quantity' });
    }
    
    const cart = await Cart.findOne({ userId: req.session.user._id });
    if (!cart) {
      return res.status(404).json({ success: false, message: 'Cart not found' });
    }
    
    const item = cart.items.find(i => String(i.productId) === String(productId));
    if (!item) {
      return res.status(404).json({ success: false, message: 'Item not found in cart' });
    }
    
    const newQuantity = parseInt(quantity);
    if (newQuantity < 1) {
      return res.status(400).json({ success: false, message: 'Quantity must be at least 1' });
    }
    
    item.quantity = Math.min(999, newQuantity);
    await cart.save();
    
    return res.json({ success: true, message: 'Cart updated' });
  } catch (error) {
    console.error('Update cart error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ⭐ MBA ENDPOINTS (for database-backed carts)
const Cart = require('../models/cart.model');
const mbaService = require('../services/mba.service');

// GET /api/cart/suggestions - Get product suggestions to unlock discounts
router.get('/suggestions', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({
        success: false,
        message: 'Please login first'
      });
    }

    const userId = req.session.user._id;
    const cart = await Cart.findOne({ userId }).populate('items.productId');

    if (!cart || cart.items.length === 0) {
      return res.json({
        success: true,
        suggestions: [],
        message: 'Add items to your cart to see personalized suggestions!'
      });
    }

    const suggestions = await mbaService.getSuggestedProducts(cart.items);
    const bestSuggestion = mbaService.getBestSuggestion(suggestions);

    const suggestionsWithSavings = suggestions.map(suggestion => {
      const savings = mbaService.calculatePotentialSavings(suggestion, cart.items);
      return { ...suggestion, potentialSavings: savings };
    });

    res.json({
      success: true,
      suggestions: suggestionsWithSavings,
      bestSuggestion: bestSuggestion ? {
        ...bestSuggestion,
        potentialSavings: mbaService.calculatePotentialSavings(bestSuggestion, cart.items)
      } : null,
      message: suggestions.length > 0 
        ? `Found ${suggestions.length} product(s) that unlock combo deals!`
        : 'No suggestions available at the moment'
    });

  } catch (error) {
    console.error('Suggestions error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/cart/analyze-discounts - Analyze cart for MBA discounts
router.get('/analyze-discounts', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ success: false, message: 'Please login first' });
    }

    const userId = req.session.user._id;
    const cart = await Cart.findOne({ userId }).populate('items.productId');

    if (!cart || cart.items.length === 0) {
      return res.json({ success: true, discounts: [], bestDiscount: null });
    }

    const discounts = await mbaService.analyzeCart(cart.items);
    const bestDiscount = mbaService.getBestDiscount(discounts);

    res.json({
      success: true,
      discounts: discounts,
      bestDiscount: bestDiscount,
      message: discounts.length > 0 
        ? `Found ${discounts.length} combo deal(s) based on customer purchase patterns!`
        : 'Add more items to unlock combo deals!'
    });

  } catch (error) {
    console.error('MBA analysis error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /api/cart/apply-mba-discount - Apply MBA discount
router.post('/apply-mba-discount', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ success: false, message: 'Please login first' });
    }

    const { ruleId } = req.body;
    const userId = req.session.user._id;
    const mongoose = require('mongoose');
    const userObjectId = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;

    const cart = await Cart.findOne({ userId: userObjectId }).populate('items.productId');
    if (!cart) {
      return res.status(404).json({ success: false, message: 'Cart not found' });
    }

    const discounts = await mbaService.analyzeCart(cart.items);
    const selectedDiscount = discounts.find(d => d.ruleId === ruleId);

    if (!selectedDiscount) {
      return res.status(400).json({
        success: false,
        message: 'This combo deal is no longer applicable to your cart'
      });
    }

    cart.mbaDiscount = {
      ruleId: selectedDiscount.ruleId,
      name: selectedDiscount.name,
      description: selectedDiscount.description,
      amount: selectedDiscount.discountAmount,
      metrics: selectedDiscount.metrics
    };

    await cart.save();

    res.json({
      success: true,
      message: `${selectedDiscount.name} applied! You saved RM${selectedDiscount.discountAmount.toFixed(2)}`,
      discount: cart.mbaDiscount
    });

  } catch (error) {
    console.error('Apply discount error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /api/cart/add-suggestion - Quick add suggested product
router.post('/add-suggestion', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ success: false, message: 'Please login first' });
    }

    const { productId, ruleId } = req.body;
    const userId = req.session.user._id;
    const mongoose = require('mongoose');
    const userObjectId = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;

    let cart = await Cart.findOne({ userId: userObjectId });
    if (!cart) {
      cart = new Cart({ userId, items: [] });
    }

    const existingItem = cart.items.find(
      item => item.productId.toString() === productId
    );

    if (existingItem) {
      existingItem.quantity += 1;
    } else {
      const product = await Product.findById(productId);
      if (!product) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }
      
      cart.items.push({ 
        productId, 
        quantity: 1,
        price: product.finalPrice || product.price
      });
    }

    await cart.save();

    // ⭐ CHECK AND APPLY MBA DISCOUNTS
    await cart.populate('items.productId');
    const discounts = await mbaService.analyzeCart(cart.items);
    const unlockedDiscount = discounts.find(d => d.ruleId === ruleId);

    if (unlockedDiscount) {
      // ⭐ AUTOMATICALLY APPLY THE UNLOCKED DISCOUNT
      cart.mbaDiscount = {
        ruleId: unlockedDiscount.ruleId,
        name: unlockedDiscount.name,
        description: unlockedDiscount.description,
        amount: unlockedDiscount.discountAmount,
        metrics: unlockedDiscount.metrics
      };
      await cart.save();
      console.log(`🎁 Auto-applied discount: ${unlockedDiscount.name} (-RM${unlockedDiscount.discountAmount.toFixed(2)})`);
    }

    res.json({
      success: true,
      message: 'Product added to cart!',
      discountUnlocked: !!unlockedDiscount,
      discount: unlockedDiscount || null
    });

  } catch (error) {
    console.error('Add suggestion error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/mba/stats - Get MBA statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = mbaService.getRuleStats();
    res.json({ success: true, stats: stats });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
