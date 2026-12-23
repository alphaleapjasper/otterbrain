"use client";

import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { tidyMoney } from "@/lib/math-text";
import { splitSettled } from "@/lib/stream-math";

interface MathMarkdownProps {
  text: string;
  /** While streaming, unfinished maths is held back so raw TeX never flashes. */
  streaming?: boolean;
}

function MathMarkdownInner({ text, streaming = false }: MathMarkdownProps) {
  const settled = streaming ? splitSettled(text).settled : text;
  // Full-size fractions inline: easier for 11-year-olds to read than script-size ones.
  const visible = tidyMoney(settled).replace(/\\frac(?=\s*\{)/g, "\\dfrac");
  return (
    <div className="prose-tutor">
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: "ignore", output: "htmlAndMathml" }]]}
      >
        {visible}
      </ReactMarkdown>
    </div>
  );
}

export const MathMarkdown = memo(MathMarkdownInner);
