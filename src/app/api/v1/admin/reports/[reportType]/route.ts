import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { errors } from "@/lib/errors";
import { inventoryReport, productReport, salesReport } from "@/server/services/admin";
import { listCodSettlements } from "@/server/services/shipments";
import { listRefundsForAdmin } from "@/server/services/payments";

export async function GET(
  req: Request,
  context: { params: Promise<{ reportType: string }> }
) {
  return handle(async () => {
    await requirePermission("reports.read");
    const { reportType } = await context.params;
    const url = new URL(req.url);
    const to = url.searchParams.get("to")
      ? new Date(url.searchParams.get("to")!)
      : new Date();
    const from = url.searchParams.get("from")
      ? new Date(url.searchParams.get("from")!)
      : new Date(Date.now() - 30 * 86_400_000);
    if (reportType === "sales" || reportType === "revenue") {
      return ok(await salesReport(from, to));
    }
    if (reportType === "inventory") return ok(await inventoryReport());
    if (reportType === "products") return ok(await productReport());
    if (reportType === "refunds") return ok(await listRefundsForAdmin());
    if (reportType === "cod-settlements") return ok(await listCodSettlements());
    throw errors.notFound("Unknown report");
  });
}
