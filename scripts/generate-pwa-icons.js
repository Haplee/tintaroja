const fs = require('fs');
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
  ihdrData[9] = 2; // color type: truecolor (RGB)
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  const ihdrType = Buffer.from('IHDR');
  const ihdrCRC = crc32(Buffer.concat([ihdrType, ihdrData]));
  const ihdrLen = Buffer.alloc(4);
  ihdrLen.writeUInt32BE(13, 0);
  const ihdrChunk = Buffer.concat([ihdrLen, ihdrType, ihdrData, Buffer.alloc(4).fill(0).map((_, i) => (ihdrCRC >>> (24 - 8 * i)) & 0xff)]);

  // IDAT chunk - solid color image data
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);

  const rowSize = width * 3 + 1; // 3 bytes per pixel + filter byte
  const imgData = Buffer.alloc(rowSize * height);

  for (let y = 0; y < height; y++) {
    imgData[y * rowSize] = 0; // filter type 0 (none)
    for (let x = 0; x < width; x++) {
      const offset = y * rowSize + 1 + x * 3;
      imgData[offset] = r;
      imgData[offset + 1] = g;
      imgData[offset + 2] = b;
    }
  }

  const compressed = zlib.deflateSync(imgData);
  const idatType = Buffer.from('IDAT');
  const idatCRC = crc32(Buffer.concat([idatType, compressed]));
  const idatLen = Buffer.alloc(4);
  idatLen.writeUInt32BE(compressed.length, 0);
  const idatChunk = Buffer.concat([idatLen, idatType, compressed, Buffer.alloc(4).fill(0).map((_, i) => (idatCRC >>> (24 - 8 * i)) & 0xff)]);

  // IEND chunk
  const iendType = Buffer.from('IEND');
  const iendCRC = crc32(iendType);
  const iendLen = Buffer.alloc(4);
  iendLen.writeUInt32BE(0, 0);
  const iendChunk = Buffer.concat([iendLen, iendType, Buffer.alloc(4).fill(0).map((_, i) => (iendCRC >>> (24 - 8 * i)) & 0xff)]);

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Generate icons in Sevilla FC red
const color = '#D70F21';
const sizes = [72, 96, 128, 144, 152, 192, 384, 512];

sizes.forEach(s => {
  const png = createPNG(s, s, color);
  fs.writeFileSync(`public/icons/icon-${s}x${s}.png`, png);
  console.log(`Created public/icons/icon-${s}x${s}.png`);
});

// Apple touch icon (180x180)
const appleIcon = createPNG(180, 180, color);
fs.writeFileSync('public/icons/apple-touch-icon.png', appleIcon);
console.log('Created public/icons/apple-touch-icon.png');

// Favicon (32x32)
const favicon = createPNG(32, 32, color);
fs.writeFileSync('public/favicon.ico', favicon);
console.log('Created public/favicon.ico');

console.log('\nAll PWA icons generated successfully!');