import { NextResponse, type NextRequest } from "next/server";
import { DEV_EMAIL, devLoginEnabled } from "@/lib/dev-login";
import { safeNext } from "@/lib/safe-next";
import { createAdminClient, createUserClient } from "@/lib/supabase/server";

const TRIES = 5;

/** Local testing only: signs in as the test student without an email link. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!devLoginEnabled()) return new NextResponse("Not found", { status: 404 });
  const next = safeNext(request.nextUrl.searchParams.get("next"));

  const admin = createAdminClient();
  // Creates the test student the first time; "already registered" afterwards is fine.
  const created = await admin.auth.admin.createUser({ email: DEV_EMAIL, email_confirm: true });
  if (created.error && !/already/i.test(created.error.message)) {
    console.error("dev login: create user failed", created.error.message);
    return new NextResponse("Dev sign-in failed. See the server log.", { status: 500 });
  }
  // Each new link cancels the last one, so two tabs opening together can trip over each other.
  for (let i = 0; i < TRIES; i++) {
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: DEV_EMAIL });
    const tokenHash = link.data.properties?.hashed_token;
    if (link.error || !tokenHash) {
      console.error("dev login: link failed", link.error?.message);
      break;
    }
    const supabase = await createUserClient();
    const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, request.nextUrl.origin));
    console.error("dev login: verify failed", error.message);
    await new Promise((r) => setTimeout(r, 80 + Math.random() * 300));
  }
  return new NextResponse("Dev sign-in failed. See the server log.", { status: 500 });
}
