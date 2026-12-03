import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listReviewsForAdmin } from "@/server/services/engagement";

export async function GET(req: Request) {
  return handle(async () => {
    await requirePermission("reviews.manage");
    const url = new URL(req.url);
    return ok(await listReviewsForAdmin(url.searchParams.get("status") ?? undefined));
  });
}
