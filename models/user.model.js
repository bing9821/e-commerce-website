// File: models/user.model.js

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: 'Username is required.',
        trim: true // Removes whitespace from both ends
    },
    email: {
        type: String,
        required: 'Email is required.',
        unique: true, // No two users can have the same email
        lowercase: true, // Store emails in lowercase to prevent duplicates
        trim: true
    },
    password: {
        type: String,
        required: 'Password is required.'
    },
    // You can add more fields here later
    profilePictureUrl: {
        type: String,
        default: '/images/default-avatar.png' // A default placeholder image
    },
    addresses: [
        {
            addressLine1: String,
            city: String,
            state: String,
            zipCode: String,
            country: String,
            isDefault: { type: Boolean, default: false }
        }
    ],

     // NEW: Add the role field
    role: {
        type: String,
        enum: ['customer', 'seller', 'admin'], // allow seller role used elsewhere
        default: 'customer'
    },
    
    // ⭐ POINTS SYSTEM
    points: {
        type: Number,
        default: 0
    },
    
    pointsHistory: [{
        type: {
            type: String,
            enum: ['earned', 'redeemed', 'expired']
        },
        amount: Number,
        orderId: String,
        voucherId: String,
        description: String,
        date: {
            type: Date,
            default: Date.now
        }
    }],
    
    // ⭐ PASSWORD RESET
    resetPasswordToken: String,
    resetPasswordExpires: Date,
    
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// This is a special function that runs BEFORE a user is saved to the database.
// Its job is to "hash" the password so you never store plain-text passwords.
userSchema.pre('save', async function(next) {
    // Only hash the password if it has been modified (or is new)
    if (!this.isModified('password')) {
        return next();
    }

    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

// Generate reset token
userSchema.methods.generateResetToken = function() {
    const token = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit code
    this.resetPasswordToken = token;
    this.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    return token;
};

// This line creates the 'User' model and exports it so other files (like server.js) can use it.
module.exports = mongoose.model('User', userSchema);
