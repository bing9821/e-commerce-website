const express = require('express');
const router = express.Router();
const Order = require('../models/order.model');

// GET: Order Tracking Page
router.get('/track-order', (req, res) => {
  res.render('track-order', {
    pageTitle: 'Track Your Order',
    user: req.session.user,
    order: null,
    error: null
  });
});

// POST: Track Order by ID
router.post('/track-order', async (req, res) => {
  try {
    const { orderId } = req.body;
    
    const order = await Order.findOne({ orderId: orderId.toUpperCase() })
      .populate('items.productId');
    
    if (!order) {
      return res.render('track-order', {
        pageTitle: 'Track Your Order',
        user: req.session.user,
        order: null,
        error: 'Order not found. Please check your Order ID.'
      });
    }
    
    res.render('track-order', {
      pageTitle: 'Track Your Order',
      user: req.session.user,
      order: order,
      error: null
    });
    
  } catch (error) {
    console.error('Track order error:', error);
    res.render('track-order', {
      pageTitle: 'Track Your Order',
      user: req.session.user,
      order: null,
      error: 'Server error. Please try again.'
    });
  }
});

// GET: My Orders (Logged in users)
router.get('/my-orders', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.redirect('/login?redirect=/my-orders');
    }
    
    const orders = await Order.find({ userId: req.session.user._id })
      .populate('items.productId')
      .sort({ createdAt: -1 });
    
    res.render('myOrder', {
      pageTitle: 'My Orders',
      user: req.session.user,
      orders: orders
    });
    
  } catch (error) {
    console.error('My orders error:', error);
    res.status(500).send('Server error');
  }
});

module.exports = router;
