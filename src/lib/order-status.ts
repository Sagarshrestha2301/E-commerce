export const CUSTOMER_STATUS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Confirmed",
  packed: "Confirmed",
  ready_for_dispatch: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  completed: "Delivered",
  cancelled: "Cancelled",
  delivery_failed: "Delivery failed",
  returned: "Returned"
};

export const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "ready_for_dispatch", "cancelled"],
  processing: ["packed", "cancelled"],
  packed: ["ready_for_dispatch", "cancelled"],
  ready_for_dispatch: ["shipped", "cancelled"],
  shipped: ["delivered", "delivery_failed"],
  delivery_failed: ["shipped", "delivered", "cancelled"],
  delivered: ["completed", "returned"],
  completed: ["returned"],
  cancelled: [],
  returned: []
};

export function canTransition(from: string, to: string): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}
