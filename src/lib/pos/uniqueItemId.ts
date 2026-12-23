/**
 * Safe Unique Numeric Item ID & Duplicate-Barcode Self-Healing Helpers.
 *
 * Root problem solved:
 * Legacy / .NET Ticks IDs (e.g. 639335148739105800, 18 digits) exceed JS Number.MAX_SAFE_INTEGER
 * (9007199254740991). Doing `nextId + 1` in JS stays stuck at the exact same integer, causing
 * multiple stock items and POS Purchase items to share an identical ID.
 * When IDs collide, POS Sale, Rubic POS, Barcode Scan, Stock Calculator, and Purchase POS List
 * merge distinct items into one row and cross-contaminate barcodes/prices/stock.
 */

export const MAX_SAFE_ITEM_ID = 100_000_000_000_000; // 1e14 — well below MAX_SAFE_INTEGER (9e15)

export function isSafeItemId(id: any): boolean {
  const n = Number(id);
  return Number.isSafeInteger(n) && n > 0 && n < MAX_SAFE_ITEM_ID;
}

/**
 * Generates a deterministic positive 13-digit safe integer ID (4_000_000_000_000 .. 4_999_999_999_999)
 * from the item's unique name (and optional barcode). Keeps IDs consistent across stock_items & pos_purchase_list.
 */
export function generateDeterministicItemId(name: string, barcode?: string): number {
  const key = `${String(name || '').trim().toLowerCase()}|${String(barcode || '').trim().toLowerCase()}`;
  let h1 = 2166136261;
  let h2 = 3735928559;
  for (let i = 0; i < key.length; i++) {
    const ch = key.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619);
    h2 = Math.imul(h2 ^ (ch + i), 2246822519);
  }
  const combined = ((h1 >>> 0) * 4096) + (h2 >>> 0) % 1_000_000_000_000;
  return 4_000_000_000_000 + (combined % 900_000_000_000);
}

/**
 * Computes the next strictly safe unique numeric ID strictly ignoring unsafe (>= 1e14) values.
 */
export function nextSafeNumericId(existingItems: any[], minSeed = Date.now()): number {
  let maxSafe = Math.min(minSeed, MAX_SAFE_ITEM_ID - 1_000_000);
  if (!isSafeItemId(maxSafe)) maxSafe = Date.now();
  for (const it of existingItems || []) {
    const n = Number(it?.id);
    if (isSafeItemId(n) && n > maxSafe) {
      maxSafe = n;
    }
  }
  return maxSafe + 1;
}

/**
 * Returns the set of numeric IDs that are duplicated or unsafe in a collection.
 */
export function getConflictingItemIds(items: any[]): Set<number> {
  const counts = new Map<number, number>();
  const bad = new Set<number>();
  for (const it of items || []) {
    const n = Number(it?.id);
    if (!isSafeItemId(n)) {
      if (n > 0) bad.add(n);
      continue;
    }
    counts.set(n, (counts.get(n) || 0) + 1);
  }
  counts.forEach((cnt, id) => {
    if (cnt > 1) bad.add(id);
  });
  return bad;
}

/**
 * Heals unsafe (>= 1e14 / <= 0 / NaN) or duplicate item IDs across a list,
 * AND heals duplicated corrupted barcodes when item has its own clothesMeta/shoesMeta SKU code.
 */
export function healItemIdsAndBarcodes<T extends Record<string, any>>(items: T[]): T[] {
  if (!Array.isArray(items) || items.length === 0) return items;

  const badIds = getConflictingItemIds(items);

  // Detect barcodes duplicated across distinct item names
  const barcodeNames = new Map<string, Set<string>>();
  for (const it of items) {
    if (!it) continue;
    const b = String(it.barcode || '').trim().toUpperCase();
    const nm = String(it.name || '').trim().toLowerCase();
    if (b && nm) {
      if (!barcodeNames.has(b)) barcodeNames.set(b, new Set());
      barcodeNames.get(b)!.add(nm);
    }
  }

  const usedIds = new Set<number>();
  return items.map((it) => {
    if (!it) return it;
    let nextId = Number(it.id);
    const needsNewId = !isSafeItemId(nextId) || badIds.has(nextId) || usedIds.has(nextId);

    if (needsNewId) {
      let candidate = generateDeterministicItemId(String(it.name || ''), String(it.clothesMeta?.skuCode || it.shoesMeta?.skuCode || ''));
      while (usedIds.has(candidate) || !isSafeItemId(candidate)) {
        candidate += 1;
      }
      nextId = candidate;
    }
    usedIds.add(nextId);

    let healedBarcode = it.barcode;
    let healedSku = it.sku;
    const ownSku = String(it.clothesMeta?.skuCode || it.shoesMeta?.skuCode || '').trim();
    const curBarcodeUpper = String(it.barcode || '').trim().toUpperCase();
    const isSharedBarcode = curBarcodeUpper && (barcodeNames.get(curBarcodeUpper)?.size || 0) > 1;
    if (ownSku && (isSharedBarcode || !curBarcodeUpper)) {
      healedBarcode = ownSku;
      healedSku = ownSku;
    }

    if (nextId === it.id && healedBarcode === it.barcode && healedSku === it.sku) {
      return it;
    }
    return {
      ...it,
      id: nextId,
      ...(healedBarcode !== undefined ? { barcode: healedBarcode } : {}),
      ...(healedSku !== undefined ? { sku: healedSku } : {}),
    };
  });
}
