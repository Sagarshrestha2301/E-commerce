import { requireAdminPage } from "@/lib/admin-page";
import { listCoupons } from "@/server/services/admin";
import { CouponForm } from "@/components/admin/CouponForm";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminPromotionsPage() {
  await requireAdminPage("promotions.manage");
  const coupons = await listCoupons();

  return (
    <div>
      <p className="eyebrow">Marketing</p>
      <h1 className="mt-2 text-3xl">Promotions</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        Coupons apply at checkout and are validated again under the order transaction.
      </p>

      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Code</th><th>Discount</th><th>Minimum</th><th>Limits</th><th>Used</th><th>Active</th><th></th></tr></thead>
          <tbody>
            {coupons.map((coupon) => (
              <tr key={coupon.publicId}>
                <td>{coupon.code}</td>
                <td>
                  {coupon.discountType === "percentage"
                    ? `${coupon.discountValue}%`
                    : formatPaisa(coupon.discountValue)}
                  {coupon.maxDiscountPaisa ? <span className="text-[10px] text-[var(--muted)]"> (max {formatPaisa(coupon.maxDiscountPaisa)})</span> : null}
                </td>
                <td>{formatPaisa(coupon.minimumOrderPaisa)}</td>
                <td className="text-[10px]">
                  {coupon.usageLimitTotal ?? "∞"} total / {coupon.usageLimitUser ?? "∞"} per customer
                </td>
                <td>{coupon._count.redemptions}</td>
                <td>{coupon.isActive ? "Yes" : "No"}</td>
                <td>
                  {coupon.isActive ? (
                    <AdminActionButton
                      endpoint={`/api/v1/admin/coupons/${coupon.publicId}/deactivate`}
                      label="Deactivate"
                      ariaLabel={`Deactivate coupon ${coupon.code}`}
                      confirmText="Deactivate this coupon?"
                    />
                  ) : null}
                </td>
              </tr>
            ))}
            {!coupons.length ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[var(--muted)]">
                  No coupons yet. Create the first one below.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-xl">Create a coupon</h2>
      <div className="mt-3"><CouponForm /></div>
    </div>
  );
}
