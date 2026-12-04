"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string;
  data: { orderId?: string; returnId?: string } | null;
  read: boolean;
  createdAt: string;
};

export function NotificationsClient() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const result = await apiFetch<{ data: Notification[] }>("/api/v1/notifications");
      setItems(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not load your notifications.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id: string) {
    setError(null);
    try {
      await apiFetch(`/api/v1/notifications/${id}/read`, { method: "POST" });
      setItems((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark that update as read.");
    }
  }

  async function markAll() {
    setError(null);
    try {
      await apiFetch("/api/v1/notifications/read-all", { method: "POST" });
      setItems((current) => current.map((item) => ({ ...item, read: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark all updates as read.");
    }
  }

  if (loading) {
    return (
      <p role="status" className="text-sm text-[var(--muted)]">
        Loading notifications…
      </p>
    );
  }

  if (error && !items.length) {
    return (
      <div className="border border-[var(--danger)] p-8 text-center">
        <p role="alert" className="text-sm text-[var(--danger)]">
          {error}
        </p>
        <button type="button" className="btn btn-outline mt-5" onClick={load}>
          Try again
        </button>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="border border-dashed border-[var(--line)] p-10 text-center text-sm text-[var(--muted)]">
        No notifications yet. Order updates will appear here.
      </div>
    );
  }

  const unread = items.filter((item) => !item.read).length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11.5px] text-[var(--muted)]">
          {unread ? `${unread} unread` : "All caught up"}
        </p>
        {unread ? (
          <button type="button" className="tap text-[12px] underline" onClick={markAll}>
            Mark all as read
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mb-4 border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}

      <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {items.map((item) => (
          <li key={item.id} className="py-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className={item.read ? "text-sm text-[var(--muted)]" : "text-sm font-medium"}>
                  {item.title}
                  {item.read ? <span className="sr-only"> (read)</span> : null}
                </p>
                <p className="mt-1 text-[12.5px] leading-6 text-[var(--muted)]">{item.body}</p>
                <p className="eyebrow mt-1">
                  <time dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString("en-NP", {
                      dateStyle: "medium",
                      timeStyle: "short"
                    })}
                  </time>
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {item.data?.orderId ? (
                  <Link
                    href={`/account/orders/${item.data.orderId}`}
                    className="tap text-[11.5px] underline"
                    aria-label={`View the order for “${item.title}”`}
                  >
                    View order
                  </Link>
                ) : null}
                {!item.read ? (
                  <button
                    type="button"
                    className="tap text-[11.5px] underline"
                    aria-label={`Mark “${item.title}” as read`}
                    onClick={() => markRead(item.id)}
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
