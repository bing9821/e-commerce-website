const fs = require('fs');
const path = require('path');

const uploadsDir = path.join(__dirname, 'public/uploads');

console.log('🔍 Scanning for duplicate files...\n');

const files = fs.readdirSync(uploadsDir);

// Group files by base name
const fileGroups = {};

files.forEach(file => {
  // Skip non-image files
  if (!file.match(/\.(jpg|jpeg|png|webp)$/i)) return;
  
  // Extract base name (remove -hero, -thumb, -hero-thumb, and extensions)
  let baseName = file
    .replace(/-hero-thumb\.(jpg|jpeg|png|webp)$/i, '')
    .replace(/-thumb\.(jpg|jpeg|png|webp)$/i, '')
    .replace(/-hero\.(jpg|jpeg|png|webp)$/i, '')
    .replace(/\.(jpg|jpeg|png|webp)$/i, '');
  
  if (!fileGroups[baseName]) {
    fileGroups[baseName] = [];
  }
  fileGroups[baseName].push(file);
});

console.log(`Found ${Object.keys(fileGroups).length} unique image sets\n`);

let totalDeleted = 0;
let totalKept = 0;

Object.entries(fileGroups).forEach(([baseName, files]) => {
  console.log(`\n📦 Group: ${baseName}`);
  console.log(`   Files: ${files.length}`);
  
  // Identify what to keep and what to delete
  const toKeep = [];
  const toDelete = [];
  
  files.forEach(file => {
    // DELETE: -hero-thumb files (these are duplicates/unnecessary)
    if (file.match(/-hero-thumb\.(jpg|webp)$/i)) {
      toDelete.push(file);
    }
    // KEEP: -hero.jpg, -hero.webp, -thumb.jpg, -thumb.webp (but not -hero-thumb)
    else if (file.match(/-hero\.(jpg|webp)$/i) || file.match(/-thumb\.(jpg|webp)$/i)) {
      toKeep.push(file);
    }
    // DELETE: base files without -hero/-thumb suffix
    else {
      toDelete.push(file);
    }
  });
  
  console.log(`   ✅ Keeping ${toKeep.length}: ${toKeep.join(', ')}`);
  
  if (toDelete.length > 0) {
    console.log(`   ❌ Deleting ${toDelete.length}: ${toDelete.join(', ')}`);
    
    toDelete.forEach(file => {
      const filePath = path.join(uploadsDir, file);
      try {
        fs.unlinkSync(filePath);
        totalDeleted++;
        console.log(`      🗑️  Deleted: ${file}`);
      } catch (err) {
        console.error(`      ⚠️  Failed to delete ${file}:`, err.message);
      }
    });
  }
  
  totalKept += toKeep.length;
});

console.log('\n' + '='.repeat(60));
console.log(`✅ Cleanup complete!`);
console.log(`   Kept: ${totalKept} files`);
console.log(`   Deleted: ${totalDeleted} files`);
console.log('='.repeat(60) + '\n');
