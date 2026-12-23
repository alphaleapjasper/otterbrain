/** The learning path: each syllabus topic is a unit of lessons ending in a checkpoint. */
import { SUBJECTS, type SubjectId } from "@/lib/syllabus";

export const LESSONS_PER_UNIT = 4;
export const NODES_PER_UNIT = LESSONS_PER_UNIT + 1;
export const LESSON_QUESTIONS = 6;
export const CHECKPOINT_QUESTIONS = 10;

/** Right first time, out of all questions, to finish a unit's checkpoint or to jump ahead. */
export const CHECKPOINT_PASS = 0.6;
export const JUMP_PASS = 0.8;
export const passMark = (questions: number, jump: boolean): number => Math.ceil(questions * (jump ? JUMP_PASS : CHECKPOINT_PASS));

export type Difficulty = "foundation" | "standard" | "challenging";
const RAMP: readonly Difficulty[] = ["foundation", "standard", "standard", "challenging"];

export interface Unit {
  id: string;
  subject: SubjectId;
  topic: string;
  name: string;
  index: number;
}

export interface PathNode {
  index: number;
  kind: "lesson" | "checkpoint";
  difficulty: Difficulty;
  questions: number;
}

export type NodeStatus = "done" | "current" | "locked";

export interface UnitView extends Unit {
  complete: boolean;
  nodes: readonly (PathNode & { status: NodeStatus })[];
}

/** Nodes finished per unit id (0..NODES_PER_UNIT). */
export type PathProgress = Readonly<Record<string, number>>;

export function unitsFor(subject: SubjectId): readonly Unit[] {
  const s = SUBJECTS.find((x) => x.id === subject);
  if (!s) return [];
  return s.topics.map((t, index) => ({ id: `${subject}:${t.id}`, subject, topic: t.id, name: t.name, index }));
}

export function findUnit(unitId: string): Unit | undefined {
  const [subject] = unitId.split(":");
  return unitsFor(subject as SubjectId).find((u) => u.id === unitId);
}

export function nodeAt(_unit: Unit, index: number): PathNode {
  if (index >= LESSONS_PER_UNIT) {
    return { index: LESSONS_PER_UNIT, kind: "checkpoint", difficulty: "standard", questions: CHECKPOINT_QUESTIONS };
  }
  return { index, kind: "lesson", difficulty: RAMP[index] ?? "standard", questions: LESSON_QUESTIONS };
}

export function pathFor(subject: SubjectId, progress: PathProgress): readonly UnitView[] {
  let currentPlaced = false;
  return unitsFor(subject).map((unit) => {
    const done = Math.min(progress[unit.id] ?? 0, NODES_PER_UNIT);
    const nodes = Array.from({ length: NODES_PER_UNIT }, (_, i) => {
      let status: NodeStatus = "locked";
      if (i < done) status = "done";
      else if (!currentPlaced) {
        status = "current";
        currentPlaced = true;
      }
      return { ...nodeAt(unit, i), status };
    });
    return { ...unit, complete: done >= NODES_PER_UNIT, nodes };
  });
}

/** The next node to play in a subject, or null when everything is done. */
export function currentNode(subject: SubjectId, progress: PathProgress): { unit: UnitView; node: PathNode } | null {
  for (const unit of pathFor(subject, progress)) {
    const node = unit.nodes.find((n) => n.status === "current");
    if (node) return { unit, node };
  }
  return null;
}

/**
 * Mark a node finished. Progress only moves forward. A passed "jump ahead" checkpoint
 * completes that unit and every unit before it in the subject.
 */
export function completeNode(progress: PathProgress, unitId: string, index: number, opts: { jump?: boolean } = {}): PathProgress {
  const unit = findUnit(unitId);
  if (!unit) return progress;
  if (opts.jump) {
    const next: Record<string, number> = { ...progress };
    for (const u of unitsFor(unit.subject)) {
      if (u.index <= unit.index) next[u.id] = NODES_PER_UNIT;
    }
    return next;
  }
  const done = Math.max(progress[unitId] ?? 0, Math.min(index + 1, NODES_PER_UNIT));
  return { ...progress, [unitId]: done };
}
