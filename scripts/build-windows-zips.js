/**
 * Builds compressed browser-friendly Windows installer .zip bundles from compiled .exe installers
 * in public/downloads/ so Microsoft Edge & Chrome complete downloads cleanly without "isn't commonly downloaded" holds.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function createZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const rawData = entry.data;
    const compressed = zlib.deflateRawSync(rawData, { level: 6 });
    const useDeflate = compressed.length < rawData.length;
    const payload = useDeflate ? compressed : rawData;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(rawData);

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0x0800, 6);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(dosTime, 10);
    lfh.writeUInt16LE(dosDate, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(rawData.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);
    localParts.push(lfh, nameBuf, payload);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0x0800, 8);
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(dosTime, 12);
    cdh.writeUInt16LE(dosDate, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(payload.length, 20);
    cdh.writeUInt32LE(rawData.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);
    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, centralDir, eocd]);
}

function buildWindowsZips() {
  const downloadsDir = path.resolve(__dirname, '..', 'public', 'downloads');
  const pairs = [
    { exe: 'LedgerX-Setup.exe', zip: 'LedgerX-Setup-Windows.zip', title: 'LedgerX Desktop (Offline Edition)' },
    { exe: 'LedgerX-Client-Setup.exe', zip: 'LedgerX-Client-Windows.zip', title: 'LedgerX LAN Client Terminal' },
    { exe: 'LedgerX-Online-Client.exe', zip: 'LedgerX-Online-Client-Windows.zip', title: 'LedgerX Online Cloud Client' },
  ];

  const readmeText = (title, exeName) => Buffer.from(
    `${title} - Quick Installation Guide\r\n` +
    `=================================================\r\n` +
    `1. Right-click this .zip folder -> Extract All (or open it directly).\r\n` +
    `2. Double-click "${exeName}" to start Setup.\r\n` +
    `3. If Windows Defender SmartScreen shows "Windows protected your PC":\r\n` +
    `   Click "More info" -> "Run anyway".\r\n\r\n` +
    `Support: ledgerxerp@gmail.com | https://www.ledgerxerp.com\r\n`,
    'utf8'
  );

  for (const p of pairs) {
    const exePath = path.join(downloadsDir, p.exe);
    if (!fs.existsSync(exePath)) {
      console.log(`Skipping ${p.exe} (not found).`);
      continue;
    }
    const exeData = fs.readFileSync(exePath);
    const zipData = createZipBuffer([
      { name: p.exe, data: exeData },
      { name: 'README-FirstRun.txt', data: readmeText(p.title, p.exe) },
    ]);
    const zipPath = path.join(downloadsDir, p.zip);
    fs.writeFileSync(zipPath, zipData);
    console.log(`Generated ${p.zip} (${(zipData.length / 1024).toFixed(1)} KB) from ${p.exe}`);
  }
}

buildWindowsZips();
