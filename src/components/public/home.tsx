import Link from "next/link";
import { PlayCircle } from "lucide-react";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Button } from "@/components/ui/button";
import { PILLARS } from "@/lib/constants/pillars";
import { PublicFrame } from "./frame";

/* Every statement here comes from docs/ftsi/ftsi_context.md. No prices, school counts or testimonials. */

const OUTCOMES = [
  "Students use AI tools with care, question an AI answer and build a project of their own.",
  "Students protect their passwords and privacy, spot fraud and fake media, and know how to report a problem.",
  "Students find a real problem, build a prototype and test it with users.",
  "Students turn an idea into a simple business model, learn how to protect it and pitch it.",
  "Students meet experts, visit industry and universities, and record what they learnt.",
  "Teachers complete planned training, and the school records and celebrates its results.",
];

const STEPS = [
  ["Register", "Week 1", "Name your Coordinator and hold a launch meeting."],
  ["Audit", "Within 30 days", "FTSI checks where your school stands today."],
  ["Plan", "April", "Your Principal approves a plan for the year."],
  ["Train", "May to July", "FTSI trains and certifies your teachers."],
  ["Engage", "July to October", "Every class takes part in lessons and activities."],
  ["Connect", "From September", "Students visit industry and meet experts."],
  ["Build", "November to February", "Student teams build and test prototypes."],
  ["Assess", "Every quarter and March", "You see what improved and set next year's goals."],
] as const;

const SHARE = [
  ["What your school does", "About 70% of the work", ["Names a Coordinator and one lead for each pillar", "Runs the lessons, clubs and activities", "Records what happened and shares the proof", "Gives rooms, devices and time"]],
  ["What FTSI does", "About 30% of the work", ["Gives your school one named mentor", "Runs the readiness audit and teacher training", "Provides plans, templates and experts", "Reviews your progress every quarter"]],
] as const;

const QUESTIONS = [
  ["How much time does it take?", "The Principal needs about one hour a month. The Coordinator needs about two hours a week."],
  ["Who should be the Coordinator?", "A vice principal or a senior teacher works best. This person runs the FTSI year at your school."],
  ["Which classes take part?", "Student lessons and activities are for Classes 6 to 12."],
  ["When does the year run?", "The programme follows the school year, from April to March."],
  ["Do you store student details?", "No. We keep numbers only, such as how many students took part. We never keep student names, photos or contact details."],
  ["What happens after we register?", "FTSI contacts your school to book the readiness audit."],
] as const;

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mx-auto max-w-5xl space-y-5 px-4 py-10 sm:px-6 sm:py-12">
    <h2 className="text-xl font-semibold text-ink sm:text-2xl">{title}</h2>
    {children}
  </section>
);
const Register = () => <Button asChild size="lg"><Link href="/register">Register your school</Link></Button>;

export function PublicHome({ videoUrl }: { videoUrl: string | null }) {
  return (
    <PublicFrame>
      <section className="border-b border-border bg-surface-subtle">
        <div className="mx-auto max-w-5xl space-y-5 px-4 py-12 sm:px-6 sm:py-16">
          <p className="text-sm font-medium text-primary">Future Tech School Initiative</p>
          <h1 className="max-w-2xl text-3xl font-semibold leading-tight text-ink sm:text-4xl">Get your school ready for AI, cyber safety and innovation in one year</h1>
          <p className="max-w-2xl text-base leading-relaxed text-ink-muted">FTSI is a one-year partnership with your school. Your school leads. A named mentor, trainers and experts support you at every step.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Register />
            {videoUrl && <Button asChild variant="ghost" size="lg"><a href={videoUrl} target="_blank" rel="noopener noreferrer"><PlayCircle className="h-5 w-5" aria-hidden />Watch the video</a></Button>}
          </div>
        </div>
      </section>

      <Block title="Six pillars, and what each one achieves">
        <ul className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {PILLARS.map((p, i) => (
            <li key={p.number} className="space-y-1.5 border-t border-border pt-4">
              <PillarMark number={p.number} className="font-semibold" />
              <p className="text-sm leading-relaxed text-ink-muted">{OUTCOMES[i]}</p>
            </li>
          ))}
        </ul>
      </Block>

      <div className="border-y border-border bg-surface-subtle">
        <Block title="Your year in eight steps">
          <ol className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
            {STEPS.map(([name, when, what], i) => (
              <li key={name} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary" aria-hidden>{i + 1}</span>
                <div className="text-sm">
                  <p className="text-ink"><span className="font-semibold">{name}</span> <span className="text-ink-muted">({when})</span></p>
                  <p className="text-ink-muted">{what}</p>
                </div>
              </li>
            ))}
          </ol>
        </Block>
      </div>

      <Block title="Who does what">
        <div className="grid gap-8 sm:grid-cols-2">
          {SHARE.map(([title, share, items]) => (
            <div key={title} className="space-y-2">
              <h3 className="text-base font-semibold text-ink">{title}</h3>
              <p className="text-sm text-ink-muted">{share}</p>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink">{items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
        </div>
      </Block>

      <div className="border-t border-border">
        <Block title="Common questions">
          <div className="divide-y divide-border border-y border-border">
            {QUESTIONS.map(([q, a]) => (
              <details key={q} className="py-1">
                <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-ink">{q}</summary>
                <p className="pb-3 text-sm leading-relaxed text-ink-muted">{a}</p>
              </details>
            ))}
          </div>
          <Register />
        </Block>
      </div>
    </PublicFrame>
  );
}
