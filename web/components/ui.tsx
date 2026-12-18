import type { CSSProperties, ReactNode } from "react";
import { cleanStatus } from "@/lib/format";

export { default as InfoTip } from "@/components/InfoTip";

export type LegendItem = {
  label: string;
  value: string | number;
  color: string;
  share?: string;
};

export function ChartLegend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="chart-legend" aria-label="Chart data">
      {items.map((item) => (
        <li key={item.label}>
          <span
            className="legend-swatch"
            style={{ background: item.color }}
            aria-hidden="true"
          />
          <span className="legend-label" title={item.label}>
            {item.label}
          </span>
          <span className="legend-value">
            <b>{item.value}</b>
            {item.share ? ` · ${item.share}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const label = cleanStatus(status);
  let tone = "badge-neutral";
  if (label === "Pass" || label === "Active") tone = "badge-pass";
  else if (label === "Fail") tone = "badge-fail";
  else if (label === "N/A" || label === "-") tone = "badge-na";
  return <span className={`badge ${tone}`}>{label}</span>;
}

export function PageHeader({
  title,
  description,
  info,
}: {
  title: string;
  description?: ReactNode;
  info?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div className="page-head-title">
        <h1 className="page-title">{title}</h1>
        {info}
      </div>
      {description ? <p className="page-desc">{description}</p> : null}
    </header>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
    </div>
  );
}

export type StatItem = {
  label: string;
  value: ReactNode;
  small?: boolean;
};

export function StatStrip({
  items,
  label,
  columns,
}: {
  items: StatItem[];
  label?: string;
  columns?: number;
}) {
  const count = Math.max(1, columns ?? Math.min(items.length, 5));
  return (
    <dl
      className="stat-strip"
      aria-label={label}
      style={{ "--stat-cols": count } as CSSProperties}
    >
      {items.map((item) => (
        <div className="stat-cell" key={item.label}>
          <dt className="stat-label">{item.label}</dt>
          <dd className={`stat-value${item.small ? " sm" : ""}`}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function DataTable({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`table-wrap responsive ${className}`.trim()}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <table className="data-table">{children}</table>
    </div>
  );
}

export function ChartCard({
  title,
  description,
  info,
  level = 3,
  id,
  label,
  className = "",
  children,
}: {
  title?: string;
  description?: ReactNode;
  info?: ReactNode;
  level?: 2 | 3;
  id?: string;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  const labelledBy = title && id ? id : undefined;
  const ariaLabel = !labelledBy ? (title ?? label) : undefined;

  return (
    <section
      className={`chart-card ${className}`.trim()}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
    >
      {title ? (
        <div className="chart-card-head">
          <div className="chart-card-title-row">
            <Heading className="chart-card-title" id={id}>
              {title}
            </Heading>
            {info}
          </div>
          {description ? (
            <p className="chart-card-desc">{description}</p>
          ) : null}
        </div>
      ) : null}
      <div className="chart-card-body">{children}</div>
    </section>
  );
}
