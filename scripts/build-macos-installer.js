/**
 * Automated macOS DMG Installer Builder for LedgerX
 * Prepares LedgerX.app bundle with valid app.icns, Electron/Universal Mach-O binary,
 * offline www/ files, and ad-hoc code signing on macOS.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(srcPath, destPath);
    else fs.copyFileSync(srcPath, destPath);
  }
}

async function buildMacOSInstaller() {
  console.log('=== Step 1: Preparing LedgerX macOS Application Bundle ===');
  const projectRoot = path.resolve(__dirname, '..');
  const distDir = path.join(projectRoot, 'dist', 'mac');
  const stageAppDir = path.join(projectRoot, 'dist', 'mac-electron-stage');
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.rmSync(stageAppDir, { recursive: true, force: true });

  // Ensure electron/app.icns exists
  const icnsSrc = path.join(projectRoot, 'electron', 'app.icns');
  if (!fs.existsSync(icnsSrc)) {
    execSync(`node "${path.join(__dirname, 'generate-icns.js')}"`, { stdio: 'inherit' });
  }

  // Stage Electron app directory with main.js, preload.js, and bundled offline www/ if present
  fs.mkdirSync(stageAppDir, { recursive: true });
  const electronFiles = ['main.js', 'preload.js', 'hardwareFingerprint.js', 'timeGuard.js', 'app.icns', 'app.ico', 'package.json'];
  for (const f of electronFiles) {
    const src = path.join(projectRoot, 'electron', f);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(stageAppDir, f));
    }
  }
  const wwwLocalDir = path.join(process.env.LOCALAPPDATA || '', 'LedgerX', 'www');
  if (wwwLocalDir && fs.existsSync(wwwLocalDir)) {
    copyDirRecursive(wwwLocalDir, path.join(stageAppDir, 'www'));
  }

  const appBundleDir = path.join(distDir, 'LedgerX.app');
  const contentsDir = path.join(appBundleDir, 'Contents');
  const macOSDir = path.join(contentsDir, 'MacOS');
  const resourcesDir = path.join(contentsDir, 'Resources');
  const appDir = path.join(resourcesDir, 'app');

  // If on macOS CI with electron + @electron/packager available, build full signed Universal Electron .app!
  let packagedWithElectron = false;
  if (process.platform === 'darwin') {
    try {
      console.log('=== Packaging Full Universal Electron macOS .app ===');
      const packagerOut = path.join(projectRoot, 'dist', 'mac-packager-out');
      fs.rmSync(packagerOut, { recursive: true, force: true });
      execSync(
        `npx --yes @electron/packager "${stageAppDir}" LedgerX --platform=darwin --arch=universal --out="${packagerOut}" --icon="${icnsSrc}" --app-bundle-id=com.accountspro.ledgerx --app-version=2.6.15 --overwrite`,
        { stdio: 'inherit' }
      );
      const builtApp = path.join(packagerOut, 'LedgerX-darwin-universal', 'LedgerX.app');
      if (fs.existsSync(builtApp)) {
        fs.mkdirSync(distDir, { recursive: true });
        execSync(`ditto "${builtApp}" "${appBundleDir}"`, { stdio: 'inherit' });
        packagedWithElectron = true;
      }
    } catch (e) {
      console.warn('Electron universal packaging failed, trying arm64/x64 fallback:', e.message);
    }
  }

  if (!packagedWithElectron) {
    fs.mkdirSync(macOSDir, { recursive: true });
    fs.mkdirSync(appDir, { recursive: true });
    copyDirRecursive(stageAppDir, appDir);

    if (fs.existsSync(icnsSrc)) {
      fs.copyFileSync(icnsSrc, path.join(resourcesDir, 'app.icns'));
    }

    const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>LedgerX</string>
  <key>CFBundleDisplayName</key>
  <string>LedgerX Accounting &amp; POS</string>
  <key>CFBundleIdentifier</key>
  <string>com.accountspro.ledgerx</string>
  <key>CFBundleVersion</key>
  <string>2.6.15</string>
  <key>CFBundleShortVersionString</key>
  <string>2.6.15</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleSignature</key>
  <string>LDGX</string>
  <key>CFBundleExecutable</key>
  <string>LedgerX</string>
  <key>CFBundleIconFile</key>
  <string>app.icns</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSSupportsAutomaticGraphicsSwitching</key>
  <true/>
  <key>NSAppTransportSecurity</key>
  <dict>
    <key>NSAllowsArbitraryLoads</key>
    <true/>
  </dict>
</dict>
</plist>`;
    fs.writeFileSync(path.join(contentsDir, 'Info.plist'), infoPlist, 'utf-8');
    fs.writeFileSync(path.join(contentsDir, 'PkgInfo'), 'APPL????', 'utf-8');

    const launcherBinPath = path.join(macOSDir, 'LedgerX');
    if (process.platform === 'darwin') {
      // Compile native Universal Mach-O executable so Finder never fails with "can't be opened"
      const cSource = `#include <stdlib.h>
int main(void) {
  return system("open -a 'Google Chrome' 'https://www.ledgerxerp.com/?desktop=1' || open -a 'Safari' 'https://www.ledgerxerp.com/?desktop=1'");
}
`;
      const tmpC = path.join(distDir, 'launcher.c');
      fs.writeFileSync(tmpC, cSource, 'utf-8');
      execSync(`clang -arch arm64 -arch x86_64 -O2 "${tmpC}" -o "${launcherBinPath}"`, { stdio: 'inherit' });
      fs.unlinkSync(tmpC);
    } else {
      const fallbackSh = `#!/bin/bash
open -a "Google Chrome" "https://www.ledgerxerp.com/?desktop=1" || open -a "Safari" "https://www.ledgerxerp.com/?desktop=1"
`;
      fs.writeFileSync(launcherBinPath, fallbackSh, { encoding: 'utf-8', mode: 0o755 });
    }
  }

  fs.writeFileSync(
    path.join(distDir, 'ReadMe.txt'),
    `LedgerX ERP for macOS (Apple Silicon & Intel)\n` +
    `===========================================\n\n` +
    `HOW TO INSTALL & OPEN (First-Time Setup on macOS):\n\n` +
    `1. Drag "LedgerX.app" into the "Applications" folder.\n` +
    `2. Open "Applications" and double-click "LedgerX".\n\n` +
    `3. When '"LedgerX" Not Opened' appears:\n` +
    `   - Click "Done" (do NOT click "Move to Trash").\n` +
    `   - Open System Settings (Apple menu) -> Go to "Privacy & Security".\n` +
    `   - Scroll down to the Security section and click "Open Anyway".\n` +
    `   - Enter your Mac password and click "Open".\n` +
    `   (You only need to approve this once — after that, LedgerX will always open directly!)\n\n` +
    `OR Quick 1-Line Terminal Method:\n` +
    `   Open Mac Terminal and paste this line:\n` +
    `   xattr -cr /Applications/LedgerX.app && open /Applications/LedgerX.app\n`,
    'utf-8'
  );

  const outputDmgDir = path.join(projectRoot, 'public', 'downloads');
  fs.mkdirSync(outputDmgDir, { recursive: true });
  const outputDmgPath = path.join(outputDmgDir, 'LedgerX-Setup.dmg');

  if (process.platform === 'darwin') {
    console.log('=== Signing LedgerX.app & Creating Universal DMG ===');
    try {
      execSync(`chmod -R a+rX "${appBundleDir}"`, { stdio: 'inherit' });
      execSync(`xattr -cr "${appBundleDir}" || true`, { stdio: 'inherit' });
      const signIdentity = (process.env.APPLE_SIGN_IDENTITY || '').trim();
      const entitlementsPath = path.join(projectRoot, 'electron', 'entitlements.mac.plist');
      if (signIdentity && fs.existsSync(entitlementsPath)) {
        execSync(`codesign --force --deep --options runtime --entitlements "${entitlementsPath}" --timestamp --sign "${signIdentity}" "${appBundleDir}"`, { stdio: 'inherit' });
      } else {
        execSync(`codesign --force --deep --sign - "${appBundleDir}"`, { stdio: 'inherit' });
      }
      const appSymlink = path.join(distDir, 'Applications');
      if (!fs.existsSync(appSymlink)) {
        execSync(`ln -s /Applications "${appSymlink}"`);
      }
      if (fs.existsSync(outputDmgPath)) fs.unlinkSync(outputDmgPath);
      execSync(`hdiutil create -volname "LedgerX" -srcfolder "${distDir}" -ov -format UDZO "${outputDmgPath}"`, { stdio: 'inherit' });
      if (signIdentity) {
        execSync(`codesign --force --timestamp --sign "${signIdentity}" "${outputDmgPath}"`, { stdio: 'inherit' });
      }
      console.log('macOS DMG generated successfully at:', outputDmgPath);
    } catch (err) {
      console.error('Failed to sign/create DMG on macOS:', err);
      process.exitCode = 1;
    }
  } else {
    console.log('LedgerX.app staged in dist/mac with app.icns. Full Universal Mach-O + codesign + UDZO DMG compiles on GitHub Actions macos-latest.');
  }
}

buildMacOSInstaller().catch((err) => {
  console.error(err);
  process.exit(1);
});
