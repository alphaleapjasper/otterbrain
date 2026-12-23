"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ChevronRight, Download, Volume2, VolumeX } from "lucide-react";
import { useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { flushGame, forgetGame, updateGame, useGame } from "@/components/game/use-game";
import { Sheet } from "@/components/ui/sheet";
import { useTheme, type ThemeChoice } from "@/components/use-theme";
import { LANGUAGES, type Language } from "@/lib/ai/prompts";
import { postJson } from "@/lib/fetch-json";
import { DAILY_GOALS, type DailyGoal, type Grade } from "@/lib/game/state";
import { DURATION, POP, tween } from "@/lib/motion";
import { isMuted, play, setMuted, subscribeMuted } from "@/lib/sfx";
import { setTutorLanguage } from "./actions";

const LANGUAGE_LABEL: Record<Language, string> = { en: "English", zh: "中文", ms: "Melayu", ta: "தமிழ்" };

interface SettingsViewProps {
  account: { email: string | null } | null;
  language: Language;
  /** This copy sells plans. */
  billing: boolean;
}

export function SettingsView({ account, language: initial, billing }: SettingsViewProps) {
  const { state } = useGame();
  const { theme, setTheme } = useTheme();
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);
  const [language, setLanguage] = useState<Language>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [, startTransition] = useTransition();
  const [deleting, setDeleting] = useState(false);

  const choose = (next: Language) => {
    const previous = language;
    setLanguage(next);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const res = await setTutorLanguage(next);
      if (res.ok) setSaved(true);
      else {
        setLanguage(previous);
        setError(res.error ?? "We couldn’t save that.");
      }
    });
  };

  return (
    <main className="mx-auto w-full max-w-[760px] px-5 pt-5 pb-16 md:px-8 md:pt-9">
      <Link href="/me" className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-display text-[16px] font-bold text-ink-2 hover:bg-raised">
        <ArrowLeft className="size-5" strokeWidth={3} /> Me
      </Link>
      <h1 className="mt-2 text-[40px] leading-none font-black md:text-[52px]">Settings</h1>

      <Group title="Learning">
        <Field label="Level">
          <Choice<Grade> id="grade" label="Level" value={state.grade} options={[["P5", "P5"], ["P6", "P6"]]} onChange={(grade) => updateGame((s) => ({ ...s, grade }))} />
        </Field>
        <Field label="Daily goal">
          <Choice<string> id="goal" label="Daily goal" value={String(state.dailyGoal)} options={DAILY_GOALS.map((g) => [String(g.xp), `${g.xp} XP`])} onChange={(v) => updateGame((s) => ({ ...s, dailyGoal: Number(v) as DailyGoal }))} />
        </Field>
        <Field
          label="Kaki chats in"
          note={
            <AnimatePresence>
              {error ? (
                <span role="alert" className="text-bad-text">{error}</span>
              ) : saved ? (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={tween(DURATION.base)} className="text-accent-text" role="status">Saved</motion.span>
              ) : null}
            </AnimatePresence>
          }
        >
          <Choice<Language> id="language" label="Kaki chats in" value={language} options={(Object.keys(LANGUAGES) as Language[]).map((l) => [l, LANGUAGE_LABEL[l]])} onChange={choose} />
        </Field>
      </Group>

      <Group title="This device">
        <Field label="Look">
          <Choice<ThemeChoice> id="theme" label="Look" value={theme} options={[["system", "Auto"], ["light", "Day"], ["dark", "Night"]]} onChange={setTheme} />
        </Field>
        <Field label="Sounds">
          <button
            type="button"
            role="switch"
            aria-checked={!muted}
            aria-label="Sounds"
            onClick={() => {
              setMuted(!muted);
              if (muted) play("correct");
            }}
            className={`flex h-12 w-[92px] items-center rounded-full p-1 transition-colors ${muted ? "justify-start bg-raised" : "justify-end bg-accent"}`}
          >
            <motion.span layout transition={POP} className="flex size-10 items-center justify-center rounded-full bg-white text-[#12302b] shadow-sm">
              {muted ? <VolumeX className="size-5" strokeWidth={2.75} /> : <Volume2 className="size-5" strokeWidth={2.75} />}
            </motion.span>
          </button>
        </Field>
      </Group>

      <Group title="More">
        <RowLink href="/report">Weekly report for parents</RowLink>
        <RowLink href="/resources">PSLE resources</RowLink>
        <RowLink href="/privacy">What OtterBrain stores</RowLink>
      </Group>

      {account && (
        <Group title="Account">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-[17px]">{account.email ?? "Signed in"}</span>
            <form action="/auth/signout" method="post" onSubmit={() => { flushGame(); forgetGame(); }}>
              <button className="btn-3d is-ghost h-11 px-4 text-[16px]">Sign out</button>
            </form>
          </div>
          {billing && <RowLink href="/plan">Plan and payment</RowLink>}
          <a href="/api/account/export" download className="flex min-h-15 items-center justify-between gap-3 text-[17px] hover:text-accent-text">
            Download my data
            <Download className="size-5 text-ink-3" strokeWidth={2.5} />
          </a>
          <button type="button" onClick={() => setDeleting(true)} className="flex min-h-15 w-full items-center text-left text-[17px] font-semibold text-bad-text">
            Delete account
          </button>
          <DeleteSheet open={deleting} onClose={() => setDeleting(false)} email={account.email ?? ""} billing={billing} />
        </Group>
      )}
    </main>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8" aria-label={title}>
      <h2 className="text-[22px] font-extrabold">{title}</h2>
      <div className="panel mt-3 divide-y divide-hair px-5 py-1">{children}</div>
    </section>
  );
}

function Field({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <span className="flex items-center gap-3 text-[17px]">
        {label}
        <span className="text-[15px] font-semibold">{note}</span>
      </span>
      {children}
    </div>
  );
}

interface ChoiceProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
}

function Choice<T extends string>({ id, label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-raised p-1">
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className="relative h-10 rounded-full px-3.5 font-display text-[16px] font-bold text-ink-2 aria-checked:text-ink md:px-4">
          {value === v && <motion.span layoutId={`choice-${id}`} transition={POP} className="absolute inset-0 rounded-full bg-card shadow-sm" />}
          <span className="relative">{text}</span>
        </button>
      ))}
    </div>
  );
}

function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group flex min-h-15 items-center justify-between gap-3 text-[17px]">
      {children}
      <ChevronRight className="size-5 text-ink-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2.75} />
    </Link>
  );
}

function DeleteSheet({ open, onClose, email, billing }: { open: boolean; onClose: () => void; email: string; billing: boolean }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<"idle" | "working">("idle");
  const [error, setError] = useState<string | null>(null);
  const matches = email !== "" && typed.trim().toLowerCase() === email.toLowerCase();

  const remove = async () => {
    setState("working");
    setError(null);
    try {
      await postJson("/api/account/delete", { email: typed });
      forgetGame();
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn’t delete the account.");
      setState("idle");
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Delete this account?">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (matches) void remove();
        }}
        className="px-1"
      >
        <p className="text-[17px] leading-[26px] text-ink-2">This removes the progress, chats, photos and paper marks for good{billing ? ", and ends any paid plan today" : ""}. It can’t be undone.</p>
        <label className="mt-5 block text-[16px] font-semibold">
          Type {email} to confirm
          <input type="email" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-2 h-14 w-full rounded-[18px] bg-raised px-4 text-[17px] font-normal" />
        </label>
        {error && (
          <p role="alert" className="mt-3 text-[16px] font-semibold text-bad-text">
            {error}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onClose} className="btn-3d is-ghost h-13 text-[17px]">
            Keep it
          </button>
          <button type="submit" disabled={!matches || state === "working"} className="btn-3d is-bad h-13 text-[17px]">
            {state === "working" ? "Deleting…" : "Delete"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
