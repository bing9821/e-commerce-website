require('dotenv').config();

// 1. SETUP
const connectDB = require('./models/database.js');
const express = require('express');
const path = require('path');
const exphbs = require('express-handlebars');
const Handlebars = require('handlebars');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const User = require('./models/user.model.js');
const Product = require('./models/product.model.js');

const productController = require('./controllers/product.route.js');
const cartApi = require('./controllers/cart.api.js');
const cartController = require('./controllers/cart.route.js');
const app = express();
const PORT = process.env.PORT || 3000;

// 2. MIDDLEWARE - body parsing
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// 3. SESSION
app.use(session({
    secret: process.env.SESSION_SECRET || 'a-very-long-and-random-secret-key-that-you-should-change',
    resave: false,
    saveUninitialized: false, // kept your existing safer default
    cookie: { secure: false } // Use 'true' in production with HTTPS
}));

// 4. STATIC FILES
app.use(express.static(path.join(__dirname, 'public')));

// 5. DEBUG: log each request and current session (added)
app.use((req, res, next) => {
    console.log(`[REQ] ${req.method} ${req.url} body:`, req.body, ' session.user:', req.session && req.session.user);
    next();
});

// 6. NEW: Global Middleware to pass session data to templates (keep existing)
app.use((req, res, next) => {
    // Make the user object from the session available to all templates
    res.locals.user = req.session.user;
    // Also create an isSeller flag for convenience in templates
    res.locals.isSeller = !!(req.session.user && req.session.user.role === 'seller');
    next();
});

// 7. VIEW ENGINE SETUP (HBS) with helpers
const hbs = exphbs.create({
  extname: '.hbs',
  defaultLayout: 'mainLayout',
  layoutsDir: path.join(__dirname, 'views/layouts'),
  partialsDir: path.join(__dirname, 'views/partials'),
  helpers: {
    // allow templates to push named sections into layout
    section: function(name, options) {
      if (!this._sections) this._sections = {};
      this._sections[name] = options.fn(this);
      return null;
    },

    // equality helper used in templates
    ifEquals: function(a, b, options) {
      if (String(a) === String(b)) return options.fn(this);
      return options.inverse(this);
    },

    // simple eq returning boolean (use in inline helpers)
    eq: function(a, b) {
      return a === b;
    },

    // render star icons for rating (returns SafeString)
    ratingStars: function(rating) {
      const r = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
      let out = '';
      for (let i = 0; i < r; i++) out += '<i class="fa-solid fa-star" aria-hidden="true"></i>';
      for (let i = r; i < 5; i++) out += '<i class="fa-regular fa-star" aria-hidden="true"></i>';
      // Return plain string — templates use triple-stash {{{ratingStars}}} so it's safe to return raw HTML.
      return out;
    },

    // Helper to loop N times (useful in templates to render repeated markup)
    times: function(n, block) {
      let accum = '';
      for (let i = 0; i < n; ++i) accum += block.fn(i);
      return accum;
    },

    // Helper to increment a number (for 1-based indexing)
    inc: function(value) {
      return parseInt(value) + 1;
    },

    // Helper to subtract numbers (e.g., 5 - rating => empty stars count)
    subtract: function(a, b) {
      return Number(a) - Number(b);
    },

    // Helper to multiply numbers
    multiply: function(a, b) {
      return Number(a) * Number(b);
    },

    // Helper to check if greater than
    gt: function(a, b) {
      return Number(a) > Number(b);
    },

    // Helper to check if less than
    lt: function(a, b) {
      return Number(a) < Number(b);
    },

    // Helper to check if variants array has a specific type
    hasVariantType: function(variants, type) {
      if (!variants || !Array.isArray(variants)) return false;
      return variants.some(v => v.type === type);
    },

    // Return a thumbnail variant for a given image URL.
    // If image is '/uploads/name-hero.jpg' -> '/uploads/name-thumb.jpg'
    // If no '-hero' present, insert '-thumb' before extension.
    thumbUrl: function(url) {
      if (!url) return '/images/placeholder-300x300.png';
      try {
        const parts = url.split('/');
        const filename = parts.pop();
        const dot = filename.lastIndexOf('.');
        if (dot === -1) return url;
        const name = filename.slice(0, dot);
        const ext = filename.slice(dot);
        let thumbName;
        if (name.endsWith('-hero')) thumbName = name.replace(/-hero$/, '-thumb') + ext;
        else if (name.endsWith('-opt')) thumbName = name.replace(/-opt$/, '-thumb') + ext;
        else thumbName = name + '-thumb' + ext;
        return parts.concat([thumbName]).join('/');
      } catch (e) {
        return url;
      }
    },

    // display-only helper: calculate discounted price formatted to 2 decimals
    calculateDiscountedPrice: function(price, discount) {
      const p = Number(price) || 0;
      const d = Number(discount) || 0;
      const discounted = Math.max(0, p * (1 - d / 100));
      return discounted.toFixed(2);
    },

    // ⭐ NEW: Times helper (for star ratings)
    times: function(n, block) {
      let result = '';
      for (let i = 0; i < Math.floor(n); i++) {
        result += block.fn(i);
      }
      return result;
    },

    // ⭐ NEW: Subtract helper
    subtract: function(a, b) {
      return a - b;
    },

    // ⭐ NEW: Limit array helper
    limit: function(arr, limit) {
      if (!Array.isArray(arr)) return [];
      return arr.slice(0, limit);
    },

    // ⭐ NEW: Check if array has items
    hasItems: function(arr) {
      return Array.isArray(arr) && arr.length > 0;    },

    // ⭐ FORMAT DATE HELPER
    formatDate: function(date) {
      if (!date) return '';
      const d = new Date(date);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });    }
  }
});
app.engine('hbs', hbs.engine);
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// DEBUG: List all registered HBS helpers
console.log('📋 Built-in Handlebars helpers:', Object.keys(hbs.handlebars.helpers));

// Register custom helpers explicitly on the handlebars instance
const customHelpers = {
  section: function(name, options) {
    if (!this._sections) this._sections = {};
    this._sections[name] = options.fn(this);
    return null;
  },
  ifEquals: function(a, b, options) {
    if (String(a) === String(b)) return options.fn(this);
    return options.inverse(this);
  },
  eq: function(a, b) {
    return a === b;
  },
  ratingStars: function(rating) {
    const r = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    let out = '';
    for (let i = 0; i < r; i++) out += '<i class="fa-solid fa-star" aria-hidden="true"></i>';
    for (let i = r; i < 5; i++) out += '<i class="fa-regular fa-star" aria-hidden="true"></i>';
    return out;
  },
  times: function(n, block) {
    let accum = '';
    for (let i = 0; i < n; ++i) accum += block.fn(i);
    return accum;
  },
  inc: function(value) {
    return parseInt(value) + 1;
  },
  subtract: function(a, b) {
    return Number(a) - Number(b);
  },
  multiply: function(a, b) {
    return Number(a) * Number(b);
  },
  gt: function(a, b) {
    return Number(a) > Number(b);
  },
  lt: function(a, b) {
    return Number(a) < Number(b);
  },
  hasVariantType: function(variants, type) {
    if (!variants || !Array.isArray(variants)) return false;
    return variants.some(v => v.type === type);
  },
  thumbUrl: function(url) {
    if (!url) return '/images/placeholder-300x300.png';
    try {
      const parts = url.split('/');
      const filename = parts.pop();
      const dot = filename.lastIndexOf('.');
      if (dot === -1) return url;
      const name = filename.slice(0, dot);
      const ext = filename.slice(dot);
      let thumbName;
      if (name.endsWith('-hero')) thumbName = name.replace(/-hero$/, '-thumb') + ext;
      else if (name.endsWith('-opt')) thumbName = name.replace(/-opt$/, '-thumb') + ext;
      else thumbName = name + '-thumb' + ext;
      return parts.concat([thumbName]).join('/');
    } catch (e) {
      return url;
    }
  },
  calculateDiscountedPrice: function(price, discount) {
    const p = Number(price) || 0;
    const d = Number(discount) || 0;
    const discounted = Math.max(0, p * (1 - d / 100));
    return discounted.toFixed(2);
  },
  limit: function(arr, limit) {
    if (!Array.isArray(arr)) return [];
    return arr.slice(0, limit);
  },
  hasItems: function(arr) {
    return Array.isArray(arr) && arr.length > 0;
  },
  formatPrice: function(price) {
    const num = parseFloat(price);
    if (isNaN(num)) return '0.00';
    return num.toFixed(2);
  },
  or: function(...args) {
    // Remove the last argument which is Handlebars options object
    const values = args.slice(0, -1);
    // Return the first truthy value or the last value
    return values.find(v => v != null && v !== false && v !== '') || values[values.length - 1];
  },
  
  // ⭐ NEW HELPERS FOR POINTS & ORDER TRACKING
  
  // Format date with time
  formatDate: function(date) {
    if (!date) return 'N/A';
    const d = new Date(date);
    const options = { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    };
    return d.toLocaleDateString('en-US', options);
  },
  
  // Check if value is in comma-separated list
  ifIn: function(value, list, options) {
    if (!list) return options.inverse(this);
    const items = list.split(',');
    return items.includes(value) ? options.fn(this) : options.inverse(this);
  },
  
  // Not equal
  ne: function(a, b) {
    return a !== b;
  },
  
  // Format currency
  currency: function(amount) {
    return 'RM' + parseFloat(amount || 0).toFixed(2);
  },
  
  // Truncate text
  truncate: function(str, len) {
    if (str && str.length > len) {
      return str.substring(0, len) + '...';
    }
    return str;
  },
  
  // Capitalize first letter
  capitalize: function(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
};

// Register each helper on the Handlebars instance
Object.entries(customHelpers).forEach(([name, fn]) => {
  hbs.handlebars.registerHelper(name, fn);
});

console.log('✅ Custom helpers registered:', Object.keys(customHelpers));

// Ensure helpers are also registered on the Handlebars runtime in case
// some templates are evaluated with the Handlebars instance directly.
try {
  const runtimeHelpers = hbs.handlebars && hbs.handlebars.helpers ? hbs.handlebars.helpers : {};
  Object.entries(runtimeHelpers).forEach(([name, fn]) => {
    if (!Handlebars.helpers[name]) Handlebars.registerHelper(name, fn);
  });
  console.log('Registered helpers on Handlebars runtime:', Object.keys(runtimeHelpers));
} catch (e) {
  console.error('Error registering helpers on Handlebars runtime:', e);
}

// 8. ROUTES
const checkoutRoute = require('./routes/checkout.route');
const forgotPasswordRoute = require('./routes/forgotPassword.route');
const redeemPointsRoute = require('./routes/redeemPoints.route');
const orderTrackingRoute = require('./routes/orderTracking.route');
const profileRoute = require('./routes/profile.route');

app.use('/products', productController);
app.use('/api/cart', cartApi);
app.use('/cart', cartController);
app.use('/', checkoutRoute);
app.use('/', forgotPasswordRoute);
app.use('/', redeemPointsRoute);
app.use('/', orderTrackingRoute);
app.use('/', profileRoute);

app.get('/', (req, res) => {
    const loginSuccess = req.session.loginSuccess;
    delete req.session.loginSuccess; // Clear it after reading
    res.render('home', { pageTitle: 'Welcome', loginSuccess });
});

// --- AUTHENTICATION ROUTES ---
app.get('/login', (req, res) => {
    res.render('login', { pageTitle: 'Login' });
});

app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email: String(email).toLowerCase() }).lean();
        if (!user) {
            return res.redirect('/login?error=No account found with that email.');
        }
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.redirect('/login?error=Invalid credentials');
        }

        // Store essential user info in the session
        req.session.user = {
            _id: user._id,
            username: user.username,
            email: user.email,
            role: user.role
        };

        // Set success message in session
        req.session.loginSuccess = true;
        res.redirect('/');
    } catch (error) {
        console.error(error);
        res.redirect('/login?error=Server error');
    }
});

// SIGNUP
app.post('/signup', async (req, res) => {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password) {
        return res.redirect('/login?error=All fields are required.');
    }

    try {
        const normalizedEmail = String(email).trim().toLowerCase();
        const normalizedUsername = String(username).trim();

        // Check if email already exists
        const existingEmail = await User.findOne({ email: normalizedEmail }).lean();
        if (existingEmail) {
            return res.redirect('/login?error=This email is already registered. Please login or use a different email.');
        }

        // Check if username already exists
        const existingUsername = await User.findOne({ username: normalizedUsername }).lean();
        if (existingUsername) {
            return res.redirect('/login?error=This username is already taken. Please choose a different username.');
        }

        const user = new User({
            username: normalizedUsername,
            email: normalizedEmail,
            password: String(password),
            role: role || 'customer'
        });

        await user.save();
        console.log('[signup] created user id=', user._id);

        // Send success message and redirect to login
        return res.redirect('/login?success=You have successfully registered! Welcome to NIUKEE.');
    } catch (err) {
        console.error('[signup] error:', err);
        return res.redirect('/login?error=A server error occurred during signup.');
    }
});

// LOGOUT
app.get('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            console.error('Logout error:', err);
            return res.redirect('/');
        }
        res.clearCookie('connect.sid');
        res.redirect('/login');
    });
});

// 9. SERVER START - Connect to database first, then start server
connectDB().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`Network access: http://<your-ip>:${PORT}`);
  });
});