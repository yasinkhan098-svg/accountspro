import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

import { ensureLicenseTables, generateLicenseKey } from "@/lib/ensureLicenseTables";

export async function POST(req: Request) {
  try {
    await ensureLicenseTables();
    const body = await req.json();
    const { name, organizationName, mobile, address, profession, email, password, plan, country } = body;
    const userCountry = (country || 'India').trim();

    if (!name || !organizationName || !email || !password || !plan) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanPlan = String(plan).trim().toUpperCase();

    let existingUser: any = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!existingUser) {
      try {
        const rows: any[] = await prisma.$queryRawUnsafe(
          `SELECT * FROM "User" WHERE LOWER("email") = ? LIMIT 1`,
          cleanEmail
        );
        if (rows && rows.length > 0) existingUser = rows[0];
      } catch (_) { }
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    let subscriptionExpiry: Date | null = null;
    let paymentStatus = 'PENDING';

    if (cleanPlan === 'TRIAL') {
      const now = new Date();
      now.setDate(now.getDate() + 7); // 7 days free trial
      subscriptionExpiry = now;
      paymentStatus = 'SUCCESS';
    } else {
      // Paid plans (MONTHLY / YEARLY / LIFETIME) MUST be registered via /api/payment/verify-and-register
      // Setting paymentStatus = PENDING and subscriptionExpiry = null prevents any direct bypass!
      paymentStatus = 'PENDING';
      subscriptionExpiry = null;
    }

    if (existingUser) {
      // If payment was incomplete, allow them to retry or switch to Free Trial with the same email
      if ((existingUser.paymentStatus || '').toUpperCase() === 'PENDING') {
        const lKey = existingUser.licenseKey || generateLicenseKey(existingUser.id);
        let updatedUser: any = null;
        try {
          updatedUser = await prisma.user.update({
            where: { id: existingUser.id },
            data: {
              name,
              organizationName,
              mobile: mobile || existingUser.mobile,
              address: address || existingUser.address,
              profession: profession || existingUser.profession,
              email: cleanEmail,
              plan: cleanPlan,
              paymentStatus,
              subscriptionExpiry,
              password: hashedPassword,
              licenseKey: lKey,
            }
          });
        } catch (updErr) {
          updatedUser = await prisma.user.update({
            where: { id: existingUser.id },
            data: {
              plan: cleanPlan,
              paymentStatus,
              subscriptionExpiry,
              password: hashedPassword,
            }
          });
        }

        try {
          await prisma.$executeRawUnsafe(
            `UPDATE "User" SET "country" = ? WHERE "id" = ?`,
            userCountry,
            updatedUser.id
          );
        } catch (_) { }

        return NextResponse.json({
          message: cleanPlan === 'TRIAL' ? "Free trial activated successfully" : "Resuming registration",
          userId: updatedUser.id
        }, { status: 200 });
      }

      return NextResponse.json({ error: "User with this email already exists" }, { status: 400 });
    }

    let user: any = null;
    const lKey = generateLicenseKey(Date.now().toString().slice(-4));
    try {
      user = await prisma.user.create({
        data: {
          name,
          organizationName,
          mobile,
          address,
          profession,
          email: cleanEmail,
          password: hashedPassword,
          plan: cleanPlan,
          paymentStatus,
          subscriptionExpiry,
          licenseKey: lKey,
        },
      });
    } catch (createErr) {
      user = await prisma.user.create({
        data: {
          name,
          organizationName,
          mobile,
          address,
          profession,
          email: cleanEmail,
          password: hashedPassword,
          plan: cleanPlan,
          paymentStatus,
          subscriptionExpiry,
        },
      });
    }

    try {
      await prisma.$executeRawUnsafe(
        `UPDATE "User" SET "country" = ? WHERE "id" = ?`,
        userCountry,
        user.id
      );
    } catch (_) { }

    return NextResponse.json({ message: "User registered successfully", userId: user.id }, { status: 201 });
  } catch (error) {
    console.error("Signup Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
