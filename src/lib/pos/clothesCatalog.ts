/**
 * Garment / Clothes Variant, Sub-Variant, Auto SKU & Regional Size Conversion Engine.
 * Supports [BRAND_PREFIX-][GENDER]-[VARIANT]-[COLOR]-[SIZE] SKU format.
 */

export type GenderCode = 'MEN' | 'WMN' | 'KID' | 'UNI';
export type SizeSystem = 'IN' | 'US' | 'UK' | 'EU';

export interface ClothesMeta {
  brandPrefix?: string;
  genderCode: GenderCode;
  genderLabel: string;
  category: string;
  variantCode: string;
  variantLabel: string;
  colorCode: string;
  colorLabel: string;
  sizeCode: string;
  sizeSystem: SizeSystem;
  equivalentSizes?: string;
  fitOrStyle?: string;
  material?: string;
  skuCode: string;
}

export interface GenderOption {
  code: GenderCode;
  label: string;
  icon: string;
}

export interface GarmentVariantOption {
  code: string;
  label: string;
  category: string;
  defaultFit: string;
  defaultMaterial: string;
  preferredGenders: GenderCode[];
}

export interface GarmentColorOption {
  code: string;
  label: string;
  hex: string;
}

export interface GarmentSizeOption {
  code: string;
  label: string;
  group: 'Alpha' | 'Waist' | 'Kids';
}

export const GENDER_OPTIONS: GenderOption[] = [
  { code: 'MEN', label: 'Men', icon: '👔' },
  { code: 'WMN', label: 'Women', icon: '👗' },
  { code: 'KID', label: 'Kids', icon: '🧒' },
  { code: 'UNI', label: 'Unisex', icon: '👕' },
];

export const GARMENT_VARIANT_OPTIONS: GarmentVariantOption[] = [
  { code: 'TSH', label: 'T-Shirt', category: 'Tops', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton', preferredGenders: ['MEN', 'WMN', 'KID', 'UNI'] },
  { code: 'SHT', label: 'Formal / Casual Shirt', category: 'Tops', defaultFit: 'Slim Fit', defaultMaterial: 'Cotton Blend', preferredGenders: ['MEN', 'KID', 'UNI'] },
  { code: 'TOP', label: 'Top / Blouse', category: 'Tops', defaultFit: 'Relaxed Fit', defaultMaterial: 'Georgette', preferredGenders: ['WMN', 'KID'] },
  { code: 'JNS', label: 'Jeans', category: 'Bottoms', defaultFit: 'Straight Fit', defaultMaterial: 'Denim', preferredGenders: ['MEN', 'WMN', 'KID', 'UNI'] },
  { code: 'TRS', label: 'Trousers / Chinos', category: 'Bottoms', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton Blend', preferredGenders: ['MEN', 'WMN', 'KID', 'UNI'] },
  { code: 'DRS', label: 'Dress / Frock', category: 'Dresses', defaultFit: 'A-Line', defaultMaterial: 'Rayon', preferredGenders: ['WMN', 'KID'] },
  { code: 'KRT', label: 'Kurta / Kurti', category: 'Ethnic Wear', defaultFit: 'Straight', defaultMaterial: 'Cotton', preferredGenders: ['MEN', 'WMN', 'KID'] },
  { code: 'SAR', label: 'Saree', category: 'Ethnic Wear', defaultFit: 'Banarasi', defaultMaterial: 'Silk', preferredGenders: ['WMN'] },
  { code: 'JKT', label: 'Jacket / Blazer', category: 'Outerwear', defaultFit: 'Regular Fit', defaultMaterial: 'Denim', preferredGenders: ['MEN', 'WMN', 'KID', 'UNI'] },
  { code: 'HOD', label: 'Hoodie / Sweater', category: 'Outerwear', defaultFit: 'Relaxed Fit', defaultMaterial: 'Fleece', preferredGenders: ['MEN', 'WMN', 'KID', 'UNI'] },
  { code: 'ACT', label: 'Activewear / Joggers', category: 'Activewear', defaultFit: 'Jogger Fit', defaultMaterial: 'Polyester', preferredGenders: ['MEN', 'WMN', 'KID', 'UNI'] },
  { code: 'INN', label: 'Innerwear / Thermal', category: 'Innerwear', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton', preferredGenders: ['MEN', 'WMN', 'KID', 'UNI'] },
];

export const GARMENT_COLOR_OPTIONS: GarmentColorOption[] = [
  { code: 'BLK', label: 'Black', hex: '#111827' },
  { code: 'WHT', label: 'White', hex: '#f8fafc' },
  { code: 'NVY', label: 'Navy Blue', hex: '#1e3a8a' },
  { code: 'GRY', label: 'Grey', hex: '#6b7280' },
  { code: 'BEG', label: 'Beige', hex: '#d6c6a5' },
  { code: 'RED', label: 'Red', hex: '#dc2626' },
  { code: 'MRN', label: 'Maroon', hex: '#7f1d1d' },
  { code: 'BLU', label: 'Blue', hex: '#2563eb' },
  { code: 'GRN', label: 'Green', hex: '#15803d' },
  { code: 'YLW', label: 'Yellow', hex: '#eab308' },
  { code: 'PNK', label: 'Pink', hex: '#ec4899' },
  { code: 'MLT', label: 'Multicolor', hex: '#8b5cf6' },
];

export const GARMENT_SIZE_OPTIONS: GarmentSizeOption[] = [
  // Alpha
  { code: 'XS', label: 'XS', group: 'Alpha' },
  { code: 'S', label: 'S', group: 'Alpha' },
  { code: 'M', label: 'M', group: 'Alpha' },
  { code: 'L', label: 'L', group: 'Alpha' },
  { code: 'XL', label: 'XL', group: 'Alpha' },
  { code: 'XXL', label: 'XXL', group: 'Alpha' },
  { code: 'FS', label: 'Free Size', group: 'Alpha' },
  // Waist / Formal Shirt
  { code: '28', label: '28', group: 'Waist' },
  { code: '30', label: '30', group: 'Waist' },
  { code: '32', label: '32', group: 'Waist' },
  { code: '34', label: '34', group: 'Waist' },
  { code: '36', label: '36', group: 'Waist' },
  { code: '38', label: '38', group: 'Waist' },
  { code: '40', label: '40', group: 'Waist' },
  { code: '42', label: '42', group: 'Waist' },
  // Kids Age
  { code: '02Y', label: '2-3Y', group: 'Kids' },
  { code: '04Y', label: '4-5Y', group: 'Kids' },
  { code: '06Y', label: '6-7Y', group: 'Kids' },
  { code: '08Y', label: '8-9Y', group: 'Kids' },
  { code: '10Y', label: '10-11Y', group: 'Kids' },
  { code: '12Y', label: '12-13Y', group: 'Kids' },
  { code: '14Y', label: '13-14Y', group: 'Kids' },
];

export const GARMENT_FIT_PRESETS: string[] = [
  'Regular Fit',
  'Slim Fit',
  'Straight Fit',
  'Relaxed Fit',
  'Straight',
  'A-Line',
  'Anarkali',
  'Flared',
  'Jogger Fit',
  'Banarasi',
  'Tailored Fit',
];

export const GARMENT_MATERIAL_PRESETS: string[] = [
  'Cotton',
  'Cotton Blend',
  'Denim',
  'Linen',
  'Georgette',
  'Rayon',
  'Silk',
  'Net/Cotton',
  'Wool',
  'Fleece',
  'Polyester',
];

export interface RegionalSizeChartEntry {
  sizeCode: string;
  category: string;
  IN: string;
  US: string;
  UK: string;
  EU: string;
}

export const REGIONAL_SIZE_CONVERSION_CHART: RegionalSizeChartEntry[] = [
  // Men Tops / Alpha
  { sizeCode: 'XS', category: 'Men Tops / Unisex', IN: 'XS (34)', US: 'XS (34)', UK: '34', EU: '44' },
  { sizeCode: 'S', category: 'Men Tops / Unisex', IN: 'S (36)', US: 'S (36)', UK: '36', EU: '46' },
  { sizeCode: 'M', category: 'Men Tops / Unisex', IN: 'M (38)', US: 'M (38)', UK: '38', EU: '48' },
  { sizeCode: 'L', category: 'Men Tops / Unisex', IN: 'L (40)', US: 'L (40)', UK: '40', EU: '50' },
  { sizeCode: 'XL', category: 'Men Tops / Unisex', IN: 'XL (42)', US: 'XL (42)', UK: '42', EU: '52' },
  { sizeCode: 'XXL', category: 'Men Tops / Unisex', IN: 'XXL (44)', US: 'XXL (44)', UK: '44', EU: '54' },
  { sizeCode: 'FS', category: 'Free Size / Saree', IN: 'Free Size', US: 'One Size', UK: 'One Size', EU: 'One Size' },
  // Women Tops / Dresses
  { sizeCode: 'WMN:XS', category: 'Women Tops / Dresses', IN: 'XS (32)', US: '0-2', UK: '4-6', EU: '32-34' },
  { sizeCode: 'WMN:S', category: 'Women Tops / Dresses', IN: 'S (34)', US: '4', UK: '8', EU: '36' },
  { sizeCode: 'WMN:M', category: 'Women Tops / Dresses', IN: 'M (36)', US: '6-8', UK: '10-12', EU: '38-40' },
  { sizeCode: 'WMN:L', category: 'Women Tops / Dresses', IN: 'L (38)', US: '10', UK: '14', EU: '42' },
  { sizeCode: 'WMN:XL', category: 'Women Tops / Dresses', IN: 'XL (40)', US: '12', UK: '16', EU: '44' },
  { sizeCode: 'WMN:XXL', category: 'Women Tops / Dresses', IN: 'XXL (42)', US: '14-16', UK: '18-20', EU: '46-48' },
  // Waist / Formal Shirt
  { sizeCode: '28', category: 'Bottoms / Waist', IN: '28', US: '28', UK: '28', EU: '38' },
  { sizeCode: '30', category: 'Bottoms / Waist', IN: '30', US: '30', UK: '30', EU: '40' },
  { sizeCode: '32', category: 'Bottoms / Waist', IN: '32', US: '32', UK: '32', EU: '42' },
  { sizeCode: '34', category: 'Bottoms / Waist', IN: '34', US: '34', UK: '34', EU: '44' },
  { sizeCode: '36', category: 'Bottoms / Waist', IN: '36', US: '36', UK: '36', EU: '46' },
  { sizeCode: '38', category: 'Bottoms / Shirt 38', IN: '38', US: '38 / M', UK: '38', EU: '48' },
  { sizeCode: '40', category: 'Bottoms / Shirt 40', IN: '40', US: '40 / L', UK: '40', EU: '50' },
  { sizeCode: '42', category: 'Bottoms / Shirt 42', IN: '42', US: '42 / XL', UK: '42', EU: '52' },
  // Kids
  { sizeCode: '02Y', category: 'Kids (Age)', IN: '2-3 Yrs', US: '2T-3T', UK: '2-3 Y', EU: '92-98' },
  { sizeCode: '04Y', category: 'Kids (Age)', IN: '4-5 Yrs', US: '4T-5', UK: '4-5 Y', EU: '104-110' },
  { sizeCode: '06Y', category: 'Kids (Age)', IN: '6-7 Yrs', US: '6-7', UK: '6-7 Y', EU: '116-122' },
  { sizeCode: '08Y', category: 'Kids (Age)', IN: '8-9 Yrs', US: '8', UK: '8-9 Y', EU: '128-134' },
  { sizeCode: '10Y', category: 'Kids (Age)', IN: '10-11 Yrs', US: '10-12', UK: '10-11 Y', EU: '140-146' },
  { sizeCode: '12Y', category: 'Kids (Age)', IN: '12-13 Yrs', US: '14', UK: '12-13 Y', EU: '152-158' },
  { sizeCode: '14Y', category: 'Kids (Age)', IN: '13-14 Yrs', US: '16', UK: '13-14 Y', EU: '164' },
];

export function getRegionalSizeConversion(
  genderCode: GenderCode,
  sizeCode: string
): { IN: string; US: string; UK: string; EU: string; summary: string } {
  const cleanSize = String(sizeCode || '').toUpperCase().trim();
  if (genderCode === 'WMN') {
    const wmnMatch = REGIONAL_SIZE_CONVERSION_CHART.find(r => r.sizeCode === `WMN:${cleanSize}`);
    if (wmnMatch) {
      return {
        IN: wmnMatch.IN,
        US: wmnMatch.US,
        UK: wmnMatch.UK,
        EU: wmnMatch.EU,
        summary: `IN:${wmnMatch.IN} | US:${wmnMatch.US} | UK:${wmnMatch.UK} | EU:${wmnMatch.EU}`,
      };
    }
  }
  const match = REGIONAL_SIZE_CONVERSION_CHART.find(r => r.sizeCode === cleanSize);
  if (match) {
    return {
      IN: match.IN,
      US: match.US,
      UK: match.UK,
      EU: match.EU,
      summary: `IN:${match.IN} | US:${match.US} | UK:${match.UK} | EU:${match.EU}`,
    };
  }
  return {
    IN: cleanSize,
    US: cleanSize,
    UK: cleanSize,
    EU: cleanSize,
    summary: `Size: ${cleanSize}`,
  };
}

export function sanitizeCodeToken(raw: string, fallback = 'GEN'): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return cleaned || fallback;
}

export function buildClothesSku(params: {
  brandPrefix?: string;
  genderCode: GenderCode;
  variantCode: string;
  colorCode: string;
  sizeCode: string;
}): string {
  const brand = params.brandPrefix ? sanitizeCodeToken(params.brandPrefix, '').slice(0, 6) : '';
  const gender = sanitizeCodeToken(params.genderCode, 'UNI').slice(0, 4);
  const variant = sanitizeCodeToken(params.variantCode, 'TSH').slice(0, 4);
  const color = sanitizeCodeToken(params.colorCode, 'BLK').slice(0, 4);
  const size = sanitizeCodeToken(params.sizeCode, 'M').slice(0, 5);
  return brand ? `${brand}-${gender}-${variant}-${color}-${size}` : `${gender}-${variant}-${color}-${size}`;
}

export function buildClothesMeta(input: {
  brandPrefix?: string;
  genderCode: GenderCode;
  variantCode: string;
  colorCode: string;
  colorLabel?: string;
  sizeCode: string;
  sizeSystem?: SizeSystem;
  fitOrStyle?: string;
  material?: string;
  category?: string;
}): ClothesMeta {
  const genderObj = GENDER_OPTIONS.find(g => g.code === input.genderCode) || GENDER_OPTIONS[0];
  const variantObj = GARMENT_VARIANT_OPTIONS.find(v => v.code === input.variantCode) || GARMENT_VARIANT_OPTIONS[0];
  const colorObj = GARMENT_COLOR_OPTIONS.find(c => c.code === input.colorCode);

  const colorCode = sanitizeCodeToken(input.colorCode, 'BLK').slice(0, 4);
  const colorLabel = (input.colorLabel || colorObj?.label || colorCode).trim();
  const sizeCode = sanitizeCodeToken(input.sizeCode, 'M').slice(0, 5);
  const sizeSystem: SizeSystem = input.sizeSystem || 'IN';
  const conv = getRegionalSizeConversion(genderObj.code, sizeCode);

  const skuCode = buildClothesSku({
    brandPrefix: input.brandPrefix,
    genderCode: genderObj.code,
    variantCode: variantObj.code,
    colorCode,
    sizeCode,
  });

  return {
    brandPrefix: input.brandPrefix ? sanitizeCodeToken(input.brandPrefix, '').slice(0, 6) : undefined,
    genderCode: genderObj.code,
    genderLabel: genderObj.label,
    category: input.category || variantObj.category,
    variantCode: variantObj.code,
    variantLabel: variantObj.label,
    colorCode,
    colorLabel,
    sizeCode,
    sizeSystem,
    equivalentSizes: conv.summary,
    fitOrStyle: (input.fitOrStyle || variantObj.defaultFit).trim(),
    material: (input.material || variantObj.defaultMaterial).trim(),
    skuCode,
  };
}

export function formatClothesVariantBadge(meta: ClothesMeta): string {
  return `Clothes (${meta.genderLabel} • ${meta.variantLabel} • ${meta.colorLabel} • ${meta.sizeCode})`;
}

export interface GarmentTemplateRow {
  skuCode: string;
  brandPrefix: string;
  genderCode: GenderCode;
  genderLabel: string;
  category: string;
  variantCode: string;
  variantLabel: string;
  colorCode: string;
  colorLabel: string;
  sizeCode: string;
  sizeSystem: SizeSystem;
  equivalentSizes: string;
  fitOrStyle: string;
  material: string;
  productName: string;
  purchasePrice: number;
  mrp: number;
  retailSalePrice: number;
  openingStock: number;
  gstRate: number;
}

export const GARMENT_SAMPLE_ROWS: GarmentTemplateRow[] = [
  { skuCode: 'MEN-TSH-BLK-L', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Tops', variantCode: 'TSH', variantLabel: 'T-Shirt', colorCode: 'BLK', colorLabel: 'Black', sizeCode: 'L', sizeSystem: 'IN', equivalentSizes: 'IN:L (40) | US:L (40) | UK:40 | EU:50', fitOrStyle: 'Regular Fit', material: 'Cotton', productName: "Men's Black Cotton T-Shirt (L)", purchasePrice: 320, mrp: 699, retailSalePrice: 549, openingStock: 25, gstRate: 5 },
  { skuCode: 'MEN-SHT-WHT-40', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Tops', variantCode: 'SHT', variantLabel: 'Formal Shirt', colorCode: 'WHT', colorLabel: 'White', sizeCode: '40', sizeSystem: 'IN', equivalentSizes: 'IN:40 | US:40 / L | UK:40 | EU:50', fitOrStyle: 'Slim Fit', material: 'Cotton Blend', productName: "Men's White Formal Shirt (40)", purchasePrice: 550, mrp: 1299, retailSalePrice: 999, openingStock: 18, gstRate: 12 },
  { skuCode: 'MEN-JNS-NVY-32', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Bottoms', variantCode: 'JNS', variantLabel: 'Jeans', colorCode: 'NVY', colorLabel: 'Navy Blue', sizeCode: '32', sizeSystem: 'IN', equivalentSizes: 'IN:32 | US:32 | UK:32 | EU:42', fitOrStyle: 'Straight Fit', material: 'Denim', productName: "Men's Navy Blue Straight Jeans (32)", purchasePrice: 780, mrp: 1799, retailSalePrice: 1499, openingStock: 20, gstRate: 12 },
  { skuCode: 'MEN-KRT-BEG-XL', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Ethnic Wear', variantCode: 'KRT', variantLabel: 'Kurta', colorCode: 'BEG', colorLabel: 'Beige', sizeCode: 'XL', sizeSystem: 'IN', equivalentSizes: 'IN:XL (42) | US:XL (42) | UK:42 | EU:52', fitOrStyle: 'Straight', material: 'Linen', productName: "Men's Beige Linen Kurta (XL)", purchasePrice: 620, mrp: 1499, retailSalePrice: 1199, openingStock: 12, gstRate: 12 },
  { skuCode: 'WMN-TOP-PNK-S', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Tops', variantCode: 'TOP', variantLabel: 'Blouse', colorCode: 'PNK', colorLabel: 'Pink', sizeCode: 'S', sizeSystem: 'IN', equivalentSizes: 'IN:S (34) | US:4 | UK:8 | EU:36', fitOrStyle: 'Relaxed Fit', material: 'Georgette', productName: "Women's Pink Georgette Blouse (S)", purchasePrice: 410, mrp: 999, retailSalePrice: 799, openingStock: 15, gstRate: 5 },
  { skuCode: 'WMN-DRS-RED-M', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Dresses', variantCode: 'DRS', variantLabel: 'Midi Dress', colorCode: 'RED', colorLabel: 'Red', sizeCode: 'M', sizeSystem: 'IN', equivalentSizes: 'IN:M (36) | US:6-8 | UK:10-12 | EU:38-40', fitOrStyle: 'A-Line', material: 'Rayon', productName: "Women's Red A-Line Midi Dress (M)", purchasePrice: 690, mrp: 1599, retailSalePrice: 1299, openingStock: 14, gstRate: 12 },
  { skuCode: 'WMN-KRT-GRN-L', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Ethnic Wear', variantCode: 'KRT', variantLabel: 'Kurti', colorCode: 'GRN', colorLabel: 'Bottle Green', sizeCode: 'L', sizeSystem: 'IN', equivalentSizes: 'IN:L (38) | US:10 | UK:14 | EU:42', fitOrStyle: 'Anarkali', material: 'Cotton', productName: "Women's Bottle Green Anarkali Kurti (L)", purchasePrice: 540, mrp: 1299, retailSalePrice: 999, openingStock: 22, gstRate: 5 },
  { skuCode: 'WMN-SAR-MLT-FS', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Ethnic Wear', variantCode: 'SAR', variantLabel: 'Saree', colorCode: 'MLT', colorLabel: 'Multicolor', sizeCode: 'FS', sizeSystem: 'IN', equivalentSizes: 'IN:Free Size | US:One Size | UK:One Size | EU:One Size', fitOrStyle: 'Banarasi', material: 'Silk', productName: "Women's Banarasi Silk Saree (Free Size)", purchasePrice: 1450, mrp: 3499, retailSalePrice: 2799, openingStock: 10, gstRate: 5 },
  { skuCode: 'KID-TSH-YLW-04Y', brandPrefix: '', genderCode: 'KID', genderLabel: 'Kids', category: 'Tops', variantCode: 'TSH', variantLabel: 'T-Shirt', colorCode: 'YLW', colorLabel: 'Yellow', sizeCode: '04Y', sizeSystem: 'IN', equivalentSizes: 'IN:4-5 Yrs | US:4T-5 | UK:4-5 Y | EU:104-110', fitOrStyle: 'Regular Fit', material: 'Cotton', productName: "Kids' Yellow Cotton T-Shirt (4-5Y)", purchasePrice: 190, mrp: 449, retailSalePrice: 349, openingStock: 30, gstRate: 5 },
  { skuCode: 'KID-JNS-BLU-08Y', brandPrefix: '', genderCode: 'KID', genderLabel: 'Kids', category: 'Bottoms', variantCode: 'JNS', variantLabel: 'Jeans', colorCode: 'BLU', colorLabel: 'Denim Blue', sizeCode: '08Y', sizeSystem: 'IN', equivalentSizes: 'IN:8-9 Yrs | US:8 | UK:8-9 Y | EU:128-134', fitOrStyle: 'Jogger Fit', material: 'Denim', productName: "Kids' Denim Blue Jogger Jeans (8-9Y)", purchasePrice: 430, mrp: 999, retailSalePrice: 799, openingStock: 16, gstRate: 5 },
  { skuCode: 'KID-DRS-PNK-06Y', brandPrefix: '', genderCode: 'KID', genderLabel: 'Kids', category: 'Dresses', variantCode: 'DRS', variantLabel: 'Frock', colorCode: 'PNK', colorLabel: 'Baby Pink', sizeCode: '06Y', sizeSystem: 'IN', equivalentSizes: 'IN:6-7 Yrs | US:6-7 | UK:6-7 Y | EU:116-122', fitOrStyle: 'Flared', material: 'Net/Cotton', productName: "Kids' Baby Pink Flared Frock (6-7Y)", purchasePrice: 480, mrp: 1199, retailSalePrice: 899, openingStock: 18, gstRate: 5 },
];

export interface WardrobeChecklistGroup {
  gender: string;
  section: string;
  items: string;
}

export const GARMENT_WARDROBE_CHECKLIST: WardrobeChecklistGroup[] = [
  { gender: 'Men', section: 'Tops', items: 'Crew-neck tees, polo shirts, casual shirts, formal shirts' },
  { gender: 'Men', section: 'Bottoms', items: 'Blue/black jeans, chinos, formal trousers, joggers, shorts' },
  { gender: 'Men', section: 'Ethnic', items: 'Cotton kurtas, festive kurta-pajama set, Nehru jacket' },
  { gender: 'Men', section: 'Outerwear', items: 'Denim/bomber jacket, hoodies, formal blazer, sweaters' },
  { gender: 'Women', section: 'Tops', items: 'Basic tees, formal blouses, crop tops, tunics/shirts' },
  { gender: 'Women', section: 'Bottoms', items: 'High-waist jeans, formal trousers, leggings, palazzos, skirts' },
  { gender: 'Women', section: 'Dresses', items: 'Casual day dresses, evening/party wear, jumpsuits/co-ords' },
  { gender: 'Women', section: 'Ethnic', items: 'Daily-wear kurtis, festive suits, sarees, dupattas/stoles' },
  { gender: 'Women', section: 'Outerwear', items: 'Cardigans, denim jacket, winter coat, shawls' },
  { gender: 'Kids', section: 'Everyday', items: 'Play T-shirts, shorts, leggings, track pants' },
  { gender: 'Kids', section: 'Outings', items: 'Jeans, casual dresses/frocks, button-down shirts' },
  { gender: 'Kids', section: 'Festive', items: 'Ethnic kurta sets, lehengas/dresses' },
  { gender: 'Kids', section: 'Seasonal', items: 'Hoodies, sweaters, raincoats, thermal innerwear' },
];
