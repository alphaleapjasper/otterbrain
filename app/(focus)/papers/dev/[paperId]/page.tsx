import { notFound } from "next/navigation";
import { Suspense } from "react";
import { catalog, pageUrl } from "@/lib/papers/catalog";

/** Development only: draws each question's box over its page, with the answer key, to check an ingested paper. */
async function Review({ params }: { params: PageProps<"/papers/dev/[paperId]">["params"] }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { paperId } = await params;
  const m = await catalog.manifest(paperId);
  if (!m) notFound();
  const url = pageUrl(m.id);
  return (
    <main className="mx-auto max-w-[1100px] p-6">
      <h1 className="text-[26px] font-bold">
        Review: {m.school} {m.exam} {m.year} · P{m.level} {m.subject}
      </h1>
      <p className="text-ink-2">
        {m.questions.length} questions · {m.totalMarks} marks · dev only (hidden in production)
      </p>
      {m.pages.map((p, i) => (
        <section key={p.src} className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="relative" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- dev tool */}
            <img src={url(i)} alt={`Page ${i + 1}`} className="absolute inset-0 size-full border-2 border-hair-strong" />
            {m.questions
              .filter((q) => q.page === i)
              .map((q) => (
                <div
                  key={q.n}
                  className="absolute border-2 border-bad bg-bad/10"
                  style={{ left: `${q.box[0] * 100}%`, top: `${q.box[1] * 100}%`, width: `${q.box[2] * 100}%`, height: `${q.box[3] * 100}%` }}
                >
                  <span className="absolute -top-0.5 -left-0.5 bg-bad px-1.5 text-[13px] font-bold text-white">{q.n}</span>
                </div>
              ))}
          </div>
          <ol className="flex flex-col gap-2 text-[14px]">
            <li className="font-display text-[17px] font-bold">Page {i + 1}</li>
            {m.questions
              .filter((q) => q.page === i)
              .map((q) => (
                <li key={q.n} className="rounded-xl border-2 border-hair p-2">
                  <b>
                    Q{q.n}
                  </b>{" "}
                  · {q.kind} · {q.marks}m · answer <code>{q.answer}</code>
                  {q.working && <p className="mt-1 text-ink-2">{q.working}</p>}
                </li>
              ))}
          </ol>
        </section>
      ))}
    </main>
  );
}

export default function DevReviewPage({ params }: PageProps<"/papers/dev/[paperId]">) {
  return (
    <Suspense>
      <Review params={params} />
    </Suspense>
  );
}
