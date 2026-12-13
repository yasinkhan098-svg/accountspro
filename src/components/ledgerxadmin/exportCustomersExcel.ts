import { loadExcelJS } from '@/lib/clientExcelExport';
import { CustomerRecord } from './types';

/**
 * Exports currently visible customer directory records to a styled .xlsx workbook.
 * STRICT SECURITY RULE: Never includes Registration / License Key or Action columns,
 * regardless of user role (applies to both Staff and Master Super Admin).
 */
export async function exportCustomersToExcel(params: {
  customers: CustomerRecord[];
  countryLabel: string;
  planLabel: string;
  exportedBy: string;
}): Promise<void> {
  const { customers, countryLabel, planLabel, exportedBy } = params;
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LedgerX ERP Admin Portal';
  wb.created = new Date();

  const ws = wb.addWorksheet('Registered Customers', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const headers = [
    'S.No.',
    'Customer Name',
    'Organization Name',
    'Business / Profession',
    'Mobile No',
    'Email / Username',
    'Country',
    'Currency',
    'Address',
    'Plan',
    'Payment Status',
    'Validity / Expiry Date',
    'Days Left',
    'Registered Date',
  ];

  // Title & Filter Context Rows
  ws.mergeCells(1, 1, 1, headers.length);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = 'LedgerX ERP — Registered Customer Directory';
  titleCell.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, headers.length);
  const subCell = ws.getCell(2, 1);
  subCell.value = `Country Filter: ${countryLabel}   |   Plan Filter: ${planLabel}   |   Records: ${customers.length}   |   Exported By: ${exportedBy} (${new Date().toLocaleString()})`;
  subCell.font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: 'FF334155' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 20;

  ws.addRow([]); // Spacer row 3

  // Row 4: Table Header
  const headerRow = ws.addRow(headers);
  headerRow.height = 24;
  headerRow.eachCell((cell: any) => {
    cell.font = { name: 'Segoe UI', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1C5282' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  // Data Rows (License Key & Action columns are strictly omitted!)
  customers.forEach((c, idx) => {
    const expiryStr = c.subscriptionExpiry
      ? new Date(c.subscriptionExpiry).toLocaleDateString()
      : '—';
    const daysStr =
      c.isExpired
        ? 'Expired'
        : c.daysLeft !== null
        ? `${c.daysLeft} days`
        : '—';
    const regStr = c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—';

    const row = ws.addRow([
      idx + 1,
      c.name || '',
      c.organizationName || '',
      c.profession || '',
      c.mobile || '',
      c.email || '',
      c.country || 'India',
      c.currency || 'INR',
      c.address || '',
      c.plan || 'TRIAL',
      c.isExpired ? 'EXPIRED' : c.paymentStatus || 'PENDING',
      expiryStr,
      daysStr,
      regStr,
    ]);

    row.height = 20;
    const isEven = idx % 2 === 1;
    row.eachCell((cell: any, colNumber: number) => {
      cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF0F172A' } };
      if (isEven) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 1 ? 'center' : 'left',
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  // Auto-size columns cleanly
  const widths = [7, 22, 26, 18, 17, 28, 18, 10, 32, 13, 15, 16, 13, 15];
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeCountry = countryLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  const safePlan = planLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `LedgerX_Customers_${safeCountry}_${safePlan}_${dateTag}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
