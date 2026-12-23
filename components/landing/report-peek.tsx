import { SampleBars } from "./sample-bars";

/** A corner of the weekly report, with made-up numbers labelled as a sample. */
export function ReportPeek() {
  return (
    <figure className="panel mt-8 max-w-[420px] rotate-[-1.2deg] p-6">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-display text-[22px] leading-tight font-extrabold">62 questions, 81% right</span>
        <span className="rounded-full bg-raised px-2.5 py-0.5 text-[14px] font-semibold text-ink-2">Sample</span>
      </figcaption>
      <SampleBars />
      <div className="mt-5 flex items-start gap-3 border-t border-hair pt-5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-sun font-display text-[18px] font-black text-sun-ink">1</span>
        <p className="text-[16px] leading-[23px]">
          <strong className="font-bold">Do two short sets on ratio.</strong> <span className="text-ink-2">5 of 12 right so far, the lowest of the topics tried.</span>
        </p>
      </div>
    </figure>
  );
}
