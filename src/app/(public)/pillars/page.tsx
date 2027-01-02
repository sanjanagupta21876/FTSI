import { redirect } from "next/navigation";

/** The list of pillars is on the home page. */
export default function PillarsPage() {
  redirect("/#pillars");
}
