import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listPaymentsForAdmin } from "@/server/services/payments";

export async function GET(req: Request) {
  return handle(async () => {
    await requirePermission("payments.read");
    const url = new URL(req.url);
    return ok(
      await listPaymentsForAdmin({
        q: url.searchParams.get("q") ?? undefined,
        status: url.searchParams.get("status") ?? undefined,
        method: url.searchParams.get("method") ?? undefined
      })
    );
  });
}
