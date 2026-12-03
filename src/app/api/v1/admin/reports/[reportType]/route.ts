import { NextResponse } from "next/server";
import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { errors } from "@/lib/errors";
import {
  courierExpenseReport,
  inventoryReport,
  productReport,
  salesReport
} from "@/server/services/admin";
import { listCodSettlements } from "@/server/services/shipments";
import { listRefundsForAdmin } from "@/server/services/payments";

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvResponse(name: string, rows: Array<Record<string, unknown>>) {
  const headers = rows.length ? Object.keys(rows[0]) : [];
  const lines = [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(","))
  ];
  // UTF-8 BOM so Excel on Windows reads Nepali names and the rupee sign correctly.
  return new NextResponse(`\uFEFF${lines.join("\r\n")}\r\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}.csv"`
    }
  });
}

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
    const csv = url.searchParams.get("format") === "csv";

    if (reportType === "sales" || reportType === "revenue") {
      const report = await salesReport(from, to);
      return csv ? csvResponse("sales-daily", report.series) : ok(report);
    }
    if (reportType === "inventory") {
      const report = await inventoryReport();
      return csv ? csvResponse("inventory", report) : ok(report);
    }
    if (reportType === "products") {
      const report = await productReport();
      const rows = report.map((row) => ({
        product: row.productName,
        sku: row.sku,
        quantity: row._sum.quantity ?? 0,
        valuePaisa: Number(row._sum.lineTotalPaisa ?? 0)
      }));
      return csv ? csvResponse("product-performance", rows) : ok(report);
    }
    if (reportType === "courier-expenses" || reportType === "couriers") {
      const report = await courierExpenseReport();
      return csv ? csvResponse("courier-expenses", report) : ok(report);
    }
    if (reportType === "refunds") {
      const report = await listRefundsForAdmin();
      const rows = report.map((refund) => ({
        refund: refund.publicId,
        order: refund.payment.order.orderNumber,
        amountPaisa: Number(refund.amountPaisa),
        status: refund.status,
        method: refund.method,
        createdAt: refund.createdAt.toISOString()
      }));
      return csv ? csvResponse("refunds", rows) : ok(report);
    }
    if (reportType === "cod-settlements") {
      const report = await listCodSettlements();
      const rows = report.map((settlement) => ({
        order: settlement.shipment.order.orderNumber,
        courier: settlement.courier.name,
        expectedPaisa: Number(settlement.expectedAmountPaisa),
        receivedPaisa: Number(settlement.receivedAmountPaisa ?? 0),
        status: settlement.status
      }));
      return csv ? csvResponse("cod-settlements", rows) : ok(report);
    }
    throw errors.notFound("Unknown report");
  });
}
