import { Bot, Handshake, Lightbulb, Rocket, ShieldCheck, Trophy, School } from "lucide-react";
import { PILLARS } from "@/lib/constants/pillars";
import { cn } from "@/lib/utils";

const ICONS = [Bot, ShieldCheck, Lightbulb, Rocket, Handshake, Trophy];

/** A pillar's icon and name. The colour is a helper. The icon and text carry the meaning. */
export function PillarMark({ number, short, showNumber, className }: { number: number | null; short?: boolean; showNumber?: boolean; className?: string }) {
  const pillar = PILLARS.find((p) => p.number === number);
  const Icon = pillar ? ICONS[pillar.number - 1]! : School;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-sm text-ink", className)}>
      <Icon className="h-4 w-4 shrink-0" style={{ color: pillar ? `var(--color-pillar-${pillar.number})` : "var(--color-ink-subtle)" }} aria-hidden />
      <span>{pillar ? `${showNumber ? `${pillar.number}. ` : ""}${short ? pillar.shortName : pillar.name}` : "Whole school"}</span>
    </span>
  );
}
