"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/browser";
import { Otter } from "@/components/otter/otter";
import { DURATION, tween } from "@/lib/motion";
import { safeNext } from "@/lib/safe-next";

/** Google needs an OAuth client in Supabase first; without one the button leads to an error page. */
const GOOGLE_ON = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "1";

type Status = "idle" | "sending" | "sent" | "error";


export function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>(params.get("error") ? "error" : "idle");
  const [message, setMessage] = useState(params.get("error") ? "That sign-in link has expired. Send a new one." : "");

  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const sendLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!z.email().safeParse(email.trim()).success) {
      setStatus("error");
      setMessage("Check the email address.");
      return;
    }
    setStatus("sending");
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo() },
    });
    if (error) {
      setStatus("error");
      setMessage(error.status === 429 ? "Too many tries. Wait a minute and try again." : "We couldn’t send the link. Try again.");
      return;
    }
    setStatus("sent");
  };

  const google = async () => {
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo() },
    });
    if (error) {
      setStatus("error");
      setMessage("Google sign-in isn’t available right now. Use email instead.");
    }
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {status === "sent" ? (
        <motion.div
          key="sent"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={tween(DURATION.slow)}
          className="mt-5 flex flex-col items-center rounded-[26px] bg-raised p-5 text-center"
          role="status"
        >
          <Otter pose="cheer" className="size-36" />
          <p className="font-display text-[22px] font-extrabold">Check your email</p>
          <p className="mt-1 text-[16px] leading-[24px] text-ink-2">
            We sent a link to <strong className="font-semibold text-ink">{email.trim()}</strong>. Open it on this device.
          </p>
          <button type="button" onClick={() => setStatus("idle")} className="mt-3 h-11 rounded-full px-4 font-display text-[16px] font-bold text-ink-2 hover:bg-card hover:text-ink">
            Use a different email
          </button>
        </motion.div>
      ) : (
        <motion.div key="form" exit={{ opacity: 0 }} transition={tween(DURATION.fast)} className="mt-6">
          <form onSubmit={sendLink} noValidate>
            <label htmlFor="email" className="text-[16px] font-semibold">
              Email
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={status === "error"}
              aria-describedby={status === "error" ? "login-error" : undefined}
              className="mt-2 h-15 w-full rounded-[18px] bg-raised px-4 text-[18px] outline-none focus-visible:outline-[3px] aria-invalid:outline-2 aria-invalid:outline-bad"
            />
            {status === "error" && (
              <p id="login-error" role="alert" className="mt-2 text-[16px] font-semibold text-bad-text">
                {message}
              </p>
            )}
            <button type="submit" disabled={status === "sending"} className="btn-3d mt-4 h-15 w-full text-[19px]">
              {status === "sending" ? "Sending…" : "Email me a link"}
            </button>
          </form>
          {GOOGLE_ON && (
            <button type="button" onClick={google} className="btn-3d is-ghost mt-2.5 h-14 w-full text-[17px]">
              <GoogleMark />
              Continue with Google
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8c.9-2.6 3.3-4.5 6.2-4.5z" />
    </svg>
  );
}
