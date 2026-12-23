import type { Metadata } from "next";
import { Patrick_Hand } from "next/font/google";
import Link from "next/link";
import { FishLine } from "@/components/landing/fish-line";
import { HeroScene } from "@/components/landing/hero-scene";
import { LazyTryOne } from "@/components/landing/lazy-try-one";
import { PaperDemo } from "@/components/landing/paper-demo";
import { ReportPeek } from "@/components/landing/report-peek";
import { Reveal } from "@/components/landing/reveal";
import { Logo } from "@/components/logo";
import { Otter } from "@/components/otter/otter";
import { billingEnabled } from "@/lib/billing/plan";
import { BRAND } from "@/lib/brand";
import { SOURCE_URL } from "@/lib/site";
import { SUBJECTS, type SubjectId } from "@/lib/syllabus";

/** Only the pupil's handwriting in the paper demo uses this. */
const hand = Patrick_Hand({ weight: "400", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = { title: { absolute: `${BRAND.name}: ${BRAND.tagline}` }, alternates: { canonical: "/" } };

const RIVERS: Record<SubjectId, { tile: string; place: string; at: string }> = {
  maths: { tile: "maths-a", place: "through the heartland", at: "object-[22%_40%]" },
  science: { tile: "science-b", place: "into the mangroves", at: "object-[38%_50%]" },
  english: { tile: "english-a", place: "along the quays", at: "object-[47%_0%]" },
};

const PARENTS = [
  ["You hold the account", "Sign in with your email. There’s no password, and Kaki never asks a child for a name, school or address."],
  ["It keeps to schoolwork", "Maths, Science and English only. For anything else, Kaki suggests talking to you or a teacher."],
  ["Kaki chats in four languages", "English, 中文, Melayu or தமிழ். Lessons and marking stay in English, like the exam."],
  ["Yours to take or delete", "Download what OtterBrain has stored, or remove the account and all of it."],
] as const;

const FAQ = [
  { q: "Is it free?", a: billingEnabled() ? "You can practise free every day, with a limit on questions to Kaki and marked papers. The Family plan raises both. The code is open source, so you can also run your own copy." : "Yes. There’s a daily limit on questions to Kaki so it stays available for everyone." },
  { q: "Where do the questions come from?", a: "They’re written by AI for the topic and level, then solved a second time by a separate pass. Only questions where both answers agree join the shared bank. A brand-new set can be served while that check is still running. None are copied from PSLE papers, and the sample papers were written for OtterBrain." },
  { q: "Can Kaki be wrong?", a: "Sometimes, like any tutor. The working is always shown so each step can be checked. If something looks off, ask Kaki to explain it again or check with a teacher." },
  { q: "What does it run on?", a: "Any recent phone, tablet or computer, in the browser. Papers are best on a tablet with a pen, and a finger works too." },
  { q: "Who can see my child’s work?", a: "Only your account. Messages, photos and written answers are sent to an AI service to be read and marked. You can download your data or delete the account in Settings." },
];

const H2 = "text-[40px] leading-[0.98] font-black md:text-[60px]";
const LEAD = "mt-5 text-[18px] leading-[29px] md:text-[20px] md:leading-[32px]";

export default function Landing() {
  return (
    <div className="relative overflow-x-clip bg-page">
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex w-full max-w-[1240px] items-center justify-between px-5 pt-5 md:px-10 md:pt-7">
          <Link href="/" className="flex items-center gap-3 font-display text-[28px] font-black">
            <Logo className="size-12" />
            {BRAND.name}
          </Link>
          <Link href="/login" prefetch={false} className="flex h-12 items-center rounded-full bg-card/80 px-5 font-display text-[17px] font-bold transition-colors hover:bg-card">
            Sign in
          </Link>
        </div>
      </header>

      <main>
      <section className="relative flex flex-col overflow-hidden bg-day pt-[76px] pb-[430px] md:pt-[84px] md:pb-[max(40vw,452px)]">
        <div className="relative z-10 mx-auto w-full max-w-[1240px] px-5 pt-8 text-center md:px-10 md:pt-9 md:text-left">
          <h1 className="text-[clamp(44px,6.1vw,104px)] leading-[0.92] font-black tracking-[-0.03em] md:max-w-[6.7em]">{BRAND.tagline}</h1>
          <p className="mx-auto mt-5 max-w-[34rem] text-[18px] leading-[28px] font-medium md:mx-0 md:mt-5 md:max-w-[20rem] md:text-[19px] md:leading-[28px] lg:max-w-[27rem] lg:text-[20px] lg:leading-[30px]">Kaki the otter gives a hint before the answer, marks papers written by hand, and brings back every question that got away.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 md:justify-start">
            <Link href="/learn" prefetch={false} className="btn-3d h-15 px-8 text-[20px]">
              Start free
            </Link>
            <a href="#try" className="btn-3d is-ghost h-15 px-6 text-[18px]">
              Try a question
            </a>
          </div>
        </div>
        <HeroScene />
      </section>

        <section id="try" className="mx-auto grid max-w-[1240px] scroll-mt-6 items-center gap-10 px-5 py-20 md:px-10 md:py-32 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
          <Reveal>
            <h2 className={H2}>A hint first. The thinking stays theirs.</h2>
            <p className={`${LEAD} max-w-[30rem] text-ink-2`}>Tap the bulb before you answer this one. Kaki nudges towards a bar model, the way it’s taught in school, and only shows the working after a second go.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <LazyTryOne />
          </Reveal>
        </section>

        <section className="bg-[#124b45] text-white dark:bg-[#0f3431]">
          <div className="mx-auto grid max-w-[1240px] items-center gap-14 px-5 py-20 md:px-10 md:py-32 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
            <Reveal className="order-2 lg:order-1">
              <PaperDemo hand={hand.style.fontFamily} />
            </Reveal>
            <Reveal className="order-1 lg:order-2">
              <h2 className={H2}>Whole papers, marked in red pen</h2>
              <p className={`${LEAD} max-w-[30rem] text-white/85`}>Write straight on the page with a pen or a finger. Kaki reads the working, gives method marks, and points to the step that slipped. Then see which Achievement Level those marks would be.</p>
            </Reveal>
          </div>
        </section>

        <section className="mx-auto max-w-[1240px] px-5 py-20 md:px-10 md:py-32">
          <Reveal>
            <h2 className={`${H2} max-w-[14ch]`}>Nothing gets away for long</h2>
            <p className={`${LEAD} max-w-[36rem] text-ink-2`}>Otters fish, so missed questions swim back. Catch one four times, with longer gaps each time, and it’s caught for good.</p>
          </Reveal>
          <FishLine />
        </section>

        <section className="mx-auto max-w-[1400px] px-3 md:px-6" aria-labelledby="rivers-h">
          <Reveal className="px-2 md:px-4">
            <h2 id="rivers-h" className={H2}>
              Three rivers to the PSLE
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-3 md:grid-cols-3 md:gap-4">
            {SUBJECTS.map((s, i) => (
              <Reveal key={s.id} delay={i * 0.08}>
                <article className="relative h-[420px] overflow-hidden rounded-[32px] md:h-[560px]">
                  {(["", "-night"] as const).map((time) => (
                    // eslint-disable-next-line @next/next/no-img-element -- pre-sized art
                    <img key={time} src={`/art/world/${RIVERS[s.id].tile}${time}.webp`} alt="" loading="lazy" decoding="async" className={`absolute inset-0 size-full object-cover ${RIVERS[s.id].at} ${time ? "hidden dark:block" : "dark:hidden"}`} />
                  ))}
                  <div className="absolute inset-x-3 bottom-3 rounded-[24px] bg-card p-5">
                    <h3 className="text-[26px] leading-none font-black">{s.name}</h3>
                    <p className="mt-1.5 text-[16px] text-ink-2">
                      {s.topics.length} units, {RIVERS[s.id].place}
                    </p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mx-auto grid max-w-[1240px] gap-12 px-5 py-20 md:px-10 md:py-32 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <Reveal>
            <h2 className={H2}>For the grown-ups</h2>
            <p className={`${LEAD} max-w-[28rem] text-ink-2`}>A one-page weekly report: what was practised, what’s holding, what isn’t, and what to do next.</p>
            <ReportPeek />
          </Reveal>
          <dl className="divide-y divide-hair border-y border-hair">
            {PARENTS.map(([t, d]) => (
              <div key={t} className="py-6">
                <dt className="font-display text-[23px] leading-tight font-extrabold">{t}</dt>
                <dd className="mt-1.5 max-w-[34rem] text-[17px] leading-[27px] text-ink-2">{d}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mx-auto max-w-[860px] px-5 pb-20 md:px-10 md:pb-32" aria-labelledby="faq-h">
          <h2 id="faq-h" className="text-[40px] leading-[0.98] font-black md:text-[52px]">
            Good questions
          </h2>
          <div className="mt-7 flex flex-col gap-2.5">
            {FAQ.map((f) => (
              <details key={f.q} className="group panel !rounded-[24px]">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-display text-[20px] leading-tight font-bold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden className="relative size-5 shrink-0 transition-transform duration-200 group-open:rotate-45 before:absolute before:inset-x-0 before:top-1/2 before:h-[3px] before:-translate-y-1/2 before:rounded-full before:bg-ink after:absolute after:inset-y-0 after:left-1/2 after:w-[3px] after:-translate-x-1/2 after:rounded-full after:bg-ink" />
                </summary>
                <p className="px-6 pb-6 text-[17px] leading-[27px] text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden bg-sun text-[#12302b]">
          <div className="mx-auto flex max-w-[1240px] flex-col items-center gap-2 px-5 pt-16 text-center md:flex-row md:justify-between md:px-10 md:pt-10 md:text-left">
            <div className="md:pb-16">
              <h2 className="max-w-[12ch] text-[48px] leading-[0.94] font-black md:text-[76px]">Bring tonight’s hardest question</h2>
              <Link href="/learn" className="btn-3d mt-8 h-15 px-8 text-[20px]" style={{ ["--btn" as string]: "#12302b", ["--btn-edge" as string]: "#06201c", ["--btn-ink" as string]: "#ffffff" }}>
                Start free
              </Link>
            </div>
            <Otter pose="cheer" className="-mb-10 size-[320px] shrink-0 md:size-[440px]" />
          </div>
        </section>
      </main>

      <footer className="bg-page">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-5 py-9 text-[15px] text-ink-2 md:flex-row md:items-center md:justify-between md:px-10">
          <span className="flex items-center gap-2.5 font-display text-[18px] font-bold text-ink">
            <Logo className="size-8" />
            {BRAND.name}
          </span>
          {billingEnabled() && (
            <Link href="/plan" className="underline decoration-hair-strong underline-offset-4 hover:text-ink">
              Plans
            </Link>
          )}
          <a href={SOURCE_URL} className="underline decoration-hair-strong underline-offset-4 hover:text-ink">
            Source code
          </a>
          <Link href="/privacy" className="underline decoration-hair-strong underline-offset-4 hover:text-ink">
            What OtterBrain stores
          </Link>
          <span>Not affiliated with MOE or SEAB, which runs the PSLE.</span>
        </div>
      </footer>
    </div>
  );
}
