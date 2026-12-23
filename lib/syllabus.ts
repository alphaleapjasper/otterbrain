/**
 * Topic list for P5–P6 PSLE preparation, written for this app from the public
 * outline of the Singapore primary syllabus. Used to scope tutor prompts and quizzes.
 */
export type SubjectId = "maths" | "science" | "english";

export interface Topic {
  id: string;
  name: string;
}

export interface Subject {
  id: SubjectId;
  name: string;
  topics: readonly Topic[];
}

export const SUBJECTS: readonly Subject[] = [
  {
    id: "maths",
    name: "Maths",
    topics: [
      { id: "whole-numbers", name: "Whole numbers" },
      { id: "fractions", name: "Fractions" },
      { id: "decimals", name: "Decimals" },
      { id: "percentage", name: "Percentage" },
      { id: "ratio", name: "Ratio" },
      { id: "rate-speed", name: "Rate and speed" },
      { id: "algebra", name: "Algebra" },
      { id: "area-perimeter", name: "Area and perimeter" },
      { id: "circles", name: "Circles" },
      { id: "volume", name: "Volume" },
      { id: "angles-geometry", name: "Angles and geometry" },
      { id: "data", name: "Data analysis and average" },
    ],
  },
  {
    id: "science",
    name: "Science",
    topics: [
      { id: "diversity", name: "Diversity" },
      { id: "cycles", name: "Life and reproductive cycles" },
      { id: "systems", name: "Plant and human systems" },
      { id: "matter-water", name: "Matter and the water cycle" },
      { id: "energy", name: "Energy forms and conversion" },
      { id: "forces", name: "Forces" },
      { id: "light-heat", name: "Light and heat" },
      { id: "electricity", name: "Electricity" },
      { id: "interactions", name: "Interactions in the environment" },
    ],
  },
  {
    id: "english",
    name: "English",
    topics: [
      { id: "grammar", name: "Grammar" },
      { id: "vocabulary", name: "Vocabulary" },
      { id: "synthesis", name: "Synthesis and transformation" },
      { id: "comprehension", name: "Comprehension" },
      { id: "editing", name: "Editing for spelling and grammar" },
    ],
  },
] as const;

export function findSubject(id: string): Subject | undefined {
  return SUBJECTS.find((s) => s.id === id);
}

export function findTopic(subjectId: string, topicId: string): Topic | undefined {
  return findSubject(subjectId)?.topics.find((t) => t.id === topicId);
}

export const GRADES = ["P5", "P6"] as const;
export type Grade = (typeof GRADES)[number];

export const DIFFICULTIES = ["foundation", "standard", "challenging"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
