import { DIFFICULTIES, GRADES, SUBJECTS } from "@/lib/syllabus";
import type { Slot } from "./bank";

export interface StockRow {
  grade: string;
  subject: string;
  topic: string;
  difficulty: string;
  stock: number;
}

/** Enough for a student to do three sets on a topic before new ones are written. */
export const TARGET_STOCK = 24;

/** Primary 6 and warm-ups first, since that is where most students start; then whatever is lowest. */
export function neediest(rows: readonly StockRow[], limit: number): Slot[] {
  const have = new Map(rows.map((r) => [`${r.grade}/${r.subject}/${r.topic}/${r.difficulty}`, r.stock]));
  const all = GRADES.flatMap((grade) =>
    SUBJECTS.flatMap((subject) =>
      subject.topics.flatMap((topic, unit) => DIFFICULTIES.map((difficulty, level) => ({ slot: { subject, topic, difficulty, grade }, unit, level, stock: have.get(`${grade}/${subject.id}/${topic.id}/${difficulty}`) ?? 0 }))),
    ),
  );
  return all
    .filter((s) => s.stock < TARGET_STOCK)
    .sort((a, b) => a.stock - b.stock || b.slot.grade.localeCompare(a.slot.grade) || a.level - b.level || a.unit - b.unit)
    .slice(0, limit)
    .map((s) => s.slot);
}
