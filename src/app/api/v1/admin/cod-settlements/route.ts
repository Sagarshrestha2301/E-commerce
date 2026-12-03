import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listCodSettlements } from "@/server/services/shipments";

export async function GET() {
  return handle(async () => {
    await requirePermission("payments.read");
    return ok(await listCodSettlements());
  });
}
