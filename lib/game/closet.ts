/** The Otter Closet: things to buy with shells. */
export type OtterAccessory = "none" | "cap" | "glasses" | "scarf" | "crown" | "flower";

export interface ClosetItem {
  id: Exclude<OtterAccessory, "none"> | "freeze";
  name: string;
  price: number;
}

export const CLOSET: readonly ClosetItem[] = [
  { id: "cap", name: "River cap", price: 40 },
  { id: "glasses", name: "Reading glasses", price: 60 },
  { id: "scarf", name: "Cosy scarf", price: 80 },
  { id: "flower", name: "Hibiscus", price: 100 },
  { id: "crown", name: "Champion crown", price: 250 },
  { id: "freeze", name: "Streak freeze", price: 50 },
];

export function findItem(id: string): ClosetItem | undefined {
  return CLOSET.find((i) => i.id === id);
}

export function isAccessory(id: string): id is Exclude<OtterAccessory, "none"> {
  return ["cap", "glasses", "scarf", "crown", "flower"].includes(id);
}
