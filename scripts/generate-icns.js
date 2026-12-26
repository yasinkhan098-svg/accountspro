/**
 * Generates a valid Apple macOS .icns icon bundle directly from PNG frames inside electron/app.ico.
 * Works cross-platform on Windows, macOS, and Linux with zero external dependencies.
 */
const fs = require('fs');
const path = require('path');

function buildIcns() {
  const projectRoot = path.resolve(__dirname, '..');
  const icoPath = path.join(projectRoot, 'electron', 'app.ico');
  const outIcnsPath = path.join(projectRoot, 'electron', 'app.icns');

  if (!fs.existsSync(icoPath)) {
    console.error('Missing electron/app.ico');
    process.exit(1);
  }

  const buf = fs.readFileSync(icoPath);
  const count = buf.readUInt16LE(4);
  const pngBySize = new Map();

  for (let i = 0; i < count; i++) {
    const entryOffset = 6 + i * 16;
    const width = buf[entryOffset] === 0 ? 256 : buf[entryOffset];
    const height = buf[entryOffset + 1] === 0 ? 256 : buf[entryOffset + 1];
    const size = buf.readUInt32LE(entryOffset + 8);
    const offset = buf.readUInt32LE(entryOffset + 12);
    const slice = buf.subarray(offset, offset + size);
    // Verify PNG header (89 50 4E 47)
    if (slice.length >= 8 && slice[0] === 0x89 && slice[1] === 0x50 && slice[2] === 0x4e && slice[3] === 0x47) {
      pngBySize.set(`${width}x${height}`, slice);
    }
  }

  // Standard Apple ICNS PNG icon types supported by macOS 10.7+ / Ventura / Sonoma / Sequoia
  const mappings = [
    ['16x16', 'icp4'],
    ['32x32', 'icp5'],
    ['32x32', 'ic11'],
    ['64x64', 'icp6'],
    ['64x64', 'ic12'],
    ['128x128', 'ic07'],
    ['256x256', 'ic08'],
    ['256x256', 'ic13'],
  ];

  const chunks = [];
  for (const [dim, osType] of mappings) {
    const pngData = pngBySize.get(dim);
    if (!pngData) continue;
    const chunkLen = 8 + pngData.length;
    const header = Buffer.alloc(8);
    header.write(osType, 0, 4, 'ascii');
    header.writeUInt32BE(chunkLen, 4);
    chunks.push(header, pngData);
  }

  if (chunks.length === 0) {
    console.error('No valid PNG frames found inside electron/app.ico');
    process.exit(1);
  }

  const body = Buffer.concat(chunks);
  const totalLen = 8 + body.length;
  const fileHeader = Buffer.alloc(8);
  fileHeader.write('icns', 0, 4, 'ascii');
  fileHeader.writeUInt32BE(totalLen, 4);

  const icnsBuffer = Buffer.concat([fileHeader, body]);
  fs.writeFileSync(outIcnsPath, icnsBuffer);
  console.log(`Generated ${outIcnsPath} (${icnsBuffer.length} bytes, ${chunks.length / 2} icon slots).`);
}

buildIcns();
