import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { updateCategory } from "@/server/services/admin";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ categoryId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("categories.manage");
    const { categoryId } = await context.params;
    const input = z
      .object({
        name: z.string().trim().min(2).max(100).optional(),
        slug: z.string().trim().min(2).max(120).optional(),
        description: z.string().trim().max(1000).nullable().optional(),
        isActive: z.boolean().optional(),
        sortOrder: z.coerce.number().int().optional()
      })
      .parse(await req.json());
    return ok(await updateCategory(auth.userId, categoryId, input));
  });
}
