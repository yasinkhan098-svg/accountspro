/**
 * Maps Clothes & Shoes sub-variants to official India GST 8-digit HSN codes & descriptions
 * from INDIA_HSN_SAC_CATALOG, and resolves default Unit ('PCS' or 'PAIR').
 */
import { INDIA_HSN_SAC_CATALOG } from '@/lib/indiaHsnCatalog';
import type { ClothesMeta } from './clothesCatalog';
import type { ShoesMeta } from './shoesCatalog';

export interface ResolvedApparelTaxInfo {
  hsnCode: string;
  hsnDescription: string;
  unit: 'PCS' | 'PAIR';
  unitFormalName: string;
  uqc: string;
}

const CLOTHES_HSN_MAP: Record<string, string> = {
  // Knitted T-shirts, Vests, Briefs, Boxes, Camisole
  TSH: '61091000',
  UND: '61091000',
  VST: '61091000',
  BOX: '61091000',
  TAN: '61091000',
  ACT: '61091000',
  SWM: '61091000',
  // Woven Shirts
  SHT: '62052090',
  // Men/Boys Trousers, Jeans, Suits, Shorts, Cargos, Track Pants, Kurtas, Ties
  JNS: '62034200',
  TRS: '62034200',
  CRG: '62034200',
  JOG: '62034200',
  SHR: '62034200',
  SUT: '62034200',
  BLZ: '62034200',
  NRU: '62034200',
  UNF: '62034200',
  KRT: '62034200',
  SHW: '62034200',
  DHT: '62034200',
  TIE: '62034200',
  BLT: '62034200',
  CAP: '62034200',
  HKF: '62034200',
  // Women/Girls Tops, Blouses, Lingerie, Nightwear
  TOP: '62063090',
  BLS: '62063090',
  PNG: '62063090',
  BRA: '62063090',
  LNG: '62063090',
  NGT: '62063090',
  NGY: '62063090',
  // Dresses, Frocks, Kurti, Lehenga, Salwar Suit, Skirt, Jumpsuit
  DRS: '62044290',
  FRK: '62044290',
  JMP: '62044290',
  KTI: '62044290',
  LHG: '62044290',
  SLW: '62044290',
  SKT: '62044290',
  // Leggings, Palazzos
  LEG: '62046200',
  PLZ: '62046200',
  // Sarees, Dupattas, Shawls
  SAR: '62149090',
  DUP: '62149090',
  SHL: '62149090',
  // Hoodies, Sweaters, Cardigans, Winter Coats, Raincoats, Thermals
  HOD: '61102000',
  SWT: '61102000',
  CRD: '61102000',
  COT: '61102000',
  RNC: '61102000',
  THM: '61102000',
  // Socks, Stockings, Gloves
  SCK: '61159500',
  STG: '61159500',
  GLV: '61159500',
  // Baby Wear
  ROM: '61112000',
};

const SHOES_HSN_MAP: Record<string, string> = {
  FRM: '64039990',
  LOF: '64039990',
  BOT: '64039990',
  ETH: '64039990',
  SAF: '64039990',
  SNK: '64041190',
  RUN: '64041190',
  SCH: '64041190',
  FLP: '64022090',
  CLG: '64022090',
  SND: '64029990',
  HEL: '64029990',
  FLT: '64029990',
  SCK: '61159500',
};

export function resolveApparelTaxAndUnit(
  clothesMeta?: ClothesMeta,
  shoesMeta?: ShoesMeta
): ResolvedApparelTaxInfo {
  const findHsnDesc = (code: string, fallback: string) => {
    const entry = INDIA_HSN_SAC_CATALOG.find(e => e.code === code);
    return entry?.description || fallback;
  };

  if (shoesMeta) {
    const code = SHOES_HSN_MAP[shoesMeta.typeCode] || '64039990';
    return {
      hsnCode: code,
      hsnDescription: findHsnDesc(code, `${shoesMeta.typeLabel} footwear`),
      unit: 'PAIR',
      unitFormalName: 'Pairs',
      uqc: 'PRS',
    };
  }

  if (clothesMeta) {
    const isBaby = clothesMeta.sizeCode === '01Y' || clothesMeta.sizeCode === '02Y';
    const code = isBaby
      ? '61112000'
      : (CLOTHES_HSN_MAP[clothesMeta.variantCode] || '61091000');
    return {
      hsnCode: code,
      hsnDescription: findHsnDesc(code, `${clothesMeta.variantLabel} garments`),
      unit: 'PCS',
      unitFormalName: 'Pieces',
      uqc: 'PCS',
    };
  }

  return {
    hsnCode: '61091000',
    hsnDescription: 'Ready-made garments and retail goods',
    unit: 'PCS',
    unitFormalName: 'Pieces',
    uqc: 'PCS',
  };
}
