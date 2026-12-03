import { formatPaisa } from "@/lib/money";

type Point = { day: string; orders: number; grossPaisa: number };

function axisDate(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC"
  });
}

function compactPaisa(paisa: number) {
  const rupees = paisa / 100;
  if (rupees >= 10_000_000) return `NPR ${(rupees / 10_000_000).toFixed(1)} crore`;
  if (rupees >= 100_000) return `NPR ${(rupees / 100_000).toFixed(1)} lakh`;
  if (rupees >= 1_000) {
    return `NPR ${(rupees / 1_000).toFixed(rupees >= 10_000 ? 0 : 1)}k`;
  }
  return `NPR ${Math.round(rupees)}`;
}

/**
 * One series, one axis, one message. The chart is server-rendered SVG:
 * no chart dependency, no layout shift, and the daily figures stay
 * available as a collapsed table for keyboard and screen-reader users.
 */
export function SalesTrendChart({ series }: { series: Point[] }) {
  const width = 720;
  const height = 236;
  const margin = { top: 26, right: 16, bottom: 28, left: 16 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const orders = series.reduce((sum, point) => sum + point.orders, 0);
  const gross = series.reduce((sum, point) => sum + point.grossPaisa, 0);
  const peak = series.reduce<Point | null>(
    (best, point) => (!best || point.grossPaisa > best.grossPaisa ? point : best),
    null
  );

  if (!orders) {
    return (
      <figure className="border-t border-[var(--line-strong)] pt-4">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl">Sales</h2>
          <p className="text-[11px] text-[var(--muted)]">Last 30 days</p>
        </figcaption>
        <p className="mt-10 border border-dashed border-[var(--line)] px-4 py-10 text-center text-[13px] text-[var(--muted)]">
          No orders in the last 30 days. Sales will appear here once orders arrive.
        </p>
      </figure>
    );
  }

  const max = Math.max(1, ...series.map((point) => point.grossPaisa));
  const baseline = margin.top + innerHeight;
  const x = (index: number) =>
    margin.left + (series.length === 1 ? innerWidth / 2 : (index / (series.length - 1)) * innerWidth);
  const y = (value: number) => margin.top + (1 - value / max) * innerHeight;

  const coordinates = series.map((point, index) => ({
    ...point,
    x: x(index),
    y: y(point.grossPaisa)
  }));
  const line = coordinates.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = [
    `${coordinates[0]!.x.toFixed(1)},${baseline}`,
    ...coordinates.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`),
    `${coordinates[coordinates.length - 1]!.x.toFixed(1)},${baseline}`
  ].join(" ");

  const middle = coordinates[Math.floor(coordinates.length / 2)]!;
  const peakPoint = coordinates.find((point) => point.day === peak?.day) ?? null;
  const labelY = peakPoint ? Math.max(margin.top + 8, peakPoint.y - 12) : 0;

  return (
    <figure className="border-t border-[var(--line-strong)] pt-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-xl">Sales</h2>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Last 30 days · {orders} {orders === 1 ? "order" : "orders"} · {formatPaisa(gross)} gross
          </p>
        </div>
        <p className="text-[11px] text-[var(--muted)]">Peak day {axisDate(peak!.day)}</p>
      </figcaption>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Daily gross sales for the last 30 days. Total ${formatPaisa(gross)} across ${orders} orders. Peak ${formatPaisa(peak!.grossPaisa)} on ${axisDate(peak!.day)}.`}
        className="mt-3 h-auto w-full"
      >
        <title>Daily gross sales, last 30 days</title>
        <desc>
          One line showing daily gross order value. The same figures are listed in the daily
          table below the chart.
        </desc>

        {[1, 0.5, 0].map((fraction) => {
          const lineY = margin.top + (1 - fraction) * innerHeight;
          return (
            <g key={fraction}>
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={lineY}
                y2={lineY}
                stroke="var(--line)"
                strokeWidth="1"
              />
              <text
                x={margin.left}
                y={lineY - 5}
                fontSize="9.5"
                fill="var(--muted)"
              >
                {compactPaisa(Math.round(max * fraction))}
              </text>
            </g>
          );
        })}

        <polygon points={area} fill="var(--indigo)" opacity="0.1" />
        <polyline
          points={line}
          fill="none"
          stroke="var(--indigo)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {coordinates.map((point) => (
          <circle
            key={point.day}
            cx={point.x}
            cy={point.y}
            r={point.day === peak?.day ? 4 : 2}
            fill={point.day === peak?.day ? "var(--indigo)" : "var(--paper)"}
            stroke="var(--indigo)"
            strokeWidth="1.5"
          >
            <title>
              {`${axisDate(point.day)}: ${formatPaisa(point.grossPaisa)} · ${point.orders} ${point.orders === 1 ? "order" : "orders"}`}
            </title>
          </circle>
        ))}

        {peakPoint ? (
          <text
            x={Math.min(width - margin.right - 8, Math.max(margin.left + 4, peakPoint.x))}
            y={labelY}
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="var(--foreground)"
          >
            {compactPaisa(peakPoint.grossPaisa)}
          </text>
        ) : null}

        <text x={coordinates[0]!.x} y={height - 8} fontSize="10" fill="var(--muted)">
          {axisDate(coordinates[0]!.day)}
        </text>
        <text x={middle.x} y={height - 8} textAnchor="middle" fontSize="10" fill="var(--muted)">
          {axisDate(middle.day)}
        </text>
        <text
          x={coordinates[coordinates.length - 1]!.x}
          y={height - 8}
          textAnchor="end"
          fontSize="10"
          fill="var(--muted)"
        >
          {axisDate(coordinates[coordinates.length - 1]!.day)}
        </text>
      </svg>

      <details className="group mt-4 border-t border-[var(--line)]">
        <summary className="flex cursor-pointer items-center justify-between py-2.5 text-[11px] text-[var(--muted)] transition-colors hover:text-ink">
          <span>Daily figures</span>
          <span className="group-open:hidden">+</span>
          <span className="hidden group-open:inline">−</span>
        </summary>
        <div className="max-h-64 overflow-y-auto pb-2">
          <table className="table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Orders</th>
                <th>Gross</th>
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.day}>
                  <td>{axisDate(point.day)}</td>
                  <td>{point.orders}</td>
                  <td>{formatPaisa(point.grossPaisa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
