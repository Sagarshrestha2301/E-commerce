import { handle, ok, getPagination, pageMeta } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { listOrdersForCustomer } from "@/server/services/orders";

export async function GET(req: Request) {
  return handle(async () => {
    const auth = await requireUser();
    const url = new URL(req.url);
    const { page, limit } = getPagination(url.searchParams);
    const result = await listOrdersForCustomer(auth.userId, page, limit);
    return ok(result.orders, { meta: pageMeta(page, limit, result.total) });
  });
}
