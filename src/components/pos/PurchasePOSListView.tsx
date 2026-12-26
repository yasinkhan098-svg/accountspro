"use client";
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { generateBarcodeSvg, generateNextUniqueBarcode, BarcodeLabelData, BarcodePrintLayout } from '@/lib/pos/barcodeGenerator';
import { BarcodePrintPreviewModal } from '@/components/pos/BarcodePrintPreviewModal';
import { companyDataFolderService } from '@/lib/companyDataFolderService';
import { ExportWeighingScaleModal } from '@/components/weighingScale/ExportWeighingScaleModal';
import { SendToScaleModal } from '@/components/weighingScale/SendToScaleModal';
import { syncLooseItemsAlphabeticalKeys } from '@/lib/weighingScale/scaleAutoSorter';
import { resolveUnitString } from '@/lib/unitResolver';
import { permissionGuard } from '@/lib/permissionGuard';
import { authClient } from '@/lib/auth-client';
import {
  ClothesMeta,
  GARMENT_COLOR_OPTIONS,
  GARMENT_FIT_PRESETS,
  GARMENT_MATERIAL_PRESETS,
  GARMENT_SIZE_OPTIONS,
  GARMENT_VARIANT_OPTIONS,
  GENDER_OPTIONS,
  GenderCode,
  SizeSystem,
  buildClothesMeta,
  formatClothesVariantBadge,
  getClothesSizesForGender,
  getClothesVariantsForGender,
  getRegionalSizeConversion,
} from '@/lib/pos/clothesCatalog';
import { ClothesBulkItemInput, ClothesMatrixModal } from '@/components/pos/ClothesMatrixModal';
import {
  FOOTWEAR_CLOSURE_PRESETS,
  FOOTWEAR_COLOR_OPTIONS,
  FOOTWEAR_MATERIAL_PRESETS,
  FOOTWEAR_SIZE_OPTIONS,
  FOOTWEAR_TYPE_OPTIONS,
  SHOE_GENDER_OPTIONS,
  ShoeSizeSystem,
  ShoesMeta,
  buildShoesMeta,
  formatShoesVariantBadge,
  getFootwearSizesForGender,
  getFootwearTypesForGender,
  getShoeSizeConversion,
} from '@/lib/pos/shoesCatalog';
import { ShoesBulkItemInput, ShoesMatrixModal } from '@/components/pos/ShoesMatrixModal';
import { resolveApparelTaxAndUnit } from '@/lib/pos/apparelHsnMapper';
import { MatrixErpSyncResult, syncNewMatrixItemsToErp } from '@/lib/pos/erpMatrixSyncService';
import {
  getConflictingItemIds,
  healItemIdsAndBarcodes,
  isSafeItemId,
  nextSafeNumericId,
} from '@/lib/pos/uniqueItemId';

export interface POSPurchaseItem {
  id: number;
  sNo: number;
  name: string;
  purchasePrice: number;       // Initial purchase price with tax
  newPurchasePrice: number;    // Latest purchase price with tax from recent Purchase vouchers
  expiryDate: string;          // DD/MM/YYYY
  cessPerc: number;            // CESS %
  openingStock: number;        // True opening stock
  closingStock?: number;       // Live real-time closing stock
  openingQty?: number;         // Initial opening stock
  currentStock?: number;       // Live stock available
  barcode: string;             // Auto unique or scanned barcode
  mrp: number;                 // Maximum Retail Price
  discountPerc: number;        // Discount in %
  discountAmt: number;         // Discount in Amount
  retailSalePrice: number;     // MRP - Discount
  unit: string;
  gstRate: number;
  hsnCode?: string;
  hsnDescription?: string;
  variant?: string;
  variants?: string[];
  clothesMeta?: ClothesMeta;
  shoesMeta?: ShoesMeta;
  scaleKeyNo?: number;
}

interface PurchasePOSListViewProps {
  company: any;
  availableCompanies?: any[];
  stockItems: any[];
  vouchers: any[];
  ledgers?: any[];
  units?: any[];
  currentDate?: string;
  onBack: () => void;
  onStockUpdated?: (updatedStock: any[]) => void;
  onErpMatrixSync?: (syncResult: MatrixErpSyncResult) => void;
  onSwitchCompany?: (targetCompany: any) => void;
}

// Editable column sequence for Enter key navigation:
// 0: name, 1: expiryDate, 2: cessPerc, 3: barcode, 4: mrp, 5: discountPerc, 6: discountAmt, 7: retailSalePrice
const EDITABLE_COLS_COUNT = 8;

export default function PurchasePOSListView({
  company,
  availableCompanies = [],
  stockItems = [],
  vouchers = [],
  ledgers = [],
  units = [],
  currentDate,
  onBack,
  onStockUpdated,
  onErpMatrixSync,
  onSwitchCompany,
}: PurchasePOSListViewProps) {
  const currencySymbol = useMemo(() => {
    return company?.currencySymbol || company?.baseCurrencySymbol || company?.currency || '₹';
  }, [company]);

  const [items, setItems] = useState<POSPurchaseItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);

  const [showCompanySwitchModal, setShowCompanySwitchModal] = useState(false);
  const [modalCompanies, setModalCompanies] = useState<any[]>(availableCompanies || []);
  const [switchSearchQuery, setSwitchSearchQuery] = useState('');
  const [switchSelectedIdx, setSwitchSelectedIdx] = useState(0);

  useEffect(() => {
    if (availableCompanies && availableCompanies.length > 0) {
      setModalCompanies(availableCompanies);
    }
  }, [availableCompanies]);

  useEffect(() => {
    if (showCompanySwitchModal) {
      setSwitchSearchQuery('');
      setSwitchSelectedIdx(0);
      companyDataFolderService.scanCompanyFolders().then(scanned => {
        if (scanned && scanned.length > 0) {
          const list = scanned.map((s: any) => ({
            ...s.company,
            companyCode: s.companyCode,
            name: s.company?.name || `Company ${s.companyCode}`,
            id: s.company?.id || s.companyCode,
          }));
          setModalCompanies(list);
        }
      }).catch(() => { });
    }
  }, [showCompanySwitchModal]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'dirty' | ''>('');
  const [printModalItem, setPrintModalItem] = useState<POSPurchaseItem | null>(null);
  const [printCount, setPrintCount] = useState<number>(1);
  const [printLayout, setPrintLayout] = useState<BarcodePrintLayout>('a4_40_up');
  const [showBulkPrintModal, setShowBulkPrintModal] = useState(false);
  const [bulkPrintLayout, setBulkPrintLayout] = useState<BarcodePrintLayout>('a4_40_up');
  const [previewJob, setPreviewJob] = useState<{
    labels: BarcodeLabelData[];
    layout: BarcodePrintLayout;
    title: string;
    source: 'single' | 'bulk';
    singleItem?: POSPurchaseItem;
  } | null>(null);
  const [variantModalItem, setVariantModalItem] = useState<POSPurchaseItem | null>(null);
  const [variantInputText, setVariantInputText] = useState<string>('');
  const [isClothesVariantMode, setIsClothesVariantMode] = useState<boolean>(false);
  const [clothesBrandPrefix, setClothesBrandPrefix] = useState<string>('');
  const [clothesGender, setClothesGender] = useState<GenderCode>('MEN');
  const [clothesVariantCode, setClothesVariantCode] = useState<string>('TSH');
  const [clothesColorCode, setClothesColorCode] = useState<string>('BLK');
  const [clothesSizeCode, setClothesSizeCode] = useState<string>('L');
  const [clothesSizeSystem, setClothesSizeSystem] = useState<SizeSystem>('IN');
  const [clothesFitOrStyle, setClothesFitOrStyle] = useState<string>('Regular Fit');
  const [clothesMaterial, setClothesMaterial] = useState<string>('Cotton');
  const [applySkuAsBarcode, setApplySkuAsBarcode] = useState<boolean>(true);
  const [updateNameWithClothesSpec, setUpdateNameWithClothesSpec] = useState<boolean>(false);
  const [showClothesMatrixModal, setShowClothesMatrixModal] = useState<boolean>(false);
  const [isShoesVariantMode, setIsShoesVariantMode] = useState<boolean>(false);
  const [shoesBrandPrefix, setShoesBrandPrefix] = useState<string>('');
  const [shoesGender, setShoesGender] = useState<GenderCode>('MEN');
  const [shoesTypeCode, setShoesTypeCode] = useState<string>('SNK');
  const [shoesColorCode, setShoesColorCode] = useState<string>('BLK');
  const [shoesSizeCode, setShoesSizeCode] = useState<string>('UK08');
  const [shoesSizeSystem, setShoesSizeSystem] = useState<ShoeSizeSystem>('UK');
  const [shoesStyleOrClosure, setShoesStyleOrClosure] = useState<string>('Lace-Up');
  const [shoesMaterial, setShoesMaterial] = useState<string>('Synthetic Leather');
  const [showShoesMatrixModal, setShowShoesMatrixModal] = useState<boolean>(false);
  const [showExportScaleModal, setShowExportScaleModal] = useState<boolean>(false);
  const [showSendToScaleModal, setShowSendToScaleModal] = useState<boolean>(false);

  const isInitializedRef = useRef(false);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const itemsRef = useRef<POSPurchaseItem[]>([]);
  itemsRef.current = items;

  const companyCode = company
    ? companyDataFolderService.getCompanyFolderCode(company, availableCompanies)
    : (company?.companyCode || '10000').toUpperCase().trim();
  const companyId = company?.id || 0;
  const storageKey = `ledgerx_pos_purchase_list_${companyCode}`;

  // 1. Calculate live closing stock from opening stock and all vouchers (Sales, Purchases, Returns)
  const calculateLiveStock = useCallback((item: any): number => {
    const targetId = Number(item.id) || 0;
    const targetName = (item.name || '').trim().toLowerCase();

    // Look up original stock item in stockItems for true opening quantity (name-first, never mix conflicting names via corrupt IDs)
    const matchedSi = (stockItems || []).find((si: any) => {
      const siName = (si.name || '').trim().toLowerCase();
      if (targetName && siName === targetName) return true;
      const namesConflict = Boolean(siName && targetName && siName !== targetName);
      return !namesConflict && isSafeItemId(targetId) && Number(si.id) === targetId;
    });
    let baseOpening = 0;
    if (matchedSi && matchedSi.openingQty !== undefined && matchedSi.openingQty !== null && matchedSi.openingQty !== '') {
      baseOpening = Number(matchedSi.openingQty) || 0;
    } else if (item.openingQty !== undefined && item.openingQty !== null && item.openingQty !== '') {
      baseOpening = Number(item.openingQty) || 0;
    } else if (item.openingStock !== undefined && item.openingStock !== null && item.openingStock !== '') {
      baseOpening = Number(item.openingStock) || 0;
    }

    let stock = baseOpening;

    for (const v of vouchers || []) {
      if (!v.inventoryEntries || !Array.isArray(v.inventoryEntries)) continue;
      const vType = String(v.type || v.voucherType || '').trim();
      for (const ie of v.inventoryEntries) {
        const matchId = Number(ie.stockItemId || ie.itemId) || 0;
        const matchName = (ie.itemName || '').trim().toLowerCase();
        const namesConflict = Boolean(matchName && targetName && matchName !== targetName);
        if ((matchName && targetName && matchName === targetName) || (!namesConflict && isSafeItemId(targetId) && matchId === targetId)) {
          const q = Number(ie.qty) || 0;
          if (vType === 'Purchase' || vType === 'Sales Return' || vType === 'Credit Note') {
            stock += q;
          } else if (vType === 'Sales' || vType === 'POS Sale' || vType === 'POS' || vType === 'Purchase Return' || vType === 'Debit Note') {
            stock -= q;
          } else if (vType === 'Manufacturing Journal' || vType === 'Manufacturing') {
            const isProd = ie.entryType === 'Production' || (ie.desc1 && ie.desc1.includes('Production'));
            if (isProd) stock += q;
            else stock -= q;
          }
        }
      }
    }
    return Math.round(stock * 100) / 100;
  }, [vouchers, stockItems]);

  // 2. Resolve initial and latest purchase prices (with tax)
  const resolvePurchasePrices = useCallback((item: any): { purchasePrice: number; newPurchasePrice: number } => {
    const gstRate = Number(item.gstRate) || 0;
    const baseOpeningRate = Number(item.openingRate) || 0;

    // Initial Purchase Price with Tax
    const initialPriceWithTax = item.showInclTax || item.rateInclTax
      ? Number(item.rateInclTax || baseOpeningRate)
      : Math.round(baseOpeningRate * (1 + gstRate / 100) * 100) / 100;

    // Check Purchase Vouchers (F9) for the latest purchase price with tax
    let latestRateWithTax = 0;
    let latestVoucherDate = 0;
    const targetId = Number(item.id);
    const targetName = (item.name || '').trim().toLowerCase();

    for (const v of vouchers || []) {
      if (v.type !== 'Purchase' || !v.inventoryEntries || !Array.isArray(v.inventoryEntries)) continue;
      const vDate = new Date(v.date || v.createdAt || 0).getTime();
      for (const ie of v.inventoryEntries) {
        const matchId = Number(ie.stockItemId || ie.itemId);
        const matchName = (ie.itemName || '').trim().toLowerCase();
        const namesConflict = Boolean(matchName && targetName && matchName !== targetName);
        if ((matchName && matchName === targetName) || (!namesConflict && isSafeItemId(targetId) && matchId === targetId)) {
          if (vDate >= latestVoucherDate) {
            latestVoucherDate = vDate;
            const rate = Number(ie.rate) || 0;
            const itemGst = Number(ie.gstRate ?? gstRate) || 0;
            latestRateWithTax = ie.rateInclTax
              ? Number(ie.rateInclTax)
              : Math.round(rate * (1 + itemGst / 100) * 100) / 100;
          }
        }
      }
    }

    const newPrice = (latestRateWithTax > 0 && latestRateWithTax !== initialPriceWithTax)
      ? latestRateWithTax
      : (latestRateWithTax > 0 ? latestRateWithTax : 0);

    return {
      purchasePrice: initialPriceWithTax,
      newPurchasePrice: newPrice,
    };
  }, [vouchers]);

  // 3. PERSISTENCE ENGINE: Save immediately to Database, Local Disk & Company Folder
  const persistChanges = useCallback(async (
    currentItems: POSPurchaseItem[],
    extraStockItems?: any[],
    updatedVouchers?: any[],
    updatedUnits?: any[]
  ) => {
    if (!currentItems || currentItems.length === 0) return;
    setSaveStatus('saving');
    try {
      // Stamp every item with companyId and companyCode
      const stampedItems = currentItems.map(it => ({
        ...it,
        companyId: companyId,
        companyCode: companyCode,
      }));

      // A. Save to LocalStorage immediately
      if (typeof window !== 'undefined') {
        localStorage.setItem(storageKey, JSON.stringify(stampedItems));
      }

      // B. Save to Database API /api/pos/purchase-list (both online Turso DB + offline JSON)
      try {
        const token = authClient.getToken();
        await fetch('/api/pos/purchase-list', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            companyId: companyId,
            companyCode: companyCode,
            items: stampedItems,
          }),
        });
      } catch (err) {
        console.warn("API save error:", err);
      }

      // Combine parent stockItems with any newly synced ERP stock items (extraStockItems takes precedence)
      const knownStockMap = new Map<string, any>();
      (stockItems || []).forEach((si: any) => {
        if (!si) return;
        const k = String(si.name || '').trim().toLowerCase() || String(si.id || '');
        if (k) knownStockMap.set(k, si);
      });
      (extraStockItems || []).forEach((si: any) => {
        if (!si) return;
        const k = String(si.name || '').trim().toLowerCase() || String(si.id || '');
        if (k) knownStockMap.set(k, { ...(knownStockMap.get(k) || {}), ...si });
      });
      const combinedKnownStock = Array.from(knownStockMap.values());

      // C. Save to C# Launcher Bridge and Local Company Folder (posPurchaseList + stockItems + optional units/vouchers)
      try {
        const convertedStockItems = stampedItems.map((it: any) => {
          const originalSi = combinedKnownStock.find((si: any) => si.id === it.id || (si.name && si.name.trim().toLowerCase() === (it.name || '').trim().toLowerCase()));
          const trueOpeningQty = Math.max(0, Number(originalSi?.openingQty !== undefined ? originalSi.openingQty : (it.openingStock !== undefined ? it.openingStock : it.openingQty)) || 0);
          const trueOpeningRate = Math.max(0, Number(originalSi?.openingRate !== undefined ? originalSi.openingRate : (it.purchasePrice || it.newPurchasePrice)) || 0);
          return {
            ...(originalSi || {}),
            id: it.id,
            name: it.name,
            companyId: companyId,
            companyCode: companyCode,
            barcode: it.barcode || '',
            sku: it.clothesMeta?.skuCode || it.shoesMeta?.skuCode || it.barcode || originalSi?.sku || '',
            hsnCode: it.hsnCode || originalSi?.hsnCode || '',
            hsnDescription: it.hsnDescription || originalSi?.hsnDescription || '',
            hsnDetailsSource: originalSi?.hsnDetailsSource || (it.hsnCode ? 'Specify details here' : ''),
            mrp: Number(it.mrp) || 0,
            retailSalePrice: Number(it.retailSalePrice) || 0,
            rateInclTax: Number(it.retailSalePrice) || 0,
            openingQty: trueOpeningQty,
            openingStock: trueOpeningQty,
            openingRate: trueOpeningRate,
            openingValue: trueOpeningQty * trueOpeningRate,
            unit: it.unit || originalSi?.unit || 'Nos',
            unitName: it.unit || originalSi?.unitName || 'Nos',
            gstRate: Number(it.gstRate ?? originalSi?.gstRate ?? 18),
            cessPerc: Number(it.cessPerc) || 0,
            expiryDate: it.expiryDate || '',
            variant: it.variant || '',
            variants: it.variants || (it.variant ? [it.variant] : []),
            clothesMeta: it.clothesMeta || undefined,
            shoesMeta: it.shoesMeta || undefined,
          };
        });

        await companyDataFolderService.saveCompanyFolder({
          companyCode,
          company: company ? { ...company, companyCode } : undefined,
          posPurchaseList: stampedItems,
          stockItems: convertedStockItems,
          ...(updatedVouchers && updatedVouchers.length > 0 ? { vouchers: updatedVouchers } : {}),
          ...(updatedUnits && updatedUnits.length > 0 ? { units: updatedUnits } : {}),
        });
      } catch (err) {
        console.warn("Folder service save error:", err);
      }

      // D. Merge updated fields back into stockItems for POS Sale
      if (onStockUpdated) {
        const scopedStockItems = combinedKnownStock.filter(si => {
          if (!companyId) return true;
          return !si.companyId || Number(si.companyId) === Number(companyId);
        });
        const updatedStockItems = scopedStockItems.map(si => {
          const found = currentItems.find(it => it.id === si.id || it.name.trim().toLowerCase() === (si.name || '').trim().toLowerCase());
          if (found) {
            return {
              ...si,
              companyId: companyId || si.companyId,
              barcode: found.barcode,
              sku: found.clothesMeta?.skuCode || found.shoesMeta?.skuCode || found.barcode,
              hsnCode: found.hsnCode || si.hsnCode || '',
              hsnDescription: found.hsnDescription || si.hsnDescription || '',
              mrp: found.mrp,
              discountPerc: found.discountPerc,
              discountAmt: found.discountAmt,
              retailSalePrice: found.retailSalePrice,
              expiryDate: found.expiryDate,
              cessPerc: found.cessPerc,
              variant: found.variant,
              variants: found.variants,
              clothesMeta: found.clothesMeta || undefined,
              shoesMeta: found.shoesMeta || undefined,
            };
          }
          return si;
        });
        // Also include any newly added garment/footwear/custom rows so POS Sale finds them immediately
        const existingIdSet = new Set(updatedStockItems.map((si: any) => Number(si.id)));
        const existingNameSet = new Set(updatedStockItems.map((si: any) => String(si.name || '').trim().toLowerCase()));
        currentItems.forEach(it => {
          const nm = (it.name || '').trim().toLowerCase();
          if (!existingIdSet.has(Number(it.id)) && !existingNameSet.has(nm)) {
            const matchedExtra = (extraStockItems || []).find((si: any) => Number(si.id) === Number(it.id) || (si.name && si.name.trim().toLowerCase() === nm));
            updatedStockItems.push({
              ...(matchedExtra || {}),
              id: it.id,
              name: it.name,
              companyId: companyId,
              companyCode: companyCode,
              barcode: it.barcode || '',
              sku: it.clothesMeta?.skuCode || it.shoesMeta?.skuCode || it.barcode || '',
              hsnCode: it.hsnCode || matchedExtra?.hsnCode || '',
              hsnDescription: it.hsnDescription || matchedExtra?.hsnDescription || '',
              hsnDetailsSource: matchedExtra?.hsnDetailsSource || (it.hsnCode ? 'Specify details here' : ''),
              mrp: Number(it.mrp) || 0,
              retailSalePrice: Number(it.retailSalePrice) || 0,
              rateInclTax: Number(it.retailSalePrice) || 0,
              openingQty: matchedExtra?.openingQty !== undefined ? Number(matchedExtra.openingQty) : (Number(it.openingStock) || 0),
              openingStock: matchedExtra?.openingStock !== undefined ? Number(matchedExtra.openingStock) : (Number(it.openingStock) || 0),
              unit: it.unit || 'NOS',
              unitName: it.unit || 'NOS',
              gstRate: Number(it.gstRate) || 5,
              cessPerc: Number(it.cessPerc) || 0,
              expiryDate: it.expiryDate || '',
              variant: it.variant || '',
              variants: it.variants || (it.variant ? [it.variant] : []),
              clothesMeta: it.clothesMeta || undefined,
              shoesMeta: it.shoesMeta || undefined,
            });
          }
        });
        onStockUpdated(updatedStockItems);
      }

      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(''), 3000);
    } catch (e) {
      console.error("Persist error:", e);
      setSaveStatus('dirty');
    }
  }, [storageKey, company, companyId, companyCode, stockItems, onStockUpdated]);

  // Debounced auto-save on change
  const triggerAutoSave = useCallback((updatedItems: POSPurchaseItem[]) => {
    setSaveStatus('dirty');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      persistChanges(updatedItems);
    }, 400);
  }, [persistChanges]);

  // Helper to build list by combining stock items with saved data
  const buildItemsList = useCallback((savedData: any[], explicitStockItems?: any[]): POSPurchaseItem[] => {
    const assignedBarcodes: string[] = [];

    const targetCode = String(companyCode || company?.companyCode || company?.code || '').toUpperCase().trim();
    const targetId = Number(companyId || company?.id);

    const matchCo = (cId: any, cCode: any) => {
      const scCode = String(cCode || '').toUpperCase().trim();
      const scId = Number(cId);
      if (targetCode && scCode && scCode === targetCode) return true;
      if (targetId && scId && targetId === scId) return true;
      if (targetCode && scId && String(scId) === targetCode) return true;
      if (targetId && scCode && String(targetId) === scCode) return true;
      return false;
    };

    const safeSavedData = healItemIdsAndBarcodes(savedData || []);
    const badSavedIds = getConflictingItemIds(safeSavedData);
    const savedByName = new Map<string, any>();
    const savedBySafeId = new Map<string, any>();

    // Index saved items by lowercased name FIRST and safe unique ID second
    safeSavedData.forEach(s => {
      if (!s) return;
      if (explicitStockItems && explicitStockItems.length > 0) {
        if (s.companyCode && targetCode && String(s.companyCode).toUpperCase().trim() !== targetCode) return;
      } else if (s.companyCode || s.companyId) {
        if (!matchCo(s.companyId, s.companyCode)) return;
      }
      if (s.name) savedByName.set(String(s.name).trim().toLowerCase(), s);
      if (isSafeItemId(s.id) && !badSavedIds.has(Number(s.id))) {
        savedBySafeId.set(String(s.id), s);
      }
    });

    const effectiveStock = (Array.isArray(explicitStockItems) && explicitStockItems.length > 0)
      ? explicitStockItems
      : (Array.isArray(stockItems) ? stockItems : []);

    // 1. Process items from stockItems strictly belonging to this company
    const scopedStockItems = effectiveStock.filter(si => {
      if (!si) return false;
      // If explicitStockItems was passed directly from loaded company folder, trust it
      if (explicitStockItems && explicitStockItems.length > 0) {
        if (si.companyCode && targetCode && String(si.companyCode).toUpperCase().trim() !== targetCode) {
          return false;
        }
        return true;
      }
      if (!companyId && !companyCode) return false;
      if (si.companyCode && targetCode && String(si.companyCode).toUpperCase().trim() === targetCode) {
        return true;
      }
      if (si.companyId || si.companyCode) {
        return matchCo(si.companyId, si.companyCode);
      }
      return true;
    });
    const badStockIds = getConflictingItemIds(scopedStockItems);

    const built: POSPurchaseItem[] = scopedStockItems.map((si, idx) => {
      const siNameLower = (si.name || '').trim().toLowerCase();
      const safeLookup = isSafeItemId(si.id) && !badStockIds.has(Number(si.id)) ? savedBySafeId.get(String(si.id)) : undefined;
      const saved = (siNameLower ? savedByName.get(siNameLower) : undefined) || safeLookup || {};
      const { purchasePrice, newPurchasePrice } = resolvePurchasePrices(si);
      const liveStock = calculateLiveStock(si);

      let barcode = String(saved.barcode !== undefined ? saved.barcode : (si.barcode || '')).trim();
      if (!barcode) {
        barcode = generateNextUniqueBarcode(assignedBarcodes);
      }
      assignedBarcodes.push(barcode);

      // MRP resolution: Saved value takes first priority!
      let mrp = 0;
      if (saved.mrp !== undefined && saved.mrp !== null && saved.mrp !== '') {
        mrp = Number(saved.mrp) || 0;
      } else if (si.mrp !== undefined && si.mrp !== null && si.mrp > 0) {
        mrp = Number(si.mrp) || 0;
      } else if (purchasePrice > 0) {
        mrp = Math.round(purchasePrice * 1.2 * 100) / 100;
      }

      // Discount %
      let discountPerc = 0;
      if (saved.discountPerc !== undefined && saved.discountPerc !== null && saved.discountPerc !== '') {
        discountPerc = Number(saved.discountPerc) || 0;
      } else if (si.defaultDiscount !== undefined && si.defaultDiscount > 0) {
        discountPerc = Number(si.defaultDiscount) || 0;
      }

      // Discount Amount
      let discountAmt = 0;
      if (saved.discountAmt !== undefined && saved.discountAmt !== null && saved.discountAmt !== '') {
        discountAmt = Number(saved.discountAmt) || 0;
      } else if (mrp > 0 && discountPerc > 0) {
        discountAmt = Math.round((mrp * discountPerc / 100) * 100) / 100;
      }

      // Retail Sale Price: Saved value takes first priority!
      let retailSalePrice = 0;
      if (saved.retailSalePrice !== undefined && saved.retailSalePrice !== null && saved.retailSalePrice !== '') {
        retailSalePrice = Number(saved.retailSalePrice) || 0;
      } else if (si.retailSalePrice !== undefined && si.retailSalePrice > 0) {
        retailSalePrice = Number(si.retailSalePrice) || 0;
      } else {
        retailSalePrice = Math.max(0, mrp - discountAmt);
      }

      return {
        id: si.id,
        sNo: idx + 1,
        name: si.name,
        purchasePrice,
        newPurchasePrice,
        expiryDate: saved.expiryDate !== undefined ? saved.expiryDate : (si.expiryDate || ''),
        cessPerc: Number(saved.cessPerc !== undefined ? saved.cessPerc : (si.cessPerc || 0)),
        // openingStock holds true initial stock; closingStock holds dynamic live stock
        openingStock: Math.max(0, Number(si.openingQty !== undefined ? si.openingQty : (saved.openingStock !== undefined ? saved.openingStock : 0))),
        closingStock: liveStock,
        currentStock: liveStock,
        barcode,
        mrp: Math.round(mrp * 100) / 100,
        discountPerc: Math.round(discountPerc * 100) / 100,
        discountAmt: Math.round(discountAmt * 100) / 100,
        retailSalePrice: Math.round(retailSalePrice * 100) / 100,
        unit: resolveUnitString(si) || resolveUnitString(saved),
        gstRate: Number(si.gstRate ?? saved.gstRate) || 18,
        hsnCode: si.hsnCode || saved.hsnCode || '',
        hsnDescription: si.hsnDescription || saved.hsnDescription || '',
        variant: saved.variant || (Array.isArray(saved.variants) && saved.variants[0]) || si.variant || (Array.isArray(si.variants) && si.variants[0]) || '',
        variants: saved.variants || (saved.variant ? [saved.variant] : (si.variants || [])),
        clothesMeta: saved.clothesMeta || si.clothesMeta || undefined,
        shoesMeta: saved.shoesMeta || si.shoesMeta || undefined,
      };
    });

    // 2. Also preserve any custom inserted items that were in savedData but not in stockItems
    safeSavedData.forEach(s => {
      if (!s) return;
      if (explicitStockItems && explicitStockItems.length > 0) {
        if (s.companyCode && targetCode && String(s.companyCode).toUpperCase().trim() !== targetCode) return;
      } else if (s.companyCode || s.companyId) {
        if (!matchCo(s.companyId, s.companyCode)) return;
      }
      const sNameLower = (s.name || '').trim().toLowerCase();
      const alreadyIncluded = built.some(b =>
        b.name.trim().toLowerCase() === sNameLower ||
        (isSafeItemId(s.id) && !badSavedIds.has(Number(s.id)) && b.id === s.id)
      );
      if (!alreadyIncluded && s.name) {
        built.push({
          id: isSafeItemId(s.id) ? s.id : nextSafeNumericId(built),
          sNo: built.length + 1,
          name: s.name,
          purchasePrice: Number(s.purchasePrice) || 0,
          newPurchasePrice: Number(s.newPurchasePrice) || 0,
          expiryDate: s.expiryDate || '',
          cessPerc: Number(s.cessPerc) || 0,
          openingStock: Number(s.openingStock) || 0,
          closingStock: calculateLiveStock(s),
          currentStock: calculateLiveStock(s),
          barcode: s.barcode || generateNextUniqueBarcode(assignedBarcodes),
          mrp: Number(s.mrp) || 0,
          discountPerc: Number(s.discountPerc) || 0,
          discountAmt: Number(s.discountAmt) || 0,
          retailSalePrice: Number(s.retailSalePrice) || 0,
          unit: resolveUnitString(s),
          gstRate: Number(s.gstRate) || 18,
          hsnCode: s.hsnCode || '',
          hsnDescription: s.hsnDescription || '',
          variant: s.variant || (Array.isArray(s.variants) && s.variants[0]) || '',
          variants: s.variants || (s.variant ? [s.variant] : []),
          clothesMeta: s.clothesMeta || undefined,
          shoesMeta: s.shoesMeta || undefined,
        });
      }
    });

    // 3. Strict Deduplication: Ensure each item appears exactly once by unique trimmed lowercase name
    const dedupedBuilt: POSPurchaseItem[] = [];
    const seenNames = new Set<string>();
    for (const item of built) {
      if (!item || !item.name) continue;
      const cleanName = item.name.trim().toLowerCase();
      if (seenNames.has(cleanName)) continue;
      seenNames.add(cleanName);
      dedupedBuilt.push({
        ...item,
        sNo: dedupedBuilt.length + 1,
      });
    }

    return syncLooseItemsAlphabeticalKeys(healItemIdsAndBarcodes(dedupedBuilt));
  }, [stockItems, companyId, companyCode, calculateLiveStock, resolvePurchasePrices]);

  // 4. Initial and company-change load from LocalStorage and Database API
  const prevCompanyCodeRef = useRef<string | null>(null);
  useEffect(() => {
    if (prevCompanyCodeRef.current === companyCode && isInitializedRef.current) return;
    prevCompanyCodeRef.current = companyCode;
    isInitializedRef.current = true;

    const isClient = permissionGuard.isClientSession();

    // A. Read LocalStorage cache first (ONLY for standalone main PC, NEVER in client session)
    let cachedList: any[] = [];
    if (!isClient) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            cachedList = parsed;
          }
        }
      } catch (e) { }
    }

    // Initialize with cached list or stock items
    const initialBuilt = buildItemsList(cachedList);
    setItems(initialBuilt);

    // B. Fetch fresh data directly from Host PC company folder
    companyDataFolderService.loadCompanyFolder(companyCode).then(folder => {
      if (folder) {
        const folderStock = Array.isArray(folder.stockItems) ? folder.stockItems : [];
        const folderList = Array.isArray(folder.posPurchaseList) ? folder.posPurchaseList : [];
        const freshBuilt = buildItemsList(folderList, folderStock);
        setItems(freshBuilt);
        if (!isClient && typeof window !== 'undefined') {
          localStorage.setItem(storageKey, JSON.stringify(freshBuilt));
        }
        if (freshBuilt.length > 0 && onStockUpdated) {
          const convertedStock = freshBuilt.map(b => {
            const originalSi = folderStock.find((si: any) => si.id === b.id || (si.name && si.name.trim().toLowerCase() === (b.name || '').trim().toLowerCase()));
            const trueOpeningQty = Math.max(0, Number(originalSi?.openingQty !== undefined ? originalSi.openingQty : (b.openingStock !== undefined ? b.openingStock : b.openingQty)) || 0);
            const trueOpeningRate = Math.max(0, Number(originalSi?.openingRate !== undefined ? originalSi.openingRate : b.purchasePrice) || 0);
            return {
              id: b.id,
              companyId: companyId || companyCode,
              companyCode: companyCode,
              name: b.name,
              alias: b.barcode || '',
              partNumber: b.barcode || '',
              barcode: b.barcode || '',
              groupName: b.variant || 'Primary',
              categoryName: 'Primary',
              unit: b.unit || 'PCS',
              unitName: b.unit || 'PCS',
              gstRate: Number(b.gstRate || 18),
              cessRate: Number(b.cessPerc || 0),
              mrp: Number(b.mrp || 0),
              retailSalePrice: Number(b.retailSalePrice || b.mrp || 0),
              rateInclTax: Number(b.retailSalePrice || b.mrp || 0),
              openingQty: trueOpeningQty,
              openingStock: trueOpeningQty,
              openingRate: trueOpeningRate,
              openingValue: trueOpeningQty * trueOpeningRate,
              variant: b.variant || '',
              variants: b.variants || (b.variant ? [b.variant] : []),
              expiryDate: b.expiryDate || '',
            };
          });
          onStockUpdated(convertedStock);
        }
        return;
      }
      // Fallback to API if folder not found
      const fetchApiUrl = `/api/pos/purchase-list?companyCode=${encodeURIComponent(companyCode)}&companyId=${companyId}`;
      const token = authClient.getToken();
      fetch(fetchApiUrl, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : undefined,
      })
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.items)) {
            const freshBuilt = buildItemsList(data.items);
            setItems(freshBuilt);
            if (typeof window !== 'undefined') {
              localStorage.setItem(storageKey, JSON.stringify(freshBuilt));
            }
          }
        })
        .catch(err => {
          console.warn("Could not fetch remote purchase list:", err);
        });
    }).catch(() => { });
  }, [storageKey, companyCode, companyId, buildItemsList, onStockUpdated]);

  // 4B. Live Reactive Sync: When stockItems prop updates (e.g. user altered item unit or name in Masters), update items immediately!
  useEffect(() => {
    if (!isInitializedRef.current || !stockItems || stockItems.length === 0) return;
    setItems(prev => {
      let hasChanges = false;
      const updated = prev.map(item => {
        const matchedSi = (stockItems || []).find(
          si => si.id === item.id || (si.name && si.name.trim().toLowerCase() === item.name.trim().toLowerCase())
        );
        if (!matchedSi) return item;

        const liveUnit = resolveUnitString(matchedSi);
        const liveStock = calculateLiveStock(matchedSi);
        const liveName = matchedSi.name || item.name;
        const trueOpeningStock = Math.max(0, Number(matchedSi.openingQty !== undefined ? matchedSi.openingQty : matchedSi.openingStock) || 0);

        if (
          item.unit !== liveUnit ||
          item.openingStock !== trueOpeningStock ||
          item.closingStock !== liveStock ||
          (item as any).currentStock !== liveStock ||
          item.name !== liveName
        ) {
          hasChanges = true;
          return {
            ...item,
            name: liveName,
            unit: liveUnit,
            openingStock: trueOpeningStock,
            closingStock: liveStock,
            currentStock: liveStock,
          };
        }
        return item;
      });

      if (hasChanges) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(storageKey, JSON.stringify(updated));
        }
        return updated;
      }
      return prev;
    });
  }, [stockItems, vouchers, calculateLiveStock, storageKey]);

  // 5. Reactive Item Updating with Auto-Save
  const handleUpdateItem = (id: number, field: keyof POSPurchaseItem, value: any) => {
    setItems(prev => {
      const updated = prev.map(item => {
        if (item.id !== id) return item;
        const cur = { ...item, [field]: value };

        if (field === 'mrp') {
          const mrp = Math.max(0, Number(value) || 0);
          cur.mrp = mrp;
          if (cur.discountPerc > 0) {
            cur.discountAmt = Math.round((mrp * cur.discountPerc / 100) * 100) / 100;
          }
          cur.retailSalePrice = Math.round(Math.max(0, mrp - cur.discountAmt) * 100) / 100;
        }
        else if (field === 'discountPerc') {
          const perc = Math.max(0, Math.min(100, Number(value) || 0));
          cur.discountPerc = perc;
          cur.discountAmt = Math.round((cur.mrp * perc / 100) * 100) / 100;
          cur.retailSalePrice = Math.round(Math.max(0, cur.mrp - cur.discountAmt) * 100) / 100;
        }
        else if (field === 'discountAmt') {
          const amt = Math.max(0, Number(value) || 0);
          cur.discountAmt = amt;
          cur.discountPerc = cur.mrp > 0 ? Math.round((amt / cur.mrp * 100) * 100) / 100 : 0;
          cur.retailSalePrice = Math.round(Math.max(0, cur.mrp - amt) * 100) / 100;
        }
        else if (field === 'retailSalePrice') {
          const rsp = Math.max(0, Number(value) || 0);
          cur.retailSalePrice = rsp;
          if (cur.mrp > rsp) {
            cur.discountAmt = Math.round((cur.mrp - rsp) * 100) / 100;
            cur.discountPerc = Math.round((cur.discountAmt / cur.mrp * 100) * 100) / 100;
          } else {
            cur.discountAmt = 0;
            cur.discountPerc = 0;
          }
        }

        return cur;
      });

      triggerAutoSave(updated);
      return updated;
    });
  };

  // Immediate save on blur
  const handleCellBlur = () => {
    persistChanges(itemsRef.current);
  };

  // 6. Keyboard & Enter-key Navigation between Cells (Excel Workflow)
  const handleCellKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, rowIdx: number, colIdx: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();

      // Flush current value immediately
      persistChanges(itemsRef.current);

      // If last editable column in row (Retail Sale Price), jump to next row
      if (colIdx >= EDITABLE_COLS_COUNT - 1) {
        const nextRowIdx = rowIdx + 1;
        if (nextRowIdx < items.length) {
          const nextEl = document.getElementById(`pos-cell-${nextRowIdx}-1`); // focus expiryDate of next row
          if (nextEl) nextEl.focus();
        } else {
          // If on the very last row, insert a new row automatically
          handleInsertRow();
          setTimeout(() => {
            const el = document.getElementById(`pos-cell-${nextRowIdx}-0`);
            if (el) el.focus();
          }, 80);
        }
      } else {
        // Move to next cell in current row
        const nextCol = colIdx + 1;
        const nextEl = document.getElementById(`pos-cell-${rowIdx}-${nextCol}`);
        if (nextEl) nextEl.focus();
      }
    } else if (e.key === 'ArrowDown') {
      const nextRow = rowIdx + 1;
      if (nextRow < items.length) {
        e.preventDefault();
        const el = document.getElementById(`pos-cell-${nextRow}-${colIdx}`);
        if (el) el.focus();
      }
    } else if (e.key === 'ArrowUp') {
      const prevRow = rowIdx - 1;
      if (prevRow >= 0) {
        e.preventDefault();
        const el = document.getElementById(`pos-cell-${prevRow}-${colIdx}`);
        if (el) el.focus();
      }
    }
  };

  // 7. Insert new product row
  const handleInsertRow = () => {
    const newId = nextSafeNumericId(items);
    const existingBarcodes = items.map(i => i.barcode);
    const newBarcode = generateNextUniqueBarcode(existingBarcodes);

    const newItem: POSPurchaseItem = {
      id: newId,
      sNo: items.length + 1,
      name: `NEW ITEM ${items.length + 1}`,
      purchasePrice: 0,
      newPurchasePrice: 0,
      expiryDate: '',
      cessPerc: 0,
      openingStock: 0,
      closingStock: 0,
      currentStock: 0,
      barcode: newBarcode,
      mrp: 0,
      discountPerc: 0,
      discountAmt: 0,
      retailSalePrice: 0,
      unit: 'NOS',
      gstRate: 18,
      variant: '',
      variants: [],
    };

    setItems(prev => {
      const updated = [...prev, newItem];
      persistChanges(updated);
      return updated;
    });
  };

  // 8. Delete row
  const handleDeleteRow = (id: number) => {
    if (confirm('Are you sure you want to remove this item from the Purchase POS List?')) {
      setItems(prev => {
        const updated = prev.filter(i => i.id !== id).map((it, idx) => ({ ...it, sNo: idx + 1 }));
        persistChanges(updated);
        return updated;
      });
    }
  };

  // 9. Auto-generate missing unique barcodes
  const handleAutoGenerateMissingBarcodes = () => {
    const existing = items.map(i => i.barcode).filter(Boolean);
    let count = 0;
    setItems(prev => {
      const updated = prev.map(item => {
        if (!item.barcode || !item.barcode.trim()) {
          const nextCode = generateNextUniqueBarcode(existing);
          existing.push(nextCode);
          count++;
          return { ...item, barcode: nextCode };
        }
        return item;
      });
      persistChanges(updated);
      return updated;
    });
    alert(`Assigned unique barcodes for ${count} items!`);
  };

  // 10. Manual Save button trigger
  const handleManualSave = async () => {
    setIsSaving(true);
    await persistChanges(items);
    setIsSaving(false);
  };

  // Audio Feedback Synthesizer for tactile touch
  const playTouchBeep = useCallback((freq = 920, duration = 0.035) => {
    try {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
      setTimeout(() => ctx.close().catch(() => { }), (duration + 0.1) * 1000);
    } catch (_) { }
  }, []);

  // Unique list of all existing variants across all items
  const existingVariants = useMemo(() => {
    const set = new Set<string>();
    items.forEach(it => {
      const v = (it.variant || it.variants?.[0] || '').trim();
      if (v) set.add(v);
    });
    return Array.from(set).sort();
  }, [items]);

  const openVariantModal = useCallback((item: POSPurchaseItem) => {
    playTouchBeep();
    setVariantModalItem(item);
    setVariantInputText(item.variant || item.variants?.[0] || '');
    if (item.clothesMeta) {
      setIsClothesVariantMode(true);
      setIsShoesVariantMode(false);
      setClothesBrandPrefix(item.clothesMeta.brandPrefix || '');
      setClothesGender(item.clothesMeta.genderCode || 'MEN');
      setClothesVariantCode(item.clothesMeta.variantCode || 'TSH');
      setClothesColorCode(item.clothesMeta.colorCode || 'BLK');
      setClothesSizeCode(item.clothesMeta.sizeCode || 'L');
      setClothesSizeSystem(item.clothesMeta.sizeSystem || 'IN');
      setClothesFitOrStyle(item.clothesMeta.fitOrStyle || 'Regular Fit');
      setClothesMaterial(item.clothesMeta.material || 'Cotton');
      setApplySkuAsBarcode(true);
      setUpdateNameWithClothesSpec(false);
    } else if (item.shoesMeta) {
      setIsClothesVariantMode(false);
      setIsShoesVariantMode(true);
      setShoesBrandPrefix(item.shoesMeta.brandPrefix || '');
      setShoesGender(item.shoesMeta.genderCode || 'MEN');
      setShoesTypeCode(item.shoesMeta.typeCode || 'SNK');
      setShoesColorCode(item.shoesMeta.colorCode || 'BLK');
      setShoesSizeCode(item.shoesMeta.sizeCode || 'UK08');
      setShoesSizeSystem(item.shoesMeta.sizeSystem || 'UK');
      setShoesStyleOrClosure(item.shoesMeta.styleOrClosure || 'Lace-Up');
      setShoesMaterial(item.shoesMeta.material || 'Synthetic Leather');
      setApplySkuAsBarcode(true);
      setUpdateNameWithClothesSpec(false);
    } else {
      setIsClothesVariantMode(false);
      setIsShoesVariantMode(false);
      setApplySkuAsBarcode(true);
      setUpdateNameWithClothesSpec(false);
    }
  }, [playTouchBeep]);

  const clothesVariantsForGender = useMemo(() => getClothesVariantsForGender(clothesGender), [clothesGender]);
  const clothesSizesForGender = useMemo(() => getClothesSizesForGender(clothesGender), [clothesGender]);
  const shoesTypesForGender = useMemo(() => getFootwearTypesForGender(shoesGender), [shoesGender]);
  const shoesSizesForGender = useMemo(() => getFootwearSizesForGender(shoesGender), [shoesGender]);

  const liveClothesMeta = useMemo(() => {
    return buildClothesMeta({
      brandPrefix: clothesBrandPrefix,
      genderCode: clothesGender,
      variantCode: clothesVariantCode,
      colorCode: clothesColorCode,
      sizeCode: clothesSizeCode,
      sizeSystem: clothesSizeSystem,
      fitOrStyle: clothesFitOrStyle,
      material: clothesMaterial,
    });
  }, [
    clothesBrandPrefix,
    clothesGender,
    clothesVariantCode,
    clothesColorCode,
    clothesSizeCode,
    clothesSizeSystem,
    clothesFitOrStyle,
    clothesMaterial,
  ]);

  const liveShoesMeta = useMemo(() => {
    return buildShoesMeta({
      brandPrefix: shoesBrandPrefix,
      genderCode: shoesGender,
      typeCode: shoesTypeCode,
      colorCode: shoesColorCode,
      sizeCode: shoesSizeCode,
      sizeSystem: shoesSizeSystem,
      styleOrClosure: shoesStyleOrClosure,
      material: shoesMaterial,
    });
  }, [
    shoesBrandPrefix,
    shoesGender,
    shoesTypeCode,
    shoesColorCode,
    shoesSizeCode,
    shoesSizeSystem,
    shoesStyleOrClosure,
    shoesMaterial,
  ]);

  const handleSaveVariant = () => {
    if (!variantModalItem) return;
    playTouchBeep(1046, 0.05);
    if (isClothesVariantMode) {
      const meta = liveClothesMeta;
      const badgeLabel = formatClothesVariantBadge(meta);
      setItems(prev => {
        const updated = prev.map(it => {
          if (it.id !== variantModalItem.id) return it;
          let updatedName = it.name;
          if (updateNameWithClothesSpec) {
            const specSuffix = `(${meta.colorLabel} - ${meta.sizeCode})`;
            if (/^NEW ITEM \d+$/i.test(updatedName.trim())) {
              updatedName = `${meta.genderLabel} ${meta.colorLabel} ${meta.variantLabel} (${meta.sizeCode})`;
            } else if (!updatedName.includes(specSuffix)) {
              updatedName = `${updatedName.trim()} ${specSuffix}`;
            }
          }
          return {
            ...it,
            name: updatedName,
            barcode: applySkuAsBarcode ? meta.skuCode : it.barcode,
            variant: badgeLabel,
            variants: ['Clothes', meta.variantLabel, meta.skuCode],
            clothesMeta: meta,
            shoesMeta: undefined,
          };
        });
        const synced = syncLooseItemsAlphabeticalKeys(updated);
        persistChanges(synced);
        return synced;
      });
      setVariantModalItem(null);
      return;
    }

    if (isShoesVariantMode) {
      const meta = liveShoesMeta;
      const badgeLabel = formatShoesVariantBadge(meta);
      setItems(prev => {
        const updated = prev.map(it => {
          if (it.id !== variantModalItem.id) return it;
          let updatedName = it.name;
          if (updateNameWithClothesSpec) {
            const specSuffix = `(${meta.colorLabel} - ${meta.sizeCode})`;
            if (/^NEW ITEM \d+$/i.test(updatedName.trim())) {
              updatedName = `${meta.genderLabel} ${meta.colorLabel} ${meta.typeLabel} (${meta.sizeCode})`;
            } else if (!updatedName.includes(specSuffix)) {
              updatedName = `${updatedName.trim()} ${specSuffix}`;
            }
          }
          return {
            ...it,
            name: updatedName,
            barcode: applySkuAsBarcode ? meta.skuCode : it.barcode,
            variant: badgeLabel,
            variants: ['Shoes', meta.typeLabel, meta.skuCode],
            shoesMeta: meta,
            clothesMeta: undefined,
          };
        });
        const synced = syncLooseItemsAlphabeticalKeys(updated);
        persistChanges(synced);
        return synced;
      });
      setVariantModalItem(null);
      return;
    }

    const v = variantInputText.trim();
    setItems(prev => {
      const updated = prev.map(it => {
        if (it.id === variantModalItem.id) {
          return {
            ...it,
            variant: v,
            variants: v ? [v] : [],
            clothesMeta: undefined,
            shoesMeta: undefined,
          };
        }
        return it;
      });
      const synced = syncLooseItemsAlphabeticalKeys(updated);
      persistChanges(synced);
      return synced;
    });
    setVariantModalItem(null);
  };

  const handleClearVariant = () => {
    if (!variantModalItem) return;
    playTouchBeep(700, 0.04);
    setItems(prev => {
      const updated = prev.map(it => {
        if (it.id === variantModalItem.id) {
          return {
            ...it,
            variant: '',
            variants: [],
            clothesMeta: undefined,
            shoesMeta: undefined,
            scaleKeyNo: undefined,
          };
        }
        return it;
      });
      const synced = syncLooseItemsAlphabeticalKeys(updated);
      persistChanges(synced);
      return synced;
    });
    setVariantModalItem(null);
  };

  const appendBulkStructuredItems = useCallback((
    rows: Array<{
      name: string;
      barcode: string;
      purchasePrice: number;
      mrp: number;
      retailSalePrice: number;
      openingStock: number;
      gstRate: number;
      unit: string;
      hsnCode?: string;
      hsnDescription?: string;
      variant: string;
      variants: string[];
      clothesMeta?: ClothesMeta;
      shoesMeta?: ShoesMeta;
    }>
  ): number => {
    const prev = itemsRef.current || [];
    const existingBarcodes = new Set(prev.map(i => String(i.barcode || '').trim().toUpperCase()).filter(Boolean));
    const existingNames = new Set(prev.map(i => String(i.name || '').trim().toLowerCase()).filter(Boolean));
    let nextId = nextSafeNumericId(prev);
    const newRows: POSPurchaseItem[] = [];

    rows.forEach(r => {
      const skuUpper = String(r.barcode || '').trim().toUpperCase();
      const nameLower = String(r.name || '').trim().toLowerCase();
      if ((skuUpper && existingBarcodes.has(skuUpper)) || (nameLower && existingNames.has(nameLower))) {
        return;
      }
      existingBarcodes.add(skuUpper);
      existingNames.add(nameLower);
      nextId += 1;
      const taxAndUnit = resolveApparelTaxAndUnit(r.clothesMeta, r.shoesMeta);
      const resolvedUnit = (r.unit || taxAndUnit.unit || 'PCS').trim();
      const resolvedHsn = r.hsnCode || taxAndUnit.hsnCode || '';
      const resolvedHsnDesc = r.hsnDescription || taxAndUnit.hsnDescription || '';

      newRows.push({
        id: nextId,
        sNo: prev.length + newRows.length + 1,
        name: r.name,
        purchasePrice: Number(r.purchasePrice) || 0,
        newPurchasePrice: Number(r.purchasePrice) || 0,
        expiryDate: '',
        cessPerc: 0,
        openingStock: Number(r.openingStock) || 0,
        closingStock: Number(r.openingStock) || 0,
        currentStock: Number(r.openingStock) || 0,
        barcode: r.barcode,
        mrp: Number(r.mrp) || 0,
        discountPerc: r.mrp > r.retailSalePrice ? Math.round(((r.mrp - r.retailSalePrice) / r.mrp) * 10000) / 100 : 0,
        discountAmt: r.mrp > r.retailSalePrice ? Math.round((r.mrp - r.retailSalePrice) * 100) / 100 : 0,
        retailSalePrice: Number(r.retailSalePrice) || Number(r.mrp) || 0,
        unit: resolvedUnit,
        gstRate: Number(r.gstRate) || 5,
        hsnCode: resolvedHsn,
        hsnDescription: resolvedHsnDesc,
        variant: r.variant,
        variants: r.variants,
        clothesMeta: r.clothesMeta,
        shoesMeta: r.shoesMeta,
      });
    });

    if (newRows.length === 0) return 0;

    const merged = syncLooseItemsAlphabeticalKeys([...prev, ...newRows]);
    setItems(merged);

    // Run ERP Sync + Permanent Disk/DB Persistence outside React state updater
    (async () => {
      try {
        const effectiveVoucherDate = currentDate || new Date().toISOString().split('T')[0];
        const erpRes = await syncNewMatrixItemsToErp({
          company,
          companyCode,
          newItems: newRows.map(nr => ({
            id: nr.id,
            name: nr.name,
            barcode: nr.barcode,
            purchasePrice: nr.purchasePrice,
            mrp: nr.mrp,
            retailSalePrice: nr.retailSalePrice,
            openingStock: nr.openingStock,
            gstRate: nr.gstRate,
            unit: nr.unit,
            variant: nr.variant || '',
            variants: nr.variants || [],
            hsnCode: nr.hsnCode,
            hsnDescription: nr.hsnDescription,
            clothesMeta: nr.clothesMeta,
            shoesMeta: nr.shoesMeta,
          })),
          existingUnits: units || [],
          existingStockItems: stockItems || [],
          existingLedgers: ledgers || [],
          existingVouchers: vouchers || [],
          voucherDate: effectiveVoucherDate,
        });

        // Apply any backend-assigned StockItem IDs back to rows cleanly
        let finalMerged = merged;
        if (erpRes.createdStockItems.length > 0) {
          const idByName = new Map<string, number>();
          erpRes.createdStockItems.forEach(si => {
            if (si?.name && si?.id) idByName.set(String(si.name).trim().toLowerCase(), Number(si.id));
          });
          let changedId = false;
          finalMerged = merged.map(row => {
            const mappedId = idByName.get(String(row.name || '').trim().toLowerCase());
            if (mappedId && mappedId !== row.id) {
              changedId = true;
              return { ...row, id: mappedId };
            }
            return row;
          });
          if (changedId) {
            setItems(finalMerged);
          }
        }

        if (onErpMatrixSync) {
          onErpMatrixSync(erpRes);
        }

        const nextUnits = erpRes.createdUnits.length > 0
          ? [...(units || []), ...erpRes.createdUnits]
          : undefined;
        const nextVouchers = erpRes.createdPurchaseVoucher
          ? [...(vouchers || []), erpRes.createdPurchaseVoucher]
          : undefined;

        await persistChanges(finalMerged, erpRes.createdStockItems, nextVouchers, nextUnits);
      } catch (err) {
        console.warn("Matrix ERP sync failed (falling back to local persist):", err);
        await persistChanges(merged);
      }
    })();

    return newRows.length;
  }, [company, companyCode, currentDate, ledgers, units, stockItems, vouchers, onErpMatrixSync, persistChanges]);

  const handleBulkAddClothesItems = useCallback((rows: ClothesBulkItemInput[]): number => {
    return appendBulkStructuredItems(rows.map(r => {
      const resolved = resolveApparelTaxAndUnit(r.clothesMeta, undefined);
      return {
        ...r,
        unit: resolved.unit || 'PCS',
        hsnCode: resolved.hsnCode,
        hsnDescription: resolved.hsnDescription,
        variant: formatClothesVariantBadge(r.clothesMeta),
        variants: ['Clothes', r.clothesMeta.variantLabel, r.clothesMeta.skuCode],
      };
    }));
  }, [appendBulkStructuredItems]);

  const handleBulkAddShoesItems = useCallback((rows: ShoesBulkItemInput[]): number => {
    return appendBulkStructuredItems(rows.map(r => {
      const resolved = resolveApparelTaxAndUnit(undefined, r.shoesMeta);
      return {
        ...r,
        unit: resolved.unit || 'PAIR',
        hsnCode: resolved.hsnCode,
        hsnDescription: resolved.hsnDescription,
        variant: formatShoesVariantBadge(r.shoesMeta),
        variants: ['Shoes', r.shoesMeta.typeLabel, r.shoesMeta.skuCode],
      };
    }));
  }, [appendBulkStructuredItems]);

  // Global keyboard shortcuts (Ctrl+S, F3 & Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F3' && !permissionGuard.isClientSession()) {
        e.preventDefault();
        e.stopPropagation();
        (e as any).stopImmediatePropagation?.();
        setShowCompanySwitchModal(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
      } else if (e.key === 'Escape') {
        if (previewJob) {
          e.preventDefault();
          e.stopPropagation();
          setPreviewJob(null);
        } else if (showCompanySwitchModal) {
          e.preventDefault();
          e.stopPropagation();
          setShowCompanySwitchModal(false);
        } else if (showClothesMatrixModal) {
          e.preventDefault();
          e.stopPropagation();
          setShowClothesMatrixModal(false);
        } else if (showShoesMatrixModal) {
          e.preventDefault();
          e.stopPropagation();
          setShowShoesMatrixModal(false);
        } else if (variantModalItem) {
          e.preventDefault();
          e.stopPropagation();
          setVariantModalItem(null);
        } else if (printModalItem) {
          e.preventDefault();
          e.stopPropagation();
          setPrintModalItem(null);
        } else if (showBulkPrintModal) {
          e.preventDefault();
          e.stopPropagation();
          setShowBulkPrintModal(false);
        } else if (searchQuery.trim()) {
          e.preventDefault();
          e.stopPropagation();
          setSearchQuery('');
        } else {
          e.preventDefault();
          e.stopPropagation();
          (e as any).stopImmediatePropagation?.();
          onBack();
        }
      }
    };

    try {
      if (typeof window !== 'undefined' && (navigator as any)?.keyboard?.lock) {
        (navigator as any).keyboard.lock(['Escape']).catch(() => { });
      }
    } catch (_) { }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [items, previewJob, variantModalItem, printModalItem, showBulkPrintModal, showCompanySwitchModal, showClothesMatrixModal, showShoesMatrixModal, searchQuery, onBack]);

  // Filter items
  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return items;
    return items.filter(
      i => (i.name && i.name.toLowerCase().includes(q)) ||
        (i.barcode && i.barcode.toLowerCase().includes(q))
    );
  }, [items, searchQuery]);

  // Reusable sticky style for fixed golden yellow header row
  const thStickyBase: React.CSSProperties = {
    position: 'sticky',
    top: 0,
    zIndex: 30,
    background: '#eab308',
    color: '#000000',
    fontWeight: 900,
    borderBottom: '2.5px solid #ca8a04',
    borderRight: '1px solid #d4a373',
    boxSizing: 'border-box',
    userSelect: 'none',
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100%',
        height: '100%',
        margin: 0,
        padding: 0,
        background: '#f8fafc',
        zIndex: 999999,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxSizing: 'border-box',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
      }}
    >
      <style>{`
        .pos-touch-btn {
          touch-action: manipulation;
          user-select: none;
          -webkit-user-select: none;
          transition: transform 0.08s ease, box-shadow 0.08s ease, filter 0.08s ease;
        }
        .pos-touch-btn:active {
          transform: translateY(2px) scale(0.97) !important;
          box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.25) !important;
          filter: brightness(0.93);
        }
        .pos-grid-input {
          touch-action: manipulation;
          transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
          box-sizing: border-box;
          height: 36px;
        }
        .pos-grid-input:focus {
          border-color: #0284c7 !important;
          background: #ffffff !important;
          box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.3) !important;
          outline: none !important;
        }
        .pos-purchase-table {
          border-collapse: separate !important;
          border-spacing: 0 !important;
        }
        .pos-purchase-table thead th {
          position: sticky;
          top: 0;
          z-index: 30;
          background: #eab308;
          border-bottom: 2.5px solid #ca8a04;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.08);
        }
        .pos-purchase-table tbody td {
          border-bottom: 1px solid #e2e8f0;
        }
        @media (max-width: 1280px) {
          .pos-purchase-header-wrap {
            padding: 6px 12px !important;
            min-height: 48px !important;
          }
          .pos-purchase-title-h1 {
            font-size: 15px !important;
          }
          .pos-purchase-actions-wrap {
            gap: 6px !important;
          }
          .pos-purchase-search-input {
            width: 180px !important;
            padding: 6px 10px !important;
            min-height: 34px !important;
            font-size: 12px !important;
          }
          .pos-purchase-action-btn {
            padding: 6px 10px !important;
            min-height: 34px !important;
            font-size: 11px !important;
          }
        }
        @media (max-width: 900px) {
          .pos-purchase-header-wrap {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 8px !important;
          }
          .pos-purchase-actions-wrap {
            flex-wrap: wrap !important;
            width: 100% !important;
            justify-content: flex-start !important;
          }
          .pos-purchase-search-input {
            flex: 1 1 100% !important;
            width: 100% !important;
          }
        }
      `}</style>

      {/* ==================== 1. TOP HEADER & TOOLBAR ==================== */}
      <div
        className="pos-purchase-header-wrap"
        style={{
          background: 'linear-gradient(180deg, #1e3a5f 0%, #152942 100%)',
          color: '#ffffff',
          padding: '8px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '2.5px solid #0284c7',
          boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
          minHeight: 54,
          flexShrink: 0,
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            onClick={onBack}
            className="pos-touch-btn pos-purchase-action-btn"
            style={{
              background: '#334155',
              color: '#ffffff',
              border: '1px solid #475569',
              borderRadius: 6,
              padding: '8px 16px',
              fontSize: 13,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
            }}
          >
            ← Back (Esc)
          </button>
          <div>
            <h1 className="pos-purchase-title-h1" style={{ margin: 0, fontSize: 18, fontWeight: 900, letterSpacing: 0.5, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>📋</span> Purchase POS List & Barcode Master
            </h1>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span>Company: <b style={{ color: '#38bdf8' }}>{company?.name || 'Aiman Polymers'}</b> | Code: <b>{companyCode}</b></span>
              {!permissionGuard.isClientSession() && (
                <button
                  type="button"
                  onClick={() => setShowCompanySwitchModal(true)}
                  title="Switch Company (F3)"
                  style={{
                    background: '#f59e0b',
                    color: '#0f3c64',
                    border: 'none',
                    borderRadius: 4,
                    padding: '2px 8px',
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
                  }}
                >
                  🔄 F3: Switch
                </button>
              )}
              <span>| Status: {saveStatus === 'saved' ? <b style={{ color: '#4ade80' }}>✓ Saved (DB & Local Storage)</b> : (saveStatus === 'saving' ? <b style={{ color: '#facc15' }}>Saving...</b> : <span style={{ color: '#cbd5e1' }}>Online & Offline Synced</span>)}</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="pos-purchase-actions-wrap" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {/* Button 1: Send to Scale */}
          <button
            type="button"
            onClick={() => {
              playTouchBeep();
              setShowSendToScaleModal(true);
            }}
            className="pos-touch-btn pos-purchase-action-btn"
            title="Connect USB cable and send Loose items directly to Weighing Scale"
            style={{
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: 6,
              padding: '8px 14px',
              fontSize: 12,
              fontWeight: 900,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
              boxShadow: '0 2px 6px rgba(2, 132, 199, 0.35)',
            }}
          >
            <span style={{ fontSize: 14 }}>📡</span> Send to Scale
          </button>

          {/* Button 2: Export for Weighing Scale */}
          <button
            type="button"
            onClick={() => {
              playTouchBeep();
              setShowExportScaleModal(true);
            }}
            className="pos-touch-btn pos-purchase-action-btn"
            title="Export Loose items file for Pen Drive to load into Weighing Scale"
            style={{
              background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: 6,
              padding: '8px 14px',
              fontSize: 12,
              fontWeight: 900,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
              boxShadow: '0 2px 6px rgba(5, 150, 105, 0.35)',
            }}
          >
            <span style={{ fontSize: 14 }}>⚖️</span> Export for Scale
          </button>

          {/* Button 3: Clothes Garment Matrix & Excel/CSV */}
          <button
            type="button"
            onClick={() => {
              playTouchBeep();
              setShowClothesMatrixModal(true);
            }}
            className="pos-touch-btn pos-purchase-action-btn"
            title="Clothes Variant SKU Generator, Size Chart & Excel/CSV Upload"
            style={{
              background: 'linear-gradient(135deg, #fde047 0%, #facc15 55%, #eab308 100%)',
              color: '#422006',
              border: '1.5px solid #ca8a04',
              borderRadius: 6,
              padding: '8px 14px',
              fontSize: 12,
              fontWeight: 900,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
              boxShadow: '0 2px 8px rgba(234, 179, 8, 0.4)',
            }}
          >
            <span style={{ fontSize: 14 }}>👕</span> Clothes Matrix / Excel
          </button>

          {/* Button 4: Shoes Footwear Matrix & Excel/CSV */}
          <button
            type="button"
            onClick={() => {
              playTouchBeep();
              setShowShoesMatrixModal(true);
            }}
            className="pos-touch-btn pos-purchase-action-btn"
            title="Shoes (Footwear) Variant SKU Generator, Size Chart & Excel/CSV Upload"
            style={{
              background: 'linear-gradient(135deg, rgba(186, 230, 253, 0.92) 0%, rgba(56, 189, 248, 0.85) 55%, rgba(14, 165, 233, 0.92) 100%)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              color: '#082f49',
              border: '1.5px solid rgba(224, 242, 254, 0.85)',
              borderRadius: 8,
              padding: '8px 14px',
              fontSize: 12,
              fontWeight: 900,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
              boxShadow: '0 4px 14px rgba(56, 189, 248, 0.4), inset 0 1px 2px rgba(255, 255, 255, 0.85), inset 0 -2px 4px rgba(2, 132, 199, 0.25)',
            }}
          >
            <span style={{ fontSize: 14 }}>👟</span> Shoes Matrix / Excel
          </button>

          <input
            type="text"
            className="pos-purchase-search-input"
            placeholder="🔍 Search product or barcode..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              padding: '8px 14px',
              borderRadius: 6,
              border: '1.5px solid #0284c7',
              background: '#ffffff',
              color: '#0f172a',
              fontSize: 13,
              width: 250,
              minHeight: 38,
              outline: 'none',
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.06)',
            }}
          />

          <button
            onClick={handleAutoGenerateMissingBarcodes}
            className="pos-touch-btn pos-purchase-action-btn"
            title="Generate unique barcodes for items without barcode"
            style={{
              background: '#0284c7',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: 6,
              padding: '8px 14px',
              fontSize: 12,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
            }}
          >
            ⚡ Auto Barcodes
          </button>

          <button
            onClick={() => setShowBulkPrintModal(true)}
            className="pos-touch-btn pos-purchase-action-btn"
            title="Print barcode labels for all items"
            style={{
              background: '#7c3aed',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: 6,
              padding: '8px 14px',
              fontSize: 12,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
            }}
          >
            🖨️ Print All Barcodes
          </button>

          <button
            onClick={handleInsertRow}
            className="pos-touch-btn pos-purchase-action-btn"
            style={{
              background: '#16a34a',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: 6,
              padding: '8px 14px',
              fontSize: 12,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
            }}
          >
            ➕ Insert Item
          </button>

          <button
            onClick={handleManualSave}
            disabled={isSaving}
            className="pos-touch-btn pos-purchase-action-btn"
            style={{
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              color: '#ffffff',
              border: '1.5px solid rgba(255,255,255,0.4)',
              borderRadius: 6,
              padding: '8px 18px',
              fontSize: 13,
              fontWeight: 900,
              cursor: isSaving ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 38,
              boxShadow: '0 2px 6px rgba(217, 119, 6, 0.45)',
            }}
          >
            {isSaving ? 'Saving...' : '💾 Save (Ctrl+S)'}
          </button>
        </div>
      </div>

      {/* ==================== 2. MAIN EXCEL-STYLE GRID TABLE ==================== */}
      {/* Scrollable grid container with permanently sticky yellow header row */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          margin: '8px 12px 10px 12px',
          border: '1.5px solid #cbd5e1',
          borderRadius: 6,
          background: '#ffffff',
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
          overflowY: 'auto',
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          boxSizing: 'border-box',
          position: 'relative',
        }}
      >
        <table className="pos-purchase-table" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontSize: 13, textAlign: 'left', minWidth: 1250 }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 30, background: '#eab308' }}>
            {/* Golden Yellow Header matching uploaded screenshot */}
            <tr style={{ background: '#eab308', color: '#000000', fontWeight: 900, textTransform: 'capitalize', whiteSpace: 'nowrap', height: 44 }}>
              <th style={{ ...thStickyBase, width: 50, textAlign: 'center', padding: '10px 8px', borderTopLeftRadius: 5 }}>S.no</th>
              <th style={{ ...thStickyBase, minWidth: 190, padding: '10px 12px' }}>Product Name</th>
              <th style={{ ...thStickyBase, textAlign: 'right', minWidth: 110, padding: '10px 10px' }}>Purchase Price</th>
              <th style={{ ...thStickyBase, textAlign: 'right', minWidth: 135, padding: '10px 10px' }}>New Purchase Price</th>
              <th style={{ ...thStickyBase, textAlign: 'center', minWidth: 115, padding: '10px 10px' }}>Expiry Date</th>
              <th style={{ ...thStickyBase, textAlign: 'right', width: 75, padding: '10px 8px' }}>CESS%</th>
              <th style={{ ...thStickyBase, textAlign: 'right', minWidth: 110, padding: '10px 10px' }}>Closing Stock</th>
              <th style={{ ...thStickyBase, minWidth: 145, padding: '10px 10px' }}>Barcode</th>
              <th style={{ ...thStickyBase, textAlign: 'right', minWidth: 95, padding: '10px 10px' }}>MRP</th>
              <th style={{ ...thStickyBase, textAlign: 'right', minWidth: 155, padding: '10px 10px' }}>Discount% in percentage</th>
              <th style={{ ...thStickyBase, textAlign: 'right', minWidth: 140, padding: '10px 10px' }}>Discount in Amount</th>
              <th style={{ ...thStickyBase, textAlign: 'right', minWidth: 125, padding: '10px 14px', background: '#f59e0b', color: '#000000' }}>Retail Sale Price</th>
              <th style={{ ...thStickyBase, textAlign: 'center', width: 70, padding: '10px 8px' }}>insert</th>
              <th style={{ ...thStickyBase, textAlign: 'center', width: 70, padding: '10px 8px' }}>delete</th>
              <th style={{ ...thStickyBase, textAlign: 'center', width: 115, padding: '10px 10px' }}>print Barcode</th>
              <th style={{ ...thStickyBase, textAlign: 'center', width: 85, padding: '10px 8px', borderRight: 'none', borderTopRightRadius: 5 }}>Variant</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={16} style={{ textAlign: 'center', padding: '50px 20px', color: '#64748b' }}>
                  No stock items found. Click <b>➕ Insert Item</b> above to add your first product.
                </td>
              </tr>
            ) : (
              filteredItems.map((item, idx) => {
                const isSelected = selectedItemId === item.id;
                const rowBg = isSelected ? '#eff6ff' : (idx % 2 === 0 ? '#ffffff' : '#fafafa');
                const liveClosingStock = calculateLiveStock(item);

                return (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedItemId(item.id)}
                    style={{
                      background: rowBg,
                      borderBottom: '1px solid #e2e8f0',
                      height: 50, // Comfortable touch row height
                    }}
                  >
                    {/* 1. S.no */}
                    <td style={{ padding: '6px 8px', textAlign: 'center', borderRight: '1px solid #e2e8f0', fontWeight: 'bold', color: '#64748b' }}>
                      {item.sNo}
                    </td>

                    {/* 2. Product Name (Col 0) */}
                    <td style={{ padding: '5px 8px', borderRight: '1px solid #e2e8f0' }}>
                      <input
                        id={`pos-cell-${idx}-0`}
                        type="text"
                        className="pos-grid-input"
                        value={item.name}
                        onChange={e => handleUpdateItem(item.id, 'name', e.target.value)}
                        onBlur={handleCellBlur}
                        onKeyDown={e => handleCellKeyDown(e, idx, 0)}
                        style={{
                          width: '100%',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          padding: '6px 8px',
                          fontWeight: 700,
                          color: '#0f172a',
                          borderRadius: 4,
                          fontSize: 13,
                        }}
                      />
                    </td>

                    {/* 3. Purchase Price (Initial with tax) */}
                    <td style={{ padding: '6px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0', fontWeight: 'bold', color: '#334155' }}>
                      {currencySymbol}{item.purchasePrice.toFixed(2)}
                    </td>

                    {/* 4. New Purchase Price (Latest with tax from F9) */}
                    <td style={{ padding: '6px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0', fontWeight: 'bold', color: item.newPurchasePrice > 0 ? (item.newPurchasePrice > item.purchasePrice ? '#dc2626' : '#16a34a') : '#94a3b8' }}>
                      {item.newPurchasePrice > 0 ? `${currencySymbol}${item.newPurchasePrice.toFixed(2)}` : '0'}
                    </td>

                    {/* 5. Expiry Date (Col 1) */}
                    <td style={{ padding: '5px 8px', borderRight: '1px solid #e2e8f0', textAlign: 'center' }}>
                      <input
                        id={`pos-cell-${idx}-1`}
                        type="text"
                        className="pos-grid-input"
                        placeholder="DD/MM/YYYY"
                        value={item.expiryDate}
                        onChange={e => handleUpdateItem(item.id, 'expiryDate', e.target.value)}
                        onBlur={handleCellBlur}
                        onKeyDown={e => handleCellKeyDown(e, idx, 1)}
                        style={{
                          width: 105,
                          textAlign: 'center',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          borderRadius: 4,
                          padding: '6px 6px',
                          fontSize: 12,
                        }}
                      />
                    </td>

                    {/* 6. CESS% (Col 2) */}
                    <td style={{ padding: '5px 8px', borderRight: '1px solid #e2e8f0', textAlign: 'right' }}>
                      <input
                        id={`pos-cell-${idx}-2`}
                        type="number"
                        step="0.5"
                        min="0"
                        className="pos-grid-input"
                        value={item.cessPerc || ''}
                        onChange={e => handleUpdateItem(item.id, 'cessPerc', parseFloat(e.target.value) || 0)}
                        onBlur={handleCellBlur}
                        onKeyDown={e => handleCellKeyDown(e, idx, 2)}
                        style={{
                          width: 65,
                          textAlign: 'right',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          borderRadius: 4,
                          padding: '6px 6px',
                          fontSize: 12,
                        }}
                      />
                    </td>

                    {/* 7. Closing Stock (Live real-time quantity) */}
                    <td style={{ padding: '6px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0', fontWeight: 900, color: liveClosingStock > 0 ? '#16a34a' : (liveClosingStock < 0 ? '#dc2626' : '#64748b') }}>
                      {liveClosingStock} <span style={{ fontSize: 11, color: '#64748b' }}>{item.unit}</span>
                    </td>

                    {/* 8. Barcode (Col 3) */}
                    <td style={{ padding: '5px 8px', borderRight: '1px solid #e2e8f0' }}>
                      <input
                        id={`pos-cell-${idx}-3`}
                        type="text"
                        className="pos-grid-input"
                        value={item.barcode}
                        placeholder="Scan / Type Code"
                        onChange={e => handleUpdateItem(item.id, 'barcode', e.target.value)}
                        onBlur={handleCellBlur}
                        onKeyDown={e => handleCellKeyDown(e, idx, 3)}
                        style={{
                          width: '100%',
                          border: '1.5px solid #0284c7',
                          background: '#f0f9ff',
                          color: '#0369a1',
                          fontWeight: 800,
                          borderRadius: 4,
                          padding: '6px 8px',
                          fontSize: 13,
                          letterSpacing: 0.5,
                        }}
                      />
                    </td>

                    {/* 9. MRP (Col 4) */}
                    <td style={{ padding: '5px 8px', borderRight: '1px solid #e2e8f0', textAlign: 'right' }}>
                      <input
                        id={`pos-cell-${idx}-4`}
                        type="number"
                        step="0.5"
                        min="0"
                        className="pos-grid-input"
                        value={item.mrp || ''}
                        placeholder="0"
                        onChange={e => handleUpdateItem(item.id, 'mrp', parseFloat(e.target.value) || 0)}
                        onBlur={handleCellBlur}
                        onKeyDown={e => handleCellKeyDown(e, idx, 4)}
                        style={{
                          width: 85,
                          textAlign: 'right',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          borderRadius: 4,
                          padding: '6px 6px',
                          fontSize: 13,
                          fontWeight: 'bold',
                        }}
                      />
                    </td>

                    {/* 10. Discount% in percentage (Col 5) */}
                    <td style={{ padding: '5px 8px', borderRight: '1px solid #e2e8f0', textAlign: 'right' }}>
                      <input
                        id={`pos-cell-${idx}-5`}
                        type="number"
                        step="0.5"
                        min="0"
                        max="100"
                        className="pos-grid-input"
                        value={item.discountPerc || ''}
                        placeholder="0%"
                        onChange={e => handleUpdateItem(item.id, 'discountPerc', parseFloat(e.target.value) || 0)}
                        onBlur={handleCellBlur}
                        onKeyDown={e => handleCellKeyDown(e, idx, 5)}
                        style={{
                          width: 80,
                          textAlign: 'right',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          borderRadius: 4,
                          padding: '6px 6px',
                          fontSize: 12,
                        }}
                      />
                    </td>

                    {/* 11. Discount in Amount (Col 6) */}
                    <td style={{ padding: '5px 8px', borderRight: '1px solid #e2e8f0', textAlign: 'right' }}>
                      <input
                        id={`pos-cell-${idx}-6`}
                        type="number"
                        step="0.5"
                        min="0"
                        className="pos-grid-input"
                        value={item.discountAmt || ''}
                        placeholder={`${currencySymbol}0`}
                        onChange={e => handleUpdateItem(item.id, 'discountAmt', parseFloat(e.target.value) || 0)}
                        onBlur={handleCellBlur}
                        onKeyDown={e => handleCellKeyDown(e, idx, 6)}
                        style={{
                          width: 80,
                          textAlign: 'right',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          borderRadius: 4,
                          padding: '6px 6px',
                          fontSize: 12,
                        }}
                      />
                    </td>

                    {/* 12. Retail Sale Price (Col 7) */}
                    <td style={{ padding: '5px 8px', textAlign: 'right', borderRight: '1px solid #e2e8f0', fontWeight: 900, fontSize: 13, color: '#0369a1', background: '#fef3c7' }}>
                      <input
                        id={`pos-cell-${idx}-7`}
                        type="number"
                        step="0.5"
                        min="0"
                        className="pos-grid-input"
                        value={item.retailSalePrice || ''}
                        placeholder="0"
                        onChange={e => handleUpdateItem(item.id, 'retailSalePrice', parseFloat(e.target.value) || 0)}
                        onBlur={handleCellBlur}
                        onKeyDown={e => handleCellKeyDown(e, idx, 7)}
                        style={{
                          width: 90,
                          textAlign: 'right',
                          border: '1px solid #f59e0b',
                          background: '#fffbeb',
                          borderRadius: 4,
                          padding: '6px 8px',
                          fontSize: 13,
                          fontWeight: 900,
                          color: '#0369a1',
                        }}
                      />
                    </td>

                    {/* 13. Action: insert */}
                    <td style={{ padding: '5px 8px', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>
                      <button
                        onClick={handleInsertRow}
                        className="pos-touch-btn"
                        title="Insert new row"
                        style={{
                          background: '#dcfce7',
                          color: '#15803d',
                          border: '1.5px solid #86efac',
                          borderRadius: 6,
                          padding: '6px 14px',
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: 'pointer',
                          minHeight: 34,
                        }}
                      >
                        insert
                      </button>
                    </td>

                    {/* 14. Action: delete */}
                    <td style={{ padding: '5px 8px', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>
                      <button
                        onClick={() => handleDeleteRow(item.id)}
                        className="pos-touch-btn"
                        title="Delete row"
                        style={{
                          background: '#fee2e2',
                          color: '#b91c1c',
                          border: '1.5px solid #fca5a5',
                          borderRadius: 6,
                          padding: '6px 14px',
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: 'pointer',
                          minHeight: 34,
                        }}
                      >
                        delete
                      </button>
                    </td>

                    {/* 15. Action: print Barcode */}
                    <td style={{ padding: '5px 8px', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>
                      <button
                        onClick={() => {
                          setPrintModalItem(item);
                          if (item.clothesMeta) {
                            setPrintLayout('garment_50x38');
                          } else if (item.shoesMeta) {
                            setPrintLayout('shoebox_75x50');
                          }
                          setPrintCount(Math.max(1, Math.min(50, Math.round(calculateLiveStock(item)) || 1)));
                        }}
                        className="pos-touch-btn"
                        title="Print Barcode sticker"
                        style={{
                          background: '#f3e8ff',
                          color: '#6b21a8',
                          border: '1.5px solid #d8b4fe',
                          borderRadius: 6,
                          padding: '6px 12px',
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          minHeight: 34,
                        }}
                      >
                        print Barcode
                      </button>
                    </td>

                    {/* 16. Action: Variant */}
                    <td style={{ padding: '5px 8px', textAlign: 'center' }}>
                      {item.variant || (item.variants && item.variants.length > 0) || item.clothesMeta || item.shoesMeta ? (
                        <button
                          onClick={() => openVariantModal(item)}
                          className="pos-touch-btn"
                          title={`Variant: ${item.variant || item.variants?.[0]} (Click to change)`}
                          style={{
                            background: item.clothesMeta
                              ? 'linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)'
                              : (item.shoesMeta
                                ? 'linear-gradient(180deg, #f5f3ff 0%, #ede9fe 100%)'
                                : 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)'),
                            color: item.clothesMeta ? '#166534' : (item.shoesMeta ? '#5b21b6' : '#1d4ed8'),
                            border: item.clothesMeta ? '1.5px solid #86efac' : (item.shoesMeta ? '1.5px solid #c4b5fd' : '1.5px solid #93c5fd'),
                            borderRadius: 6,
                            padding: '5px 8px',
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: 'pointer',
                            minHeight: 34,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 4,
                            maxWidth: 145,
                            boxShadow: '0 1px 3px rgba(37, 99, 235, 0.15)',
                          }}
                        >
                          <span>{item.clothesMeta ? '👕' : (item.shoesMeta ? '👟' : '🏷️')}</span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.clothesMeta
                              ? `${item.clothesMeta.genderCode}-${item.clothesMeta.variantCode} ${item.clothesMeta.sizeCode}`
                              : (item.shoesMeta
                                ? `${item.shoesMeta.genderCode}-${item.shoesMeta.typeCode} ${item.shoesMeta.sizeCode}`
                                : (item.variant || item.variants?.[0]))}
                          </span>
                          {item.scaleKeyNo ? (
                            <span
                              style={{
                                background: '#0284c7',
                                color: '#ffffff',
                                fontSize: 9.5,
                                padding: '1px 5px',
                                borderRadius: 4,
                                fontWeight: 900,
                                marginLeft: 2,
                              }}
                              title={`Scale Hotkey: Key ${item.scaleKeyNo} (A-Z sorted)`}
                            >
                              K{item.scaleKeyNo}
                            </span>
                          ) : null}
                        </button>
                      ) : (
                        <button
                          onClick={() => openVariantModal(item)}
                          className="pos-touch-btn"
                          title="Touch to assign or create variant"
                          style={{
                            background: '#f8fafc',
                            color: '#64748b',
                            border: '1.5px dashed #cbd5e1',
                            borderRadius: 6,
                            padding: '5px 10px',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                            minHeight: 34,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          + Variant
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
            {filteredItems.length > 0 && (
              <tr>
                <td colSpan={16} style={{ height: 40, border: 'none', background: 'transparent' }} />
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ==================== 3. FIXED BOTTOM STATUS FOOTER ==================== */}
      <div
        style={{
          position: 'relative',
          height: 44,
          background: '#ffffff',
          borderTop: '2px solid #cbd5e1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 18px',
          fontSize: 12,
          color: '#334155',
          boxShadow: '0 -2px 6px rgba(0,0,0,0.06)',
          flexShrink: 0,
          zIndex: 15,
          boxSizing: 'border-box',
        }}
      >
        <div>
          💡 <b>Keyboard Tip:</b> Press <b>Enter</b> to navigate cell-to-cell across the row. Values <b>auto-save immediately</b> to offline and online database!
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span>Total Products: <b style={{ color: '#0f172a' }}>{items.length}</b></span>
          <span>In Stock: <b style={{ color: '#16a34a' }}>{items.filter(i => calculateLiveStock(i) > 0).length}</b></span>
          {saveStatus === 'saved' && <span style={{ color: '#16a34a', fontWeight: 900 }}>✓ All changes saved</span>}
          {saveStatus === 'saving' && <span style={{ color: '#d97706', fontWeight: 900 }}>Saving changes...</span>}
        </div>
      </div>

      {/* ================= MODAL: Touch-Friendly Item Variant Setup ================= */}
      {variantModalItem && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000000,
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setVariantModalItem(null);
            }
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: 12,
              padding: '18px 22px',
              width: isClothesVariantMode || isShoesVariantMode ? 650 : 480,
              maxWidth: '95vw',
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
              border: '2px solid #3b82f6',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e2e8f0', paddingBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: '#1e3a5f', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>🏷️</span> Item Variant Setup
                </h3>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 3 }}>
                  Product: <b style={{ color: '#0f172a' }}>{variantModalItem.name}</b>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVariantModalItem(null)}
                style={{
                  border: 'none',
                  background: '#f1f5f9',
                  borderRadius: 6,
                  width: 28,
                  height: 28,
                  cursor: 'pointer',
                  fontWeight: 900,
                  fontSize: 14,
                  color: '#64748b'
                }}
              >
                ✕
              </button>
            </div>

            {/* Input for new or custom variant */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#334155', marginBottom: 5 }}>
                Type Variant Name (e.g. Computer Hardware, Vegetables, Paints, Grocery):
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  autoFocus
                  value={variantInputText}
                  onChange={(e) => setVariantInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveVariant();
                    }
                  }}
                  placeholder="Enter or select variant..."
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: '1.5px solid #3b82f6',
                    fontSize: 13,
                    fontWeight: 700,
                    outline: 'none',
                    background: '#f8fafc',
                  }}
                />
                <button
                  type="button"
                  onClick={handleSaveVariant}
                  className="pos-touch-btn"
                  style={{
                    background: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 6,
                    padding: '0 16px',
                    fontSize: 12,
                    fontWeight: 900,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  ✓ OK
                </button>
              </div>
            </div>

            {/* Quick Presets: Loose Scale Item & Clothes Garment Sub-Variant */}
            <div style={{ marginBottom: 6, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                onClick={() => {
                  playTouchBeep(1046, 0.05);
                  setIsClothesVariantMode(false);
                  setIsShoesVariantMode(false);
                  setVariantInputText('Loose');
                }}
                className="pos-touch-btn"
                style={{
                  background: !isClothesVariantMode && !isShoesVariantMode && variantInputText.trim().toLowerCase() === 'loose'
                    ? 'linear-gradient(135deg, #059669 0%, #047857 100%)'
                    : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  border: '1.5px solid #065f46',
                  borderRadius: 20,
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: 900,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  boxShadow: '0 2px 4px rgba(5, 150, 105, 0.25)',
                }}
                title="Tag as Loose Weighing Scale Item (Auto-sorted A-Z with Scale Hotkeys)"
              >
                <span>⚡ Loose (Scale Item)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTouchBeep(1046, 0.05);
                  setIsShoesVariantMode(false);
                  setIsClothesVariantMode(prev => !prev);
                }}
                className="pos-touch-btn"
                style={{
                  background: isClothesVariantMode
                    ? 'linear-gradient(135deg, #facc15 0%, #eab308 55%, #ca8a04 100%)'
                    : 'linear-gradient(135deg, #fde047 0%, #facc15 55%, #eab308 100%)',
                  color: '#422006',
                  border: isClothesVariantMode ? '2px solid #854d0e' : '1.5px solid #ca8a04',
                  borderRadius: 20,
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: 900,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  boxShadow: isClothesVariantMode
                    ? '0 3px 10px rgba(202, 138, 4, 0.45), inset 0 1px 2px rgba(255,255,255,0.6)'
                    : '0 2px 6px rgba(234, 179, 8, 0.35)',
                }}
                title="Configure Clothes Gender, Sub-Variant, Color, Size & Garment SKU Barcode"
              >
                <span>👕 Clothes (Garment & Tag)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTouchBeep(1046, 0.05);
                  setIsClothesVariantMode(false);
                  setIsShoesVariantMode(prev => !prev);
                }}
                className="pos-touch-btn"
                style={{
                  background: isShoesVariantMode
                    ? 'linear-gradient(135deg, rgba(125, 211, 252, 0.95) 0%, rgba(14, 165, 233, 0.9) 100%)'
                    : 'linear-gradient(135deg, rgba(186, 230, 253, 0.9) 0%, rgba(56, 189, 248, 0.82) 55%, rgba(14, 165, 233, 0.88) 100%)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  color: '#082f49',
                  border: isShoesVariantMode ? '2px solid #0369a1' : '1.5px solid rgba(255, 255, 255, 0.9)',
                  borderRadius: 20,
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: 900,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  boxShadow: isShoesVariantMode
                    ? '0 6px 16px rgba(14, 165, 233, 0.45), inset 0 1px 3px rgba(255, 255, 255, 0.9), inset 0 -2px 4px rgba(2, 132, 199, 0.3)'
                    : '0 4px 12px rgba(56, 189, 248, 0.35), inset 0 1px 2px rgba(255, 255, 255, 0.85), inset 0 -2px 4px rgba(2, 132, 199, 0.2)',
                }}
                title="Configure Shoes Gender, Type, Color, UK/Kids Size & Shoebox SKU Barcode"
              >
                <span>👟 Shoes (Footwear & Box Tag)</span>
              </button>
            </div>

            {isClothesVariantMode && (
              <div style={{ background: '#f8fafc', border: '1.5px solid #93c5fd', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12.5, fontWeight: 900, color: '#1e3a5f' }}>👕 Clothes Sub-Variant & SKU Tag Setup</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#0369a1', background: '#e0f2fe', padding: '2px 8px', borderRadius: 12 }}>
                    SKU: {liveClothesMeta.skuCode}
                  </span>
                </div>

                {/* Brand Prefix & Size System */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Brand Prefix (Optional)</label>
                    <input
                      type="text"
                      value={clothesBrandPrefix}
                      onChange={e => setClothesBrandPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                      placeholder="e.g. LX (or leave empty)"
                      style={{ width: '100%', padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Size Region (IN / US / UK / EU)</label>
                    <select
                      value={clothesSizeSystem}
                      onChange={e => setClothesSizeSystem(e.target.value as SizeSystem)}
                      style={{ width: '100%', padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700, background: '#ffffff' }}
                    >
                      <option value="IN">India (IN)</option>
                      <option value="US">US Sizing</option>
                      <option value="UK">UK Sizing</option>
                      <option value="EU">EU Sizing</option>
                    </select>
                  </div>
                </div>

                {/* Gender Pills */}
                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 4 }}>1. Gender Code:</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {GENDER_OPTIONS.map(g => (
                      <button
                        key={g.code}
                        type="button"
                        onClick={() => {
                          playTouchBeep();
                          setClothesGender(g.code);
                          const validVars = getClothesVariantsForGender(g.code);
                          if (validVars.length > 0 && !validVars.some(v => v.code === clothesVariantCode)) {
                            const nextVar = validVars[0];
                            setClothesVariantCode(nextVar.code);
                            setClothesFitOrStyle(nextVar.defaultFit);
                            setClothesMaterial(nextVar.defaultMaterial);
                          }
                          const validSizes = getClothesSizesForGender(g.code);
                          if (validSizes.length > 0 && !validSizes.some(s => s.code === clothesSizeCode)) {
                            const prefSize = validSizes.find(s => s.code === 'M' || s.code === 'L' || s.code === '06Y') || validSizes[0];
                            setClothesSizeCode(prefSize.code);
                          }
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 16,
                          border: clothesGender === g.code ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                          background: clothesGender === g.code ? '#0284c7' : '#ffffff',
                          color: clothesGender === g.code ? '#ffffff' : '#334155',
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {g.icon} {g.code} • {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sub-Variant + Color + Size Selectors */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>2. Sub-Variant ({clothesVariantsForGender.length}):</label>
                    <select
                      value={clothesVariantCode}
                      onChange={e => {
                        const code = e.target.value;
                        setClothesVariantCode(code);
                        const found = GARMENT_VARIANT_OPTIONS.find(v => v.code === code);
                        if (found) {
                          setClothesFitOrStyle(found.defaultFit);
                          setClothesMaterial(found.defaultMaterial);
                        }
                      }}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5, fontWeight: 700, background: '#ffffff' }}
                    >
                      {clothesVariantsForGender.map(v => (
                        <option key={v.code} value={v.code}>{v.code} — {v.label} ({v.category})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>3. Color:</label>
                    <select
                      value={clothesColorCode}
                      onChange={e => setClothesColorCode(e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5, fontWeight: 700, background: '#ffffff' }}
                    >
                      {GARMENT_COLOR_OPTIONS.map(c => (
                        <option key={c.code} value={c.code}>{c.code} — {c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>4. Size ({clothesSizesForGender.length}):</label>
                    <select
                      value={clothesSizeCode}
                      onChange={e => setClothesSizeCode(e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5, fontWeight: 700, background: '#ffffff' }}
                    >
                      {clothesSizesForGender.map(s => (
                        <option key={s.code} value={s.code}>{s.code} ({s.label} • {s.group})</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Regional Size Info + Fit & Material */}
                <div style={{ fontSize: 10.5, color: '#0369a1', fontWeight: 700, background: '#eff6ff', padding: '4px 8px', borderRadius: 5 }}>
                  📏 Size Conversion: {getRegionalSizeConversion(clothesGender, clothesSizeCode).summary}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Fit / Style</label>
                    <input
                      list="variant-fit-presets"
                      value={clothesFitOrStyle}
                      onChange={e => setClothesFitOrStyle(e.target.value)}
                      style={{ width: '100%', padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5 }}
                    />
                    <datalist id="variant-fit-presets">
                      {GARMENT_FIT_PRESETS.map(f => <option key={f} value={f} />)}
                    </datalist>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Material</label>
                    <input
                      list="variant-mat-presets"
                      value={clothesMaterial}
                      onChange={e => setClothesMaterial(e.target.value)}
                      style={{ width: '100%', padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5 }}
                    />
                    <datalist id="variant-mat-presets">
                      {GARMENT_MATERIAL_PRESETS.map(m => <option key={m} value={m} />)}
                    </datalist>
                  </div>
                </div>

                {/* Live Mini Sticker Preview + Toggles */}
                <div style={{ background: '#ffffff', border: '1px dashed #94a3b8', borderRadius: 6, padding: 8, textAlign: 'center' }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: '#334155', marginBottom: 3 }}>
                    {liveClothesMeta.genderCode} • {liveClothesMeta.variantLabel.toUpperCase()} | SIZE: <b>{liveClothesMeta.sizeCode}</b> | COLOR: <b>{liveClothesMeta.colorLabel}</b>
                  </div>
                  <div
                    dangerouslySetInnerHTML={{
                      __html: generateBarcodeSvg(liveClothesMeta.skuCode, { height: 26, moduleWidth: 1.05, maxWidth: 220, showText: true, fontSize: 9 })
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, fontWeight: 700, color: '#1e293b' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={applySkuAsBarcode} onChange={e => setApplySkuAsBarcode(e.target.checked)} />
                    <span>Apply generated SKU (<b>{liveClothesMeta.skuCode}</b>) as this item&apos;s Barcode</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={updateNameWithClothesSpec} onChange={e => setUpdateNameWithClothesSpec(e.target.checked)} />
                    <span>Auto-include Color & Size in Product Name</span>
                  </label>
                </div>
              </div>
            )}

            {isShoesVariantMode && (
              <div style={{ background: '#faf5ff', border: '1.5px solid #c4b5fd', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12.5, fontWeight: 900, color: '#4c1d95' }}>👟 Shoes (Footwear) Sub-Variant &amp; Box SKU Setup</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#5b21b6', background: '#ede9fe', padding: '2px 8px', borderRadius: 12 }}>
                    SKU: {liveShoesMeta.skuCode}
                  </span>
                </div>

                {/* Brand Prefix & Size Standard */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Brand Prefix (Optional)</label>
                    <input
                      type="text"
                      value={shoesBrandPrefix}
                      onChange={e => setShoesBrandPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                      placeholder="e.g. BATA, LX (or leave empty)"
                      style={{ width: '100%', padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Size Standard (UK / US / EU / CM)</label>
                    <select
                      value={shoesSizeSystem}
                      onChange={e => setShoesSizeSystem(e.target.value as ShoeSizeSystem)}
                      style={{ width: '100%', padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700, background: '#ffffff' }}
                    >
                      <option value="UK">UK / India Standard</option>
                      <option value="US">US Sizing</option>
                      <option value="EU">EU Sizing</option>
                      <option value="CM">Foot Length (CM)</option>
                    </select>
                  </div>
                </div>

                {/* Gender Pills */}
                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 4 }}>1. Gender Code:</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {SHOE_GENDER_OPTIONS.map(g => (
                      <button
                        key={g.code}
                        type="button"
                        onClick={() => {
                          playTouchBeep();
                          setShoesGender(g.code);
                          const validTypes = getFootwearTypesForGender(g.code);
                          if (validTypes.length > 0 && !validTypes.some(t => t.code === shoesTypeCode)) {
                            const nextType = validTypes[0];
                            setShoesTypeCode(nextType.code);
                            setShoesStyleOrClosure(nextType.defaultClosure);
                            setShoesMaterial(nextType.defaultMaterial);
                          }
                          const validSizes = getFootwearSizesForGender(g.code);
                          if (validSizes.length > 0 && !validSizes.some(s => s.code === shoesSizeCode)) {
                            const prefSize = validSizes.find(s => s.code === 'UK08' || s.code === 'UK06' || s.code === 'C10') || validSizes[0];
                            setShoesSizeCode(prefSize.code);
                          }
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 16,
                          border: shoesGender === g.code ? '1.5px solid #6d28d9' : '1px solid #cbd5e1',
                          background: shoesGender === g.code ? '#6d28d9' : '#ffffff',
                          color: shoesGender === g.code ? '#ffffff' : '#334155',
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {g.icon} {g.code} • {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Footwear Type + Color + Size Selectors */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>2. Footwear Type ({shoesTypesForGender.length}):</label>
                    <select
                      value={shoesTypeCode}
                      onChange={e => {
                        const code = e.target.value;
                        setShoesTypeCode(code);
                        const found = FOOTWEAR_TYPE_OPTIONS.find(t => t.code === code);
                        if (found) {
                          setShoesStyleOrClosure(found.defaultClosure);
                          setShoesMaterial(found.defaultMaterial);
                        }
                      }}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5, fontWeight: 700, background: '#ffffff' }}
                    >
                      {shoesTypesForGender.map(t => (
                        <option key={t.code} value={t.code}>{t.code} — {t.label} ({t.category})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>3. Color:</label>
                    <select
                      value={shoesColorCode}
                      onChange={e => setShoesColorCode(e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5, fontWeight: 700, background: '#ffffff' }}
                    >
                      {FOOTWEAR_COLOR_OPTIONS.map(c => (
                        <option key={c.code} value={c.code}>{c.code} — {c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>4. Size ({shoesSizesForGender.length}):</label>
                    <select
                      value={shoesSizeCode}
                      onChange={e => setShoesSizeCode(e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5, fontWeight: 700, background: '#ffffff' }}
                    >
                      {shoesSizesForGender.map(s => (
                        <option key={s.code} value={s.code}>{s.code} — {s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Shoe Size Chart Strip */}
                <div style={{ fontSize: 10.5, color: '#5b21b6', fontWeight: 700, background: '#ede9fe', padding: '4px 8px', borderRadius: 5 }}>
                  📏 Size Equivalent: {getShoeSizeConversion(shoesGender, shoesSizeCode).summary}
                </div>

                {/* Style/Closure & Material */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Style / Closure</label>
                    <input
                      list="variant-shoes-closure-presets"
                      value={shoesStyleOrClosure}
                      onChange={e => setShoesStyleOrClosure(e.target.value)}
                      style={{ width: '100%', padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5 }}
                    />
                    <datalist id="variant-shoes-closure-presets">
                      {FOOTWEAR_CLOSURE_PRESETS.map(f => <option key={f} value={f} />)}
                    </datalist>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Material</label>
                    <input
                      list="variant-shoes-mat-presets"
                      value={shoesMaterial}
                      onChange={e => setShoesMaterial(e.target.value)}
                      style={{ width: '100%', padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5 }}
                    />
                    <datalist id="variant-shoes-mat-presets">
                      {FOOTWEAR_MATERIAL_PRESETS.map(m => <option key={m} value={m} />)}
                    </datalist>
                  </div>
                </div>

                {/* Mini Shoebox Barcode Preview */}
                <div style={{ background: '#ffffff', border: '1px dashed #a78bfa', borderRadius: 6, padding: 8, textAlign: 'center' }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: '#334155', marginBottom: 3 }}>
                    {liveShoesMeta.genderCode} • {liveShoesMeta.typeLabel.toUpperCase()} | SIZE: <b>{liveShoesMeta.sizeCode}</b> | COLOR: <b>{liveShoesMeta.colorLabel}</b> | Net Qty: 1 Pair
                  </div>
                  <div
                    dangerouslySetInnerHTML={{
                      __html: generateBarcodeSvg(liveShoesMeta.skuCode, { height: 26, moduleWidth: 1.05, maxWidth: 220, showText: true, fontSize: 9 })
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, fontWeight: 700, color: '#1e293b' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={applySkuAsBarcode} onChange={e => setApplySkuAsBarcode(e.target.checked)} />
                    <span>Apply generated SKU (<b>{liveShoesMeta.skuCode}</b>) as this item&apos;s Barcode</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={updateNameWithClothesSpec} onChange={e => setUpdateNameWithClothesSpec(e.target.checked)} />
                    <span>Auto-include Color &amp; Size in Product Name</span>
                  </label>
                </div>
              </div>
            )}

            {/* Existing Variants Dropdown & Touch Quick-Pick Chips */}
            {existingVariants.length > 0 && (
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#334155', marginBottom: 5 }}>
                  Or Choose from Existing Variants ({existingVariants.length}):
                </label>

                {/* Dropdown Selection */}
                <select
                  value={variantInputText}
                  onChange={(e) => {
                    playTouchBeep();
                    setVariantInputText(e.target.value);
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1.5px solid #cbd5e1',
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#0f172a',
                    background: '#ffffff',
                    marginBottom: 8,
                    cursor: 'pointer'
                  }}
                >
                  <option value="">-- Touch to Select Existing Variant --</option>
                  {existingVariants.map(v => (
                    <option key={v} value={v}>🏷️ {v}</option>
                  ))}
                </select>

                {/* Touch Quick-Chips */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 110, overflowY: 'auto', padding: '2px 0' }}>
                  {existingVariants.map(v => {
                    const isSelected = variantInputText.trim().toLowerCase() === v.trim().toLowerCase();
                    return (
                      <button
                        key={v}
                        type="button"
                        onClick={() => {
                          playTouchBeep();
                          setVariantInputText(v);
                        }}
                        className="pos-touch-btn"
                        style={{
                          background: isSelected ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' : '#f1f5f9',
                          color: isSelected ? '#ffffff' : '#334155',
                          border: isSelected ? '1.5px solid #1e40af' : '1px solid #cbd5e1',
                          borderRadius: 20,
                          padding: '5px 12px',
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <span>🏷️</span> {v}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Modal Bottom Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: 12, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => {
                  playTouchBeep();
                  handleClearVariant();
                }}
                className="pos-touch-btn"
                style={{
                  padding: '7px 12px',
                  borderRadius: 6,
                  border: '1px solid #fca5a5',
                  background: '#fef2f2',
                  color: '#dc2626',
                  fontWeight: 800,
                  fontSize: 11,
                  cursor: 'pointer'
                }}
              >
                ✕ Clear Variant
              </button>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setVariantModalItem(null)}
                  className="pos-touch-btn"
                  style={{
                    padding: '7px 14px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#64748b',
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveVariant}
                  className="pos-touch-btn"
                  style={{
                    padding: '7px 18px',
                    borderRadius: 6,
                    border: 'none',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: 12,
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(16, 185, 129, 0.4)'
                  }}
                >
                  ✓ Save Variant
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: Single Item Barcode Label Print ================= */}
      {printModalItem && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000000 }}>
          <div style={{ background: '#ffffff', borderRadius: 8, padding: 22, width: 440, maxWidth: '90vw', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.3)', border: '2px solid #0284c7' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: 16, fontWeight: 900, color: '#1e3a5f', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>🏷️</span> Print Barcode Sticker: {printModalItem.name}
            </h3>

            {/* Sticker Preview Box */}
            <div style={{ border: '1px dashed #cbd5e1', borderRadius: 6, padding: '10px 14px', background: '#f8fafc', marginBottom: 14, textAlign: 'center' }}>
              <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', color: '#475569' }}>
                {(() => {
                  const rm = printModalItem.clothesMeta || printModalItem.shoesMeta;
                  const brandTitle = rm?.brandPrefix ? `${rm.brandPrefix} | ${company?.name || 'STORE'}` : (company?.name || 'STORE');
                  const catSuffix = rm ? ` • ${rm.genderCode} ${rm.category.toUpperCase()}` : '';
                  return `${brandTitle}${catSuffix}`;
                })()}
              </div>
              <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a', margin: '2px 0 4px 0' }}>{printModalItem.name}</div>
              {(printModalItem.clothesMeta || printModalItem.shoesMeta) && (() => {
                const rm = (printModalItem.clothesMeta || printModalItem.shoesMeta)!;
                return (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 800, color: '#1e293b', background: '#e2e8f0', padding: '2px 8px', borderRadius: 4, marginBottom: 4 }}>
                    <span>SIZE: {rm.sizeCode}</span>
                    <span>COLOR: {rm.colorLabel}</span>
                  </div>
                );
              })()}
              <div
                style={{ height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '4px 0' }}
                dangerouslySetInnerHTML={{
                  __html: generateBarcodeSvg(printModalItem.barcode, { height: 32, moduleWidth: 1.2, maxWidth: 230, showText: true, fontSize: 10 })
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 'bold', borderTop: '1px solid #cbd5e1', paddingTop: 4, marginTop: 4 }}>
                <span style={{ color: '#64748b' }}>MRP: {currencySymbol}{printModalItem.mrp.toFixed(2)}</span>
                <span style={{ color: '#0284c7', fontWeight: 900 }}>OUR: {currencySymbol}{printModalItem.retailSalePrice.toFixed(2)}</span>
              </div>
              <div style={{ fontSize: 9, color: '#64748b', marginTop: 2 }}>
                {printModalItem.clothesMeta
                  ? [printModalItem.clothesMeta.fitOrStyle, printModalItem.clothesMeta.material, 'Incl. all taxes'].filter(Boolean).join(' • ')
                  : (printModalItem.shoesMeta
                    ? [printModalItem.shoesMeta.styleOrClosure, printModalItem.shoesMeta.material, 'Net Qty: 1 Pair'].filter(Boolean).join(' • ')
                    : (printModalItem.expiryDate ? `EXP: ${printModalItem.expiryDate}` : 'Incl. of all taxes'))}
              </div>
            </div>

            {/* Print Options */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginBottom: 4 }}>Number of Copies (Stickers):</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  {[1, 5, 10, calculateLiveStock(printModalItem) > 0 ? Math.round(calculateLiveStock(printModalItem)) : 20].map(cnt => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setPrintCount(cnt)}
                      className="pos-touch-btn"
                      style={{
                        flex: 1,
                        padding: '6px 0',
                        borderRadius: 4,
                        border: printCount === cnt ? '2px solid #0284c7' : '1px solid #cbd5e1',
                        background: printCount === cnt ? '#eff6ff' : '#ffffff',
                        fontWeight: 'bold',
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      {cnt}
                    </button>
                  ))}
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={printCount}
                    onChange={e => setPrintCount(Math.max(1, parseInt(e.target.value) || 1))}
                    style={{ width: 65, textAlign: 'center', padding: '4px', borderRadius: 4, border: '1px solid #cbd5e1', fontWeight: 'bold' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginBottom: 4 }}>Label Paper Format / Printer Type:</label>
                <select
                  value={printLayout}
                  onChange={e => setPrintLayout(e.target.value as any)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1.5px solid #0284c7', fontSize: 12, fontWeight: 600, background: '#f0f9ff' }}
                >
                  <option value="a4_40_up">📄 A4 Sticker Sheet (40 Stickers per sheet / 4 Cols × 10 Rows - 48.5mm × 25.4mm)</option>
                  <option value="a4_24_up">📄 A4 Sticker Sheet (24 Stickers per sheet / 3 Cols × 8 Rows - 64mm × 33.8mm)</option>
                  <option value="roll_50x25">🏷️ Retail Barcode Sticker (50mm × 25mm / 2&quot; × 1&quot; Roll)</option>
                  <option value="roll_40x25">🏷️ Medium Barcode Sticker (40mm × 25mm / 1.6&quot; × 1&quot; Roll)</option>
                  <option value="roll_38x25">🏷️ Small Barcode Sticker (38mm × 25mm / 1.5&quot; × 1&quot; Roll)</option>
                  <option value="garment_50x38">👕 Garment Tag Sticker (50mm × 38mm / 2&quot; × 1.5&quot; Size &amp; Color Label)</option>
                  <option value="garment_hangtag_40x60">🔖 Garment Vertical Hang-Tag (40mm × 60mm Boutique Price Tag)</option>
                  <option value="shoebox_75x50">👟 Shoebox Sticker (75mm × 50mm / 3&quot; × 2&quot; Footwear Box Tag)</option>
                </select>
                <div style={{ fontSize: 11, color: '#0369a1', marginTop: 4, fontWeight: 600 }}>
                  {printLayout === 'a4_40_up' && `💡 Standard 48.5×25.4mm size — Preview me aap A4/A5/Letter/Legal ya Barcode Roll choose kar payenge.`}
                  {printLayout === 'a4_24_up' && `💡 Large 64×33.8mm size — Preview me aap A4/A5/Letter/Legal sheet par stickers count dekh sakte hain.`}
                  {printLayout === 'roll_50x25' && `💡 50mm × 25mm sticker — Preview me A4/other paper ya Barcode Printer Roll dono choose kar sakte hain.`}
                  {printLayout === 'roll_40x25' && `💡 40mm × 25mm medium sticker — Preview me sheet paper ya Barcode Printer Roll choose karein.`}
                  {printLayout === 'roll_38x25' && `💡 38mm × 25mm compact sticker — Preview me sheet paper ya Barcode Printer Roll choose karein.`}
                  {printLayout === 'garment_50x38' && `👕 Clothes Garment Sticker (50mm × 38mm) — Preview me A4 (21/sheet) ya Barcode Roll choose karein.`}
                  {printLayout === 'garment_hangtag_40x60' && `🔖 Clothes Vertical Hang-Tag (40mm × 60mm) — Preview me A4 (16/sheet) ya Roll choose karein.`}
                  {printLayout === 'shoebox_75x50' && `👟 Footwear Shoebox Sticker (75mm × 50mm) — Preview me A4 (10/sheet) ya Roll choose karein.`}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => setPrintModalItem(null)}
                className="pos-touch-btn"
                style={{ padding: '7px 14px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const jobLabels: BarcodeLabelData[] = [{
                    companyName: company?.name || 'STORE',
                    productName: printModalItem.name,
                    barcode: printModalItem.barcode,
                    mrp: printModalItem.mrp,
                    retailPrice: printModalItem.retailSalePrice,
                    expiryDate: printModalItem.expiryDate,
                    currencySymbol,
                    clothesMeta: printModalItem.clothesMeta,
                    shoesMeta: printModalItem.shoesMeta,
                    count: printCount,
                  }];
                  setPreviewJob({
                    labels: jobLabels,
                    layout: printLayout,
                    title: `Print Preview: ${printModalItem.name} (${printCount} Label${printCount === 1 ? '' : 's'})`,
                    source: 'single',
                    singleItem: printModalItem,
                  });
                  setPrintModalItem(null);
                }}
                className="pos-touch-btn"
                style={{ padding: '7px 18px', borderRadius: 6, border: 'none', background: '#7c3aed', color: '#ffffff', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
              >
                👁️ Preview &amp; Choose Printer ({printCount} Label{printCount === 1 ? '' : 's'})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: Bulk All Items Barcode Label Print ================= */}
      {showBulkPrintModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000000 }}>
          <div style={{ background: '#ffffff', borderRadius: 8, padding: 22, width: 440, maxWidth: '90vw', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.3)', border: '2px solid #7c3aed' }}>
            <h3 style={{ margin: '0 0 10px 0', fontSize: 16, fontWeight: 900, color: '#1e3a5f', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>🖨️</span> Bulk Print All Barcodes
            </h3>
            <p style={{ fontSize: 12, color: '#64748b', marginBottom: 14 }}>
              This will generate scannable barcode stickers for all <b>{items.length} products</b> in this company.
            </p>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginBottom: 6 }}>Select Label Format / Printer Type:</label>
              <select
                value={bulkPrintLayout}
                onChange={e => setBulkPrintLayout(e.target.value as any)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1.5px solid #7c3aed', fontSize: 13, fontWeight: 600, background: '#faf5ff' }}
              >
                <option value="a4_40_up">📄 A4 Sticker Sheet (40 Stickers per sheet / 4 Cols × 10 Rows - 48.5mm × 25.4mm)</option>
                <option value="a4_24_up">📄 A4 Sticker Sheet (24 Stickers per sheet / 3 Cols × 8 Rows - 64mm × 33.8mm)</option>
                <option value="roll_50x25">🏷️ Retail Barcode Sticker (50mm × 25mm / 2&quot; × 1&quot; Roll)</option>
                <option value="roll_40x25">🏷️ Medium Barcode Sticker (40mm × 25mm / 1.6&quot; × 1&quot; Roll)</option>
                <option value="roll_38x25">🏷️ Small Barcode Sticker (38mm × 25mm / 1.5&quot; × 1&quot; Roll)</option>
                <option value="garment_50x38">👕 Garment Tag Sticker (50mm × 38mm / 2&quot; × 1.5&quot; Size &amp; Color Label)</option>
                <option value="garment_hangtag_40x60">🔖 Garment Vertical Hang-Tag (40mm × 60mm Boutique Price Tag)</option>
                <option value="shoebox_75x50">👟 Shoebox Sticker (75mm × 50mm / 3&quot; × 2&quot; Footwear Box Tag)</option>
              </select>
              <div style={{ fontSize: 11, color: '#6b21a8', marginTop: 4, fontWeight: 600 }}>
                {bulkPrintLayout === 'a4_40_up' && `💡 Standard 48.5×25.4mm size — Preview me aap A4 (~${Math.ceil(items.length / 40)} sheet) ya roll choose kar sakte hain.`}
                {bulkPrintLayout === 'a4_24_up' && `💡 Large 64×33.8mm size — Preview me aap A4 (~${Math.ceil(items.length / 24)} sheet) ya roll choose kar sakte hain.`}
                {bulkPrintLayout === 'roll_50x25' && `💡 50mm × 25mm sticker — Preview me Barcode Roll ya A4/Letter sheet select karein.`}
                {bulkPrintLayout === 'roll_40x25' && `💡 40mm × 25mm medium sticker — Preview me Barcode Roll ya sheet paper select karein.`}
                {bulkPrintLayout === 'roll_38x25' && `💡 38mm × 25mm compact sticker — Preview me Barcode Roll ya sheet paper select karein.`}
                {bulkPrintLayout === 'garment_50x38' && `👕 Clothes Garment Sticker (50mm × 38mm) — Preview me Barcode Roll ya A4 sheet select karein.`}
                {bulkPrintLayout === 'garment_hangtag_40x60' && `🔖 Clothes Vertical Hang-Tag (40mm × 60mm) — Preview me Barcode Roll ya A4 sheet select karein.`}
                {bulkPrintLayout === 'shoebox_75x50' && `👟 Footwear Shoebox Sticker (75mm × 50mm) — Preview me Barcode Roll ya A4 sheet select karein.`}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => setShowBulkPrintModal(false)}
                className="pos-touch-btn"
                style={{ padding: '7px 14px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const bulkData: BarcodeLabelData[] = items.map(it => ({
                    companyName: company?.name || 'STORE',
                    productName: it.name,
                    barcode: it.barcode,
                    mrp: it.mrp,
                    retailPrice: it.retailSalePrice,
                    expiryDate: it.expiryDate,
                    currencySymbol,
                    clothesMeta: it.clothesMeta,
                    shoesMeta: it.shoesMeta,
                    count: 1,
                  }));
                  setPreviewJob({
                    labels: bulkData,
                    layout: bulkPrintLayout,
                    title: `Bulk Print Preview: All ${items.length} Products`,
                    source: 'bulk',
                  });
                  setShowBulkPrintModal(false);
                }}
                className="pos-touch-btn"
                style={{ padding: '7px 18px', borderRadius: 6, border: 'none', background: '#7c3aed', color: '#ffffff', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
              >
                👁️ Preview &amp; Choose Printer ({items.length} Labels)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: F3 Switch Company / Store ================= */}
      {showCompanySwitchModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000000,
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCompanySwitchModal(false);
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: 10,
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
              width: 520,
              maxWidth: '95vw',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              border: '2px solid #0f3c64',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{ background: '#0f3c64', color: '#ffffff', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 900, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>🏢</span> Switch Company (F3)
              </div>
              <button
                type="button"
                onClick={() => setShowCompanySwitchModal(false)}
                style={{ background: 'transparent', border: 'none', color: '#ffffff', fontSize: 18, cursor: 'pointer', fontWeight: 900 }}
              >
                ✕
              </button>
            </div>

            {/* Filter Search Input */}
            <div style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              <input
                autoFocus
                type="text"
                placeholder="Search company name or code..."
                value={switchSearchQuery}
                onChange={e => {
                  setSwitchSearchQuery(e.target.value);
                  setSwitchSelectedIdx(0);
                }}
                onKeyDown={e => {
                  const filtered = modalCompanies.filter(c => {
                    const q = switchSearchQuery.toLowerCase().trim();
                    if (!q) return true;
                    const name = (c.name || '').toLowerCase();
                    const code = String(c.companyCode || c.code || '').toLowerCase();
                    return name.includes(q) || code.includes(q);
                  });
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSwitchSelectedIdx(prev => (prev + 1) % (filtered.length || 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSwitchSelectedIdx(prev => (prev - 1 + (filtered.length || 1)) % (filtered.length || 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const picked = filtered[switchSelectedIdx] || filtered[0];
                    if (picked) {
                      setShowCompanySwitchModal(false);
                      onSwitchCompany?.(picked);
                    }
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setShowCompanySwitchModal(false);
                  }
                }}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 6,
                  border: '1.5px solid #0284c7',
                  fontSize: 13,
                  fontWeight: 600,
                  outline: 'none',
                }}
              />
            </div>

            {/* Company List */}
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: '55vh', padding: '6px 0' }}>
              {(() => {
                const filtered = modalCompanies.filter(c => {
                  const q = switchSearchQuery.toLowerCase().trim();
                  if (!q) return true;
                  const name = (c.name || '').toLowerCase();
                  const code = String(c.companyCode || c.code || '').toLowerCase();
                  return name.includes(q) || code.includes(q);
                });

                if (filtered.length === 0) {
                  return (
                    <div style={{ padding: '24px 16px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                      No companies match &quot;{switchSearchQuery}&quot;
                    </div>
                  );
                }

                return filtered.map((co, idx) => {
                  const coCode = String(co.companyCode || co.code || '10000').toUpperCase().trim();
                  const isCurrent = coCode === String(companyCode).toUpperCase().trim();
                  const isSelected = idx === switchSelectedIdx;

                  return (
                    <div
                      key={co.id || coCode || idx}
                      onClick={() => {
                        setShowCompanySwitchModal(false);
                        onSwitchCompany?.(co);
                      }}
                      onMouseEnter={() => setSwitchSelectedIdx(idx)}
                      style={{
                        padding: '10px 18px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                        background: isSelected ? '#e0f2fe' : (isCurrent ? '#f0fdf4' : 'transparent'),
                        borderBottom: '1px solid #f1f5f9',
                        transition: 'background 0.1s',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontWeight: 800, fontSize: 14, color: isCurrent ? '#166534' : '#0f172a' }}>
                          {co.name || `Company ${coCode}`} {isCurrent && <span style={{ fontSize: 11, color: '#16a34a', fontWeight: 900 }}>(Active)</span>}
                        </span>
                        <span style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          Folder Code: <b style={{ color: '#0284c7' }}>{coCode}</b> {co.country ? `• ${co.country}` : ''}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11, background: isCurrent ? '#22c55e' : '#0284c7', color: '#ffffff', padding: '3px 8px', borderRadius: 4, fontWeight: 800 }}>
                          {isCurrent ? 'Current' : 'Select'}
                        </span>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            {/* Modal Footer */}
            <div style={{ padding: '10px 16px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#64748b' }}>
              <span>↑↓ Arrow keys to navigate • Enter to select • Esc to cancel</span>
              <button
                type="button"
                onClick={() => setShowCompanySwitchModal(false)}
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  borderRadius: 4,
                  padding: '4px 12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  color: '#334155'
                }}
              >
                Close (Esc)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export for Weighing Scale Modal (Pen Drive) */}
      <ExportWeighingScaleModal
        isOpen={showExportScaleModal}
        onClose={() => setShowExportScaleModal(false)}
        items={items}
        companyName={company?.name || 'STORE'}
        currencySymbol={currencySymbol}
      />

      {/* Direct USB Send to Scale Modal (Windows & macOS) */}
      <SendToScaleModal
        isOpen={showSendToScaleModal}
        onClose={() => setShowSendToScaleModal(false)}
        items={items}
        companyName={company?.name || 'STORE'}
        currencySymbol={currencySymbol}
      />

      {/* Garment SKU Matrix Builder, Excel/CSV Templates & Bulk Upload Modal */}
      {showClothesMatrixModal && (
        <ClothesMatrixModal
          companyName={company?.name || 'STORE'}
          currencySymbol={currencySymbol}
          existingBarcodes={items.map(i => i.barcode).filter(Boolean)}
          onClose={() => setShowClothesMatrixModal(false)}
          onAddItemsToPosList={handleBulkAddClothesItems}
        />
      )}

      {/* Footwear SKU Matrix Builder, Excel/CSV Templates & Bulk Upload Modal */}
      {showShoesMatrixModal && (
        <ShoesMatrixModal
          companyName={company?.name || 'STORE'}
          currencySymbol={currencySymbol}
          existingBarcodes={items.map(i => i.barcode).filter(Boolean)}
          onClose={() => setShowShoesMatrixModal(false)}
          onAddItemsToPosList={handleBulkAddShoesItems}
        />
      )}

      {/* Full-Sheet / Thermal Roll Barcode Print Preview & Printer Setup Studio */}
      {previewJob && (
        <BarcodePrintPreviewModal
          labels={previewJob.labels}
          initialLayout={previewJob.layout}
          title={previewJob.title}
          onClose={() => setPreviewJob(null)}
          onBackToSetup={() => {
            if (previewJob.source === 'single' && previewJob.singleItem) {
              setPrintModalItem(previewJob.singleItem);
            } else if (previewJob.source === 'bulk') {
              setShowBulkPrintModal(true);
            }
            setPreviewJob(null);
          }}
        />
      )}

    </div>
  );
}
