import type { SubjectId } from "@/lib/syllabus";
import { Prop, type PropName } from "../ui/prop";

export const SUBJECT_STYLE: Record<SubjectId, { prop: PropName; text: string; fill: string; edge: string; soft: string; ink: string }> = {
  maths: { prop: "abacus", text: "text-[var(--maths-text)]", fill: "var(--maths)", edge: "var(--maths-edge)", soft: "var(--maths-soft)", ink: "var(--maths-text)" },
  science: { prop: "flask", text: "text-[var(--science-text)]", fill: "var(--science)", edge: "var(--science-edge)", soft: "var(--science-soft)", ink: "var(--science-text)" },
  english: { prop: "book", text: "text-[var(--english-text)]", fill: "var(--english)", edge: "var(--english-edge)", soft: "var(--english-soft)", ink: "var(--english-text)" },
};

export function SubjectIcon({ subject, className }: { subject: SubjectId; className?: string }) {
  return <Prop name={SUBJECT_STYLE[subject].prop} className={className} />;
}
