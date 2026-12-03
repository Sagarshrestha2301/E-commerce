import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { variantSchema } from "@/lib/validation";
import { z } from "zod";
import {
  addProductImage,
  archiveProduct,
  createVariant,
  publishProduct
} from "@/server/services/admin";
import { errors } from "@/lib/errors";

export async function POST(
  req: Request,
  context: { params: Promise<{ productId: string; action: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("products.write");
    const { productId, action } = await context.params;
    if (action === "publish") return ok(await publishProduct(auth.userId, productId));
    if (action === "archive") return ok(await archiveProduct(auth.userId, productId));
    if (action === "variants") {
      const input = variantSchema.parse(await req.json());
      return created(await createVariant(auth.userId, productId, input));
    }
    if (action === "images") {
      const input = z
        .object({
          storageKey: z.string().min(3).max(300),
          imageUrl: z.string().max(1000).nullable().optional(),
          altText: z.string().max(255).nullable().optional(),
          isPrimary: z.boolean().optional()
        })
        .parse(await req.json());
      return created(await addProductImage(auth.userId, productId, input));
    }
    throw errors.notFound("Unknown product action");
  });
}
