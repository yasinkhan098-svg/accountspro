import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import {
  ensureAdminSupportTables,
  sendComplaintEmailToSupport,
  ScreenshotInput,
} from '@/lib/adminSupportService';

export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    await ensureAdminSupportTables();
    const body = await req.json();

    const name = String(body.name || '').trim();
    const mobile = String(body.mobile || '').trim();
    const address = String(body.address || '').trim();
    const registeredUsername = String(body.registeredUsername || '').trim();
    const complaintText = String(body.complaint || '').trim();
    const rawScreenshots = Array.isArray(body.screenshots) ? body.screenshots : [];

    if (!name || !mobile || !address || !registeredUsername || !complaintText) {
      return NextResponse.json(
        { error: 'Please fill in all required fields (Name, Mobile No, Address, Registered Username, and Complaint).' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (rawScreenshots.length < 1 || rawScreenshots.length > 3) {
      return NextResponse.json(
        { error: 'Please upload between 1 and 3 screenshot images.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const screenshots: ScreenshotInput[] = [];
    for (let i = 0; i < rawScreenshots.length; i++) {
      const item = rawScreenshots[i];
      const dataUrl = String(item?.dataUrl || '');
      if (!dataUrl.startsWith('data:image/')) {
        return NextResponse.json(
          { error: `Screenshot #${i + 1} is not a valid image format.` },
          { status: 400, headers: corsHeaders }
        );
      }
      if (dataUrl.length > 2 * 1024 * 1024) {
        return NextResponse.json(
          { error: `Screenshot #${i + 1} is too large. Please upload images under 1.5 MB each.` },
          { status: 400, headers: corsHeaders }
        );
      }
      screenshots.push({
        name: String(item?.name || `screenshot_${i + 1}.jpg`),
        type: String(item?.type || 'image/jpeg'),
        dataUrl,
      });
    }

    // Strictly verify that the customer is already registered in LedgerX ERP database
    // (All plans are allowed: Free Trial, Monthly, Yearly, Lifetime — active or expired)
    const cleanUser = registeredUsername.trim().toLowerCase();
    let matchedUsers: any[] = [];
    try {
      matchedUsers = await prisma.$queryRawUnsafe(
        `SELECT "id", "email", "country", "plan", "paymentStatus" FROM "User" WHERE LOWER(TRIM("email")) = ? LIMIT 1`,
        cleanUser
      );
    } catch (lookupErr: any) {
      console.error('Help complaint user verification error:', lookupErr);
      return NextResponse.json(
        { error: 'Could not verify account registration right now. Please try again.' },
        { status: 500, headers: corsHeaders }
      );
    }

    if (!matchedUsers || matchedUsers.length === 0) {
      return NextResponse.json(
        {
          error:
            'This Registered Username / Email is not registered on LedgerX ERP. Please register your account on www.ledgerxerp.com first, and then submit your complaint.',
          code: 'NOT_REGISTERED',
        },
        { status: 403, headers: corsHeaders }
      );
    }

    let resolvedCountry = String(body.country || '').trim();
    if (matchedUsers[0]?.country) {
      resolvedCountry = String(matchedUsers[0].country);
    }

    if (!resolvedCountry) {
      const cfCountry = req.headers.get('cf-ipcountry') || req.headers.get('x-vercel-ip-country') || '';
      resolvedCountry = cfCountry ? cfCountry.toUpperCase() : 'International';
    }

    const ticketNo = `CMP-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const screenshotsJson = JSON.stringify(screenshots);

    // 1. Always save permanently in database first
    await prisma.$executeRawUnsafe(
      `INSERT INTO "SupportComplaint" ("ticketNo", "customerName", "mobile", "address", "registeredUsername", "complaintText", "screenshotsJson", "screenshotCount", "country", "emailSent", "status", "createdAt", "updatedAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'OPEN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      ticketNo,
      name,
      mobile,
      address,
      registeredUsername,
      complaintText,
      screenshotsJson,
      screenshots.length,
      resolvedCountry
    );

    // 2. Dispatch directly to ledgerxerp@gmail.com with attached screenshots
    const emailResult = await sendComplaintEmailToSupport({
      ticketNo,
      customerName: name,
      mobile,
      address,
      registeredUsername,
      complaintText,
      country: resolvedCountry,
      screenshots,
    });

    try {
      await prisma.$executeRawUnsafe(
        `UPDATE "SupportComplaint" SET "emailSent" = ?, "emailError" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "ticketNo" = ?`,
        emailResult.sent ? 1 : 0,
        emailResult.error || null,
        ticketNo
      );
    } catch (_) {}

    return NextResponse.json(
      {
        success: true,
        ticketNo,
        emailSent: emailResult.sent,
        provider: emailResult.provider,
        message: emailResult.sent
          ? `Your complaint (#${ticketNo}) and ${screenshots.length} screenshot(s) have been sent directly to ledgerxerp@gmail.com.`
          : `Your complaint (#${ticketNo}) has been recorded with ${screenshots.length} screenshot(s) for our support team at ledgerxerp@gmail.com.`,
        emailWarning: emailResult.sent ? undefined : emailResult.error,
      },
      { status: 201, headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('Complaint submission error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to submit complaint. Please try again.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
