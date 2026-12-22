import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import type { GenderCode } from './clothesCatalog';
import {
  FOOTWEAR_COLOR_OPTIONS,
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
} from './shoesCatalog';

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
 * Exports 3-Sheet styled Excel (.xlsx) workbook for Footwear SKU Catalog:
 * 1) SKU_Upload_Template
 * 2) Shoe_Size_Conversion_Chart (UK / IN / US / EU / CM)
 * 3) Shoe_Rack_Checklist (Men / Women / Kids)
 */
export async function exportShoesCatalogToXlsx(
  rows: ShoeTemplateRow[] = SHOE_SAMPLE_ROWS,
  companyName = 'LedgerX Store',
  filename = 'LedgerX_Shoes_SKU_Template.xlsx'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LedgerX ERP';
  wb.created = new Date();

  const ws = wb.addWorksheet('SKU_Upload_Template', {
    views: [{ state: 'frozen', ySplit: 2 }],
  });

  ws.mergeCells('A1:Q1');
  const titleCell = ws.getCell('A1');
  titleCell.value = `${companyName.toUpperCase()} — FOOTWEAR / SHOES SKU, BOX TAG & PRICING SHEET ([BRAND-]GENDER-TYPE-COLOR-SIZE)`;
  titleCell.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4C1D95' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 26;

  const headers = [
    'SKU_Code',
    'Brand_Prefix',
    'Gender',
    'Category',
    'Variant',
    'Color',
    'Size_UK',
    'Size_System',
    'Equivalent_Sizes',
    'Style_or_Closure',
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
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDE9FE' } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFC4B5FD' } },
      bottom: { style: 'medium', color: { argb: 'FF6D28D9' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const targetRows = rows.length > 0 ? rows : SHOE_SAMPLE_ROWS;
  targetRows.forEach((r, idx) => {
    const row = ws.addRow([
      r.skuCode,
      r.brandPrefix || '',
      r.genderLabel || r.genderCode,
      r.category,
      r.typeLabel || r.typeCode,
      r.colorLabel || r.colorCode,
      r.sizeCode,
      r.sizeSystem || 'UK',
      r.equivalentSizes || '',
      r.styleOrClosure || '',
      r.material || '',
      r.productName || `${r.genderLabel} ${r.colorLabel} ${r.typeLabel} (${r.sizeCode})`,
      Number(r.purchasePrice) || 0,
      Number(r.mrp) || 0,
      Number(r.retailSalePrice) || 0,
      Number(r.openingStock) || 0,
      Number(r.gstRate) || 12,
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

  const colWidths = [22, 13, 10, 14, 20, 15, 10, 11, 34, 18, 20, 38, 14, 11, 16, 14, 10];
  colWidths.forEach((w, i) => (ws.getColumn(i + 1).width = w));

  // Sheet 2: Shoe Size Conversion Chart
  const wsSizes = wb.addWorksheet('Shoe_Size_Conversion_Chart');
  const sHeader = wsSizes.addRow(['Size_Code', 'Segment', 'UK Size', 'India (IN)', 'US Size', 'EU Size', 'Foot Length (CM)']);
  sHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sHeader.eachCell(c => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5B21B6' } };
  });
  SHOE_SIZE_CONVERSION_CHART.forEach(entry => {
    wsSizes.addRow([entry.sizeCode, entry.segment, entry.UK, entry.IN, entry.US, entry.EU, entry.CM]);
  });
  [14, 18, 12, 12, 12, 12, 18].forEach((w, i) => (wsSizes.getColumn(i + 1).width = w));

  // Sheet 3: Shoe Rack Checklist
  const wsCheck = wb.addWorksheet('Shoe_Rack_Checklist');
  const cHeader = wsCheck.addRow(['Department', 'Category', 'Shoe-Rack & Inventory Checklist Items']);
  cHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  cHeader.eachCell(c => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
  });
  SHOE_RACK_CHECKLIST.forEach(g => {
    wsCheck.addRow([g.gender, g.section, g.items]);
  });
  [14, 22, 72].forEach((w, i) => (wsCheck.getColumn(i + 1).width = w));

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename);
}

/**
 * Generates and downloads CSV matching Excel / Google Sheets footwear format.
 */
export function exportShoesCatalogToCsv(
  rows: ShoeTemplateRow[] = SHOE_SAMPLE_ROWS,
  filename = 'LedgerX_Shoes_SKU_Template.csv'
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
    'Size_UK',
    'Size_System',
    'Equivalent_Sizes',
    'Style_or_Closure',
    'Material',
    'Product_Name',
    'Purchase_Price',
    'MRP',
    'Retail_Sale_Price',
    'Opening_Stock',
    'GST_Rate',
  ];

  const lines = [headers.join(',')];
  const targetRows = rows.length > 0 ? rows : SHOE_SAMPLE_ROWS;
  for (const r of targetRows) {
    lines.push(
      [
        r.skuCode,
        r.brandPrefix || '',
        r.genderLabel || r.genderCode,
        r.category,
        r.typeLabel || r.typeCode,
        r.colorLabel || r.colorCode,
        r.sizeCode,
        r.sizeSystem || 'UK',
        r.equivalentSizes || '',
        r.styleOrClosure || '',
        r.material || '',
        r.productName || `${r.genderLabel} ${r.colorLabel} ${r.typeLabel} (${r.sizeCode})`,
        Number(r.purchasePrice) || 0,
        Number(r.mrp) || 0,
        Number(r.retailSalePrice) || 0,
        Number(r.openingStock) || 0,
        Number(r.gstRate) || 12,
      ]
        .map(esc)
        .join(',')
    );
  }

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
}

export interface ParsedShoeImportRow {
  skuCode: string;
  productName: string;
  shoesMeta: ShoesMeta;
  purchasePrice: number;
  mrp: number;
  retailSalePrice: number;
  openingStock: number;
  gstRate: number;
}

/**
 * Parses uploaded .xlsx, .xls, or .csv footwear sheets (supports both 8-col user CSV
 * `SKU_Code,Gender,Category,Variant,Color,Size_UK,Style_or_Closure,Material` and 17-col template).
 */
export async function parseShoesSpreadsheetFile(file: File): Promise<ParsedShoeImportRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });

  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(5, rawMatrix.length); i++) {
    const rowStr = rawMatrix[i].map((c: any) => String(c || '').toLowerCase()).join('|');
    if (rowStr.includes('sku') || (rowStr.includes('gender') && rowStr.includes('variant'))) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = (rawMatrix[headerRowIdx] || []).map((h: any) =>
    String(h || '').trim().toLowerCase().replace(/\s+/g, '_')
  );

  const colIndex = (candidates: string[]) =>
    headers.findIndex((h: string) => candidates.some(c => h === c || h.includes(c)));

  const idxSku = colIndex(['sku_code', 'sku']);
  const idxBrand = colIndex(['brand_prefix', 'brand']);
  const idxGender = colIndex(['gender']);
  const idxCategory = colIndex(['category']);
  const idxVariant = colIndex(['variant', 'type']);
  const idxColor = colIndex(['color', 'colour']);
  const idxSize = colIndex(['size_uk', 'size']);
  const idxSizeSys = colIndex(['size_system']);
  const idxClosure = colIndex(['style_or_closure', 'closure', 'style']);
  const idxMaterial = colIndex(['material', 'upper']);
  const idxName = colIndex(['product_name', 'item_name', 'name']);
  const idxPurchase = colIndex(['purchase_price', 'cost']);
  const idxMrp = colIndex(['mrp']);
  const idxSale = colIndex(['retail_sale_price', 'sale_price', 'price']);
  const idxStock = colIndex(['opening_stock', 'stock', 'qty']);
  const idxGst = colIndex(['gst_rate', 'gst', 'tax']);

  const parsed: ParsedShoeImportRow[] = [];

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
    const rawSizeSys = (getCell(idxSizeSys).toUpperCase() || 'UK') as ShoeSizeSystem;
    const rawClosure = getCell(idxClosure);
    const rawMaterial = getCell(idxMaterial);

    const skuParts = rawSku ? rawSku.split('-') : [];
    const skuHasBrand = skuParts.length >= 5;
    const skuGenderToken = skuParts.length >= 4 ? skuParts[skuHasBrand ? 1 : 0] : '';
    const skuTypeToken = skuParts.length >= 4 ? skuParts[skuHasBrand ? 2 : 1] : '';
    const skuColorToken = skuParts.length >= 4 ? skuParts[skuHasBrand ? 3 : 2] : '';
    const skuSizeToken = skuParts.length >= 4 ? skuParts[skuHasBrand ? 4 : 3] : '';

    const genderMatch = SHOE_GENDER_OPTIONS.find(
      g => g.code === rawGender.toUpperCase() || g.label.toLowerCase() === rawGender.toLowerCase()
    );
    const genderCode: GenderCode =
      genderMatch?.code ||
      (SHOE_GENDER_OPTIONS.find(g => g.code === skuGenderToken)?.code || 'UNI');

    const typeMatch = FOOTWEAR_TYPE_OPTIONS.find(
      t =>
        t.code === rawVariant.toUpperCase() ||
        t.label.toLowerCase().includes(rawVariant.toLowerCase()) ||
        (rawVariant && rawVariant.toLowerCase().includes(t.label.toLowerCase().split('/')[0].trim())) ||
        t.code === skuTypeToken
    );

    const colorMatch = FOOTWEAR_COLOR_OPTIONS.find(
      c =>
        c.code === rawColor.toUpperCase() ||
        c.label.toLowerCase().includes(rawColor.toLowerCase()) ||
        c.code === skuColorToken
    );

    const sizeMatch = FOOTWEAR_SIZE_OPTIONS.find(
      s =>
        s.code === rawSize.toUpperCase() ||
        s.label.toLowerCase() === rawSize.toLowerCase() ||
        s.code === skuSizeToken
    );

    const shoesMeta = buildShoesMeta({
      brandPrefix: rawBrand || (skuHasBrand ? skuParts[0] : ''),
      genderCode,
      typeCode: typeMatch?.code || skuTypeToken || 'SNK',
      colorCode: colorMatch?.code || skuColorToken || rawColor.slice(0, 3) || 'BLK',
      colorLabel: rawColor || colorMatch?.label,
      sizeCode: sizeMatch?.code || skuSizeToken || rawSize || 'UK08',
      sizeSystem: ['UK', 'IN', 'US', 'EU', 'CM'].includes(rawSizeSys) ? rawSizeSys : 'UK',
      styleOrClosure: rawClosure,
      material: rawMaterial,
      category: rawCategory || typeMatch?.category,
    });

    if (rawSku) {
      shoesMeta.skuCode = rawSku;
    }

    const defaultName = `${shoesMeta.genderLabel}'s ${shoesMeta.colorLabel} ${
      rawVariant || shoesMeta.typeLabel
    } (${shoesMeta.sizeCode})`;
    const productName = getCell(idxName) || defaultName;
    const purchasePrice = Math.max(0, getNum(idxPurchase, 0));
    const mrp = Math.max(0, getNum(idxMrp, 0));
    const retailSalePrice = Math.max(0, getNum(idxSale, mrp));
    const openingStock = Math.max(0, getNum(idxStock, 0));
    const gstRate = Math.max(0, getNum(idxGst, 12));

    parsed.push({
      skuCode: shoesMeta.skuCode,
      productName,
      shoesMeta,
      purchasePrice,
      mrp,
      retailSalePrice,
      openingStock,
      gstRate,
    });
  }

  return parsed;
}
