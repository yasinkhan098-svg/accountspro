/**
 * Garment / Clothes Variant, Sub-Variant, Auto SKU & Regional Size Conversion Engine.
 * Supports strict Gender separation: Men (MEN), Women (WMN), Kids Boy (BOY), Kids Girl (GRL), Unisex (UNI).
 * SKU format: [BRAND_PREFIX-][GENDER]-[VARIANT]-[COLOR]-[SIZE]
 */

export type GenderCode = 'MEN' | 'WMN' | 'BOY' | 'GRL' | 'UNI';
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
  allowedGenders: GenderCode[];
}

export interface GarmentColorOption {
  code: string;
  label: string;
  hex: string;
}

export interface GarmentSizeOption {
  code: string;
  label: string;
  group: 'Alpha' | 'Waist' | 'Innerwear/Bra' | 'Kids';
  allowedGenders: GenderCode[];
}

export const GENDER_OPTIONS: GenderOption[] = [
  { code: 'MEN', label: 'Men', icon: '👔' },
  { code: 'WMN', label: 'Women', icon: '👗' },
  { code: 'BOY', label: 'Kids Boy', icon: '👦' },
  { code: 'GRL', label: 'Kids Girl', icon: '👧' },
  { code: 'UNI', label: 'Unisex', icon: '👕' },
];

export const GARMENT_VARIANT_OPTIONS: GarmentVariantOption[] = [
  // Tops & Shirts
  { code: 'TSH', label: 'T-Shirt / Polo Tee', category: 'Tops', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'SHT', label: 'Formal / Casual Shirt', category: 'Tops', defaultFit: 'Slim Fit', defaultMaterial: 'Cotton Blend', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'TOP', label: 'Top / Tunic / Crop Top', category: 'Tops', defaultFit: 'Relaxed Fit', defaultMaterial: 'Georgette', allowedGenders: ['WMN', 'GRL'] },
  { code: 'BLS', label: 'Saree Blouse', category: 'Tops', defaultFit: 'Tailored Fit', defaultMaterial: 'Silk / Cotton', allowedGenders: ['WMN'] },
  { code: 'TAN', label: 'Tank Top / Camisole', category: 'Tops', defaultFit: 'Slim Fit', defaultMaterial: 'Cotton', allowedGenders: ['WMN', 'GRL'] },

  // Bottoms
  { code: 'JNS', label: 'Jeans', category: 'Bottoms', defaultFit: 'Straight Fit', defaultMaterial: 'Denim', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'TRS', label: 'Trousers / Chinos / Formal Pant', category: 'Bottoms', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton Blend', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'CRG', label: 'Cargo Pants', category: 'Bottoms', defaultFit: 'Relaxed Fit', defaultMaterial: 'Cotton Twill', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'JOG', label: 'Joggers / Track Pants / Lower', category: 'Bottoms', defaultFit: 'Jogger Fit', defaultMaterial: 'Cotton Fleece', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'SHR', label: 'Shorts / Bermudas / Capris', category: 'Bottoms', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'LEG', label: 'Leggings / Jeggings / Tights', category: 'Bottoms', defaultFit: 'Slim Fit', defaultMaterial: 'Cotton Lycra', allowedGenders: ['WMN', 'GRL'] },
  { code: 'PLZ', label: 'Palazzo / Culottes / Sharara', category: 'Bottoms', defaultFit: 'Flared', defaultMaterial: 'Rayon', allowedGenders: ['WMN', 'GRL'] },
  { code: 'SKT', label: 'Skirt / Mini / Midi Skirt', category: 'Bottoms', defaultFit: 'A-Line', defaultMaterial: 'Cotton / Denim', allowedGenders: ['WMN', 'GRL'] },

  // Dresses, Formal Suits & Sets
  { code: 'DRS', label: 'Dress / Midi / Party Gown', category: 'Dresses', defaultFit: 'A-Line', defaultMaterial: 'Rayon', allowedGenders: ['WMN', 'GRL'] },
  { code: 'FRK', label: 'Frock / Kids Party Dress', category: 'Dresses', defaultFit: 'Flared', defaultMaterial: 'Net/Cotton', allowedGenders: ['GRL'] },
  { code: 'JMP', label: 'Jumpsuit / Co-ord Set', category: 'Dresses', defaultFit: 'Relaxed Fit', defaultMaterial: 'Crepe / Cotton', allowedGenders: ['WMN', 'GRL'] },
  { code: 'ROM', label: 'Dungaree / Romper Set', category: 'Kids Sets', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton / Denim', allowedGenders: ['BOY', 'GRL'] },
  { code: 'SUT', label: '2-Pc / 3-Pc Formal Suit / Tuxedo', category: 'Formal Wear', defaultFit: 'Tailored Fit', defaultMaterial: 'Poly Viscose / Wool', allowedGenders: ['MEN', 'BOY'] },
  { code: 'BLZ', label: 'Blazer / Coat / Waistcoat', category: 'Formal Wear', defaultFit: 'Slim Fit', defaultMaterial: 'Terry Rayon', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL'] },
  { code: 'NRU', label: 'Nehru Jacket / Modi Jacket', category: 'Ethnic Wear', defaultFit: 'Straight', defaultMaterial: 'Linen / Silk', allowedGenders: ['MEN', 'BOY'] },
  { code: 'UNF', label: 'School Uniform / Track Suit', category: 'School Wear', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton Blend', allowedGenders: ['BOY', 'GRL'] },

  // Ethnic & Traditional Wear
  { code: 'KRT', label: 'Kurta / Kurta-Pajama Set', category: 'Ethnic Wear', defaultFit: 'Straight', defaultMaterial: 'Cotton / Linen', allowedGenders: ['MEN', 'BOY'] },
  { code: 'KTI', label: 'Kurti / Kurti-Pant / Suit Set', category: 'Ethnic Wear', defaultFit: 'Anarkali', defaultMaterial: 'Cotton / Rayon', allowedGenders: ['WMN', 'GRL'] },
  { code: 'SHW', label: 'Sherwani / Indo-Western', category: 'Ethnic Wear', defaultFit: 'Tailored Fit', defaultMaterial: 'Silk Jacquard', allowedGenders: ['MEN', 'BOY'] },
  { code: 'DHT', label: 'Dhoti / Lungi / Mundu', category: 'Ethnic Wear', defaultFit: 'Traditional', defaultMaterial: 'Cotton / Silk', allowedGenders: ['MEN'] },
  { code: 'SAR', label: 'Saree (Banarasi / Silk / Cotton)', category: 'Ethnic Wear', defaultFit: 'Banarasi', defaultMaterial: 'Silk', allowedGenders: ['WMN'] },
  { code: 'LHG', label: 'Lehenga Choli / Ghagra Set', category: 'Ethnic Wear', defaultFit: 'Flared', defaultMaterial: 'Silk / Georgette', allowedGenders: ['WMN', 'GRL'] },
  { code: 'SLW', label: 'Salwar Suit / Patiala / Anarkali', category: 'Ethnic Wear', defaultFit: 'Anarkali', defaultMaterial: 'Cotton / Chiffon', allowedGenders: ['WMN', 'GRL'] },
  { code: 'DUP', label: 'Dupatta / Stole / Chunni', category: 'Ethnic Wear', defaultFit: 'Free Size', defaultMaterial: 'Chiffon / Silk', allowedGenders: ['WMN', 'GRL'] },
  { code: 'SHL', label: 'Shawl / Lohi / Muffler', category: 'Ethnic / Winter', defaultFit: 'Free Size', defaultMaterial: 'Wool / Pashmina', allowedGenders: ['MEN', 'WMN', 'UNI'] },

  // Outerwear, Winter & Rainwear
  { code: 'JKT', label: 'Jacket / Denim / Bomber / Puffer', category: 'Outerwear', defaultFit: 'Regular Fit', defaultMaterial: 'Denim / Nylon', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'HOD', label: 'Hoodie / Sweatshirt', category: 'Outerwear', defaultFit: 'Relaxed Fit', defaultMaterial: 'Fleece', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'SWT', label: 'Sweater / Pullover', category: 'Outerwear', defaultFit: 'Regular Fit', defaultMaterial: 'Wool / Acrylic', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'CRD', label: 'Cardigan / Shrug', category: 'Outerwear', defaultFit: 'Regular Fit', defaultMaterial: 'Wool / Knit', allowedGenders: ['WMN', 'GRL'] },
  { code: 'COT', label: 'Winter Coat / Overcoat / Trench', category: 'Outerwear', defaultFit: 'Tailored Fit', defaultMaterial: 'Wool Blend', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL'] },
  { code: 'RNC', label: 'Raincoat / Windcheater', category: 'Rainwear', defaultFit: 'Regular Fit', defaultMaterial: 'Waterproof PVC / Nylon', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },

  // Innerwear, Underwear, Lingerie, Socks & Nightwear
  { code: 'UND', label: 'Briefs / Trunks / Underwear', category: 'Innerwear', defaultFit: 'Regular Fit', defaultMaterial: 'Combed Cotton', allowedGenders: ['MEN', 'BOY'] },
  { code: 'VST', label: 'Vest / Baniyan / Undershirt', category: 'Innerwear', defaultFit: 'Regular Fit', defaultMaterial: 'Combed Cotton', allowedGenders: ['MEN', 'BOY'] },
  { code: 'BOX', label: 'Boxer Shorts / Lounge Boxers', category: 'Innerwear / Lounge', defaultFit: 'Relaxed Fit', defaultMaterial: 'Cotton', allowedGenders: ['MEN', 'BOY'] },
  { code: 'PNG', label: 'Panties / Hipsters / Boyshorts', category: 'Innerwear / Lingerie', defaultFit: 'Regular Fit', defaultMaterial: 'Cotton Spandex', allowedGenders: ['WMN', 'GRL'] },
  { code: 'BRA', label: 'Bra / Sports Bra / Camisole', category: 'Innerwear / Lingerie', defaultFit: 'Comfort Fit', defaultMaterial: 'Cotton / Elastane', allowedGenders: ['WMN'] },
  { code: 'LNG', label: 'Lingerie / Shapewear / Petticoat', category: 'Innerwear / Lingerie', defaultFit: 'Regular Fit', defaultMaterial: 'Satin / Cotton', allowedGenders: ['WMN'] },
  { code: 'THM', label: 'Thermal Innerwear (Top / Bottom)', category: 'Winter Innerwear', defaultFit: 'Slim Fit', defaultMaterial: 'Thermal Cotton Wool', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'SCK', label: 'Socks (Formal / Sports / Ankle / Loafer)', category: 'Socks & Hosiery', defaultFit: 'Free Size', defaultMaterial: 'Combed Cotton', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'STG', label: 'Stockings / Tights / Leg Warmers', category: 'Socks & Hosiery', defaultFit: 'Stretch Fit', defaultMaterial: 'Nylon Spandex', allowedGenders: ['WMN', 'GRL'] },
  { code: 'NGT', label: 'Night Suit / Pyjama Set / Lounge', category: 'Nightwear', defaultFit: 'Relaxed Fit', defaultMaterial: 'Cotton', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL'] },
  { code: 'NGY', label: 'Nighty / Sleep Gown', category: 'Nightwear', defaultFit: 'Relaxed Fit', defaultMaterial: 'Cotton / Satin', allowedGenders: ['WMN', 'GRL'] },

  // Activewear, Swimwear & Accessories
  { code: 'ACT', label: 'Activewear / Gym / Track Wear', category: 'Activewear', defaultFit: 'Athletic Fit', defaultMaterial: 'Polyester Dry-Fit', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'SWM', label: 'Swimwear / Swim Trunks / Swimsuit', category: 'Swimwear', defaultFit: 'Stretch Fit', defaultMaterial: 'Nylon Lycra', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL'] },
  { code: 'TIE', label: 'Tie / Bow-Tie / Pocket Square', category: 'Accessories', defaultFit: 'Standard', defaultMaterial: 'Microfiber / Silk', allowedGenders: ['MEN', 'BOY'] },
  { code: 'BLT', label: 'Belt (Leather / Casual / Formal)', category: 'Accessories', defaultFit: 'Adjustable', defaultMaterial: 'Leather / PU', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'CAP', label: 'Cap / Beanie / Winter Hat', category: 'Accessories', defaultFit: 'Free Size', defaultMaterial: 'Cotton / Wool', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'GLV', label: 'Gloves / Winter Gloves', category: 'Accessories', defaultFit: 'Stretch Fit', defaultMaterial: 'Wool / Fleece', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'HKF', label: 'Handkerchief / Rumal Pack', category: 'Accessories', defaultFit: 'Standard', defaultMaterial: 'Cotton', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
];

export function getClothesVariantsForGender(genderCode: GenderCode): GarmentVariantOption[] {
  return GARMENT_VARIANT_OPTIONS.filter(v => v.allowedGenders.includes(genderCode));
}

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
  { code: 'BRN', label: 'Brown', hex: '#78350f' },
  { code: 'MLT', label: 'Multicolor', hex: '#8b5cf6' },
];

export const GARMENT_SIZE_OPTIONS: GarmentSizeOption[] = [
  // Alpha (Adult & Unisex)
  { code: 'XS', label: 'XS', group: 'Alpha', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'S', label: 'S', group: 'Alpha', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'M', label: 'M', group: 'Alpha', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'L', label: 'L', group: 'Alpha', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },
  { code: 'XL', label: 'XL', group: 'Alpha', allowedGenders: ['MEN', 'WMN', 'UNI'] },
  { code: 'XXL', label: 'XXL', group: 'Alpha', allowedGenders: ['MEN', 'WMN', 'UNI'] },
  { code: '3XL', label: '3XL', group: 'Alpha', allowedGenders: ['MEN', 'WMN', 'UNI'] },
  { code: 'FS', label: 'Free Size (Socks / Saree / One Size)', group: 'Alpha', allowedGenders: ['MEN', 'WMN', 'BOY', 'GRL', 'UNI'] },

  // Adult Waist / Collar / Pant
  { code: '26', label: '26', group: 'Waist', allowedGenders: ['WMN'] },
  { code: '28', label: '28', group: 'Waist', allowedGenders: ['MEN', 'WMN'] },
  { code: '30', label: '30', group: 'Waist', allowedGenders: ['MEN', 'WMN'] },
  { code: '32', label: '32', group: 'Waist', allowedGenders: ['MEN', 'WMN'] },
  { code: '34', label: '34', group: 'Waist', allowedGenders: ['MEN', 'WMN'] },
  { code: '36', label: '36', group: 'Waist', allowedGenders: ['MEN', 'WMN'] },
  { code: '38', label: '38', group: 'Waist', allowedGenders: ['MEN', 'WMN'] },
  { code: '40', label: '40', group: 'Waist', allowedGenders: ['MEN', 'WMN'] },
  { code: '42', label: '42', group: 'Waist', allowedGenders: ['MEN', 'WMN'] },
  { code: '44', label: '44', group: 'Waist', allowedGenders: ['MEN'] },

  // Innerwear Chest cm & Bra Sizes
  { code: '80CM', label: '80 cm (S Vest/Brief)', group: 'Innerwear/Bra', allowedGenders: ['MEN'] },
  { code: '85CM', label: '85 cm (M Vest/Brief)', group: 'Innerwear/Bra', allowedGenders: ['MEN'] },
  { code: '90CM', label: '90 cm (L Vest/Brief)', group: 'Innerwear/Bra', allowedGenders: ['MEN'] },
  { code: '95CM', label: '95 cm (XL Vest/Brief)', group: 'Innerwear/Bra', allowedGenders: ['MEN'] },
  { code: '100CM', label: '100 cm (XXL Vest/Brief)', group: 'Innerwear/Bra', allowedGenders: ['MEN'] },
  { code: '32B', label: '32B (Bra)', group: 'Innerwear/Bra', allowedGenders: ['WMN'] },
  { code: '34B', label: '34B (Bra)', group: 'Innerwear/Bra', allowedGenders: ['WMN'] },
  { code: '34C', label: '34C (Bra)', group: 'Innerwear/Bra', allowedGenders: ['WMN'] },
  { code: '36B', label: '36B (Bra)', group: 'Innerwear/Bra', allowedGenders: ['WMN'] },
  { code: '36C', label: '36C (Bra)', group: 'Innerwear/Bra', allowedGenders: ['WMN'] },
  { code: '38C', label: '38C (Bra)', group: 'Innerwear/Bra', allowedGenders: ['WMN'] },

  // Kids Age (Boys & Girls)
  { code: '01Y', label: '1-2Y', group: 'Kids', allowedGenders: ['BOY', 'GRL'] },
  { code: '02Y', label: '2-3Y', group: 'Kids', allowedGenders: ['BOY', 'GRL'] },
  { code: '04Y', label: '4-5Y', group: 'Kids', allowedGenders: ['BOY', 'GRL'] },
  { code: '06Y', label: '6-7Y', group: 'Kids', allowedGenders: ['BOY', 'GRL'] },
  { code: '08Y', label: '8-9Y', group: 'Kids', allowedGenders: ['BOY', 'GRL'] },
  { code: '10Y', label: '10-11Y', group: 'Kids', allowedGenders: ['BOY', 'GRL'] },
  { code: '12Y', label: '12-13Y', group: 'Kids', allowedGenders: ['BOY', 'GRL'] },
  { code: '14Y', label: '13-14Y', group: 'Kids', allowedGenders: ['BOY', 'GRL'] },
];

export function getClothesSizesForGender(genderCode: GenderCode): GarmentSizeOption[] {
  return GARMENT_SIZE_OPTIONS.filter(s => s.allowedGenders.includes(genderCode));
}

export const GARMENT_FIT_PRESETS: string[] = [
  'Regular Fit',
  'Slim Fit',
  'Straight Fit',
  'Relaxed Fit',
  'Tailored Fit',
  'Athletic Fit',
  'Straight',
  'A-Line',
  'Anarkali',
  'Flared',
  'Jogger Fit',
  'Banarasi',
  'Comfort Fit',
  'Free Size',
];

export const GARMENT_MATERIAL_PRESETS: string[] = [
  'Cotton',
  'Combed Cotton',
  'Cotton Blend',
  'Cotton Lycra',
  'Denim',
  'Linen',
  'Georgette',
  'Rayon',
  'Silk',
  'Net/Cotton',
  'Wool',
  'Fleece',
  'Polyester Dry-Fit',
  'Waterproof PVC / Nylon',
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
  { sizeCode: '3XL', category: 'Men Tops / Unisex', IN: '3XL (46)', US: '3XL (46)', UK: '46', EU: '56' },
  { sizeCode: 'FS', category: 'Free Size / Socks / Saree', IN: 'Free Size', US: 'One Size', UK: 'One Size', EU: 'One Size' },
  // Women Tops / Dresses
  { sizeCode: 'WMN:XS', category: 'Women Tops / Dresses', IN: 'XS (32)', US: '0-2', UK: '4-6', EU: '32-34' },
  { sizeCode: 'WMN:S', category: 'Women Tops / Dresses', IN: 'S (34)', US: '4', UK: '8', EU: '36' },
  { sizeCode: 'WMN:M', category: 'Women Tops / Dresses', IN: 'M (36)', US: '6-8', UK: '10-12', EU: '38-40' },
  { sizeCode: 'WMN:L', category: 'Women Tops / Dresses', IN: 'L (38)', US: '10', UK: '14', EU: '42' },
  { sizeCode: 'WMN:XL', category: 'Women Tops / Dresses', IN: 'XL (40)', US: '12', UK: '16', EU: '44' },
  { sizeCode: 'WMN:XXL', category: 'Women Tops / Dresses', IN: 'XXL (42)', US: '14-16', UK: '18-20', EU: '46-48' },
  // Waist / Formal Shirt
  { sizeCode: '26', category: 'Women Waist', IN: '26', US: '2', UK: '6', EU: '34' },
  { sizeCode: '28', category: 'Bottoms / Waist', IN: '28', US: '28', UK: '28', EU: '38' },
  { sizeCode: '30', category: 'Bottoms / Waist', IN: '30', US: '30', UK: '30', EU: '40' },
  { sizeCode: '32', category: 'Bottoms / Waist', IN: '32', US: '32', UK: '32', EU: '42' },
  { sizeCode: '34', category: 'Bottoms / Waist', IN: '34', US: '34', UK: '34', EU: '44' },
  { sizeCode: '36', category: 'Bottoms / Waist', IN: '36', US: '36', UK: '36', EU: '46' },
  { sizeCode: '38', category: 'Bottoms / Shirt 38', IN: '38', US: '38 / M', UK: '38', EU: '48' },
  { sizeCode: '40', category: 'Bottoms / Shirt 40', IN: '40', US: '40 / L', UK: '40', EU: '50' },
  { sizeCode: '42', category: 'Bottoms / Shirt 42', IN: '42', US: '42 / XL', UK: '42', EU: '52' },
  { sizeCode: '44', category: 'Men Waist 44', IN: '44', US: '44 / XXL', UK: '44', EU: '54' },
  // Innerwear & Bra
  { sizeCode: '80CM', category: 'Men Innerwear', IN: '80 cm (S)', US: 'S (30-32)', UK: '32', EU: '4' },
  { sizeCode: '85CM', category: 'Men Innerwear', IN: '85 cm (M)', US: 'M (34-36)', UK: '34', EU: '5' },
  { sizeCode: '90CM', category: 'Men Innerwear', IN: '90 cm (L)', US: 'L (38-40)', UK: '36', EU: '6' },
  { sizeCode: '95CM', category: 'Men Innerwear', IN: '95 cm (XL)', US: 'XL (42-44)', UK: '38', EU: '7' },
  { sizeCode: '100CM', category: 'Men Innerwear', IN: '100 cm (XXL)', US: 'XXL (46)', UK: '40', EU: '8' },
  { sizeCode: '32B', category: 'Women Lingerie', IN: '32B', US: '32B', UK: '32B', EU: '70B' },
  { sizeCode: '34B', category: 'Women Lingerie', IN: '34B', US: '34B', UK: '34B', EU: '75B' },
  { sizeCode: '34C', category: 'Women Lingerie', IN: '34C', US: '34C', UK: '34C', EU: '75C' },
  { sizeCode: '36B', category: 'Women Lingerie', IN: '36B', US: '36B', UK: '36B', EU: '80B' },
  { sizeCode: '36C', category: 'Women Lingerie', IN: '36C', US: '36C', UK: '36C', EU: '80C' },
  { sizeCode: '38C', category: 'Women Lingerie', IN: '38C', US: '38C', UK: '38C', EU: '85C' },
  // Kids
  { sizeCode: '01Y', category: 'Kids (Age)', IN: '1-2 Yrs', US: '18M-2T', UK: '1-2 Y', EU: '86-92' },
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

export function normalizeClothesGenderCode(raw: string): GenderCode {
  const s = String(raw || '').toUpperCase().trim();
  if (s === 'MEN' || s === 'MENS' || s === "MEN'S" || s === 'MALE') return 'MEN';
  if (s === 'WMN' || s === 'WOMEN' || s === 'WOMENS' || s === "WOMEN'S" || s === 'FEMALE' || s === 'LADIES') return 'WMN';
  if (s === 'BOY' || s === 'BOYS' || s === 'KBY' || s === 'KIDS BOY' || s === 'MALE KIDS' || s === 'KID BOY' || s === 'KID') return 'BOY';
  if (s === 'GRL' || s === 'GIRL' || s === 'GIRLS' || s === 'KGR' || s === 'KIDS GIRL' || s === 'FEMALE KIDS' || s === 'KID GIRL') return 'GRL';
  return 'UNI';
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
  { skuCode: 'MEN-TSH-BLK-L', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Tops', variantCode: 'TSH', variantLabel: 'T-Shirt / Polo Tee', colorCode: 'BLK', colorLabel: 'Black', sizeCode: 'L', sizeSystem: 'IN', equivalentSizes: 'IN:L (40) | US:L (40) | UK:40 | EU:50', fitOrStyle: 'Regular Fit', material: 'Cotton', productName: "Men's Black Cotton T-Shirt (L)", purchasePrice: 320, mrp: 699, retailSalePrice: 549, openingStock: 25, gstRate: 5 },
  { skuCode: 'MEN-SHT-WHT-40', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Tops', variantCode: 'SHT', variantLabel: 'Formal / Casual Shirt', colorCode: 'WHT', colorLabel: 'White', sizeCode: '40', sizeSystem: 'IN', equivalentSizes: 'IN:40 | US:40 / L | UK:40 | EU:50', fitOrStyle: 'Slim Fit', material: 'Cotton Blend', productName: "Men's White Formal Shirt (40)", purchasePrice: 550, mrp: 1299, retailSalePrice: 999, openingStock: 18, gstRate: 12 },
  { skuCode: 'MEN-UND-NVY-90CM', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Innerwear', variantCode: 'UND', variantLabel: 'Briefs / Trunks / Underwear', colorCode: 'NVY', colorLabel: 'Navy Blue', sizeCode: '90CM', sizeSystem: 'IN', equivalentSizes: 'IN:90 cm (L) | US:L (38-40) | UK:36 | EU:6', fitOrStyle: 'Regular Fit', material: 'Combed Cotton', productName: "Men's Navy Cotton Trunks (90cm)", purchasePrice: 140, mrp: 299, retailSalePrice: 249, openingStock: 35, gstRate: 5 },
  { skuCode: 'MEN-SCK-BLK-FS', brandPrefix: '', genderCode: 'MEN', genderLabel: 'Men', category: 'Socks & Hosiery', variantCode: 'SCK', variantLabel: 'Socks', colorCode: 'BLK', colorLabel: 'Black', sizeCode: 'FS', sizeSystem: 'IN', equivalentSizes: 'IN:Free Size | US:One Size | UK:One Size | EU:One Size', fitOrStyle: 'Free Size', material: 'Combed Cotton', productName: "Men's Black Formal Cotton Socks (FS)", purchasePrice: 65, mrp: 149, retailSalePrice: 119, openingStock: 50, gstRate: 5 },
  { skuCode: 'WMN-TOP-PNK-S', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Tops', variantCode: 'TOP', variantLabel: 'Top / Tunic / Crop Top', colorCode: 'PNK', colorLabel: 'Pink', sizeCode: 'S', sizeSystem: 'IN', equivalentSizes: 'IN:S (34) | US:4 | UK:8 | EU:36', fitOrStyle: 'Relaxed Fit', material: 'Georgette', productName: "Women's Pink Georgette Top (S)", purchasePrice: 410, mrp: 999, retailSalePrice: 799, openingStock: 15, gstRate: 5 },
  { skuCode: 'WMN-DRS-RED-M', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Dresses', variantCode: 'DRS', variantLabel: 'Dress / Midi / Party Gown', colorCode: 'RED', colorLabel: 'Red', sizeCode: 'M', sizeSystem: 'IN', equivalentSizes: 'IN:M (36) | US:6-8 | UK:10-12 | EU:38-40', fitOrStyle: 'A-Line', material: 'Rayon', productName: "Women's Red A-Line Midi Dress (M)", purchasePrice: 690, mrp: 1599, retailSalePrice: 1299, openingStock: 14, gstRate: 12 },
  { skuCode: 'WMN-KTI-GRN-L', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Ethnic Wear', variantCode: 'KTI', variantLabel: 'Kurti / Kurti-Pant / Suit Set', colorCode: 'GRN', colorLabel: 'Green', sizeCode: 'L', sizeSystem: 'IN', equivalentSizes: 'IN:L (38) | US:10 | UK:14 | EU:42', fitOrStyle: 'Anarkali', material: 'Cotton', productName: "Women's Green Anarkali Kurti (L)", purchasePrice: 540, mrp: 1299, retailSalePrice: 999, openingStock: 22, gstRate: 5 },
  { skuCode: 'WMN-SAR-MLT-FS', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Ethnic Wear', variantCode: 'SAR', variantLabel: 'Saree', colorCode: 'MLT', colorLabel: 'Multicolor', sizeCode: 'FS', sizeSystem: 'IN', equivalentSizes: 'IN:Free Size | US:One Size | UK:One Size | EU:One Size', fitOrStyle: 'Banarasi', material: 'Silk', productName: "Women's Banarasi Silk Saree (Free Size)", purchasePrice: 1450, mrp: 3499, retailSalePrice: 2799, openingStock: 10, gstRate: 5 },
  { skuCode: 'WMN-SCK-PNK-FS', brandPrefix: '', genderCode: 'WMN', genderLabel: 'Women', category: 'Socks & Hosiery', variantCode: 'SCK', variantLabel: 'Socks', colorCode: 'PNK', colorLabel: 'Pink', sizeCode: 'FS', sizeSystem: 'IN', equivalentSizes: 'IN:Free Size | US:One Size | UK:One Size | EU:One Size', fitOrStyle: 'Free Size', material: 'Combed Cotton', productName: "Women's Pink Ankle Cotton Socks (FS)", purchasePrice: 60, mrp: 149, retailSalePrice: 119, openingStock: 40, gstRate: 5 },
  { skuCode: 'BOY-TSH-YLW-04Y', brandPrefix: '', genderCode: 'BOY', genderLabel: 'Kids Boy', category: 'Tops', variantCode: 'TSH', variantLabel: 'T-Shirt / Polo Tee', colorCode: 'YLW', colorLabel: 'Yellow', sizeCode: '04Y', sizeSystem: 'IN', equivalentSizes: 'IN:4-5 Yrs | US:4T-5 | UK:4-5 Y | EU:104-110', fitOrStyle: 'Regular Fit', material: 'Cotton', productName: "Boys' Yellow Cotton T-Shirt (4-5Y)", purchasePrice: 190, mrp: 449, retailSalePrice: 349, openingStock: 30, gstRate: 5 },
  { skuCode: 'BOY-JNS-BLU-08Y', brandPrefix: '', genderCode: 'BOY', genderLabel: 'Kids Boy', category: 'Bottoms', variantCode: 'JNS', variantLabel: 'Jeans', colorCode: 'BLU', colorLabel: 'Blue', sizeCode: '08Y', sizeSystem: 'IN', equivalentSizes: 'IN:8-9 Yrs | US:8 | UK:8-9 Y | EU:128-134', fitOrStyle: 'Regular Fit', material: 'Denim', productName: "Boys' Blue Jogger Jeans (8-9Y)", purchasePrice: 430, mrp: 999, retailSalePrice: 799, openingStock: 16, gstRate: 5 },
  { skuCode: 'GRL-FRK-PNK-06Y', brandPrefix: '', genderCode: 'GRL', genderLabel: 'Kids Girl', category: 'Dresses', variantCode: 'FRK', variantLabel: 'Frock / Kids Party Dress', colorCode: 'PNK', colorLabel: 'Pink', sizeCode: '06Y', sizeSystem: 'IN', equivalentSizes: 'IN:6-7 Yrs | US:6-7 | UK:6-7 Y | EU:116-122', fitOrStyle: 'Flared', material: 'Net/Cotton', productName: "Girls' Pink Flared Frock (6-7Y)", purchasePrice: 480, mrp: 1199, retailSalePrice: 899, openingStock: 18, gstRate: 5 },
  { skuCode: 'GRL-LEG-WHT-08Y', brandPrefix: '', genderCode: 'GRL', genderLabel: 'Kids Girl', category: 'Bottoms', variantCode: 'LEG', variantLabel: 'Leggings / Jeggings', colorCode: 'WHT', colorLabel: 'White', sizeCode: '08Y', sizeSystem: 'IN', equivalentSizes: 'IN:8-9 Yrs | US:8 | UK:8-9 Y | EU:128-134', fitOrStyle: 'Slim Fit', material: 'Cotton Lycra', productName: "Girls' White Cotton Leggings (8-9Y)", purchasePrice: 180, mrp: 399, retailSalePrice: 299, openingStock: 24, gstRate: 5 },
];

export interface WardrobeChecklistGroup {
  gender: string;
  section: string;
  items: string;
}

export const GARMENT_WARDROBE_CHECKLIST: WardrobeChecklistGroup[] = [
  { gender: 'Men', section: 'Tops & Formal', items: 'Crew-neck tees, polo shirts, casual shirts, formal shirts, blazers, suits, ties' },
  { gender: 'Men', section: 'Bottoms', items: 'Blue/black jeans, chinos, formal trousers, cargo pants, joggers, shorts' },
  { gender: 'Men', section: 'Ethnic', items: 'Cotton kurtas, kurta-pajama, sherwani, Nehru jacket, dhoti/lungi' },
  { gender: 'Men', section: 'Innerwear, Socks & Night', items: 'Briefs/trunks (UND), vests/baniyan (VST), boxers, thermal innerwear, formal/sports socks, night suits' },
  { gender: 'Men', section: 'Outerwear & Swim', items: 'Denim/bomber jackets, hoodies, sweaters, overcoats, raincoats, swim trunks' },
  { gender: 'Women', section: 'Tops & Dresses', items: 'Basic tees, tops, crop tops, formal shirts, blouses, western/midi dresses, jumpsuits, skirts' },
  { gender: 'Women', section: 'Bottoms', items: 'High-waist jeans, formal trousers, leggings/jeggings, palazzos, joggers, shorts' },
  { gender: 'Women', section: 'Ethnic Wear', items: 'Daily/festive kurtis, salwar suits, sarees, saree blouses, lehengas, dupattas/stoles' },
  { gender: 'Women', section: 'Lingerie, Socks & Night', items: 'Bras/sports bras (BRA), panties/hipsters (PNG), petticoats/shapewear (LNG), ankle/loafer socks, stockings, nighty/night suits' },
  { gender: 'Women', section: 'Outerwear', items: 'Cardigans/shrugs, denim jackets, hoodies, sweaters, winter coats, shawls, raincoats' },
  { gender: 'Kids Boy', section: 'Everyday & School', items: 'Boys tees, shirts, jeans, cargos, shorts, joggers, school uniform, dungarees/rompers' },
  { gender: 'Kids Boy', section: 'Festive & Winter/Inner', items: 'Boys kurta-pajama, Nehru jacket, blazer/suit, hoodies, sweaters, boys briefs/vests, boys socks, night suits' },
  { gender: 'Kids Girl', section: 'Everyday & Party', items: 'Girls tops, frocks, party dresses, skirts, jeans, leggings, plazzos, school uniform, jumpsuits' },
  { gender: 'Kids Girl', section: 'Festive & Winter/Inner', items: 'Girls lehenga choli, kurti sets, salwar suits, cardigans, hoodies, girls panties, girls socks/tights, nighties' },
];
