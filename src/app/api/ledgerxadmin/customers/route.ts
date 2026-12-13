import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { generateLicenseKey } from '@/lib/ensureLicenseTables';
import {
  ensureAdminSupportTables,
  getAdminPortalSession,
  hasAdminPermission,
  isCountryAllowedForSession,
  isCustomerPlanAllowedForSession,
} from '@/lib/adminSupportService';
import { getCountryPricing } from '@/lib/countryCurrencyPricing';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const session = await getAdminPortalSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasAdminPermission(session, 'view_customers')) {
      return NextResponse.json({ error: 'Permission denied: view_customers required' }, { status: 403 });
    }

    await ensureAdminSupportTables();

    const rawUsers: any[] = await prisma.$queryRawUnsafe(
      `SELECT "id", "name", "organizationName", "mobile", "address", "profession", "email", "plan", "subscriptionExpiry", "paymentStatus", "razorpayOrderId", "razorpayPaymentId", "licenseKey", "country", "currency", "syncExpiry", "createdAt", "updatedAt" FROM "User" ORDER BY "createdAt" DESC`
    );

    const companiesMap = new Map<number, Array<{ id: number; name: string }>>();
    try {
      const companies: any[] = await prisma.$queryRawUnsafe(
        `SELECT "id", "userId", "name" FROM "Company"`
      );
      for (const c of companies || []) {
        const uid = Number(c.userId);
        if (!uid) continue;
        if (!companiesMap.has(uid)) companiesMap.set(uid, []);
        companiesMap.get(uid)!.push({ id: Number(c.id), name: String(c.name || '') });
      }
    } catch (_) {}

    const devicesMap = new Map<number, any[]>();
    try {
      const devices: any[] = await prisma.$queryRawUnsafe(
        `SELECT "id", "userId", "machineId", "deviceName", "activatedAt", "lastSyncAt", "isActive" FROM "DeviceActivation" ORDER BY "activatedAt" DESC`
      );
      for (const d of devices || []) {
        const uid = Number(d.userId);
        if (!uid) continue;
        if (!devicesMap.has(uid)) devicesMap.set(uid, []);
        devicesMap.get(uid)!.push({
          id: Number(d.id),
          machineId: String(d.machineId || ''),
          deviceName: String(d.deviceName || 'Desktop PC'),
          activatedAt: d.activatedAt,
          lastSyncAt: d.lastSyncAt,
          isActive: Boolean(Number(d.isActive)),
        });
      }
    } catch (_) {}

    const canViewLicenseKeys = hasAdminPermission(session, 'view_license_keys');
    const nowMs = Date.now();
    const countryStatsMap = new Map<
      string,
      {
        country: string;
        currencyCode: string;
        currencySymbol: string;
        total: number;
        paid: number;
        trial: number;
        expired: number;
        pending: number;
      }
    >();

    let totalPaid = 0;
    let totalTrial = 0;
    let totalExpired = 0;
    let totalPending = 0;

    const customers: any[] = [];
    for (const u of rawUsers || []) {
      const uid = Number(u.id);
      const rawCountry = String(u.country || 'India').trim() || 'India';
      const pricing = getCountryPricing(rawCountry);
      const plan = String(u.plan || 'TRIAL').toUpperCase();
      const paymentStatus = String(u.paymentStatus || 'PENDING').toUpperCase();
      const expiryIso = u.subscriptionExpiry ? new Date(u.subscriptionExpiry).toISOString() : null;
      const expiryMs = expiryIso ? new Date(expiryIso).getTime() : null;
      const isExpired = expiryMs !== null && expiryMs < nowMs;

      // Strictly enforce Country & Plan RBAC scope BEFORE returning records or computing summaries!
      if (!isCountryAllowedForSession(session, rawCountry)) continue;
      if (!isCustomerPlanAllowedForSession(session, { plan, paymentStatus, isExpired })) continue;

      const daysLeft =
        expiryMs !== null ? Math.ceil((expiryMs - nowMs) / (1000 * 60 * 60 * 24)) : null;

      const isPaidPlan = ['MONTHLY', 'YEARLY', 'LIFETIME', 'PRO', 'ENTERPRISE'].includes(plan) && paymentStatus === 'SUCCESS';
      const isTrialPlan = plan === 'TRIAL' && paymentStatus === 'SUCCESS';

      if (isPaidPlan) totalPaid++;
      if (isTrialPlan) totalTrial++;
      if (isExpired) totalExpired++;
      if (paymentStatus === 'PENDING') totalPending++;

      // Dynamic Country Grouping: ONLY allowed countries with >= 1 visible customer appear!
      if (!countryStatsMap.has(rawCountry)) {
        countryStatsMap.set(rawCountry, {
          country: rawCountry,
          currencyCode: pricing.currencyCode,
          currencySymbol: pricing.currencySymbol,
          total: 0,
          paid: 0,
          trial: 0,
          expired: 0,
          pending: 0,
        });
      }
      const cg = countryStatsMap.get(rawCountry)!;
      cg.total++;
      if (isPaidPlan) cg.paid++;
      if (isTrialPlan) cg.trial++;
      if (isExpired) cg.expired++;
      if (paymentStatus === 'PENDING') cg.pending++;

      const userCompanies = companiesMap.get(uid) || [];
      const userDevices = devicesMap.get(uid) || [];

      customers.push({
        id: uid,
        name: String(u.name || ''),
        organizationName: String(u.organizationName || ''),
        mobile: String(u.mobile || ''),
        address: String(u.address || ''),
        profession: String(u.profession || ''),
        email: String(u.email || ''),
        plan,
        paymentStatus,
        subscriptionExpiry: expiryIso,
        syncExpiry: u.syncExpiry ? new Date(u.syncExpiry).toISOString() : null,
        isExpired,
        daysLeft,
        licenseKey: canViewLicenseKeys && u.licenseKey ? String(u.licenseKey) : null,
        razorpayOrderId: u.razorpayOrderId ? String(u.razorpayOrderId) : null,
        razorpayPaymentId: u.razorpayPaymentId ? String(u.razorpayPaymentId) : null,
        country: rawCountry,
        currency: String(u.currency || pricing.currencyCode),
        currencySymbol: pricing.currencySymbol,
        companies: userCompanies,
        devices: userDevices,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      });
    }

    const countries = Array.from(countryStatsMap.values()).sort((a, b) => b.total - a.total);

    return NextResponse.json({
      customers,
      countries,
      globalStats: {
        totalCustomers: customers.length,
        totalCountries: countries.length,
        totalPaid,
        totalTrial,
        totalExpired,
        totalPending,
      },
    });
  } catch (error: any) {
    console.error('Admin Customers GET Error:', error);
    return NextResponse.json({ error: error?.message || 'Failed to load customers' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getAdminPortalSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureAdminSupportTables();
    const body = await req.json();
    const userId = Number(body.userId);
    const action = String(body.action || '');

    if (!userId || !action) {
      return NextResponse.json({ error: 'userId and action are required' }, { status: 400 });
    }

    if (!hasAdminPermission(session, 'allow_customer_actions')) {
      return NextResponse.json(
        { error: 'Permission denied: allow_customer_actions required' },
        { status: 403 }
      );
    }

    // Enforce Country & Plan scope against the target customer record
    const targetRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT "id", "country", "plan", "paymentStatus", "subscriptionExpiry" FROM "User" WHERE "id" = ? LIMIT 1`,
      userId
    );
    if (!targetRows || targetRows.length === 0) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }
    const targetRow = targetRows[0];
    const targetCountry = String(targetRow.country || 'India').trim() || 'India';
    const targetPlan = String(targetRow.plan || 'TRIAL').toUpperCase();
    const targetStatus = String(targetRow.paymentStatus || 'PENDING').toUpperCase();
    const targetExpired =
      targetRow.subscriptionExpiry !== null &&
      targetRow.subscriptionExpiry !== undefined &&
      new Date(targetRow.subscriptionExpiry).getTime() < Date.now();

    if (
      !isCountryAllowedForSession(session, targetCountry) ||
      !isCustomerPlanAllowedForSession(session, {
        plan: targetPlan,
        paymentStatus: targetStatus,
        isExpired: targetExpired,
      })
    ) {
      return NextResponse.json(
        { error: 'Permission denied: customer is outside your assigned country or plan scope' },
        { status: 403 }
      );
    }

    if (action === 'update_profile') {
      if (!hasAdminPermission(session, 'edit_customers')) {
        return NextResponse.json({ error: 'Permission denied: edit_customers required' }, { status: 403 });
      }
      const name = String(body.name || '').trim();
      const organizationName = String(body.organizationName || '').trim();
      const mobile = String(body.mobile || '').trim();
      const address = String(body.address || '').trim();
      const profession = String(body.profession || '').trim();
      const country = String(body.country || 'India').trim() || 'India';
      const pricing = getCountryPricing(country);

      await prisma.user.update({
        where: { id: userId },
        data: { name, organizationName, mobile, address, profession },
      });
      try {
        await prisma.$executeRawUnsafe(
          `UPDATE "User" SET "country" = ?, "currency" = ? WHERE "id" = ?`,
          country,
          pricing.currencyCode,
          userId
        );
      } catch (_) {}

      return NextResponse.json({ success: true, message: 'Customer profile updated successfully' });
    }

    if (action === 'update_plan') {
      if (!hasAdminPermission(session, 'manage_plans_keys')) {
        return NextResponse.json({ error: 'Permission denied: manage_plans_keys required' }, { status: 403 });
      }
      const plan = String(body.plan || 'TRIAL').toUpperCase();
      const paymentStatus = String(body.paymentStatus || 'SUCCESS').toUpperCase();
      const extendDays = body.extendDays ? Number(body.extendDays) : 0;
      const customExpiry = body.subscriptionExpiry ? new Date(body.subscriptionExpiry) : null;

      let finalExpiry: Date;
      if (customExpiry && !isNaN(customExpiry.getTime())) {
        finalExpiry = customExpiry;
      } else if (extendDays > 0) {
        const existing = await prisma.user.findUnique({ where: { id: userId } });
        const baseMs =
          existing?.subscriptionExpiry && new Date(existing.subscriptionExpiry).getTime() > Date.now()
            ? new Date(existing.subscriptionExpiry).getTime()
            : Date.now();
        finalExpiry = new Date(baseMs + extendDays * 24 * 60 * 60 * 1000);
      } else if (plan === 'LIFETIME') {
        const d = new Date();
        d.setFullYear(d.getFullYear() + 100);
        finalExpiry = d;
      } else if (plan === 'YEARLY') {
        const d = new Date();
        d.setFullYear(d.getFullYear() + 1);
        finalExpiry = d;
      } else if (plan === 'MONTHLY') {
        const d = new Date();
        d.setMonth(d.getMonth() + 1);
        finalExpiry = d;
      } else {
        const d = new Date();
        d.setDate(d.getDate() + 7);
        finalExpiry = d;
      }

      await prisma.user.update({
        where: { id: userId },
        data: {
          plan,
          paymentStatus,
          subscriptionExpiry: finalExpiry,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Plan updated to ${plan} (valid until ${finalExpiry.toLocaleDateString()})`,
      });
    }

    if (action === 'regenerate_license') {
      if (!hasAdminPermission(session, 'manage_plans_keys')) {
        return NextResponse.json({ error: 'Permission denied: manage_plans_keys required' }, { status: 403 });
      }
      const newKey = generateLicenseKey(userId);
      await prisma.user.update({
        where: { id: userId },
        data: { licenseKey: newKey },
      });
      return NextResponse.json({ success: true, licenseKey: newKey, message: `New License Key generated: ${newKey}` });
    }

    if (action === 'reset_devices') {
      if (!hasAdminPermission(session, 'manage_plans_keys')) {
        return NextResponse.json({ error: 'Permission denied: manage_plans_keys required' }, { status: 403 });
      }
      const deviceId = body.deviceId ? Number(body.deviceId) : null;
      if (deviceId) {
        await prisma.$executeRawUnsafe(
          `UPDATE "DeviceActivation" SET "isActive" = 0 WHERE "id" = ? AND "userId" = ?`,
          deviceId,
          userId
        );
      } else {
        await prisma.$executeRawUnsafe(
          `UPDATE "DeviceActivation" SET "isActive" = 0 WHERE "userId" = ?`,
          userId
        );
      }
      return NextResponse.json({ success: true, message: 'Device hardware lock reset successfully' });
    }

    if (action === 'reset_password') {
      if (!hasAdminPermission(session, 'manage_plans_keys') && !hasAdminPermission(session, 'edit_customers')) {
        return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
      }
      const newPassword = String(body.newPassword || '').trim();
      if (newPassword.length < 4) {
        return NextResponse.json({ error: 'New password must be at least 4 characters' }, { status: 400 });
      }
      const hashed = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id: userId },
        data: { password: hashed },
      });
      return NextResponse.json({ success: true, message: 'Customer password reset successfully' });
    }

    if (action === 'toggle_suspend') {
      if (!hasAdminPermission(session, 'delete_or_suspend')) {
        return NextResponse.json({ error: 'Permission denied: delete_or_suspend required' }, { status: 403 });
      }
      const nextStatus = body.suspend ? 'SUSPENDED' : 'SUCCESS';
      await prisma.user.update({
        where: { id: userId },
        data: { paymentStatus: nextStatus },
      });
      return NextResponse.json({
        success: true,
        message: body.suspend ? 'Customer account suspended' : 'Customer account reactivated',
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    console.error('Admin Customer PATCH Error:', error);
    return NextResponse.json({ error: error?.message || 'Update failed' }, { status: 500 });
  }
}
