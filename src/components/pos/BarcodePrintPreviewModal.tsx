"use client";
import React, { useMemo, useState } from 'react';
import {
  BarcodeLabelData,
  BarcodePrintJobConfig,
  BarcodePrintLayout,
  PAPER_DIMENSIONS_MM,
  PageOrientation,
  PrinterDeviceMode,
  STICKER_SPECS,
  SheetPaperSize,
  computeSheetLayoutMetrics,
  flattenBarcodeLabels,
  generateBarcodeLabelsHtml,
  getDefaultPrintJobConfig,
  printBarcodeLabels,
} from '@/lib/pos/barcodeGenerator';

interface BarcodePrintPreviewModalProps {
  labels: BarcodeLabelData[];
  initialLayout?: BarcodePrintLayout;
  title?: string;
  onClose: () => void;
  onBackToSetup?: () => void;
}

export function BarcodePrintPreviewModal({
  labels,
  initialLayout = 'a4_40_up',
  title = 'Barcode Print Preview & Printer Setup',
  onClose,
  onBackToSetup,
}: BarcodePrintPreviewModalProps) {
  const initialConfig = useMemo(() => getDefaultPrintJobConfig(initialLayout), [initialLayout]);

  const [printerMode, setPrinterMode] = useState<PrinterDeviceMode>(initialConfig.printerMode);
  const [paperSize, setPaperSize] = useState<SheetPaperSize>(initialConfig.paperSize);
  const [orientation, setOrientation] = useState<PageOrientation>(initialConfig.orientation);
  const [stickerLayout, setStickerLayout] = useState<Exclude<BarcodePrintLayout, 'a4_sheet'>>(
    initialConfig.stickerLayout === 'a4_sheet' ? 'a4_40_up' : initialConfig.stickerLayout
  );
  const [rollColumns, setRollColumns] = useState<1 | 2>(1);
  const [startSlot, setStartSlot] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(initialConfig.printerMode === 'thermal_roll' ? 1.15 : 0.85);

  const flattened = useMemo(() => flattenBarcodeLabels(labels), [labels]);

  const jobConfig: BarcodePrintJobConfig = useMemo(
    () => ({
      printerMode,
      stickerLayout,
      paperSize,
      orientation,
      startSlot,
      rollColumns,
    }),
    [printerMode, stickerLayout, paperSize, orientation, startSlot, rollColumns]
  );

  const metrics = useMemo(
    () => computeSheetLayoutMetrics(jobConfig, flattened.length),
    [jobConfig, flattened.length]
  );

  const previewHtml = useMemo(
    () => generateBarcodeLabelsHtml(labels, jobConfig, { previewMode: true }),
    [labels, jobConfig]
  );

  const handleConfirmPrint = () => {
    printBarcodeLabels(labels, jobConfig);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(15, 23, 42, 0.78)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000010,
        padding: 12,
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: 12,
          width: 1180,
          maxWidth: '97vw',
          height: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '2px solid #0284c7',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        }}
      >
        {/* Top Studio Bar */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f3c64 0%, #0369a1 100%)',
            color: '#ffffff',
            padding: '10px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <div>
            <div style={{ fontSize: 15, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>👁️</span> {title}
            </div>
            <div style={{ fontSize: 11, color: '#bae6fd', marginTop: 2 }}>
              Inspect exact sheet / thermal roll layout, pick your Printer &amp; Paper Size, then click <b>Confirm &amp; Print Now</b>. Sticker size stays 100% original.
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

        {/* Main Studio Split Layout */}
        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {/* LEFT: Printer & Paper Decision Controls */}
          <div
            style={{
              width: 375,
              maxWidth: '42%',
              background: '#f8fafc',
              borderRight: '1px solid #cbd5e1',
              padding: 14,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              flexShrink: 0,
            }}
          >
            {/* 1. Choose Printer Type */}
            <div>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>
                1. Choose Printer Type (Kaunse Printer se Nikalna Hai?):
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    setPrinterMode('sheet');
                    setZoom(0.85);
                  }}
                  style={{
                    padding: '9px 8px',
                    borderRadius: 8,
                    border: printerMode === 'sheet' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    background: printerMode === 'sheet' ? 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)' : '#ffffff',
                    color: printerMode === 'sheet' ? '#0c4a6e' : '#334155',
                    fontWeight: 900,
                    fontSize: 11.5,
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  <div>🖨️ Office Printer</div>
                  <div style={{ fontSize: 10, fontWeight: 700, marginTop: 2 }}>A4 / A5 / Letter Sheet</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPrinterMode('thermal_roll');
                    setZoom(1.15);
                  }}
                  style={{
                    padding: '9px 8px',
                    borderRadius: 8,
                    border: printerMode === 'thermal_roll' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                    background: printerMode === 'thermal_roll' ? 'linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%)' : '#ffffff',
                    color: printerMode === 'thermal_roll' ? '#4c1d95' : '#334155',
                    fontWeight: 900,
                    fontSize: 11.5,
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  <div>🏷️ Barcode Printer</div>
                  <div style={{ fontSize: 10, fontWeight: 700, marginTop: 2 }}>Thermal Sticker Roll</div>
                </button>
              </div>
            </div>

            {/* 2. Choose Sticker Size (Exact physical size unchanged) */}
            <div>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 900, color: '#0f172a', marginBottom: 4 }}>
                2. Sticker Physical Size (Size Bilkul Same Rahega):
              </label>
              <select
                value={stickerLayout}
                onChange={e => {
                  const next = e.target.value as Exclude<BarcodePrintLayout, 'a4_sheet'>;
                  setStickerLayout(next);
                  setStartSlot(1);
                }}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 6,
                  border: '1.5px solid #0284c7',
                  fontSize: 12,
                  fontWeight: 700,
                  background: '#ffffff',
                  color: '#0f172a',
                }}
              >
                {Object.values(STICKER_SPECS).map(spec => (
                  <option key={spec.id} value={spec.id}>
                    {spec.label}
                  </option>
                ))}
              </select>
              <div style={{ fontSize: 10.5, color: '#475569', marginTop: 3 }}>
                Actual Sticker Dimensions: <b>{metrics.sticker.widthMm} mm × {metrics.sticker.heightMm} mm</b> (No stretch/shrink)
              </div>
            </div>

            {/* 3A. Paper Settings (When Office / Regular Sheet Printer is selected) */}
            {printerMode === 'sheet' && (
              <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 8, padding: 10, display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ fontSize: 11.5, fontWeight: 900, color: '#0369a1' }}>
                  3. Paper Size &amp; Sheet Options:
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Paper Size</label>
                    <select
                      value={paperSize}
                      onChange={e => {
                        setPaperSize(e.target.value as SheetPaperSize);
                        setStartSlot(1);
                      }}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5, fontWeight: 700 }}
                    >
                      {(Object.keys(PAPER_DIMENSIONS_MM) as SheetPaperSize[]).map(p => (
                        <option key={p} value={p}>{PAPER_DIMENSIONS_MM[p].label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>Orientation</label>
                    <select
                      value={orientation}
                      onChange={e => {
                        setOrientation(e.target.value as PageOrientation);
                        setStartSlot(1);
                      }}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontSize: 11.5, fontWeight: 700 }}
                    >
                      <option value="portrait">Portrait (Vertical)</option>
                      <option value="landscape">Landscape (Horizontal)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 3 }}>
                    Start From Slot # (Half-Used A4 Sheet ke liye — 1 to {metrics.perSheet}):
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="number"
                      min={1}
                      max={metrics.perSheet}
                      value={metrics.startSlot}
                      onChange={e => setStartSlot(Math.max(1, Math.min(metrics.perSheet, parseInt(e.target.value, 10) || 1)))}
                      style={{ width: 80, padding: '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', fontWeight: 800, fontSize: 12, textAlign: 'center' }}
                    />
                    <span style={{ fontSize: 10.5, color: '#64748b' }}>
                      {metrics.startSlot > 1 ? `Skips first ${metrics.startSlot - 1} label slot(s)` : 'Starts from 1st slot'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 3B. Roll Options (When Dedicated Barcode Thermal Printer is selected) */}
            {printerMode === 'thermal_roll' && (
              <div style={{ background: '#ffffff', border: '1px solid #ddd6fe', borderRadius: 8, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 11.5, fontWeight: 900, color: '#5b21b6' }}>
                  3. Barcode Roll Feed Layout:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setRollColumns(1)}
                    style={{
                      padding: '7px 6px',
                      borderRadius: 6,
                      border: rollColumns === 1 ? '1.5px solid #6d28d9' : '1px solid #cbd5e1',
                      background: rollColumns === 1 ? '#f5f3ff' : '#ffffff',
                      fontWeight: 800,
                      fontSize: 11,
                      cursor: 'pointer',
                    }}
                  >
                    1-Up Single Roll
                    <div style={{ fontSize: 9.5, color: '#64748b', fontWeight: 600 }}>{metrics.sticker.widthMm}mm wide</div>
                  </button>
                  <button
                    type="button"
                    disabled={metrics.sticker.widthMm > 52}
                    onClick={() => setRollColumns(2)}
                    title={metrics.sticker.widthMm > 52 ? 'Not available for wide >52mm stickers' : 'Print 2 stickers side-by-side on wide barcode roll'}
                    style={{
                      padding: '7px 6px',
                      borderRadius: 6,
                      border: rollColumns === 2 && metrics.sticker.widthMm <= 52 ? '1.5px solid #6d28d9' : '1px solid #cbd5e1',
                      background: rollColumns === 2 && metrics.sticker.widthMm <= 52 ? '#f5f3ff' : '#ffffff',
                      opacity: metrics.sticker.widthMm > 52 ? 0.5 : 1,
                      fontWeight: 800,
                      fontSize: 11,
                      cursor: metrics.sticker.widthMm > 52 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    2-Up Side-by-Side
                    <div style={{ fontSize: 9.5, color: '#64748b', fontWeight: 600 }}>Dual Label Roll</div>
                  </button>
                </div>
              </div>
            )}

            {/* 4. Live Capacity & Sheet Summary Card */}
            <div style={{ background: '#ecfdf5', border: '1.5px solid #10b981', borderRadius: 8, padding: 11, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 11.5, fontWeight: 900, color: '#065f46', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>📊</span> Print Summary &amp; Capacity:
              </div>
              {printerMode === 'sheet' ? (
                <>
                  <div style={{ fontSize: 11.5, color: '#064e3b', fontWeight: 700 }}>
                    Per {paperSize} Sheet: <b>{metrics.cols} Cols × {metrics.rows} Rows = {metrics.perSheet} Stickers / Page</b>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#064e3b', fontWeight: 700 }}>
                    Total Labels: <b>{flattened.length}</b> → Total Pages: <b>{metrics.totalPages} Sheet(s)</b>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 11.5, color: '#064e3b', fontWeight: 700 }}>
                    Roll Feed Size: <b>{metrics.paperWidthMm}mm × {metrics.paperHeightMm}mm</b> ({metrics.cols}-Up)
                  </div>
                  <div style={{ fontSize: 11.5, color: '#064e3b', fontWeight: 700 }}>
                    Total Stickers: <b>{flattened.length}</b> → Roll Feeds: <b>{metrics.totalPages}</b>
                  </div>
                </>
              )}
            </div>

            {/* Print Action Buttons */}
            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6 }}>
              <button
                type="button"
                onClick={handleConfirmPrint}
                className="pos-touch-btn"
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: 8,
                  border: 'none',
                  background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                  color: '#ffffff',
                  fontSize: 13.5,
                  fontWeight: 900,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(22, 163, 74, 0.35)',
                }}
              >
                🖨️ Confirm &amp; Print Now ({flattened.length} Label{flattened.length === 1 ? '' : 's'})
              </button>

              <div style={{ display: 'flex', gap: 8 }}>
                {onBackToSetup && (
                  <button
                    type="button"
                    onClick={onBackToSetup}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      borderRadius: 6,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    ← Edit Copies
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    background: '#f1f5f9',
                    color: '#475569',
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Live WYSIWYG Sheet / Thermal Roll Preview */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#cbd5e1', minWidth: 0 }}>
            <div
              style={{
                background: '#334155',
                color: '#ffffff',
                padding: '7px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 11.5,
                fontWeight: 700,
              }}
            >
              <span>
                Live Preview ({printerMode === 'sheet' ? `${paperSize} ${orientation.toUpperCase()} Sheet` : 'Thermal Roll Feed'} — {metrics.sticker.shortName})
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>Zoom:</span>
                {[0.65, 0.85, 1.0, 1.25].map(z => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoom(z)}
                    style={{
                      padding: '2px 7px',
                      borderRadius: 4,
                      border: zoom === z ? '1px solid #38bdf8' : '1px solid #64748b',
                      background: zoom === z ? '#0284c7' : '#475569',
                      color: '#ffffff',
                      fontSize: 10.5,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
              </div>
            </div>

            <div style={{ flex: 1, overflow: 'hidden', position: 'relative', background: '#cbd5e1' }}>
              <div
                style={{
                  width: `${100 / zoom}%`,
                  height: `${100 / zoom}%`,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
              >
                <iframe
                  title="Barcode Sheet & Roll Print Preview"
                  srcDoc={previewHtml}
                  style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    background: '#e2e8f0',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
