
import type { Insights, Mover } from "../types";

const COLORS = [
  "#655bd7",
  "#e66d66",
  "#16a477",
  "#e7a23b",
  "#3b82c4",
  "#8a8fa3",
  "#b8579b",
];

const STATUS_LABEL: Record<Mover["status"], string> = {
  rising: "Rising",
  falling: "Falling",
  stable: "Stable",
  new: "New issue",
};

function TrendBadge({ status }: { status: Mover["status"] }) {
  return <span className={`tag st-${status}`}>{STATUS_LABEL[status]}</span>;
}

function formatChange(value: number | null) {
  if (value === null) return "Insufficient history";
  return `${value > 0 ? "+" : ""}${value}%`;
}

// Monotone cubic interpolation prevents artificial peaks and dips.
function createSmoothPath(points: { x: number; y: number }[]) {
  if (!points.length) return "";
  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y}`;
  }

  const n = points.length;
  const slopes: number[] = [];
  const tangents: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    slopes.push(dx === 0 ? 0 : dy / dx);
  }

  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    const previous = slopes[i - 1];
    const next = slopes[i];

    if (previous * next <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (previous + next) / 2;
    }
  }

  // Limit tangent magnitude to prevent overshooting.
  for (let i = 0; i < n - 1; i++) {
    const slope = slopes[i];

    if (slope === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }

    const a = tangents[i] / slope;
    const b = tangents[i + 1] / slope;
    const magnitude = a * a + b * b;

    if (magnitude > 9) {
      const scale = 3 / Math.sqrt(magnitude);
      tangents[i] = scale * a * slope;
      tangents[i + 1] = scale * b * slope;
    }
  }

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let i = 0; i < n - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    const dx = next.x - current.x;

    const cp1x = current.x + dx / 3;
    const cp1y = current.y + tangents[i] * dx / 3;

    const cp2x = next.x - dx / 3;
    const cp2y = next.y - tangents[i + 1] * dx / 3;

    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${next.x} ${next.y}`;
  }

  return path;
}

export default function Trends({
  trends,
}: {
  trends: Insights["trends"];
}) {
  const { weeks, series } = trends.weekly;
  const unit = trends.weekly.unit ?? "week";
  const window = trends.window ?? 4;
  const movers = trends.movers ?? [];

  const names = Object.keys(series);

  const alerts = movers.filter(
    (item) =>
      item.alert ??
      (item.status === "rising" || item.status === "new")
  );

  if (!weeks.length) {
    return (
      <div className="panel empty">
        Not enough dated feedback to show trends.
        Import feedback containing valid dates to unlock trend intelligence.
      </div>
    );
  }

  const W = 1000;
  const H = 360;

  const LEFT = 55;
  const RIGHT = 25;
  const TOP = 30;
  const BOTTOM = 65;

  const plotWidth = W - LEFT - RIGHT;
  const plotHeight = H - TOP - BOTTOM;
  const plotBottom = TOP + plotHeight;

  // Ignore invalid values when calculating the scale.
  const allValues = names.flatMap((name) =>
    series[name].filter(
      (value) => Number.isFinite(value) && value >= 0
    )
  );

  const dataMax = Math.max(0, ...allValues);
  const maxY = Math.max(1, Math.ceil(dataMax));

  // Integer ticks keep volume labels clean and consistent.
  const tickCount = Math.min(maxY, 5);
  const tickStep = Math.max(1, Math.ceil(maxY / tickCount));

  const ticks = Array.from(
    { length: Math.floor(maxY / tickStep) + 1 },
    (_, i) => i * tickStep
  );

  if (ticks[ticks.length - 1] !== maxY) {
    ticks.push(maxY);
  }

  const x = (index: number) =>
    LEFT +
    (index * plotWidth) / Math.max(1, weeks.length - 1);

  const y = (value: number) =>
    plotBottom - (value / maxY) * plotHeight;

  return (
    <div className="stack trend-intelligence">

      {/* Feedback volume chart */}
      <section className="panel trend-panel">
        <div className="trend-heading">
          <div>
            <span className="eyebrow">TEMPORAL ANALYSIS</span>
            <h3>Feedback volume over time</h3>
            <p className="sub">
              Track how customer pain points evolve across themes.
            </p>
          </div>

          <span className="pill">
            {unit === "month" ? "Monthly" : "Weekly"} view
          </span>
        </div>

        <div className="scroll">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="chart"
            role="img"
            aria-label="Customer feedback volume trends over time"
          >
            {/* Grid */}
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={LEFT}
                  x2={W - RIGHT}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke="#e9edf4"
                  strokeWidth="1"
                  strokeDasharray="5 7"
                />

                <text
                  x={LEFT - 14}
                  y={y(tick) + 4}
                  textAnchor="end"
                  fontSize="12"
                  fill="#8792a5"
                >
                  {tick}
                </text>
              </g>
            ))}

            {/* Series */}
            {names.map((name, index) => {
              const values = series[name];

              const points = values
                .slice(0, weeks.length)
                .map((value, i) => ({
                  x: x(i),
                  y: y(
                    Number.isFinite(value)
                      ? Math.max(0, value)
                      : 0
                  ),
                  value,
                  date: weeks[i],
                }));

              if (!points.length) return null;

              const path = createSmoothPath(points);
              const color = COLORS[index % COLORS.length];

              return (
                <g key={name}>
                  {/* Clean line without overlapping area fills */}
                  <path
                    d={path}
                    fill="none"
                    stroke={color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Subtle markers */}
                  {points.map((point, i) => (
                    <circle
                      key={`${name}-${i}`}
                      cx={point.x}
                      cy={point.y}
                      r="3"
                      fill="#ffffff"
                      stroke={color}
                      strokeWidth="2"
                    >
                      <title>
                        {`${name}: ${point.value} on ${point.date}`}
                      </title>
                    </circle>
                  ))}
                </g>
              );
            })}

            {/* X-axis labels */}
            <text
              x={LEFT}
              y={H - 20}
              fontSize="12"
              fill="#8792a5"
            >
              {weeks[0]}
            </text>

            <text
              x={W - RIGHT}
              y={H - 20}
              textAnchor="end"
              fontSize="12"
              fill="#8792a5"
            >
              {weeks[weeks.length - 1]}
            </text>
          </svg>
        </div>

        {/* Legend */}
        <div className="legend row-legend">
          {names.map((name, index) => (
            <span key={name}>
              <i
                className="dot"
                style={{
                  background: COLORS[index % COLORS.length],
                }}
              />
              {name}
            </span>
          ))}
        </div>
      </section>

      {/* Emerging issues */}
      <section className="panel trend-panel">
        <div className="trend-heading">
          <div>
            <h3>Emerging issues & trend alerts</h3>
            <p className="sub">
              Customer problems showing an increase in feedback volume.
            </p>
          </div>

          <span className="pill">{alerts.length} alerts</span>
        </div>

        {alerts.length === 0 ? (
          <div className="trend-empty">
            <span>✓</span>
            <div>
              <strong>No significant rising trends detected</strong>
              <p>
                Continue monitoring feedback for emerging problems.
              </p>
            </div>
          </div>
        ) : (
          <div className="trend-alert-list">
            {alerts.map((item) => (
              <article className="trend-alert" key={item.theme}>
                <div className="trend-alert-top">
                  <div>
                    <strong>{item.theme}</strong>
                    <p>
                      {item.alert_reason ??
                        "Customer feedback trend detected."}
                    </p>
                  </div>

                  <TrendBadge status={item.status} />
                </div>

                <div className="trend-alert-stats">
                  <span>
                    Recent: <b>{item.recent}</b>
                  </span>
                  <span>
                    Previous: <b>{item.prior ?? "N/A"}</b>
                  </span>
                  <span>
                    Change: <b>{formatChange(item.change_pct)}</b>
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Theme movement */}
      <section className="panel trend-panel">
        <div className="trend-heading">
          <div>
            <h3>Theme movement</h3>
            <p className="sub">
              Comparing the last {window} {unit}
              {window > 1 ? "s" : ""} with the preceding period.
            </p>
          </div>
        </div>

        {movers.length === 0 ? (
          <div className="trend-empty">
            No themes have enough feedback to classify yet.
          </div>
        ) : (
          <div className="scroll">
            <table className="tbl trend-table">
              <thead>
                <tr>
                  <th>Theme</th>
                  <th>Status</th>
                  <th>Recent</th>
                  <th>Previous</th>
                  <th>Change</th>
                </tr>
              </thead>

              <tbody>
                {movers.map((item) => (
                  <tr key={item.theme}>
                    <td><b>{item.theme}</b></td>
                    <td><TrendBadge status={item.status} /></td>
                    <td>{item.recent}</td>
                    <td>{item.prior ?? "N/A"}</td>
                    <td>
                      <span
                        className={
                          item.change_pct === null
                            ? ""
                            : item.change_pct > 0
                              ? "trend-positive"
                              : item.change_pct < 0
                                ? "trend-negative"
                                : ""
                        }
                      >
                        {formatChange(item.change_pct)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="hint">
        Trend classifications are based on feedback volume, not
        necessarily changes in customer satisfaction. New and rising
        trends are signals for investigation, not proof of product defects.
      </p>
    </div>
  );
}
