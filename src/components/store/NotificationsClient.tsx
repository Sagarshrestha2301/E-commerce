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

  async function load() {
    try {
      const result = await apiFetch<{ data: Notification[] }>("/api/v1/notifications");
      setItems(result.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id: string) {
    await apiFetch(`/api/v1/notifications/${id}/read`, { method: "POST" }).catch(() => null);
    setItems((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
  }

  async function markAll() {
    await apiFetch("/api/v1/notifications/read-all", { method: "POST" }).catch(() => null);
    setItems((current) => current.map((item) => ({ ...item, read: true })));
  }

  if (loading) return <p className="text-sm text-[var(--muted)]">Loading notifications…</p>;

  if (!items.length) {
    return (
      <div className="border border-dashed border-[var(--line)] p-10 text-center text-sm text-[var(--muted)]">
        No notifications yet. Order updates will appear here.
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button type="button" className="tap text-[11px] underline" onClick={markAll}>Mark all as read</button>
      </div>
      <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {items.map((item) => (
          <div key={item.id} className={`py-4 ${item.read ? "opacity-60" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm">{item.title}</p>
                <p className="mt-1 text-[12px] leading-6 text-[var(--muted)]">{item.body}</p>
                <p className="eyebrow mt-1">
                  {new Date(item.createdAt).toLocaleString("en-NP", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                {item.data?.orderId ? (
                  <Link href={`/account/orders/${item.data.orderId}`} className="tap text-[10px] underline">View order</Link>
                ) : null}
                {!item.read ? (
                  <button type="button" className="tap text-[10px] underline" onClick={() => markRead(item.id)}>
                    Mark read
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
