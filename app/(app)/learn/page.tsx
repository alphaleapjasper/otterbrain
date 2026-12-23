import type { Metadata } from "next";
import { loadPlan } from "@/lib/data/plan";
import { isConfigured } from "@/lib/env";
import { LearnView } from "./learn-view";

export const metadata: Metadata = { title: "River" };

export default function LearnPage() {
  // Not awaited: the map shows at once and the plan fills in when it arrives.
  return <LearnView plan={loadPlan()} live={isConfigured()} />;
}
