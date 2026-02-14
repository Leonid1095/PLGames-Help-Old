const fs = require('fs');
const path = require('path');

// Create simple PNG icons with shield emoji
const iconSizes = [16, 48, 128];

iconSizes.forEach(size => {
  // Create a simple colored square as placeholder
  // In real project, you'd use a proper PNG library
  const iconPath = path.join(__dirname, 'dist', 'icons', `icon-${size}.png`);
  
  // For now, just create an SVG as PNG alternative
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#667eea;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#764ba2;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#grad)" rx="${size/8}"/>
  <text x="50%" y="50%" font-size="${size*0.6}" text-anchor="middle" dominant-baseline="central" fill="white">🛡️</text>
</svg>`;
  
  // Write as SVG for now (Chrome can use SVG as icons in dev mode)
  fs.writeFileSync(iconPath.replace('.png', '.svg'), svg);
  console.log(`Created ${iconPath.replace('.png', '.svg')}`);
});

console.log('✓ Icon files created (as SVG placeholders)');
console.log('Note: For production, replace with proper PNG files');
