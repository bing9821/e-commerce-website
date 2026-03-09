const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const uploadsDir = path.join(__dirname, 'public/uploads');

console.log('🔍 Scanning for missing hero images...\n');

// Find all thumbnail files
const thumbFiles = fs.readdirSync(uploadsDir)
  .filter(f => f.includes('-thumb.jpg'));

console.log(`Found ${thumbFiles.length} thumbnail files\n`);

let fixed = 0;

thumbFiles.forEach(async (thumbFile) => {
  // Derive what the hero filename should be
  const heroFile = thumbFile.replace('-thumb.jpg', '.jpg');
  
  const thumbPath = path.join(uploadsDir, thumbFile);
  const heroPath = path.join(uploadsDir, heroFile);
  
  // Check if hero exists
  if (fs.existsSync(heroPath)) {
    console.log(`✅ Hero exists: ${heroFile}`);
  } else {
    console.log(`❌ Missing hero: ${heroFile}`);
    console.log(`   Creating from thumb: ${thumbFile}`);
    
    try {
      // Create hero image (1000px) from thumbnail
      await sharp(thumbPath)
        .resize(1000, 1000, {
          fit: 'inside',
          withoutEnlargement: false
        })
        .jpeg({ quality: 85 })
        .toFile(heroPath);
      
      console.log(`   ✅ Created: ${heroFile}`);
      
      // Also create WebP version
      const webpFile = heroFile.replace('.jpg', '.webp');
      const webpPath = path.join(uploadsDir, webpFile);
      
      await sharp(thumbPath)
        .resize(1000, 1000, {
          fit: 'inside',
          withoutEnlargement: false
        })
        .webp({ quality: 85 })
        .toFile(webpPath);
      
      console.log(`   ✅ Created WebP: ${webpFile}`);
      fixed++;
    } catch (err) {
      console.error(`   ⚠️ Error creating ${heroFile}:`, err.message);
    }
  }
});

setTimeout(() => {
  console.log(`\n✅ Done! Fixed ${fixed} missing hero images.`);
}, 1000);
