import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { productSchema } from "@/lib/validation";
import { createProduct, listAdminProducts } from "@/server/services/admin";

export async function GET(req: Request) {
  return handle(async () => {
    await requirePermission("products.read");
    const url = new URL(req.url);
    const products = await listAdminProducts(url.searchParams.get("q") ?? undefined);
    return ok(
      products.map((product) => ({
        id: product.publicId,
        slug: product.slug,
        name: product.name,
        status: product.status,
        pricePaisa: Number(product.basePricePaisa),
        variantCount: product._count.variants,
        stock: product.variants.reduce(
          (sum, variant) => sum + (variant.inventory?.onHandQty ?? 0),
          0
        ),
        image: product.images[0]?.imageUrl ?? null,
        createdAt: product.createdAt.toISOString()
      }))
    );
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("products.write");
    const input = productSchema.parse(await req.json());
    return created(await createProduct(auth.userId, input));
  });
}
