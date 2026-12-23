import type { Metadata } from "next";
import { Suspense } from "react";
import { billingEnabled } from "@/lib/billing/plan";
import { isConfigured } from "@/lib/env";
import { isLanguage, type Language } from "@/lib/ai/prompts";
import { createUserClient, getUser } from "@/lib/supabase/server";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = { title: "Settings" };

async function Settings() {
  if (!isConfigured()) return <SettingsView account={null} language="en" billing={false} />;
  const supabase = await createUserClient();
  const user = await getUser(supabase);
  const { data } = user
    ? await supabase.from("profiles").select("tutor_language").eq("id", user.id).maybeSingle()
    : { data: null };
  const language: Language = isLanguage(data?.tutor_language) ? data.tutor_language : "en";
  return <SettingsView account={user ? { email: user.email } : null} language={language} billing={billingEnabled()} />;
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="h-dvh" aria-busy="true" />}>
      <Settings />
    </Suspense>
  );
}
