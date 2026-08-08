import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { authenticated: false, message: "Belum terautentikasi" },
      { status: 401 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { notifyWeekly: true, notifyMonthly: true },
  });

  return NextResponse.json({
    authenticated: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      role: user.role,
      householdId: user.householdId,
      notifyWeekly: dbUser?.notifyWeekly ?? true,
      notifyMonthly: dbUser?.notifyMonthly ?? true,
    },
  });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Belum terautentikasi" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (typeof body.name === "string" && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (typeof body.notifyWeekly === "boolean") {
      data.notifyWeekly = body.notifyWeekly;
    }
    if (typeof body.notifyMonthly === "boolean") {
      data.notifyMonthly = body.notifyMonthly;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
      select: { id: true, name: true, email: true, image: true, role: true, householdId: true, notifyWeekly: true, notifyMonthly: true },
    });

    return NextResponse.json({ authenticated: true, user: updated });
  } catch (err) {
    const message = String(err);
    return NextResponse.json(
      { message: message.includes("Forbidden") ? message : "Gagal memperbarui profil" },
      { status: message.includes("Forbidden") ? 403 : 500 }
    );
  }
}
