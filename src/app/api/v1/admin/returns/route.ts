import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listReturnsForAdmin } from "@/server/services/returns";

export async function GET() {
  return handle(async () => {
    await requirePermission("returns.read");
    return ok(await listReturnsForAdmin());
  });
}
