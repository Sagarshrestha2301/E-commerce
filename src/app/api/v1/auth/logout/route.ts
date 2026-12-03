import { handle, noContent, assertSameOrigin } from "@/lib/api";
import { revokeSession, clearGuestCartToken } from "@/lib/auth";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    await revokeSession();
    await clearGuestCartToken();
    return noContent();
  });
}
