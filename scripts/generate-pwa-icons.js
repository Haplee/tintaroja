const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  return zlib.crc32(buf);
}

function createPNG(width, height, hexColor) {
  const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // color type: truecolor with alpha (RGBA)
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  const ihdrType = Buffer.from('IHDR');
  const ihdrCRC = crc32(Buffer.concat([ihdrType, ihdrData]));
  const ihdrLen = Buffer.alloc(4);
  ihdrLen.writeUInt32BE(13, 0);
  const ihdrChunk = Buffer.concat([ihdrLen, ihdrType, ihdrData, Buffer.from([(ihdrCRC >>> 24) & 0xff, (ihdrCRC >>> 16) & 0xff, (ihdrCRC >>> 8) & 0xff, ihdrCRC & 0xff])]);

  // IDAT chunk - transparent image data
  const rowSize = width * 4 + 1; // 4 bytes per pixel (RGBA) + filter byte
  const imgData = Buffer.alloc(rowSize * height);

  for (let y = 0; y < height; y++) {
    imgData[y * rowSize] = 0; // filter type 0 (none)
    for (let x = 0; x < width; x++) {
      const offset = y * rowSize + 1 + x * 4;
      imgData[offset] = 0;     // R
      imgData[offset + 1] = 0; // G
      imgData[offset + 2] = 0; // B
      imgData[offset + 3] = 0; // A (transparent)
    }
  }

  const compressed = zlib.deflateSync(imgData);
  const idatType = Buffer.from('IDAT');
  const idatCRC = crc32(Buffer.concat([idatType, compressed]));
  const idatLen = Buffer.alloc(4);
  idatLen.writeUInt32BE(compressed.length, 0);
  const idatChunk = Buffer.concat([idatLen, idatType, compressed, Buffer.from([(idatCRC >>> 24) & 0xff, (idatCRC >>> 16) & 0xff, (idatCRC >>> 8) & 0xff, idatCRC & 0xff])]);

  // IEND chunk
  const iendType = Buffer.from('IEND');
  const iendCRC = crc32(iendType);
  const iendLen = Buffer.alloc(4);
  iendLen.writeUInt32BE(0, 0);
  const iendChunk = Buffer.concat([iendLen, iendType, Buffer.from([(iendCRC >>> 24) & 0xff, (iendCRC >>> 16) & 0xff, (iendCRC >>> 8) & 0xff, iendCRC & 0xff])]);

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Generate placeholder PNGs (transparent) - in production, use sharp to resize the crest
const sizes = [72, 96, 128, 144, 152, 192, 384, 512];

console.log('Generating transparent placeholder icons (replace with sharp-resized crest in production)...');
sizes.forEach(s => {
  const png = createPNG(s, s, '#D70F21');
  fs.writeFileSync(`public/icons/icon-${s}x${s}.png`, png);
  console.log(`Created public/icons/icon-${s}x${s}.png`);
});

// Apple touch icon (180x180)
const appleIcon = createPNG(180, 180, '#D70F21');
fs.writeFileSync('public/icons/apple-touch-icon.png', appleIcon);
console.log('Created public/icons/apple-touch-icon.png');

// Favicon (32x32) - basic PNG as ICO (not a true ICO format, but works in modern browsers)
const favicon = createPNG(32, 32, '#D70F21');
fs.writeFileSync('public/favicon.ico', favicon);
console.log('Created public/favicon.ico (basic PNG as ICO)');

console.log('\nNOTE: For production-quality icons, run: npx sharp-cli -i public/icons/sevilla-crest.png -o public/icons/ --resize 72 72 --output icon-72x72.png ... etc.');
console.log('Or use the manual copy approach below for immediate use of the crest.');
