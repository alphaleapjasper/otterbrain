/** The local test student that "skip sign-in" uses. Lives only in the local Supabase. */
export const DEV_EMAIL = "student@kaki.local";

/**
 * Skipping sign-in is for local testing only: it needs DEV_SKIP_LOGIN=1, a dev
 * build, and a Supabase running on this machine. Any one missing turns it off.
 */
export function devLoginEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === "production" || env.DEV_SKIP_LOGIN !== "1") return false;
  try {
    const host = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
    return host === "127.0.0.1" || host === "localhost";
  } catch {
    return false;
  }
}
