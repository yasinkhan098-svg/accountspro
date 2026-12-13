import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import {
  ensureAdminSupportTables,
  getAdminPortalSession,
  hasAdminPermission,
  normalizePermissions,
} from '@/lib/adminSupportService';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const session = await getAdminPortalSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasAdminPermission(session, 'manage_staff')) {
      return NextResponse.json({ error: 'Permission denied: manage_staff required' }, { status: 403 });
    }

    await ensureAdminSupportTables();
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT "id", "name", "email", "roleLabel", "permissionsJson", "isActive", "createdBy", "lastLoginAt", "createdAt", "updatedAt" FROM "AdminPortalUser" ORDER BY "id" ASC`
    );

    const staff = (rows || []).map((r) => ({
      id: Number(r.id),
      name: String(r.name || ''),
      email: String(r.email || ''),
      roleLabel: String(r.roleLabel || 'Support Staff'),
      permissions: normalizePermissions(r.permissionsJson),
      isActive: Boolean(Number(r.isActive)),
      createdBy: String(r.createdBy || ''),
      lastLoginAt: r.lastLoginAt,
      createdAt: r.createdAt,
    }));

    // Also fetch ONLY active countries currently present in registered User rows
    let registeredCountries: Array<{ country: string; count: number }> = [];
    try {
      const cRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT COALESCE(NULLIF(TRIM("country"), ''), 'India') as "country", COUNT(*) as "cnt" FROM "User" GROUP BY COALESCE(NULLIF(TRIM("country"), ''), 'India') ORDER BY "cnt" DESC`
      );
      registeredCountries = (cRows || []).map((c) => ({
        country: String(c.country || 'India'),
        count: Number(c.cnt || 0),
      }));
    } catch (_) {}

    return NextResponse.json({ staff, registeredCountries });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to list staff' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAdminPortalSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasAdminPermission(session, 'manage_staff')) {
      return NextResponse.json({ error: 'Permission denied: manage_staff required' }, { status: 403 });
    }

    await ensureAdminSupportTables();
    const body = await req.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const roleLabel = String(body.roleLabel || 'Support Executive').trim();
    const permissions = normalizePermissions(body.permissions);

    if (!name || !email || password.length < 4) {
      return NextResponse.json(
        { error: 'Name, Email/Username, and Password (min 4 chars) are required' },
        { status: 400 }
      );
    }

    const existing: any[] = await prisma.$queryRawUnsafe(
      `SELECT "id" FROM "AdminPortalUser" WHERE LOWER("email") = ? LIMIT 1`,
      email
    );
    if (existing && existing.length > 0) {
      return NextResponse.json({ error: 'A staff user with this email/username already exists' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.$executeRawUnsafe(
      `INSERT INTO "AdminPortalUser" ("name", "email", "passwordHash", "roleLabel", "permissionsJson", "isActive", "createdBy", "createdAt", "updatedAt")
       VALUES (?, ?, ?, ?, ?, 1, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      name,
      email,
      passwordHash,
      roleLabel,
      JSON.stringify(permissions),
      session.email
    );

    return NextResponse.json({ success: true, message: 'Admin staff account created successfully' }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to create staff' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getAdminPortalSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasAdminPermission(session, 'manage_staff')) {
      return NextResponse.json({ error: 'Permission denied: manage_staff required' }, { status: 403 });
    }

    await ensureAdminSupportTables();
    const body = await req.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: 'Staff id is required' }, { status: 400 });
    }

    const name = String(body.name || '').trim();
    const roleLabel = String(body.roleLabel || 'Support Executive').trim();
    const permissions = normalizePermissions(body.permissions);
    const isActive = body.isActive === false ? 0 : 1;
    const newPassword = String(body.password || '').trim();

    if (newPassword) {
      const hash = await bcrypt.hash(newPassword, 10);
      await prisma.$executeRawUnsafe(
        `UPDATE "AdminPortalUser" SET "name" = ?, "roleLabel" = ?, "permissionsJson" = ?, "isActive" = ?, "passwordHash" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ?`,
        name,
        roleLabel,
        JSON.stringify(permissions),
        isActive,
        hash,
        id
      );
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE "AdminPortalUser" SET "name" = ?, "roleLabel" = ?, "permissionsJson" = ?, "isActive" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ?`,
        name,
        roleLabel,
        JSON.stringify(permissions),
        isActive,
        id
      );
    }

    return NextResponse.json({ success: true, message: 'Staff permissions updated successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to update staff' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getAdminPortalSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasAdminPermission(session, 'manage_staff')) {
      return NextResponse.json({ error: 'Permission denied: manage_staff required' }, { status: 403 });
    }

    await ensureAdminSupportTables();
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ error: 'Staff id is required' }, { status: 400 });
    }

    await prisma.$executeRawUnsafe(`DELETE FROM "AdminPortalUser" WHERE "id" = ?`, id);
    return NextResponse.json({ success: true, message: 'Staff user removed' });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to delete staff' }, { status: 500 });
  }
}
