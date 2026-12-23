import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { limitsFor } from "../billing/plan";
import { isConfigured } from "../env";
import { createAdminClient, getUser, type SessionUser } from "../supabase/server";

export interface ApiError {
  success: false;
  error: string;
  code: "unauthenticated" | "rate_limited" | "bad_request" | "not_found" | "not_configured" | "server";
}

export function fail(code: ApiError["code"], error: string, status: number): NextResponse<ApiError> {
  return NextResponse.json({ success: false, error, code }, { status });
}

export function ok<T>(data: T): NextResponse<{ success: true; data: T }> {
  return NextResponse.json({ success: true, data });
}

export const SERVER_FAULT = "Something went wrong on our side. Try again in a moment.";

export interface Guarded {
  user: SessionUser;
  admin: SupabaseClient;
}

/** Spends one of today's AI requests. Returns a response to send when it can't. */
export async function spendAiRequest({ user, admin }: Guarded): Promise<NextResponse<ApiError> | null> {
  const limits = await limitsFor(admin, user.id);
  const { data, error } = await admin.rpc("consume_ai_request", { p_user: user.id, p_limit: limits.ai });
  if (error) {
    console.error("consume_ai_request failed", error.message);
    return fail("server", SERVER_FAULT, 500);
  }
  return data === true ? null : fail("rate_limited", "You've reached today's limit. It resets at midnight.", 429);
}

/**
 * Checks configuration and sign-in and, when `countsAsAiRequest`, spends one of
 * today's AI requests. Returns a response to send on failure.
 */
export async function guard(countsAsAiRequest: boolean): Promise<Guarded | NextResponse<ApiError>> {
  if (!isConfigured()) return fail("not_configured", "The app isn't connected to its services yet.", 503);
  const user = await getUser();
  if (!user) return fail("unauthenticated", "Please sign in again.", 401);
  const guarded = { user, admin: createAdminClient() };
  if (countsAsAiRequest) {
    const refused = await spendAiRequest(guarded);
    if (refused) return refused;
  }
  return guarded;
}

export function isFailure(g: Guarded | NextResponse<ApiError>): g is NextResponse<ApiError> {
  return g instanceof NextResponse;
}
