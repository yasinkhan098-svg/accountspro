import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { ensureDashboardColumns } from '@/lib/ensureDashboardColumns';
import { checkOnlineWriteQuota } from '@/lib/storageQuotaService';

export async function POST(req: Request) {
  try {
    await ensureDashboardColumns();
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const data = await req.json();
    const quotaRes = await checkOnlineWriteQuota(user, data);
    if (quotaRes) return quotaRes;

    // Duplicate check: same naam ya same GSTIN ki company usi user ke liye already exist na kare
    // Note: SQLite mein mode:'insensitive' nahi hota, isliye JS mein toLowerCase() se compare karenge
    const whereClause: any = user.id !== -1 ? { userId: user.id } : {};
    const allUserCompanies = await prisma.company.findMany({ where: whereClause, select: { name: true, gstin: true } });

    const nameExists = allUserCompanies.some(c => c.name.toLowerCase() === (data.name?.trim() || '').toLowerCase());
    if (nameExists) {
      return NextResponse.json({ success: false, error: `Company "${data.name}" already exists!` }, { status: 409 });
    }
    if (data.gstin && data.gstin.trim()) {
      const gstinExists = allUserCompanies.some(c => c.gstin && c.gstin.toLowerCase() === data.gstin.trim().toLowerCase());
      if (gstinExists) {
        return NextResponse.json({ success: false, error: `A company with GSTIN "${data.gstin}" already exists!` }, { status: 409 });
      }
    }

    const company = await prisma.company.create({
      data: {
        ...(user.id !== -1 ? { user: { connect: { id: user.id } } } : {}),
        name: data.name || 'New Company',
        mailingName: data.mailingName || data.name || '',
        address: data.address || '',
        state: data.state || '',
        pinCode: data.pinCode || '',
        telephone: data.telephone || '',
        mobile: data.mobile || '',
        email: data.email || '',
        website: data.website || '',
        showMobile: data.showMobile ?? true,
        showEmail: data.showEmail ?? true,
        showWebsite: data.showWebsite ?? true,
        showDeclaration: data.showDeclaration ?? true,
        declarationText: data.declarationText !== undefined ? String(data.declarationText || '') : null,
        logo: data.logo || null,
        showLogo: data.showLogo ?? false,
        currencySymbol: data.currencySymbol || data.baseCurrencySymbol || '₹',
        currencyName: data.currencyName || data.formalName || 'Indian Rupee',
        gstin: data.gstin || '',
        bankName: data.bankName || '',
        bankHolderName: data.bankHolderName || '',
        accountNo: data.accountNo || '',
        ifsc: data.ifsc || '',
        swiftCode: data.swiftCode || '',
        financialYearStart: new Date(data.financialYearStart || '2026-04-01'),
        booksBeginFrom: new Date(data.booksBeginFrom || '2026-04-01'),
        registrationType: data.registrationType || 'Regular',
        pan: data.pan || '',
        upiId: (data.upiId || '').trim().toLowerCase(),
        securityControl: data.securityControl || false,
        password: data.password || null
      }
    });

    // Auto-create standard ledgers in the database for the new company
    const standardLedgers = [
      { name: 'Cash', groupName: 'Cash-in-hand', openingBal: 0, balanceType: 'Dr' },
      { name: 'Profit & Loss A/c', groupName: 'Primary', openingBal: 0, balanceType: 'Cr' },
      { name: 'Round Off', groupName: 'Indirect Expenses', openingBal: 0, balanceType: 'Dr' },
      { name: 'Discount Given', groupName: 'Indirect Expenses', openingBal: 0, balanceType: 'Dr' },
      { name: 'Discount Received', groupName: 'Indirect Incomes', openingBal: 0, balanceType: 'Cr' },
      { name: 'Transportation Charges', groupName: 'Direct Expenses', openingBal: 0, balanceType: 'Dr' },
      { name: 'Freight Charges', groupName: 'Direct Expenses', openingBal: 0, balanceType: 'Dr' },
      { name: 'CGST Payable', groupName: 'Duties & Taxes', openingBal: 0, balanceType: 'Cr' },
      { name: 'SGST Payable', groupName: 'Duties & Taxes', openingBal: 0, balanceType: 'Cr' },
      { name: 'IGST Payable', groupName: 'Duties & Taxes', openingBal: 0, balanceType: 'Cr' },
      { name: 'Sales A/c', groupName: 'Sales Accounts', openingBal: 0, balanceType: 'Cr' },
      { name: 'Purchase A/c', groupName: 'Purchase Accounts', openingBal: 0, balanceType: 'Dr' },
    ];

    await prisma.ledger.createMany({
      data: standardLedgers.map(l => ({
        companyId: company.id,
        name: l.name,
        groupName: l.groupName,
        openingBal: l.openingBal,
        balanceType: l.balanceType
      }))
    });

    // Auto-create default units in the database for the new company
    const initUnits = [
      { name: "Nos", symbol: "Nos", formalName: "Numbers", decimalPlaces: 0 },
      { name: "Pcs", symbol: "Pcs", formalName: "Pieces", decimalPlaces: 0 },
      { name: "Kg", symbol: "Kg", formalName: "Kilogram", decimalPlaces: 2 },
      { name: "Gms", symbol: "Gms", formalName: "Grams", decimalPlaces: 0 },
      { name: "Ltr", symbol: "Ltr", formalName: "Litre", decimalPlaces: 2 },
      { name: "Mtr", symbol: "Mtr", formalName: "Meter", decimalPlaces: 2 },
      { name: "Set", symbol: "Set", formalName: "Set", decimalPlaces: 0 },
      { name: "Bdl", symbol: "Bdl", formalName: "Bundle", decimalPlaces: 0 },
      { name: "Cft", symbol: "Cft", formalName: "Cubic Feet", decimalPlaces: 2 },
      { name: "Sqft", symbol: "Sqft", formalName: "Square Feet", decimalPlaces: 2 },
      { name: "Box", symbol: "Box", formalName: "Boxes", decimalPlaces: 0 },
      { name: "Dzn", symbol: "Dzn", formalName: "Dozen", decimalPlaces: 0 },
      { name: "Btl", symbol: "Btl", formalName: "Bottles", decimalPlaces: 0 },
      { name: "Bag", symbol: "Bag", formalName: "Bags", decimalPlaces: 0 },
      { name: "Tons", symbol: "Tons", formalName: "Metric Tons", decimalPlaces: 2 },
      { name: "Kits", symbol: "Kits", formalName: "Kits", decimalPlaces: 0 },
      { name: "Pack", symbol: "Pack", formalName: "Packs", decimalPlaces: 0 },
      { name: "Rol", symbol: "Rol", formalName: "Rolls", decimalPlaces: 0 },
      { name: "Ctn", symbol: "Ctn", formalName: "Cartons", decimalPlaces: 0 },
      { name: "Pair", symbol: "Pair", formalName: "Pairs", decimalPlaces: 0 }
    ];

    await prisma.unit.createMany({
      data: initUnits.map(u => ({
        companyId: company.id,
        name: u.name,
        formalName: u.formalName,
        decimalPlaces: u.decimalPlaces
      }))
    });

    const createdLedgers = await prisma.ledger.findMany({ where: { companyId: company.id } });
    const normalizedCreatedLedgers = createdLedgers.map((l: any) => ({
      ...l,
      openingBalance: l.openingBal ?? 0,
      balanceType: l.balanceType || 'Dr',
      pan: l.panItNo || '',
    }));

    const userCompanyCount = await prisma.company.count({ where: whereClause });
    const assignedCode = data.companyCode && /^\d{5}$/.test(String(data.companyCode))
      ? String(data.companyCode)
      : String(10000 + Math.max(0, userCompanyCount - 1));
    const companyWithCode = {
      ...company,
      companyCode: assignedCode,
      code: assignedCode,
    };

    return NextResponse.json({ success: true, company: companyWithCode, companyCode: assignedCode, ledgers: normalizedCreatedLedgers });
  } catch (error: any) {
    console.error("Company Creation Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    await ensureDashboardColumns();
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const data = await req.json();
    if (!data.id) throw new Error("Company ID is required for update.");

    const quotaRes = await checkOnlineWriteQuota(user, data);
    if (quotaRes) return quotaRes;

    // Admin ke liye direct update (ownership check skip); normal user MUST own companyId
    if (user.id !== -1) {
      const existingCompany = await prisma.company.findFirst({
        where: {
          id: Number(data.id),
          userId: user.id
        }
      });
      if (!existingCompany) return NextResponse.json({ error: "Company not found or unauthorized" }, { status: 404 });
    }

    const company = await prisma.company.update({
      where: { id: data.id },
      data: {
        name: data.name || 'New Company',
        mailingName: data.mailingName || data.name || '',
        address: data.address || '',
        state: data.state || '',
        pinCode: data.pinCode || '',
        telephone: data.telephone || '',
        mobile: data.mobile || '',
        email: data.email || '',
        website: data.website || '',
        showMobile: data.showMobile ?? true,
        showEmail: data.showEmail ?? true,
        showWebsite: data.showWebsite ?? true,
        showDeclaration: data.showDeclaration ?? true,
        declarationText: data.declarationText !== undefined ? String(data.declarationText || '') : null,
        logo: data.logo || null,
        showLogo: data.showLogo ?? false,
        currencySymbol: data.currencySymbol || data.baseCurrencySymbol || '₹',
        currencyName: data.currencyName || data.formalName || 'Indian Rupee',
        gstin: data.gstin || '',
        bankName: data.bankName || '',
        bankHolderName: data.bankHolderName || '',
        accountNo: data.accountNo || '',
        ifsc: data.ifsc || '',
        swiftCode: data.swiftCode || '',
        financialYearStart: new Date(data.financialYearStart || '2026-04-01'),
        booksBeginFrom: new Date(data.booksBeginFrom || '2026-04-01'),
        registrationType: data.registrationType || 'Regular',
        pan: data.pan || '',
        upiId: (data.upiId || '').trim().toLowerCase(),
        securityControl: data.securityControl || false,
        password: data.password || null
      }
    });
    const createdLedgers = await prisma.ledger.findMany({ where: { companyId: company.id } });
    const normalizedCreatedLedgers = createdLedgers.map((l: any) => ({
      ...l,
      openingBalance: l.openingBal ?? 0,
      balanceType: l.balanceType || 'Dr',
      pan: l.panItNo || '',
    }));

    const companyWithCode = {
      ...company,
      companyCode: data.companyCode || data.code,
      code: data.companyCode || data.code,
    };

    return NextResponse.json({ success: true, company: companyWithCode, ledgers: normalizedCreatedLedgers });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const data = await req.json();
    if (!data.id) throw new Error("Company ID is required for deletion.");

    // Admin ke liye direct delete (ownership check skip)
    if (user.id !== -1) {
      const existingCompany = await prisma.company.findFirst({ where: { id: data.id, userId: user.id } });
      if (!existingCompany) return NextResponse.json({ error: "Company not found or unauthorized" }, { status: 404 });
    }

    await prisma.company.delete({
      where: { id: data.id }
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    await ensureDashboardColumns();
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Strict tenant isolation: Admin (-1) sees all companies; every customer strictly sees ONLY their own companies
    const rawCompanies = user.id === -1
      ? await prisma.company.findMany({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] })
      : await prisma.company.findMany({ where: { userId: user.id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });

    const companies = rawCompanies.map((c, idx) => ({
      ...c,
      companyCode: String(10000 + idx),
      code: String(10000 + idx),
    }));

    return NextResponse.json({ companies });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
