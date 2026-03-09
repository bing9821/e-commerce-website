const express = require('express');
const router = express.Router();
const User = require('../models/user.model');
const bcrypt = require('bcryptjs');

// Nodemailer setup with better error handling
const nodemailer = require('nodemailer');
let transporter = null;
let emailConfigured = false;

try {
  // Check if email credentials are provided
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS && 
      process.env.EMAIL_USER !== 'your-email@gmail.com' &&
      process.env.EMAIL_PASS !== 'your-app-password-here') {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS // This should be an App Password, not your regular password
      }
    });
    emailConfigured = true;
    console.log('[Email] Transporter configured successfully');
  } else {
    console.log('[Email] Environment variables not set, will show codes on screen');
  }
} catch (err) {
  console.log('[Email] Nodemailer setup failed:', err.message);
}

// Store reset codes temporarily (in production, use Redis or database)
const resetCodes = new Map();

// Generate random 6-digit code
function generateResetCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// GET: Forgot Password Page
router.get('/forgot-password', (req, res) => {
  res.render('forgot-password', {
    pageTitle: 'Forgot Password',
    error: null,
    success: null,
    resetCode: null,
    showResetForm: false,
    showLoginLink: false
  });
});

// POST: Send Reset Code
router.post('/forgot-password/send-code', async (req, res) => {
  try {
    const { email } = req.body;
    
    console.log('[Forgot Password] Request for email:', email);
    
    // Validate email input
    if (!email || !email.trim()) {
      return res.render('forgot-password', {
        pageTitle: 'Forgot Password',
        error: 'Please enter your email address',
        success: null,
        resetCode: null,
        showResetForm: false,
        showLoginLink: false
      });
    }
    
    // Check if user exists
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    
    if (!user) {
      return res.render('forgot-password', {
        pageTitle: 'Forgot Password',
        error: 'No account found with this email address',
        success: null,
        resetCode: null,
        showResetForm: false,
        showLoginLink: false
      });
    }
    
    // Generate reset code
    const resetCode = generateResetCode();
    
    // Store reset code with expiration (5 minutes)
    resetCodes.set(email.toLowerCase(), {
      code: resetCode,
      expires: Date.now() + 5 * 60 * 1000,
      userId: user._id
    });
    
    console.log('[Reset Code] Generated for', email, ':', resetCode);
    
    // Try to send email
    if (emailConfigured && transporter) {
      try {
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: email,
          subject: 'Password Reset Code - NIUKEE',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #6D957F;">Password Reset Request</h2>
              <p>Hi ${user.username || 'there'},</p>
              <p>You requested a password reset for your NIUKEE account.</p>
              <p>Your reset code is:</p>
              <div style="background: #f0f0f0; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 3px; margin: 20px 0;">
                ${resetCode}
              </div>
              <p>This code will expire in 5 minutes.</p>
              <p>If you didn't request this reset, please ignore this email.</p>
              <p>Best regards,<br>NIUKEE Team</p>
            </div>
          `
        };
        
        await transporter.sendMail(mailOptions);
        
        return res.render('forgot-password', {
          pageTitle: 'Forgot Password',
          error: null,
          success: 'Reset code sent to your email! Check your inbox.',
          resetCode: null,
          showResetForm: true,
          showLoginLink: false,
          email: email
        });
        
      } catch (emailError) {
        console.error('[Email Error]:', emailError);
        
        // Fallback: show code on screen
        return res.render('forgot-password', {
          pageTitle: 'Forgot Password',
          error: null,
          success: 'Email service temporarily unavailable. Here is your reset code:',
          resetCode: resetCode,
          showResetForm: true,
          showLoginLink: false,
          email: email
        });
      }
    } else {
      // No email configured, show code on screen
      return res.render('forgot-password', {
        pageTitle: 'Forgot Password',
        error: null,
        success: 'Your reset code is displayed below:',
        resetCode: resetCode,
        showResetForm: true,
        showLoginLink: false,
        email: email
      });
    }
    
  } catch (error) {
    console.error('[Forgot Password Error]:', error);
    return res.render('forgot-password', {
      pageTitle: 'Forgot Password',
      error: 'Server error occurred. Please try again.',
      success: null,
      resetCode: null,
      showResetForm: false,
      showLoginLink: false
    });
  }
});

// POST: Reset Password
router.post('/forgot-password/reset', async (req, res) => {
  try {
    const { email, resetCode, newPassword } = req.body;
    
    console.log('[Password Reset] Attempt for:', email);
    
    // Validate inputs
    if (!email || !resetCode || !newPassword) {
      return res.render('forgot-password', {
        pageTitle: 'Forgot Password',
        error: 'All fields are required',
        success: null,
        resetCode: null,
        showResetForm: true,
        showLoginLink: false,
        email: email
      });
    }
    
    // Check if reset code exists and is valid
    const storedData = resetCodes.get(email.toLowerCase());
    
    console.log('[Password Reset] Stored code:', storedData ? storedData.code : 'NONE');
    console.log('[Password Reset] User entered:', resetCode);
    
    if (!storedData) {
      return res.render('forgot-password', {
        pageTitle: 'Forgot Password',
        error: 'Invalid or expired reset code',
        success: null,
        resetCode: null,
        showResetForm: true,
        showLoginLink: false,
        email: email
      });
    }
    
    // Check if code has expired
    if (Date.now() > storedData.expires) {
      resetCodes.delete(email.toLowerCase());
      return res.render('forgot-password', {
        pageTitle: 'Forgot Password',
        error: 'Reset code has expired. Please request a new one.',
        success: null,
        resetCode: null,
        showResetForm: false,
        showLoginLink: false
      });
    }
    
    // Check if code matches
    if (storedData.code !== resetCode.trim()) {
      return res.render('forgot-password', {
        pageTitle: 'Forgot Password',
        error: 'Invalid reset code',
        success: null,
        resetCode: null,
        showResetForm: true,
        showLoginLink: false,
        email: email
      });
    }
    
    // Validate password strength
    if (newPassword.length < 6) {
      return res.render('forgot-password', {
        pageTitle: 'Forgot Password',
        error: 'Password must be at least 6 characters long',
        success: null,
        resetCode: null,
        showResetForm: true,
        showLoginLink: false,
        email: email
      });
    }
    
    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
    
    // Update user password
    await User.findByIdAndUpdate(storedData.userId, {
      password: hashedPassword
    });
    
    // Remove used reset code
    resetCodes.delete(email.toLowerCase());
    
    console.log('[Password Reset] Success for:', email);
    
    return res.render('forgot-password', {
      pageTitle: 'Forgot Password',
      error: null,
      success: 'Password reset successful! You can now login with your new password.',
      resetCode: null,
      showResetForm: false,
      showLoginLink: true
    });
    
  } catch (error) {
    console.error('[Password Reset Error]:', error);
    return res.render('forgot-password', {
      pageTitle: 'Forgot Password',
      error: 'Server error occurred. Please try again.',
      success: null,
      resetCode: null,
      showResetForm: true,
      showLoginLink: false,
      email: req.body.email
    });
  }
});

module.exports = router;
