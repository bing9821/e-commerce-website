/*
One-off script to reprocess existing product images into hero and thumb versions.
Usage:
  NODE_ENV=development node scripts/process-existing-images.js

Notes:
- This script expects product image URLs to reference local files under /public/uploads (e.g. /uploads/xyz.jpg)
- It will skip remote URLs (http/https) and already-processed filenames containing "-hero" or "-thumb".
- Adjust paths and model import as needed for your project structure.
*/

require('dotenv').config();
const path = require('path');
const fs = require('fs').promises;
const sharp = require('sharp');
const mongoose = require('mongoose');

const dbURI = process.env.MONGODB_URI;
if (!dbURI) {
  console.error('MONGODB_URI not found in .env');
  process.exit(1);
}

const Product = require(path.join(__dirname, '..', 'models', 'product.model'));

async function ensureDir(dir) {
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch (err) {
    // ignore
  }
}

async function processFile(buffer, outPath, width) {
  await sharp(buffer)
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toFile(outPath);
}

async function run() {
  try {
    await mongoose.connect(dbURI);
    console.log('Connected to DB');

    const products = await Product.find({});
    console.log(`Found ${products.length} products`);

    const uploadDir = path.join(__dirname, '..', 'public', 'uploads');
    await ensureDir(uploadDir);

    for (const p of products) {
      if (!p.images || !Array.isArray(p.images) || p.images.length === 0) continue;

      let changed = false;

      for (let i = 0; i < p.images.length; i++) {
        const imgUrl = p.images[i];
        if (!imgUrl) continue;
        // Skip remote images
        if (imgUrl.startsWith('http://') || imgUrl.startsWith('https://')) continue;

        // Expect format like /uploads/filename.jpg or uploads/filename.jpg
        const clean = imgUrl.replace(/^\//, '');
        const absPath = path.join(__dirname, '..', 'public', clean);

        // If file doesn't exist, skip
        try {
          await fs.access(absPath);
        } catch (err) {
          console.warn('File not found, skipping:', absPath);
          continue;
        }

        // If filename already contains -hero or -thumb, skip (already processed)
        const base = path.basename(absPath);
        if (base.includes('-hero') || base.includes('-thumb')) continue;

        const name = base.replace(/\.[^.]+$/, '');
        const heroName = `${name}-hero.jpg`;
        const thumbName = `${name}-thumb.jpg`;
        const heroPath = path.join(uploadDir, heroName);
        const thumbPath = path.join(uploadDir, thumbName);

        try {
          const fileBuffer = await fs.readFile(absPath);
          await processFile(fileBuffer, heroPath, 1200);
          await processFile(fileBuffer, thumbPath, 300);

          // Update DB reference to hero path (use /uploads/... path for serving)
          p.images[i] = `/uploads/${heroName}`;
          changed = true;
          console.log(`Processed ${base} -> ${heroName}, ${thumbName}`);
        } catch (err) {
          console.error('Error processing', absPath, err.message);
        }
      }

      if (changed) {
        await p.save();
        console.log('Updated product', p._id.toString());
      }
    }

    console.log('Done');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Script error', err);
    process.exit(1);
  }
}

run();
