import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listShipments } from "@/server/services/shipments";

export async function GET() {
  return handle(async () => {
    await requirePermission("shipments.read");
    return ok(await listShipments());
  });
}
