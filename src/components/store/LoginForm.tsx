"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/client";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === "code") codeInput.current?.focus();
  }, [step]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [seconds]);

  async function request(event?: React.FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<{
        data: { devCode?: string; resendAfterSeconds: number; phone: string };
      }>("/api/v1/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone })
      });
      setStep("code");
      setSeconds(result.data.resendAfterSeconds);
      setDevCode(result.data.devCode ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code");
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/v1/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone, code })
      });
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify the code");
      setBusy(false);
    }
  }

  return (
    <div className="card p-6 sm:p-8">
      {step === "phone" ? (
        <form onSubmit={request} className="space-y-5">
          <div>
            <label className="label" htmlFor="phone">Mobile number</label>
            <input
              id="phone"
              className="input"
              inputMode="tel"
              autoComplete="tel"
              placeholder="98XXXXXXXX"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
            />
            <p className="mt-2 text-[11px] text-[var(--muted)]">
              We will text you a 6-digit verification code. Standard SMS rates may apply.
            </p>
          </div>
          {error ? (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn w-full" disabled={busy}>
            {busy ? "Sending…" : "Send code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-5">
          <div>
            <label className="label" htmlFor="code">Verification code</label>
            <input
              ref={codeInput}
              id="code"
              className="input text-center text-lg tracking-[0.4em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              required
            />
            <p className="mt-2 text-[11px] text-[var(--muted)]">
              Sent to {phone}. {seconds > 0 ? `Resend available in ${seconds}s.` : ""}
            </p>
            {devCode ? (
              <p className="mt-2 border border-dashed border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[11px]">
                Development code: <strong>{devCode}</strong>
              </p>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn w-full" disabled={busy || code.length !== 6}>
            {busy ? "Verifying…" : "Verify and continue"}
          </button>
          <div className="flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => setStep("phone")}
              className="inline-flex min-h-11 items-center underline"
            >
              Change number
            </button>
            <button
              type="button"
              onClick={() => request()}
              className="inline-flex min-h-11 items-center underline"
              disabled={seconds > 0 || busy}
            >
              Resend code
            </button>
          </div>
        </form>
      )}
      <p className="mt-6 border-t border-[var(--line)] pt-4 text-[10px] leading-5 text-[var(--muted)]">
        By continuing you agree to our <a href="/policies/terms" className="underline">terms</a> and{" "}
        <a href="/policies/privacy" className="underline">privacy policy</a>. Your number is used for
        order updates and sign-in only.
      </p>
    </div>
  );
}
