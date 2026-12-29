import { notFound } from "next/navigation";
import { DemoGuide } from "@/components/demo/guide";
import { isDemoMode } from "@/lib/env";

export default function DemoGuidePage() {
  if (!isDemoMode()) notFound();
  return <DemoGuide />;
}
