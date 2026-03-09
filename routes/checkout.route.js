const express = require('express');
const router = express.Router();
const Cart = require('../models/cart.model');
const Order = require('../models/order.model');
const User = require('../models/user.model');
const shippingService = require('../services/shipping.service');
const postcodeService = require('../services/postcode.service');
const emailService = require('../services/email.service');

router.get('/checkout', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.redirect('/login');
    }

    const userId = req.session.user._id;
    const cart = await Cart.findOne({ userId }).populate('items.productId');

    if (!cart || cart.items.length === 0) {
      return res.redirect('/cart');
    }

    // Calculate subtotal using stored cart prices
    let subtotal = 0;
    cart.items.forEach(item => {
      const price = item.price;
      subtotal += price * item.quantity;
    });
    
    // Convert cart to plain object and add subtotal
    const cartData = cart.toObject();
    cartData.subtotal = subtotal;

    res.render('checkout', {
      title: 'Checkout',
      cart: cartData,
      user: req.session.user
    });

  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).render('error', { message: 'Server error' });
  }
});

// ⭐ NEW: Postcode lookup API
router.post('/api/calculate-shipping', async (req, res) => {
  try {
    const { deliveryMethod, state, postcode, country } = req.body;
    console.log('📦 Calculate shipping request:', { deliveryMethod, state, postcode, country });
    if (!req.session.user) {
      return res.status(401).json({
        success: false,
        message: 'Please login first'
      });
    }
    const userId = req.session.user._id;
    const mongoose = require('mongoose');
    const userObjectId = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
    const cart = await Cart.findOne({ userId: userObjectId }).populate('items.productId');
    if (!cart || !cart.items || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cart is empty'
      });
    }
    // ⭐ FIXED: Calculate subtotal using stored cart prices
    let subtotal = 0;
    console.log('📦 Cart items for calculation:');
    cart.items.forEach(item => {
      // Use the price stored in cart
      const price = item.price;
      console.log(`  - ${item.productId?.productName}: RM${price} × ${item.quantity} = RM${(price * item.quantity).toFixed(2)}`);
      subtotal += price * item.quantity;
    });
    console.log('💰 Original subtotal:', subtotal);
    // ⭐ FIXED: Apply MBA discount ONCE to subtotal
    const mbaDiscountAmount = cart.mbaDiscount?.amount || 0;
    const subtotalAfterDiscount = subtotal - mbaDiscountAmount;
    console.log('🏷️ MBA discount:', mbaDiscountAmount);
    console.log('💵 Subtotal after discount:', subtotalAfterDiscount);
    const items = cart.items.map(item => ({
      productId: item.productId._id,
      price: item.price, // Use stored cart price
      quantity: item.quantity,
      category: item.productId.category
    }));
    console.log('📦 Calculating shipping with:', { 
      deliveryMethod, 
      state, 
      postcode, 
      subtotalAfterDiscount,
      itemCount: items.length 
    });
    // Pass the discounted subtotal to shipping service
    const pricing = await shippingService.calculateOrderTotal(
      items,
      deliveryMethod,
      state,
      postcode,
      country,
      subtotalAfterDiscount  // ⭐ Already includes discount
    );
    console.log('💰 Pricing result:', pricing);
    if (pricing.error) {
      console.log('❌ Shipping error:', pricing.message);
      return res.status(400).json({
        success: false,
        message: pricing.message,
        restriction: pricing.restriction
      });
    }
    console.log('✅ Shipping calculated successfully');
    res.json({
      success: true,
      pricing: pricing
    });
  } catch (error) {
    console.error('❌ Calculate shipping error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error: ' + error.message
    });
  }
});

// Postcode lookup API endpoint
router.get('/api/lookup-postcode', async (req, res) => {
  try {
    const { postcode } = req.query;
    
    if (!postcode || postcode.length !== 5) {
      return res.json({
        success: false,
        message: 'Invalid postcode format'
      });
    }
    
    console.log('📍 Postcode lookup for:', postcode);
    const result = postcodeService.lookupPostcode(postcode);
    
    if (result && result.found) {
      console.log('✅ Found:', result);
      res.json({
        success: true,
        city: result.city,
        state: result.state,
        area: result.area
      });
    } else {
      console.log('⚠️ Postcode not found:', postcode);
      res.json({
        success: false,
        message: result.message || 'Postcode not found in database'
      });
    }
    
  } catch (error) {
    console.error('❌ Postcode lookup error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error: ' + error.message
    });
  }
});

router.get('/api/delivery-methods', async (req, res) => {
  try {
    const { postcode } = req.query;
    const userId = req.session.user._id;

    const cart = await Cart.findOne({ userId }).populate('items.productId');

    if (!cart) {
      return res.json({ methods: [] });
    }

    const methods = await shippingService.getAvailableDeliveryMethods(
      cart.items,
      postcode
    );

    res.json({
      success: true,
      methods: methods
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

router.post('/order/create', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({
        success: false,
        message: 'Please login first'
      });
    }

    const { 
      fullName, phone, address, city, state, postcode, 
      country, deliveryMethod, paymentMethod
    } = req.body;
    
    const email = req.body.email; // Extract email explicitly
    
    console.log('📧 Order create data:', { fullName, email, deliveryMethod, reqBodyKeys: Object.keys(req.body), reqBodyEmail: req.body.email });
    
    const userId = req.session.user._id;

    const cart = await Cart.findOne({ userId }).populate('items.productId');

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cart is empty'
      });
    }

    const items = cart.items.map(item => ({
      productId: item.productId._id,
      price: item.productId.finalPrice || item.productId.price,
      quantity: item.quantity
    }));

    // Calculate subtotal and apply MBA discount before shipping
    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const mbaDiscountAmount = cart.mbaDiscount?.amount || 0;
    const subtotalAfterDiscount = subtotal - mbaDiscountAmount;

    const pricing = await shippingService.calculateOrderTotal(
      items,
      deliveryMethod,
      state,
      postcode,
      country,
      subtotalAfterDiscount  // Pass discounted subtotal
    );

    if (pricing.error) {
      return res.status(400).json({
        success: false,
        message: pricing.message,
        restriction: pricing.restriction
      });
    }

    // Final total already includes MBA discount (applied to subtotal before shipping)
    const finalTotal = pricing.total;

    const order = new Order({
      userId: userId,
      items: cart.items.map(item => ({
        productId: item.productId._id,
        productName: item.productId.productName,
        quantity: item.quantity,
        price: item.productId.finalPrice || item.productId.price,
        image: item.productId.images?.[0] || ''
      })),
      pricing: {
        subtotal: subtotal,  // Original subtotal before MBA discount
        mbaDiscount: mbaDiscountAmount,
        shippingFee: pricing.shippingFee,
        total: finalTotal
      },
      mbaDiscountApplied: cart.mbaDiscount ? {
        ruleId: cart.mbaDiscount.ruleId,
        name: cart.mbaDiscount.name,
        amount: cart.mbaDiscount.amount,
        metrics: cart.mbaDiscount.metrics || {
          confidence: 0,
          lift: 0,
          support: 0
        }
      } : null,
      paymentMethod: paymentMethod,  // ⭐ Add payment method
      shippingAddress: {
        fullName,
        phone,
        address,
        city,
        state,
        postcode,
        country: country || 'Malaysia'
      },
      delivery: {
        method: deliveryMethod,
        zone: pricing.shipping.zone,
        estimatedTime: pricing.shipping.deliveryTime,
        hasFruits: pricing.shipping.hasFruits
      },
      status: 'pending'
    });

    // ⭐ CALCULATE AND AWARD POINTS (1 point per RM1 spent)
    const pointsEarned = Math.floor(finalTotal);
    order.pointsEarned = pointsEarned;
    
    await order.save();
    
    // ⭐ AWARD POINTS TO USER
    try {
      const user = await User.findById(userId);
      if (user) {
        user.points += pointsEarned;
        user.pointsHistory.push({
          type: 'earned',
          amount: pointsEarned,
          orderId: order.orderId,
          description: `Earned from order ${order.orderId}`
        });
        await user.save();
        
        // Mark points as awarded
        order.pointsAwarded = true;
        await order.save();
        
        console.log(`🎁 Awarded ${pointsEarned} points to user ${userId}`);
      }
    } catch (pointsError) {
      console.error('⚠️  Failed to award points:', pointsError.message);
    }
    
    await Cart.findOneAndDelete({ userId });

    // ⭐ SEND ORDER CONFIRMATION EMAIL
    try {
      console.log('📧 About to send email with data:', { email, fullName, orderId: order.orderId });
      await emailService.sendOrderConfirmation({
        email: email,
        fullName: fullName,
        orderId: order.orderId,
        items: order.items,
        pricing: order.pricing,
        deliveryMethod: order.delivery.method,
        estimatedDeliveryDate: order.estimatedDeliveryDate,
        shippingAddress: order.shippingAddress,
        orderDate: order.createdAt
      });
      console.log('📧 Order confirmation email sent to:', email);
    } catch (emailError) {
      // Don't fail the order if email fails
      console.error('⚠️  Failed to send confirmation email:', emailError.message);
    }

    res.json({
      success: true,
      message: 'Order placed successfully!',
      pointsEarned: pointsEarned,
      order: {
        orderId: order.orderId,
        total: order.pricing.total,
        mbaDiscount: mbaDiscountAmount,
        deliveryTime: order.delivery.estimatedTime,
        deliveryMethod: order.delivery.method,
        estimatedDeliveryDate: order.estimatedDeliveryDate,
        createdAt: order.createdAt
      }
    });

  } catch (error) {
    console.error('❌ Checkout error:', error);
    if (error && error.stack) {
      console.error('❌ Error stack:', error.stack);
    }
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message || error.toString(),
      stack: error.stack || null
    });
  }
});

module.exports = router;
