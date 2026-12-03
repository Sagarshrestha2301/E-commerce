import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listRefundsForAdmin } from "@/server/services/payments";

export async function GET() {
  return handle(async () => {
    await requirePermission("payments.read");
    return ok(await listRefundsForAdmin());
  });
}
