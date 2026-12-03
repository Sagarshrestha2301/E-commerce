import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listInventory } from "@/server/services/inventory";

export async function GET(req: Request) {
  return handle(async () => {
    await requirePermission("inventory.read");
    const url = new URL(req.url);
    return ok(
      await listInventory({
        q: url.searchParams.get("q") ?? undefined,
        lowStock: url.searchParams.get("lowStock") === "true"
      })
    );
  });
}
