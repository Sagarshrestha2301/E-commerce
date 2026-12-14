const tones: Record<string, "success" | "danger" | "info" | "neutral"> = {
  Delivered: "success",
  Returned: "info",
  Shipped: "info",
  Cancelled: "danger",
  "Delivery failed": "danger"
};

function Icon({ tone }: { tone: string }) {
  if (tone === "success") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 8.5 3.2 3.2L13 4.8" />
      </svg>
    );
  }
  if (tone === "danger") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="8" cy="8" r="6" />
        <path d="m5.5 10.5 5-5" />
      </svg>
    );
  }
  if (tone === "info") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 7.2v4" />
        <circle cx="8" cy="4.9" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return null;
}

// Status always carries a word, and a colour never carries the meaning alone.
export function OrderStatusBadge({ status }: { status: string }) {
  const tone = tones[status] ?? "neutral";
  const toneClass =
    tone === "success"
      ? "badge badge-success"
      : tone === "danger"
        ? "badge badge-danger"
        : tone === "info"
          ? "badge border-link/40 bg-link/10 text-link"
          : "badge";

  return (
    <span className={toneClass}>
      <Icon tone={tone} />
      {status}
    </span>
  );
}
