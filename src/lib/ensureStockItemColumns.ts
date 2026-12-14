import { prisma } from './prisma';

let stockItemColumnsEnsured = (global as any)._stockItemHsnColumnsEnsured || false;

/**
 * Safely ensures StockItem HSN/SAC detail columns exist on SQLite/Turso databases
 * without breaking existing records or requiring downtime migrations.
 */
export async function ensureStockItemHsnColumns() {
  if (stockItemColumnsEnsured || (global as any)._stockItemHsnColumnsEnsured) return;

  const alterStatements = [
    `ALTER TABLE "StockItem" ADD COLUMN "hsnDetailsSource" TEXT;`,
    `ALTER TABLE "StockItem" ADD COLUMN "hsnDescription" TEXT;`,
    `ALTER TABLE "StockItem" ADD COLUMN "gstClassification" TEXT;`,
  ];

  for (const sql of alterStatements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch {
      // Column already exists or handled idempotently
    }
  }

  stockItemColumnsEnsured = true;
  (global as any)._stockItemHsnColumnsEnsured = true;
}
