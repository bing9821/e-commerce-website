const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const uploadsDir = path.join(__dirname, 'public/uploads');

// Ensure directory exists
if (!fs.existsSync(uploadsDir)) {
  console.log('❌ Uploads directory not found:', uploadsDir);
  process.exit(1);
}

// Find all image files (not thumbs, not webp)
const imageFiles = fs.readdirSync(uploadsDir)
  .filter(f => f.match(/\.(jpg|jpeg|png)$/i) && !f.includes('-thumb'));

console.log(`Found ${imageFiles.length} images\n`);

async function createThumbnail(imageFile) {
  const ext = path.extname(imageFile);
  const baseName = path.basename(imageFile, ext);
  const thumbFile = `${baseName}-thumb${ext}`;
  
  const imagePath = path.join(uploadsDir, imageFile);
  const thumbPath = path.join(uploadsDir, thumbFile);
  
  if (fs.existsSync(thumbPath)) {
    console.log('✅ Thumb exists:', thumbFile);
    return;
  }
  
  try {
    console.log('🔨 Creating thumb:', thumbFile);
    
    await sharp(imagePath)
      .resize(300, 300, {
        fit: 'cover',
        position: 'center'
      })
      .jpeg({ quality: 80 })
      .toFile(thumbPath);
    
    console.log('✅ Created:', thumbFile);
    
    // Also create WebP versions
    const webpFile = `${baseName}.webp`;
    const thumbWebpFile = `${baseName}-thumb.webp`;
    const webpPath = path.join(uploadsDir, webpFile);
    const thumbWebpPath = path.join(uploadsDir, thumbWebpFile);
    
    if (!fs.existsSync(webpPath)) {
      await sharp(imagePath)
        .resize(1000, 1000, { fit: 'inside' })
        .webp({ quality: 85 })
        .toFile(webpPath);
      console.log('✅ Created WebP:', webpFile);
    }
    
    if (!fs.existsSync(thumbWebpPath)) {
      await sharp(imagePath)
        .resize(300, 300, { fit: 'cover' })
        .webp({ quality: 80 })
        .toFile(thumbWebpPath);
      console.log('✅ Created WebP thumb:', thumbWebpFile);
    }
    
  } catch (err) {
    console.error('❌ Error creating thumb for', imageFile, ':', err.message);
  }
}

async function processAll() {
  for (const file of imageFiles) {
    await createThumbnail(file);
  }
  console.log('\n✅ Done!');
}

processAll();
