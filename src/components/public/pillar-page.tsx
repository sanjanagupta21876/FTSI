import Link from "next/link";
import { ArrowLeft, ArrowRight, Award, FileCheck2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PILLAR_CONTENT, SUPPORT_LEVELS } from "@/lib/constants/pillar-content";
import { PILLAR_STEPS } from "@/lib/constants/pillar-steps";
import { PILLARS, type PillarMeta } from "@/lib/constants/pillars";
import { AUDIT_QUESTIONS, EVIDENCE_REQUIREMENTS, makePlanTargets, PILLAR_LEVELS } from "@/lib/workspace/reference";
import { Band, Faqs, RegisterBand, YearTable } from "./parts";
import { PillarScene } from "./pillar-scene";

const SECTIONS = [["why", "Why it matters"], ["support", "Support"], ["activities", "Activities"], ["roles", "Roles"], ["students", "Students"], ["roadmap", "Roadmap"], ["results", "Results"], ["proof", "Proof"], ["questions", "Questions"]] as const;

const unit = (value: number, kind: string) => (kind === "%" ? `${value}%` : kind === "points" ? `+${value} points` : String(value));

const Bullets = ({ items, color }: { items: string[]; color: string }) => (
  <ul className="space-y-2 text-base text-ink">
    {items.map((x) => <li key={x} className="flex gap-3"><span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />{x}</li>)}
  </ul>
);

/** One layout for all six pillars. Only the words, the colour and the picture change. */
export function PillarPage({ pillar }: { pillar: PillarMeta }) {
  const { number, name } = pillar;
  const c = PILLAR_CONTENT[number]!;
  const steps = PILLAR_STEPS[number]!;
  const color = `var(--color-pillar-${number})`;
  const mine = <T extends { pillarNumber: number | null }>(rows: readonly T[]) => rows.filter((r) => r.pillarNumber === number);
  const previous = PILLARS[(number + 4) % 6]!;
  const next = PILLARS[number % 6]!;

  return (
    <article>
      <header className="on-dark text-white" style={{ background: color }}>
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-6 sm:px-6 lg:grid-cols-2 lg:gap-12 lg:py-12">
          <div className="space-y-5">
            <nav aria-label="Breadcrumb"><Link href="/#pillars" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />All six pillars</Link></nav>
            <div className="space-y-3">
              <p className="text-base font-semibold">Pillar {number}: {name}</p>
              <h1 className="font-display text-[2rem] font-bold leading-[1.1] text-balance sm:text-[2.75rem]">{c.headline}</h1>
            </div>
            <p className="max-w-xl text-lg leading-relaxed">{c.intro}</p>
            <Button asChild size="lg" className="min-h-12 bg-white text-night hover:bg-surface-muted"><Link href="/register">Register your school</Link></Button>
          </div>
          <PillarScene number={number} className="lights-on block aspect-[16/10] w-full rounded-lg border-8 border-white" />
        </div>
      </header>

      <nav aria-label="On this page" className="no-print sticky top-[calc(var(--banner-height,0px)+4rem)] z-30 border-b border-border bg-surface">
        <ul className="mx-auto flex max-w-6xl overflow-x-auto px-1 sm:px-3">
          {SECTIONS.map(([id, label]) => <li key={id} className="shrink-0"><a href={`#${id}`} className="inline-flex min-h-12 items-center px-3 text-sm font-medium text-ink-muted hover:text-ink hover:underline">{label}</a></li>)}
        </ul>
      </nav>

      <Band id="why" title="Why this matters in school today">
        <div className="grid gap-8 md:grid-cols-3">
          {c.why.map(([title, text]) => <div key={title}><h3 className="font-display text-lg font-bold text-ink">{title}</h3><p className="mt-2 text-base leading-relaxed text-ink-muted">{text}</p></div>)}
        </div>
        <h3 className="mb-4 mt-12 font-display text-xl font-bold text-ink">Problems it helps you solve</h3>
        <dl className="border-t border-border">
          {c.problems.map(([problem, answer]) => (
            <div key={problem} className="grid gap-1 border-b border-border py-4 md:grid-cols-2 md:gap-8">
              <dt className="text-base text-ink-muted">{problem}</dt>
              <dd className="flex gap-2.5 text-base font-medium text-ink"><ArrowRight className="mt-1 h-4 w-4 shrink-0" style={{ color }} aria-hidden />{answer}</dd>
            </div>
          ))}
        </dl>
      </Band>

      <Band id="support" tint title="What FTSI does for your school" intro="Every step has an agreed level of support, so your school always knows who does what.">
        <div className="grid gap-x-8 gap-y-10 md:grid-cols-3">
          {SUPPORT_LEVELS.map(({ level, title, text }) => {
            const rows = steps.flatMap((s, i) => (c.support[i]?.[0] === level ? [{ title: s.title, text: c.support[i]![1] }] : []));
            return rows.length > 0 && (
              <section key={level} className="border-t-2 pt-4" style={{ borderColor: color }}>
                <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{text}</p>
                <dl className="mt-5 space-y-4">{rows.map((r) => <div key={r.title}><dt className="text-base font-semibold text-ink">{r.title}</dt><dd className="text-sm leading-relaxed text-ink-muted">{r.text}</dd></div>)}</dl>
              </section>
            );
          })}
        </div>
      </Band>

      <Band id="activities" title="Activities, workshops and training">
        <div className="grid gap-8 md:grid-cols-3">
          {([["Training and practice", c.activities.training], ["Regular sessions", c.activities.sessions], ["Events", c.activities.events]] as const).map(([title, items]) => (
            <section key={title} className="space-y-3"><h3 className="font-display text-lg font-bold text-ink">{title}</h3><Bullets items={items} color={color} /></section>
          ))}
        </div>
      </Band>

      <Band id="roles" tint title="Who does what at your school" intro="One teacher leads each pillar. No one leads more than two.">
        <div className="grid gap-4 md:grid-cols-3">
          {([[c.leadTitle, c.roles.lead], ["Teachers", c.roles.teacher], ["FTSI Coordinator", c.roles.coordinator]] as const).map(([title, items]) => (
            <section key={title} className="space-y-3 rounded-lg bg-surface p-5 sm:p-6"><h3 className="font-display text-lg font-bold text-ink">{title}</h3><Bullets items={items} color={color} /></section>
          ))}
        </div>
      </Band>

      <Band id="students" title="What students do" intro="The work grows with the class.">
        <ol className="grid overflow-hidden rounded-lg text-white md:grid-cols-3">
          {([["Explorer", "Classes 6 to 8", c.students.explorer, "0%"], ["Analysts", "Classes 9 and 10", c.students.analysts, "18%"], ["Practitioner", "Classes 11 and 12", c.students.practitioner, "36%"]] as const).map(([title, classes, text, shade]) => (
            <li key={title} className="space-y-2 p-6" style={{ background: `color-mix(in srgb, #000 ${shade}, ${color})` }}>
              <h3 className="font-display text-xl font-bold">{title}</h3>
              <p className="text-sm font-medium">{classes}</p>
              <p className="text-base leading-relaxed">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-base text-ink">{c.students.club}</p>
        {c.rule && <p className="mt-5 flex max-w-3xl gap-3 rounded-lg bg-attention-soft p-5 text-base leading-relaxed text-ink"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-attention" aria-hidden /><span><strong className="font-semibold">A rule that always applies.</strong> {c.rule}</span></p>}
      </Band>

      <Band id="roadmap" tint title="Seven steps through the year" intro="From April to March. Each step ends with something you can show.">
        <YearTable color={color} rows={steps.map((s) => ({ title: s.title, text: `Result: ${s.output}`, windows: s.windows }))} />
      </Band>

      <Band id="results" title="How you will see progress" intro="These targets are FTSI's suggestions. Your school agrees its own in the year plan.">
        <dl className="grid gap-8 sm:grid-cols-3">
          {mine(makePlanTargets()).map((t) => (
            <div key={t.key} className="flex flex-col-reverse justify-end"><dt className="mt-1 text-base text-ink-muted">{t.label}</dt><dd className="font-display text-4xl font-bold sm:text-5xl" style={{ color }}>{unit(t.suggestedValue, t.unit)}</dd></div>
          ))}
        </dl>
        <h3 className="mt-12 font-display text-xl font-bold text-ink">Four levels, marked in April and again in March</h3>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          {mine(PILLAR_LEVELS).map((l) => (
            <li key={l.level}>
              <p className="text-base font-semibold text-ink">{l.level}. {l.title}</p>
              <p className="mb-3 text-sm text-ink-muted">{l.description}</p>
              <span className="flex gap-1 lg:hidden" aria-hidden>{[1, 2, 3, 4].map((n) => <span key={n} className="h-2 flex-1 rounded-sm bg-surface-muted" style={n <= l.level ? { background: color } : undefined} />)}</span>
              <span className="hidden rounded-t lg:block" style={{ background: color, height: `${l.level * 1.75}rem` }} aria-hidden />
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-ink-muted">The levels are FTSI&apos;s own guide. They are not an official rating.</p>
        <h3 className="mb-3 mt-12 font-display text-xl font-bold text-ink">Ask these three questions about your school today</h3>
        <Bullets items={mine(AUDIT_QUESTIONS).map((q) => q.text)} color={color} />
      </Band>

      <Band id="proof" tint title="Proof you keep, and recognition you earn">
        <div className="grid gap-10 md:grid-cols-2">
          <section className="space-y-4">
            <h3 className="flex items-center gap-2.5 font-display text-lg font-bold text-ink"><FileCheck2 className="h-5 w-5" style={{ color }} aria-hidden />Records for this pillar</h3>
            <Bullets items={mine(EVIDENCE_REQUIREMENTS).map((e) => e.label)} color={color} />
            <p className="text-sm leading-relaxed text-ink-muted">File a short report and two photo links within 3 working days of each activity. Photos stay in your school&apos;s own drive, with consent.</p>
          </section>
          <section className="space-y-4">
            <h3 className="flex items-center gap-2.5 font-display text-lg font-bold text-ink"><Award className="h-5 w-5" style={{ color }} aria-hidden />Certificates and recognition</h3>
            <Bullets items={c.recognition} color={color} />
          </section>
        </div>
      </Band>

      <Band id="questions" split title="Common questions"><Faqs items={c.faqs} /></Band>

      <nav aria-label="Other pillars" className="no-print border-t border-border">
        <div className="mx-auto grid max-w-6xl sm:grid-cols-2">
          {([[previous, "Previous pillar"], [next, "Next pillar"]] as const).map(([p, label], i) => (
            <Link key={label} href={`/pillars/${p.slug}`} className={`group flex min-h-20 items-center gap-4 px-4 py-5 hover:bg-surface-subtle sm:px-6 ${i ? "border-t border-border sm:flex-row-reverse sm:border-l sm:border-t-0 sm:text-right" : ""}`}>
              {i ? <ArrowRight className="h-5 w-5 shrink-0 text-ink-subtle" aria-hidden /> : <ArrowLeft className="h-5 w-5 shrink-0 text-ink-subtle" aria-hidden />}
              <span><span className="block text-sm text-ink-muted">{label}</span><span className="block text-base font-semibold text-ink group-hover:underline">{p.name}</span></span>
            </Link>
          ))}
        </div>
      </nav>
      <RegisterBand title="Bring this pillar to your school" text="Register your school, and tell us where you want to begin." />
    </article>
  );
}
