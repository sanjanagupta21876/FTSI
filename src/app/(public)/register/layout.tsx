import { BrandPanel } from "@/components/public/brand-panel";

/** Every registration page: the form on the right, the school on the left. */
export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-surface-subtle lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <BrandPanel
        title="Your school leads. FTSI stands beside you."
        text="One year, six pillars and one named mentor for your school."
        className="sticky top-[calc(var(--banner-height,0px)+4rem)] h-[calc(100dvh-var(--banner-height,0px)-4rem)] max-h-[46rem] self-start px-8"
      />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
