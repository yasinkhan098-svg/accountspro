import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuthorizedCompany } from '@/lib/tenantGuard';
import { checkOnlineWriteQuota } from '@/lib/storageQuotaService';

export async function POST(req: Request) {
  try {
    const data = await req.json();
    const cid = parseInt(data.companyId);
    const auth = await requireAuthorizedCompany(req, cid, true);
    if (!auth.ok) return auth.response;

    const quotaRes = await checkOnlineWriteQuota(auth.user, data);
    if (quotaRes) return quotaRes;

    const group = await prisma.stockGroup.create({
      data: {
        name: data.name,
        companyId: cid
      }
    });
    return NextResponse.json({ success: true, group });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get('companyId');
    const cid = companyId ? parseInt(companyId, 10) : 0;
    const auth = await requireAuthorizedCompany(req, cid, true);
    if (!auth.ok) return auth.response;

    const groups = await prisma.stockGroup.findMany({
      where: { companyId: cid }
    });
    return NextResponse.json({ success: true, groups });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const data = await req.json();
    if (!data.id) throw new Error("Group ID is required");
    const existing = await prisma.stockGroup.findUnique({ where: { id: parseInt(data.id) } });
    if (!existing) return NextResponse.json({ success: false, error: "Stock Group not found" }, { status: 404 });
    const auth = await requireAuthorizedCompany(req, existing.companyId, true);
    if (!auth.ok) return auth.response;

    const quotaRes = await checkOnlineWriteQuota(auth.user, data);
    if (quotaRes) return quotaRes;

    const group = await prisma.stockGroup.update({
      where: { id: parseInt(data.id) },
      data: { name: data.name }
    });
    return NextResponse.json({ success: true, group });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const data = await req.json();
    if (!data.id) throw new Error("Group ID is required");
    const existing = await prisma.stockGroup.findUnique({ where: { id: parseInt(data.id) } });
    if (!existing) return NextResponse.json({ success: false, error: "Stock Group not found" }, { status: 404 });
    const auth = await requireAuthorizedCompany(req, existing.companyId, true);
    if (!auth.ok) return auth.response;

    await prisma.stockGroup.delete({
      where: { id: parseInt(data.id) }
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

