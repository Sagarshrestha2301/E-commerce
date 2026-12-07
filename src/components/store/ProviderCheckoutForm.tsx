"use client";

import { useEffect, useRef } from "react";

/**
 * Posts the signed eSewa form as soon as it renders. The visible button is the
 * fallback when scripting is unavailable or the automatic submit is blocked.
 */
export function ProviderCheckoutForm({
  action,
  fields
}: {
  action: string;
  fields: Record<string, string>;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.submit();
  }, []);

  return (
    <form ref={formRef} action={action} method="POST" className="space-y-4">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" className="btn w-full">
        Continue to eSewa
      </button>
    </form>
  );
}
