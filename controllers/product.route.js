const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const fsp = require('fs').promises;
const multer = require('multer');
const sharp = require('sharp');

const Product = require('../models/product.model.js');
const User = require('../models/user.model.js');

// Helper: Round to two decimals
function round2(v) {
  const n = Number(v) || 0;
  return Math.round(n * 100) / 100;
}

// Multer setup: Use memory storage so Sharp can process the buffer
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB per file limit
});

// Helper: Ensure user is logged in
async function ensureAuthenticated(req, res, next) {
  try {
    if (req.session && req.session.user) return next();

    if (req.session && req.session.userId) {
      const u = await User.findById(req.session.userId).lean();
      if (u) {
        req.session.user = {
          _id: u._id,
          username: u.username || u.email,
          email: u.email,
          role: u.role
        };
        res.locals.user = req.session.user;
        return next();
      }
    }
    return res.redirect('/login?error=You must be logged in.');
  } catch (err) {
    console.error('ensureAuthenticated error:', err);
    return res.redirect('/login?error=Server');
  }
}

// Helper: Ensure user is a seller
function isSeller(req, res, next) {
  const user = req.session && req.session.user;
  if (user && user.role === 'seller') return next();
  return res.status(403).send('403 Forbidden\nYou do not have permission.');
}

// Categories list
const CATEGORIES = [
  { value: 'new', label: 'New Arrivals' },
  { value: 'bundle', label: 'Bundle' },
  { value: 'fruits', label: 'Fruits' },
  { value: 'snacks', label: 'Snacks' },
  { value: 'drinks', label: 'Drinks' }
];

// Helper: Remove duplicate images
function uniqImages(arr) {
  if (!Array.isArray(arr)) return [];
  return Array.from(new Set(arr.filter(Boolean)));
}

// Helper to derive thumbnail filename from a given image path.
function deriveThumbUrl(url) {
  if (!url || typeof url !== 'string') return url;
  // if remote URL, try to return same URL (can't generate thumb)
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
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
    parts.push(thumbName);
    return parts.join('/');
  } catch (e) {
    return url;
  }
}

// Helper: Delete old images when updating/deleting product
async function deleteProductImages(images) {
  if (!Array.isArray(images)) return;

  const uploadDir = path.join(__dirname, '..', 'public', 'uploads');

  for (const imgPath of images) {
    if (!imgPath || imgPath.startsWith('http')) continue; // Skip external URLs

    try {
      const filename = path.basename(imgPath);
      const variants = [
        filename,
        filename.replace('.jpg', '-thumb.jpg'),
        filename.replace(/\.jpg$/i, '.webp'),
        filename.replace('.jpg', '-thumb.webp')
      ];

      for (const variant of variants) {
        const fullPath = path.join(uploadDir, variant);
        if (fs.existsSync(fullPath)) {
          await fsp.unlink(fullPath);
          console.log('Deleted:', variant);
        }
      }
    } catch (e) {
      console.warn('Failed to delete image:', e && e.message);
    }
  }
}

// ============================================================
// ROUTES
// ============================================================

// PUBLIC: Product Catalog
router.get('/', async (req, res) => {
  try {
    const products = await Product.find({ isActive: true }).lean();
    // Clean up duplicate images for display and compute thumbnail variants
    const clean = products.map(p => {
      const images = uniqImages(p.images);
      // also prepare WebP variants (same base name, .webp) for browsers that support it
      const imagesWebp = images.map(img => {
        if (!img) return img;
        return img.replace(/\.jpg$/i, '.webp');
      });
      const thumbImages = images.map(img => deriveThumbUrl(img));
      const thumbImagesWebp = thumbImages.map(t => (t ? t.replace(/\.jpg$/i, '.webp') : t));
      
      // ⭐ Calculate finalPrice manually (since .lean() bypasses virtuals)
      let finalPrice = p.price;
      if (p.discount && p.discount > 0) {
        const discountAmount = p.price * (p.discount / 100);
        finalPrice = Math.round((p.price - discountAmount) * 100) / 100;
      }
      
      return {
        ...p,
        images,
        imagesWebp,
        thumbImages,
        thumbImagesWebp,
        firstThumb: images.length ? deriveThumbUrl(images[0]) : '/images/placeholder-300x300.png',
        firstThumbWebp: images.length ? deriveThumbUrl(images[0]).replace(/\.jpg$/i, '.webp') : '/images/placeholder-300x300.webp',
        finalPrice // ⭐ Add finalPrice to the product object
      };
    });

    res.render('product_catalog', { pageTitle: 'Products', products: clean, categories: CATEGORIES });
  } catch (err) {
    console.error('Product list error:', err);
    res.render('product_catalog', { pageTitle: 'Products', products: [], categories: CATEGORIES });
  }
});

// SELLER: Manage Products (shows ALL products including inactive ones)
router.get('/list', ensureAuthenticated, isSeller, async (req, res) => {
  try {
    // Get ALL products for seller (both active and inactive)
    const products = await Product.find({}).lean();
    
    // Clean up duplicate images for display and compute thumbnail variants
    const clean = products.map(p => {
      const images = uniqImages(p.images);
      const imagesWebp = images.map(img => {
        if (!img) return img;
        return img.replace(/\.jpg$/i, '.webp');
      });
      const thumbImages = images.map(img => deriveThumbUrl(img));
      const thumbImagesWebp = thumbImages.map(t => (t ? t.replace(/\.jpg$/i, '.webp') : t));
      
      // ⭐ Calculate finalPrice manually (since .lean() bypasses virtuals)
      let finalPrice = p.price;
      if (p.discount && p.discount > 0) {
        const discountAmount = p.price * (p.discount / 100);
        finalPrice = Math.round((p.price - discountAmount) * 100) / 100;
      }
      
      return {
        ...p,
        images,
        imagesWebp,
        thumbImages,
        thumbImagesWebp,
        firstThumb: images.length ? deriveThumbUrl(images[0]) : '/images/placeholder-300x300.png',
        firstThumbWebp: images.length ? deriveThumbUrl(images[0]).replace(/\.jpg$/i, '.webp') : '/images/placeholder-300x300.webp',
        finalPrice // ⭐ Add finalPrice to the product object
      };
    });

    res.render('product_catalog', { 
      pageTitle: 'Manage Products', 
      products: clean, 
      categories: CATEGORIES,
      isSellerView: true // Flag to show inactive products differently
    });
  } catch (err) {
    console.error('Seller product list error:', err);
    res.render('product_catalog', { 
      pageTitle: 'Manage Products', 
      products: [], 
      categories: CATEGORIES,
      isSellerView: true
    });
  }
});

// SELLER: Form to Add Product
router.get('/add', ensureAuthenticated, isSeller, (req, res) => {
  res.render('product/addOrEdit', {
    pageTitle: 'Add Product',
    viewTitle: 'Add Product',
    product: {},
    categories: CATEGORIES,
    pageJS: '/js/price_calculator.js',
    pageJS2: '/js/addOrEdit.js'
  });
});

// CREATE Product (with Image Compression)
router.post('/', ensureAuthenticated, isSeller, upload.array('images', 8), async (req, res) => {
  try {
    console.log('[POST /products] form rating:', req.body && req.body.rating);
    console.log('📸 Number of files uploaded:', req.files ? req.files.length : 0);
    
    // ⭐ price = original price, discount = percentage
    const price = round2(parseFloat(req.body.price) || 0);
    const discount = round2(parseFloat(req.body.discount) || 0);
    const rating = Math.max(0, Math.min(5, parseInt(req.body.rating) || 0));
    const isBundle = req.body.isBundle === 'true' || req.body.isBundle === true;

    const uploadedImages = [];
    const uploadDir = path.join(__dirname, '..', 'public', 'uploads');
    
    // Ensure uploads directory exists
    await fsp.mkdir(uploadDir, { recursive: true });

    // --- IMAGE PROCESSING START ---
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        // 1. Create a unique filename
        const filename = `prod-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
        const filepath = path.join(uploadDir, filename);

        // 1. HERO IMAGE (1000px - for detail page)
        await sharp(file.buffer)
          .resize({ width: 1000, height: 1000, fit: 'inside' })
          .jpeg({ quality: 85, progressive: true })
          .toFile(filepath);

        // 2. THUMBNAIL (300px - for catalog/listing)
        const thumbFilename = filename.replace('.jpg', '-thumb.jpg');
        const thumbPath = path.join(uploadDir, thumbFilename);
        await sharp(file.buffer)
          .resize({ width: 300, height: 300, fit: 'cover' }) // 'cover' crops to exact square
          .jpeg({ quality: 80, progressive: true })
          .toFile(thumbPath);

        // 3. WebP versions (better compression)
        try {
          // Hero WebP
          const webpName = filename.replace(/\.jpg$/i, '.webp');
          await sharp(file.buffer)
            .resize({ width: 1000, height: 1000, fit: 'inside' })
            .webp({ quality: 85 })
            .toFile(path.join(uploadDir, webpName));

          // Thumbnail WebP
          const thumbWebpName = thumbFilename.replace('.jpg', '.webp');
          await sharp(file.buffer)
            .resize({ width: 300, height: 300, fit: 'cover' })
            .webp({ quality: 80 })
            .toFile(path.join(uploadDir, thumbWebpName));
        } catch (e) {
          console.warn('WebP generation failed:', e && e.message);
        }

        uploadedImages.push(`/uploads/${filename}`);
      }
    }
    // --- IMAGE PROCESSING END ---

    // ⭐ NEW: Separate bundle images (first 2) from regular images
    const bundleImages = isBundle ? uploadedImages.slice(0, 2) : [];

    // ⭐ Build variants array
    const variants = [];
    const hasVariants = req.body.hasVariants === 'true';
    
    if (hasVariants) {
      // Add color variants
      if (req.body.colorVariantName) {
        const colorNames = Array.isArray(req.body.colorVariantName) ? req.body.colorVariantName : [req.body.colorVariantName];
        const colorPrices = Array.isArray(req.body.colorVariantPrice) ? req.body.colorVariantPrice : [req.body.colorVariantPrice];
        
        colorNames.forEach((name, index) => {
          if (name && name.trim()) {
            variants.push({
              type: 'color',
              name: name.trim(),
              priceModifier: parseFloat(colorPrices[index]) || 0
            });
          }
        });
      }

      // Add size variants
      if (req.body.sizeVariantName) {
        const sizeNames = Array.isArray(req.body.sizeVariantName) ? req.body.sizeVariantName : [req.body.sizeVariantName];
        const sizePrices = Array.isArray(req.body.sizeVariantPrice) ? req.body.sizeVariantPrice : [req.body.sizeVariantPrice];
        
        sizeNames.forEach((name, index) => {
          if (name && name.trim()) {
            variants.push({
              type: 'size',
              name: name.trim(),
              priceModifier: parseFloat(sizePrices[index]) || 0
            });
          }
        });
      }
    }

    const newProduct = new Product({
      productName: req.body.productName,
      price,          // ⭐ Original price
      discount,       // ⭐ Discount %
      rating,
      description: req.body.description,
      category: req.body.category,
      isBundle,
      bundleImages,
      images: uploadedImages,
      isActive: req.body.isActive ? true : false,
      hasVariants,
      variants
    });

    await newProduct.save();
    return res.redirect('/products');

  } catch (err) {
    console.error('Error creating product:', err);
    return res.status(500).send('Error saving product.');
  }
});

// SELLER: Form to Edit Product
router.get('/edit/:id', ensureAuthenticated, isSeller, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) return res.redirect('/products');
    res.render('product/addOrEdit', {
      viewTitle: 'Edit Product',
      product,
      categories: CATEGORIES,
      pageJS: '/js/price_calculator.js',
      pageJS2: '/js/addOrEdit.js'
    });
  } catch (err) {
    console.error('Error loading edit form:', err);
    res.redirect('/products');
  }
});

// EDIT Product (with Image Compression)
router.post('/edit/:id', ensureAuthenticated, isSeller, upload.array('images', 8), async (req, res) => {
  try {
    console.log('[POST /products/edit] form rating:', req.body && req.body.rating);
    
    // ⭐ price = original price, discount = percentage
    const price = round2(parseFloat(req.body.price) || 0);
    const discount = round2(parseFloat(req.body.discount) || 0);
    const isBundle = req.body.isBundle === 'true' || req.body.isBundle === true;

    // load existing product so we can delete its images if new ones are uploaded
    const existingProduct = await Product.findById(req.params.id);
    if (!existingProduct) return res.redirect('/products');

    // ⭐ Build variants array
    const variants = [];
    const hasVariants = req.body.hasVariants === 'true';
    
    if (hasVariants) {
      // Add color variants
      if (req.body.colorVariantName) {
        const colorNames = Array.isArray(req.body.colorVariantName) ? req.body.colorVariantName : [req.body.colorVariantName];
        const colorPrices = Array.isArray(req.body.colorVariantPrice) ? req.body.colorVariantPrice : [req.body.colorVariantPrice];
        
        colorNames.forEach((name, index) => {
          if (name && name.trim()) {
            variants.push({
              type: 'color',
              name: name.trim(),
              priceModifier: parseFloat(colorPrices[index]) || 0
            });
          }
        });
      }

      // Add size variants
      if (req.body.sizeVariantName) {
        const sizeNames = Array.isArray(req.body.sizeVariantName) ? req.body.sizeVariantName : [req.body.sizeVariantName];
        const sizePrices = Array.isArray(req.body.sizeVariantPrice) ? req.body.sizeVariantPrice : [req.body.sizeVariantPrice];
        
        sizeNames.forEach((name, index) => {
          if (name && name.trim()) {
            variants.push({
              type: 'size',
              name: name.trim(),
              priceModifier: parseFloat(sizePrices[index]) || 0
            });
          }
        });
      }
    }

    const updateData = {
      productName: req.body.productName,
      price,          // ⭐ Original price
      discount,       // ⭐ Discount %
      rating: Math.max(0, Math.min(5, parseInt(req.body.rating) || 0)),
      description: req.body.description,
      category: req.body.category,
      isBundle,
      isActive: req.body.isActive ? true : false,
      hasVariants,
      variants
    };

    // --- IMAGE PROCESSING START ---
    // ⭐ Handle existing images (in user's custom order)
    let keptImages = [];
    if (req.body.existingImages) {
      // existingImages can be string or array (if multiple kept)
      keptImages = Array.isArray(req.body.existingImages) 
        ? req.body.existingImages 
        : [req.body.existingImages];
      
      // Delete images that were removed by user
      const removedImages = existingProduct.images.filter(img => !keptImages.includes(img));
      if (removedImages.length > 0) {
        try {
          await deleteProductImages(removedImages);
        } catch (e) {
          console.warn('Failed to delete removed images:', e && e.message);
        }
      }
    } else {
      // No existing images kept - delete all old images
      try {
        await deleteProductImages(existingProduct.images);
      } catch (e) {
        console.warn('Failed to delete old product images:', e && e.message);
      }
    }

    // Process new uploaded images
    const newUploadedImages = [];
    if (req.files && req.files.length > 0) {
      const uploadDir = path.join(__dirname, '..', 'public', 'uploads');
      await fsp.mkdir(uploadDir, { recursive: true });

      for (const file of req.files) {
        const filename = `prod-edit-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
        const filepath = path.join(uploadDir, filename);

        // HERO IMAGE (1000px)
        await sharp(file.buffer)
          .resize({ width: 1000, height: 1000, fit: 'inside' })
          .jpeg({ quality: 85, progressive: true })
          .toFile(filepath);

        // THUMBNAIL (300px square)
        const thumbFilename = filename.replace('.jpg', '-thumb.jpg');
        const thumbPath = path.join(uploadDir, thumbFilename);
        await sharp(file.buffer)
          .resize({ width: 300, height: 300, fit: 'cover' })
          .jpeg({ quality: 80, progressive: true })
          .toFile(thumbPath);

        // WebP versions
        try {
          const webpName = filename.replace(/\.jpg$/i, '.webp');
          await sharp(file.buffer)
            .resize({ width: 1000, height: 1000, fit: 'inside' })
            .webp({ quality: 85 })
            .toFile(path.join(uploadDir, webpName));

          const thumbWebpName = thumbFilename.replace('.jpg', '.webp');
          await sharp(file.buffer)
            .resize({ width: 300, height: 300, fit: 'cover' })
            .webp({ quality: 80 })
            .toFile(path.join(uploadDir, thumbWebpName));
        } catch (e) {
          console.warn('WebP generation failed:', e && e.message);
        }

        newUploadedImages.push(`/uploads/${filename}`);
      }
    }

    // ⭐ Combine kept images (in user's order) with new images
    const allImages = [...keptImages, ...newUploadedImages];
    updateData.images = allImages;
    // ⭐ Update bundle images (first 2 from all images)
    updateData.bundleImages = isBundle ? allImages.slice(0, 2) : [];
    // --- IMAGE PROCESSING END ---

    await Product.findByIdAndUpdate(req.params.id, updateData, { new: true });
    res.redirect('/products');
  } catch (err) {
    console.error('Error updating product:', err);
    res.redirect('/products');
  }
});

// DELETE Product
router.delete('/delete/:id', ensureAuthenticated, isSeller, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (product) {
      try {
        await deleteProductImages(product.images);
      } catch (e) {
        console.warn('Failed to delete images for product:', e && e.message);
      }
      await Product.findByIdAndDelete(req.params.id);
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error deleting product:', err);
    return res.status(500).json({ ok: false, message: 'Error deleting product.' });
  }
});

// DELETE Product (Fallback for GET links)
router.get('/delete/:id', ensureAuthenticated, isSeller, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (product) {
      try {
        await deleteProductImages(product.images);
      } catch (e) {
        console.warn('Failed to delete images for product (GET):', e && e.message);
      }
      await Product.findByIdAndDelete(req.params.id);
    }
    return res.redirect('/products');
  } catch (err) {
    console.error('Error deleting product (GET):', err);
    return res.redirect('/products?error=delete_failed');
  }
});

// DEBUG ROUTE - Temporary testing route
router.get('/debug/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    
    res.send(`
      <html>
      <head><title>Debug Product</title></head>
      <body style="font-family: monospace; padding: 2rem;">
        <h1>🔍 Product Debug Info</h1>
        <hr>
        
        <h2>Product Name:</h2>
        <p>${product.productName}</p>
        
        <h2>Images Array:</h2>
        <pre>${JSON.stringify(product.images, null, 2)}</pre>
        
        <h2>Images Count:</h2>
        <p>${product.images?.length || 0}</p>
        
        <h2>Raw Product Data:</h2>
        <pre>${JSON.stringify(product, null, 2)}</pre>
        
        <hr>
        <h2>Image Tests:</h2>
        ${product.images?.map((img, i) => `
          <div style="margin: 2rem 0; padding: 1rem; border: 2px solid #ddd;">
            <h3>Image ${i + 1}: ${img}</h3>
            <img src="${img}" 
                 style="max-width: 300px; border: 3px solid red;" 
                 onerror="this.style.border='3px solid red'; this.alt='❌ FAILED TO LOAD'">
            <p>Path: <code>${img}</code></p>
          </div>
        `).join('') || '<p>❌ No images found!</p>'}
        
      </body>
      </html>
    `);
  } catch (err) {
    res.send(`<h1>Error: ${err.message}</h1>`);
  }
});

// ⭐ Get recommendations for a product (API endpoint)
router.get('/api/:id/recommendations', async (req, res) => {
  try {
    const recommendationService = require('../services/recommendation.service');
    const recommendations = await recommendationService.getRecommendations(
      req.params.id,
      parseInt(req.query.limit) || 4
    );

    res.json({
      success: true,
      count: recommendations.length,
      data: recommendations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// PUBLIC: Product Detail
router.get('/:id', async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) return res.status(404).render('404', { message: 'Product not found' });
    
    // Normalize field names
    product.name = product.productName || product.name;
    
    // Calculate finalPrice manually since .lean() doesn't include virtuals
    if (product.discount > 0) {
      const discountAmount = product.price * (product.discount / 100);
      product.finalPrice = Math.round((product.price - discountAmount) * 100) / 100;
    } else {
      product.finalPrice = product.price;
    }
    
    console.log('\n📦 Product:', product.name);
    console.log('💲 Price:', product.price);
    console.log('💵 Final Price:', product.finalPrice);
    console.log('🎯 Discount:', product.discount);
    console.log('✨ Has Variants:', product.hasVariants);
    console.log('🔧 Variants:', JSON.stringify(product.variants, null, 2));
    console.log('�📷 Images:', product.images);
    console.log('📊 Image count:', product.images?.length || 0);
    
    // Ensure images array exists
    if (!product.images || !Array.isArray(product.images) || product.images.length === 0) {
      console.log('⚠️  No images found, using placeholder');
      product.images = ['/uploads/placeholder.jpg'];
    }
    
    product.images = uniqImages(product.images);
    
    // Generate thumbnail URLs
    product.thumbs = product.images.map(img => {
      if (!img) return '/uploads/placeholder.jpg';
      
      // Replace -hero with -thumb
      if (img.includes('-hero.jpg')) {
        return img.replace('-hero.jpg', '-thumb.jpg');
      }
      
      return deriveThumbUrl(img);
    });
    
    console.log('🔳 Thumbnails:', product.thumbs);
    
    // Check if files exist
    product.images.forEach((img, i) => {
      const imgPath = path.join(__dirname, '../public', img.replace(/^\//, ''));
      const thumbPath = path.join(__dirname, '../public', product.thumbs[i].replace(/^\//, ''));
      
      console.log(fs.existsSync(imgPath) ? '✅' : '❌', 'Hero:', img);
      console.log(fs.existsSync(thumbPath) ? '✅' : '❌', 'Thumb:', product.thumbs[i]);
    });
    
    // prepare WebP and thumb variants for the detail page
    product.imagesWebp = product.images.map(img => (img ? img.replace(/\.jpg$/i, '.webp') : img));
    product.thumbImages = product.thumbs;
    product.thumbImagesWebp = product.thumbs.map(t => (t ? t.replace(/\.jpg$/i, '.webp') : t));

    // ⭐ GET RECOMMENDATIONS
    const recommendationService = require('../services/recommendation.service');
    const recommendations = await recommendationService.getRecommendations(
      product._id,
      4
    );

    res.render('product_detail', {
      pageTitle: product.name,
      product,
      recommendations: recommendations // ⭐ Pass to template
    });
  } catch (err) {
    console.error('❌ Product detail error:', err);
    next(err);
  }
});

module.exports = router;
