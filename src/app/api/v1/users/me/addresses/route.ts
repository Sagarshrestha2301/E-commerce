import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { addressSchema } from "@/lib/validation";
import { createAddress, listAddresses } from "@/server/services/users";

export async function GET() {
  return handle(async () => {
    const auth = await requireUser();
    return ok(await listAddresses(auth.userId));
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const input = addressSchema.parse(await req.json());
    return created(await createAddress(auth.userId, input));
  });
}
