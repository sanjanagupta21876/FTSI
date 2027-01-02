import Link from "next/link";
import { PILLARS } from "@/lib/constants/pillars";
import { PillarScene } from "./pillar-scene";

/** The school on the home page. Each room is one pillar, and opens that pillar's page. */
export function SchoolBuilding() {
  return (
    <nav aria-label="The six pillars, as rooms of a school" className="relative mx-auto w-full max-w-2xl">
      <svg viewBox="0 0 660 112" className="block w-full" aria-hidden focusable="false">
        <path d="M330 2v34" stroke="#c3cfe6" strokeWidth="4" strokeLinecap="round" />
        <path d="M332 4q16-5 28 1t26 0v18q-14 6-26 0t-28-1z" fill="#f08a1c" />
        <path d="M232 98l98-64 98 64z" fill="#f08a1c" /><path d="M330 34l98 64h-98z" fill="#b85c00" opacity=".45" />
        <circle cx="330" cy="75" r="17" fill="#fff" /><path d="M330 65v10l7 5" stroke="#12306b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M8 96h644q8 0 8 8v8H0v-8q0-8 8-8z" fill="#fff" /><path d="M0 106h660v6H0z" fill="#c3cfe6" />
      </svg>
      <ul className="grid grid-cols-2 gap-1.5 bg-[#e6ebf5] p-1.5 sm:grid-cols-3 sm:gap-2 sm:p-2">
        {PILLARS.map((p, i) => (
          <li key={p.number} className="min-w-0">
            <Link href={`/pillars/${p.slug}`} aria-label={`${p.shortName}: ${p.name}`} className="group block overflow-hidden rounded-sm bg-white">
              <PillarScene number={p.number} style={{ animationDelay: `${120 + i * 110}ms` }} className="lights-on block aspect-[16/10] w-full transition-transform duration-300 motion-safe:group-hover:scale-[1.04]" />
              <span className="relative flex min-h-8 items-center justify-center bg-white px-1 text-center text-xs font-semibold text-night group-hover:bg-accent">{p.shortName}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="h-3 bg-white" aria-hidden />
      <div className="mx-auto h-3 w-[calc(100%+1.5rem)] -translate-x-3 rounded-t-sm bg-night-muted" aria-hidden />
    </nav>
  );
}
