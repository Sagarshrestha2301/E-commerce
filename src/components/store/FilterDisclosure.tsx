"use client";

import { useState } from "react";

/**
 * On phones the filter form sat between the shopper and the product grid, so it
 * is collapsed behind a button below the desktop breakpoint and always shown
 * in the sticky desktop rail.
 */
export function FilterDisclosure({
  children,
  activeCount
}: {
  children: React.ReactNode;
  activeCount: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <div className="filter-toggle">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="shop-filters"
          onClick={() => setOpen((value) => !value)}
          className="btn btn-outline w-full justify-between"
        >
          <span>
            Filters
            {activeCount ? ` (${activeCount})` : ""}
          </span>
          <span aria-hidden="true">{open ? "−" : "+"}</span>
        </button>
      </div>
      <div id="shop-filters" className={`${open ? "block" : "hidden"} lg:block`}>
        {children}
      </div>
    </div>
  );
}
