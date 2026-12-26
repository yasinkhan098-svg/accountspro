import { NextResponse } from 'next/server';
import { prisma } from './prisma';

/**
 * Storage Quota Service for LedgerX Cloud Platform
 *
 * Strict 10 MB Online Storage Quota per registered user with FIFO rolling auto-refresh:
 * - Maximum online cloud storage per user: 10 MB (10,485,760 bytes).
 * - Offline Desktop App stores unlimited data locally on the user's own computer.
 * - IMMUTABLE PROTECTED WHITELIST (NEVER DELETED):
 *     1. User credentials, plan, payment status, subscriptionExpiry.
 *     2. Software License Keys & Hardware Locks (licenseKey, DeviceActivation).
 *     3. Company metadata & dashboard tokens.
 * - ROLLING FIFO REFRESH ZONE (9.5 MB - 10 MB):
 *     Automatically prunes oldest AuditTrail entries, oldest historical cloud Vouchers,
 *     and cached dashboardSnapshots so total online usage stays under 10 MB.
 *     If core masters/payload still exceed 10 MB, returns 413 so online DB stays protected.
 */

export const MAX_USER_STORAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const PRUNE_TRIGGER_BYTES = 9.5 * 1024 * 1024;   // 9.5 MB (95% watermark)

export interface UserStorageReport {
  userId: number;
  totalBytes: number;
  maxBytes: number;
  usagePercent: number;
  isNearQuota: boolean;
  isOverLimit: boolean;
  breakdown: {
    auditTrailBytes: number;
    voucherBytes: number;
    snapshotBytes: number;
    otherBytes: number;
  };
}

export function estimatePayloadBytes(payload: any): number {
  if (!payload) return 0;
  try {
    return Buffer.byteLength(typeof payload === 'string' ? payload : JSON.stringify(payload), 'utf8');
  } catch {
    return 1024;
  }
}

/**
 * Calculates current online cloud storage usage for a given user in bytes.
 */
export async function getUserStorageBytes(userId: number): Promise<UserStorageReport> {
  const uid = Number(userId);
  if (!uid || isNaN(uid) || uid <= 0) {
    return {
      userId: uid || 0,
      totalBytes: 0,
      maxBytes: MAX_USER_STORAGE_BYTES,
      usagePercent: 0,
      isNearQuota: false,
      isOverLimit: false,
      breakdown: { auditTrailBytes: 0, voucherBytes: 0, snapshotBytes: 0, otherBytes: 0 },
    };
  }

  try {
    // 1. AuditTrail bytes
    const auditRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT COALESCE(SUM(LENGTH(COALESCE("details", '')) + LENGTH(COALESCE("narration", '')) + 220), 0) as bytes
      FROM "AuditTrail"
      WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)
    `, uid);
    const auditTrailBytes = Number(auditRes?.[0]?.bytes || 0);

    // 2. Company logos + Dashboard Snapshot bytes
    const snapRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT COALESCE(SUM(LENGTH(COALESCE("dashboardSnapshot", '')) + LENGTH(COALESCE("logo", '')) + 600), 0) as bytes
      FROM "Company"
      WHERE "userId" = ?
    `, uid);
    const snapshotBytes = Number(snapRes?.[0]?.bytes || 0);

    // 3. Cloud Vouchers + VoucherEntry + InventoryEntry bytes
    const vchRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT
        COALESCE((SELECT SUM(LENGTH(COALESCE("narration", '')) + LENGTH(COALESCE("partyDetails", '')) + LENGTH(COALESCE("dispatchDetails", '')) + 320)
          FROM "Voucher" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)), 0) +
        COALESCE((SELECT COUNT(*) * 180 FROM "VoucherEntry"
          WHERE "voucherId" IN (SELECT id FROM "Voucher" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?))), 0) +
        COALESCE((SELECT COUNT(*) * 220 FROM "InventoryEntry"
          WHERE "voucherId" IN (SELECT id FROM "Voucher" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?))), 0) as bytes
    `, uid, uid, uid);
    const voucherBytes = Number(vchRes?.[0]?.bytes || 0);

    // 4. Master records + PurchaseOrder + POSPurchaseItem bytes
    let posBytes = 0;
    try {
      const posRes: any[] = await prisma.$queryRawUnsafe(`
        SELECT COALESCE(SUM(LENGTH(COALESCE("variants", '')) + LENGTH(COALESCE("clothesMeta", '')) + LENGTH(COALESCE("shoesMeta", '')) + 350), 0) as bytes
        FROM "POSPurchaseItem"
        WHERE "userId" = ? OR "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)
      `, uid, uid);
      posBytes = Number(posRes?.[0]?.bytes || 0);
    } catch { }

    const countRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT
        (SELECT COUNT(*) FROM "Ledger" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)) * 420 +
        (SELECT COUNT(*) FROM "StockItem" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)) * 450 +
        (SELECT COUNT(*) FROM "StockGroup" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)) * 180 +
        (SELECT COUNT(*) FROM "Unit" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)) * 180 +
        (SELECT COUNT(*) FROM "PurchaseOrder" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)) * 600 +
        (SELECT COUNT(*) FROM "PurchaseOrderItem" WHERE "purchaseOrderId" IN (SELECT id FROM "PurchaseOrder" WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?))) * 260 as bytes
    `, uid, uid, uid, uid, uid, uid);
    const otherBytes = Number(countRes?.[0]?.bytes || 0) + posBytes;

    const totalBytes = auditTrailBytes + snapshotBytes + voucherBytes + otherBytes;
    const usagePercent = Math.min(100, Math.round((totalBytes / MAX_USER_STORAGE_BYTES) * 100));

    return {
      userId: uid,
      totalBytes,
      maxBytes: MAX_USER_STORAGE_BYTES,
      usagePercent,
      isNearQuota: totalBytes >= PRUNE_TRIGGER_BYTES,
      isOverLimit: totalBytes >= MAX_USER_STORAGE_BYTES,
      breakdown: {
        auditTrailBytes,
        voucherBytes,
        snapshotBytes,
        otherBytes,
      },
    };
  } catch (err) {
    console.warn('[StorageQuota] Error calculating storage for user', uid, err);
    return {
      userId: uid,
      totalBytes: 0,
      maxBytes: MAX_USER_STORAGE_BYTES,
      usagePercent: 0,
      isNearQuota: false,
      isOverLimit: false,
      breakdown: { auditTrailBytes: 0, voucherBytes: 0, snapshotBytes: 0, otherBytes: 0 },
    };
  }
}

/**
 * Enforces the 10 MB Online Quota with FIFO circular auto-refresh:
 * Automatically prunes oldest non-essential online logs/vouchers/snapshots
 * when storage + incomingBytes nears/exceeds 9.5 MB - 10 MB.
 * Never deletes User record, licenseKey, plan, deviceActivation, or companies.
 */
export async function enforceStorageQuota(
  userId: number,
  incomingBytes = 0
): Promise<{ allowed: boolean; pruned: boolean; freedBytes: number; currentBytes: number; maxBytes: number }> {
  const uid = Number(userId);
  if (!uid || isNaN(uid) || uid <= 0) {
    return { allowed: true, pruned: false, freedBytes: 0, currentBytes: 0, maxBytes: MAX_USER_STORAGE_BYTES };
  }

  try {
    let report = await getUserStorageBytes(uid);
    if (report.totalBytes + incomingBytes < PRUNE_TRIGGER_BYTES) {
      return {
        allowed: true,
        pruned: false,
        freedBytes: 0,
        currentBytes: report.totalBytes + incomingBytes,
        maxBytes: MAX_USER_STORAGE_BYTES,
      };
    }

    let freedBytes = 0;

    // Step A: FIFO purge oldest AuditTrail entries (up to 4 passes)
    for (let pass = 0; pass < 4; pass++) {
      report = await getUserStorageBytes(uid);
      if (report.totalBytes + incomingBytes < PRUNE_TRIGGER_BYTES) break;
      try {
        const oldestAuditIds: any[] = await prisma.$queryRawUnsafe(`
          SELECT id, LENGTH(COALESCE("details", '')) + LENGTH(COALESCE("narration", '')) + 220 as sz
          FROM "AuditTrail"
          WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)
          ORDER BY "timestamp" ASC, "id" ASC
          LIMIT 300
        `, uid);

        if (!oldestAuditIds || oldestAuditIds.length === 0) break;
        const idsToDelete = oldestAuditIds.map(r => Number(r.id)).filter(Boolean);
        if (idsToDelete.length === 0) break;
        await prisma.$executeRawUnsafe(`DELETE FROM "AuditTrail" WHERE id IN (${idsToDelete.join(',')})`);
        freedBytes += oldestAuditIds.reduce((sum, r) => sum + (Number(r.sz) || 220), 0);
      } catch {
        break;
      }
    }

    // Step B: Clear heavy cached dashboardSnapshot JSON if still above trigger
    report = await getUserStorageBytes(uid);
    if (report.totalBytes + incomingBytes >= PRUNE_TRIGGER_BYTES) {
      try {
        await prisma.$executeRawUnsafe(
          `UPDATE "Company" SET "dashboardSnapshot" = NULL WHERE "userId" = ?`,
          uid
        );
        freedBytes += report.breakdown.snapshotBytes;
      } catch { }
    }

    // Step C: FIFO purge oldest cloud vouchers (rolling auto-refresh) while keeping newest active history
    for (let pass = 0; pass < 4; pass++) {
      report = await getUserStorageBytes(uid);
      if (report.totalBytes + incomingBytes < PRUNE_TRIGGER_BYTES) break;
      try {
        const oldestVouchers: any[] = await prisma.$queryRawUnsafe(`
          SELECT id FROM "Voucher"
          WHERE "companyId" IN (SELECT id FROM "Company" WHERE "userId" = ?)
          ORDER BY "date" ASC, "id" ASC
          LIMIT 200
        `, uid);

        if (!oldestVouchers || oldestVouchers.length === 0) break;
        const vchIds = oldestVouchers.map(v => Number(v.id)).filter(Boolean);
        if (vchIds.length === 0) break;
        await prisma.$executeRawUnsafe(`DELETE FROM "VoucherEntry" WHERE "voucherId" IN (${vchIds.join(',')})`);
        await prisma.$executeRawUnsafe(`DELETE FROM "InventoryEntry" WHERE "voucherId" IN (${vchIds.join(',')})`);
        await prisma.$executeRawUnsafe(`DELETE FROM "Voucher" WHERE id IN (${vchIds.join(',')})`);
        freedBytes += vchIds.length * 500;
      } catch {
        break;
      }
    }

    const finalReport = await getUserStorageBytes(uid);
    const projectedBytes = finalReport.totalBytes + incomingBytes;
    const allowed = projectedBytes <= MAX_USER_STORAGE_BYTES;

    return {
      allowed,
      pruned: freedBytes > 0,
      freedBytes,
      currentBytes: finalReport.totalBytes,
      maxBytes: MAX_USER_STORAGE_BYTES,
    };
  } catch (err) {
    console.error('[StorageQuota] Error in enforceStorageQuota:', err);
    return { allowed: true, pruned: false, freedBytes: 0, currentBytes: 0, maxBytes: MAX_USER_STORAGE_BYTES };
  }
}

/**
 * Enforces the 10 MB Online Storage Cap before allowing an online write.
 * Returns null if allowed, or an HTTP 413 response if limit still exceeded after FIFO refresh.
 */
export async function checkOnlineWriteQuota(
  user: any,
  payload?: any
): Promise<NextResponse | null> {
  const uid = Number(user?.id);
  if (!uid || isNaN(uid) || uid <= 0) return null; // Admin bypass

  const incomingBytes = estimatePayloadBytes(payload);
  const res = await enforceStorageQuota(uid, incomingBytes);
  if (!res.allowed) {
    const usedMb = (res.currentBytes / (1024 * 1024)).toFixed(2);
    return NextResponse.json(
      {
        success: false,
        quotaExceeded: true,
        error: `Online cloud storage limit (10 MB) reached (Currently using ${usedMb} MB). Please use LedgerX Desktop Offline App for unlimited local company storage.`,
        currentBytes: res.currentBytes,
        maxBytes: res.maxBytes,
      },
      { status: 413 }
    );
  }
  return null;
}
