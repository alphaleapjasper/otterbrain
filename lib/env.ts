import "server-only";

/**
 * Server configuration. The app runs in demo mode (sample tutor replies and a
 * sample quiz, no accounts) until Supabase and an AI key are configured. The AI provider is
 * any OpenAI-compatible endpoint; the default is OpenRouter.
 */
export const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash-1214";
export const DEFAULT_AI_BASE_URL = "https://openrouter.ai/api/v1";

export function isConfigured(): boolean {
  return Boolean(
    process.env.AI_API_KEY &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      process.env.SUPABASE_SECRET_KEY,
  );
}

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return v;
}

export const serverEnv = {
  aiKey: () => required("AI_API_KEY"),
  aiBaseUrl: () => (process.env.AI_BASE_URL || DEFAULT_AI_BASE_URL).replace(/\/$/, ""),
  model: () => process.env.AI_MODEL || DEFAULT_MODEL,
  aiReasoning: (): "none" | "low" | "medium" | "high" => {
    const v = process.env.AI_REASONING;
    return v === "none" || v === "medium" || v === "high" ? v : "low";
  },
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL"),
  supabasePublishableKey: () => required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  supabaseSecretKey: () => required("SUPABASE_SECRET_KEY"),
  dailyAiLimit: () => {
    const n = Number(process.env.DAILY_AI_LIMIT);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 60;
  },
};
