import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { prisma } from './prisma';
import { ensureLicenseTables } from './ensureLicenseTables';

export interface AllowedPlanScopes {
  all_plans: boolean;
  paid_only: boolean;
  free_trial: boolean;
  expired_plan: boolean;
  pending_plan: boolean;
}

export interface AdminPermissions {
  view_customers: boolean;
  view_license_keys: boolean;
  allow_customer_actions: boolean;
  edit_customers: boolean;
  manage_plans_keys: boolean;
  manage_complaints: boolean;
  manage_staff: boolean;
  delete_or_suspend: boolean;
  countryAccessMode: 'ALL' | 'SELECTED';
  allowedCountries: string[];
  allowedPlans: AllowedPlanScopes;
}

export const DEFAULT_PLAN_SCOPES: AllowedPlanScopes = {
  all_plans: true,
  paid_only: true,
  free_trial: true,
  expired_plan: true,
  pending_plan: true,
};

export const DEFAULT_STAFF_PERMISSIONS: AdminPermissions = {
  view_customers: true,
  view_license_keys: false,
  allow_customer_actions: false,
  edit_customers: false,
  manage_plans_keys: false,
  manage_complaints: true,
  manage_staff: false,
  delete_or_suspend: false,
  countryAccessMode: 'ALL',
  allowedCountries: [],
  allowedPlans: { ...DEFAULT_PLAN_SCOPES },
};

export const FULL_ADMIN_PERMISSIONS: AdminPermissions = {
  view_customers: true,
  view_license_keys: true,
  allow_customer_actions: true,
  edit_customers: true,
  manage_plans_keys: true,
  manage_complaints: true,
  manage_staff: true,
  delete_or_suspend: true,
  countryAccessMode: 'ALL',
  allowedCountries: [],
  allowedPlans: { ...DEFAULT_PLAN_SCOPES },
};

export interface AdminPortalSession {
  userId: number; // -1 for Master Super Admin
  email: string;
  name: string;
  roleLabel: string;
  isSuperAdmin: boolean;
  permissions: AdminPermissions;
}

const ADMIN_TOKEN_SECRET =
  process.env.ADMIN_PORTAL_SECRET ||
  process.env.LICENSE_SIGNING_SECRET ||
  'ledgerx_erp_secret_admin_portal_signing_key_2027';

let supportTablesEnsured = false;

export async function ensureAdminSupportTables() {
  await ensureLicenseTables();
  if (supportTablesEnsured) return;

  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "AdminPortalUser" (
        "id" INTEGER PRIMARY KEY AUTOINCREMENT,
        "name" TEXT NOT NULL,
        "email" TEXT NOT NULL UNIQUE,
        "passwordHash" TEXT NOT NULL,
        "roleLabel" TEXT NOT NULL DEFAULT 'Support Staff',
        "permissionsJson" TEXT NOT NULL DEFAULT '{}',
        "isActive" INTEGER NOT NULL DEFAULT 1,
        "sessionToken" TEXT,
        "createdBy" TEXT,
        "lastLoginAt" DATETIME,
        "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
  } catch (_) {}

  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "SupportComplaint" (
        "id" INTEGER PRIMARY KEY AUTOINCREMENT,
        "ticketNo" TEXT NOT NULL UNIQUE,
        "customerName" TEXT NOT NULL,
        "mobile" TEXT NOT NULL,
        "address" TEXT NOT NULL,
        "registeredUsername" TEXT NOT NULL,
        "complaintText" TEXT NOT NULL,
        "screenshotsJson" TEXT NOT NULL DEFAULT '[]',
        "screenshotCount" INTEGER NOT NULL DEFAULT 0,
        "country" TEXT DEFAULT 'Unknown',
        "emailSent" INTEGER NOT NULL DEFAULT 0,
        "emailError" TEXT,
        "status" TEXT NOT NULL DEFAULT 'OPEN',
        "adminNotes" TEXT,
        "resolvedBy" TEXT,
        "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
  } catch (_) {}

  try {
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "SupportComplaint_status_idx" ON "SupportComplaint"("status");`
    );
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "AdminPortalUser_email_idx" ON "AdminPortalUser"("email");`
    );
  } catch (_) {}

  supportTablesEnsured = true;
}

export function normalizePermissions(raw: any): AdminPermissions {
  let obj: any = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      obj = {};
    }
  }

  const rawPlans = obj?.allowedPlans;
  const hasExplicitPlanScope = rawPlans && typeof rawPlans === 'object';
  const allPlansFlag = hasExplicitPlanScope ? Boolean(rawPlans.all_plans) : true;
  const allowedPlans: AllowedPlanScopes = hasExplicitPlanScope
    ? {
        all_plans: allPlansFlag,
        paid_only: allPlansFlag || Boolean(rawPlans.paid_only),
        free_trial: allPlansFlag || Boolean(rawPlans.free_trial),
        expired_plan: allPlansFlag || Boolean(rawPlans.expired_plan),
        pending_plan: allPlansFlag || Boolean(rawPlans.pending_plan),
      }
    : { ...DEFAULT_PLAN_SCOPES };

  const countryAccessMode: 'ALL' | 'SELECTED' =
    obj?.countryAccessMode === 'SELECTED' ? 'SELECTED' : 'ALL';

  const allowedCountries: string[] = Array.isArray(obj?.allowedCountries)
    ? obj.allowedCountries.map((c: any) => String(c || '').trim()).filter(Boolean)
    : [];

  return {
    view_customers: Boolean(obj?.view_customers),
    view_license_keys: Boolean(obj?.view_license_keys),
    allow_customer_actions: Boolean(obj?.allow_customer_actions),
    edit_customers: Boolean(obj?.edit_customers),
    manage_plans_keys: Boolean(obj?.manage_plans_keys),
    manage_complaints: Boolean(obj?.manage_complaints),
    manage_staff: Boolean(obj?.manage_staff),
    delete_or_suspend: Boolean(obj?.delete_or_suspend),
    countryAccessMode,
    allowedCountries,
    allowedPlans,
  };
}

export function isCountryAllowedForSession(
  session: AdminPortalSession | null,
  country: string
): boolean {
  if (!session) return false;
  if (session.isSuperAdmin) return true;
  if (session.permissions.countryAccessMode === 'ALL') return true;
  const target = String(country || '').trim().toLowerCase();
  return (session.permissions.allowedCountries || []).some(
    (c) => c.trim().toLowerCase() === target
  );
}

export function isCustomerPlanAllowedForSession(
  session: AdminPortalSession | null,
  customer: { plan: string; paymentStatus: string; isExpired: boolean }
): boolean {
  if (!session) return false;
  if (session.isSuperAdmin) return true;
  const ap = session.permissions.allowedPlans;
  if (!ap || ap.all_plans) return true;

  const plan = String(customer.plan || '').toUpperCase();
  const status = String(customer.paymentStatus || '').toUpperCase();
  const isPaid =
    ['MONTHLY', 'YEARLY', 'LIFETIME', 'PRO', 'ENTERPRISE'].includes(plan) &&
    status === 'SUCCESS';
  const isTrial = plan === 'TRIAL';
  const isExpired = Boolean(customer.isExpired);
  const isPending = status === 'PENDING';

  return Boolean(
    (ap.paid_only && isPaid) ||
      (ap.free_trial && isTrial) ||
      (ap.expired_plan && isExpired) ||
      (ap.pending_plan && isPending)
  );
}

export function createAdminPortalToken(payload: {
  userId: number;
  email: string;
  name: string;
  roleLabel: string;
  isSuperAdmin: boolean;
}): string {
  const data = {
    ...payload,
    exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const b64 = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(b64).digest('base64url');
  return `lxadm_${b64}.${sig}`;
}

export async function getAdminPortalSession(req: Request): Promise<AdminPortalSession | null> {
  try {
    const authHeader = req.headers.get('authorization') || req.headers.get('Authorization') || '';
    let token = '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
    if (!token) {
      const cookieHeader = req.headers.get('cookie') || '';
      const match = cookieHeader.match(/(?:^|;\s*)lx_admin_token=([^;]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }
    if (!token || !token.startsWith('lxadm_')) return null;

    const raw = token.slice(6);
    const parts = raw.split('.');
    if (parts.length !== 2) return null;
    const [b64, sig] = parts;

    const expectedSig = crypto
      .createHmac('sha256', ADMIN_TOKEN_SECRET)
      .update(b64)
      .digest('base64url');
    if (sig !== expectedSig) return null;

    const decoded = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!decoded || !decoded.exp || Date.now() > Number(decoded.exp)) {
      return null;
    }

    if (decoded.isSuperAdmin && Number(decoded.userId) === -1) {
      return {
        userId: -1,
        email: String(decoded.email || ''),
        name: String(decoded.name || 'Super Admin'),
        roleLabel: 'Master Super Admin',
        isSuperAdmin: true,
        permissions: FULL_ADMIN_PERMISSIONS,
      };
    }

    await ensureAdminSupportTables();
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM "AdminPortalUser" WHERE "id" = ? LIMIT 1`,
      Number(decoded.userId)
    );
    if (!rows || rows.length === 0) return null;
    const staff = rows[0];
    if (!Number(staff.isActive)) return null;

    return {
      userId: Number(staff.id),
      email: String(staff.email),
      name: String(staff.name),
      roleLabel: String(staff.roleLabel || 'Support Staff'),
      isSuperAdmin: false,
      permissions: normalizePermissions(staff.permissionsJson),
    };
  } catch {
    return null;
  }
}

export function hasAdminPermission(
  session: AdminPortalSession | null,
  perm: keyof AdminPermissions
): boolean {
  if (!session) return false;
  if (session.isSuperAdmin) return true;
  return Boolean(session.permissions?.[perm]);
}

export interface ScreenshotInput {
  name: string;
  type: string;
  dataUrl: string;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendComplaintEmailToSupport(params: {
  ticketNo: string;
  customerName: string;
  mobile: string;
  address: string;
  registeredUsername: string;
  complaintText: string;
  country: string;
  screenshots: ScreenshotInput[];
}): Promise<{ sent: boolean; provider: string; error?: string }> {
  const supportEmail = process.env.SUPPORT_TO_EMAIL || 'ledgerxerp@gmail.com';
  const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER || '';
  const smtpPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '';
  const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const resendApiKey = process.env.RESEND_API_KEY || '';

  const subject = `[LedgerX Help #${params.ticketNo}] Complaint from ${params.customerName} (${params.registeredUsername})`;

  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 680px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #0f172a 0%, #1c5282 100%); color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px;">🎧 New Customer Complaint — ${escapeHtml(params.ticketNo)}</h2>
        <p style="margin: 6px 0 0; font-size: 13px; color: #cbd5e1;">Submitted via www.ledgerxerp.com Help Portal</p>
      </div>
      <div style="padding: 22px 24px; background: #ffffff; color: #0f172a;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px;">
          <tr><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 700; width: 190px; color: #475569;">Ticket No:</td><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 800; color: #1c5282;">${escapeHtml(params.ticketNo)}</td></tr>
          <tr><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #475569;">Customer Name:</td><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(params.customerName)}</td></tr>
          <tr><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #475569;">Mobile Number:</td><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(params.mobile)}</td></tr>
          <tr><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #475569;">Registered Username:</td><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(params.registeredUsername)}</td></tr>
          <tr><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #475569;">Address:</td><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(params.address)}</td></tr>
          <tr><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #475569;">Detected Country:</td><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(params.country)}</td></tr>
          <tr><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #475569;">Screenshots Attached:</td><td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9;">${params.screenshots.length}</td></tr>
        </table>
        <div style="background: #f8fafc; border-left: 4px solid #1c5282; padding: 14px 16px; border-radius: 6px;">
          <div style="font-size: 12px; font-weight: 800; color: #475569; text-transform: uppercase; margin-bottom: 6px;">Complaint Details:</div>
          <div style="white-space: pre-wrap; font-size: 14px; line-height: 1.6; color: #0f172a;">${escapeHtml(params.complaintText)}</div>
        </div>
      </div>
    </div>
  `;

  const attachments = params.screenshots
    .map((shot, idx) => {
      const match = String(shot.dataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) return null;
      const mime = match[1];
      const ext = mime.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
      const filename = shot.name ? shot.name.replace(/[^a-zA-Z0-9._-]/g, '_') : `screenshot_${idx + 1}.${ext}`;
      return {
        filename,
        content: Buffer.from(match[2], 'base64'),
        contentType: mime,
        base64Raw: match[2],
      };
    })
    .filter(Boolean) as Array<{ filename: string; content: Buffer; contentType: string; base64Raw: string }>;

  // 1. Prefer SMTP / Gmail App Password via Nodemailer
  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: `"LedgerX Help Desk" <${smtpUser}>`,
        to: supportEmail,
        replyTo: params.registeredUsername.includes('@') ? params.registeredUsername : undefined,
        subject,
        html: htmlBody,
        attachments: attachments.map((a) => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType,
        })),
      });

      return { sent: true, provider: 'smtp' };
    } catch (err: any) {
      return {
        sent: false,
        provider: 'smtp',
        error: err?.message || 'SMTP send failed',
      };
    }
  }

  // 2. Fallback: Resend HTTP API if RESEND_API_KEY is configured
  if (resendApiKey) {
    try {
      const fromAddr = process.env.RESEND_FROM_EMAIL || 'LedgerX Help Desk <onboarding@resend.dev>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [supportEmail],
          subject,
          html: htmlBody,
          attachments: attachments.map((a) => ({
            filename: a.filename,
            content: a.base64Raw,
          })),
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return { sent: false, provider: 'resend', error: errText || `HTTP ${res.status}` };
      }
      return { sent: true, provider: 'resend' };
    } catch (err: any) {
      return { sent: false, provider: 'resend', error: err?.message || 'Resend send failed' };
    }
  }

  return {
    sent: false,
    provider: 'none',
    error: 'Email transport not configured (set SMTP_USER & SMTP_PASS or RESEND_API_KEY in environment)',
  };
}
