const express = require('express');
const router = express.Router();
const User = require('../models/user.model');
const Voucher = require('../models/voucher.model');
const RedeemedVoucher = require('../models/redeemedVoucher.model');

// Middleware: Require login
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login?redirect=/redeem-points');
  }
  next();
}

// GET: Redeem Points Page
router.get('/redeem-points', requireLogin, async (req, res) => {
  try {
    const user = await User.findById(req.session.user._id);
    
    const vouchers = await Voucher.find({
      isActive: true,
      $or: [
        { validUntil: { $exists: false } },
        { validUntil: { $gte: new Date() } }
      ]
    }).sort({ pointsCost: 1 });
    
    const redeemedVouchers = await RedeemedVoucher.find({
      userId: user._id,
      status: 'active',
      expiresAt: { $gte: new Date() }
    }).populate('voucherId');
    
    // ⭐ CALCULATE TOTALS FROM POINTS HISTORY
    let totalSpent = 0;
    let totalPointsEarned = 0;
    let totalPointsRedeemed = 0;
    
    user.pointsHistory.forEach(entry => {
      if (entry.type === 'earned') {
        totalPointsEarned += entry.amount;
        // Since 1 point = RM1 spent, total spent = total points earned
        totalSpent += entry.amount;
      } else if (entry.type === 'redeemed') {
        totalPointsRedeemed += entry.amount;
      }
    });
    
    res.render('redeem-points', {
      pageTitle: 'Redeem Points',
      user: req.session.user,
      userPoints: user.points,
      vouchers: vouchers,
      redeemedVouchers: redeemedVouchers,
      pointsHistory: user.pointsHistory.slice(-20).reverse(), // Show more history
      totalSpent: totalSpent,
      totalPointsEarned: totalPointsEarned,
      totalPointsRedeemed: totalPointsRedeemed
    });
    
  } catch (error) {
    console.error('Redeem points page error:', error);
    res.status(500).send('Server error');
  }
});

// POST: Redeem Voucher
router.post('/redeem-points/redeem', requireLogin, async (req, res) => {
  try {
    const { voucherId } = req.body;
    
    const user = await User.findById(req.session.user._id);
    const voucher = await Voucher.findById(voucherId);
    
    if (!voucher || !voucher.isActive) {
      return res.json({
        success: false,
        message: 'Voucher not available'
      });
    }
    
    // Check points
    if (user.points < voucher.pointsCost) {
      return res.json({
        success: false,
        message: `Insufficient points. You need ${voucher.pointsCost} points.`
      });
    }
    
    // Check stock
    if (voucher.stock !== -1 && voucher.stock <= 0) {
      return res.json({
        success: false,
        message: 'Voucher out of stock'
      });
    }
    
    // Check usage limit
    const usedCount = await RedeemedVoucher.countDocuments({
      userId: user._id,
      voucherId: voucher._id
    });
    
    if (usedCount >= voucher.usageLimit) {
      return res.json({
        success: false,
        message: 'You have reached the usage limit for this voucher'
      });
    }
    
    // Create redeemed voucher
    const redeemedVoucher = new RedeemedVoucher({
      userId: user._id,
      voucherId: voucher._id,
      voucherCode: voucher.code,
      pointsUsed: voucher.pointsCost,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
    });
    
    await redeemedVoucher.save();
    
    // Deduct points
    user.points -= voucher.pointsCost;
    user.pointsHistory.push({
      type: 'redeemed',
      amount: -voucher.pointsCost,
      voucherId: voucher._id.toString(),
      description: `Redeemed: ${voucher.name}`
    });
    
    await user.save();
    
    // Update stock
    if (voucher.stock !== -1) {
      voucher.stock -= 1;
      await voucher.save();
    }
    
    res.json({
      success: true,
      message: 'Voucher redeemed successfully!',
      redeemId: redeemedVoucher.redeemId,
      voucherCode: voucher.code,
      remainingPoints: user.points
    });
    
  } catch (error) {
    console.error('Redeem voucher error:', error);
    res.json({
      success: false,
      message: 'Server error. Please try again.'
    });
  }
});

// GET: Check Redeem Status
router.get('/redeem-points/check/:redeemId', requireLogin, async (req, res) => {
  try {
    const redeemedVoucher = await RedeemedVoucher.findOne({
      redeemId: req.params.redeemId.toUpperCase(),
      userId: req.session.user._id
    }).populate('voucherId');
    
    if (!redeemedVoucher) {
      return res.json({
        success: false,
        message: 'Redeem ID not found'
      });
    }
    
    res.json({
      success: true,
      voucher: redeemedVoucher
    });
    
  } catch (error) {
    console.error('Check redeem error:', error);
    res.json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router;
