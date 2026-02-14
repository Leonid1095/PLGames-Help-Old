/**
 * Post-build script to clean up compiled files
 * Removes 'export {}' from JavaScript files for Chrome extension compatibility
 */

const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, 'dist');

function removeExports(dir) {
  const files = fs.readdirSync(dir);
  
  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      removeExports(filePath);
    } else if (file.endsWith('.js')) {
      let content = fs.readFileSync(filePath, 'utf8');
      
      // Remove 'export {};' and 'export { };'
      const newContent = content
        .replace(/export\s*{\s*}\s*;?\s*$/gm, '')
        .replace(/export\s+{\s*}\s*;?\s*$/gm, '');
      
      if (content !== newContent) {
        fs.writeFileSync(filePath, newContent);
        console.log(`✓ Cleaned: ${filePath}`);
      }
    }
  });
}

console.log('🔧 Cleaning compiled files...');
removeExports(distDir);
console.log('✓ Build cleanup complete!');
