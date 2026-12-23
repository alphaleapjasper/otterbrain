"use client";

import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { History, SquarePen, WifiOff } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChatMessage, TutorTransport } from "@/lib/tutor/types";
import { DURATION, PRESS_SCALE, enterFromBelow, tween } from "@/lib/motion";
import { useTutorChat } from "./use-tutor-chat";
import { Message } from "./message";
import { Composer } from "./composer";
import { useOnline } from "../use-online";
import { ChatHistorySheet, type ChatSummary } from "./chat-history-sheet";
import { Otter } from "../otter/otter";
import { Prop, type PropName } from "../ui/prop";
import { FollowUps } from "./follow-ups";
import { TUTOR_HANDOFF_KEY } from "../papers/question-review";
import { imageFromDataUrl } from "@/lib/image";
import { applyTutorMessage } from "@/lib/game/state";
import { today, updateGame, useGame } from "../game/use-game";

const STARTERS: readonly { text: string; prop: PropName }[] = [
  { text: "Explain how to find 2/3 of 4/5 using a model", prop: "abacus" },
  { text: "Why does a metal spoon feel colder than a wooden one?", prop: "flask" },
  { text: "Check my working: 15% of 240 is 32", prop: "pencil" },
  { text: "When do I use “neither… nor” in synthesis?", prop: "book" },
];

const NEAR_BOTTOM_PX = 120;

interface ChatViewProps {
  transport: TutorTransport;
  initialMessages?: readonly ChatMessage[];
  recentChats?: readonly ChatSummary[];
  onReset?: () => void;
  demo?: boolean;
}

export function ChatView({ transport, initialMessages = [], recentChats = [], onReset, demo = false }: ChatViewProps) {
  const chat = useTutorChat(transport, initialMessages);
  const router = useRouter();
  const params = useSearchParams();
  const [historyOpen, setHistoryOpen] = useState(false);
  const online = useOnline();
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const [prefill, setPrefill] = useState<{ text: string; nonce: number } | null>(null);
  const empty = chat.messages.length === 0;

  // Follow the answer while it streams, unless the student has scrolled up to read.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current && chat.messages.length > 0) el.scrollTop = el.scrollHeight;
  }, [chat.messages]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const newChat = () => {
    chat.reset();
    onReset?.();
    if (params.get("chat")) router.replace("/tutor");
  };

  const send = (text: string, image?: Parameters<typeof chat.send>[1]) => {
    stickRef.current = true;
    chat.send(text, image);
    updateGame((s) => applyTutorMessage(s, { photo: Boolean(image) }, today()));
  };

  // A question handed over from a marked paper ("Ask Kaki" / "Try a similar one") is sent straight away.
  useEffect(() => {
    const raw = sessionStorage.getItem(TUTOR_HANDOFF_KEY);
    if (!raw) return;
    sessionStorage.removeItem(TUTOR_HANDOFF_KEY);
    try {
      const { text, image } = JSON.parse(raw) as { text: string; image: string | null };
      void (async () => {
        const photo = image ? await imageFromDataUrl(image) : undefined;
        send(text, photo);
      })();
    } catch {
      // Ignore a malformed hand-off.
    }
    // Runs once on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <LayoutGroup>
      <main className="flex h-[calc(100dvh-76px-env(safe-area-inset-bottom))] flex-col md:h-dvh">
        <header className="flex h-16 shrink-0 items-center justify-between px-5 md:h-20 md:px-8">
          <h1 className="text-[26px] font-black">Ask Kaki</h1>
          <div className="flex items-center gap-1">
          {recentChats.length > 0 && (
            <motion.button
              whileTap={{ scale: PRESS_SCALE }}
              onClick={() => setHistoryOpen(true)}
              className="flex h-11 items-center gap-2 rounded-full px-3.5 font-display text-[16px] font-bold text-ink-2 transition-colors hover:bg-raised hover:text-ink"
            >
              <History className="size-[18px]" strokeWidth={2.25} />
              History
            </motion.button>
          )}
          <AnimatePresence>
            {!empty && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={tween(DURATION.fast)}
                whileTap={{ scale: PRESS_SCALE }}
                onClick={newChat}
                className="flex h-11 items-center gap-2 rounded-full px-3.5 font-display text-[16px] font-bold text-ink-2 transition-colors hover:bg-raised hover:text-ink"
              >
                <SquarePen className="size-[18px]" strokeWidth={2.25} />
                New chat
              </motion.button>
            )}
          </AnimatePresence>
          </div>
        </header>
        {demo && (
          <p className="bg-sun-soft px-4 py-2 text-center text-[15px] font-medium md:px-8">
            Demo mode: Kaki shows sample replies for now.
          </p>
        )}
        <ChatHistorySheet open={historyOpen} onClose={() => setHistoryOpen(false)} chats={recentChats} />

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-[720px] px-4 md:px-8">
            {empty ? (
              <EmptyState onPick={(text) => setPrefill({ text, nonce: Date.now() })} />
            ) : (
              <ol className="flex flex-col gap-6 py-6" aria-label="Conversation">
                {chat.messages.map((m) => (
                  <Message key={m.id} message={m} streaming={m.id === chat.streamingId} />
                ))}
                {chat.streamingId === null && !chat.error && chat.messages.at(-1)?.role === "assistant" && (
                  <li>
                    <FollowUps onPick={(text) => send(text)} />
                  </li>
                )}
              </ol>
            )}
            <AnimatePresence>
              {chat.error && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={tween(DURATION.base)}
                  className="mb-6 flex items-center justify-between gap-4 rounded-[22px] bg-bad-soft px-4 py-3 text-[16px]"
                >
                  <span className="text-ink">{chat.error.message}</span>
                  {chat.error.kind !== "rate_limited" && (
                    <button
                      onClick={chat.retry}
                      className="btn-3d is-bad h-10 shrink-0 px-4 text-[15px]"
                    >
                      Try again
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="shrink-0 px-3 pt-2 pb-3 md:px-8 md:pb-6">
          <div className="mx-auto w-full max-w-[720px]">
            <AnimatePresence>
              {!online && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="mb-2 flex items-center gap-2 text-[15px] text-ink-2"
                >
                  <WifiOff className="size-4" strokeWidth={1.5} />
                  You’re offline. You can keep typing.
                </motion.p>
              )}
            </AnimatePresence>
            <Composer streaming={chat.streamingId !== null} onSend={send} onStop={chat.stop} prefill={prefill} />
          </div>
        </div>
      </main>
    </LayoutGroup>
  );
}

function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  const { state } = useGame();
  return (
    <div className="flex min-h-full flex-col items-center justify-start pt-1 pb-5 text-center md:justify-center md:pt-6">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
        <Otter pose="wave" accessory={state.outfit} priority className="size-44 [@media(max-height:700px)]:size-28 md:size-64" label="Kaki the otter waving" />
      </motion.div>
      <motion.h2 {...enterFromBelow(0)} className="text-[34px] leading-none font-black md:text-[46px]">
        What are you stuck on?
      </motion.h2>
      <motion.p {...enterFromBelow(1)} className="mt-3 max-w-[29rem] text-[17px] leading-[25px] text-ink-2 md:text-[18px] md:leading-[27px]">
        Type it or snap a photo. You’ll get a hint first, and the full working whenever you want it.
      </motion.p>
      <ul className="mt-6 grid w-full gap-2 text-left sm:grid-cols-2 md:mt-8 md:gap-3">
        {STARTERS.map(({ text, prop }, i) => (
          <motion.li key={text} {...enterFromBelow(i + 2)} className="flex">
            <button type="button" onClick={() => onPick(text)} className="panel flex min-h-15 w-full items-center gap-3 !rounded-[22px] py-2 pr-4 pl-2.5 text-left text-[16px] leading-[21px] transition-transform hover:-translate-y-0.5">
              <Prop name={prop} className="size-11" />
              {text}
            </button>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
