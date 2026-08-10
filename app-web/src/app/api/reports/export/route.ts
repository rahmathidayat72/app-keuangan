import { NextResponse } from "next/server";
import { requireHouseholdAccess } from "@/lib/auth";
import { buildFinancialWorkbook } from "@/lib/reports/exportService";
import { logActivity } from "@/lib/logger";

export async function GET(req: Request) {
  try {
    const user = await requireHouseholdAccess();
    const { searchParams } = new URL(req.url);

    const monthParam = Number(searchParams.get("month"));
    const yearParam = Number(searchParams.get("year"));

    const month = Number.isInteger(monthParam) && monthParam >= 1 && monthParam <= 12 ? monthParam : null;
    const year = Number.isInteger(yearParam) && yearParam >= 2000 && yearParam <= 2100 ? yearParam : null;

    const isMember = user.role === "MEMBER";
    const { buffer, filename } = await buildFinancialWorkbook({
      householdId: user.householdId,
      memberUserId: isMember ? user.id : null,
      month,
      year,
    });

    await logActivity({
      householdId: user.householdId,
      userId: user.id,
      actorName: user.name || user.email,
      action: "EXPORT_REPORT",
      entityType: "REPORT",
      description: `${user.name || user.email} mengekspor laporan keuangan${month && year ? ` periode ${new Date(year, month - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" })}` : " (bulan berjalan)"} (${isMember ? "data pribadi" : "seluruh keluarga"})`,
      metadata: { month, year, filename, scope: isMember ? "member" : "admin" },
    });

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(filename)}"`,
      },
    });
  } catch (err) {
    const message = String(err);
    const status = message.includes("Unauthorized") ? 401 : message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json(
      { message: status === 500 ? "Gagal mengekspor laporan" : message, error: status === 500 ? message : undefined },
      { status }
    );
  }
}
