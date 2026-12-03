import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getOwnComplaint } from "@/server/services/engagement";

export async function GET(
  _req: Request,
  context: { params: Promise<{ complaintId: string }> }
) {
  return handle(async () => {
    const auth = await requireUser();
    const { complaintId } = await context.params;
    return ok(await getOwnComplaint(auth.userId, complaintId));
  });
}
