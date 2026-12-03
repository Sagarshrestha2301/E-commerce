import { ProfileForm } from "@/components/store/ProfileForm";

export const dynamic = "force-dynamic";

export default function ProfilePage() {
  return (
    <div>
      <h1 className="page-title">Profile</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Manage the details we use to reach you.</p>
      <div className="mt-8">
        <ProfileForm />
      </div>
    </div>
  );
}
