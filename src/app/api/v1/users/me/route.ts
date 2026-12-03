import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { profileSchema } from "@/lib/validation";
import { getProfile, updateProfile } from "@/server/services/users";

export async function GET() {
  return handle(async () => {
    const auth = await requireUser();
    return ok(await getProfile(auth.userId));
  });
}

export async function PATCH(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const input = profileSchema.parse(await req.json());
    return ok(await updateProfile(auth.userId, input));
  });
}
