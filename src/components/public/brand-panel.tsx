import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { SchoolPicture } from "./school-building";

/** The home page's dark blue side, beside a form. It is for laptops. On a phone the form comes first. */
export function BrandPanel({ title, text, top, className }: { title: string; text: string; top?: React.ReactNode; className?: string }) {
  return (
    <aside className={cn("on-dark hidden flex-col justify-between gap-8 overflow-hidden bg-night px-10 pt-10 text-white lg:flex", className)}>
      {top}
      <div className="max-w-md space-y-4">
        <p className="font-display text-3xl font-bold leading-tight text-balance">{title}</p>
        <p className="text-base leading-relaxed text-night-muted">{text}</p>
        <p className="flex gap-2 text-xs text-night-muted"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />We keep student numbers only, never student names, photos or contact details.</p>
      </div>
      <div className="mx-auto w-full max-w-md"><SchoolPicture /></div>
    </aside>
  );
}
