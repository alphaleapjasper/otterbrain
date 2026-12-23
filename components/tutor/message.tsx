"use client";

import { motion } from "motion/react";
import { memo } from "react";
import type { ChatMessage } from "@/lib/tutor/types";
import { MathMarkdown } from "../math-markdown";
import { OtterFace } from "../otter/otter";
import { useGame } from "../game/use-game";
import { LAYOUT, RISE_PX, tween, DURATION } from "@/lib/motion";

interface MessageProps {
  message: ChatMessage;
  streaming: boolean;
}

function MessageInner({ message, streaming }: MessageProps) {
  const { state } = useGame();
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <motion.li
        initial={{ opacity: 0, y: RISE_PX }}
        animate={{ opacity: 1, y: 0 }}
        transition={tween(DURATION.base)}
        className="flex flex-col items-end gap-2"
      >
        {message.image && (
          <motion.img
            layoutId={`photo-${message.image.id}`}
            transition={LAYOUT}
            src={message.image.src}
            alt="Your homework photo"
            width={message.image.base64 ? message.image.width : undefined}
            height={message.image.base64 ? message.image.height : undefined}
            className="max-h-72 w-auto max-w-[min(80%,320px)] rounded-[22px] object-contain shadow-card"
          />
        )}
        {message.text && (
          <p className="max-w-[min(85%,560px)] whitespace-pre-wrap rounded-[24px] rounded-br-[8px] bg-[#124b45] px-5 py-3.5 text-[17px] leading-[26px] text-white dark:bg-[#1f5a55]">
            {message.text}
          </p>
        )}
      </motion.li>
    );
  }

  const thinking = streaming && message.text.length === 0;

  return (
    <motion.li
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={tween(DURATION.base)}
      className="flex gap-3"
      aria-live={streaming ? "polite" : undefined}
      aria-busy={streaming}
    >
      <span className="relative mt-1 size-12 shrink-0 overflow-hidden rounded-full bg-sun">
        <OtterFace accessory={state.outfit} className="absolute top-[12%] left-[4%] w-[92%]" />
      </span>
      <div
        className={`panel min-w-0 flex-1 !rounded-[24px] !rounded-tl-[8px] px-5 py-4 text-[17px] leading-[28px] ${streaming ? "is-streaming" : ""}`}
      >
        {thinking ? (
          <ThinkingLine />
        ) : (
          <MathMarkdown text={message.text} streaming={streaming} />
        )}
      </div>
    </motion.li>
  );
}

/** Holds the space of one line so nothing jumps when text starts arriving. */
function ThinkingLine() {
  return (
    <p className="flex h-7 items-center gap-2 text-ink-3">
      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={tween(DURATION.base, 0.2)}>
        Kaki is reading your question
      </motion.span>
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="size-1.5 rounded-full bg-accent"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.12 }}
          />
        ))}
      </span>
    </p>
  );
}

export const Message = memo(MessageInner);
