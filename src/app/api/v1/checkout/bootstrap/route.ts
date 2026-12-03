import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getCheckoutBootstrap } from "@/server/services/checkout";

export async function GET() {
  return handle(async () => {
    const auth = await requireUser();
    return ok(await getCheckoutBootstrap(auth.userId));
  });
}
