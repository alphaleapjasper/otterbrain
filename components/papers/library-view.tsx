"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Search } from "lucide-react";
import { useSyncExternalStore } from "react";
import { alFor } from "@/lib/al";
import { formatMinutes, type PaperMeta } from "@/lib/papers/schema";
import { readSummaries, serverSummaries, subscribeSummaries, type PaperSummary } from "@/lib/papers/attempt-store";
import { SUBJECTS } from "@/lib/syllabus";
import { BOUNCE_IN, POP } from "@/lib/motion";
import { useGame } from "../game/use-game";
import { SUBJECT_STYLE } from "../game/subject-icon";
import { Otter } from "../otter/otter";
import { Prop } from "../ui/prop";
import { PenCircle } from "./score-ring";

const subjectName = (id: string) => SUBJECTS.find((s) => s.id === id)?.name ?? id;
const SEARCH_FROM = 6;

export function LibraryView({ papers }: { papers: PaperMeta[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { state } = useGame();
  const summaries = useSyncExternalStore(subscribeSummaries, readSummaries, serverSummaries);

  const levels = [...new Set(papers.map((p) => p.level))].sort((a, b) => a - b);
  const mine = Number(state.grade.slice(1));
  const level = Number(params.get("level")) || (levels.includes(mine) ? mine : (levels.at(-1) ?? 6));
  const q = params.get("q") ?? "";
  const atLevel = papers.filter((p) => p.level === level);
  const subjects = SUBJECTS.filter((s) => atLevel.some((p) => p.subject === s.id));
  const asked = params.get("subject") ?? "all";
  const subject = subjects.some((s) => s.id === asked) ? asked : "all";

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (!value || value === "all") next.delete(key);
    else next.set(key, value);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  // Nothing marked yet: suggest one of Kaki's own short papers first.
  const none = papers.every((p) => summaries[p.id]?.bestPercent === undefined);
  const shown = atLevel
    .filter((p) => subject === "all" || p.subject === subject)
    .filter((p) => !q.trim() || p.school.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (none ? Number(b.sample) - Number(a.sample) : 0) || Number(b.available) - Number(a.available) || b.year - a.year || a.school.localeCompare(b.school));
  const started = papers.filter((p) => p.available && summaries[p.id]?.activeAttemptId && (summaries[p.id]?.answered ?? 0) > 0);

  return (
    <main className="mx-auto w-full max-w-[1180px] px-5 pt-7 pb-16 md:px-10 md:pt-12">
      <header className="flex items-end justify-between gap-4">
        <div className="pb-2">
          <h1 className="text-[40px] leading-none font-black md:text-[56px]">Papers</h1>
          <p className="mt-3 max-w-[30rem] text-[17px] leading-[26px] text-ink-2 md:text-[18px]">Write on the page like it’s the real thing. Kaki reads your working and marks it.</p>
        </div>
        <Otter pose="mark" priority className="-mb-3 hidden size-44 shrink-0 min-[430px]:block md:size-56" />
      </header>

      {started.length > 0 && (
        <section className="mt-6 grid gap-3 lg:grid-cols-2" aria-label="Carry on">
          {started.slice(0, 2).map((p) => (
            <Link key={p.id} href={`/papers/${p.id}?attempt=${summaries[p.id]?.activeAttemptId}`} className="group flex items-center gap-4 rounded-[26px] bg-sun p-4 pr-5 text-sun-ink transition-[filter] hover:brightness-105">
              <Cover paper={p} className="w-16 rotate-[-4deg] transition-transform group-hover:rotate-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[22px] leading-tight font-extrabold">Carry on</span>
                <span className="mt-0.5 block text-[16px]">{p.school}</span>
                <span className="block text-[15px] font-semibold tabular-nums">{summaries[p.id]?.answered ?? 0} questions written on</span>
              </span>
            </Link>
          ))}
        </section>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-2.5">
        {levels.length > 1 && <Pills label="Level" value={String(level)} options={levels.map((l) => [String(l), `P${l}`])} onChange={(v) => set("level", v)} />}
        {subjects.length > 1 && <Pills label="Subject" value={subject} options={[["all", "All"], ...subjects.map((s) => [s.id, s.name] as [string, string])]} onChange={(v) => set("subject", v)} />}
        {atLevel.length > SEARCH_FROM && (
          <label className="relative w-full sm:ml-auto sm:w-72">
            <span className="sr-only">Find a school</span>
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-3" strokeWidth={2.75} />
            <input type="search" defaultValue={q} onChange={(e) => set("q", e.target.value)} placeholder="Find a school" className="h-13 w-full rounded-full bg-card pr-4 pl-12 text-[17px] shadow-card outline-none placeholder:text-ink-3 focus-visible:outline-3" />
          </label>
        )}
      </div>

      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 xl:grid-cols-5">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((p, i) => (
            <motion.li key={p.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { ...BOUNCE_IN, delay: Math.min(i, 10) * 0.03 } }} exit={{ opacity: 0, scale: 0.96 }}>
              <PaperTile paper={p} summary={summaries[p.id]} index={i} first={none && i === 0 && p.sample} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {shown.length === 0 && (
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={POP} className="mt-4 flex flex-col items-center gap-1 px-6 py-10 text-center">
          <Otter pose="think" className="size-44" />
          <p className="font-display text-[22px] font-extrabold">No paper matches that</p>
          <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="btn-3d is-ghost mt-3 h-12 px-5 text-[16px]">
            Show all papers
          </button>
        </motion.div>
      )}
    </main>
  );
}

interface PillsProps {
  label: string;
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (v: string) => void;
}

export function Pills({ label, value, options, onChange }: PillsProps) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-card p-1 shadow-card">
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className="relative h-11 rounded-full px-4 font-display text-[16px] font-bold text-ink-2 aria-checked:text-ink">
          {value === v && <motion.span layoutId={`pill-${label}`} transition={POP} className="absolute inset-0 rounded-full bg-sun-soft" />}
          <span className="relative">{text}</span>
        </button>
      ))}
    </div>
  );
}

/** The paper's own first page. */
function Cover({ paper, className = "" }: { paper: PaperMeta; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served by our own page route
    <img src={`/api/papers/${paper.id}/pages/0`} alt="" loading="lazy" decoding="async" className={`aspect-[1/1.414] shrink-0 rounded-[6px] bg-white object-cover object-top shadow-[0_1px_2px_rgb(18_48_43/.2),0_10px_22px_-12px_rgb(18_48_43/.5)] ${className}`} />
  );
}

function PaperTile({ paper, summary, index, first }: { paper: PaperMeta; summary?: PaperSummary; index: number; first: boolean }) {
  const best = summary?.bestPercent;
  const style = SUBJECT_STYLE[paper.subject];
  const body = (
    <>
      <span className="relative block rounded-[22px] p-4 pb-0 transition-colors md:p-5 md:pb-0" style={{ background: style.soft }}>
        <span className="block overflow-hidden rounded-t-[6px]">
          {paper.available ? (
            <Cover paper={paper} className="-mb-[34%] w-full transition-transform duration-300 group-hover:-translate-y-2" />
          ) : (
            <span className="-mb-[34%] flex aspect-[1/1.414] w-full items-center justify-center bg-card/70">
              <Prop name="lock" className="size-16" />
            </span>
          )}
        </span>
        {first && <span className="absolute top-3 left-3 rounded-full bg-sun px-3 py-1 font-display text-[15px] font-extrabold text-sun-ink shadow-sm">Start here</span>}
        {best !== undefined && (
          <span className="absolute top-2.5 right-2.5 rotate-[-8deg] rounded-full bg-white/90">
            <PenCircle delay={0.1 + Math.min(index, 8) * 0.05} className="h-14 w-[68px] text-[24px] !text-[#c62a4a]">
              {best}
            </PenCircle>
          </span>
        )}
      </span>
      <span className="mt-3 block font-display text-[18px] leading-[22px] font-bold">{paper.school}</span>
      <span className="mt-1 block text-[15px] text-ink-2">
        {paper.sample ? `${subjectName(paper.subject)} sample, written for OtterBrain` : `${subjectName(paper.subject)} ${paper.exam} ${paper.year}`}
      </span>
      <span className="block text-[15px] text-ink-2 tabular-nums">{best !== undefined ? <strong className="font-bold text-ink">Best: AL{alFor(best)}</strong> : paper.available ? `${formatMinutes(paper.minutes)}, ${paper.totalMarks} marks` : "Coming soon"}</span>
    </>
  );
  if (!paper.available) return <div>{body}</div>;
  return (
    <Link href={summary?.activeAttemptId ? `/papers/${paper.id}?attempt=${summary.activeAttemptId}` : `/papers/${paper.id}`} className="group block rounded-[22px]">
      {body}
    </Link>
  );
}
