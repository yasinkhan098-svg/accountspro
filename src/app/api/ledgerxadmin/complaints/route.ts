import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureAdminSupportTables, getAdminPortalSession, hasAdminPermission } from '@/lib/adminSupportService';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const session = await getAdminPortalSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasAdminPermission(session, 'manage_complaints')) {
      return NextResponse.json({ error: 'Permission denied: manage_complaints required' }, { status: 403 });
    }

    await ensureAdminSupportTables();
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM "SupportComplaint" ORDER BY "createdAt" DESC LIMIT 200`
    );

    const complaints = (rows || []).map((r) => {
      let screenshots: any[] = [];
      try {
        screenshots = JSON.parse(String(r.screenshotsJson || '[]'));
      } catch {
        screenshots = [];
      }
      return {
        id: Number(r.id),
        ticketNo: String(r.ticketNo || ''),
        customerName: String(r.customerName || ''),
        mobile: String(r.mobile || ''),
        address: String(r.address || ''),
        registeredUsername: String(r.registeredUsername || ''),
        complaintText: String(r.complaintText || ''),
        screenshots,
        screenshotCount: Number(r.screenshotCount || screenshots.length || 0),
        country: String(r.country || 'International'),
        emailSent: Boolean(Number(r.emailSent)),
        emailError: r.emailError ? String(r.emailError) : null,
        status: String(r.status || 'OPEN'),
        adminNotes: r.adminNotes ? String(r.adminNotes) : '',
        resolvedBy: r.resolvedBy ? String(r.resolvedBy) : '',
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    });

    return NextResponse.json({ complaints });
  } catch (error: any) {
    console.error('Admin Complaints GET Error:', error);
    return NextResponse.json({ error: error?.message || 'Failed to fetch complaints' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getAdminPortalSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasAdminPermission(session, 'manage_complaints')) {
      return NextResponse.json({ error: 'Permission denied: manage_complaints required' }, { status: 403 });
    }

    await ensureAdminSupportTables();
    const body = await req.json();
    const id = Number(body.id);
    const status = String(body.status || 'OPEN').toUpperCase();
    const adminNotes = String(body.adminNotes || '');

    if (!id) {
      return NextResponse.json({ error: 'Complaint id is required' }, { status: 400 });
    }

    await prisma.$executeRawUnsafe(
      `UPDATE "SupportComplaint" SET "status" = ?, "adminNotes" = ?, "resolvedBy" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ?`,
      status,
      adminNotes,
      session.name,
      id
    );

    return NextResponse.json({ success: true, message: 'Complaint updated successfully' });
  } catch (error: any) {
    console.error('Admin Complaints PATCH Error:', error);
    return NextResponse.json({ error: error?.message || 'Failed to update complaint' }, { status: 500 });
  }
}
