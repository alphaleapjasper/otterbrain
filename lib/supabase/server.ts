import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { serverEnv } from "../env";

/** Acts as the signed-in student; every query is limited by row-level security. */
export async function createUserClient(): Promise<SupabaseClient> {
  // supabase-js reads the clock (session expiry). Under partial prefetching that must come after request data.
  await connection();
  const store = await cookies();
  return createServerClient(serverEnv.supabaseUrl(), serverEnv.supabasePublishableKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) store.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy refreshes sessions.
        }
      },
    },
  });
}

/**
 * Bypasses row-level security. Only for answer keys, usage counters and photo
 * storage, always scoped to a user id that was verified first.
 */
export function createAdminClient(): SupabaseClient {
  return createPlainClient(serverEnv.supabaseUrl(), serverEnv.supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface SessionUser {
  id: string;
  email: string | null;
}

/** Verifies the JWT rather than trusting the cookie. */
export async function getUser(client?: SupabaseClient): Promise<SessionUser | null> {
  const supabase = client ?? (await createUserClient());
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
}
