import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="shell max-w-3xl py-12 md:py-16">
      <p className="eyebrow">Our story</p>
      <h1 className="page-title mt-3">AARAM</h1>

      <div className="mt-8 space-y-5 text-sm leading-7 text-[var(--muted)]">
        <p>
          AARAM is a clothing label based in Kathmandu. We make everyday pieces in
          linen, cotton and wool, designed to be worn across seasons rather than
          replaced every year.
        </p>
        <p>
          We design in Kathmandu and produce in small runs with a close circle of
          weavers, dyers and tailors in the valley. Natural fibres, honest
          construction and a palette drawn from the city.
        </p>
        <p>
          Every product page lists the fabric, fit, measurements and care
          instructions. If something is not right, our exchange policy is written
          to be used.
        </p>
      </div>

      <dl className="mt-10 max-w-md border-t border-line text-sm">
        {[
          ["Based in", "Kathmandu, Nepal"],
          ["Materials", "Linen, cotton and wool"],
          ["Production", "Small local runs"],
          ["Orders", "Cash on Delivery, eSewa, Khalti"]
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-line py-3">
            <dt className="text-[var(--muted)]">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/shop" className="btn">
          Shop the collection
        </Link>
        <Link href="/contact" className="btn btn-outline">
          Contact us
        </Link>
      </div>
    </div>
  );
}
