import { NextResponse } from 'next/server';
import { prisma } from './prisma';
import { getAuthenticatedUser } from './auth';

export interface TenantAuthSuccess {
  ok: true;
  user: any;
  company: any | null;
}

export interface TenantAuthFailure {
  ok: false;
  response: NextResponse;
}

export type TenantAuthResult = TenantAuthSuccess | TenantAuthFailure;

/**
 * Verifies that a user owns the target companyId (strictly userId === user.id, never userId: null).
 * Admin user (id === -1) is allowed to access any existing company.
 */
export async function findOwnedCompany(user: any, companyId: number) {
  const cid = Number(companyId);
  if (!cid || isNaN(cid) || cid <= 0) return null;
  if (Number(user?.id) === -1) {
    return prisma.company.findUnique({ where: { id: cid } });
  }
  return prisma.company.findFirst({
    where: {
      id: cid,
      userId: Number(user.id),
    },
  });
}

/**
 * Authenticates the caller from Bearer/license headers and optionally verifies ownership of companyId.
 * Returns HTTP 401 if unauthenticated or HTTP 403 if the company belongs to another user.
 */
export async function requireAuthorizedCompany(
  req: Request,
  explicitCompanyId?: number | string | null,
  requireCompany = false
): Promise<TenantAuthResult> {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Unauthorized: please sign in to continue.' },
        { status: 401 }
      ),
    };
  }

  let cid = explicitCompanyId !== undefined && explicitCompanyId !== null && explicitCompanyId !== ''
    ? parseInt(String(explicitCompanyId), 10)
    : NaN;

  if (isNaN(cid)) {
    try {
      const { searchParams } = new URL(req.url);
      const qCid = searchParams.get('companyId');
      if (qCid) cid = parseInt(qCid, 10);
    } catch { }
  }

  if (requireCompany && (isNaN(cid) || cid <= 0)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'companyId is required.' },
        { status: 400 }
      ),
    };
  }

  if (!isNaN(cid) && cid > 0) {
    const company = await findOwnedCompany(user, cid);
    if (!company) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: 'Forbidden: company not found or belongs to another account.' },
          { status: 403 }
        ),
      };
    }
    return { ok: true, user, company };
  }

  return { ok: true, user, company: null };
}

/**
 * Returns all company IDs owned by the authenticated user (used when GET omits companyId).
 */
export async function getOwnedCompanyIds(user: any): Promise<number[]> {
  if (Number(user?.id) === -1) {
    const all = await prisma.company.findMany({ select: { id: true } });
    return all.map(c => c.id);
  }
  const rows = await prisma.company.findMany({
    where: { userId: Number(user.id) },
    select: { id: true },
  });
  return rows.map(c => c.id);
}
