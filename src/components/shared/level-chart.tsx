import { PILLARS } from "@/lib/constants/pillars";
import { PillarMark } from "@/components/shared/pillar-mark";

const SIZE = 260, MID = SIZE / 2, RADIUS = 84;
const LEVELS = ["Starting", "Developing", "Established", "Leading"];
const COLORS = ["var(--color-pillar-2)", "var(--color-accent)"];

const point = (axis: number, level: number, extra = 0): [number, number] => {
  const angle = (Math.PI / 3) * axis - Math.PI / 2;
  const r = (level / 4) * RADIUS + extra;
  return [MID + r * Math.cos(angle), MID + r * Math.sin(angle)];
};
const polygon = (levels: number[]) => levels.map((l, i) => point(i, l).map((n) => n.toFixed(1)).join(",")).join(" ");

/**
 * Six-pillar profile: agreed levels 1 to 4, in April and at the latest review. These levels are a
 * different measure from the percentage progress score, so the two are never drawn together.
 */
export function LevelChart({ sets }: { sets: Array<{ label: string; levels: number[] }> }) {
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[14rem_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="mx-auto w-full max-w-64" aria-hidden>
          {[1, 2, 3, 4].map((l) => <polygon key={l} points={polygon(PILLARS.map(() => l))} fill="none" stroke="var(--color-border)" />)}
          {PILLARS.map((p, i) => {
            const [x, y] = point(i, 4);
            const [tx, ty] = point(i, 4, 20);
            return (
              <g key={p.number}>
                <line x1={MID} y1={MID} x2={x} y2={y} stroke="var(--color-border)" />
                <text x={tx} y={ty + 4} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-ink-muted)">P{p.number}</text>
              </g>
            );
          })}
          {sets.map((s, n) => (
            <g key={s.label}>
              <polygon points={polygon(s.levels)} fill={COLORS[n]} fillOpacity="0.1" stroke={COLORS[n]} strokeWidth="2" strokeLinejoin="round" strokeDasharray={n === 0 && sets.length > 1 ? "5 4" : undefined} />
              {s.levels.map((l, i) => {
                const [cx, cy] = point(i, l);
                return <circle key={i} cx={cx} cy={cy} r="4.5" fill={COLORS[n]} stroke="var(--color-surface)" strokeWidth="2"><title>{`${PILLARS[i]!.name}, ${s.label}: level ${l}, ${LEVELS[l - 1]}`}</title></circle>;
              })}
            </g>
          ))}
        </svg>
        {sets.length > 1 && (
          <ul className="flex justify-center gap-4 text-xs text-ink-muted">
            {sets.map((s, n) => <li key={s.label} className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[n] }} />{s.label}</li>)}
          </ul>
        )}
      </div>
      <table className="w-full text-sm">
        <caption className="sr-only">Pillar levels, 1 to 4</caption>
        <thead className="text-left text-xs text-ink-muted"><tr><th scope="col" className="pb-1.5 font-medium">Pillar</th>{sets.map((s) => <th key={s.label} scope="col" className="pb-1.5 pl-3 font-medium">{s.label}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">
          {PILLARS.map((p, i) => (
            <tr key={p.number}>
              <th scope="row" className="py-1.5 text-left font-normal"><PillarMark number={p.number} showNumber short /></th>
              {sets.map((s) => <td key={s.label} className="whitespace-nowrap py-1.5 pl-3 text-ink">{s.levels[i]} <span className="text-xs text-ink-muted">{LEVELS[(s.levels[i] ?? 1) - 1]}</span></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const LEVEL_NOTE = "FTSI's own guide, not an official rating.";
