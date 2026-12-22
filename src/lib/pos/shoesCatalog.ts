/**
 * Shoes (Footwear) Variant, Sub-Variant, Auto SKU & UK/US/EU/IN/CM Size Conversion Engine.
 * Supports strict Gender separation: Men (MEN), Women (WMN), Kids Boy (BOY), Kids Girl (GRL), Unisex (UNI).
 * Standard retail SKU format: [BRAND_PREFIX-][GENDER]-[TYPE]-[COLOR]-[SIZE]
 */
import type { GenderCode } from './clothesCatalog';

export type ShoeSizeSystem = 'UK' | 'IN' | 'US' | 'EU' | 'CM';

export interface ShoesMeta {
  brandPrefix?: string;
  genderCode: GenderCode;
  genderLabel: string;
  category: string;
  typeCode: string;
  typeLabel: string;
  colorCode: string;
  colorLabel: string;
  sizeCode: string;
  sizeSystem: ShoeSizeSystem;
  equivalentSizes?: string;
  styleOrClosure?: string;
  material?: string;
  skuCode: string;
}

export interface FootwearTypeOption {
  code: string;
  label: string;
  category: string;
  defaultClosure: string;
  defaultMaterial: string;
  allowedGenders: GenderCode[];
}

export interface FootwearColorOption {
  code: string;
  label: string;
  hex: string;
}

export interface FootwearSizeOption {
  code: string;
  label: string;
  group: 'Men UK' | 'Women UK' | 'Kids C' | 'Kids J';
  allowedGenders: GenderCode[];
}

export const SHOE_GENDER_OPTIONS: { code: GenderCode; label: string; icon: string }[] = [
  { code: 'MEN', label: 'Men', icon: '👞' },
  { code: 'WMN', label: 'Women', icon: '👠' },
  { code: 'BOY', label: 'Kids Boy', icon: '👟' },
  { code: 'GRL', label: 'Kids Girl', icon: '🥿' },
  { code: 'UNI', label: 'Unisex', icon: '🥾' },
];

export const FOOTWEAR_TYPE_OPTIONS: FootwearTypeOption[] = [
  { code: 'SNK', label: 'Sneakers / Canvas / LED Shoes', category: 'Casual', defaultClosure: 'Lace-Up', defaultMaterial: 'Synthetic Leather', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'RUN', label: 'Running / Sports / Walking / PT', category: 'Sports', defaultClosure: 'Lace-Up', defaultMaterial: 'Breathable Mesh', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'FRM', label: 'Formal Shoes (Oxford / Derby / Pumps)', category: 'Formal', defaultClosure: 'Lace-Up', defaultMaterial: 'Genuine Leather', allowedGenders: ['MEN', 'WMN', 'BOY'] },
  { code: 'LOF', label: 'Loafers / Slip-Ons', category: 'Casual / Formal', defaultClosure: 'Slip-On', defaultMaterial: 'Suede / Leather', allowedGenders: ['MEN', 'WMN', 'BOY', 'UNI'] },
  { code: 'BOT', label: 'Boots / Ankle / Rain Boots', category: 'Outdoor / Monsoon', defaultClosure: 'Zipper / Lace-Up', defaultMaterial: 'Synthetic / Rubber', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'SND', label: 'Sandals / Floaters / Peshawari', category: 'Everyday', defaultClosure: 'Velcro / Buckle Strap', defaultMaterial: 'EVA/Rubber', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'FLP', label: 'Flip-Flops / Sliders / Bathroom Slippers', category: 'Home/Beach', defaultClosure: 'Slip-On', defaultMaterial: 'Rubber / EVA', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'CLG', label: 'Clogs / Crocs / Monsoon Slippers', category: 'Monsoon / Comfort', defaultClosure: 'Slip-On / Backstrap', defaultMaterial: 'EVA Foam', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'HEL', label: 'Heels (Block / Kitten / Stilettos / Wedges)', category: 'Party/Formal', defaultClosure: 'Buckle Strap', defaultMaterial: 'Faux Leather', allowedGenders: ['WMN', 'GRL'] },
  { code: 'FLT', label: 'Flats / Ballerinas / Bellies / Mules', category: 'Casual', defaultClosure: 'Slip-On', defaultMaterial: 'Canvas/PU', allowedGenders: ['WMN', 'GRL'] },
  { code: 'ETH', label: 'Ethnic (Mojari / Jutti / Kolhapuri)', category: 'Ethnic', defaultClosure: 'Slip-On', defaultMaterial: 'Embroidered Leather', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL'] },
  { code: 'SCH', label: 'School Shoes (Black / White PT)', category: 'School', defaultClosure: 'Velcro Strap', defaultMaterial: 'Synthetic', allowedGenders: ['BOY', 'GRL'] },
  { code: 'SAF', label: 'Safety / Industrial Steel-Toe Shoes', category: 'Workwear', defaultClosure: 'Lace-Up', defaultMaterial: 'Genuine Leather / Steel Toe', allowedGenders: ['MEN', 'UNI'] },
  { code: 'SCK', label: 'Shoe Socks / Sports Socks', category: 'Footwear Socks', defaultClosure: 'Stretch', defaultMaterial: 'Combed Cotton', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
];

export function getFootwearTypesForGender(genderCode: GenderCode): FootwearTypeOption[] {
  return FOOTWEAR_TYPE_OPTIONS.filter(t => t.allowedGenders.includes(genderCode));
}

export const FOOTWEAR_COLOR_OPTIONS: FootwearColorOption[] = [
  { code: 'BLK', label: 'Black', hex: '#111827' },
  { code: 'WHT', label: 'White', hex: '#f8fafc' },
  { code: 'BRN', label: 'Brown', hex: '#78350f' },
  { code: 'TAN', label: 'Tan', hex: '#b45309' },
  { code: 'NVY', label: 'Navy Blue', hex: '#1e3a8a' },
  { code: 'GRY', label: 'Grey', hex: '#6b7280' },
  { code: 'BEG', label: 'Beige', hex: '#d6c6a5' },
  { code: 'RED', label: 'Red', hex: '#dc2626' },
  { code: 'BLU', label: 'Blue', hex: '#2563eb' },
  { code: 'PNK', label: 'Pink', hex: '#ec4899' },
  { code: 'YLW', label: 'Yellow', hex: '#eab308' },
  { code: 'GRN', label: 'Green', hex: '#15803d' },
  { code: 'GLD', label: 'Gold / Metallic', hex: '#d97706' },
  { code: 'SLV', label: 'Silver', hex: '#94a3b8' },
  { code: 'MLT', label: 'Multicolor', hex: '#8b5cf6' },
];

export const FOOTWEAR_SIZE_OPTIONS: FootwearSizeOption[] = [
  { code: 'UK03', label: 'UK 3 (Women)', group: 'Women UK', allowedGenders: ['WMN'] },
  { code: 'UK04', label: 'UK 4 (Women)', group: 'Women UK', allowedGenders: ['WMN'] },
  { code: 'UK05', label: 'UK 5 (Women)', group: 'Women UK', allowedGenders: ['WMN'] },
  { code: 'UK06', label: 'UK 6', group: 'Men UK', allowedGenders: ['MEN', 'WMN', 'UNI'] },
  { code: 'UK07', label: 'UK 7', group: 'Men UK', allowedGenders: ['MEN', 'WMN', 'UNI'] },
  { code: 'UK08', label: 'UK 8', group: 'Men UK', allowedGenders: ['MEN', 'WMN', 'UNI'] },
  { code: 'UK09', label: 'UK 9', group: 'Men UK', allowedGenders: ['MEN', 'WMN', 'UNI'] },
  { code: 'UK10', label: 'UK 10 (Men)', group: 'Men UK', allowedGenders: ['MEN', 'UNI'] },
  { code: 'UK11', label: 'UK 11 (Men)', group: 'Men UK', allowedGenders: ['MEN', 'UNI'] },
  { code: 'UK12', label: 'UK 12 (Men)', group: 'Men UK', allowedGenders: ['MEN', 'UNI'] },
  // Kids Toddlers / Young Kids C04 - C13
  { code: 'C04', label: 'C04 (Toddler)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C05', label: 'C05 (Toddler)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C06', label: 'C06 (Toddler)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C07', label: 'C07 (Kids)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C08', label: 'C08 (Kids)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C09', label: 'C09 (Kids)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C10', label: 'C10 (Kids)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C11', label: 'C11 (Kids)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C12', label: 'C12 (Kids)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  { code: 'C13', label: 'C13 (Kids)', group: 'Kids C', allowedGenders: ['BOY', 'GRL'] },
  // Kids Juniors J01 - J05
  { code: 'J01', label: 'J01 (Junior UK 1)', group: 'Kids J', allowedGenders: ['BOY', 'GRL'] },
  { code: 'J02', label: 'J02 (Junior UK 2)', group: 'Kids J', allowedGenders: ['BOY', 'GRL'] },
  { code: 'J03', label: 'J03 (Junior UK 3)', group: 'Kids J', allowedGenders: ['BOY', 'GRL'] },
  { code: 'J04', label: 'J04 (Junior UK 4)', group: 'Kids J', allowedGenders: ['BOY', 'GRL'] },
  { code: 'J05', label: 'J05 (Junior UK 5)', group: 'Kids J', allowedGenders: ['BOY', 'GRL'] },
];

export function getFootwearSizesForGender(genderCode: GenderCode): FootwearSizeOption[] {
  return FOOTWEAR_SIZE_OPTIONS.filter(s => s.allowedGenders.includes(genderCode));
}

export const FOOTWEAR_CLOSURE_PRESETS: string[] = [
  'Lace-Up',
  'Slip-On',
  'Velcro Strap',
  'Velcro/Elastic',
  'Buckle Strap',
  'Toe-Ring Slip-On',
  'Slip-On Sock',
  'Zipper',
  'Slip-On / Backstrap',
  'Stretch',
];

export const FOOTWEAR_MATERIAL_PRESETS: string[] = [
  'Genuine Leather',
  'Synthetic Leather',
  'PU Leather',
  'Faux Leather',
  'Suede',
  'Breathable Mesh',
  'Knit Mesh',
  'Embroidered Leather',
  'Vegan Leather',
  'Canvas/PU',
  'EVA/Rubber',
  'EVA Foam',
  'Mesh/PU',
  'Rubber',
  'Synthetic',
  'Combed Cotton',
];

export interface ShoeSizeConversionEntry {
  sizeCode: string;
  segment: string;
  UK: string;
  IN: string;
  US: string;
  EU: string;
  CM: string;
}

export const SHOE_SIZE_CONVERSION_CHART: ShoeSizeConversionEntry[] = [
  { sizeCode: 'UK06', segment: 'Men', UK: '6', IN: '6', US: '7', EU: '40', CM: '25.0 cm' },
  { sizeCode: 'UK07', segment: 'Men', UK: '7', IN: '7', US: '8', EU: '41', CM: '25.8 cm' },
  { sizeCode: 'UK08', segment: 'Men', UK: '8', IN: '8', US: '9', EU: '42', CM: '26.7 cm' },
  { sizeCode: 'UK09', segment: 'Men', UK: '9', IN: '9', US: '10', EU: '43', CM: '27.5 cm' },
  { sizeCode: 'UK10', segment: 'Men', UK: '10', IN: '10', US: '11', EU: '44', CM: '28.3 cm' },
  { sizeCode: 'UK11', segment: 'Men', UK: '11', IN: '11', US: '12', EU: '45', CM: '29.2 cm' },
  { sizeCode: 'UK12', segment: 'Men', UK: '12', IN: '12', US: '13', EU: '46', CM: '30.0 cm' },
  { sizeCode: 'WMN:UK03', segment: 'Women', UK: '3', IN: '3', US: '5.5', EU: '36', CM: '22.5 cm' },
  { sizeCode: 'WMN:UK04', segment: 'Women', UK: '4', IN: '4', US: '6.5', EU: '37', CM: '23.3 cm' },
  { sizeCode: 'WMN:UK05', segment: 'Women', UK: '5', IN: '5', US: '7.5', EU: '38', CM: '24.1 cm' },
  { sizeCode: 'WMN:UK06', segment: 'Women', UK: '6', IN: '6', US: '8.5', EU: '39', CM: '25.0 cm' },
  { sizeCode: 'WMN:UK07', segment: 'Women', UK: '7', IN: '7', US: '9.5', EU: '40', CM: '25.8 cm' },
  { sizeCode: 'WMN:UK08', segment: 'Women', UK: '8', IN: '8', US: '10.5', EU: '41', CM: '26.7 cm' },
  { sizeCode: 'WMN:UK09', segment: 'Women', UK: '9', IN: '9', US: '11.5', EU: '42', CM: '27.5 cm' },
  { sizeCode: 'C04', segment: 'Kids Toddler', UK: '4C', IN: '4C', US: '5C', EU: '20', CM: '11.5 cm' },
  { sizeCode: 'C05', segment: 'Kids Toddler', UK: '5C', IN: '5C', US: '6C', EU: '22', CM: '12.5 cm' },
  { sizeCode: 'C06', segment: 'Kids Toddler', UK: '6C', IN: '6C', US: '7C', EU: '23', CM: '13.3 cm' },
  { sizeCode: 'C07', segment: 'Kids Young', UK: '7C', IN: '7C', US: '8C', EU: '24', CM: '14.2 cm' },
  { sizeCode: 'C08', segment: 'Kids Young', UK: '8C', IN: '8C', US: '9C', EU: '25', CM: '15.0 cm' },
  { sizeCode: 'C09', segment: 'Kids Young', UK: '9C', IN: '9C', US: '10C', EU: '27', CM: '15.9 cm' },
  { sizeCode: 'C10', segment: 'Kids Young', UK: '10C', IN: '10C', US: '11C', EU: '28', CM: '16.7 cm' },
  { sizeCode: 'C11', segment: 'Kids Young', UK: '11C', IN: '11C', US: '12C', EU: '29', CM: '17.5 cm' },
  { sizeCode: 'C12', segment: 'Kids Young', UK: '12C', IN: '12C', US: '13C', EU: '30', CM: '18.4 cm' },
  { sizeCode: 'C13', segment: 'Kids Young', UK: '13C', IN: '13C', US: '1Y', EU: '31', CM: '19.2 cm' },
  { sizeCode: 'J01', segment: 'Kids Junior', UK: '1J', IN: '1J', US: '2Y', EU: '32', CM: '20.0 cm' },
  { sizeCode: 'J02', segment: 'Kids Junior', UK: '2J', IN: '2J', US: '3Y', EU: '34', CM: '20.8 cm' },
  { sizeCode: 'J03', segment: 'Kids Junior', UK: '3J', IN: '3J', US: '4Y', EU: '35', CM: '21.6 cm' },
  { sizeCode: 'J04', segment: 'Kids Junior', UK: '4J', IN: '4J', US: '5Y', EU: '37', CM: '22.5 cm' },
  { sizeCode: 'J05', segment: 'Kids Junior', UK: '5J', IN: '5J', US: '6Y', EU: '38', CM: '23.3 cm' },
];

export function getShoeSizeConversion(
  genderCode: GenderCode,
  sizeCode: string
): { UK: string; IN: string; US: string; EU: string; CM: string; summary: string } {
  const clean = String(sizeCode || '').toUpperCase().trim();
  if (genderCode === 'WMN') {
    const wMatch = SHOE_SIZE_CONVERSION_CHART.find(r => r.sizeCode === `WMN:${clean}`);
    if (wMatch) {
      return {
        UK: wMatch.UK,
        IN: wMatch.IN,
        US: wMatch.US,
        EU: wMatch.EU,
        CM: wMatch.CM,
        summary: `UK:${wMatch.UK} | US:${wMatch.US} | EU:${wMatch.EU} | ${wMatch.CM}`,
      };
    }
  }
  const match = SHOE_SIZE_CONVERSION_CHART.find(r => r.sizeCode === clean || r.sizeCode === `WMN:${clean}`);
  if (match) {
    return {
      UK: match.UK,
      IN: match.IN,
      US: match.US,
      EU: match.EU,
      CM: match.CM,
      summary: `UK:${match.UK} | US:${match.US} | EU:${match.EU} | ${match.CM}`,
    };
  }
  return {
    UK: clean,
    IN: clean,
    US: clean,
    EU: clean,
    CM: '',
    summary: `Size: ${clean}`,
  };
}

export function normalizeShoeGenderCode(raw: string): GenderCode {
  const s = String(raw || '').toUpperCase().trim();
  if (s === 'MEN' || s === 'MENS' || s === "MEN'S" || s === 'MALE') return 'MEN';
  if (s === 'WMN' || s === 'WOMEN' || s === 'WOMENS' || s === "WOMEN'S" || s === 'FEMALE' || s === 'LADIES') return 'WMN';
  if (s === 'BOY' || s === 'BOYS' || s === 'KIDS BOY' || s === 'MALE KIDS' || s === 'KID') return 'BOY';
  if (s === 'GRL' || s === 'GIRL' || s === 'GIRLS' || s === 'KIDS GIRL' || s === 'FEMALE KIDS') return 'GRL';
  return 'UNI';
}

function cleanShoeToken(raw: string, fallback = 'GEN'): string {
  const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s || fallback;
}

export function buildShoesSku(params: {
  brandPrefix?: string;
  genderCode: GenderCode;
  typeCode: string;
  colorCode: string;
  sizeCode: string;
}): string {
  const brand = params.brandPrefix ? cleanShoeToken(params.brandPrefix, '').slice(0, 6) : '';
  const gender = cleanShoeToken(params.genderCode, 'UNI').slice(0, 4);
  const type = cleanShoeToken(params.typeCode, 'SNK').slice(0, 4);
  const color = cleanShoeToken(params.colorCode, 'BLK').slice(0, 4);
  const size = cleanShoeToken(params.sizeCode, 'UK08').slice(0, 5);
  return brand ? `${brand}-${gender}-${type}-${color}-${size}` : `${gender}-${type}-${color}-${size}`;
}

export function buildShoesMeta(input: {
  brandPrefix?: string;
  genderCode: GenderCode;
  typeCode: string;
  colorCode: string;
  colorLabel?: string;
  sizeCode: string;
  sizeSystem?: ShoeSizeSystem;
  styleOrClosure?: string;
  material?: string;
  category?: string;
}): ShoesMeta {
  const genderObj = SHOE_GENDER_OPTIONS.find(g => g.code === input.genderCode) || SHOE_GENDER_OPTIONS[0];
  const typeObj = FOOTWEAR_TYPE_OPTIONS.find(t => t.code === input.typeCode) || FOOTWEAR_TYPE_OPTIONS[0];
  const colorObj = FOOTWEAR_COLOR_OPTIONS.find(c => c.code === input.colorCode);

  const colorCode = cleanShoeToken(input.colorCode, 'BLK').slice(0, 4);
  const colorLabel = (input.colorLabel || colorObj?.label || colorCode).trim();
  const sizeCode = cleanShoeToken(input.sizeCode, 'UK08').slice(0, 5);
  const sizeSystem: ShoeSizeSystem = input.sizeSystem || 'UK';
  const conv = getShoeSizeConversion(genderObj.code, sizeCode);

  const skuCode = buildShoesSku({
    brandPrefix: input.brandPrefix,
    genderCode: genderObj.code,
    typeCode: typeObj.code,
    colorCode,
    sizeCode,
  });

  return {
    brandPrefix: input.brandPrefix ? cleanShoeToken(input.brandPrefix, '').slice(0, 6) : undefined,
    genderCode: genderObj.code,
    genderLabel: genderObj.label,
    category: input.category || typeObj.category,
    typeCode: typeObj.code,
    typeLabel: typeObj.label,
    colorCode,
    colorLabel,
    sizeCode,
    sizeSystem,
    equivalentSizes: conv.summary,
    styleOrClosure: (input.styleOrClosure || typeObj.defaultClosure).trim(),
    material: (input.material || typeObj.defaultMaterial).trim(),
    skuCode,
  };
}

export function formatShoesVariantBadge(meta: ShoesMeta): string {
  return `Shoes (${meta.genderLabel} • ${meta.typeLabel} • ${meta.colorLabel} • ${meta.sizeCode})`;
}

export interface ShoeTemplateRow {
  skuCode: string;
  brandPrefix: string;
  genderCode: GenderCode;
  genderLabel: string;
  category: string;
  typeCode: string;
  typeLabel: string;
  colorCode: string;
  colorLabel: string;
  sizeCode: string;
  sizeSystem: ShoeSizeSystem;
  equivalentSizes: string;
  styleOrClosure: string;
  material: string;
  productName: string;
  purchasePrice: number;
  mrp: number;
  retailSalePrice: number;
  openingStock: number;
  gstRate: number;
}

export const SHOE_SAMPLE_ROWS: ShoeTemplateRow[] = [
  { skuCode: 'MEN-SNK-WHT-UK08', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Casual', typeCode: 'SNK', typeLabel: 'Sneakers', colorCode: 'WHT', colorLabel: 'White', sizeCode: 'UK08', sizeSystem: 'UK', equivalentSizes: 'UK:8 | US:9 | EU:42 | 26.7 cm', styleOrClosure: 'Lace-Up', material: 'Synthetic Leather', productName: "Men's White Lace-Up Sneakers (UK08)", purchasePrice: 750, mrp: 1699, retailSalePrice: 1299, openingStock: 16, gstRate: 12 },
  { skuCode: 'MEN-FRM-BLK-UK09', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Formal', typeCode: 'FRM', typeLabel: 'Oxford Shoes', colorCode: 'BLK', colorLabel: 'Black', sizeCode: 'UK09', sizeSystem: 'UK', equivalentSizes: 'UK:9 | US:10 | EU:43 | 27.5 cm', styleOrClosure: 'Lace-Up', material: 'Genuine Leather', productName: "Men's Black Oxford Formal Shoes (UK09)", purchasePrice: 1250, mrp: 2799, retailSalePrice: 2299, openingStock: 12, gstRate: 12 },
  { skuCode: 'MEN-LOF-TAN-UK08', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Casual', typeCode: 'LOF', typeLabel: 'Loafers', colorCode: 'TAN', colorLabel: 'Tan', sizeCode: 'UK08', sizeSystem: 'UK', equivalentSizes: 'UK:8 | US:9 | EU:42 | 26.7 cm', styleOrClosure: 'Slip-On', material: 'Suede', productName: "Men's Tan Suede Slip-On Loafers (UK08)", purchasePrice: 920, mrp: 2199, retailSalePrice: 1799, openingStock: 14, gstRate: 12 },
  { skuCode: 'MEN-RUN-NVY-UK10', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Sports', typeCode: 'RUN', typeLabel: 'Running Shoes', colorCode: 'NVY', colorLabel: 'Navy Blue', sizeCode: 'UK10', sizeSystem: 'UK', equivalentSizes: 'UK:10 | US:11 | EU:44 | 28.3 cm', styleOrClosure: 'Lace-Up', material: 'Breathable Mesh', productName: "Men's Navy Blue Running Shoes (UK10)", purchasePrice: 980, mrp: 2499, retailSalePrice: 1999, openingStock: 18, gstRate: 12 },
  { skuCode: 'MEN-ETH-BRN-UK09', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Ethnic', typeCode: 'ETH', typeLabel: 'Mojaris/Jutti', colorCode: 'BRN', colorLabel: 'Brown', sizeCode: 'UK09', sizeSystem: 'UK', equivalentSizes: 'UK:9 | US:10 | EU:43 | 27.5 cm', styleOrClosure: 'Slip-On', material: 'Embroidered Leather', productName: "Men's Brown Embroidered Mojaris/Jutti (UK09)", purchasePrice: 680, mrp: 1599, retailSalePrice: 1299, openingStock: 10, gstRate: 12 },
  { skuCode: 'WMN-HEL-BEG-UK06', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Party/Formal', typeCode: 'HEL', typeLabel: 'Block Heels', colorCode: 'BEG', colorLabel: 'Beige', sizeCode: 'UK06', sizeSystem: 'UK', equivalentSizes: 'UK:6 | US:8.5 | EU:39 | 25.0 cm', styleOrClosure: 'Buckle Strap', material: 'Faux Leather', productName: "Women's Beige Block Heels (UK06)", purchasePrice: 820, mrp: 1899, retailSalePrice: 1499, openingStock: 12, gstRate: 12 },
  { skuCode: 'WMN-FLT-PNK-UK05', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Casual', typeCode: 'FLT', typeLabel: 'Ballerinas', colorCode: 'PNK', colorLabel: 'Blush Pink', sizeCode: 'UK05', sizeSystem: 'UK', equivalentSizes: 'UK:5 | US:7.5 | EU:38 | 24.1 cm', styleOrClosure: 'Slip-On', material: 'Canvas/PU', productName: "Women's Blush Pink Ballerinas (UK05)", purchasePrice: 460, mrp: 999, retailSalePrice: 799, openingStock: 20, gstRate: 5 },
  { skuCode: 'WMN-SNK-WHT-UK06', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Casual', typeCode: 'SNK', typeLabel: 'Chunky Sneakers', colorCode: 'WHT', colorLabel: 'White', sizeCode: 'UK06', sizeSystem: 'UK', equivalentSizes: 'UK:6 | US:8.5 | EU:39 | 25.0 cm', styleOrClosure: 'Lace-Up', material: 'PU Leather', productName: "Women's White Chunky Sneakers (UK06)", purchasePrice: 890, mrp: 1999, retailSalePrice: 1599, openingStock: 15, gstRate: 12 },
  { skuCode: 'WMN-ETH-GLD-UK07', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Ethnic', typeCode: 'ETH', typeLabel: 'Kolhapuri Flats', colorCode: 'GLD', colorLabel: 'Gold', sizeCode: 'UK07', sizeSystem: 'UK', equivalentSizes: 'UK:7 | US:9.5 | EU:40 | 25.8 cm', styleOrClosure: 'Toe-Ring Slip-On', material: 'Vegan Leather', productName: "Women's Gold Kolhapuri Flats (UK07)", purchasePrice: 520, mrp: 1199, retailSalePrice: 899, openingStock: 18, gstRate: 5 },
  { skuCode: 'WMN-RUN-GRY-UK05', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Sports', typeCode: 'RUN', typeLabel: 'Walking Shoes', colorCode: 'GRY', colorLabel: 'Grey', sizeCode: 'UK05', sizeSystem: 'UK', equivalentSizes: 'UK:5 | US:7.5 | EU:38 | 24.1 cm', styleOrClosure: 'Slip-On Sock', material: 'Knit Mesh', productName: "Women's Grey Knit Mesh Walking Shoes (UK05)", purchasePrice: 740, mrp: 1699, retailSalePrice: 1349, openingStock: 16, gstRate: 12 },
  { skuCode: 'BOY-SCH-BLK-C12', brandPrefix: '', genderCode: 'BOY', genderLabel: 'Kids Boy', category: 'School', typeCode: 'SCH', typeLabel: 'School Shoes', colorCode: 'BLK', colorLabel: 'Black', sizeCode: 'C12', sizeSystem: 'UK', equivalentSizes: 'UK:12C | US:13C | EU:30 | 18.4 cm', styleOrClosure: 'Velcro Strap', material: 'Synthetic', productName: "Boys' Black Velcro School Shoes (C12)", purchasePrice: 360, mrp: 799, retailSalePrice: 649, openingStock: 30, gstRate: 5 },
  { skuCode: 'BOY-SNK-BLU-C10', brandPrefix: '', genderCode: 'BOY', genderLabel: 'Kids Boy', category: 'Casual', typeCode: 'SNK', typeLabel: 'LED Sneakers', colorCode: 'BLU', colorLabel: 'Blue', sizeCode: 'C10', sizeSystem: 'UK', equivalentSizes: 'UK:10C | US:11C | EU:28 | 16.7 cm', styleOrClosure: 'Velcro/Elastic', material: 'Mesh/PU', productName: "Boys' Blue LED Sneakers (C10)", purchasePrice: 440, mrp: 999, retailSalePrice: 799, openingStock: 24, gstRate: 5 },
  { skuCode: 'GRL-FLT-PNK-C10', brandPrefix: '', genderCode: 'GRL', genderLabel: 'Kids Girl', category: 'Casual', typeCode: 'FLT', typeLabel: 'Bellies / Ballerinas', colorCode: 'PNK', colorLabel: 'Pink', sizeCode: 'C10', sizeSystem: 'UK', equivalentSizes: 'UK:10C | US:11C | EU:28 | 16.7 cm', styleOrClosure: 'Slip-On', material: 'Canvas/PU', productName: "Girls' Pink Party Bellies (C10)", purchasePrice: 380, mrp: 899, retailSalePrice: 699, openingStock: 22, gstRate: 5 },
  { skuCode: 'GRL-FLP-YLW-J02', brandPrefix: '', genderCode: 'GRL', genderLabel: 'Kids Girl', category: 'Home/Beach', typeCode: 'FLP', typeLabel: 'Sliders', colorCode: 'YLW', colorLabel: 'Yellow', sizeCode: 'J02', sizeSystem: 'UK', equivalentSizes: 'UK:2J | US:3Y | EU:34 | 20.8 cm', styleOrClosure: 'Slip-On', material: 'Rubber', productName: "Girls' Yellow Rubber Sliders (J02)", purchasePrice: 190, mrp: 449, retailSalePrice: 349, openingStock: 28, gstRate: 5 },
];

export interface ShoeRackChecklistGroup {
  gender: string;
  section: string;
  items: string;
}

export const SHOE_RACK_CHECKLIST: ShoeRackChecklistGroup[] = [
  { gender: 'Men', section: 'Everyday & Casual', items: 'White/neutral sneakers, slip-on loafers, canvas shoes' },
  { gender: 'Men', section: 'Work & Formal', items: 'Black/brown Oxford ya Derby shoes, formal loafers, steel-toe safety shoes' },
  { gender: 'Men', section: 'Sports & Active', items: 'Running/gym shoes, training shoes, sports socks' },
  { gender: 'Men', section: 'Ethnic & Festive', items: 'Leather mojaris, juttis, Peshawari sandals' },
  { gender: 'Men', section: 'Home & Monsoon', items: 'Daily sliders/flip-flops, waterproof floaters/clogs' },
  { gender: 'Women', section: 'Everyday & Casual', items: 'Comfortable sneakers, ballet flats, bellies, mules' },
  { gender: 'Women', section: 'Work & Formal', items: 'Kitten heels, closed-toe pumps, formal loafers' },
  { gender: 'Women', section: 'Party & Occasion', items: 'Block heels, stilettos, embellished wedges' },
  { gender: 'Women', section: 'Ethnic & Festive', items: 'Embroidered juttis, Kolhapuri chappals, metallic sandals' },
  { gender: 'Women', section: 'Sports & Home', items: 'Walking/running shoes, bathroom/home sliders, ankle socks' },
  { gender: 'Kids Boy', section: 'School & Play', items: 'Black Velcro school shoes, white PT shoes, LED/Velcro sneakers, boys sports sandals' },
  { gender: 'Kids Boy', section: 'Festive & Home', items: 'Boys loafers/mojaris, non-slip sliders, rain boots/crocs, boys school socks' },
  { gender: 'Kids Girl', section: 'School & Play', items: 'Girls school shoes, white PT shoes, bellies/ballerinas, girls sneakers, sandals' },
  { gender: 'Kids Girl', section: 'Festive & Home', items: 'Girls party heels/wedges, ethnic juttis, non-slip sliders, rain boots/crocs, girls socks' },
];
