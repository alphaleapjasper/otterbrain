import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HeroScene } from "@/components/landing/hero-scene";
import { Logo } from "@/components/logo";
import { BRAND } from "@/lib/brand";
import { isConfigured } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-day">
      <HeroScene kaki={false} />
      <Link href="/" className="relative z-10 flex items-center gap-3 self-start p-5 font-display text-[26px] font-black md:p-8">
        <Logo className="size-11" />
        {BRAND.name}
      </Link>
      <div className="relative z-10 flex flex-1 items-start justify-center px-4 pt-[4vh] pb-16 md:items-center md:pt-0">
        <div className="w-full max-w-[440px] rounded-[32px] bg-card p-6 shadow-float md:p-9">
          <h1 className="text-[36px] leading-none font-black">Start with an email</h1>
          <p className="mt-3 text-[17px] leading-[26px] text-ink-2">Use a parent’s email. We’ll send a link to sign in, or to start if you’re new. No password to remember.</p>
          {isConfigured() ? (
            <Suspense>
              <LoginForm />
            </Suspense>
          ) : (
            <Link href="/learn" className="btn-3d mt-6 flex h-14 text-[18px]">
              Try the demo
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
