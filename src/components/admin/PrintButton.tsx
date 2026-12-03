"use client";

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button type="button" className="btn btn-outline" onClick={() => window.print()}>
      {label}
    </button>
  );
}
