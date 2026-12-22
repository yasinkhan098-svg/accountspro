import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import {
  ClothesMeta,
  GARMENT_COLOR_OPTIONS,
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
} from './clothesCatalog';

function triggerBlobDownload(blob: Blob, filename: string) {
  if (typeof window === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates and downloads a 3-sheet styled Excel (.xlsx) workbook:
 * 1) SKU_Upload_Template (pre-filled combination rows ready to edit & import)
 * 2) Size_Conversion_Chart (IN / US / UK / EU)
 * 3) Garment_Checklist (Men / Women / Kids category checklist)
 */
export async function exportGarmentCatalogToXlsx(
  rows: GarmentTemplateRow[] = GARMENT_SAMPLE_ROWS,
  companyName = 'LedgerX Store',
  filename = 'LedgerX_Clothes_SKU_Template.xlsx'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LedgerX ERP';
  wb.created = new Date();

  // Sheet 1: SKU Upload Catalog
  const ws = wb.addWorksheet('SKU_Upload_Template', {
    views: [{ state: 'frozen', ySplit: 2 }],
  });

  ws.mergeCells('A1:Q1');
  const titleCell = ws.getCell('A1');
  titleCell.value = `${companyName.toUpperCase()} — GARMENT SKU, BARCODE & PRICING SHEET (FORMAT: [BRAND-]GENDER-VARIANT-COLOR-SIZE)`;
  titleCell.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F3C64' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 26;

  const headers = [
    'SKU_Code',
    'Brand_Prefix',
    'Gender',
    'Category',
    'Variant',
    'Color',
    'Size',
    'Size_System',
    'Equivalent_Sizes',
    'Fit_or_Style',
    'Material',
    'Product_Name',
    'Purchase_Price',
    'MRP',
    'Retail_Sale_Price',
    'Opening_Stock',
    'GST_Rate',
  ];
  const headerRow = ws.addRow(headers);
  headerRow.height = 22;
  headerRow.eachCell(cell => {
    cell.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF93C5FD' } },
      bottom: { style: 'medium', color: { argb: 'FF2563EB' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const targetRows = rows.length > 0 ? rows : GARMENT_SAMPLE_ROWS;
  targetRows.forEach((r, idx) => {
    const row = ws.addRow([
      r.skuCode,
      r.brandPrefix || '',
      r.genderLabel || r.genderCode,
      r.category,
      r.variantLabel || r.variantCode,
      r.colorLabel || r.colorCode,
      r.sizeCode,
      r.sizeSystem || 'IN',
      r.equivalentSizes || '',
      r.fitOrStyle || '',
      r.material || '',
      r.productName || `${r.genderLabel} ${r.colorLabel} ${r.variantLabel} (${r.sizeCode})`,
      Number(r.purchasePrice) || 0,
      Number(r.mrp) || 0,
      Number(r.retailSalePrice) || 0,
      Number(r.openingStock) || 0,
      Number(r.gstRate) || 5,
    ]);
    row.height = 19;
    row.eachCell((cell, colNumber) => {
      cell.font = { size: 10, bold: colNumber === 1 };
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
      if (colNumber >= 13 && colNumber <= 17) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });
  });

  const colWidths = [22, 13, 10, 14, 18, 15, 9, 12, 34, 14, 14, 34, 14, 11, 16, 14, 10];
  colWidths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  // Sheet 2: Regional Size Conversion Chart
  const wsSizes = wb.addWorksheet('Size_Conversion_Chart');
  const sHeader = wsSizes.addRow(['Size_Code', 'Segment', 'India (IN)', 'US Size', 'UK Size', 'EU Size']);
  sHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sHeader.eachCell(c => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0369A1' } };
  });
  REGIONAL_SIZE_CONVERSION_CHART.forEach(entry => {
    wsSizes.addRow([entry.sizeCode, entry.category, entry.IN, entry.US, entry.UK, entry.EU]);
  });
  [14, 24, 16, 16, 16, 16].forEach((w, i) => (wsSizes.getColumn(i + 1).width = w));

  // Sheet 3: Men / Women / Kids Checklist
  const wsCheck = wb.addWorksheet('Garment_Checklist');
  const cHeader = wsCheck.addRow(['Department', 'Category', 'Inventory / Wardrobe Checklist Items']);
  cHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  cHeader.eachCell(c => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
  });
  GARMENT_WARDROBE_CHECKLIST.forEach(g => {
    wsCheck.addRow([g.gender, g.section, g.items]);
  });
  [14, 16, 70].forEach((w, i) => (wsCheck.getColumn(i + 1).width = w));

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename);
}

/**
 * Generates and downloads a clean CSV file compatible with Excel & Google Sheets.
 */
export function exportGarmentCatalogToCsv(
  rows: GarmentTemplateRow[] = GARMENT_SAMPLE_ROWS,
  filename = 'LedgerX_Clothes_SKU_Template.csv'
): void {
  const esc = (v: any) => {
    const s = String(v ?? '');
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const headers = [
    'SKU_Code',
    'Brand_Prefix',
    'Gender',
    'Category',
    'Variant',
    'Color',
    'Size',
    'Size_System',
    'Equivalent_Sizes',
    'Fit_or_Style',
    'Material',
    'Product_Name',
    'Purchase_Price',
    'MRP',
    'Retail_Sale_Price',
    'Opening_Stock',
    'GST_Rate',
  ];

  const lines = [headers.join(',')];
  const targetRows = rows.length > 0 ? rows : GARMENT_SAMPLE_ROWS;
  for (const r of targetRows) {
    lines.push(
      [
        r.skuCode,
        r.brandPrefix || '',
        r.genderLabel || r.genderCode,
        r.category,
        r.variantLabel || r.variantCode,
        r.colorLabel || r.colorCode,
        r.sizeCode,
        r.sizeSystem || 'IN',
        r.equivalentSizes || '',
        r.fitOrStyle || '',
        r.material || '',
        r.productName || `${r.genderLabel} ${r.colorLabel} ${r.variantLabel} (${r.sizeCode})`,
        Number(r.purchasePrice) || 0,
        Number(r.mrp) || 0,
        Number(r.retailSalePrice) || 0,
        Number(r.openingStock) || 0,
        Number(r.gstRate) || 5,
      ]
        .map(esc)
        .join(',')
    );
  }

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
}

export interface ParsedGarmentImportRow {
  skuCode: string;
  productName: string;
  clothesMeta: ClothesMeta;
  purchasePrice: number;
  mrp: number;
  retailSalePrice: number;
  openingStock: number;
  gstRate: number;
}

/**
 * Parses an uploaded .xlsx, .xls, or .csv sheet into validated Garment rows.
 * Supports both simple 8-column CSV (SKU_Code,Gender,Category,Variant,Color,Size,Fit_or_Style,Material)
 * and full 17-column LedgerX template.
 */
export async function parseGarmentSpreadsheetFile(file: File): Promise<ParsedGarmentImportRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });

  // Locate header row (contains SKU_Code or Variant)
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(5, rawMatrix.length); i++) {
    const rowStr = rawMatrix[i].map((c: any) => String(c || '').toLowerCase()).join('|');
    if (rowStr.includes('sku') || (rowStr.includes('gender') && rowStr.includes('variant'))) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = (rawMatrix[headerRowIdx] || []).map((h: any) =>
    String(h || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
  );

  const colIndex = (candidates: string[]) =>
    headers.findIndex((h: string) => candidates.some(c => h === c || h.includes(c)));

  const idxSku = colIndex(['sku_code', 'sku']);
  const idxBrand = colIndex(['brand_prefix', 'brand']);
  const idxGender = colIndex(['gender']);
  const idxCategory = colIndex(['category']);
  const idxVariant = colIndex(['variant']);
  const idxColor = colIndex(['color', 'colour']);
  const idxSize = colIndex(['size']);
  const idxSizeSys = colIndex(['size_system']);
  const idxFit = colIndex(['fit_or_style', 'fit', 'style']);
  const idxMaterial = colIndex(['material', 'fabric']);
  const idxName = colIndex(['product_name', 'item_name', 'name']);
  const idxPurchase = colIndex(['purchase_price', 'cost']);
  const idxMrp = colIndex(['mrp']);
  const idxSale = colIndex(['retail_sale_price', 'sale_price', 'price']);
  const idxStock = colIndex(['opening_stock', 'stock', 'qty']);
  const idxGst = colIndex(['gst_rate', 'gst', 'tax']);

  const parsed: ParsedGarmentImportRow[] = [];

  for (let r = headerRowIdx + 1; r < rawMatrix.length; r++) {
    const row = rawMatrix[r];
    if (!Array.isArray(row) || row.every(cell => !String(cell ?? '').trim())) continue;

    const getCell = (idx: number) => (idx >= 0 ? String(row[idx] ?? '').trim() : '');
    const getNum = (idx: number, def = 0) => {
      if (idx < 0) return def;
      const n = parseFloat(String(row[idx] ?? '').replace(/[^0-9.-]/g, ''));
      return Number.isFinite(n) ? n : def;
    };

    const rawSku = getCell(idxSku).toUpperCase();
    const rawBrand = getCell(idxBrand);
    const rawGender = getCell(idxGender);
    const rawCategory = getCell(idxCategory);
    const rawVariant = getCell(idxVariant);
    const rawColor = getCell(idxColor);
    const rawSize = getCell(idxSize);
    const rawSizeSys = (getCell(idxSizeSys).toUpperCase() || 'IN') as SizeSystem;
    const rawFit = getCell(idxFit);
    const rawMaterial = getCell(idxMaterial);

    // Resolve codes cleanly
    const genderMatch = GENDER_OPTIONS.find(
      g => g.code === rawGender.toUpperCase() || g.label.toLowerCase() === rawGender.toLowerCase()
    );
    const skuParts = rawSku ? rawSku.split('-') : [];
    const skuHasBrand = skuParts.length >= 5;
    const skuGenderToken = skuParts.length >= 4 ? skuParts[skuHasBrand ? 1 : 0] : '';
    const skuVariantToken = skuParts.length >= 4 ? skuParts[skuHasBrand ? 2 : 1] : '';
    const skuColorToken = skuParts.length >= 4 ? skuParts[skuHasBrand ? 3 : 2] : '';
    const skuSizeToken = skuParts.length >= 4 ? skuParts[skuHasBrand ? 4 : 3] : '';

    const genderCode: GenderCode =
      genderMatch?.code ||
      (GENDER_OPTIONS.find(g => g.code === skuGenderToken)?.code || 'UNI');

    const variantMatch = GARMENT_VARIANT_OPTIONS.find(
      v =>
        v.code === rawVariant.toUpperCase() ||
        v.label.toLowerCase().includes(rawVariant.toLowerCase()) ||
        (rawVariant && v.label.toLowerCase().split('/')[0].trim() === rawVariant.toLowerCase()) ||
        v.code === skuVariantToken
    );

    const colorMatch = GARMENT_COLOR_OPTIONS.find(
      c =>
        c.code === rawColor.toUpperCase() ||
        c.label.toLowerCase().includes(rawColor.toLowerCase()) ||
        c.code === skuColorToken
    );

    const sizeMatch = GARMENT_SIZE_OPTIONS.find(
      s =>
        s.code === rawSize.toUpperCase() ||
        s.label.toLowerCase() === rawSize.toLowerCase() ||
        s.code === skuSizeToken
    );

    const clothesMeta = buildClothesMeta({
      brandPrefix: rawBrand || (skuHasBrand ? skuParts[0] : ''),
      genderCode,
      variantCode: variantMatch?.code || skuVariantToken || 'TSH',
      colorCode: colorMatch?.code || skuColorToken || rawColor.slice(0, 3) || 'BLK',
      colorLabel: rawColor || colorMatch?.label,
      sizeCode: sizeMatch?.code || skuSizeToken || rawSize || 'M',
      sizeSystem: ['IN', 'US', 'UK', 'EU'].includes(rawSizeSys) ? rawSizeSys : 'IN',
      fitOrStyle: rawFit,
      material: rawMaterial,
      category: rawCategory || variantMatch?.category,
    });

    if (rawSku) {
      clothesMeta.skuCode = rawSku;
    }

    const defaultName = `${clothesMeta.genderLabel}'s ${clothesMeta.colorLabel} ${
      rawVariant || clothesMeta.variantLabel
    } (${clothesMeta.sizeCode})`;
    const productName = getCell(idxName) || defaultName;
    const purchasePrice = Math.max(0, getNum(idxPurchase, 0));
    const mrp = Math.max(0, getNum(idxMrp, 0));
    const retailSalePrice = Math.max(0, getNum(idxSale, mrp));
    const openingStock = Math.max(0, getNum(idxStock, 0));
    const gstRate = Math.max(0, getNum(idxGst, 5));

    parsed.push({
      skuCode: clothesMeta.skuCode,
      productName,
      clothesMeta,
      purchasePrice,
      mrp,
      retailSalePrice,
      openingStock,
      gstRate,
    });
  }

  return parsed;
}
