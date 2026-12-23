export function lessonHref(unitId: string, node: number, jump = false): string {
  return `/learn/lesson?unit=${encodeURIComponent(unitId)}&node=${node}${jump ? "&jump=1" : ""}`;
}

export const LEVEL_NAME = { foundation: "Warm-up", standard: "Practice", challenging: "Challenge" } as const;
