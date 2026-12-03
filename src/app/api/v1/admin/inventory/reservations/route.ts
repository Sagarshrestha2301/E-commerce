import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listReservations } from "@/server/services/inventory";

export async function GET() {
  return handle(async () => {
    await requirePermission("inventory.read");
    return ok(await listReservations());
  });
}
