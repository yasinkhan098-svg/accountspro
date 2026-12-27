import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { createZipBuffer } from '@/lib/zipBuilder';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const osType = (searchParams.get('os') || 'windows').toLowerCase();
    const clientType = (searchParams.get('type') || searchParams.get('client') || 'host').toLowerCase();
    const format = (searchParams.get('format') || '').toLowerCase();

    const isMac = osType === 'mac' || osType === 'macos' || osType === 'darwin' || osType.includes('apple');
    const wantsZip = format === 'zip' || osType.includes('zip');

    let targetFilename = '';
    let exeSourceFilename = '';
    let bundleTitle = 'LedgerX Desktop (Offline Edition)';

    if (clientType === 'client' || clientType === 'lan' || clientType === 'lan-client') {
      bundleTitle = 'LedgerX LAN Client Terminal';
      if (isMac) {
        targetFilename = wantsZip ? 'LedgerX-Client-macOS.zip' : 'LedgerX-Client-Setup.dmg';
      } else {
        exeSourceFilename = 'LedgerX-Client-Setup.exe';
        targetFilename = wantsZip ? 'LedgerX-Client-Windows.zip' : exeSourceFilename;
      }
    } else if (clientType === 'online-client' || clientType === 'online' || clientType === 'cloud') {
      bundleTitle = 'LedgerX Online Cloud Client';
      if (isMac) {
        targetFilename = wantsZip ? 'LedgerX-Online-Client-macOS.zip' : 'LedgerX-Online-Client.dmg';
      } else {
        exeSourceFilename = 'LedgerX-Online-Client.exe';
        targetFilename = wantsZip ? 'LedgerX-Online-Client-Windows.zip' : exeSourceFilename;
      }
    } else {
      if (isMac) {
        targetFilename = wantsZip ? 'LedgerX-macOS.zip' : 'LedgerX-Setup.dmg';
      } else {
        exeSourceFilename = 'LedgerX-Setup.exe';
        targetFilename = wantsZip ? 'LedgerX-Setup-Windows.zip' : exeSourceFilename;
      }
    }

    const downloadsDir = path.join(process.cwd(), 'public', 'downloads');
    const filePath = path.join(downloadsDir, targetFilename);

    // Do not serve tiny un-compiled macOS placeholder DMGs (< 500 KB); redirect to GitHub Releases macOS-latest Universal signed DMG
    const isValidLocalFile = fs.existsSync(filePath) && (
      !targetFilename.endsWith('.dmg') || fs.statSync(filePath).size >= 500 * 1024
    );

    if (isValidLocalFile) {
      const fileBuffer = fs.readFileSync(filePath);
      let contentType = 'application/octet-stream';
      if (targetFilename.endsWith('.dmg')) {
        contentType = 'application/x-apple-diskimage';
      } else if (targetFilename.endsWith('.zip')) {
        contentType = 'application/zip';
      } else if (targetFilename.endsWith('.exe')) {
        contentType = 'application/vnd.microsoft.portable-executable';
      }

      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${targetFilename}"`,
          'Content-Length': fileBuffer.length.toString(),
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    // Dynamic fallback: if Windows .zip requested and matching .exe exists locally, bundle on the fly
    if (!isMac && wantsZip && exeSourceFilename) {
      const exePath = path.join(downloadsDir, exeSourceFilename);
      if (fs.existsSync(exePath)) {
        const exeData = fs.readFileSync(exePath);
        const readmeData = Buffer.from(
          `${bundleTitle} - Quick Installation Guide\r\n` +
          `=================================================\r\n` +
          `1. Right-click this .zip folder -> Extract All (or open it).\r\n` +
          `2. Double-click "${exeSourceFilename}" to start Setup.\r\n` +
          `3. If Windows SmartScreen appears: click "More info" -> "Run anyway".\r\n`,
          'utf8'
        );
        const zipBuffer = createZipBuffer([
          { name: exeSourceFilename, data: exeData },
          { name: 'README-FirstRun.txt', data: readmeData },
        ]);
        return new NextResponse(new Uint8Array(zipBuffer), {
          status: 200,
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': `attachment; filename="${targetFilename}"`,
            'Content-Length': zipBuffer.length.toString(),
            'Cache-Control': 'public, max-age=3600',
          },
        });
      }
    }

    // Fallback redirect to GitHub release mirror
    const mirrorUrl = `https://github.com/yasinkhan098-svg/accountspro/releases/latest/download/${targetFilename}`;
    return NextResponse.redirect(mirrorUrl, 302);
  } catch (error: any) {
    console.error('Download route error:', error);
    return NextResponse.json({ error: 'Internal server error while serving file' }, { status: 500 });
  }
}
