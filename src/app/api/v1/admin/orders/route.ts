import { handle, ok, getPagination, pageMeta } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listOrdersForAdmin } from "@/server/services/orders";

export async function GET(req: Request) {
  return handle(async () => {
    await requirePermission("orders.read");
    const url = new URL(req.url);
    const { page, limit } = getPagination(url.searchParams);
    const result = await listOrdersForAdmin(
      {
        status: url.searchParams.get("status") ?? undefined,
        paymentStatus: url.searchParams.get("paymentStatus") ?? undefined,
        q: url.searchParams.get("q") ?? undefined
      },
      page,
      limit
    );
    return ok(result.orders, { meta: pageMeta(page, limit, result.total) });
  });
}
