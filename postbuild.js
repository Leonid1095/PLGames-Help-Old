/**
 * Post-build script for Chrome extension compatibility
 * 1. Adds .js extension to all relative imports (required by Chrome ES modules)
 * 2. Removes empty 'export {}' statements
 */

const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, 'dist');

function processJsFiles(dir) {
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      processJsFiles(filePath);
    } else if (file.endsWith('.js')) {
      let content = fs.readFileSync(filePath, 'utf8');
      let modified = false;

      // 1. Add .js extension to relative imports/exports that are missing it
      //    Matches: from './foo'  from '../bar/baz'
      //    Skips:   from './foo.js'  from 'some-package'
      const newContent = content
        .replace(/(from\s+['"])(\.\.?\/[^'"]+?)(?<!\.js)(['"])/g, (match, prefix, importPath, suffix) => {
          modified = true;
          return `${prefix}${importPath}.js${suffix}`;
        })
        // Remove empty export statements
        .replace(/export\s*{\s*}\s*;?\s*$/gm, '')
        .replace(/export\s+{\s*}\s*;?\s*$/gm, '');

      if (content !== newContent) {
        fs.writeFileSync(filePath, newContent);
        console.log(`✓ Fixed: ${filePath}`);
      }
    }
  });
}

console.log('🔧 Post-build: fixing imports for Chrome extension...');
processJsFiles(distDir);
console.log('✓ Post-build complete!');
