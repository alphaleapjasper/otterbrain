import type { Metadata } from "next";
import { isConfigured } from "@/lib/env";
import { ReviewClient } from "./review-client";

export const metadata: Metadata = { title: "Second catch" };

export default function ReviewPage() {
  return <ReviewClient live={isConfigured()} />;
}
