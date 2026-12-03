import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { categorySchema } from "@/lib/validation";
import { createCategory, listAdminCategories } from "@/server/services/admin";

export async function GET() {
  return handle(async () => {
    await requirePermission("categories.manage");
    return ok(await listAdminCategories());
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("categories.manage");
    const input = categorySchema.parse(await req.json());
    return created(await createCategory(auth.userId, input));
  });
}
