import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { simulateAttempt } from "@/server/services/payments";

export async function POST(
  req: Request,
  context: { params: Promise<{ ref: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { ref } = await context.params;
    const { outcome } = z
      .object({ outcome: z.enum(["success", "failure"]).default("success") })
      .parse(await req.json().catch(() => ({})));
    return ok(await simulateAttempt(auth.userId, ref, outcome));
  });
}
