import { AddressManager } from "@/components/store/AddressManager";

export const dynamic = "force-dynamic";

export default function AddressesPage() {
  return (
    <div>
      <h1 className="page-title">Addresses</h1>
      <p className="mt-2 max-w-lg text-sm text-[var(--muted)]">
        Save the places you order to most. Changing an address here never alters the delivery
        details of an order already placed.
      </p>
      <div className="mt-8">
        <AddressManager />
      </div>
    </div>
  );
}
