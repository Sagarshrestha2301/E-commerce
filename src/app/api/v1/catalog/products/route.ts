import { handle, ok, getPagination, pageMeta } from "@/lib/api";
import { listProducts } from "@/server/services/catalog";

export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url);
    const { page, limit } = getPagination(url.searchParams);
    const result = await listProducts(
      {
        category: url.searchParams.get("category") ?? undefined,
        audience: url.searchParams.get("audience") ?? undefined,
        size: url.searchParams.get("size") ?? undefined,
        color: url.searchParams.get("color") ?? undefined,
        material: url.searchParams.get("material") ?? undefined,
        minPrice: url.searchParams.get("minPrice")
          ? Number(url.searchParams.get("minPrice"))
          : undefined,
        maxPrice: url.searchParams.get("maxPrice")
          ? Number(url.searchParams.get("maxPrice"))
          : undefined,
        inStock: url.searchParams.get("inStock") === "true",
        sort: url.searchParams.get("sort") ?? undefined,
        q: url.searchParams.get("q") ?? undefined
      },
      page,
      limit
    );
    return ok(result.products, { meta: pageMeta(page, limit, result.total) });
  });
}
