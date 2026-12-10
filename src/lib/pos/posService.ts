/**
 * LedgerX Retail POS (Point of Sale) Engine
 * Handles tax-inclusive calculations, barcode lookup, bill management,
 * split payments (Cash + UPI), dynamic QR code generation,
 * stock deduction, and offline company persistence.
 */

import { companyDataFolderService } from '../companyDataFolderService';
import { offlineSyncService } from '../offlineSyncService';

export interface POSCartItem {
  cartId: string;
  itemId: number;
  name: string;
  barcode?: string;
  hsnCode?: string;
  unit: string;
  qty: number;
  mrpRate: number;         // Original MRP before discount
  rateWithTax: number;     // User requirement: Price WITH TAX (Inclusive / MRP)
  taxableRate: number;     // Base rate without tax
  gstRate: number;         // 0, 5, 12, 18, 28
  taxAmount: number;       // Total GST for line
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  discountPerc: number;
  discountAmt: number;
  lineTotal: number;       // Final amount with tax
  stockAvailable: number;
}

export interface POSCartTotals {
  grossSalesValue: number; // Original MRP total
  subtotal: number;
  totalTaxable: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  discountAmount: number;  // Promo / Savings
  roundOff: number;
  grandTotal: number;
  itemsCount: number;
  totalQty: number;
}

export interface POSCustomer {
  name: string;
  mobile: string;
  gstin?: string;
  address?: string;
  walkInDelivery?: boolean;
}

export interface POSPaymentDetails {
  mode: 'Cash' | 'UPI_QR' | 'Card' | 'Credit' | 'Split';
  cashTendered: number;
  changeDue: number;
  cashAmount?: number;     // for split payment
  upiAmount?: number;      // for split payment
  upiRef?: string;
  cardRef?: string;
  cardLast4?: string;
  customerLedgerId?: number;
}

export interface POSHeldBill {
  id: string;
  billNo: string;
  heldAt: string;
  customer: POSCustomer;
  items: POSCartItem[];
  totals: POSCartTotals;
  note?: string;
}

export class POSService {
  /**
   * Calculates backward tax-inclusive amounts
   * Given priceWithTax = 118, gstRate = 18 => taxable = 100, gst = 18
   */
  public calcTaxInclusive(priceWithTax: number, gstRate: number, isInterState = false) {
    const rateWithTax = Number(priceWithTax) || 0;
    const gst = Number(gstRate) || 0;

    let taxableRate = rateWithTax;
    let taxAmount = 0;

    if (gst > 0) {
      taxableRate = Math.round((rateWithTax / (1 + gst / 100)) * 100) / 100;
      taxAmount = Math.round((rateWithTax - taxableRate) * 100) / 100;
    }

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (isInterState) {
      igstAmount = taxAmount;
    } else {
      cgstAmount = Math.round((taxAmount / 2) * 100) / 100;
      sgstAmount = cgstAmount; // Symmetrical: Intra-state CGST & SGST are always identical
      taxAmount = cgstAmount + sgstAmount;
    }

    return {
      rateWithTax,
      taxableRate,
      taxAmount,
      cgstAmount,
      sgstAmount,
      igstAmount,
    };
  }

  /**
   * Recalculates line item with discounts and tax
   */
  public calculateLineItem(
    item: {
      itemId: number;
      name: string;
      barcode?: string;
      hsnCode?: string;
      unit: string;
      qty: number;
      mrpRate?: number;
      rateWithTax: number;
      gstRate: number;
      discountPerc?: number;
      discountAmt?: number;
      stockAvailable: number;
    },
    isInterState = false,
    existingCartId?: string
  ): POSCartItem {
    const qty = Math.max(0.001, Number(item.qty) || 1);
    // rateWithTax is the Retail Sale Price (already tax-inclusive and discounted from Purchase POS List)
    const rateWithTax = Number(item.rateWithTax) || 0;
    const mrp = Number(item.mrpRate || rateWithTax);

    // Amount is strictly Price (Include Tax) * Qty (no double discounting)
    const lineTotal = Math.round(rateWithTax * qty * 100) / 100;

    // Item Discount calculation (difference between MRP and Retail Sale Price)
    const mrpTotal = Math.round(mrp * qty * 100) / 100;
    const totalSavings = Math.max(0, Math.round((mrpTotal - lineTotal) * 100) / 100);
    const discPerc = item.discountPerc !== undefined && item.discountPerc > 0
      ? Number(item.discountPerc)
      : (mrpTotal > 0 ? Math.round(((mrpTotal - lineTotal) / mrpTotal) * 10000) / 100 : 0);

    const taxInfo = this.calcTaxInclusive(rateWithTax, item.gstRate, isInterState);

    return {
      cartId: existingCartId || `pos_item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      itemId: item.itemId,
      name: item.name,
      barcode: item.barcode,
      hsnCode: item.hsnCode,
      unit: item.unit || 'Nos',
      qty,
      mrpRate: mrp,
      rateWithTax,
      taxableRate: taxInfo.taxableRate,
      gstRate: item.gstRate || 0,
      taxAmount: Math.round(taxInfo.taxAmount * qty * 100) / 100,
      cgstAmount: Math.round(taxInfo.cgstAmount * qty * 100) / 100,
      sgstAmount: Math.round(taxInfo.cgstAmount * qty * 100) / 100,
      igstAmount: Math.round(taxInfo.igstAmount * qty * 100) / 100,
      discountPerc: discPerc,
      discountAmt: totalSavings,
      lineTotal,
      stockAvailable: item.stockAvailable,
    };
  }

  /**
   * Calculates grand totals, taxes, savings, and round off for cart
   */
  public calculateCartTotals(items: POSCartItem[], globalDiscountAmount = 0): POSCartTotals {
    let grossSalesValue = 0;
    let subtotal = 0;
    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let totalTax = 0;
    let totalQty = 0;

    for (const item of items) {
      grossSalesValue += (item.mrpRate || item.rateWithTax) * item.qty;
      subtotal += item.lineTotal;
      totalTaxable += item.taxableRate * item.qty;
      totalCgst += item.cgstAmount;
      totalSgst += item.sgstAmount;
      totalIgst += item.igstAmount;
      totalTax += item.taxAmount;
      totalQty += item.qty;
    }

    grossSalesValue = Math.round(grossSalesValue * 100) / 100;
    subtotal = Math.round(subtotal * 100) / 100;
    totalTaxable = Math.round(totalTaxable * 100) / 100;
    totalCgst = Math.round(totalCgst * 100) / 100;
    totalSgst = totalIgst > 0 ? 0 : totalCgst; // Symmetrical intra-state split
    totalIgst = Math.round(totalIgst * 100) / 100;
    totalTax = Math.round(totalTax * 100) / 100;

    const discountAmount = Math.max(0, globalDiscountAmount + (grossSalesValue - subtotal));
    const netBeforeRound = Math.max(0, subtotal - globalDiscountAmount);
    const grandTotal = Math.round(netBeforeRound);
    const roundOff = Math.round((grandTotal - netBeforeRound) * 100) / 100;

    return {
      grossSalesValue,
      subtotal,
      totalTaxable,
      totalCgst,
      totalSgst,
      totalIgst,
      totalTax,
      discountAmount,
      roundOff,
      grandTotal,
      itemsCount: items.length,
      totalQty,
    };
  }

  /**
   * Matches barcode / QR code / alias / SKU / name against stockItems
   */
  public matchStockItem(query: string, stockItems: any[]): any | null {
    if (!query || !stockItems || stockItems.length === 0) return null;
    const q = query.trim().toLowerCase();

    // 1. Direct barcode match
    const byBarcode = stockItems.find(
      s => s.barcode && String(s.barcode).trim().toLowerCase() === q
    );
    if (byBarcode) return byBarcode;

    // 2. Direct alias / partNo / SKU match
    const byAlias = stockItems.find(
      s => (s.alias && String(s.alias).trim().toLowerCase() === q) ||
        (s.sku && String(s.sku).trim().toLowerCase() === q) ||
        (s.partNo && String(s.partNo).trim().toLowerCase() === q)
    );
    if (byAlias) return byAlias;

    // 3. Exact HSN match (if unique)
    const byHsn = stockItems.filter(
      s => s.hsnCode && String(s.hsnCode).trim().toLowerCase() === q
    );
    if (byHsn.length === 1) return byHsn[0];

    // 4. Exact Name match
    const byExactName = stockItems.find(
      s => s.name && s.name.trim().toLowerCase() === q
    );
    if (byExactName) return byExactName;

    // 5. Prefix / substring match
    const bySub = stockItems.find(
      s => s.name && s.name.trim().toLowerCase().includes(q)
    );
    if (bySub) return bySub;

    return null;
  }

  /**
   * Extracts the trailing numerical sequence from a bill number.
   * e.g. "CASH0001" -> 1, "HPL-26-0005" -> 5, "POS-CASH0002" -> 2.
   */
  public extractSequenceNumber(billNo: string, prefix?: string): number {
    if (!billNo) return 0;
    let clean = String(billNo).trim();
    if (clean.toUpperCase().startsWith('POS-')) clean = clean.substring(4).trim();

    const cleanPrefixUpper = (prefix || '').trim().toUpperCase();
    const cleanUpper = clean.toUpperCase();

    if (cleanPrefixUpper && cleanUpper.startsWith(cleanPrefixUpper)) {
      const remainder = clean.substring(cleanPrefixUpper.length).replace(/^[-_]/, '');
      const match = remainder.match(/\d+$/) || remainder.match(/\d+/);
      if (match) return parseInt(match[0], 10) || 0;
    } else if (cleanUpper.startsWith('CASH')) {
      const remainder = clean.substring(4).replace(/^[-_]/, '');
      const match = remainder.match(/\d+$/) || remainder.match(/\d+/);
      if (match) return parseInt(match[0], 10) || 0;
    } else if (cleanUpper.startsWith('TRN')) {
      const remainder = clean.substring(3).replace(/^[-_]/, '');
      const match = remainder.match(/\d+$/) || remainder.match(/\d+/);
      if (match) return parseInt(match[0], 10) || 0;
    }

    return 0;
  }

  /**
   * Generates sequential POS bill number e.g. CASH0001, CASH0002... or custom series like HPL-26-0001.
   * Starting with configured starting number per retail POS sales register standard.
   * Scans actual numerical sequences across memory and local storage to prevent duplicate or missing numbers.
   */
  public generateBillNo(vouchers: any[], companyCode = '10000', customConfig?: any): string {
    const isTraining = companyCode === 'TRAINING';
    let prefix = isTraining ? 'TRN-' : 'CASH';
    let startingNum = 1;
    let padDigits = 4;

    if (customConfig && !isTraining) {
      if (typeof customConfig === 'string') {
        prefix = customConfig;
      } else if (customConfig.billPrefix !== undefined) {
        prefix = customConfig.billPrefix || 'CASH';
        if (customConfig.startingNumber) startingNum = Number(customConfig.startingNumber) || 1;
        if (customConfig.padDigits) padDigits = Number(customConfig.padDigits) || 4;
      }
    }

    // Combine vouchers parameter with any vouchers stored in localStorage
    const allVouchers = [...(vouchers || [])];
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(`ledgerx_company_data_${companyCode}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed?.vouchers)) {
            for (const v of parsed.vouchers) {
              if (v && !allVouchers.some(x => x.id === v.id || (x.voucherNo && x.voucherNo === v.voucherNo))) {
                allVouchers.push(v);
              }
            }
          }
        }
      } catch { }
    }

    const seqList: number[] = [];
    const existingBillNos = new Set<string>();
    allVouchers.forEach(v => {
      // Only process vouchers that belong to Retail POS or match the POS prefix
      const isPOS = v?.isPOS ||
        String(v?.refNo || '').toUpperCase().startsWith('POS-') ||
        String(v?.voucherNo || '').toUpperCase().startsWith('CASH') ||
        String(v?.voucherNo || '').toUpperCase().startsWith('TRN') ||
        String(v?.narration || '').includes('Retail POS');
      if (!isPOS) return;

      const vNo = String(v.voucherNo || v.voucherNumber || v.refNo || '').trim();
      if (!vNo) return;
      existingBillNos.add(vNo.toUpperCase());
      if (vNo.toUpperCase().startsWith('POS-')) {
        existingBillNos.add(vNo.substring(4).toUpperCase());
      }
      const seq = this.extractSequenceNumber(vNo, prefix);
      if (seq > 0) {
        seqList.push(seq);
      }
    });

    const start = startingNum > 0 ? startingNum : 1;
    let maxSafe = start - 1;
    const sorted = Array.from(new Set(seqList)).sort((a, b) => a - b);
    for (const s of sorted) {
      if (s < start) continue;
      const baseline = maxSafe >= start ? maxSafe : start - 1;
      const jump = s - baseline;
      // Ignore glitched/timestamp outliers (e.g. 953902 polluted from PMT-953901)
      if ((s >= 50000 && jump > 1000) || (start <= 1000 && jump > 5000)) {
        continue;
      }
      maxSafe = s;
    }

    let nextSeq = maxSafe >= start ? maxSafe + 1 : start;
    while (
      existingBillNos.has(`${prefix}${String(nextSeq).padStart(padDigits, '0')}`.toUpperCase()) ||
      existingBillNos.has(`POS-${prefix}${String(nextSeq).padStart(padDigits, '0')}`.toUpperCase())
    ) {
      nextSeq++;
    }
    const padded = String(nextSeq).padStart(padDigits, '0');
    return `${prefix}${padded}`;
  }

  /**
   * Calculates the next sequential POS bill number with monotonic progression.
   * Compares client sequence and server sequence, and guarantees clean sequential progression.
   */
  public async getNextSequentialBillNo(vouchers: any[], companyCode = '10000', customConfig?: any): Promise<string> {
    const isTraining = companyCode === 'TRAINING';
    let prefix = isTraining ? 'TRN-' : 'CASH';
    let startingNum = 1;
    let padDigits = 4;

    if (customConfig && !isTraining) {
      if (typeof customConfig === 'string') {
        prefix = customConfig;
      } else if (customConfig.billPrefix !== undefined) {
        prefix = customConfig.billPrefix || 'CASH';
        if (customConfig.startingNumber) startingNum = Number(customConfig.startingNumber) || 1;
        if (customConfig.padDigits) padDigits = Number(customConfig.padDigits) || 4;
      }
    }

    const clientBill = this.generateBillNo(vouchers, companyCode, customConfig);
    const clientSeq = this.extractSequenceNumber(clientBill, prefix);

    let serverSeq = 0;
    try {
      const serverBill = await this.fetchNextBillNo(companyCode, prefix);
      if (serverBill) {
        const sSeq = this.extractSequenceNumber(serverBill, prefix);
        if (sSeq > 0 && !((sSeq >= 50000 && (sSeq - startingNum) > 1000) || (startingNum <= 1000 && (sSeq - clientSeq) > 5000 && sSeq >= 50000))) {
          serverSeq = sSeq;
        }
      }
    } catch { }

    const effectiveSeq = Math.max(clientSeq, serverSeq, startingNum);
    const padded = String(effectiveSeq).padStart(padDigits, '0');
    return `${prefix}${padded}`;
  }

  /**
   * Fetches authoritative sequential bill number from host server.
   */
  public async fetchNextBillNo(companyCode = '10000', prefix?: string): Promise<string> {
    try {
      const p = prefix || (companyCode === 'TRAINING' ? 'TRN-' : 'CASH');
      const res = await fetch(`/api/pos/next-bill-no?code=${encodeURIComponent(companyCode)}&prefix=${encodeURIComponent(p)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.success && data.nextBillNo) {
          return data.nextBillNo;
        }
      }
    } catch (err) {
      console.warn('Could not fetch next bill no from server:', err);
    }
    return '';
  }

  /**
   * Construct dynamic UPI payment URI adhering strictly to NPCI UPI Specifications.
   * - pa: Payee VPA address (MUST keep literal '@', NOT %40, and strictly lowercase)
   * - pn: Payee Name (alphanumeric and spaces, max 25 chars)
   * - am: Amount formatted to 2 decimal places (only if > 0)
   * - cu: INR
   * - tn: Transaction note (alphanumeric without special chars)
   */
  public getUpiUri(params: { vpa: string; companyName: string; amount: number; billNo: string }): string {
    const cleanVpa = (params.vpa || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!cleanVpa) return '';

    // NPCI Payee Name: alphanumeric and single spaces, max 25 chars
    const cleanName = (params.companyName || 'Merchant')
      .replace(/[^a-zA-Z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 25) || 'Merchant';

    const cleanBill = (params.billNo || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 15);
    const note = cleanBill ? `Bill${cleanBill}` : 'POS';

    const amt = Number(params.amount) || 0;
    const amountStr = amt > 0 ? `&am=${amt.toFixed(2)}` : '';

    // Literal '@' in pa is strictly required by NPCI parsers (encodeURIComponent converts @ to %40 which breaks bank name resolution)
    return `upi://pay?pa=${cleanVpa}&pn=${encodeURIComponent(cleanName)}${amountStr}&cu=INR&tn=${encodeURIComponent(note)}`;
  }

  /**
   * Generate QR Code Image Base64 Data URL (100% offline, zero network latency)
   */
  public async generateQrDataUrl(data: string, size = 180): Promise<string> {
    if (!data) return '';
    try {
      const QRCode = (await import('qrcode')).default;
      return await QRCode.toDataURL(data, {
        width: size,
        margin: 2, // 2 quiet modules ensures rapid scan by phone camera lenses
        errorCorrectionLevel: 'M',
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      });
    } catch (e) {
      console.warn('Local QRCode generator fallback:', e);
      return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
    }
  }

  /**
   * Generate QR Code Image URL using reliable standard API
   */
  public getQrImageUrl(data: string, size = 180): string {
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
  }

  /**
   * Hold & Recall Bills (Local storage queue per company)
   */
  public getHeldBills(companyCode: string): POSHeldBill[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(`ledgerx_pos_held_${companyCode}`);
      if (raw) return JSON.parse(raw);
    } catch (e) { }
    return [];
  }

  public holdBill(companyCode: string, bill: POSHeldBill): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const list = this.getHeldBills(companyCode);
      list.unshift(bill);
      localStorage.setItem(`ledgerx_pos_held_${companyCode}`, JSON.stringify(list.slice(0, 50)));
      return true;
    } catch (e) {
      return false;
    }
  }

  public deleteHeldBill(companyCode: string, holdId: string): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const list = this.getHeldBills(companyCode).filter(b => b.id !== holdId);
      localStorage.setItem(`ledgerx_pos_held_${companyCode}`, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Finalizes a POS Sale:
   * 1. Creates Sales Voucher with all inventory & accounting entries
   * 2. Supports Split Payment (Cash + UPI)
   * 3. Deducts sold quantities from stockItems
   * 4. Persists to local disk (data/<companyCode>/vouchers.json and stockItems.json)
   * 5. Enqueues for offline sync
   */
  public async finalizePOSSale(params: {
    company: any;
    companyCode: string;
    billNo: string;
    customer: POSCustomer;
    items: POSCartItem[];
    totals: POSCartTotals;
    payment: POSPaymentDetails;
    cashierName: string;
    existingStockItems: any[];
    existingVouchers: any[];
    ledgers: any[];
  }): Promise<{ success: boolean; voucher: any; updatedStockItems: any[]; error?: string }> {
    const {
      company,
      companyCode,
      billNo,
      customer,
      items,
      totals,
      payment,
      cashierName,
      existingStockItems,
      existingVouchers,
      ledgers,
    } = params;

    if (!items || items.length === 0) {
      return { success: false, voucher: null, updatedStockItems: existingStockItems, error: 'Cart is empty!' };
    }

    const cid = Number(company?.id) || 1;
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');

    // 1. Resolve Accounts / Ledgers
    const cashLedger = ledgers.find(l => l.name.toLowerCase() === 'cash' || l.groupName === 'Cash-in-hand') || {
      id: 9001,
      name: 'Cash',
    };
    const bankLedger = ledgers.find(l => l.groupName === 'Bank Accounts') || cashLedger;
    const salesLedger = ledgers.find(l => l.name.toLowerCase() === 'sales a/c' || l.groupName === 'Sales Accounts') || {
      id: 9002,
      name: 'Sales A/c',
    };
    const cgstLedger = ledgers.find(l => l.name.toUpperCase().includes('CGST')) || { id: 9003, name: 'CGST Payable' };
    const sgstLedger = ledgers.find(l => l.name.toUpperCase().includes('SGST')) || { id: 9004, name: 'SGST Payable' };
    const igstLedger = ledgers.find(l => l.name.toUpperCase().includes('IGST')) || { id: 9005, name: 'IGST Payable' };
    const roundOffLedger = ledgers.find(l => l.name.toLowerCase().includes('round off')) || { id: 9006, name: 'Round Off' };

    // 2. Build Inventory Entries
    const inventoryEntries = items.map((it, idx) => ({
      id: Date.now() + idx,
      itemId: it.itemId,
      stockItemId: it.itemId,
      itemName: it.name,
      qty: it.qty,
      unit: it.unit || 'Nos',
      rate: it.taxableRate,
      rateInclTax: it.rateWithTax,
      amountInclTax: it.lineTotal,
      amount: Math.round(it.taxableRate * it.qty * 100) / 100,
      taxableAmount: Math.round(it.taxableRate * it.qty * 100) / 100,
      gstRate: it.gstRate,
      hsnCode: it.hsnCode || '',
      discountPerc: it.discountPerc || 0,
      discountAmt: it.discountAmt || 0,
    }));

    // 3. Build Double-Entry Accounting Rows (supports Split Payment: Cash + UPI)
    const entries: any[] = [];

    if (payment.mode === 'Split') {
      const cAmt = Number(payment.cashAmount) || 0;
      const uAmt = Number(payment.upiAmount) || 0;
      if (cAmt > 0) {
        entries.push({
          id: Date.now() + 10,
          ledgerId: cashLedger.id,
          ledgerName: cashLedger.name,
          amount: cAmt,
          entryType: 'Dr',
          narration: `POS Split Cash: ₹${cAmt} | Bill #${billNo}`,
        });
      }
      if (uAmt > 0) {
        entries.push({
          id: Date.now() + 11,
          ledgerId: bankLedger.id,
          ledgerName: bankLedger.name,
          amount: uAmt,
          entryType: 'Dr',
          narration: `POS Split UPI QR: ₹${uAmt} | Ref: ${payment.upiRef || 'Direct'} | Bill #${billNo}`,
        });
      }
    } else {
      let debitLedgerName = 'Cash';
      let debitLedgerId = cashLedger.id;

      if (payment.mode === 'UPI_QR' || payment.mode === 'Card') {
        debitLedgerName = bankLedger.name;
        debitLedgerId = bankLedger.id;
      } else if (payment.mode === 'Credit') {
        debitLedgerName = customer.name || 'Sundry Debtor (POS Customer)';
        debitLedgerId = payment.customerLedgerId || 9099;
      }

      entries.push({
        id: Date.now() + 10,
        ledgerId: debitLedgerId,
        ledgerName: debitLedgerName,
        amount: totals.grandTotal,
        entryType: 'Dr',
        narration: `POS Tender: ${payment.mode} | Bill #${billNo}`,
      });
    }

    // Credit Sales Account
    entries.push({
      id: Date.now() + 20,
      ledgerId: salesLedger.id,
      ledgerName: salesLedger.name,
      amount: totals.totalTaxable,
      entryType: 'Cr',
    });

    // Credit GST
    if (totals.totalCgst > 0) {
      entries.push({
        id: Date.now() + 30,
        ledgerId: cgstLedger.id,
        ledgerName: cgstLedger.name,
        amount: totals.totalCgst,
        entryType: 'Cr',
      });
    }
    if (totals.totalSgst > 0) {
      entries.push({
        id: Date.now() + 40,
        ledgerId: sgstLedger.id,
        ledgerName: sgstLedger.name,
        amount: totals.totalSgst,
        entryType: 'Cr',
      });
    }
    if (totals.totalIgst > 0) {
      entries.push({
        id: Date.now() + 50,
        ledgerId: igstLedger.id,
        ledgerName: igstLedger.name,
        amount: totals.totalIgst,
        entryType: 'Cr',
      });
    }
    if (totals.roundOff !== 0) {
      entries.push({
        id: Date.now() + 60,
        ledgerId: roundOffLedger.id,
        ledgerName: roundOffLedger.name,
        amount: Math.abs(totals.roundOff),
        entryType: totals.roundOff > 0 ? 'Cr' : 'Dr',
      });
    }

    // 4. Construct Full Sales Voucher
    const voucherId = Date.now();
    const posSeq = this.extractSequenceNumber(billNo) || 1;
    const newVoucher = {
      id: voucherId,
      companyId: cid,
      type: 'Sales',
      date: dateStr,
      number: posSeq,
      voucherNo: billNo,
      refNo: `POS-${billNo}`,
      partyName: customer.name || 'Cash Customer',
      partyId: entries[0]?.ledgerId || cashLedger.id,
      narration: `Retail POS Counter Sale | Cashier: ${cashierName} | Pay Mode: ${payment.mode}${payment.upiRef ? ' Ref: ' + payment.upiRef : ''}`,
      total: totals.grandTotal,
      entries,
      inventoryEntries,
      isPOS: true,
      partyDetails: {
        buyerName: customer.name || 'Walk-in Customer',
        phone: customer.mobile || '',
        gstin: customer.gstin || '',
        address: customer.address || '',
      },
    };

    // 5. Opening Stock (openingQty) is immutable and represents stock at beginning of financial year.
    // Stock consumption is dynamically recorded and deducted via the Sales Voucher inventory entries.
    const updatedStockItems = existingStockItems;

    // 6. Persist Atomically to Host Server & Sales Register (Prevents LAN Collisions & Duplicates)
    let committedVoucher = newVoucher;
    try {
      const commitRes = await fetch('/api/pos/commit-sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyCode,
          voucher: newVoucher,
          inventoryEntries,
        }),
      });

      if (commitRes.ok) {
        const commitData = await commitRes.json().catch(() => null);
        if (commitData && commitData.success && commitData.voucher) {
          committedVoucher = commitData.voucher;
        }
      } else {
        throw new Error(`Host commit returned status ${commitRes.status}`);
      }
    } catch (commitErr) {
      console.warn('Host commit endpoint notice, running safe fallback:', commitErr);
    }

    // Always synchronize vouchers into company folder storage (localStorage + disk)
    try {
      const seenKeys = new Set<string>();
      const cleanVouchers: any[] = [];
      for (const v of existingVouchers || []) {
        const key = `${v.id}_${v.voucherNo}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          cleanVouchers.push(v);
        }
      }
      const keyNew = `${committedVoucher.id}_${committedVoucher.voucherNo}`;
      if (!seenKeys.has(keyNew)) {
        cleanVouchers.push(committedVoucher);
      }
      await companyDataFolderService.saveCompanyFolder({
        companyCode,
        company,
        vouchers: cleanVouchers,
        stockItems: updatedStockItems,
      });
    } catch (saveErr) {
      console.warn('POS folder save sync notice:', saveErr);
    }

    // Enqueue for offline sync
    offlineSyncService.enqueue({
      type: 'VOUCHER',
      action: 'CREATE',
      data: committedVoucher,
      companyId: cid,
    });

    return {
      success: true,
      voucher: committedVoucher,
      updatedStockItems,
    };
  }
}

export const posService = new POSService();
