import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { complaintResolveSchema } from "@/lib/validation";
import { resolveComplaint } from "@/server/services/engagement";

export async function POST(
  req: Request,
  context: { params: Promise<{ complaintId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("complaints.manage");
    const { complaintId } = await context.params;
    const input = complaintResolveSchema.parse(await req.json());
    return ok(await resolveComplaint(auth.userId, complaintId, input.resolutionNote));
  });
}
