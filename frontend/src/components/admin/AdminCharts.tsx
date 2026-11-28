import { useId, useState } from 'react';
import type { AdminAnalyticsData } from '../../features/auth/types';

interface ActivityAreaChartProps {
  series: AdminAnalyticsData['dailySeries'];
}

export function ActivityAreaChart({ series }: ActivityAreaChartProps) {
  const gradBlueId = useId();
  const gradGreenId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [showPageViews, setShowPageViews] = useState(true);
  const [showInquiries, setShowInquiries] = useState(true);

  if (series.length === 0) {
    return (
      <div className="admin-chart-empty">
        No daily time-series activity recorded yet.
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padX = 28;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const maxVal = Math.max(
    4,
    ...series.map((d) => Math.max(d.events, d.pageViews, d.inquiries * 3)),
  );

  const xFor = (idx: number) =>
    series.length === 1 ? padX + plotW / 2 : padX + (idx / (series.length - 1)) * plotW;
  const yFor = (val: number) => padY + plotH - (val / maxVal) * plotH;

  const buildLinePath = (getter: (d: (typeof series)[number]) => number) =>
    series
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(getter(d)).toFixed(1)}`)
      .join(' ');

  const buildAreaPath = (getter: (d: (typeof series)[number]) => number) => {
    const line = buildLinePath(getter);
    const lastX = xFor(series.length - 1).toFixed(1);
    const firstX = xFor(0).toFixed(1);
    const baseY = (padY + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const activeIndex = hoverIdx ?? series.length - 1;
  const activePoint = series[activeIndex];

  return (
    <div className="admin-chart-wrap">
      <div className="admin-chart-legend-row">
        <div className="admin-chart-toggles">
          <span className="admin-legend-item">
            <span className="admin-legend-dot" style={{ background: '#38bdf8' }} />
            <span>All Events</span>
          </span>
          <button
            type="button"
            className={`admin-legend-toggle ${showPageViews ? 'is-on' : ''}`}
            onClick={() => setShowPageViews((p) => !p)}
          >
            <span className="admin-legend-dot" style={{ background: '#818cf8' }} />
            <span>Page Views</span>
          </button>
          <button
            type="button"
            className={`admin-legend-toggle ${showInquiries ? 'is-on' : ''}`}
            onClick={() => setShowInquiries((p) => !p)}
          >
            <span className="admin-legend-dot" style={{ background: '#34d399' }} />
            <span>Inquiries</span>
          </button>
        </div>

        {activePoint ? (
          <div className="admin-chart-readout">
            <strong>{activePoint.date}</strong> · {activePoint.events} events ·{' '}
            {activePoint.pageViews} views · {activePoint.inquiries} inquiries ·{' '}
            {activePoint.signups} signups
          </div>
        ) : null}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="admin-svg-chart"
        role="img"
        aria-label="14-day workspace activity trend chart"
      >
        <defs>
          <linearGradient id={gradBlueId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id={gradGreenId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((step) => {
          const y = padY + plotH - step * plotH;
          return (
            <line
              key={step}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--color-border-default)"
              strokeDasharray="3 4"
            />
          );
        })}

        <path d={buildAreaPath((d) => d.events)} fill={`url(#${gradBlueId})`} />
        <path
          d={buildLinePath((d) => d.events)}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {showPageViews ? (
          <path
            d={buildLinePath((d) => d.pageViews)}
            fill="none"
            stroke="#818cf8"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        ) : null}

        {showInquiries ? (
          <>
            <path d={buildAreaPath((d) => d.inquiries)} fill={`url(#${gradGreenId})`} />
            <path
              d={buildLinePath((d) => d.inquiries)}
              fill="none"
              stroke="#34d399"
              strokeWidth="2"
            />
          </>
        ) : null}

        {series.map((d, i) => {
          const cx = xFor(i);
          const cy = yFor(d.events);
          const isHovered = i === activeIndex;
          return (
            <g key={d.date}>
              {isHovered ? (
                <line
                  x1={cx}
                  x2={cx}
                  y1={padY}
                  y2={padY + plotH}
                  stroke="rgba(56, 189, 248, 0.45)"
                  strokeWidth="1"
                />
              ) : null}
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5 : 3}
                fill={isHovered ? '#ffffff' : '#38bdf8'}
                stroke="#2563eb"
                strokeWidth="2"
              />
              <rect
                x={cx - plotW / Math.max(series.length * 2, 2)}
                y={padY}
                width={plotW / Math.max(series.length, 1)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onFocus={() => setHoverIdx(i)}
              />
            </g>
          );
        })}

        <text x={padX} y={height - 3} fontSize="10" fill="var(--color-text-tertiary)">
          {series[0]?.date.slice(5)}
        </text>
        <text
          x={width - padX}
          y={height - 3}
          fontSize="10"
          textAnchor="end"
          fill="var(--color-text-tertiary)"
        >
          {series[series.length - 1]?.date.slice(5)}
        </text>
      </svg>
    </div>
  );
}

export function HourlyVelocityChart({
  series,
}: {
  series: AdminAnalyticsData['hourlySeries24h'];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (series.length === 0) {
    return <div className="admin-chart-empty">No 24h hourly events yet.</div>;
  }

  const max = Math.max(1, ...series.map((s) => s.events));
  const active = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1];

  return (
    <div className="admin-chart-wrap">
      <div className="admin-chart-legend-row">
        <span className="text-caption">Hourly Activity Pulse (24h)</span>
        {active ? (
          <span className="admin-chart-readout">
            <strong>{active.hour}</strong> · {active.events} events
          </span>
        ) : null}
      </div>

      <div className="admin-hourly-bars" role="img" aria-label="24-hour event velocity bar chart">
        {series.map((item, idx) => {
          const pct = Math.max(8, Math.round((item.events / max) * 100));
          return (
            <button
              key={item.hour}
              type="button"
              className={`admin-hourly-bar-col ${hoverIdx === idx ? 'is-active' : ''}`}
              onMouseEnter={() => setHoverIdx(idx)}
              onFocus={() => setHoverIdx(idx)}
              title={`${item.hour}: ${item.events} events`}
              aria-label={`${item.hour}: ${item.events} events`}
            >
              <span className="admin-hourly-bar-fill" style={{ height: `${pct}%` }} />
            </button>
          );
        })}
      </div>
      <div className="admin-hourly-axis">
        <span>{series[0]?.hour}</span>
        <span>{series[Math.floor(series.length / 2)]?.hour}</span>
        <span>{series[series.length - 1]?.hour}</span>
      </div>
    </div>
  );
}

const DONUT_PALETTE = ['#38bdf8', '#818cf8', '#34d399', '#fbbf24', '#f87171'];

export function StatusDonutChart({
  title,
  items,
}: {
  title: string;
  items: Array<{ label: string; count: number; color?: string }>;
}) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  let accumulatedOffset = 0;

  return (
    <div className="admin-donut-wrap">
      <div className="admin-donut-svg-box">
        <svg viewBox="0 0 120 120" width="128" height="128" role="img" aria-label={title}>
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="var(--color-border-default)"
            strokeWidth="14"
          />
          {total > 0
            ? items.map((item, idx) => {
                if (item.count <= 0) return null;
                const dash = (item.count / total) * circumference;
                const strokeDasharray = `${dash} ${circumference - dash}`;
                const strokeDashoffset = -accumulatedOffset;
                accumulatedOffset += dash;
                return (
                  <circle
                    key={item.label}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={item.color ?? DONUT_PALETTE[idx % DONUT_PALETTE.length]}
                    strokeWidth="14"
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    transform="rotate(-90 60 60)"
                  />
                );
              })
            : null}
          <text
            x="60"
            y="57"
            textAnchor="middle"
            fontSize="18"
            fontWeight="700"
            fill="var(--color-text-primary)"
          >
            {total}
          </text>
          <text
            x="60"
            y="72"
            textAnchor="middle"
            fontSize="9"
            fontWeight="600"
            fill="var(--color-text-tertiary)"
          >
            TOTAL
          </text>
        </svg>
      </div>

      <div className="admin-donut-legend">
        {items.length > 0 ? (
          items.map((item, idx) => (
            <div key={item.label} className="admin-donut-legend-row">
              <span className="admin-legend-item">
                <span
                  className="admin-legend-dot"
                  style={{ background: item.color ?? DONUT_PALETTE[idx % DONUT_PALETTE.length] }}
                />
                <span style={{ textTransform: 'capitalize' }}>{item.label}</span>
              </span>
              <strong>
                {item.count}{' '}
                <span className="text-caption">
                  ({total > 0 ? Math.round((item.count / total) * 100) : 0}%)
                </span>
              </strong>
            </div>
          ))
        ) : (
          <span className="text-caption">No records yet</span>
        )}
      </div>
    </div>
  );
}

export function RankedBarChart({
  items,
  unit = '',
}: {
  items: Array<{ label: string; count: number; color?: string }>;
  unit?: string;
}) {
  if (items.length === 0) {
    return <div className="admin-chart-empty">No data recorded yet.</div>;
  }

  const max = Math.max(1, ...items.map((i) => i.count));

  return (
    <div className="admin-ranked-bars">
      {items.map((item, idx) => {
        const pct = Math.max(4, Math.round((item.count / max) * 100));
        return (
          <div key={item.label} className="admin-ranked-row">
            <div className="admin-ranked-head">
              <span className="admin-ranked-label">{item.label}</span>
              <span className="admin-ranked-val">
                {item.count}
                {unit ? ` ${unit}` : ''}
              </span>
            </div>
            <div className="admin-ranked-track">
              <div
                className="admin-ranked-fill"
                style={{
                  width: `${pct}%`,
                  background: item.color ?? DONUT_PALETTE[idx % DONUT_PALETTE.length],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
