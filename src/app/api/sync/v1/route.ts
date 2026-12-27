import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyLicenseToken } from '@/lib/licenseEngine';
import { enforceStorageQuota, estimatePayloadBytes } from '@/lib/storageQuotaService';
import { ensureStockItemHsnColumns } from '@/lib/ensureStockItemColumns';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    await ensureStockItemHsnColumns();
    const body = await req.json();
    const { token, machineId, companyId, push, lastSyncedAt } = body;

    if (!token || !companyId) {
      return NextResponse.json({ error: 'Token and Company ID are required' }, { status: 400 });
    }

    // 1. Verify License Token or Session Token
    let userId: number | null = null;
    const verification = verifyLicenseToken(token, machineId);
    if (verification.valid && verification.payload) {
      userId = verification.payload.userId;
    } else {
      // Fallback: check if it is a session token from User table
      const user = await prisma.user.findFirst({
        where: { sessionToken: token },
      });
      if (user) {
        userId = user.id;
      } else {
        return NextResponse.json(
          { error: verification.reason || 'Invalid license or session token' },
          { status: 401 }
        );
      }
    }

    // Check if this machine was deactivated from user account portal
    if (machineId && userId) {
      try {
        const devRows: any[] = await prisma.$queryRawUnsafe(
          `SELECT "isActive" FROM "DeviceActivation" WHERE "userId" = ? AND "machineId" = ? ORDER BY "activatedAt" DESC LIMIT 1`,
          userId,
          String(machineId).trim()
        );
        if (devRows && devRows.length > 0 && (devRows[0].isActive === 0 || devRows[0].isActive === false)) {
          return NextResponse.json({
            error: 'DEVICE_DEACTIVATED',
            message: 'This device was unlinked from your web account portal. License has been transferred to another computer.',
          }, { status: 403 });
        }
      } catch (e) {
        // Ignore DB error
      }
    }

    // 1B. Enforce Offline Desktop Raw Data Isolation:
    // Offline desktop software data remains strictly on local disk and is not written to cloud database tables
    if (machineId) {
      return NextResponse.json({
        success: true,
        offlineIsolated: true,
        message: 'Offline desktop raw data isolation active. Desktop accounting data is preserved locally and not synced to cloud database.',
        syncedAt: new Date().toISOString(),
        pull: {
          vouchers: [],
          ledgers: [],
          stockItems: [],
          units: [],
          stockGroups: [],
          purchaseOrders: [],
          boms: [],
          manufacturingJournals: [],
        }
      });
    }

    // 1C. Enforce 10 MB Cloud Storage Quota with FIFO Rolling Refresh for Web Users
    if (userId) {
      try {
        const incomingBytes = estimatePayloadBytes(push);
        const quotaRes = await enforceStorageQuota(userId, incomingBytes);
        if (!quotaRes.allowed) {
          return NextResponse.json({
            success: false,
            quotaExceeded: true,
            error: `Online cloud storage limit (10 MB) reached. Please use LedgerX Desktop Offline App for unlimited local company storage.`,
          }, { status: 413 });
        }
      } catch (quotaErr) {
        console.warn('[SyncV1] Quota enforcement warning:', quotaErr);
      }
    }

    // Check Cloud Sync Validity (1-Year limit for Lifetime Plan, or subscription expiry for Monthly/Yearly)
    if (userId) {
      try {
        const userRows: any[] = await prisma.$queryRawUnsafe(
          `SELECT "plan", "subscriptionExpiry", "syncExpiry", "createdAt" FROM "User" WHERE "id" = ? LIMIT 1`,
          userId
        );
        if (userRows && userRows.length > 0) {
          const u = userRows[0];
          if (u.plan === 'LIFETIME') {
            const syncExpTime = u.syncExpiry
              ? new Date(u.syncExpiry).getTime()
              : (u.createdAt ? new Date(u.createdAt).getTime() + 365 * 24 * 60 * 60 * 1000 : null);

            if (syncExpTime && Date.now() > syncExpTime) {
              return NextResponse.json({
                error: 'CLOUD_SYNC_EXPIRED',
                message: 'Your 1-Year Free Cloud Sync period has ended. Your software continues to store all data offline locally forever. To resume automatic cloud sync and web dashboard backup, please renew Cloud Sync.',
                offlineActive: true,
              }, { status: 403 });
            }
          } else if (u.subscriptionExpiry) {
            if (Date.now() > new Date(u.subscriptionExpiry).getTime()) {
              return NextResponse.json({
                error: 'SUBSCRIPTION_EXPIRED',
                message: 'Your subscription has expired. Please renew your plan online to continue syncing.',
              }, { status: 403 });
            }
          }
        }
      } catch (e) {
        // Continue if query fails
      }
    }

    const cId = parseInt(String(companyId), 10);

    // Verify company exists AND strictly belongs to authenticated userId
    const company = await prisma.company.findFirst({
      where: {
        id: cId,
        ...(userId && userId > 0 ? { userId } : {}),
      },
    });

    if (!company) {
      return NextResponse.json({ error: 'Company not found or access denied' }, { status: 403 });
    }

    let pushedVouchersCount = 0;
    let pushedLedgersCount = 0;
    let pushedStockItemsCount = 0;

    // ==================== 2. INGEST PUSHED MASTERS ====================

    // 0. Companies
    if (push && Array.isArray(push.companies) && push.companies.length > 0 && userId) {
      for (const co of push.companies) {
        try {
          const coName = String(co.name || '').trim();
          if (!coName) continue;
          const existingCo = await prisma.company.findFirst({
            where: { userId, name: coName },
          });
          if (!existingCo) {
            await prisma.company.create({
              data: {
                userId,
                name: coName,
                mailingName: co.mailingName || coName,
                address: co.address || '',
                state: co.state || '',
                pinCode: co.pinCode || '',
                telephone: co.telephone || '',
                mobile: co.mobile || '',
                email: co.email || '',
                website: co.website || '',
                currencySymbol: co.currencySymbol || '₹',
                currencyName: co.currencyName || 'INR',
                gstin: co.gstin || '',
                pan: co.pan || '',
                upiId: (co.upiId || '').trim().toLowerCase(),
                showDeclaration: co.showDeclaration ?? true,
                declarationText: co.declarationText !== undefined ? String(co.declarationText || '') : null,
                financialYearStart: new Date(co.financialYearStart || '2026-04-01'),
                booksBeginFrom: new Date(co.booksBeginFrom || '2026-04-01'),
              },
            });
          } else if (co.upiId && co.upiId.trim().toLowerCase() !== existingCo.upiId) {
            await prisma.company.update({
              where: { id: existingCo.id },
              data: { upiId: co.upiId.trim().toLowerCase() }
            });
          }
        } catch (coErr) {
          console.error('Error syncing company from push:', coErr);
        }
      }
    }

    // A. Ledgers
    // Delete Ledgers if requested
    if (push && Array.isArray(push.deletedLedgerIds) && push.deletedLedgerIds.length > 0) {
      for (const dId of push.deletedLedgerIds) {
        try {
          const numId = parseInt(String(dId), 10);
          if (numId && numId < 1000000000000) {
            await prisma.ledger.deleteMany({ where: { id: numId, companyId: cId } });
          }
        } catch (delLErr) {
          console.error('Error deleting ledger during sync:', delLErr);
        }
      }
    }

    if (push && Array.isArray(push.ledgers) && push.ledgers.length > 0) {
      for (const l of push.ledgers) {
        try {
          const lName = String(l.name || '').trim();
          if (!lName) continue;

          const existingLedger = await prisma.ledger.findFirst({
            where: { companyId: cId, name: lName },
          });

          if (!existingLedger) {
            await prisma.ledger.create({
              data: {
                companyId: cId,
                name: lName,
                groupName: l.groupName || 'Suspense A/c',
                alias: l.alias || null,
                mailingName: l.mailingName || null,
                openingBal: parseFloat(String(l.openingBal ?? l.openingBalance ?? 0)) || 0,
                balanceType: l.balanceType || 'Dr',
                address: l.address || null,
                state: l.state || null,
                pinCode: l.pinCode || null,
                panItNo: l.panItNo || null,
                gstin: l.gstin || null,
                country: l.country || 'India',
                phone: l.phone || null,
                email: l.email || null,
                bankName: l.bankName || null,
                accountNo: l.accountNo || null,
                ifsc: l.ifsc || null,
                bankHolderName: l.bankHolderName || null,
                odLimit: l.odLimit ? parseFloat(String(l.odLimit)) : null,
              },
            });
            pushedLedgersCount++;
          } else {
            await prisma.ledger.update({
              where: { id: existingLedger.id },
              data: {
                groupName: l.groupName || existingLedger.groupName,
                alias: l.alias !== undefined ? (l.alias || null) : existingLedger.alias,
                mailingName: l.mailingName !== undefined ? (l.mailingName || null) : existingLedger.mailingName,
                openingBal: l.openingBal !== undefined ? parseFloat(String(l.openingBal)) : (l.openingBalance !== undefined ? parseFloat(String(l.openingBalance)) : existingLedger.openingBal),
                balanceType: l.balanceType || existingLedger.balanceType,
                address: l.address !== undefined ? (l.address || null) : existingLedger.address,
                state: l.state !== undefined ? (l.state || null) : existingLedger.state,
                pinCode: l.pinCode !== undefined ? (l.pinCode || null) : existingLedger.pinCode,
                panItNo: l.panItNo !== undefined ? (l.panItNo || null) : existingLedger.panItNo,
                gstin: l.gstin !== undefined ? (l.gstin || null) : existingLedger.gstin,
                country: l.country || existingLedger.country,
                phone: l.phone !== undefined ? (l.phone || null) : existingLedger.phone,
                email: l.email !== undefined ? (l.email || null) : existingLedger.email,
                bankName: l.bankName !== undefined ? (l.bankName || null) : existingLedger.bankName,
                accountNo: l.accountNo !== undefined ? (l.accountNo || null) : existingLedger.accountNo,
                ifsc: l.ifsc !== undefined ? (l.ifsc || null) : existingLedger.ifsc,
                bankHolderName: l.bankHolderName !== undefined ? (l.bankHolderName || null) : existingLedger.bankHolderName,
                odLimit: l.odLimit ? parseFloat(String(l.odLimit)) : existingLedger.odLimit,
              },
            });
            pushedLedgersCount++;
          }
        } catch (lErr) {
          console.error('Error syncing ledger from desktop:', lErr);
        }
      }
    }

    // B. Stock Groups
    if (push && Array.isArray(push.stockGroups) && push.stockGroups.length > 0) {
      for (const sg of push.stockGroups) {
        try {
          const sgName = String(sg.name || '').trim();
          if (!sgName) continue;
          const existingSG = await prisma.stockGroup.findFirst({
            where: { companyId: cId, name: sgName },
          });
          if (!existingSG) {
            await prisma.stockGroup.create({
              data: { companyId: cId, name: sgName },
            });
          }
        } catch (sgErr) {
          console.error('Error syncing stock group:', sgErr);
        }
      }
    }

    // C. Units
    if (push && Array.isArray(push.units) && push.units.length > 0) {
      for (const u of push.units) {
        try {
          const uName = String(u.name || '').trim();
          if (!uName) continue;
          const existingU = await prisma.unit.findFirst({
            where: { companyId: cId, name: uName },
          });
          if (!existingU) {
            await prisma.unit.create({
              data: {
                companyId: cId,
                name: uName,
                formalName: u.formalName || null,
                decimalPlaces: parseInt(String(u.decimalPlaces || 0), 10) || 0,
              },
            });
          }
        } catch (uErr) {
          console.error('Error syncing unit:', uErr);
        }
      }
    }

    // Delete Stock Items if requested
    if (push && Array.isArray(push.deletedStockItemIds) && push.deletedStockItemIds.length > 0) {
      for (const dId of push.deletedStockItemIds) {
        try {
          const numId = parseInt(String(dId), 10);
          if (numId && numId < 1000000000000) {
            await prisma.stockItem.deleteMany({ where: { id: numId, companyId: cId } });
          }
        } catch (delSIErr) {
          console.error('Error deleting stock item during sync:', delSIErr);
        }
      }
    }

    // D. Stock Items
    if (push && Array.isArray(push.stockItems) && push.stockItems.length > 0) {
      for (const si of push.stockItems) {
        try {
          const siName = String(si.name || '').trim();
          if (!siName) continue;

          // Extract unit string reliably
          const uStr = (
            (typeof si.unit === 'string' && si.unit.trim()) ? si.unit.trim() :
            (typeof si.unitName === 'string' && si.unitName.trim()) ? si.unitName.trim() :
            (si.unit && typeof si.unit === 'object') ? (si.unit.symbol || si.unit.name || '') :
            'Nos'
          ) || 'Nos';

          const existingSI = await prisma.stockItem.findFirst({
            where: { companyId: cId, name: siName },
          });
          if (!existingSI) {
            await prisma.stockItem.create({
              data: {
                companyId: cId,
                name: siName,
                openingQty: parseFloat(String(si.openingQty || 0)) || 0,
                openingVal: parseFloat(String(si.openingVal || 0)) || 0,
                openingRate: parseFloat(String(si.openingRate || 0)) || 0,
                groupName: si.groupName || si.under || 'Primary',
                categoryName: si.categoryName || si.category || 'Not Applicable',
                unitName: uStr,
                gstApplicable: si.gstApplicable || 'Applicable',
                gstRate: parseFloat(String(si.gstRate || 18)) || 18,
                hsnCode: si.hsnCode || null,
                hsnDetailsSource: si.hsnDetailsSource || null,
                hsnDescription: si.hsnDescription || null,
                gstClassification: si.gstClassification || null,
                showInclTax: !!si.showInclTax,
                showAmtInclTax: !!si.showAmtInclTax,
                defaultDiscount: parseFloat(String(si.defaultDiscount || 0)) || 0,
              },
            });
            pushedStockItemsCount++;
          } else {
            const finalUnit = (uStr && uStr !== 'Nos') ? uStr : (existingSI.unitName || uStr || 'Nos');
            await prisma.stockItem.update({
              where: { id: existingSI.id },
              data: {
                openingQty: si.openingQty !== undefined ? parseFloat(String(si.openingQty)) : existingSI.openingQty,
                openingVal: si.openingVal !== undefined ? parseFloat(String(si.openingVal)) : existingSI.openingVal,
                openingRate: si.openingRate !== undefined ? parseFloat(String(si.openingRate)) : existingSI.openingRate,
                groupName: si.groupName !== undefined ? (si.groupName || null) : (si.under !== undefined ? si.under : existingSI.groupName),
                categoryName: si.categoryName !== undefined ? (si.categoryName || null) : (si.category !== undefined ? si.category : existingSI.categoryName),
                unitName: finalUnit,
                gstApplicable: si.gstApplicable || existingSI.gstApplicable,
                gstRate: si.gstRate !== undefined ? parseFloat(String(si.gstRate)) : existingSI.gstRate,
                hsnCode: si.hsnCode !== undefined ? (si.hsnCode || null) : existingSI.hsnCode,
                hsnDetailsSource: si.hsnDetailsSource !== undefined ? (si.hsnDetailsSource || null) : existingSI.hsnDetailsSource,
                hsnDescription: si.hsnDescription !== undefined ? (si.hsnDescription || null) : existingSI.hsnDescription,
                gstClassification: si.gstClassification !== undefined ? (si.gstClassification || null) : existingSI.gstClassification,
                showInclTax: si.showInclTax !== undefined ? !!si.showInclTax : existingSI.showInclTax,
                showAmtInclTax: si.showAmtInclTax !== undefined ? !!si.showAmtInclTax : existingSI.showAmtInclTax,
                defaultDiscount: si.defaultDiscount !== undefined ? parseFloat(String(si.defaultDiscount)) : existingSI.defaultDiscount,
              },
            });
            pushedStockItemsCount++;
          }
        } catch (siErr) {
          console.error('Error syncing stock item:', siErr);
        }
      }
    }

    // ==================== 3. INGEST PUSHED VOUCHERS ====================

    // Handle voucher deletions from offline
    if (push && Array.isArray(push.deletedVoucherIds) && push.deletedVoucherIds.length > 0) {
      for (const vId of push.deletedVoucherIds) {
        try {
          const numId = parseInt(String(vId), 10);
          if (numId && numId < 1000000000000) {
            await prisma.voucherEntry.deleteMany({ where: { voucherId: numId } });
            await prisma.inventoryEntry.deleteMany({ where: { voucherId: numId } });
            await prisma.voucher.deleteMany({ where: { id: numId, companyId: cId } });
          }
        } catch (delErr) {
          console.error('Error deleting voucher during sync:', delErr);
        }
      }
    }

    // Handle voucher creation/upsert
    if (push && Array.isArray(push.vouchers) && push.vouchers.length > 0) {
      // Pre-fetch all ledgers & items for fast ID resolution
      const allCurrentLedgers = await prisma.ledger.findMany({ where: { companyId: cId } });
      const ledgerMap = new Map<string, number>(allCurrentLedgers.map(l => [l.name.toLowerCase().trim(), l.id]));
      const allCurrentItems = await prisma.stockItem.findMany({ where: { companyId: cId } });
      const itemMap = new Map<string, number>(allCurrentItems.map(item => [item.name.toLowerCase().trim(), item.id]));

      for (const v of push.vouchers) {
        try {
          const vNo = String(v.voucherNo || v.voucherNumber || '').trim();
          if (!vNo) continue;

          const existing = await prisma.voucher.findFirst({
            where: {
              companyId: cId,
              type: v.type,
              voucherNo: vNo,
            },
          });

          if (!existing) {
            // Resolve ledger entries
            const entriesToCreate = (v.entries || []).map((e: any) => {
              let lId = parseInt(String(e.ledgerId || 0), 10);
              const lName = (e.ledgerName || e.ledger?.name || '').trim();
              if ((!lId || lId <= 0 || lId >= 1000000000000) && lName) {
                const matchedId = ledgerMap.get(lName.toLowerCase());
                if (matchedId) lId = matchedId;
              }
              // If ledger still doesn't exist, fallback to first available ledger
              if (!lId || lId <= 0) {
                lId = allCurrentLedgers[0]?.id || 1;
              }
              return {
                ledgerId: lId,
                ledgerName: lName || null,
                amount: parseFloat(String(e.amount || 0)) || 0,
                entryType: e.entryType || (e.type === 'Cr' ? 'Cr' : 'Dr'),
              };
            });

            // Resolve inventory entries
            const inventoryToCreate = (v.inventoryEntries || v.inventoryAllocations || []).map((inv: any) => {
              let sId = parseInt(String(inv.stockItemId || inv.itemId || 0), 10);
              const iName = (inv.itemName || inv.stockItem?.name || '').trim();
              if ((!sId || sId <= 0 || sId >= 1000000000000) && iName) {
                const matchedId = itemMap.get(iName.toLowerCase());
                if (matchedId) sId = matchedId;
              }
              if (!sId || sId <= 0) {
                sId = allCurrentItems[0]?.id || 1;
              }
              return {
                stockItemId: sId,
                qty: parseFloat(String(inv.qty || inv.quantity || 0)) || 0,
                rate: parseFloat(String(inv.rate || 0)) || 0,
                rateInclTax: parseFloat(String(inv.rateInclTax || 0)) || 0,
                amountInclTax: parseFloat(String(inv.amountInclTax || 0)) || 0,
                amount: parseFloat(String(inv.amount || 0)) || 0,
                unit: inv.unit || 'Nos',
                discountPerc: parseFloat(String(inv.discountPerc || 0)) || 0,
                discountAmt: parseFloat(String(inv.discountAmt || 0)) || 0,
                taxableAmount: parseFloat(String(inv.taxableAmount || 0)) || 0,
                gstRate: parseFloat(String(inv.gstRate || 18)) || 18,
                hsnCode: inv.hsnCode || null,
              };
            });

            await prisma.voucher.create({
              data: {
                companyId: cId,
                type: v.type,
                voucherNo: vNo,
                date: new Date(v.date || Date.now()),
                narration: v.narration || null,
                partyDetails: v.partyDetails ? (typeof v.partyDetails === 'string' ? v.partyDetails : JSON.stringify(v.partyDetails)) : null,
                dispatchDetails: v.dispatchDetails ? (typeof v.dispatchDetails === 'string' ? v.dispatchDetails : JSON.stringify(v.dispatchDetails)) : null,
                entries: { create: entriesToCreate },
                inventoryEntries: { create: inventoryToCreate },
              },
            });
            pushedVouchersCount++;
          }
        } catch (vErr) {
          console.error('Error creating voucher from sync push:', vErr);
        }
      }
    }

    // Handle manufacturing journals sync push
    if (push && Array.isArray(push.manufacturingJournals) && push.manufacturingJournals.length > 0) {
      for (const mj of push.manufacturingJournals) {
        try {
          const jNo = String(mj.journalNo || '').trim();
          if (!jNo) continue;
          const existingMj = await prisma.$queryRawUnsafe<any[]>(
            `SELECT id FROM "ManufacturingJournal" WHERE "companyId" = ? AND "journalNo" = ? LIMIT 1`,
            cId, jNo
          );
          if (!existingMj || existingMj.length === 0) {
            const wDetailsStr = typeof mj.wastageDetails === 'string'
              ? mj.wastageDetails
              : JSON.stringify(mj.wastageDetails || []);
            await prisma.$executeRawUnsafe(
              `INSERT INTO "ManufacturingJournal"
                ("companyId","journalNo","date","bomId","bomName","finishedItemId","finishedItemName",
                 "outputQty","outputUnit","outputRate","totalRawCost","totalDirectExpenses","totalCost","costPerUnit",
                 "wastageType","wastageQty","wastageUnit","wastageValue","wastageDetails","narration","status")
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'Posted')`,
              cId, jNo,
              new Date(mj.date || Date.now()).toISOString(),
              mj.bomId ? parseInt(mj.bomId) : null, mj.bomName || null,
              parseInt(mj.finishedItemId || 0), mj.finishedItemName || '',
              parseFloat(mj.outputQty || 0), mj.outputUnit || 'Nos', parseFloat(mj.costPerUnit || mj.outputRate || 0),
              parseFloat(mj.totalRawCost || 0), parseFloat(mj.totalDirectExpenses || 0),
              parseFloat(mj.totalCost || 0), parseFloat(mj.costPerUnit || 0),
              mj.wastageType || 'None', parseFloat(mj.wastageQty || 0), mj.wastageUnit || 'Nos', parseFloat(mj.wastageValue || 0),
              wDetailsStr, mj.narration || null
            );
          }
        } catch (mjErr) {
          // Ignore if table does not exist yet or error occurs
        }
      }
    }

    // ==================== 4. PULL CLOUD DATA TO DESKTOP ====================

    const sinceDate = lastSyncedAt ? new Date(lastSyncedAt) : new Date(0);

    const cloudVouchers = await prisma.voucher.findMany({
      where: { companyId: cId },
      include: {
        entries: {
          include: { ledger: true },
        },
        inventoryEntries: {
          include: { stockItem: true },
        },
      },
      orderBy: { id: 'asc' },
    });

    const cloudLedgers = await prisma.ledger.findMany({
      where: { companyId: cId },
      orderBy: { name: 'asc' },
    });

    const rawCloudStockItems = await prisma.stockItem.findMany({
      where: { companyId: cId },
      include: {
        unit: true,
        group: true,
      },
      orderBy: { name: 'asc' },
    });
    const cloudStockItems = rawCloudStockItems.map(it => {
      const u = it.unitName || it.unit?.name || (it as any).unit?.symbol || 'Nos';
      return {
        ...it,
        unit: u,
        unitName: u,
        under: it.groupName || 'Primary',
        groupName: it.groupName || 'Primary',
        category: it.categoryName || 'Not Applicable',
        categoryName: it.categoryName || 'Not Applicable'
      };
    });

    const cloudStockGroups = await prisma.stockGroup.findMany({
      where: { companyId: cId },
      orderBy: { name: 'asc' },
    });

    const cloudUnits = await prisma.unit.findMany({
      where: { companyId: cId },
      orderBy: { name: 'asc' },
    });

    const cloudCompanies = userId
      ? await prisma.company.findMany({ where: { userId }, orderBy: { name: 'asc' } })
      : [company];

    return NextResponse.json({
      success: true,
      syncedAt: new Date().toISOString(),
      counts: {
        pushedVouchers: pushedVouchersCount,
        pushedLedgers: pushedLedgersCount,
        pushedStockItems: pushedStockItemsCount,
      },
      pull: {
        companies: cloudCompanies,
        vouchers: cloudVouchers,
        ledgers: cloudLedgers,
        stockItems: cloudStockItems,
        stockGroups: cloudStockGroups,
        units: cloudUnits,
      },
    });
  } catch (error: any) {
    console.error('Sync API Error:', error);
    return NextResponse.json({ error: error?.message || 'Sync failed' }, { status: 500 });
  }
}
