"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links: Array<[string, string, string]> = [
  ["/admin", "Dashboard", "dashboard.read"],
  ["/admin/orders", "Orders", "orders.read"],
  ["/admin/products", "Products", "products.read"],
  ["/admin/categories", "Categories", "categories.manage"],
  ["/admin/inventory", "Inventory", "inventory.read"],
  ["/admin/customers", "Customers", "customers.read"],
  ["/admin/payments", "Payments", "payments.read"],
  ["/admin/refunds", "Refunds", "payments.read"],
  ["/admin/shipments", "Shipments", "shipments.read"],
  ["/admin/returns", "Returns", "returns.read"],
  ["/admin/promotions", "Promotions", "promotions.manage"],
  ["/admin/reviews", "Reviews", "reviews.manage"],
  ["/admin/complaints", "Complaints", "complaints.manage"],
  ["/admin/reports", "Reports", "reports.read"],
  ["/admin/staff", "Staff & roles", "staff.manage"],
  ["/admin/settings", "Settings", "settings.manage"],
  ["/admin/audit", "Audit log", "audit.read"]
];

export function AdminNav({
  permissions,
  newOrderCount = 0
}: {
  permissions: string[];
  newOrderCount?: number;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="admin-nav">
      {links
        .filter(([, , permission]) => permissions.includes(permission))
        .map(([href, label]) => {
          const active = pathname === href || (href !== "/admin" && pathname.startsWith(href));
          return (
            <Link key={href} href={href} data-active={active} aria-current={active ? "page" : undefined}>
              <span>{label}</span>
              {href === "/admin/orders" && newOrderCount > 0 ? (
                <span
                  className="badge badge-accent"
                  aria-label={`${newOrderCount} unread new ${newOrderCount === 1 ? "order" : "orders"}`}
                >
                  {newOrderCount}
                </span>
              ) : null}
            </Link>
          );
        })}
    </nav>
  );
}
