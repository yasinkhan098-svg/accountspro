"use client";
import React, { useMemo, useState } from 'react';
import {
  ClothesMeta,
  GARMENT_COLOR_OPTIONS,
  GARMENT_FIT_PRESETS,
  GARMENT_MATERIAL_PRESETS,
  GARMENT_SAMPLE_ROWS,
  GARMENT_SIZE_OPTIONS,
  GARMENT_VARIANT_OPTIONS,
  GARMENT_WARDROBE_CHECKLIST,
  GENDER_OPTIONS,
  GarmentTemplateRow,
  GenderCode,
  REGIONAL_SIZE_CONVERSION_CHART,
  SizeSystem,
  buildClothesMeta,
  getClothesSizesForGender,
  getClothesVariantsForGender,
  getRegionalSizeConversion,
} from '@/lib/pos/clothesCatalog';
import {
  ParsedGarmentImportRow,
  exportGarmentCatalogToCsv,
  exportGarmentCatalogToXlsx,
  parseGarmentSpreadsheetFile,
} from '@/lib/pos/clothesExcelTemplate';

export interface ClothesBulkItemInput {
  name: string;
  barcode: string;
  purchasePrice: number;
  mrp: number;
  retailSalePrice: number;
  openingStock: number;
  gstRate: number;
  clothesMeta: ClothesMeta;
}

interface ClothesMatrixModalProps {
  companyName: string;
  currencySymbol: string;
  existingBarcodes: string[];
  onClose: () => void;
  onAddItemsToPosList: (rows: ClothesBulkItemInput[]) => number;
}

export function ClothesMatrixModal({
  companyName,
  currencySymbol,
  existingBarcodes,
  onClose,
  onAddItemsToPosList,
}: ClothesMatrixModalProps) {
  const [activeTab, setActiveTab] = useState<'generator' | 'template' | 'import'>('generator');

  // Matrix Builder State
  const [brandPrefix, setBrandPrefix] = useState('');
  const [baseProductName, setBaseProductName] = useState('');
  const [selectedGenders, setSelectedGenders] = useState<GenderCode[]>(['MEN']);
  const [selectedVariants, setSelectedVariants] = useState<string[]>(['TSH']);
  const [selectedColors, setSelectedColors] = useState<string[]>(['BLK', 'NVY']);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(['M', 'L', 'XL']);
  const [sizeSystem, setSizeSystem] = useState<SizeSystem>('IN');
  const [fitOrStyle, setFitOrStyle] = useState('Regular Fit');
  const [material, setMaterial] = useState('Cotton');
  const [purchasePrice, setPurchasePrice] = useState<number>(350);
  const [mrp, setMrp] = useState<number>(799);
  const [retailSalePrice, setRetailSalePrice] = useState<number>(599);
  const [openingStock, setOpeningStock] = useState<number>(10);
  const [gstRate, setGstRate] = useState<number>(5);

  // Import Tab State
  const [importedRows, setImportedRows] = useState<ParsedGarmentImportRow[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const existingBarcodeSet = useMemo(
    () => new Set(existingBarcodes.map(b => String(b || '').trim().toUpperCase()).filter(Boolean)),
    [existingBarcodes]
  );

  const toggleItem = <T,>(list: T[], val: T, setter: React.Dispatch<React.SetStateAction<T[]>>) => {
    setter(prev => {
      if (prev.includes(val)) {
        return prev.length > 1 ? prev.filter(x => x !== val) : prev;
      }
      return [...prev, val];
    });
  };

  const availableVariants = useMemo(() => {
    const map = new Map<string, (typeof GARMENT_VARIANT_OPTIONS)[number]>();
    selectedGenders.forEach(g => {
      getClothesVariantsForGender(g).forEach(v => map.set(v.code, v));
    });
    return Array.from(map.values());
  }, [selectedGenders]);

  const availableSizes = useMemo(() => {
    const map = new Map<string, (typeof GARMENT_SIZE_OPTIONS)[number]>();
    selectedGenders.forEach(g => {
      getClothesSizesForGender(g).forEach(s => map.set(s.code, s));
    });
    return Array.from(map.values());
  }, [selectedGenders]);

  // Generate combinations live (only matching variants & sizes allowed for each gender)
  const generatedRows: GarmentTemplateRow[] = useMemo(() => {
    const out: GarmentTemplateRow[] = [];
    for (const gCode of selectedGenders) {
      for (const vCode of selectedVariants) {
        const vObj = GARMENT_VARIANT_OPTIONS.find(v => v.code === vCode);
        if (!vObj || !vObj.allowedGenders.includes(gCode)) continue;
        for (const cCode of selectedColors) {
          for (const sCode of selectedSizes) {
            const sObj = GARMENT_SIZE_OPTIONS.find(s => s.code === sCode);
            if (!sObj || !sObj.allowedGenders.includes(gCode)) continue;
            const meta = buildClothesMeta({
              brandPrefix,
              genderCode: gCode,
              variantCode: vCode,
              colorCode: cCode,
              sizeCode: sCode,
              sizeSystem,
              fitOrStyle: fitOrStyle || vObj?.defaultFit,
              material: material || vObj?.defaultMaterial,
            });
            const conv = getRegionalSizeConversion(gCode, sCode);
            const prefixTitle = baseProductName.trim() ? `${baseProductName.trim()} ` : '';
            const productName = `${prefixTitle}${meta.genderLabel} ${meta.colorLabel} ${meta.variantLabel} (${sCode})`.trim();
            out.push({
              skuCode: meta.skuCode,
              brandPrefix: meta.brandPrefix || '',
              genderCode: meta.genderCode,
              genderLabel: meta.genderLabel,
              category: meta.category,
              variantCode: meta.variantCode,
              variantLabel: meta.variantLabel,
              colorCode: meta.colorCode,
              colorLabel: meta.colorLabel,
              sizeCode: meta.sizeCode,
              sizeSystem: meta.sizeSystem,
              equivalentSizes: conv.summary,
              fitOrStyle: meta.fitOrStyle || '',
              material: meta.material || '',
              productName,
              purchasePrice: Number(purchasePrice) || 0,
              mrp: Number(mrp) || 0,
              retailSalePrice: Number(retailSalePrice) || 0,
              openingStock: Number(openingStock) || 0,
              gstRate: Number(gstRate) || 5,
            });
          }
        }
      }
    }
    return out;
  }, [
    brandPrefix,
    baseProductName,
    selectedGenders,
    selectedVariants,
    selectedColors,
    selectedSizes,
    sizeSystem,
    fitOrStyle,
    material,
    purchasePrice,
    mrp,
    retailSalePrice,
    openingStock,
    gstRate,
  ]);

  const handleAddGeneratedToPosList = () => {
    const bulkPayload: ClothesBulkItemInput[] = generatedRows.map(r => ({
      name: r.productName,
      barcode: r.skuCode,
      purchasePrice: r.purchasePrice,
      mrp: r.mrp,
      retailSalePrice: r.retailSalePrice,
      openingStock: r.openingStock,
      gstRate: r.gstRate,
      clothesMeta: buildClothesMeta({
        brandPrefix: r.brandPrefix,
        genderCode: r.genderCode,
        variantCode: r.variantCode,
        colorCode: r.colorCode,
        colorLabel: r.colorLabel,
        sizeCode: r.sizeCode,
        sizeSystem: r.sizeSystem,
        fitOrStyle: r.fitOrStyle,
        material: r.material,
        category: r.category,
      }),
    }));
    const addedCount = onAddItemsToPosList(bulkPayload);
    setStatusMessage(`Added ${addedCount} new garment item(s) to Purchase POS List (${bulkPayload.length - addedCount} duplicate SKU(s) skipped).`);
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setStatusMessage('');
    setImportFileName(file.name);
    try {
      const parsed = await parseGarmentSpreadsheetFile(file);
      if (parsed.length === 0) {
        setImportError('No valid garment SKU rows found in the uploaded sheet.');
      }
      setImportedRows(parsed);
    } catch (err: any) {
      setImportError(err?.message || 'Failed to parse spreadsheet.');
      setImportedRows([]);
    }
  };

  const handleConfirmImport = () => {
    if (importedRows.length === 0) return;
    const payload: ClothesBulkItemInput[] = importedRows.map(r => ({
      name: r.productName,
      barcode: r.skuCode,
      purchasePrice: r.purchasePrice,
      mrp: r.mrp,
      retailSalePrice: r.retailSalePrice,
      openingStock: r.openingStock,
      gstRate: r.gstRate,
      clothesMeta: r.clothesMeta,
    }));
    const added = onAddItemsToPosList(payload);
    setStatusMessage(`Imported ${added} garment item(s) into Purchase POS List (${payload.length - added} duplicate(s) skipped).`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000000,
        padding: 16,
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: 12,
          width: 980,
          maxWidth: '96vw',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '2px solid #0284c7',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f3c64 0%, #0369a1 100%)',
            color: '#ffffff',
            padding: '12px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 16, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>👕</span> Garment SKU Matrix, Size Chart & Excel/CSV Manager
            </div>
            <div style={{ fontSize: 11, color: '#bae6fd', marginTop: 2 }}>
              SKU Format: <b>[BRAND-]GENDER-VARIANT-COLOR-SIZE</b> • Supports Men, Women, Kids & IN/US/UK/EU Size Conversion
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.18)',
              border: '1px solid rgba(255,255,255,0.35)',
              color: '#ffffff',
              borderRadius: 6,
              width: 30,
              height: 30,
              cursor: 'pointer',
              fontWeight: 900,
              fontSize: 14,
            }}
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: 8, padding: '10px 18px', background: '#f1f5f9', borderBottom: '1px solid #cbd5e1' }}>
          {[
            { id: 'generator', label: '⚡ Bulk SKU Combination Builder' },
            { id: 'template', label: '📊 Excel / CSV Templates & Checklist' },
            { id: 'import', label: '📤 Upload Excel / CSV to POS List' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as any);
                setStatusMessage('');
              }}
              style={{
                padding: '7px 14px',
                borderRadius: 6,
                border: activeTab === tab.id ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                background: activeTab === tab.id ? '#0284c7' : '#ffffff',
                color: activeTab === tab.id ? '#ffffff' : '#334155',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div style={{ margin: '10px 18px 0 18px', padding: '8px 12px', background: '#ecfdf5', border: '1px solid #10b981', borderRadius: 6, color: '#065f46', fontSize: 12, fontWeight: 800 }}>
            ✅ {statusMessage}
          </div>
        )}

        {/* Modal Body */}
        <div style={{ padding: 18, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {activeTab === 'generator' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Brand Prefix (Optional)</label>
                  <input
                    type="text"
                    value={brandPrefix}
                    onChange={e => setBrandPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                    placeholder="e.g. LX, ZARA (leave blank for standard)"
                    style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Product Name Prefix (Optional)</label>
                  <input
                    type="text"
                    value={baseProductName}
                    onChange={e => setBaseProductName(e.target.value)}
                    placeholder="e.g. Classic Polo / Festive"
                    style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Regional Size System</label>
                  <select
                    value={sizeSystem}
                    onChange={e => setSizeSystem(e.target.value as SizeSystem)}
                    style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700, background: '#ffffff' }}
                  >
                    <option value="IN">India (IN)</option>
                    <option value="US">United States (US)</option>
                    <option value="UK">United Kingdom (UK)</option>
                    <option value="EU">Europe (EU)</option>
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Fit / Style</label>
                    <input
                      list="clothes-fit-presets"
                      value={fitOrStyle}
                      onChange={e => setFitOrStyle(e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12 }}
                    />
                    <datalist id="clothes-fit-presets">
                      {GARMENT_FIT_PRESETS.map(f => <option key={f} value={f} />)}
                    </datalist>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Material</label>
                    <input
                      list="clothes-mat-presets"
                      value={material}
                      onChange={e => setMaterial(e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12 }}
                    />
                    <datalist id="clothes-mat-presets">
                      {GARMENT_MATERIAL_PRESETS.map(m => <option key={m} value={m} />)}
                    </datalist>
                  </div>
                </div>
              </div>

              {/* Multi-Select Matrix Chips */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#1e3a5f', marginBottom: 6 }}>1. Select Gender(s):</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {GENDER_OPTIONS.map(g => {
                      const active = selectedGenders.includes(g.code);
                      return (
                        <button
                          key={g.code}
                          type="button"
                          onClick={() => toggleItem(selectedGenders, g.code, setSelectedGenders)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 16,
                            border: active ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                            background: active ? '#e0f2fe' : '#ffffff',
                            color: active ? '#0369a1' : '#334155',
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          {g.icon} {g.code} ({g.label})
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 900, color: '#1e3a5f', margin: '10px 0 6px 0' }}>2. Select Garment Sub-Variant(s) ({availableVariants.length} for selected gender):</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, maxHeight: 170, overflowY: 'auto' }}>
                    {availableVariants.map(v => {
                      const active = selectedVariants.includes(v.code);
                      return (
                        <button
                          key={v.code}
                          type="button"
                          onClick={() => toggleItem(selectedVariants, v.code, setSelectedVariants)}
                          style={{
                            padding: '4px 9px',
                            borderRadius: 6,
                            border: active ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                            background: active ? '#dbeafe' : '#ffffff',
                            color: active ? '#1e40af' : '#334155',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <b>{v.code}</b> • {v.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#1e3a5f', marginBottom: 6 }}>3. Select Color(s):</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {GARMENT_COLOR_OPTIONS.map(c => {
                      const active = selectedColors.includes(c.code);
                      return (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => toggleItem(selectedColors, c.code, setSelectedColors)}
                          style={{
                            padding: '4px 8px',
                            borderRadius: 16,
                            border: active ? '2px solid #0284c7' : '1px solid #cbd5e1',
                            background: active ? '#f0f9ff' : '#ffffff',
                            color: '#0f172a',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <span style={{ width: 10, height: 10, borderRadius: '50%', background: c.hex, border: '1px solid #94a3b8' }} />
                          <span>{c.code} ({c.label})</span>
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 900, color: '#1e3a5f', margin: '10px 0 6px 0' }}>4. Select Size(s) ({availableSizes.length}):</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 110, overflowY: 'auto' }}>
                    {availableSizes.map(s => {
                      const active = selectedSizes.includes(s.code);
                      return (
                        <button
                          key={s.code}
                          type="button"
                          onClick={() => toggleItem(selectedSizes, s.code, setSelectedSizes)}
                          style={{
                            padding: '3px 8px',
                            borderRadius: 5,
                            border: active ? '1.5px solid #059669' : '1px solid #cbd5e1',
                            background: active ? '#d1fae5' : '#ffffff',
                            color: active ? '#065f46' : '#334155',
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          {s.code}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Pricing & Stock Inputs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, background: '#fffbeb', padding: 10, borderRadius: 8, border: '1px solid #fde68a' }}>
                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#78350f' }}>Purchase ({currencySymbol})</label>
                  <input type="number" min="0" value={purchasePrice} onChange={e => setPurchasePrice(Number(e.target.value) || 0)} style={{ width: '100%', padding: '5px 7px', borderRadius: 4, border: '1px solid #fcd34d', fontWeight: 700 }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#78350f' }}>MRP ({currencySymbol})</label>
                  <input type="number" min="0" value={mrp} onChange={e => setMrp(Number(e.target.value) || 0)} style={{ width: '100%', padding: '5px 7px', borderRadius: 4, border: '1px solid #fcd34d', fontWeight: 700 }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#78350f' }}>Our Sale Price ({currencySymbol})</label>
                  <input type="number" min="0" value={retailSalePrice} onChange={e => setRetailSalePrice(Number(e.target.value) || 0)} style={{ width: '100%', padding: '5px 7px', borderRadius: 4, border: '1px solid #f59e0b', fontWeight: 900 }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#78350f' }}>Opening Stock</label>
                  <input type="number" min="0" value={openingStock} onChange={e => setOpeningStock(Number(e.target.value) || 0)} style={{ width: '100%', padding: '5px 7px', borderRadius: 4, border: '1px solid #fcd34d', fontWeight: 700 }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#78350f' }}>GST %</label>
                  <input type="number" min="0" max="28" value={gstRate} onChange={e => setGstRate(Number(e.target.value) || 0)} style={{ width: '100%', padding: '5px 7px', borderRadius: 4, border: '1px solid #fcd34d', fontWeight: 700 }} />
                </div>
              </div>

              {/* Combinations Preview Table */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
                <div style={{ background: '#e2e8f0', padding: '7px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 900, color: '#0f172a' }}>
                    Preview Combinations: <b>{generatedRows.length}</b> Garment SKUs
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => exportGarmentCatalogToCsv(generatedRows, 'Clothes_SKU_Combinations.csv')}
                      style={{ padding: '5px 10px', borderRadius: 5, border: '1px solid #0284c7', background: '#ffffff', color: '#0369a1', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                    >
                      📄 Download CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => exportGarmentCatalogToXlsx(generatedRows, companyName, 'Clothes_SKU_Combinations.xlsx')}
                      style={{ padding: '5px 10px', borderRadius: 5, border: 'none', background: '#059669', color: '#ffffff', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                    >
                      📥 Download Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={handleAddGeneratedToPosList}
                      style={{ padding: '5px 12px', borderRadius: 5, border: 'none', background: '#2563eb', color: '#ffffff', fontSize: 11.5, fontWeight: 900, cursor: 'pointer' }}
                    >
                      ➕ Add All ({generatedRows.length}) to POS List
                    </button>
                  </div>
                </div>
                <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                    <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                      <tr>
                        <th style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>SKU / Barcode</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Item Name</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Color / Size ({sizeSystem})</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right', borderBottom: '1px solid #cbd5e1' }}>MRP</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right', borderBottom: '1px solid #cbd5e1' }}>Sale</th>
                        <th style={{ padding: '6px 8px', textAlign: 'center', borderBottom: '1px solid #cbd5e1' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {generatedRows.slice(0, 120).map(row => {
                        const dup = existingBarcodeSet.has(row.skuCode.toUpperCase());
                        return (
                          <tr key={row.skuCode} style={{ borderBottom: '1px solid #f1f5f9', background: dup ? '#fef2f2' : '#ffffff' }}>
                            <td style={{ padding: '5px 8px', fontWeight: 900, color: '#0369a1' }}>{row.skuCode}</td>
                            <td style={{ padding: '5px 8px', fontWeight: 700 }}>{row.productName}</td>
                            <td style={{ padding: '5px 8px' }}>{row.colorLabel} • {row.sizeCode}</td>
                            <td style={{ padding: '5px 8px', textAlign: 'right' }}>{currencySymbol}{row.mrp}</td>
                            <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: 800 }}>{currencySymbol}{row.retailSalePrice}</td>
                            <td style={{ padding: '5px 8px', textAlign: 'center', fontWeight: 800, color: dup ? '#dc2626' : '#059669' }}>
                              {dup ? 'Exists' : 'New'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {activeTab === 'template' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: 8, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: '#1e3a5f' }}>Complete Pre-Filled Apparel Catalog Template (Men, Women & Kids)</div>
                  <div style={{ fontSize: 11.5, color: '#475569', marginTop: 3 }}>
                    Includes all sample SKUs (<code>MEN-TSH-BLK-L</code>, <code>WMN-KRT-GRN-L</code>, <code>KID-JNS-BLU-08Y</code>...), Regional Size Chart (IN/US/UK/EU), & Wardrobe Checklist.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => exportGarmentCatalogToCsv(GARMENT_SAMPLE_ROWS, 'LedgerX_Clothes_SKU_Template.csv')}
                    style={{ padding: '8px 14px', borderRadius: 6, border: '1.5px solid #0284c7', background: '#ffffff', color: '#0369a1', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                  >
                    📄 Download Sample CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => exportGarmentCatalogToXlsx(GARMENT_SAMPLE_ROWS, companyName, 'LedgerX_Clothes_SKU_Template.xlsx')}
                    style={{ padding: '8px 14px', borderRadius: 6, border: 'none', background: '#059669', color: '#ffffff', fontWeight: 900, fontSize: 12, cursor: 'pointer' }}
                  >
                    📥 Download Full 3-Sheet Excel (.xlsx)
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {/* Checklist */}
                <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ background: '#0f3c64', color: '#ffffff', padding: '7px 12px', fontSize: 12, fontWeight: 900 }}>
                    ✅ Store & Wardrobe Checklist (Men / Women / Kids)
                  </div>
                  <div style={{ maxHeight: 280, overflowY: 'auto', padding: 10 }}>
                    {GARMENT_WARDROBE_CHECKLIST.map((grp, i) => (
                      <div key={i} style={{ padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: 11.5 }}>
                        <span style={{ fontWeight: 900, color: '#0369a1' }}>{grp.gender} • {grp.section}:</span>{' '}
                        <span style={{ color: '#334155' }}>{grp.items}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Regional Size Chart */}
                <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ background: '#047857', color: '#ffffff', padding: '7px 12px', fontSize: 12, fontWeight: 900 }}>
                    📏 Regional Size Conversion Chart (IN / US / UK / EU)
                  </div>
                  <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                      <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Code</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>IN</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>US</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>UK</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>EU</th>
                        </tr>
                      </thead>
                      <tbody>
                        {REGIONAL_SIZE_CONVERSION_CHART.map((r, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '4px 6px', fontWeight: 800 }}>{r.sizeCode}</td>
                            <td style={{ padding: '4px 6px' }}>{r.IN}</td>
                            <td style={{ padding: '4px 6px' }}>{r.US}</td>
                            <td style={{ padding: '4px 6px' }}>{r.UK}</td>
                            <td style={{ padding: '4px 6px' }}>{r.EU}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'import' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ border: '2px dashed #3b82f6', borderRadius: 10, padding: 18, background: '#f8fafc', textAlign: 'center' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#1e3a5f', marginBottom: 8 }}>
                  Upload Filled Clothes Excel (<code>.xlsx</code> / <code>.xls</code>) or CSV (<code>.csv</code>) File
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportFileChange}
                  style={{ fontSize: 12, fontWeight: 700 }}
                />
                {importFileName && (
                  <div style={{ fontSize: 11.5, color: '#0369a1', marginTop: 6, fontWeight: 700 }}>
                    Selected File: {importFileName} ({importedRows.length} rows parsed)
                  </div>
                )}
                {importError && (
                  <div style={{ fontSize: 12, color: '#dc2626', marginTop: 6, fontWeight: 800 }}>{importError}</div>
                )}
              </div>

              {importedRows.length > 0 && (
                <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ background: '#e2e8f0', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 900 }}>Parsed {importedRows.length} Garment Row(s)</span>
                    <button
                      type="button"
                      onClick={handleConfirmImport}
                      style={{ padding: '6px 14px', borderRadius: 6, border: 'none', background: '#059669', color: '#ffffff', fontWeight: 900, fontSize: 12, cursor: 'pointer' }}
                    >
                      ✅ Import New SKUs to POS List
                    </button>
                  </div>
                  <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                      <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '5px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>SKU</th>
                          <th style={{ padding: '5px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Product Name</th>
                          <th style={{ padding: '5px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Category / Fit / Material</th>
                          <th style={{ padding: '5px 8px', textAlign: 'right', borderBottom: '1px solid #cbd5e1' }}>MRP</th>
                          <th style={{ padding: '5px 8px', textAlign: 'right', borderBottom: '1px solid #cbd5e1' }}>Sale</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importedRows.map((row, idx) => (
                          <tr key={`${row.skuCode}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '5px 8px', fontWeight: 900, color: '#0369a1' }}>{row.skuCode}</td>
                            <td style={{ padding: '5px 8px', fontWeight: 700 }}>{row.productName}</td>
                            <td style={{ padding: '5px 8px' }}>
                              {row.clothesMeta.genderLabel} • {row.clothesMeta.variantLabel} • {row.clothesMeta.colorLabel} • {row.clothesMeta.sizeCode}
                            </td>
                            <td style={{ padding: '5px 8px', textAlign: 'right' }}>{currencySymbol}{row.mrp}</td>
                            <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: 800 }}>{currencySymbol}{row.retailSalePrice}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
