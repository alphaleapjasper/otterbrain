import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/logo";
import { WeekBars } from "@/components/progress-week-bars";
import { EmptyPage } from "@/components/ui/empty-page";
import { AL_BANDS, ENOUGH_FOR_BAND, alFor } from "@/lib/al";
import { loadProgress } from "@/lib/data/progress";
import { isConfigured } from "@/lib/env";
import { percent } from "@/lib/progress";
import { suggestions, weekHeadline, weekSummary } from "@/lib/report";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Weekly report" };

const LONG = new Intl.DateTimeFormat("en-SG", { day: "numeric", month: "long", timeZone: "UTC" });
const date = (day: string) => new Date(`${day}T00:00:00Z`);

async function Report() {
  if (!isConfigured()) return <EmptyPage pose="proud" heading="Reports need an account" body="Once sign-in is connected, a week of practice becomes a one-page report." action={{ href: "/learn", label: "Go to the river" }} />;
  const data = await loadProgress();
  const week = weekSummary(data.days, data.today, data.papers.map((p) => p.day));
  const recent = data.papers.filter((p) => p.day >= week.days[0].day);
  const papers = recent.length ? recent : data.papers.slice(0, 3);
  const judged = data.topics.filter((t) => t.answered >= 5);
  const strong = judged.filter((t) => t.accuracy >= 0.85).slice(0, 4);
  const weak = judged.filter((t) => t.needsWork).slice(0, 4);
  const next = suggestions({ topics: data.topics, due: data.due, papers: data.papers.length, activeDays: week.activeDays });

  return (
    <main className="mx-auto w-full max-w-[820px] px-5 pt-5 pb-16 md:px-8 md:pt-9 print:max-w-none print:p-0 print:[zoom:0.72]">
      <div className="no-print flex items-center justify-between">
        <Link href="/progress" className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-display text-[16px] font-bold text-ink-2 hover:bg-raised">
          <ArrowLeft className="size-5" strokeWidth={3} /> Progress
        </Link>
        <PrintButton />
      </div>

      <header className="mt-6 flex items-center gap-4">
        <Logo className="size-14" />
        <div>
          <h1 className="text-[32px] leading-none font-black md:text-[42px]">Weekly report</h1>
          <p className="mt-1.5 text-[17px] text-ink-2">
            {LONG.format(date(week.days[0].day))} to {LONG.format(date(data.today))}
          </p>
        </div>
      </header>

      <section className="panel mt-7 p-6 md:p-8" aria-labelledby="r-week">
        <h2 id="r-week" className="text-[24px] leading-tight font-extrabold">
          {weekHeadline(week)}
          {week.accuracy !== null && `, ${percent(week.accuracy)} right`}
        </h2>
        <div className="mt-6">
          <WeekBars days={week.days} />
        </div>
      </section>

      <section className="panel mt-4 p-6 md:p-8" aria-labelledby="r-next">
        <h2 id="r-next" className="text-[22px] font-extrabold">
          For next week
        </h2>
        <ol className="mt-4 flex flex-col gap-4">
          {next.map((s, i) => (
            <li key={s.title} className="flex gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-sun font-display text-[20px] font-black text-sun-ink">{i + 1}</span>
              <div>
                <Link href={s.href} className="font-display text-[19px] leading-tight font-bold underline decoration-hair-strong decoration-2 underline-offset-4 hover:decoration-sun">
                  {s.title}
                </Link>
                <p className="mt-1 text-[16px] leading-[24px] text-ink-2">{s.why}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <TopicList title="Holding strong" items={strong} empty="Nothing here yet. It takes five answers in a topic to tell." />
        <TopicList title="Needs another go" items={weak} empty={judged.length ? "No weak topics at the moment." : "Too early to tell."} />
      </div>

      {papers.length > 0 && (
        <section className="panel mt-4 p-6 md:p-8" aria-labelledby="r-papers">
          <h2 id="r-papers" className="text-[22px] font-extrabold">
            {recent.length ? "Papers this week" : "Latest papers"}
          </h2>
          <table className="mt-3 w-full text-[16px]">
            <thead className="text-left text-[14px] text-ink-2">
              <tr>
                <th className="py-1.5 font-semibold">Paper</th>
                <th className="py-1.5 text-right font-semibold">Marks</th>
                <th className="w-28 py-1.5 text-right font-semibold">Band</th>
              </tr>
            </thead>
            <tbody>
              {papers.map((p) => (
                <tr key={p.id} className="border-t border-hair">
                  <td className="py-2.5 pr-3">
                    <Link href={`/papers/results?paper=${p.paperId}&attempt=${p.id}`} className="font-semibold underline decoration-hair-strong underline-offset-4 hover:decoration-sun">
                      {p.name}
                    </Link>
                    <span className="block text-[15px] text-ink-2">{LONG.format(date(p.day))}</span>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    {p.awarded}/{p.total}
                  </td>
                  <td className="py-2.5 text-right font-display text-[18px] font-extrabold">{p.tried >= ENOUGH_FOR_BAND ? `AL${alFor(p.percent)}` : <span className="text-[15px] font-semibold text-ink-2">Mostly blank</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[14px] leading-[21px] text-ink-2">
            Bands use MOE’s mark ranges ({AL_BANDS.slice(0, 4).map((b) => `AL${b.al} ${b.range}`).join(", ")}, and so on). They describe one practice paper and don’t predict the exam.
          </p>
        </section>
      )}
    </main>
  );
}

function TopicList({ title, items, empty }: { title: string; items: { topicName: string; subjectName: string; correct: number; answered: number }[]; empty: string }) {
  return (
    <section className="panel p-6">
      <h2 className="text-[20px] font-extrabold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-2 text-[16px] leading-[24px] text-ink-2">{empty}</p>
      ) : (
        <ul className="mt-2">
          {items.map((t) => (
            <li key={t.topicName} className="flex justify-between gap-3 py-1.5 text-[16px]">
              <span>{t.topicName}</span>
              <span className="font-semibold tabular-nums">
                {t.correct}/{t.answered}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={<div className="h-dvh" aria-busy="true" />}>
      <Report />
    </Suspense>
  );
}
