"use server";

import { isLanguage } from "@/lib/ai/prompts";
import { isConfigured } from "@/lib/env";
import { createUserClient, getUser } from "@/lib/supabase/server";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export async function setTutorLanguage(language: string): Promise<ActionResult> {
  if (!isLanguage(language)) return { ok: false, error: "That language isn’t available." };
  if (!isConfigured()) return { ok: false, error: "Settings are saved once sign-in is connected." };
  const supabase = await createUserClient();
  const user = await getUser(supabase);
  if (!user) return { ok: false, error: "Please sign in again." };
  const { error } = await supabase.from("profiles").update({ tutor_language: language }).eq("id", user.id);
  if (error) {
    console.error("update language failed", error.message);
    return { ok: false, error: "We couldn’t save that. Try again." };
  }
  return { ok: true };
}
