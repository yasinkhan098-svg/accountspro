"use client";
import React, { useMemo, useState } from 'react';
import type { GenderCode } from '@/lib/pos/clothesCatalog';
import {
  FOOTWEAR_CLOSURE_PRESETS,
  FOOTWEAR_COLOR_OPTIONS,
  FOOTWEAR_MATERIAL_PRESETS,
  FOOTWEAR_SIZE_OPTIONS,
  FOOTWEAR_TYPE_OPTIONS,
  SHOE_GENDER_OPTIONS,
  SHOE_RACK_CHECKLIST,
  SHOE_SAMPLE_ROWS,
  SHOE_SIZE_CONVERSION_CHART,
  ShoeSizeSystem,
  ShoeTemplateRow,
  ShoesMeta,
  buildShoesMeta,
  getFootwearSizesForGender,
  getFootwearTypesForGender,
  getShoeSizeConversion,
} from '@/lib/pos/shoesCatalog';
import {
  ParsedShoeImportRow,
  exportShoesCatalogToCsv,
  exportShoesCatalogToXlsx,
  parseShoesSpreadsheetFile,
} from '@/lib/pos/shoesExcelTemplate';

export interface ShoesBulkItemInput {
  name: string;
  barcode: string;
  purchasePrice: number;
  mrp: number;
  retailSalePrice: number;
  openingStock: number;
  gstRate: number;
  shoesMeta: ShoesMeta;
}

interface ShoesMatrixModalProps {
  companyName: string;
  currencySymbol: string;
  existingBarcodes: string[];
  onClose: () => void;
  onAddItemsToPosList: (rows: ShoesBulkItemInput[]) => number;
}

export function ShoesMatrixModal({
  companyName,
  currencySymbol,
  existingBarcodes,
  onClose,
  onAddItemsToPosList,
}: ShoesMatrixModalProps) {
  const [activeTab, setActiveTab] = useState<'generator' | 'template' | 'import'>('generator');

  const [brandPrefix, setBrandPrefix] = useState('');
  const [baseProductName, setBaseProductName] = useState('');
  const [selectedGenders, setSelectedGenders] = useState<GenderCode[]>(['MEN']);
  const [selectedTypes, setSelectedTypes] = useState<string[]>(['SNK']);
  const [selectedColors, setSelectedColors] = useState<string[]>(['BLK', 'WHT']);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(['UK07', 'UK08', 'UK09']);
  const [sizeSystem, setSizeSystem] = useState<ShoeSizeSystem>('UK');
  const [styleOrClosure, setStyleOrClosure] = useState('Lace-Up');
  const [material, setMaterial] = useState('Synthetic Leather');
  const [purchasePrice, setPurchasePrice] = useState<number>(800);
  const [mrp, setMrp] = useState<number>(1799);
  const [retailSalePrice, setRetailSalePrice] = useState<number>(1399);
  const [openingStock, setOpeningStock] = useState<number>(8);
  const [gstRate, setGstRate] = useState<number>(12);

  const [importedRows, setImportedRows] = useState<ParsedShoeImportRow[]>([]);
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

  const availableTypes = useMemo(() => {
    const map = new Map<string, (typeof FOOTWEAR_TYPE_OPTIONS)[number]>();
    selectedGenders.forEach(g => {
      getFootwearTypesForGender(g).forEach(t => map.set(t.code, t));
    });
    return Array.from(map.values());
  }, [selectedGenders]);

  const availableSizes = useMemo(() => {
    const map = new Map<string, (typeof FOOTWEAR_SIZE_OPTIONS)[number]>();
    selectedGenders.forEach(g => {
      getFootwearSizesForGender(g).forEach(s => map.set(s.code, s));
    });
    return Array.from(map.values());
  }, [selectedGenders]);

  const generatedRows: ShoeTemplateRow[] = useMemo(() => {
    const out: ShoeTemplateRow[] = [];
    for (const gCode of selectedGenders) {
      for (const tCode of selectedTypes) {
        const tObj = FOOTWEAR_TYPE_OPTIONS.find(t => t.code === tCode);
        if (!tObj || !tObj.allowedGenders.includes(gCode)) continue;
        for (const cCode of selectedColors) {
          for (const sCode of selectedSizes) {
            const sObj = FOOTWEAR_SIZE_OPTIONS.find(s => s.code === sCode);
            if (!sObj || !sObj.allowedGenders.includes(gCode)) continue;
            const meta = buildShoesMeta({
              brandPrefix,
              genderCode: gCode,
              typeCode: tCode,
              colorCode: cCode,
              sizeCode: sCode,
              sizeSystem,
              styleOrClosure: styleOrClosure || tObj?.defaultClosure,
              material: material || tObj?.defaultMaterial,
            });
            const conv = getShoeSizeConversion(gCode, sCode);
            const prefixTitle = baseProductName.trim() ? `${baseProductName.trim()} ` : '';
            const productName = `${prefixTitle}${meta.genderLabel} ${meta.colorLabel} ${meta.typeLabel} (${sCode})`.trim();
            out.push({
              skuCode: meta.skuCode,
              brandPrefix: meta.brandPrefix || '',
              genderCode: meta.genderCode,
              genderLabel: meta.genderLabel,
              category: meta.category,
              typeCode: meta.typeCode,
              typeLabel: meta.typeLabel,
              colorCode: meta.colorCode,
              colorLabel: meta.colorLabel,
              sizeCode: meta.sizeCode,
              sizeSystem: meta.sizeSystem,
              equivalentSizes: conv.summary,
              styleOrClosure: meta.styleOrClosure || '',
              material: meta.material || '',
              productName,
              purchasePrice: Number(purchasePrice) || 0,
              mrp: Number(mrp) || 0,
              retailSalePrice: Number(retailSalePrice) || 0,
              openingStock: Number(openingStock) || 0,
              gstRate: Number(gstRate) || 12,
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
    selectedTypes,
    selectedColors,
    selectedSizes,
    sizeSystem,
    styleOrClosure,
    material,
    purchasePrice,
    mrp,
    retailSalePrice,
    openingStock,
    gstRate,
  ]);

  const handleAddGeneratedToPosList = () => {
    const bulkPayload: ShoesBulkItemInput[] = generatedRows.map(r => ({
      name: r.productName,
      barcode: r.skuCode,
      purchasePrice: r.purchasePrice,
      mrp: r.mrp,
      retailSalePrice: r.retailSalePrice,
      openingStock: r.openingStock,
      gstRate: r.gstRate,
      shoesMeta: buildShoesMeta({
        brandPrefix: r.brandPrefix,
        genderCode: r.genderCode,
        typeCode: r.typeCode,
        colorCode: r.colorCode,
        colorLabel: r.colorLabel,
        sizeCode: r.sizeCode,
        sizeSystem: r.sizeSystem,
        styleOrClosure: r.styleOrClosure,
        material: r.material,
        category: r.category,
      }),
    }));
    const addedCount = onAddItemsToPosList(bulkPayload);
    setStatusMessage(`Added ${addedCount} new footwear SKU(s) to Purchase POS List (${bulkPayload.length - addedCount} duplicate(s) skipped).`);
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setStatusMessage('');
    setImportFileName(file.name);
    try {
      const parsed = await parseShoesSpreadsheetFile(file);
      if (parsed.length === 0) {
        setImportError('No valid footwear SKU rows found in the uploaded sheet.');
      }
      setImportedRows(parsed);
    } catch (err: any) {
      setImportError(err?.message || 'Failed to parse spreadsheet.');
      setImportedRows([]);
    }
  };

  const handleConfirmImport = () => {
    if (importedRows.length === 0) return;
    const payload: ShoesBulkItemInput[] = importedRows.map(r => ({
      name: r.productName,
      barcode: r.skuCode,
      purchasePrice: r.purchasePrice,
      mrp: r.mrp,
      retailSalePrice: r.retailSalePrice,
      openingStock: r.openingStock,
      gstRate: r.gstRate,
      shoesMeta: r.shoesMeta,
    }));
    const added = onAddItemsToPosList(payload);
    setStatusMessage(`Imported ${added} footwear SKU(s) into Purchase POS List (${payload.length - added} duplicate(s) skipped).`);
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
          border: '2px solid #6d28d9',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
        }}
      >
        {/* Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 100%)',
            color: '#ffffff',
            padding: '12px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 16, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>👟</span> Shoes (Footwear) SKU Matrix, Size Chart &amp; Excel/CSV Manager
            </div>
            <div style={{ fontSize: 11, color: '#ddd6fe', marginTop: 2 }}>
              SKU Format: <b>[BRAND-]GENDER-TYPE-COLOR-SIZE</b> • UK03–UK12, Kids C04–C13 &amp; J01–J05 • UK/US/EU/CM Chart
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
        <div style={{ display: 'flex', gap: 8, padding: '10px 18px', background: '#f5f3ff', borderBottom: '1px solid #ddd6fe' }}>
          {[
            { id: 'generator', label: '⚡ Bulk Footwear Matrix Builder' },
            { id: 'template', label: '📊 Excel / CSV Templates & Shoe-Rack Checklist' },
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
                border: activeTab === tab.id ? '1.5px solid #6d28d9' : '1px solid #cbd5e1',
                background: activeTab === tab.id ? '#6d28d9' : '#ffffff',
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
                    placeholder="e.g. NIKE, BATA (or blank)"
                    style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Model / Series Name (Optional)</label>
                  <input
                    type="text"
                    value={baseProductName}
                    onChange={e => setBaseProductName(e.target.value)}
                    placeholder="e.g. AirStride / Classic Oxford"
                    style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Primary Size Display</label>
                  <select
                    value={sizeSystem}
                    onChange={e => setSizeSystem(e.target.value as ShoeSizeSystem)}
                    style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 700, background: '#ffffff' }}
                  >
                    <option value="UK">UK / India Standard</option>
                    <option value="US">United States (US)</option>
                    <option value="EU">Europe (EU)</option>
                    <option value="CM">Foot Length (CM)</option>
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Style / Closure</label>
                    <input
                      list="shoes-closure-presets"
                      value={styleOrClosure}
                      onChange={e => setStyleOrClosure(e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12 }}
                    />
                    <datalist id="shoes-closure-presets">
                      {FOOTWEAR_CLOSURE_PRESETS.map(f => <option key={f} value={f} />)}
                    </datalist>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 4 }}>Material</label>
                    <input
                      list="shoes-mat-presets"
                      value={material}
                      onChange={e => setMaterial(e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 12 }}
                    />
                    <datalist id="shoes-mat-presets">
                      {FOOTWEAR_MATERIAL_PRESETS.map(m => <option key={m} value={m} />)}
                    </datalist>
                  </div>
                </div>
              </div>

              {/* Multi-Select Matrix Chips */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#4c1d95', marginBottom: 6 }}>1. Select Gender(s):</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {SHOE_GENDER_OPTIONS.map(g => {
                      const active = selectedGenders.includes(g.code);
                      return (
                        <button
                          key={g.code}
                          type="button"
                          onClick={() => toggleItem(selectedGenders, g.code, setSelectedGenders)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 16,
                            border: active ? '1.5px solid #6d28d9' : '1px solid #cbd5e1',
                            background: active ? '#ede9fe' : '#ffffff',
                            color: active ? '#5b21b6' : '#334155',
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

                  <div style={{ fontSize: 11, fontWeight: 900, color: '#4c1d95', margin: '10px 0 6px 0' }}>2. Select Footwear Type(s) ({availableTypes.length} for selected gender):</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, maxHeight: 155, overflowY: 'auto' }}>
                    {availableTypes.map(t => {
                      const active = selectedTypes.includes(t.code);
                      return (
                        <button
                          key={t.code}
                          type="button"
                          onClick={() => toggleItem(selectedTypes, t.code, setSelectedTypes)}
                          style={{
                            padding: '4px 9px',
                            borderRadius: 6,
                            border: active ? '1.5px solid #6d28d9' : '1px solid #cbd5e1',
                            background: active ? '#ede9fe' : '#ffffff',
                            color: active ? '#4c1d95' : '#334155',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <b>{t.code}</b> • {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#4c1d95', marginBottom: 6 }}>3. Select Color(s):</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {FOOTWEAR_COLOR_OPTIONS.map(c => {
                      const active = selectedColors.includes(c.code);
                      return (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => toggleItem(selectedColors, c.code, setSelectedColors)}
                          style={{
                            padding: '4px 8px',
                            borderRadius: 16,
                            border: active ? '2px solid #6d28d9' : '1px solid #cbd5e1',
                            background: active ? '#f5f3ff' : '#ffffff',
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

                  <div style={{ fontSize: 11, fontWeight: 900, color: '#4c1d95', margin: '10px 0 6px 0' }}>4. Select Size(s) — UK / Kids C / J ({availableSizes.length}):</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 115, overflowY: 'auto' }}>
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

              {/* Pricing & Stock */}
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
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#78350f' }}>Opening Stock (Pairs)</label>
                  <input type="number" min="0" value={openingStock} onChange={e => setOpeningStock(Number(e.target.value) || 0)} style={{ width: '100%', padding: '5px 7px', borderRadius: 4, border: '1px solid #fcd34d', fontWeight: 700 }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#78350f' }}>GST %</label>
                  <input type="number" min="0" max="28" value={gstRate} onChange={e => setGstRate(Number(e.target.value) || 0)} style={{ width: '100%', padding: '5px 7px', borderRadius: 4, border: '1px solid #fcd34d', fontWeight: 700 }} />
                </div>
              </div>

              {/* Preview Table */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
                <div style={{ background: '#ede9fe', padding: '7px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 900, color: '#4c1d95' }}>
                    Preview Combinations: <b>{generatedRows.length}</b> Footwear SKUs
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => exportShoesCatalogToCsv(generatedRows, 'Shoes_SKU_Combinations.csv')}
                      style={{ padding: '5px 10px', borderRadius: 5, border: '1px solid #6d28d9', background: '#ffffff', color: '#5b21b6', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                    >
                      📄 Download CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => exportShoesCatalogToXlsx(generatedRows, companyName, 'Shoes_SKU_Combinations.xlsx')}
                      style={{ padding: '5px 10px', borderRadius: 5, border: 'none', background: '#059669', color: '#ffffff', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                    >
                      📥 Download Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={handleAddGeneratedToPosList}
                      style={{ padding: '5px 12px', borderRadius: 5, border: 'none', background: '#6d28d9', color: '#ffffff', fontSize: 11.5, fontWeight: 900, cursor: 'pointer' }}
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
                        <th style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Footwear Name</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Color / Size</th>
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
                            <td style={{ padding: '5px 8px', fontWeight: 900, color: '#5b21b6' }}>{row.skuCode}</td>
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
              <div style={{ background: '#f5f3ff', border: '1px solid #c4b5fd', borderRadius: 8, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: '#4c1d95' }}>Complete Pre-Filled Footwear Catalog Template (Men, Women &amp; Kids)</div>
                  <div style={{ fontSize: 11.5, color: '#475569', marginTop: 3 }}>
                    Includes all 14 sample SKUs (<code>MEN-FRM-BLK-UK09</code>, <code>WMN-HEL-BEG-UK06</code>, <code>KID-SNK-BLU-C10</code>...), UK/US/EU/CM Chart &amp; Shoe-Rack Checklist.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => exportShoesCatalogToCsv(SHOE_SAMPLE_ROWS, 'LedgerX_Shoes_SKU_Template.csv')}
                    style={{ padding: '8px 14px', borderRadius: 6, border: '1.5px solid #6d28d9', background: '#ffffff', color: '#5b21b6', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                  >
                    📄 Download Sample CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => exportShoesCatalogToXlsx(SHOE_SAMPLE_ROWS, companyName, 'LedgerX_Shoes_SKU_Template.xlsx')}
                    style={{ padding: '8px 14px', borderRadius: 6, border: 'none', background: '#059669', color: '#ffffff', fontWeight: 900, fontSize: 12, cursor: 'pointer' }}
                  >
                    📥 Download Full 3-Sheet Excel (.xlsx)
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ background: '#4c1d95', color: '#ffffff', padding: '7px 12px', fontSize: 12, fontWeight: 900 }}>
                    ✅ Shoe-Rack &amp; Footwear Checklist (Men / Women / Kids)
                  </div>
                  <div style={{ maxHeight: 280, overflowY: 'auto', padding: 10 }}>
                    {SHOE_RACK_CHECKLIST.map((grp, i) => (
                      <div key={i} style={{ padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: 11.5 }}>
                        <span style={{ fontWeight: 900, color: '#5b21b6' }}>{grp.gender} • {grp.section}:</span>{' '}
                        <span style={{ color: '#334155' }}>{grp.items}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ background: '#047857', color: '#ffffff', padding: '7px 12px', fontSize: 12, fontWeight: 900 }}>
                    📏 Footwear Size Conversion Chart (UK / IN / US / EU / CM)
                  </div>
                  <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                      <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Code</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Seg</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>UK</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>US</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>EU</th>
                          <th style={{ padding: '5px 6px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>CM</th>
                        </tr>
                      </thead>
                      <tbody>
                        {SHOE_SIZE_CONVERSION_CHART.map((r, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '4px 6px', fontWeight: 800 }}>{r.sizeCode}</td>
                            <td style={{ padding: '4px 6px' }}>{r.segment}</td>
                            <td style={{ padding: '4px 6px' }}>{r.UK}</td>
                            <td style={{ padding: '4px 6px' }}>{r.US}</td>
                            <td style={{ padding: '4px 6px' }}>{r.EU}</td>
                            <td style={{ padding: '4px 6px' }}>{r.CM}</td>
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
              <div style={{ border: '2px dashed #7c3aed', borderRadius: 10, padding: 18, background: '#f5f3ff', textAlign: 'center' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#4c1d95', marginBottom: 8 }}>
                  Upload Filled Footwear Excel (<code>.xlsx</code> / <code>.xls</code>) or CSV (<code>.csv</code>) File
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportFileChange}
                  style={{ fontSize: 12, fontWeight: 700 }}
                />
                {importFileName && (
                  <div style={{ fontSize: 11.5, color: '#5b21b6', marginTop: 6, fontWeight: 700 }}>
                    Selected File: {importFileName} ({importedRows.length} rows parsed)
                  </div>
                )}
                {importError && (
                  <div style={{ fontSize: 12, color: '#dc2626', marginTop: 6, fontWeight: 800 }}>{importError}</div>
                )}
              </div>

              {importedRows.length > 0 && (
                <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ background: '#ede9fe', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 900 }}>Parsed {importedRows.length} Footwear Row(s)</span>
                    <button
                      type="button"
                      onClick={handleConfirmImport}
                      style={{ padding: '6px 14px', borderRadius: 6, border: 'none', background: '#059669', color: '#ffffff', fontWeight: 900, fontSize: 12, cursor: 'pointer' }}
                    >
                      ✅ Import New Footwear SKUs to POS List
                    </button>
                  </div>
                  <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                      <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '5px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>SKU</th>
                          <th style={{ padding: '5px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Footwear Name</th>
                          <th style={{ padding: '5px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Type / Color / Size</th>
                          <th style={{ padding: '5px 8px', textAlign: 'right', borderBottom: '1px solid #cbd5e1' }}>MRP</th>
                          <th style={{ padding: '5px 8px', textAlign: 'right', borderBottom: '1px solid #cbd5e1' }}>Sale</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importedRows.map((row, idx) => (
                          <tr key={`${row.skuCode}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '5px 8px', fontWeight: 900, color: '#5b21b6' }}>{row.skuCode}</td>
                            <td style={{ padding: '5px 8px', fontWeight: 700 }}>{row.productName}</td>
                            <td style={{ padding: '5px 8px' }}>
                              {row.shoesMeta.genderLabel} • {row.shoesMeta.typeLabel} • {row.shoesMeta.colorLabel} • {row.shoesMeta.sizeCode}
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
