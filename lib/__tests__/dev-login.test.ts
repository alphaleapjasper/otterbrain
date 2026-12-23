import { describe, expect, it } from "vitest";
import { devLoginEnabled } from "../dev-login";

const local = { NODE_ENV: "development", DEV_SKIP_LOGIN: "1", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" };

describe("devLoginEnabled", () => {
  it("is on only for a dev build, with the flag, against a local Supabase", () => {
    expect(devLoginEnabled(local)).toBe(true);
    expect(devLoginEnabled({ ...local, NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321" })).toBe(true);
  });
  it("is off in production, without the flag, or against a hosted Supabase", () => {
    expect(devLoginEnabled({ ...local, NODE_ENV: "production" })).toBe(false);
    expect(devLoginEnabled({ ...local, DEV_SKIP_LOGIN: undefined })).toBe(false);
    expect(devLoginEnabled({ ...local, DEV_SKIP_LOGIN: "true" })).toBe(false);
    expect(devLoginEnabled({ ...local, NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" })).toBe(false);
    expect(devLoginEnabled({ ...local, NEXT_PUBLIC_SUPABASE_URL: "" })).toBe(false);
  });
});
