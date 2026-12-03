import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { productSchema } from "@/lib/validation";
import { getProductForAdmin } from "@/server/services/catalog";
import { updateProduct } from "@/server/services/admin";
import { productDetail } from "@/server/services/catalog";

export async function GET(
  _req: Request,
  context: { params: Promise<{ productId: string }> }
) {
  return handle(async () => {
    await requirePermission("products.read");
    const { productId } = await context.params;
    const product = await getProductForAdmin(productId);
    return ok(productDetail(product));
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ productId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("products.write");
    const { productId } = await context.params;
    const input = productSchema.parse(await req.json());
    return ok(await updateProduct(auth.userId, productId, input));
  });
}
