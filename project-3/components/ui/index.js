"use client";

import Link from "next/link";
import { TRACK_LABEL, WARMTH } from "@/lib/constants";
import { followUpStatus } from "@/lib/followups";

export function Button({ variant = "primary", size = "md", className = "", pending = false, children, href, ...props }) {
  const base =
    "inline-flex items-center justify-center gap-2 font-mono uppercase tracking-[1.2px] text-[12px] border transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap";
  const sizes = { sm: "h-8 px-3", md: "h-10 px-4" };
  const variants = {
    primary: "bg-ink text-paper border-ink hover:bg-[#222]",
    secondary: "bg-paper text-ink border-ink hover:bg-sunk",
    ghost: "bg-transparent text-ink border-transparent hover:border-hairline",
    danger: "bg-paper text-overdue border-overdue hover:bg-overdue-bg",
  };
  const cls = `${base} ${sizes[size]} ${variants[variant]} ${className}`;
  if (href && (href.startsWith("/api/") || href.startsWith("#") || props.download !== undefined)) {
    return (
      <a href={href} className={cls} {...props}>
        {children}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={cls} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} disabled={pending || props.disabled} aria-busy={pending || undefined} {...props}>
      {pending ? "Saving…" : children}
    </button>
  );
}

export function Pill({ children, className = "" }) {
  return (
    <span
      className={`inline-flex items-center border border-ink bg-paper px-2 h-[22px] font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink ${className}`}
    >
      {children}
    </span>
  );
}

export function TrackPill({ track }) {
  return <Pill>{TRACK_LABEL[track] ?? track}</Pill>;
}

// Overdue is red AND labeled in text, never color alone.
export function FollowUpBadge({ date, today }) {
  const { bucket, label } = followUpStatus(date, today);
  const styles = {
    overdue: "bg-overdue-bg text-overdue border-overdue-bg",
    week: "bg-paper text-ink border-ink",
    later: "bg-paper text-muted border-hairline",
    none: "bg-sunk text-muted border-sunk",
  };
  return (
    <span
      className={`inline-flex items-center border px-2 h-[22px] font-mono text-[10.5px] uppercase tracking-[0.1em] ${styles[bucket]}`}
    >
      {label}
    </span>
  );
}

export function Warmth({ value, showLabel = false }) {
  const label = WARMTH.find((w) => w.value === value)?.label ?? "Cold";
  return (
    <span className="inline-flex items-center gap-2" title={label}>
      <span className="inline-flex gap-[3px]" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`block size-[7px] border border-ink ${n <= value ? "bg-ink" : "bg-paper"}`} />
        ))}
      </span>
      <span className={showLabel ? "font-mono text-[11px] uppercase tracking-[0.1em] text-muted" : "sr-only"}>{label}</span>
    </span>
  );
}

export function Card({ title, overline, action, children, className = "", padded = true }) {
  return (
    <section className={`border border-hairline bg-paper ${className}`}>
      {(title || overline || action) && (
        <header className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4">
          <div>
            {overline && <p className="eyebrow mb-1">{overline}</p>}
            {title && <h2 className="text-[18px] font-medium leading-tight">{title}</h2>}
          </div>
          {action}
        </header>
      )}
      <div className={padded ? "p-5" : ""}>{children}</div>
    </section>
  );
}

export function StatTile({ index, label, value, sub, tone = "default", loading }) {
  return (
    <div className="border border-hairline bg-paper p-5 flex flex-col gap-3 min-h-[132px]">
      <div className="flex items-center justify-between">
        <span className="eyebrow">{label}</span>
        <span className="font-mono text-[11px] text-faint">{index}</span>
      </div>
      {loading ? (
        <span className="skeleton h-10 w-16 block" />
      ) : (
        <span className={`text-[46px] font-light leading-none tabular-nums ${tone === "overdue" && value > 0 ? "text-overdue" : ""}`}>
          {value}
        </span>
      )}
      {sub && <span className="text-[12px] text-muted">{sub}</span>}
    </div>
  );
}

export function PageHeader({ overline, title, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div>
        {overline && <p className="eyebrow mb-2">{overline}</p>}
        <h1 className="text-[46px] font-light leading-[1.05] tracking-[-0.01em]">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function EmptyState({ title, body, children }) {
  return (
    <div className="border border-dashed border-faint px-6 py-12 text-center">
      <p className="text-[18px] font-medium">{title}</p>
      {body && <p className="mt-1 text-[14px] text-muted max-w-md mx-auto">{body}</p>}
      {children && <div className="mt-5 flex justify-center gap-2">{children}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="border border-overdue bg-overdue-bg px-5 py-4 text-overdue flex items-center justify-between gap-4">
      <span className="text-[14px]">{message || "Something went wrong loading this page."}</span>
      {onRetry && (
        <Button variant="danger" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Skeleton({ rows = 4 }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <span key={i} className="skeleton block h-12 w-full" />
      ))}
    </div>
  );
}

// Label + control + inline error. The control gets id, aria-invalid and aria-describedby.
export function Field({ label, id, error, hint, children, className = "" }) {
  const errId = `${id}-error`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="eyebrow !text-ink">
        {label}
      </label>
      {children({ id, "aria-invalid": error ? "true" : undefined, "aria-describedby": error ? errId : undefined })}
      {error ? (
        <p id={errId} className="text-[12px] text-overdue">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="flex border-b border-hairline">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`-mb-px px-4 h-10 font-mono text-[11px] uppercase tracking-[0.12em] border-b-2 cursor-pointer ${
            value === t.value ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
          }`}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-2 text-faint">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

// Logo mark: a white label with four corner stitches, next to the wordmark.
export function Logo({ compact = false }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="relative block size-7 border border-ink bg-paper" aria-hidden="true">
        {["top-[3px] left-[3px]", "top-[3px] right-[3px]", "bottom-[3px] left-[3px]", "bottom-[3px] right-[3px]"].map((p) => (
          <span key={p} className={`absolute ${p} block h-[3px] w-[1px] bg-ink`} />
        ))}
      </span>
      {!compact && <span className="font-mono text-[12px] uppercase tracking-[0.32em]">Coffee Chat</span>}
    </span>
  );
}
