import { handle, created, assertSameOrigin } from "@/lib/api";
import { getAuth } from "@/lib/auth";
import { complaintSchema } from "@/lib/validation";
import { createComplaint } from "@/server/services/engagement";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await getAuth();
    const input = complaintSchema.parse(await req.json());
    return created(await createComplaint({ ...input, userId: auth?.userId ?? null }));
  });
}
