/**
 * Automated macOS Client-Side Applications & DMG Builder
 * Generates genuine app.icns + compiled Universal Mach-O binaries + codesign on macOS:
 * 1. public/downloads/LedgerX-Client-Setup.dmg (Offline LAN Client)
 * 2. public/downloads/LedgerX-Online-Client.dmg (Online Cloud Client)
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function compileOrWriteMacLauncher(targetBinPath, scriptCommand) {
  if (process.platform === 'darwin') {
    const tmpC = `${targetBinPath}.c`;
    const cCode = `#include <stdlib.h>
int main(void) {
  return system(${JSON.stringify(scriptCommand)});
}
`;
    fs.writeFileSync(tmpC, cCode, 'utf-8');
    execSync(`clang -arch arm64 -arch x86_64 -O2 "${tmpC}" -o "${targetBinPath}"`, { stdio: 'inherit' });
    fs.unlinkSync(tmpC);
    fs.chmodSync(targetBinPath, 0o755);
  } else {
    fs.writeFileSync(targetBinPath, `#!/bin/bash\n${scriptCommand}\n`, { encoding: 'utf-8', mode: 0o755 });
  }
}

async function buildMacOSClients() {
  const projectRoot = path.resolve(__dirname, '..');
  const downloadsDir = path.join(projectRoot, 'public', 'downloads');
  fs.mkdirSync(downloadsDir, { recursive: true });

  const icnsSrc = path.join(projectRoot, 'electron', 'app.icns');
  if (!fs.existsSync(icnsSrc)) {
    execSync(`node "${path.join(__dirname, 'generate-icns.js')}"`, { stdio: 'inherit' });
  }

  // ==================== 1. OFFLINE LAN CLIENT ====================
  console.log('=== Step 1: Building LedgerX Offline LAN Client for macOS ===');
  const lanClientDist = path.join(projectRoot, 'dist', 'mac-client');
  fs.rmSync(lanClientDist, { recursive: true, force: true });
  const lanAppDir = path.join(lanClientDist, 'LedgerX Client.app');
  const lanContents = path.join(lanAppDir, 'Contents');
  const lanMacOS = path.join(lanContents, 'MacOS');
  const lanResources = path.join(lanContents, 'Resources');

  fs.mkdirSync(lanMacOS, { recursive: true });
  fs.mkdirSync(lanResources, { recursive: true });
  if (fs.existsSync(icnsSrc)) fs.copyFileSync(icnsSrc, path.join(lanResources, 'app.icns'));

  const lanPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>LedgerX Client</string>
  <key>CFBundleDisplayName</key>
  <string>LedgerX LAN Client</string>
  <key>CFBundleIdentifier</key>
  <string>com.accountspro.ledgerx.lanclient</string>
  <key>CFBundleVersion</key>
  <string>2.6.15</string>
  <key>CFBundleShortVersionString</key>
  <string>2.6.15</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleSignature</key>
  <string>LXCL</string>
  <key>CFBundleExecutable</key>
  <string>LedgerXClient</string>
  <key>CFBundleIconFile</key>
  <string>app.icns</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSAppTransportSecurity</key>
  <dict>
    <key>NSAllowsArbitraryLoads</key>
    <true/>
  </dict>
</dict>
</plist>`;
  fs.writeFileSync(path.join(lanContents, 'Info.plist'), lanPlist, 'utf-8');
  fs.writeFileSync(path.join(lanContents, 'PkgInfo'), 'APPL????', 'utf-8');

  const lanDiscoverySh = `CONFIG_DIR="$HOME/.ledgerx"; CONFIG_FILE="$CONFIG_DIR/client_host.txt"; mkdir -p "$CONFIG_DIR"; ACTIVE_HOST=""; if [ -f "$CONFIG_FILE" ]; then CACHED_IP=$(cat "$CONFIG_FILE" | tr -d '[:space:]'); if [ -n "$CACHED_IP" ] && curl -s --connect-timeout 0.4 "http://$CACHED_IP:45454/api/lan/info" 2>/dev/null | grep -q "isHostRunning"; then ACTIVE_HOST="$CACHED_IP"; fi; fi; if [ -z "$ACTIVE_HOST" ]; then for IP in 127.0.0.1 192.168.1.205 192.168.240.48 192.168.240.205; do if curl -s --connect-timeout 0.3 "http://$IP:45454/api/lan/info" 2>/dev/null | grep -q "isHostRunning"; then ACTIVE_HOST="$IP"; echo "$ACTIVE_HOST" > "$CONFIG_FILE"; break; fi; done; fi; if [ -n "$ACTIVE_HOST" ]; then URL="http://$ACTIVE_HOST:45454/?lan_client=1&host=$ACTIVE_HOST"; else URL="http://127.0.0.1:45454/?lan_client=1"; fi; open -a "Google Chrome" "$URL" || open -a "Safari" "$URL"`;
  fs.writeFileSync(path.join(lanResources, 'launch_lan.sh'), `#!/bin/bash\n${lanDiscoverySh}\n`, { encoding: 'utf-8', mode: 0o755 });
  compileOrWriteMacLauncher(
    path.join(lanMacOS, 'LedgerXClient'),
    `bash "$(dirname "$0")/../Resources/launch_lan.sh"`
  );

  fs.writeFileSync(
    path.join(lanClientDist, 'ReadMe.txt'),
    `LedgerX LAN Client for macOS (Apple Silicon & Intel)\n` +
    `===================================================\n\n` +
    `HOW TO INSTALL & OPEN (First-Time Setup on macOS):\n\n` +
    `1. Drag "LedgerX Client.app" into the "Applications" folder.\n` +
    `2. Open "Applications" and double-click "LedgerX Client".\n\n` +
    `3. When '"LedgerX Client" Not Opened' appears:\n` +
    `   - Click "Done" (do NOT click "Move to Trash").\n` +
    `   - Open System Settings (Apple menu) -> Go to "Privacy & Security".\n` +
    `   - Scroll down to the Security section and click "Open Anyway".\n` +
    `   - Enter your Mac password and click "Open".\n` +
    `   (You only need to approve this once — after that, it will always open directly!)\n\n` +
    `OR Quick 1-Line Terminal Method:\n` +
    `   Open Mac Terminal and paste this line:\n` +
    `   xattr -cr "/Applications/LedgerX Client.app" && open "/Applications/LedgerX Client.app"\n`,
    'utf-8'
  );

  // ==================== 2. ONLINE CLOUD CLIENT ====================
  console.log('=== Step 2: Building LedgerX Online Cloud Client for macOS ===');
  const cloudClientDist = path.join(projectRoot, 'dist', 'mac-cloud-client');
  fs.rmSync(cloudClientDist, { recursive: true, force: true });
  const cloudAppDir = path.join(cloudClientDist, 'LedgerX Cloud Client.app');
  const cloudContents = path.join(cloudAppDir, 'Contents');
  const cloudMacOS = path.join(cloudContents, 'MacOS');
  const cloudResources = path.join(cloudContents, 'Resources');

  fs.mkdirSync(cloudMacOS, { recursive: true });
  fs.mkdirSync(cloudResources, { recursive: true });
  if (fs.existsSync(icnsSrc)) fs.copyFileSync(icnsSrc, path.join(cloudResources, 'app.icns'));

  const cloudPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>LedgerX Cloud Client</string>
  <key>CFBundleDisplayName</key>
  <string>LedgerX Online Client</string>
  <key>CFBundleIdentifier</key>
  <string>com.accountspro.ledgerx.cloudclient</string>
  <key>CFBundleVersion</key>
  <string>2.6.15</string>
  <key>CFBundleShortVersionString</key>
  <string>2.6.15</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleSignature</key>
  <string>LXCC</string>
  <key>CFBundleExecutable</key>
  <string>LedgerXCloudClient</string>
  <key>CFBundleIconFile</key>
  <string>app.icns</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>`;
  fs.writeFileSync(path.join(cloudContents, 'Info.plist'), cloudPlist, 'utf-8');
  fs.writeFileSync(path.join(cloudContents, 'PkgInfo'), 'APPL????', 'utf-8');

  compileOrWriteMacLauncher(
    path.join(cloudMacOS, 'LedgerXCloudClient'),
    `open -a "Google Chrome" "https://www.ledgerxerp.com/?online_client=1" || open -a "Safari" "https://www.ledgerxerp.com/?online_client=1"`
  );

  fs.writeFileSync(
    path.join(cloudClientDist, 'ReadMe.txt'),
    `LedgerX Online Cloud Client for macOS\n` +
    `=====================================\n\n` +
    `HOW TO INSTALL & OPEN (First-Time Setup on macOS):\n\n` +
    `1. Drag "LedgerX Cloud Client.app" into the "Applications" folder.\n` +
    `2. Open "Applications" and double-click "LedgerX Cloud Client".\n\n` +
    `3. When '"LedgerX Cloud Client" Not Opened' appears:\n` +
    `   - Click "Done" (do NOT click "Move to Trash").\n` +
    `   - Open System Settings (Apple menu) -> Go to "Privacy & Security".\n` +
    `   - Scroll down to the Security section and click "Open Anyway".\n` +
    `   - Enter your Mac password and click "Open".\n` +
    `   (You only need to approve this once — after that, it will always open directly!)\n\n` +
    `OR Quick 1-Line Terminal Method:\n` +
    `   Open Mac Terminal and paste this line:\n` +
    `   xattr -cr "/Applications/LedgerX Cloud Client.app" && open "/Applications/LedgerX Cloud Client.app"\n`,
    'utf-8'
  );

  if (process.platform === 'darwin') {
    const signIdentity = (process.env.APPLE_SIGN_IDENTITY || '').trim();
    const entitlementsPath = path.join(projectRoot, 'electron', 'entitlements.mac.plist');
    for (const bundle of [lanAppDir, cloudAppDir]) {
      execSync(`chmod -R a+rX "${bundle}"`, { stdio: 'inherit' });
      execSync(`xattr -cr "${bundle}" || true`, { stdio: 'inherit' });
      if (signIdentity && fs.existsSync(entitlementsPath)) {
        execSync(`codesign --force --deep --options runtime --entitlements "${entitlementsPath}" --timestamp --sign "${signIdentity}" "${bundle}"`, { stdio: 'inherit' });
      } else {
        execSync(`codesign --force --deep --sign - "${bundle}"`, { stdio: 'inherit' });
      }
    }
  }

  console.log('Staging completed for macOS client bundles with app.icns.');
}

buildMacOSClients().catch((err) => {
  console.error(err);
  process.exit(1);
});
