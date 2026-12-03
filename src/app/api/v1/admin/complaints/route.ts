import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listComplaintsForAdmin } from "@/server/services/engagement";

export async function GET(req: Request) {
  return handle(async () => {
    await requirePermission("complaints.manage");
    const url = new URL(req.url);
    return ok(await listComplaintsForAdmin(url.searchParams.get("status") ?? undefined));
  });
}
