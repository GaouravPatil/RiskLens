import { useMemo } from "react";
import { PieChart, BarChart3, Layers, TrendingUp } from "lucide-react";

const SEVERITY_COLORS = {
  critical: "#b42318",
  high: "#9a5b13",
  medium: "#806418",
  low: "#4d6277",
};

export function SeverityDonutChart({ risks = [], activeFilter, onSelectSeverity }) {
  const counts = {
    critical: risks.filter((r) => r.severity === "critical").length,
    high: risks.filter((r) => r.severity === "high").length,
    medium: risks.filter((r) => r.severity === "medium").length,
    low: risks.filter((r) => r.severity === "low").length,
  };

  const total = risks.length || 1;

  const items = [
    { key: "critical", label: "Critical", count: counts.critical },
    { key: "high", label: "High", count: counts.high },
    { key: "medium", label: "Medium", count: counts.medium },
    { key: "low", label: "Low", count: counts.low },
  ];

  return (
    <div className="panel chart-card">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <PieChart size={16} className="title-icon" />
            Severity
          </h2>
          <p className="panel-subtitle">Cases by severity level</p>
        </div>
        {activeFilter && activeFilter !== "all" && (
          <button
            type="button"
            className="btn btn-small"
            onClick={() => onSelectSeverity("all")}
          >
            Clear filter
          </button>
        )}
      </div>

      <div className="severity-list">
        {items.map((item) => {
          const pct = Math.round((item.count / total) * 100);
          const isSelected = activeFilter === item.key;

          return (
            <button
              key={item.key}
              type="button"
              className={`severity-row ${isSelected ? "selected" : ""}`}
              onClick={() => onSelectSeverity(isSelected ? "all" : item.key)}
              title={`Filter by ${item.label}`}
            >
              <div className="severity-row-top">
                <span className="severity-name">
                  <span
                    className="severity-dot"
                    style={{ background: SEVERITY_COLORS[item.key] }}
                  />
                  {item.label}
                </span>
                <span className="severity-numbers">
                  {item.count} · {pct}%
                </span>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${pct}%`,
                    background: SEVERITY_COLORS[item.key],
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function RiskScoreHistogram({ risks = [] }) {
  const buckets = [
    { label: "0–25", min: 0, max: 25, color: "#4d6277" },
    { label: "26–50", min: 26, max: 50, color: "#806418" },
    { label: "51–75", min: 51, max: 75, color: "#9a5b13" },
    { label: "76–100", min: 76, max: 100, color: "#b42318" },
  ];

  const bucketCounts = buckets.map((b) => ({
    ...b,
    count: risks.filter((r) => r.risk_score >= b.min && r.risk_score <= b.max)
      .length,
  }));

  const maxCount = Math.max(...bucketCounts.map((b) => b.count), 1);

  return (
    <div className="panel chart-card">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <BarChart3 size={16} className="title-icon" />
            Score distribution
          </h2>
          <p className="panel-subtitle">Number of cases per score range</p>
        </div>
      </div>

      <div className="histogram">
        {bucketCounts.map((b) => {
          const heightPct = Math.round((b.count / maxCount) * 100);

          return (
            <div key={b.label} className="histogram-col">
              <span className="histogram-value">{b.count}</span>
              <div className="histogram-track">
                <div
                  className="histogram-fill"
                  style={{
                    height: `${Math.max(heightPct, b.count > 0 ? 4 : 0)}%`,
                    background: b.color,
                  }}
                />
              </div>
              <span className="histogram-label">{b.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EntityBreakdownChart({ risks = [] }) {
  const entityCounts = risks.reduce((acc, r) => {
    const type = (r.entity_type || "unknown").toUpperCase();
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {});

  const total = risks.length || 1;
  const entries = Object.entries(entityCounts).sort((a, b) => b[1] - a[1]);
  const palette = ["#2f5d8a", "#4d6277", "#2e6b4f", "#806418", "#9a5b13"];

  return (
    <div className="panel chart-card">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <Layers size={16} className="title-icon" />
            Entities
          </h2>
          <p className="panel-subtitle">
            {entries.length} {entries.length === 1 ? "category" : "categories"}
          </p>
        </div>
      </div>

      <div className="entity-list">
        {entries.length === 0 ? (
          <div className="empty-state compact">
            <p>No entity data yet.</p>
          </div>
        ) : (
          entries.map(([entity, count], idx) => {
            const pct = Math.round((count / total) * 100);
            const color = palette[idx % palette.length];

            return (
              <div key={entity} className="entity-row">
                <div className="entity-row-top">
                  <span className="entity-name">{entity.toLowerCase()}</span>
                  <span className="entity-numbers">
                    {count} · {pct}%
                  </span>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${pct}%`, background: color }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function RiskTimelineChart({ risks = [] }) {
  const timeBins = useMemo(() => {
    if (!risks.length) return [];

    const sorted = [...risks].sort(
      (a, b) => new Date(a.detected_at) - new Date(b.detected_at)
    );

    const groups = {};
    sorted.forEach((r) => {
      if (!r.detected_at) return;
      const dateKey = new Date(r.detected_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
      groups[dateKey] = (groups[dateKey] || 0) + 1;
    });

    return Object.entries(groups).map(([time, count]) => ({ time, count }));
  }, [risks]);

  const maxVal = Math.max(...timeBins.map((t) => t.count), 1);
  const width = 520;
  const height = 130;
  const padding = 22;

  const points = timeBins.map((bin, index) => {
    const x =
      padding +
      (index / Math.max(timeBins.length - 1, 1)) * (width - padding * 2);
    const y = height - padding - (bin.count / maxVal) * (height - padding * 2);
    return { x, y, ...bin };
  });

  const pathD = points.reduce((acc, pt, idx) => {
    return idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
  }, "");

  const areaD = points.length
    ? `${pathD} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`
    : "";

  const labelIndexes =
    points.length <= 4
      ? points.map((_, index) => index)
      : [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <div className="panel chart-card">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <TrendingUp size={16} className="title-icon" />
            Cases over time
          </h2>
          <p className="panel-subtitle">New risk events grouped by day</p>
        </div>
      </div>

      <div className="timeline-container">
        {timeBins.length < 2 ? (
          <div className="empty-state compact">
            <p>Not enough data to draw a trend yet.</p>
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="timeline-svg"
            role="img"
            aria-label="Risk events per day"
          >
            <defs>
              <linearGradient id="timelineFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2f5d8a" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#2f5d8a" stopOpacity="0" />
              </linearGradient>
            </defs>

            <line
              x1={padding}
              y1={height / 2}
              x2={width - padding}
              y2={height / 2}
              stroke="#e7eaee"
              strokeDasharray="3 4"
            />
            <line
              x1={padding}
              y1={height - padding}
              x2={width - padding}
              y2={height - padding}
              stroke="#dfe3e8"
            />

            <path d={areaD} fill="url(#timelineFill)" />
            <path
              d={pathD}
              fill="none"
              stroke="#2f5d8a"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((pt, idx) => (
              <g key={idx}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="3.5"
                  fill="#fff"
                  stroke="#2f5d8a"
                  strokeWidth="2"
                />
                <title>{`${pt.time}: ${pt.count} events`}</title>
              </g>
            ))}

            {labelIndexes.map((idx) => {
              const pt = points[idx];
              const anchor =
                idx === 0
                  ? "start"
                  : idx === points.length - 1
                    ? "end"
                    : "middle";

              return (
                <text
                  key={`label-${idx}`}
                  x={pt.x}
                  y={height - 4}
                  textAnchor={anchor}
                  fill="#7a8794"
                  fontSize="10"
                >
                  {pt.time}
                </text>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
