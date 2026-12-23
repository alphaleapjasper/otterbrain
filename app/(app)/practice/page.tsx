import type { Metadata } from "next";
import { Suspense } from "react";
import { PracticePicker } from "./practice-picker";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return (
    <Suspense>
      <PracticePicker />
    </Suspense>
  );
}
