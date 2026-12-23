import { findSubject, findTopic } from "./syllabus";

export interface TopicRow {
  subject: string;
  topic: string;
  answered: number;
  correct: number;
  lastPractised: string;
}

export interface TopicStat extends TopicRow {
  subjectName: string;
  topicName: string;
  accuracy: number;
  needsWork: boolean;
}

export interface AttemptRow {
  id: string;
  subject: string;
  topic: string;
  correct: number;
  total: number;
  completedAt: string;
}

export const NEEDS_WORK_BELOW = 0.7;
export const MIN_ANSWERS_FOR_VERDICT = 3;

/** Weakest topics first (those with enough answers to judge), then by recency. */
export function rankTopics(rows: readonly TopicRow[]): TopicStat[] {
  return rows
    .filter((r) => r.answered > 0 && findTopic(r.subject, r.topic))
    .map((r) => {
      const accuracy = r.correct / r.answered;
      return {
        ...r,
        subjectName: findSubject(r.subject)?.name ?? r.subject,
        topicName: findTopic(r.subject, r.topic)?.name ?? r.topic,
        accuracy,
        needsWork: r.answered >= MIN_ANSWERS_FOR_VERDICT && accuracy < NEEDS_WORK_BELOW,
      };
    })
    .sort((a, b) => {
      if (a.needsWork !== b.needsWork) return a.needsWork ? -1 : 1;
      if (a.needsWork) return a.accuracy - b.accuracy;
      return b.lastPractised.localeCompare(a.lastPractised);
    });
}

export interface Summary {
  sets: number;
  answered: number;
  accuracy: number | null;
}

export function summarise(attempts: readonly AttemptRow[], topics: readonly TopicRow[]): Summary {
  const answered = topics.reduce((n, t) => n + t.answered, 0);
  const correct = topics.reduce((n, t) => n + t.correct, 0);
  return { sets: attempts.length, answered, accuracy: answered ? correct / answered : null };
}

export function percent(r: number): string {
  return `${Math.round(r * 100)}%`;
}
