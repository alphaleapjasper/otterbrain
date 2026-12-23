import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Prop, type PropName } from "@/components/ui/prop";

export const metadata: Metadata = { title: "PSLE resources" };

const LINKS: readonly { href: string; name: string; note: string; prop: PropName }[] = [
  { href: "https://www.seab.gov.sg/psle/", name: "SEAB: PSLE", note: "Exam dates, formats and past-paper booklets to buy.", prop: "timer" },
  { href: "https://www.moe.gov.sg/primary/curriculum/syllabus", name: "MOE: primary syllabuses", note: "What each subject covers, level by level.", prop: "book" },
  { href: "https://www.moe.gov.sg/psle-fsbb/psle/psle-scoring-system", name: "MOE: PSLE scoring", note: "How Achievement Levels work and add up.", prop: "chart" },
  { href: "https://www.testpapersfree.com/", name: "Test Papers Free", note: "School papers shared online. They belong to the schools, so keep them for your own practice.", prop: "papers" },
];

export default function ResourcesPage() {
  return (
    <main className="mx-auto w-full max-w-[860px] px-5 pt-5 pb-16 md:px-8 md:pt-9">
      <Link href="/settings" className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-display text-[16px] font-bold text-ink-2 hover:bg-raised">
        <ArrowLeft className="size-5" strokeWidth={3} /> Settings
      </Link>
      <h1 className="mt-2 text-[40px] leading-none font-black md:text-[52px]">PSLE resources</h1>
      <ul className="mt-7 flex flex-col gap-3">
        {LINKS.map((l) => (
          <li key={l.href}>
            <a href={l.href} target="_blank" rel="noopener noreferrer" className="group panel flex items-center gap-4 p-4 pr-6 transition-transform hover:-translate-y-0.5">
              <Prop name={l.prop} className="size-14" />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[20px] leading-tight font-bold">{l.name}</span>
                <span className="mt-1 block text-[16px] leading-[23px] text-ink-2">{l.note}</span>
              </span>
              <ArrowUpRight className="size-5.5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={2.5} aria-label="Opens in a new tab" />
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
