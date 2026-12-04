"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/client";

type Profile = {
  phone: string;
  displayName: string | null;
  email: string | null;
  createdAt: string;
  orderCount: number;
};

export function ProfileForm() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    apiFetch<{ data: Profile }>("/api/v1/users/me")
      .then((result) => {
        setProfile(result.data);
        setDisplayName(result.data.displayName ?? "");
        setEmail(result.data.email ?? "");
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "We could not load your profile. Refresh to try again.")
      );
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const result = await apiFetch<{ data: Profile }>("/api/v1/users/me", {
        method: "PATCH",
        body: JSON.stringify({ displayName: displayName || null, email: email || null })
      });
      setProfile(result.data);
      setNotice("Profile updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not save your profile. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function deactivate() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/v1/users/me/deactivation", { method: "POST" });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not deactivate your account. Try again.");
      setBusy(false);
    }
  }

  if (!profile)
    return error ? (
      <p role="alert" className="text-sm text-[var(--danger)]">
        {error}
      </p>
    ) : (
      <p role="status" className="text-sm text-[var(--muted)]">
        Loading profile…
      </p>
    );

  return (
    <div className="space-y-8">
      <form onSubmit={save} className="card max-w-xl space-y-4 p-5">
        <div>
          <label className="label" htmlFor="profile-phone">
            Mobile number
          </label>
          <input id="profile-phone" className="input bg-[var(--surface)]" value={profile.phone} disabled />
          <p id="profile-phone-hint" className="mt-1 text-[11px] text-[var(--muted)]">
            Used for sign-in and order updates. Contact us if it needs to change.
          </p>
        </div>
        <div>
          <label className="label" htmlFor="displayName">Name</label>
          <input
            id="displayName"
            className="input"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Your name"
          />
        </div>
        <div>
          <label className="label" htmlFor="email">Email (optional)</label>
          <input
            id="email"
            type="email"
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div aria-live="polite">
          {notice ? (
            <p role="status" className="text-xs text-[var(--muted)]">
              {notice}
            </p>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-xs text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </form>

      <div className="max-w-xl border border-[var(--danger)] p-5">
        <h2 className="text-lg text-[var(--danger)]">Deactivate account</h2>
        <p className="mt-2 text-[13px] leading-6 text-[var(--muted)]">
          Deactivation signs you out and prevents future sign-in. Legally required order and payment
          records are preserved. Contact support if you need help with your data.
        </p>
        {confirmDeactivate ? (
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn btn-danger" onClick={deactivate} disabled={busy}>
              {busy ? "Deactivating…" : "Yes, deactivate my account"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDeactivate(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-outline mt-3" onClick={() => setConfirmDeactivate(true)}>
            Deactivate account
          </button>
        )}
      </div>
    </div>
  );
}
