import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { setDefaultAddress } from "@/server/services/users";

export async function POST(
  req: Request,
  context: { params: Promise<{ addressId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { addressId } = await context.params;
    return ok(await setDefaultAddress(auth.userId, addressId));
  });
}
