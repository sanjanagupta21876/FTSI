import Link from "next/link";
import { ArrowRight, PlayCircle } from "lucide-react";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Button } from "@/components/ui/button";
import { PILLAR_CONTENT } from "@/lib/constants/pillar-content";
import type { PillarStep } from "@/lib/constants/pillar-steps";
import { PILLARS } from "@/lib/constants/pillars";
import { PublicFrame } from "./frame";
import { Band, Faqs, RegisterBand, YearTable } from "./parts";
import { PillarScene } from "./pillar-scene";
import { SchoolBuilding } from "./school-building";

/* Every statement here comes from docs/ftsi/ftsi_context.md. No prices, school counts or testimonials. */

/** Months count from April (0) to March (11). */
const STAGES: Array<{ title: string; when: string; text: string; windows: PillarStep["windows"] }> = [
  { title: "Register", when: "week 1", text: "Name your Coordinator and hold a launch meeting.", windows: [[0, 0]] },
  { title: "Audit", when: "within 30 days", text: "FTSI checks where your school stands today.", windows: [[0, 0]] },
  { title: "Plan", when: "April", text: "Your Principal approves a plan for the year.", windows: [[0, 0]] },
  { title: "Train", when: "May to July", text: "FTSI trains and certifies your teachers.", windows: [[1, 3]] },
  { title: "Engage", when: "July to October", text: "Every class takes part in lessons and activities.", windows: [[3, 6]] },
  { title: "Connect", when: "from September", text: "Students visit industry and meet experts.", windows: [[5, 11]] },
  { title: "Build", when: "November to February", text: "Student teams build and test prototypes.", windows: [[7, 10]] },
  { title: "Assess", when: "every quarter and March", text: "You see what improved and set next year's goals.", windows: [[2, 2], [5, 5], [8, 8], [11, 11]] },
];

const SHARE = [
  { title: "What your school does", share: "About 70% of the work", grow: "md:basis-[62%] bg-primary text-white", muted: "text-night-muted", items: ["Names a Coordinator and one lead for each pillar", "Runs the lessons, clubs and activities", "Records what happened and shares the proof", "Gives rooms, devices and time"] },
  { title: "What FTSI does", share: "About 30% of the work", grow: "md:basis-[38%] bg-accent text-night", muted: "text-night", items: ["Gives your school one named mentor", "Runs the readiness audit and teacher training", "Provides plans, templates and experts", "Reviews your progress every quarter"] },
];

const JOIN = [
  ["Register online", "Tell us about your school and who will lead the work."],
  ["FTSI reviews it", "The FTSI team checks your details and contacts your Coordinator."],
  ["Open your account", "Your leaders get a private link. The school and Merapath sign an MOU, and your team does a short online induction."],
  ["Begin with the audit", "FTSI and your school agree where you stand, then plan the year."],
] as const;

const QUESTIONS = [
  ["How much time does it take?", "The Principal needs about one hour a month. The Coordinator needs about two hours a week."],
  ["Who should be the Coordinator?", "A vice principal or a senior teacher works best. This person runs the FTSI year at your school."],
  ["Which classes take part?", "Student lessons and activities are for Classes 6 to 12."],
  ["When does the year run?", "The programme follows the school year, from April to March."],
  ["Do you store student details?", "No. We keep numbers only, such as how many students took part. We never keep student names, photos or contact details."],
  ["What happens after we register?", "FTSI contacts your school to book the readiness audit."],
] as const;

export function PublicHome({ videoUrl }: { videoUrl: string | null }) {
  return (
    <PublicFrame>
      <section className="on-dark overflow-hidden bg-night text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-end lg:gap-12 lg:pt-14">
          <div className="space-y-6 lg:self-center lg:pb-14">
            <h1 className="font-display text-[2.125rem] font-bold leading-[1.08] text-balance sm:text-5xl">Get your school ready for AI, cyber safety and innovation in one year</h1>
            <p className="max-w-xl text-lg leading-relaxed text-night-muted">FTSI is a one-year partnership with your school. Your school leads. A named mentor, trainers and experts support you at every step.</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="accent" size="lg" className="min-h-12"><Link href="/register">Register your school</Link></Button>
              <Button asChild size="lg" className="min-h-12 border border-night-muted/50 bg-transparent hover:bg-night-soft"><Link href="#pillars">See the six pillars</Link></Button>
              {videoUrl && <Button asChild size="lg" className="min-h-12 bg-transparent px-2 hover:bg-night-soft"><a href={videoUrl} target="_blank" rel="noopener noreferrer"><PlayCircle className="h-5 w-5" aria-hidden />Watch the video</a></Button>}
            </div>
          </div>
          <SchoolBuilding />
        </div>
      </section>

      <Band id="pillars" title="Six pillars, one plan for the whole school" intro="Each pillar has its own lead, its own activities and its own proof of progress. Open one to see how it works through the year.">
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PILLARS.map((p) => {
            const c = PILLAR_CONTENT[p.number]!;
            return (
              <li key={p.number} className="group relative flex flex-col overflow-hidden rounded-lg border border-border bg-surface transition-shadow hover:shadow-lg focus-within:shadow-lg">
                <div className="overflow-hidden"><PillarScene number={p.number} className="block aspect-[16/10] w-full transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" /></div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <h3><PillarMark number={p.number} className="items-start gap-2 font-display text-lg font-bold leading-snug [&>svg]:mt-0.5 [&>svg]:h-5 [&>svg]:w-5" /></h3>
                  <p className="text-sm leading-relaxed text-ink">{c.summary}</p>
                  <ul aria-label="Key focus areas" className="space-y-1.5 text-sm text-ink-muted">
                    {c.focus.map((f) => <li key={f} className="flex gap-2.5"><span className="mt-[0.5em] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: `var(--color-pillar-${p.number})` }} aria-hidden />{f}</li>)}
                  </ul>
                  <Link href={`/pillars/${p.slug}`} className="mt-auto inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary after:absolute after:inset-0 after:rounded-lg group-hover:underline">
                    Explore this pillar<span className="sr-only">: {p.name}</span><ArrowRight className="h-4 w-4 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </Band>

      <Band id="year" tint title="Your year in eight steps" intro="The programme follows the school year, from April to March. Steps can overlap, so one late activity does not hold up the rest.">
        <YearTable rows={STAGES} color="var(--color-primary)" />
      </Band>

      <Band id="roles" title="Your school leads. FTSI stands beside you." intro="The change lasts because your own people make it. FTSI brings the plan, the training and the experts.">
        <div className="flex flex-col overflow-hidden rounded-lg md:flex-row">
          {SHARE.map((s) => (
            <div key={s.title} className={`${s.grow} space-y-4 p-6 sm:p-8`}>
              <div>
                <h3 className="font-display text-xl font-bold">{s.title}</h3>
                <p className={`text-sm ${s.muted}`}>{s.share}</p>
              </div>
              <ul className="list-disc space-y-2 pl-5 text-base">{s.items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
        </div>
      </Band>

      <Band id="join" tint title="How your school joins">
        <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {JOIN.map(([title, text], i) => (
            <li key={title} className="flex gap-4 border-t-2 border-primary pt-4 lg:flex-col lg:gap-2">
              <span className="font-display text-3xl font-bold leading-none text-primary" aria-hidden>{i + 1}</span>
              <div>
                <h3 className="text-base font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Band>

      <Band id="questions" split title="Common questions"><Faqs items={QUESTIONS} /></Band>
      <RegisterBand title="Start your school's year with FTSI" text="A Principal, vice principal or senior teacher can fill in the form." />
    </PublicFrame>
  );
}
