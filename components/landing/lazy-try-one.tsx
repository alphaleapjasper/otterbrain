"use client";

import dynamic from "next/dynamic";
import { useInView } from "motion/react";
import { useRef } from "react";

const Placeholder = () => <div className="panel h-[640px] sm:h-[500px]" aria-busy="true" />;
/** The maths renderer is big, so it only downloads once the question is close to the screen. */
const TryOne = dynamic(() => import("./try-one").then((m) => m.TryOne), { ssr: false, loading: Placeholder });

export function LazyTryOne() {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { once: true, margin: "600px 0px" });
  return <div ref={ref}>{near ? <TryOne /> : <Placeholder />}</div>;
}
