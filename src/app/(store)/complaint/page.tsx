import type { Metadata } from "next";
import { ComplaintForm } from "@/components/store/ComplaintForm";

export const metadata: Metadata = { title: "Submit a complaint" };

export default function ComplaintPage() {
  return (
    <div className="shell max-w-4xl py-14">
      <p className="eyebrow">Customer care</p>
      <h1 className="page-title mt-3">Submit a complaint</h1>
      <p className="mt-4 max-w-xl text-sm leading-7 text-[var(--muted)]">
        We take complaints seriously. Tell us what happened and our team will review it and contact
        you. If you have an order number, include it so we can find the details quickly.
      </p>
      <div className="mt-8">
        <ComplaintForm />
      </div>
    </div>
  );
}
