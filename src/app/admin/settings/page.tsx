import { requireAdminPage } from "@/lib/admin-page";
import { getSettings } from "@/lib/settings";
import { SettingsForm } from "@/components/admin/SettingsForm";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdminPage("settings.manage");
  const settings = await getSettings();

  return (
    <div>
      <p className="eyebrow">Configuration</p>
      <h1 className="mt-2 text-3xl">Store settings</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        Timers and contact details used across checkout, COD confirmation and the storefront.
      </p>
      <div className="mt-6">
        <SettingsForm initial={settings} />
      </div>
    </div>
  );
}
