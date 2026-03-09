const express = require('express');
const router = express.Router();
const Cart = require('../models/cart.model');

// Render shopping cart page
router.get('/', async (req, res) => {
  try {
    // Check if user is logged in
    if (!req.session.user) {
      // Show empty cart for non-logged in users
      return res.render('cart', {
        pageTitle: 'Your Cart',
        cart: null,
        cartSubtotal: '0.00',
        cartTotal: '0.00'
      });
    }

    const userId = req.session.user._id;
    const mongoose = require('mongoose');
    
    // Convert userId to ObjectId if it's a string
    const userObjectId = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
    
    console.log('🛒 Loading cart for userId:', userObjectId);
    const cart = await Cart.findOne({ userId: userObjectId }).populate('items.productId');
    console.log('📊 Cart found:', cart ? `${cart.items.length} items` : 'null');

    if (!cart || cart.items.length === 0) {
      return res.render('cart', {
        pageTitle: 'Your Cart',
        cart: null,
        cartSubtotal: '0.00',
        cartTotal: '0.00'
      });
    }

    // Convert to plain object to avoid Handlebars prototype access issues
    const cartData = cart.toObject();

    // Ensure finalPrice is calculated for products with discounts
    cartData.items.forEach(item => {
      if (item.productId.discount > 0 && !item.productId.finalPrice) {
        const discountAmount = item.productId.price * (item.productId.discount / 100);
        item.productId.finalPrice = item.productId.price - discountAmount;
      }
    });

    // Calculate subtotal
    // ⭐ Use item.price (includes variant modifiers) instead of productId.price
    const subtotal = cartData.items.reduce((sum, item) => {
      return sum + (item.price * item.quantity);
    }, 0);

    // Calculate total with MBA discount
    const mbaDiscount = cartData.mbaDiscount?.amount || 0;
    const total = subtotal - mbaDiscount;

    // Get readd suggestion
    const readdSuggestion = req.session.readdSuggestion;
    if (readdSuggestion) {
      delete req.session.readdSuggestion;
    }

    res.render('cart', {
      pageTitle: 'Your Cart',
      cart: cartData,
      cartSubtotal: subtotal.toFixed(2),
      cartTotal: total.toFixed(2),
      readdSuggestion: readdSuggestion
    });

  } catch (error) {
    console.error('Cart page error:', error);
    res.status(500).render('error', { message: 'Server error' });
  }
});

// Remove item from cart
router.get('/remove/:id', async (req, res) => {
  const productId = req.params.id;
  const cart = req.session.cart || [];
  
  // Find and remove item
  const idx = cart.findIndex(i => String(i.productId) === String(productId));
  if (idx !== -1) {
    const removedItem = cart[idx];
    cart.splice(idx, 1);
    req.session.cart = cart;

    // Set readd suggestion for the removed item
    req.session.readdSuggestion = {
      productId: removedItem.productId,
      productName: removedItem.title || 'Product',
      productImage: removedItem.image || '/images/placeholder.jpg',
      productPrice: removedItem.price || 0
    };
  }
  
  // Redirect back to cart
  res.redirect('/cart');
});

// Render checkout page
router.get('/checkout', (req, res) => {
  const cart = req.session.cart || [];

  // Redirect to cart if empty
  if (cart.length === 0) {
    return res.redirect('/cart');
  }

  // compute subtotal, tax, total
  const subtotal = cart.reduce((s, it) => s + Number(it.totalPrice || 0), 0);
  const tax = 0; // placeholder
  const grandTotal = subtotal + tax;

  // normalize items for template
  const cartItems = cart.map(it => ({
    productId: it.productId,
    _id: it.productId,
    title: it.title,
    image: it.image,
    price: Number(it.price).toFixed(2),
    quantity: it.quantity,
    totalPrice: Number(it.totalPrice).toFixed(2),
    variants: it.variants || null // Include variant data
  }));

  res.render('checkout', {
    pageTitle: 'Checkout',
    cartItems,
    subtotal: subtotal.toFixed(2),
    tax: tax.toFixed(2),
    grandTotal: grandTotal.toFixed(2)
  });
});

module.exports = router;
