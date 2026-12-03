import { handle, ok, getPagination, pageMeta } from "@/lib/api";
import { listProducts } from "@/server/services/catalog";
import { errors } from "@/lib/errors";

export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    if (q.length < 2 || q.length > 80) {
      throw errors.badRequest("Search query must be between 2 and 80 characters");
    }
    const { page, limit } = getPagination(url.searchParams);
    const result = await listProducts({ q }, page, limit);
    return ok(result.products, { meta: pageMeta(page, limit, result.total) });
  });
}
