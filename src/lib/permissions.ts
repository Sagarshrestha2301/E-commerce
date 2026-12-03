export const PERMISSIONS = [
  "dashboard.read",
  "products.read",
  "products.write",
  "categories.manage",
  "inventory.read",
  "inventory.adjust",
  "orders.read",
  "orders.manage",
  "payments.read",
  "payments.refund",
  "shipments.read",
  "shipments.manage",
  "returns.read",
  "returns.manage",
  "customers.read",
  "customers.manage",
  "promotions.manage",
  "reviews.manage",
  "complaints.manage",
  "staff.manage",
  "reports.read",
  "settings.manage",
  "audit.read"
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const STAFF_DEFAULT_PERMISSIONS: Permission[] = [
  "dashboard.read",
  "products.read",
  "inventory.read",
  "orders.read",
  "orders.manage",
  "shipments.read",
  "shipments.manage",
  "returns.read",
  "returns.manage",
  "customers.read",
  "reviews.manage",
  "complaints.manage"
];

export const OWNER_ROLE = "owner";
export const STAFF_ROLE = "staff";
export const CUSTOMER_ROLE = "customer";
