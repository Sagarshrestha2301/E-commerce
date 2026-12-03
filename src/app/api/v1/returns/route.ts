import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { listOwnReturns } from "@/server/services/returns";

export async function GET() {
  return handle(async () => {
    const auth = await requireUser();
    return ok(await listOwnReturns(auth.userId));
  });
}
