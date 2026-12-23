/**
 * Offline-First ERP Synchronization Helper for Matrix / Bulk POS Items.
 * Permanently creates:
 *  1. Missing Unit Masters (PCS, PAIR) -> API (online) + offlineSyncService + disk units.json
 *  2. Real Stock Item Masters (with HSN Code, Tax Rate, Unit, Barcode/SKU, Variant) -> API + offlineSyncService + stock_items.json
 *  3. Cash Purchase Voucher in Purchase Register -> API + offlineSyncService + vouchers.json
 * Works 100% OFFLINE on Desktop and auto-syncs online when connected.
 */
import { authClient } from '@/lib/auth-client';
import { offlineSyncService } from '@/lib/offlineSyncService';
import { companyDataFolderService } from '@/lib/companyDataFolderService';
import { getCompanyTaxInfo } from '@/lib/taxEngine';
import type { ClothesMeta } from './clothesCatalog';
import type { ShoesMeta } from './shoesCatalog';
import { resolveApparelTaxAndUnit } from './apparelHsnMapper';
import { isSafeItemId, nextSafeNumericId } from './uniqueItemId';

export interface MatrixErpSyncItemInput {
  id: number;
  name: string;
  barcode: string;
  purchasePrice: number;
  mrp: number;
  retailSalePrice: number;
  openingStock: number;
  gstRate: number;
  unit?: string;
  variant: string;
  variants: string[];
  hsnCode?: string;
  hsnDescription?: string;
  clothesMeta?: ClothesMeta;
  shoesMeta?: ShoesMeta;
}

export interface MatrixErpSyncResult {
  createdUnits: any[];
  createdStockItems: any[];
  createdPurchaseVoucher: any | null;
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * Ensures Units, creates permanent Stock Items, and books a Cash Purchase Voucher
 * cleanly without double-counting stock in Stock Summary.
 */
export async function syncNewMatrixItemsToErp(params: {
  company: any;
  companyCode: string;
  newItems: MatrixErpSyncItemInput[];
  existingUnits: any[];
  existingStockItems: any[];
  existingLedgers: any[];
  existingVouchers: any[];
  voucherDate: string;
}): Promise<MatrixErpSyncResult> {
  const {
    company,
    companyCode,
    newItems,
    existingUnits,
    existingStockItems,
    existingLedgers,
    existingVouchers,
    voucherDate,
  } = params;

  const companyId = Number(company?.id) || 0;
  const token = typeof window !== 'undefined' ? authClient.getToken() : null;
  const isOnline = typeof navigator !== 'undefined' && navigator.onLine && !company?.isTrainingMode;
  const taxInfo = getCompanyTaxInfo(company);
  const createdUnits: any[] = [];
  const createdStockItems: any[] = [];

  if (!newItems || newItems.length === 0) {
    return { createdUnits, createdStockItems, createdPurchaseVoucher: null };
  }

  // 1. Ensure Required Units Exist (PCS / PAIR)
  const requiredUnitSpecs = new Map<string, { symbol: string; formalName: string; uqc: string }>();
  for (const it of newItems) {
    const resolved = resolveApparelTaxAndUnit(it.clothesMeta, it.shoesMeta);
    const uSym = (it.unit || resolved.unit || 'PCS').trim();
    const key = uSym.toLowerCase();
    if (!requiredUnitSpecs.has(key)) {
      requiredUnitSpecs.set(key, {
        symbol: uSym,
        formalName: uSym === 'PAIR' || uSym === 'PRS' ? 'Pairs' : 'Pieces',
        uqc: uSym === 'PAIR' || uSym === 'PRS' ? 'PRS' : 'PCS',
      });
    }
  }

  const unitMap = new Map<string, any>();
  for (const u of existingUnits || []) {
    if (!u) continue;
    const key = String(u.symbol || u.name || '').trim().toLowerCase();
    if (key) unitMap.set(key, u);
  }

  for (const [uKey, uSpec] of Array.from(requiredUnitSpecs.entries())) {
    if (unitMap.has(uKey)) continue;
    const tempUnitId = Date.now() + createdUnits.length + 11;
    let finalUnit: any = {
      id: tempUnitId,
      companyId,
      companyCode,
      name: uSpec.symbol,
      symbol: uSpec.symbol,
      formalName: uSpec.formalName,
      uqc: uSpec.uqc,
      decimalPlaces: 0,
    };

    if (isOnline && companyId > 0) {
      try {
        const res = await fetch(`/api/units?companyCode=${encodeURIComponent(companyCode)}&companyId=${encodeURIComponent(companyId)}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(finalUnit),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.unit) finalUnit = { ...finalUnit, ...data.unit };
        } else {
          offlineSyncService.enqueue({ type: 'UNIT', action: 'CREATE', data: finalUnit, companyId });
        }
      } catch (_) {
        offlineSyncService.enqueue({ type: 'UNIT', action: 'CREATE', data: finalUnit, companyId });
      }
    } else {
      offlineSyncService.enqueue({ type: 'UNIT', action: 'CREATE', data: finalUnit, companyId });
    }

    unitMap.set(uKey, finalUnit);
    createdUnits.push(finalUnit);
  }

  // 2. Permanently Create Each Stock Item Master (with HSN, Tax Rate, Unit, Barcode/SKU)
  const existingNameSet = new Set(
    (existingStockItems || []).map(si => String(si.name || '').trim().toLowerCase()).filter(Boolean)
  );

  for (let i = 0; i < newItems.length; i++) {
    const it = newItems[i];
    const cleanName = String(it.name || '').trim();
    if (!cleanName || existingNameSet.has(cleanName.toLowerCase())) continue;
    existingNameSet.add(cleanName.toLowerCase());

    const resolved = resolveApparelTaxAndUnit(it.clothesMeta, it.shoesMeta);
    const unitSym = (it.unit || resolved.unit || 'PCS').trim();
    const matchedUnit = unitMap.get(unitSym.toLowerCase());
    const hsnCode = (it.hsnCode || resolved.hsnCode).trim();
    const hsnDescription = (it.hsnDescription || resolved.hsnDescription).trim();
    const gstRate = Number(it.gstRate) || 5;
    const purchasePrice = Math.max(0, Number(it.purchasePrice) || 0);
    const openingQty = Math.max(0, Number(it.openingStock) || 0);
    const willBookPurchaseVoucher = openingQty > 0 && purchasePrice > 0;

    // IMPORTANT: To prevent double-counting in Stock Summary (Opening + Inward Purchase),
    // store openingQty=0 when Cash Purchase Voucher records that initial stock inward.
    // If Purchase Price is 0, record qty cleanly as openingQty.
    const itemOpeningQty = willBookPurchaseVoucher ? 0 : openingQty;

    const stockItemPayload: any = {
      id: isSafeItemId(it.id) ? it.id : nextSafeNumericId(existingStockItems, i + 50),
      companyId,
      companyCode,
      name: cleanName,
      alias: it.barcode || '',
      partNumber: it.barcode || '',
      sku: it.clothesMeta?.skuCode || it.shoesMeta?.skuCode || it.barcode || '',
      barcode: it.barcode || '',
      under: it.variant || 'Primary',
      groupName: it.variant || 'Primary',
      category: 'Not Applicable',
      categoryName: 'Not Applicable',
      unit: unitSym,
      unitName: unitSym,
      unitId: matchedUnit?.id && matchedUnit.id > 0 && matchedUnit.id < 1000000000000 ? matchedUnit.id : undefined,
      openingQty: itemOpeningQty,
      openingStock: itemOpeningQty,
      openingRate: purchasePrice,
      openingVal: round2(itemOpeningQty * purchasePrice),
      openingValue: round2(itemOpeningQty * purchasePrice),
      gstApplicable: 'Applicable',
      typeOfSupply: 'Goods',
      hsnDetailsSource: 'Specify Details Here',
      hsnCode,
      hsnDescription,
      gstRate,
      taxRate: gstRate,
      taxName: `${taxInfo.taxName} ${gstRate}%`,
      mrp: Number(it.mrp) || 0,
      retailSalePrice: Number(it.retailSalePrice) || Number(it.mrp) || 0,
      rateInclTax: Number(it.retailSalePrice) || Number(it.mrp) || 0,
      defaultDiscount:
        it.mrp > it.retailSalePrice
          ? round2(((it.mrp - it.retailSalePrice) / it.mrp) * 100)
          : 0,
      variant: it.variant || '',
      variants: it.variants || (it.variant ? [it.variant] : []),
      clothesMeta: it.clothesMeta || undefined,
      shoesMeta: it.shoesMeta || undefined,
    };

    if (isOnline && companyId > 0) {
      try {
        const res = await fetch('/api/stock-items', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(stockItemPayload),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.item && data.item.id) {
            stockItemPayload.id = data.item.id;
            it.id = data.item.id;
          }
        } else {
          offlineSyncService.enqueue({ type: 'STOCK_ITEM', action: 'CREATE', data: stockItemPayload, companyId });
        }
      } catch (_) {
        offlineSyncService.enqueue({ type: 'STOCK_ITEM', action: 'CREATE', data: stockItemPayload, companyId });
      }
    } else {
      offlineSyncService.enqueue({ type: 'STOCK_ITEM', action: 'CREATE', data: stockItemPayload, companyId });
    }

    createdStockItems.push(stockItemPayload);
  }

  // 3. Auto-Create Cash Purchase Voucher in Purchase Register for items with Stock Qty > 0 & Purchase Price > 0
  const purchasableItems = createdStockItems.filter((si, idx) => {
    const origQty = Math.max(0, Number(newItems[idx]?.openingStock) || 0);
    return origQty > 0 && Number(si.openingRate) > 0;
  });

  let createdPurchaseVoucher: any | null = null;
  if (purchasableItems.length > 0) {
    const purchaseVouchers = (existingVouchers || []).filter(v => String(v.type || '').trim() === 'Purchase');
    const maxNum = purchaseVouchers.reduce((m, v) => {
      const n = parseInt(String(v.number || v.voucherNo || '0').replace(/\D/g, ''), 10) || 0;
      return Math.max(m, n);
    }, 0);
    const nextNum = maxNum + 1;

    const findLedger = (names: string[]) => {
      for (const nm of names) {
        const found = (existingLedgers || []).find(
          l => String(l.name || '').trim().toLowerCase() === nm.toLowerCase()
        );
        if (found) return found;
      }
      return null;
    };

    const cashLedger = findLedger(['Cash']);
    const purchaseLedger = findLedger(['Purchase A/c', 'Purchase']);
    const cgstLedger = findLedger(['CGST Payable', 'Input CGST', 'CGST']);
    const sgstLedger = findLedger(['SGST Payable', 'Input SGST', 'SGST']);
    const vatLedger = findLedger(['VAT Payable', 'VAT']);

    const inventoryEntries: any[] = [];
    let totalTaxable = 0;
    let totalTax = 0;

    purchasableItems.forEach((si, idx) => {
      const matchingNew = newItems.find(n => n.name.trim().toLowerCase() === si.name.trim().toLowerCase());
      const qty = Math.max(0, Number(matchingNew?.openingStock) || 0);
      const rate = round2(Number(si.openingRate) || 0);
      const taxableAmount = round2(qty * rate);
      const gstRate = Number(si.gstRate) || 0;
      const itemTax = round2((taxableAmount * gstRate) / 100);
      totalTaxable = round2(totalTaxable + taxableAmount);
      totalTax = round2(totalTax + itemTax);

      inventoryEntries.push({
        id: idx + 1,
        itemId: si.id,
        stockItemId: si.id,
        itemName: si.name,
        unit: si.unit || 'PCS',
        qty,
        rate,
        taxableAmount,
        amount: taxableAmount,
        discountPerc: 0,
        discountAmt: 0,
        gstRate,
        taxRate: gstRate,
        taxName: si.taxName || '',
        hsnCode: si.hsnCode || '',
        rateInclTax: round2(rate * (1 + gstRate / 100)),
        amountInclTax: round2(taxableAmount + itemTax),
        showInclTax: false,
        showAmtInclTax: false,
      });
    });

    const grandTotal = round2(totalTaxable + totalTax);
    const entries: any[] = [
      {
        id: 1,
        ledgerId: cashLedger?.id || 0,
        ledgerName: cashLedger?.name || 'Cash',
        groupName: 'Cash-in-hand',
        amount: grandTotal,
        entryType: 'Cr',
      },
      {
        id: 2,
        ledgerId: purchaseLedger?.id || 0,
        ledgerName: purchaseLedger?.name || 'Purchase A/c',
        groupName: 'Purchase Accounts',
        amount: totalTaxable,
        entryType: 'Dr',
      },
    ];

    let halfCgst = 0;
    let halfSgst = 0;
    if (totalTax > 0) {
      if (taxInfo.isIndiaGst) {
        halfCgst = round2(totalTax / 2);
        halfSgst = round2(totalTax - halfCgst);
        entries.push(
          {
            id: 3,
            ledgerId: cgstLedger?.id || 0,
            ledgerName: cgstLedger?.name || 'CGST Payable',
            groupName: 'Duties & Taxes',
            amount: halfCgst,
            entryType: 'Dr',
          },
          {
            id: 4,
            ledgerId: sgstLedger?.id || 0,
            ledgerName: sgstLedger?.name || 'SGST Payable',
            groupName: 'Duties & Taxes',
            amount: halfSgst,
            entryType: 'Dr',
          }
        );
      } else {
        entries.push({
          id: 3,
          ledgerId: vatLedger?.id || cgstLedger?.id || 0,
          ledgerName: vatLedger?.name || `${taxInfo.taxName} Payable`,
          groupName: 'Duties & Taxes',
          amount: totalTax,
          entryType: 'Dr',
        });
      }
    }

    const voucherPayload: any = {
      id: Date.now() + 500,
      companyId,
      companyCode,
      type: 'Purchase',
      date: voucherDate,
      number: nextNum,
      voucherNo: String(nextNum),
      refNo: `PUR/${nextNum}`,
      partyName: cashLedger?.name || 'Cash',
      partyId: cashLedger?.id || 0,
      isCash: true,
      inventoryEntries,
      entries,
      gstAmount: totalTax,
      cgst: halfCgst,
      sgst: halfSgst,
      igst: 0,
      roundOff: 0,
      total: grandTotal,
      narration: `Auto Cash Purchase (${purchasableItems.length} item(s) added from SKU Matrix)`,
    };

    if (isOnline && companyId > 0) {
      try {
        const res = await fetch(
          `/api/vouchers?companyCode=${encodeURIComponent(companyCode)}&companyId=${encodeURIComponent(companyId)}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify(voucherPayload),
          }
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.voucher?.id) {
            voucherPayload.id = data.voucher.id;
          }
        } else {
          offlineSyncService.enqueue({ type: 'VOUCHER', action: 'CREATE', data: voucherPayload, companyId });
        }
      } catch (_) {
        offlineSyncService.enqueue({ type: 'VOUCHER', action: 'CREATE', data: voucherPayload, companyId });
      }
    } else {
      offlineSyncService.enqueue({ type: 'VOUCHER', action: 'CREATE', data: voucherPayload, companyId });
    }

    createdPurchaseVoucher = voucherPayload;
  }

  // 4. Immediately Persist Updated Units, Stock Items & Vouchers to Local Company Folder (100% Offline Safe!)
  try {
    const mergedUnits = [...(existingUnits || []), ...createdUnits];
    const mergedStockItems = [...(existingStockItems || []), ...createdStockItems];
    const mergedVouchers = createdPurchaseVoucher
      ? [...(existingVouchers || []), createdPurchaseVoucher]
      : [...(existingVouchers || [])];

    await companyDataFolderService.saveCompanyFolder({
      companyCode,
      company: company ? { ...company, companyCode, code: companyCode } : undefined,
      units: mergedUnits,
      stockItems: mergedStockItems,
      vouchers: mergedVouchers,
    });
  } catch (err) {
    console.warn('Matrix ERP folder save error (non-fatal):', err);
  }

  return {
    createdUnits,
    createdStockItems,
    createdPurchaseVoucher,
  };
}
