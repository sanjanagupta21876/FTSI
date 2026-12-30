"use client";

import * as React from "react";
import { score } from "@/components/shared/kit";

/** Overall progress by quarter: one series, one axis, hover or focus for the value. */
export function TrendLine({ points }: { points: Array<{ label: string; value: number | null; note: string }> }) {
  const [active, setActive] = React.useState<number | null>(null);
  const W = 560, H = 190, L = 34, R = 20, T = 22, B = 30;
  const x = (i: number) => L + (points.length < 2 ? 0 : (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + ((100 - v) * (H - T - B)) / 100;
  const known = points.flatMap((p, i) => (p.value === null ? [] : [{ i, v: p.value }]));
  const shown = active === null ? undefined : points[active];
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={points.map((p) => `${p.label}: ${score(p.value)} (${p.note})`).join(", ")}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--color-border)" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-ink-muted)">{v}</text>
          </g>
        ))}
        <polyline fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinejoin="round" points={known.map((k) => `${x(k.i)},${y(k.v)}`).join(" ")} />
        {points.map((p, i) => (
          <g key={p.label}>
            <text x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="11" fill="var(--color-ink-muted)">{p.label}</text>
            {p.value !== null && (
              <g tabIndex={0} aria-label={`${p.label}: ${score(p.value)}`} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                <circle cx={x(i)} cy={y(p.value)} r="18" fill="transparent" />
                <circle cx={x(i)} cy={y(p.value)} r="5" fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth="2" />
                <text x={x(i)} y={y(p.value) - 12} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="12" fontWeight="600" fill="var(--color-ink)">{score(p.value)}</text>
              </g>
            )}
          </g>
        ))}
      </svg>
      <figcaption className="min-h-5 text-xs text-ink-muted">{shown ? `${shown.label}: ${score(shown.value)}. ${shown.note}.` : "Released figures are frozen. The current quarter is live."}</figcaption>
    </figure>
  );
}
