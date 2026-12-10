const fs = require('fs');
const path = require('path');

// Copy the Sevilla FC crest to all required PWA icon sizes
// This is a simple copy approach - browsers will downscale the 512x512 appropriately
// For production, use `sharp` to generate properly sized versions

const crestPath = path.join(__dirname, '../public/icons/sevilla-crest.png');
const crestSvgPath = path.join(__dirname, '../public/icons/sevilla-crest.svg');

if (!fs.existsSync(crestPath)) {
  console.error('ERROR: sevilla-crest.png not found at', crestPath);
  process.exit(1);
}

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];

console.log('Copying Sevilla FC crest to all required PWA icon sizes...\n');

sizes.forEach(s => {
  const destPath = path.join(__dirname, `../public/icons/icon-${s}x${s}.png`);
  fs.copyFileSync(crestPath, destPath);
  console.log(`Created public/icons/icon-${s}x${s}.png`);
});

// Apple touch icon (180x180)
const applePath = path.join(__dirname, '../public/icons/apple-touch-icon.png');
fs.copyFileSync(crestPath, applePath);
console.log('Created public/icons/apple-touch-icon.png');

// icon.svg - use the vector version
const iconSvgPath = path.join(__dirname, '../public/icons/icon.svg');
fs.copyFileSync(crestSvgPath, iconSvgPath);
console.log('Created public/icons/icon.svg (from sevilla-crest.svg)');

// Favicon - create a simple ICO-compatible approach
// For a proper multi-size ICO, use a tool like `sharp` or `icotool`
// Here we copy the 512x512 as favicon.ico (modern browsers accept PNG as favicon)
const faviconPath = path.join(__dirname, '../public/favicon.ico');
fs.copyFileSync(crestPath, faviconPath);
console.log('Created public/favicon.ico (512x512 PNG as ICO - modern browsers handle this)');

console.log('\n✓ All PWA icons updated with Sevilla FC crest!');
console.log('  For optimal file sizes, run sharp to generate properly downscaled versions.');
