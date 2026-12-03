import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { settingsSchema } from "@/lib/validation";
import { getSettings, setSetting, validateSettingPatch } from "@/lib/settings";
import { recordAudit } from "@/lib/audit";

export async function GET() {
  return handle(async () => {
    await requirePermission("settings.manage");
    return ok(await getSettings());
  });
}

export async function PATCH(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("settings.manage");
    const input = settingsSchema.parse(await req.json());
    validateSettingPatch(input);
    for (const [key, value] of Object.entries(input)) {
      await setSetting(key, value, auth.userId);
    }
    await recordAudit({
      actorUserId: auth.userId,
      action: "settings.updated",
      entityType: "store_settings",
      entityId: "global",
      after: input
    });
    return ok(await getSettings());
  });
}
