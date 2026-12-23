/**
 * Pure TypeScript Code128 Barcode Generator & Label Printing Engine
 * 100% Offline, Zero External Dependencies, Works natively in Browser & Desktop
 */
import type { ClothesMeta } from './clothesCatalog';
import type { ShoesMeta } from './shoesCatalog';

// Code128 Auto/B pattern table (107 patterns)
// Each number represents widths of 3 bars and 3 spaces (sum of digits = 11, except stop pattern)
const CODE128_PATTERNS: number[] = [
  212222, 222122, 222221, 121223, 121322, 131222, 122213, 122312, 132212, 221213, // 0 - 9
  221312, 231212, 112232, 122132, 122231, 113222, 123122, 123221, 223211, 221132, // 10 - 19
  221231, 213212, 223112, 312131, 311222, 321122, 321221, 312212, 322112, 322211, // 20 - 29
  212123, 212321, 232121, 111323, 131123, 131321, 112313, 132113, 132311, 211313, // 30 - 39
  231113, 231311, 112133, 112331, 132131, 113123, 113321, 133121, 313121, 211331, // 40 - 49
  231131, 213113, 213311, 213131, 311123, 311321, 331121, 312113, 312311, 332111, // 50 - 59
  314111, 221411, 431111, 111224, 111422, 121124, 121421, 141122, 141221, 112214, // 60 - 69
  112412, 122114, 122411, 142112, 142211, 241211, 221114, 413111, 241112, 134111, // 70 - 79
  111242, 121142, 121241, 114212, 124112, 124211, 411212, 421112, 421211, 212141, // 80 - 89
  214121, 412121, 111143, 111341, 131141, 114113, 114311, 411113, 411311, 113141, // 90 - 99
  114131, 311141, 411131, 211412, 211214, 211232, 233111, // 100 - 106 (Start A, Start B, Start C, Stop)
];

const STOP_PATTERN = 2331112; // 7 digits for stop pattern

export interface BarcodeSvgOptions {
  height?: number;       // Height of bars in px (default 32)
  moduleWidth?: number;  // Width of single bar unit in px (default 1.2)
  maxWidth?: number;     // Optional max SVG width in px for longer SKUs
  showText?: boolean;    // Whether to display text beneath barcode (default true)
  fontSize?: number;     // Font size for text (default 10)
  color?: string;        // Barcode color (default '#000000')
  background?: string;   // Background color (default 'transparent')
}

/**
 * Encodes an alphanumeric string into Code128 bar/space sequence
 */
export function encodeCode128(text: string): { modules: number[]; encodedString: string } {
  const clean = String(text || '').trim();
  if (!clean) return { modules: [], encodedString: '' };

  const values: number[] = [];
  // Use Code 128 Set B (Start Code B = 104)
  values.push(104);

  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    if (code >= 32 && code <= 126) {
      values.push(code - 32);
    } else {
      values.push(0); // Fallback space
    }
  }

  // Calculate checksum: (Start Code + sum(i * value[i])) % 103
  let checksum = values[0];
  for (let i = 1; i < values.length; i++) {
    checksum += i * values[i];
  }
  values.push(checksum % 103);
  values.push(106); // Stop code

  // Convert values into 1s (bars) and 0s (spaces)
  const modules: number[] = [];
  for (let idx = 0; idx < values.length; idx++) {
    const v = values[idx];
    const pattern = idx === values.length - 1 ? STOP_PATTERN : CODE128_PATTERNS[v];
    const digits = String(pattern).split('').map(Number);
    let isBar = true;
    for (const width of digits) {
      for (let w = 0; w < width; w++) {
        modules.push(isBar ? 1 : 0);
      }
      isBar = !isBar;
    }
  }

  return { modules, encodedString: clean };
}

/**
 * Generates an SVG string representation of Code128 barcode
 */
export function generateBarcodeSvg(text: string, options: BarcodeSvgOptions = {}): string {
  const {
    height = 30,
    moduleWidth = 1.1,
    maxWidth,
    showText = true,
    fontSize = 9,
    color = '#000000',
    background = 'transparent',
  } = options;

  const { modules, encodedString } = encodeCode128(text);
  if (modules.length === 0) return '';

  const quietZone = 6; // quiet zone in module units
  const totalModules = modules.length + quietZone * 2;
  const effectiveModuleWidth = maxWidth && totalModules > 0
    ? Math.max(0.55, Math.min(moduleWidth, maxWidth / totalModules))
    : moduleWidth;
  const width = Math.ceil(totalModules * effectiveModuleWidth);
  const textHeight = showText ? fontSize + 3 : 0;
  const totalHeight = height + textHeight;

  // Build SVG rects for consecutive bars
  let rects = '';
  let inBar = false;
  let barStart = 0;

  for (let i = 0; i < modules.length; i++) {
    const isBar = modules[i] === 1;
    if (isBar && !inBar) {
      inBar = true;
      barStart = i;
    } else if (!isBar && inBar) {
      inBar = false;
      const x = (barStart + quietZone) * effectiveModuleWidth;
      const w = (i - barStart) * effectiveModuleWidth;
      rects += `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${height}" fill="${color}" />`;
    }
  }
  if (inBar) {
    const x = (barStart + quietZone) * effectiveModuleWidth;
    const w = (modules.length - barStart) * effectiveModuleWidth;
    rects += `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${height}" fill="${color}" />`;
  }

  const escapedText = encodedString
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const effectiveFontSize = encodedString.length > 14 ? Math.max(7, fontSize - 1) : fontSize;
  const textElement = showText
    ? `<text x="${width / 2}" y="${totalHeight - 1}" font-family="Arial, monospace" font-size="${effectiveFontSize}" font-weight="bold" fill="${color}" text-anchor="middle" letter-spacing="${encodedString.length > 10 ? 0.35 : 1}">${escapedText}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${totalHeight}" width="${width}" height="${totalHeight}" shape-rendering="crispEdges" style="background:${background};display:block;margin:0 auto;max-width:100%;height:auto;">${rects}${textElement}</svg>`;
}

/**
 * Automatically calculates the next unique 7-digit numeric barcode
 * Matches image format (e.g. 1000256, 1000257...)
 */
export function generateNextUniqueBarcode(existingBarcodes: (string | number | undefined)[]): string {
  const numericCodes: number[] = [];
  for (const b of existingBarcodes) {
    if (!b) continue;
    const str = String(b).trim();
    if (/^\d{6,8}$/.test(str)) {
      numericCodes.push(parseInt(str, 10));
    }
  }

  if (numericCodes.length === 0) {
    return '1000256';
  }

  const maxCode = Math.max(...numericCodes);
  return String(Math.max(1000256, maxCode + 1));
}

export interface BarcodeLabelData {
  companyName: string;
  productName: string;
  barcode: string;
  mrp: number;
  retailPrice: number;
  expiryDate?: string;
  unit?: string;
  count?: number;
  currencySymbol?: string;
  clothesMeta?: ClothesMeta;
  shoesMeta?: ShoesMeta;
}

export type BarcodePrintLayout =
  | 'a4_40_up'             // A4 Sheet: 40 Stickers per page (4 columns × 10 rows, 48.5mm × 25.4mm)
  | 'a4_24_up'             // A4 Sheet: 24 Stickers per page (3 columns × 8 rows, 64mm × 33.8mm)
  | 'roll_50x25'           // Barcode Thermal Roll: 50mm × 25mm (2" × 1" Single continuous sticker)
  | 'roll_40x25'           // Barcode Thermal Roll: 40mm × 25mm (Retail label roll)
  | 'roll_38x25'           // Barcode Thermal Roll: 38mm × 25mm (1.5" × 1" Single continuous sticker)
  | 'garment_50x38'        // Garment Thermal Roll: 50mm × 38mm (2" × 1.5" Apparel sticker)
  | 'garment_hangtag_40x60'// Vertical Garment Hang-Tag: 40mm × 60mm
  | 'shoebox_75x50'        // Footwear Shoebox Thermal Roll: 75mm × 50mm (3" × 2")
  | 'a4_sheet';            // Backward-compatible alias for a4_40_up

export type PrinterDeviceMode = 'sheet' | 'thermal_roll';
export type SheetPaperSize = 'A4' | 'A5' | 'Letter' | 'Legal';
export type PageOrientation = 'portrait' | 'landscape';

export interface BarcodePrintJobConfig {
  printerMode: PrinterDeviceMode;
  stickerLayout: BarcodePrintLayout;
  paperSize: SheetPaperSize;
  orientation: PageOrientation;
  startSlot?: number;   // 1-indexed start slot on Sheet Paper (to skip peeled labels)
  rollColumns?: 1 | 2;  // 1-up or 2-up side-by-side roll for Thermal Barcode Printers
}

export interface StickerPhysicalSpec {
  id: BarcodePrintLayout;
  label: string;
  shortName: string;
  widthMm: number;
  heightMm: number;
  barcodeHeight: number;
  barcodeWidthMod: number;
  barcodeMaxWidthPx: number;
  compactText: boolean;
  spaciousDetail: boolean;
  isHangTag?: boolean;
  isShoeboxLarge?: boolean;
}

export const STICKER_SPECS: Record<Exclude<BarcodePrintLayout, 'a4_sheet'>, StickerPhysicalSpec> = {
  a4_40_up: {
    id: 'a4_40_up',
    label: 'Standard Retail (48.5mm × 25.4mm — 40/A4)',
    shortName: '48.5×25.4 mm',
    widthMm: 48.5,
    heightMm: 25.4,
    barcodeHeight: 24,
    barcodeWidthMod: 1.0,
    barcodeMaxWidthPx: 170,
    compactText: false,
    spaciousDetail: false,
  },
  a4_24_up: {
    id: 'a4_24_up',
    label: 'Large Retail (64mm × 33.8mm — 24/A4)',
    shortName: '64×33.8 mm',
    widthMm: 64,
    heightMm: 33.8,
    barcodeHeight: 30,
    barcodeWidthMod: 1.15,
    barcodeMaxWidthPx: 222,
    compactText: false,
    spaciousDetail: true,
  },
  roll_50x25: {
    id: 'roll_50x25',
    label: 'Retail Roll (50mm × 25mm / 2" × 1")',
    shortName: '50×25 mm',
    widthMm: 50,
    heightMm: 25,
    barcodeHeight: 26,
    barcodeWidthMod: 1.05,
    barcodeMaxWidthPx: 174,
    compactText: false,
    spaciousDetail: false,
  },
  roll_40x25: {
    id: 'roll_40x25',
    label: 'Medium Roll (40mm × 25mm / 1.6" × 1")',
    shortName: '40×25 mm',
    widthMm: 40,
    heightMm: 25,
    barcodeHeight: 22,
    barcodeWidthMod: 0.95,
    barcodeMaxWidthPx: 140,
    compactText: true,
    spaciousDetail: false,
  },
  roll_38x25: {
    id: 'roll_38x25',
    label: 'Small Roll (38mm × 25mm / 1.5" × 1")',
    shortName: '38×25 mm',
    widthMm: 38,
    heightMm: 25,
    barcodeHeight: 22,
    barcodeWidthMod: 0.9,
    barcodeMaxWidthPx: 132,
    compactText: true,
    spaciousDetail: false,
  },
  garment_50x38: {
    id: 'garment_50x38',
    label: 'Garment Tag (50mm × 38mm / 2" × 1.5")',
    shortName: '50×38 mm',
    widthMm: 50,
    heightMm: 38,
    barcodeHeight: 28,
    barcodeWidthMod: 1.1,
    barcodeMaxWidthPx: 174,
    compactText: false,
    spaciousDetail: true,
  },
  garment_hangtag_40x60: {
    id: 'garment_hangtag_40x60',
    label: 'Vertical Hang-Tag (40mm × 60mm)',
    shortName: '40×60 mm',
    widthMm: 40,
    heightMm: 60,
    barcodeHeight: 32,
    barcodeWidthMod: 1.05,
    barcodeMaxWidthPx: 136,
    compactText: false,
    spaciousDetail: true,
    isHangTag: true,
  },
  shoebox_75x50: {
    id: 'shoebox_75x50',
    label: 'Shoebox Label (75mm × 50mm / 3" × 2")',
    shortName: '75×50 mm',
    widthMm: 75,
    heightMm: 50,
    barcodeHeight: 36,
    barcodeWidthMod: 1.25,
    barcodeMaxWidthPx: 260,
    compactText: false,
    spaciousDetail: true,
    isShoeboxLarge: true,
  },
};

export const PAPER_DIMENSIONS_MM: Record<
  SheetPaperSize,
  { widthMm: number; heightMm: number; marginTB: number; marginLR: number; label: string }
> = {
  A4: { widthMm: 210, heightMm: 297, marginTB: 6, marginLR: 4, label: 'A4 (210 × 297 mm)' },
  A5: { widthMm: 148, heightMm: 210, marginTB: 5, marginLR: 4, label: 'A5 (148 × 210 mm)' },
  Letter: { widthMm: 215.9, heightMm: 279.4, marginTB: 6, marginLR: 4, label: 'Letter (215.9 × 279.4 mm)' },
  Legal: { widthMm: 215.9, heightMm: 355.6, marginTB: 6, marginLR: 4, label: 'Legal (215.9 × 355.6 mm)' },
};

export interface SheetLayoutMetrics {
  paperWidthMm: number;
  paperHeightMm: number;
  marginTB: number;
  marginLR: number;
  cols: number;
  rows: number;
  perSheet: number;
  gapXMm: number;
  gapYMm: number;
  totalRequested: number;
  startSlot: number;
  totalPages: number;
  sticker: StickerPhysicalSpec;
}

export function normalizeLayoutKey(layout: BarcodePrintLayout): Exclude<BarcodePrintLayout, 'a4_sheet'> {
  return layout === 'a4_sheet' ? 'a4_40_up' : layout;
}

export function getDefaultPrintJobConfig(layoutInput: BarcodePrintLayout = 'a4_40_up'): BarcodePrintJobConfig {
  const layout = normalizeLayoutKey(layoutInput);
  const isSheetDefault = layout === 'a4_40_up' || layout === 'a4_24_up';
  return {
    printerMode: isSheetDefault ? 'sheet' : 'thermal_roll',
    stickerLayout: layout,
    paperSize: 'A4',
    orientation: 'portrait',
    startSlot: 1,
    rollColumns: 1,
  };
}

export function computeSheetLayoutMetrics(
  config: BarcodePrintJobConfig,
  totalRequestedLabels: number
): SheetLayoutMetrics {
  const normalizedLayout = normalizeLayoutKey(config.stickerLayout);
  const sticker = STICKER_SPECS[normalizedLayout];
  const paper = PAPER_DIMENSIONS_MM[config.paperSize] || PAPER_DIMENSIONS_MM.A4;
  const paperWidthMm = config.orientation === 'landscape' ? paper.heightMm : paper.widthMm;
  const paperHeightMm = config.orientation === 'landscape' ? paper.widthMm : paper.heightMm;

  let cols = 1;
  let rows = 1;
  let gapXMm = 2;
  let gapYMm = 1.8;

  if (config.printerMode === 'thermal_roll') {
    cols = config.rollColumns === 2 && sticker.widthMm <= 52 ? 2 : 1;
    rows = 1;
    gapXMm = cols === 2 ? 2 : 0;
    gapYMm = 0;
    const perSheet = cols;
    const totalPages = Math.max(1, Math.ceil(totalRequestedLabels / perSheet));
    return {
      paperWidthMm: cols === 2 ? sticker.widthMm * 2 + gapXMm : sticker.widthMm,
      paperHeightMm: sticker.heightMm,
      marginTB: 0,
      marginLR: 0,
      cols,
      rows,
      perSheet,
      gapXMm,
      gapYMm,
      totalRequested: totalRequestedLabels,
      startSlot: 1,
      totalPages,
      sticker,
    };
  }

  // Exact backward-compatible geometry for existing A4 40-up and 24-up Portrait templates
  if (config.paperSize === 'A4' && config.orientation === 'portrait' && normalizedLayout === 'a4_40_up') {
    cols = 4;
    rows = 10;
    gapXMm = 1.5;
    gapYMm = 1.5;
  } else if (config.paperSize === 'A4' && config.orientation === 'portrait' && normalizedLayout === 'a4_24_up') {
    cols = 3;
    rows = 8;
    gapXMm = 3;
    gapYMm = 2;
  } else {
    const usableW = paperWidthMm - paper.marginLR * 2;
    const usableH = paperHeightMm - paper.marginTB * 2;
    cols = Math.max(1, Math.floor((usableW + gapXMm) / (sticker.widthMm + gapXMm)));
    rows = Math.max(1, Math.floor((usableH + gapYMm) / (sticker.heightMm + gapYMm)));
  }

  const perSheet = cols * rows;
  const safeStartSlot = Math.max(1, Math.min(perSheet, Math.floor(Number(config.startSlot) || 1)));
  const totalSlotsNeeded = (safeStartSlot - 1) + Math.max(0, totalRequestedLabels);
  const totalPages = Math.max(1, Math.ceil(totalSlotsNeeded / perSheet));

  return {
    paperWidthMm,
    paperHeightMm,
    marginTB: paper.marginTB,
    marginLR: paper.marginLR,
    cols,
    rows,
    perSheet,
    gapXMm,
    gapYMm,
    totalRequested: totalRequestedLabels,
    startSlot: safeStartSlot,
    totalPages,
    sticker,
  };
}

export function flattenBarcodeLabels(labels: BarcodeLabelData[]): BarcodeLabelData[] {
  const flattened: BarcodeLabelData[] = [];
  for (const item of labels) {
    const qty = Math.max(1, Math.min(500, Number(item.count) || 1));
    for (let i = 0; i < qty; i++) {
      flattened.push(item);
    }
  }
  return flattened;
}

/**
 * Generates the exact printable HTML document for both Print Execution and On-Screen Preview Studio.
 * Preserves every sticker's exact physical millimeter width & height untouched.
 */
export function generateBarcodeLabelsHtml(
  labels: BarcodeLabelData[],
  configInput: BarcodePrintJobConfig | BarcodePrintLayout = 'a4_40_up',
  options: { previewMode?: boolean } = {}
): string {
  const config: BarcodePrintJobConfig =
    typeof configInput === 'string'
      ? getDefaultPrintJobConfig(configInput)
      : configInput;
  const flattened = flattenBarcodeLabels(labels);
  const metrics = computeSheetLayoutMetrics(config, flattened.length);
  const { sticker } = metrics;
  const isPreview = Boolean(options.previewMode);

  const isRoll = config.printerMode === 'thermal_roll';
  const isRoll2Up = isRoll && metrics.cols === 2;
  const isCompactText = sticker.compactText;
  const isSpacious = sticker.spaciousDetail;
  const isHangTag = Boolean(sticker.isHangTag);
  const isShoeboxLarge = Boolean(sticker.isShoeboxLarge);

  const escHtml = (val: any) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const renderLabelInner = (item: BarcodeLabelData): string => {
    const curr = escHtml(item.currencySymbol || '₹');
    const cm = item.clothesMeta;
    const sm = item.shoesMeta;
    const isStructuredRetail = Boolean(cm || sm);
    const compactBarcodeH = isStructuredRetail
      ? (isShoeboxLarge ? 32 : isHangTag ? 28 : sticker.id === 'garment_50x38' || sticker.id === 'a4_24_up' ? 24 : isCompactText ? 16 : 19)
      : sticker.barcodeHeight;
    const svg = generateBarcodeSvg(item.barcode, {
      height: compactBarcodeH,
      moduleWidth: sticker.barcodeWidthMod,
      maxWidth: sticker.barcodeMaxWidthPx,
      showText: true,
      fontSize: isCompactText ? 7.5 : (isShoeboxLarge ? 9.5 : (isSpacious ? 8.5 : 8)),
      color: '#000000',
    });
    const hasDiscount = Number(item.mrp || 0) > Number(item.retailPrice || 0);

    if (cm || sm) {
      const metaSource = cm || sm!;
      const deptCategory = cm ? (cm.category || cm.variantLabel) : (sm!.category || sm!.typeLabel);
      const deptLabel = `${metaSource.genderCode} • ${deptCategory.toUpperCase()}`;
      const specDetailLine = cm
        ? [cm.fitOrStyle, cm.material].filter(Boolean).join(' • ')
        : [sm!.styleOrClosure, sm!.material].filter(Boolean).join(' • ');
      const defaultSys = cm ? 'IN' : 'UK';
      const sizeDisplay = metaSource.sizeSystem && metaSource.sizeSystem !== defaultSys
        ? `${metaSource.sizeCode} (${metaSource.sizeSystem})`
        : metaSource.sizeCode;
      const showDetailLine = isShoeboxLarge || isHangTag || isSpacious;
      const footerLeft = sm
        ? (showDetailLine ? `1 Pair • ${sm.equivalentSizes ? sm.equivalentSizes.split('|').slice(0, 2).join('|').trim() : 'Incl. all taxes'}` : 'Net Qty: 1 Pair')
        : (showDetailLine && metaSource.equivalentSizes ? metaSource.equivalentSizes.split('|').slice(0, 2).join('|').trim() : 'Incl. of all taxes');
      return `
        <div class="barcode-label">
          ${isHangTag ? '<div class="hangtag-hole"></div>' : ''}
          <div class="garment-header-row">
            <span class="company-title" style="text-align:left;max-width:65%;">${escHtml(metaSource.brandPrefix ? `${metaSource.brandPrefix} | ${item.companyName || 'STORE'}` : (item.companyName || 'STORE'))}</span>
            <span class="garment-dept-pill">${escHtml(deptLabel)}</span>
          </div>
          <div class="product-title">${escHtml(item.productName)}</div>
          ${showDetailLine && specDetailLine ? `<div class="garment-fabric-line">${escHtml(specDetailLine)}</div>` : ''}
          <div class="garment-spec-strip">
            <span class="garment-size-box">SIZE: ${escHtml(sizeDisplay)}</span>
            <span class="garment-color-box">COLOR: ${escHtml(metaSource.colorLabel)}</span>
          </div>
          <div class="barcode-img">${svg}</div>
          <div class="price-row">
            <span class="mrp-strike">MRP: ${curr}${Number(item.mrp || 0).toFixed(2)}</span>
            <span class="retail-highlight">OUR: ${curr}${Number(item.retailPrice || 0).toFixed(2)}</span>
          </div>
          <div class="meta-row">
            <span>${escHtml(footerLeft)}</span>
            <span>${hasDiscount ? `SAVE ${curr}${(Number(item.mrp || 0) - Number(item.retailPrice || 0)).toFixed(0)}` : ''}</span>
          </div>
        </div>
      `;
    }

    return `
      <div class="barcode-label">
        <div class="company-title">${escHtml(item.companyName || 'STORE')}</div>
        <div class="product-title">${escHtml(item.productName)}</div>
        <div class="barcode-img">${svg}</div>
        <div class="price-row">
          <span class="mrp-strike">MRP: ${curr}${Number(item.mrp || 0).toFixed(2)}</span>
          <span class="retail-highlight">OUR: ${curr}${Number(item.retailPrice || 0).toFixed(2)}</span>
        </div>
        <div class="meta-row">
          <span>${item.expiryDate ? 'EXP: ' + escHtml(item.expiryDate) : 'Incl. all taxes'}</span>
          <span>${hasDiscount ? `SAVE ${curr}${(Number(item.mrp || 0) - Number(item.retailPrice || 0)).toFixed(0)}` : ''}</span>
        </div>
      </div>
    `;
  };

  let bodyMarkup = '';
  let pageCss = '';
  let containerCss = '';
  let labelCss = '';

  const labelPadCss = isShoeboxLarge
    ? '2mm 2.5mm'
    : isHangTag
    ? '1.8mm 2mm'
    : isSpacious
    ? '1.4mm 1.8mm'
    : isCompactText
    ? '0.8mm 1mm'
    : '0.8mm 1.2mm';

  if (isRoll) {
    const rollW = metrics.paperWidthMm;
    const rollH = metrics.paperHeightMm;
    pageCss = `
      @page {
        size: ${rollW}mm ${rollH}mm;
        margin: 0mm !important;
      }
    `;
    containerCss = `
      display: block;
      width: ${rollW}mm;
      margin: 0 auto;
      padding: 0;
    `;
    labelCss = `
      width: ${sticker.widthMm}mm;
      height: ${sticker.heightMm}mm;
      max-height: ${sticker.heightMm}mm;
      padding: ${labelPadCss};
      border: ${isPreview ? '0.6pt dashed #64748b' : 'none'};
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      background: #ffffff;
      box-sizing: border-box;
    `;

    if (isRoll2Up) {
      const pairs: BarcodeLabelData[][] = [];
      for (let i = 0; i < flattened.length; i += 2) {
        pairs.push(flattened.slice(i, i + 2));
      }
      bodyMarkup = `<div class="labels-container">${pairs
        .map((pair, idx) => {
          const isLast = idx === pairs.length - 1;
          return `<div class="roll-row ${isLast ? 'last-page' : ''}">${pair.map(renderLabelInner).join('')}</div>`;
        })
        .join('')}</div>`;
    } else {
      bodyMarkup = `<div class="labels-container">${flattened
        .map((item, idx) => {
          const isLast = idx === flattened.length - 1;
          return `<div class="roll-single ${isLast ? 'last-page' : ''}">${renderLabelInner(item)}</div>`;
        })
        .join('')}</div>`;
    }
  } else {
    // Sheet Paper Mode (A4 / A5 / Letter / Legal, Portrait / Landscape)
    pageCss = `
      @page {
        size: ${config.paperSize} ${config.orientation};
        margin: ${metrics.marginTB}mm ${metrics.marginLR}mm !important;
      }
    `;
    containerCss = `
      display: grid;
      grid-template-columns: repeat(${metrics.cols}, ${sticker.widthMm}mm);
      grid-auto-rows: ${sticker.heightMm}mm;
      gap: ${metrics.gapYMm}mm ${metrics.gapXMm}mm;
      justify-content: center;
      align-content: start;
      width: 100%;
      margin: 0 auto;
      padding: 0;
    `;
    labelCss = `
      width: ${sticker.widthMm}mm;
      height: ${sticker.heightMm}mm;
      max-height: ${sticker.heightMm}mm;
      padding: ${labelPadCss};
      border: 0.5pt dashed #cbd5e1;
      page-break-inside: avoid;
      break-inside: avoid;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      background: #ffffff;
      box-sizing: border-box;
    `;

    // Build slot stream including blank skipped slots on Page 1
    const slots: Array<BarcodeLabelData | null> = [];
    for (let s = 1; s < metrics.startSlot; s++) slots.push(null);
    for (const item of flattened) slots.push(item);

    const pagesHtml: string[] = [];
    for (let p = 0; p < metrics.totalPages; p++) {
      const slice = slots.slice(p * metrics.perSheet, (p + 1) * metrics.perSheet);
      const isLast = p === metrics.totalPages - 1;
      const pageCells = slice
        .map(slotItem =>
          slotItem
            ? renderLabelInner(slotItem)
            : `<div class="barcode-slot-empty">${isPreview ? 'SKIPPED' : ''}</div>`
        )
        .join('');

      if (isPreview) {
        pagesHtml.push(`
          <div class="preview-page-wrap">
            <div class="preview-page-badge">Page ${p + 1} of ${metrics.totalPages} • ${config.paperSize} ${config.orientation.toUpperCase()} (${metrics.cols} × ${metrics.rows} = ${metrics.perSheet}/sheet)</div>
            <div class="preview-sheet" style="width:${metrics.paperWidthMm}mm;min-height:${metrics.paperHeightMm}mm;padding:${metrics.marginTB}mm ${metrics.marginLR}mm;">
              <div class="labels-container">${pageCells}</div>
            </div>
          </div>
        `);
      } else {
        pagesHtml.push(`
          <div class="sheet-page ${isLast ? 'last-page' : ''}">
            <div class="labels-container">${pageCells}</div>
          </div>
        `);
      }
    }
    bodyMarkup = pagesHtml.join('');
  }

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title></title>
  <style>
    ${pageCss}
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      margin: 0 !important;
      padding: ${isPreview ? '12px' : '0'} !important;
      background: ${isPreview ? '#e2e8f0' : '#ffffff'};
      color: #000000;
      font-family: Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .preview-page-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin-bottom: 18px;
    }
    .preview-page-badge {
      font-size: 11px;
      font-weight: 800;
      color: #1e293b;
      background: #cbd5e1;
      padding: 4px 12px;
      border-radius: 999px;
      margin-bottom: 8px;
    }
    .preview-sheet {
      background: #ffffff;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.2);
      border: 1px solid #94a3b8;
      box-sizing: border-box;
    }
    .sheet-page {
      page-break-after: always;
      break-after: page;
    }
    .sheet-page.last-page {
      page-break-after: avoid !important;
      break-after: avoid !important;
    }
    .roll-single {
      page-break-after: always;
      break-after: page;
      ${isPreview ? 'margin: 0 auto 10px auto; display: flex; justify-content: center; box-shadow: 0 4px 10px rgba(15,23,42,0.18);' : ''}
    }
    .roll-row {
      display: grid;
      grid-template-columns: repeat(2, ${sticker.widthMm}mm);
      gap: 0 ${metrics.gapXMm}mm;
      page-break-after: always;
      break-after: page;
      ${isPreview ? 'margin: 0 auto 10px auto; justify-content: center; background: #fff; box-shadow: 0 4px 10px rgba(15,23,42,0.18);' : ''}
    }
    .roll-single.last-page,
    .roll-row.last-page {
      page-break-after: avoid !important;
      break-after: avoid !important;
    }
    .labels-container {
      ${containerCss}
    }
    .barcode-label {
      ${labelCss}
    }
    .barcode-slot-empty {
      width: ${sticker.widthMm}mm;
      height: ${sticker.heightMm}mm;
      border: ${isPreview ? '0.5pt dotted #e2e8f0' : 'none'};
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 7pt;
      font-weight: 700;
      color: #cbd5e1;
      box-sizing: border-box;
    }
    .company-title {
      font-size: ${isCompactText ? '6pt' : '7pt'};
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.2px;
      line-height: 1.1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      text-align: center;
    }
    .product-title {
      font-size: ${isCompactText ? '6.5pt' : (isSpacious ? '8pt' : '7.5pt')};
      font-weight: 900;
      color: #000000;
      line-height: 1.1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      text-align: center;
    }
    .barcode-img {
      max-width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0.3mm 0;
    }
    .barcode-img svg {
      max-width: 100%;
      height: auto;
    }
    .price-row {
      display: flex;
      justify-content: space-between;
      width: 100%;
      font-size: ${isCompactText ? '6pt' : (isShoeboxLarge ? '8.5pt' : (isSpacious ? '7.5pt' : '6.5pt'))};
      font-weight: bold;
      line-height: 1.1;
      border-top: 0.5px solid #000000;
      padding-top: 0.3mm;
    }
    .mrp-strike {
      color: #333333;
    }
    .retail-highlight {
      font-size: ${isCompactText ? '6.5pt' : (isShoeboxLarge ? '9.5pt' : (isSpacious ? '8.5pt' : '7.5pt'))};
      font-weight: 900;
      color: #000000;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      width: 100%;
      font-size: ${isCompactText ? '5pt' : (isShoeboxLarge ? '6.5pt' : '5.5pt')};
      color: #333333;
      line-height: 1;
      font-weight: 600;
    }
    .hangtag-hole {
      width: 3.2mm;
      height: 3.2mm;
      border: 0.6pt solid #475569;
      border-radius: 50%;
      margin-bottom: 0.8mm;
      flex-shrink: 0;
    }
    .garment-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      border-bottom: 0.6pt solid #000000;
      padding-bottom: 0.4mm;
    }
    .garment-dept-pill {
      font-size: ${isCompactText ? '5pt' : (isShoeboxLarge ? '6.5pt' : '5.5pt')};
      font-weight: 900;
      background: #000000;
      color: #ffffff;
      padding: 0.2mm 1mm;
      border-radius: 1.5px;
      text-transform: uppercase;
    }
    .garment-spec-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      gap: 1mm;
      margin: 0.3mm 0;
    }
    .garment-size-box {
      border: 0.75pt solid #000000;
      padding: 0.2mm 1.2mm;
      font-size: ${isCompactText ? '5.8pt' : (isShoeboxLarge ? '8pt' : (isSpacious ? '7pt' : '6pt'))};
      font-weight: 900;
      white-space: nowrap;
    }
    .garment-color-box {
      font-size: ${isCompactText ? '5.5pt' : (isShoeboxLarge ? '7.5pt' : (isSpacious ? '6.5pt' : '5.8pt'))};
      font-weight: 800;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .garment-fabric-line {
      font-size: ${isCompactText ? '5pt' : (isShoeboxLarge ? '6.8pt' : '5.8pt')};
      font-weight: 700;
      color: #1e293b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      text-align: center;
    }
  </style>
</head>
<body>
  ${bodyMarkup}
</body>
</html>
`;
}

/**
 * Triggers OS print for pre-generated barcode label HTML using an invisible iframe
 * (eliminating "about:blank", browser date/time, and URL footers).
 */
export function printBarcodeHtml(html: string) {
  if (typeof window === 'undefined') return;
  try {
    let printFrame = document.getElementById('barcode-silent-print-frame') as HTMLIFrameElement;
    if (!printFrame) {
      printFrame = document.createElement('iframe');
      printFrame.id = 'barcode-silent-print-frame';
      printFrame.style.position = 'fixed';
      printFrame.style.right = '0';
      printFrame.style.bottom = '0';
      printFrame.style.width = '0';
      printFrame.style.height = '0';
      printFrame.style.border = '0';
      printFrame.style.visibility = 'hidden';
      document.body.appendChild(printFrame);
    }

    const frameDoc = printFrame.contentWindow?.document || printFrame.contentDocument;
    if (frameDoc) {
      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();

      setTimeout(() => {
        try {
          printFrame.contentWindow?.focus();
          printFrame.contentWindow?.print();
        } catch (printErr) {
          console.warn("Iframe print error, falling back to popup:", printErr);
          fallbackWindowPrint(html);
        }
      }, 350);
      return;
    }
  } catch (err) {
    console.warn("Could not use iframe printing:", err);
  }

  fallbackWindowPrint(html);
}

/**
 * Backward-compatible print entry point (supports legacy BarcodePrintLayout or full BarcodePrintJobConfig).
 */
export function printBarcodeLabels(
  labels: BarcodeLabelData[],
  layoutOrConfig: BarcodePrintLayout | BarcodePrintJobConfig = 'a4_40_up'
) {
  if (typeof window === 'undefined') return;
  const flattened = flattenBarcodeLabels(labels);
  if (flattened.length === 0) {
    alert('No items to print!');
    return;
  }
  const html = generateBarcodeLabelsHtml(labels, layoutOrConfig, { previewMode: false });
  printBarcodeHtml(html);
}

function fallbackWindowPrint(html: string) {
  const printWindow = window.open('', '_blank', 'width=800,height=600');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 350);
  }
}
