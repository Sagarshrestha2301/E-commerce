import { NotificationsClient } from "@/components/store/NotificationsClient";

export const dynamic = "force-dynamic";

export default function NotificationsPage() {
  return (
    <div>
      <h1 className="page-title">Notifications</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Order and account updates from AARAM.</p>
      <div className="mt-8">
        <NotificationsClient />
      </div>
    </div>
  );
}
