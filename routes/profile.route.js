const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/user.model');

// Middleware: Require login
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
}

// ============================================
// MULTER CONFIGURATION FOR IMAGE UPLOAD
// ============================================

// Create uploads directory if it doesn't exist
const uploadDir = path.join(__dirname, '../public/uploads/profiles');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'profile-' + req.session.user._id + '-' + uniqueSuffix + ext);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'));
  }
};

// Multer upload instance
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: fileFilter
});

// ============================================
// ROUTES
// ============================================

// POST: Upload Profile Picture
router.post('/profile/upload-picture', requireLogin, upload.single('profilePicture'), async (req, res) => {
  try {
    if (!req.file) {
      return res.json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const user = await User.findById(req.session.user._id);

    if (!user) {
      return res.json({
        success: false,
        message: 'User not found'
      });
    }

    // Delete old profile picture if exists
    if (user.profilePictureUrl && user.profilePictureUrl !== '/images/default-avatar.png') {
      const oldPicturePath = path.join(__dirname, '../public', user.profilePictureUrl);
      if (fs.existsSync(oldPicturePath)) {
        try {
          fs.unlinkSync(oldPicturePath);
        } catch (err) {
          console.log('Could not delete old profile picture:', err.message);
        }
      }
    }

    // Update user with new profile picture path
    const profilePicturePath = '/uploads/profiles/' + req.file.filename;
    user.profilePictureUrl = profilePicturePath;
    await user.save();

    // Update session
    req.session.user.profilePictureUrl = profilePicturePath;

    res.json({
      success: true,
      message: 'Profile picture updated successfully',
      profilePicture: profilePicturePath
    });

  } catch (error) {
    console.error('Profile picture upload error:', error);
    
    // Delete uploaded file if error occurs
    if (req.file) {
      const filePath = path.join(uploadDir, req.file.filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (err) {
          console.log('Could not delete uploaded file:', err.message);
        }
      }
    }

    res.json({
      success: false,
      message: error.message || 'Upload failed'
    });
  }
});

// GET: Edit Profile Page
router.get('/profile/edit', requireLogin, async (req, res) => {
  try {
    const user = await User.findById(req.session.user._id);
    
    res.render('edit-profile', {
      pageTitle: 'Edit Profile',
      user: user,
      activePage: 'edit-profile'
    });
  } catch (error) {
    console.error('Edit profile page error:', error);
    res.status(500).send('Server error');
  }
});

// POST: Update Profile
router.post('/profile/update', requireLogin, async (req, res) => {
  try {
    const { username, phone } = req.body;

    const user = await User.findById(req.session.user._id);

    if (!user) {
      return res.json({
        success: false,
        message: 'User not found'
      });
    }

    // Update fields
    if (username) user.username = username;
    if (phone !== undefined) user.phone = phone;

    await user.save();

    // Update session
    if (username) req.session.user.username = user.username;
    if (phone !== undefined) req.session.user.phone = user.phone;

    res.json({
      success: true,
      message: 'Profile updated successfully'
    });

  } catch (error) {
    console.error('Profile update error:', error);
    res.json({
      success: false,
      message: 'Update failed'
    });
  }
});

module.exports = router;
