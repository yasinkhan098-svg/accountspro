import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import {
  ensureAdminSupportTables,
  createAdminPortalToken,
  getAdminPortalSession,
  normalizePermissions,
  FULL_ADMIN_PERMISSIONS,
} from '@/lib/adminSupportService';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const session = await getAdminPortalSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user: session });
}

export async function POST(req: Request) {
  try {
    await ensureAdminSupportTables();
    const { email, password } = await req.json();

    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanEmail || !rawPassword) {
      return NextResponse.json({ error: 'Email / Username and password are required' }, { status: 400 });
    }

    // 1. Check Master Super Admin credentials (.env + built-in master admin)
    const envAdminEmail = (process.env.ADMIN_EMAIL || 'admin@ledgerx.com').trim().toLowerCase();
    const envAdminPass = process.env.ADMIN_PASSWORD || 'admin123';

    const isSuperAdminMatch =
      (cleanEmail === envAdminEmail && rawPassword === envAdminPass) ||
      (cleanEmail === 'ledgerxerp@gmail.com' && rawPassword === envAdminPass) ||
      (cleanEmail === 'yasin.khan098@gmail.com' && rawPassword === envAdminPass);

    if (isSuperAdminMatch) {
      const token = createAdminPortalToken({
        userId: -1,
        email: cleanEmail,
        name: 'Yasin (Super Admin)',
        roleLabel: 'Master Super Admin',
        isSuperAdmin: true,
      });

      const userPayload = {
        userId: -1,
        email: cleanEmail,
        name: 'Yasin (Super Admin)',
        roleLabel: 'Master Super Admin',
        isSuperAdmin: true,
        permissions: FULL_ADMIN_PERMISSIONS,
      };

      const res = NextResponse.json({
        success: true,
        token,
        user: userPayload,
      });
      res.cookies.set('lx_admin_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 24 * 60 * 60,
      });
      return res;
    }

    // 2. Check RBAC Staff Users in AdminPortalUser table
    const staffRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM "AdminPortalUser" WHERE LOWER("email") = ? LIMIT 1`,
      cleanEmail
    );

    if (!staffRows || staffRows.length === 0) {
      return NextResponse.json({ error: 'Invalid Admin / Staff credentials' }, { status: 401 });
    }

    const staff = staffRows[0];
    if (!Number(staff.isActive)) {
      return NextResponse.json(
        { error: 'Your admin portal staff account has been disabled by Master Admin.' },
        { status: 403 }
      );
    }

    const passMatch = await bcrypt.compare(rawPassword, String(staff.passwordHash || ''));
    if (!passMatch) {
      return NextResponse.json({ error: 'Invalid Admin / Staff credentials' }, { status: 401 });
    }

    const permissions = normalizePermissions(staff.permissionsJson);
    const token = createAdminPortalToken({
      userId: Number(staff.id),
      email: String(staff.email),
      name: String(staff.name),
      roleLabel: String(staff.roleLabel || 'Support Staff'),
      isSuperAdmin: false,
    });

    try {
      await prisma.$executeRawUnsafe(
        `UPDATE "AdminPortalUser" SET "lastLoginAt" = CURRENT_TIMESTAMP, "sessionToken" = ? WHERE "id" = ?`,
        token,
        Number(staff.id)
      );
    } catch (_) {}

    const userPayload = {
      userId: Number(staff.id),
      email: String(staff.email),
      name: String(staff.name),
      roleLabel: String(staff.roleLabel || 'Support Staff'),
      isSuperAdmin: false,
      permissions,
    };

    const res = NextResponse.json({
      success: true,
      token,
      user: userPayload,
    });
    res.cookies.set('lx_admin_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60,
    });
    return res;
  } catch (error: any) {
    console.error('Admin Portal Auth Error:', error);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set('lx_admin_token', '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
