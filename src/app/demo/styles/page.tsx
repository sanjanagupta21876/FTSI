import { notFound } from "next/navigation";
import { StyleGuide } from "@/components/demo/style-guide";
import { isDemoMode } from "@/lib/env";

/** Internal page: every shared component in its normal, empty, loading and error states. */
export default function StylesPage() {
  if (!isDemoMode()) notFound();
  return <StyleGuide />;
}
