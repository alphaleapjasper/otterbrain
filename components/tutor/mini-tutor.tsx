"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { applyTutorMessage } from "@/lib/game/state";
import { createHttpTransport } from "@/lib/tutor/http";
import { mockTransport } from "@/lib/tutor/mock";
import { today, updateGame } from "../game/use-game";
import { Sheet } from "../ui/sheet";
import { Composer } from "./composer";
import { FollowUps } from "./follow-ups";
import { Message } from "./message";
import { useTutorChat } from "./use-tutor-chat";

interface MiniTutorProps {
  open: boolean;
  onClose: () => void;
  /** The first message, sent as soon as the panel opens. */
  opening: string;
  demo: boolean;
}

/** Ask Kaki about the question on screen without leaving the lesson. The chat is kept in History. */
export function MiniTutor({ open, onClose, opening, demo }: MiniTutorProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Ask Kaki" wide>
      <Chat key={opening} opening={opening} demo={demo} />
    </Sheet>
  );
}

function Chat({ opening, demo }: { opening: string; demo: boolean }) {
  const [http] = useState(() => createHttpTransport(null));
  const chat = useTutorChat(demo ? mockTransport : http.transport);
  const sent = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  const send = (text: string, image?: Parameters<typeof chat.send>[1]) => {
    chat.send(text, image);
    updateGame((s) => applyTutorMessage(s, { photo: Boolean(image) }, today()));
  };
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    send(opening);
    // Sent once, when the panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [chat.messages]);

  const busy = chat.streamingId !== null;
  return (
    <div className="flex flex-col gap-4 px-1">
      <ol className="flex flex-col gap-5" aria-label="Conversation">
        {chat.messages.slice(1).map((m) => (
          <Message key={m.id} message={m} streaming={m.id === chat.streamingId} />
        ))}
      </ol>
      {chat.error && (
        <p role="alert" className="flex items-center justify-between gap-3 rounded-[20px] bg-bad-soft px-4 py-3 text-[15px]">
          {chat.error.message}
          {chat.error.kind !== "rate_limited" && (
            <button type="button" onClick={chat.retry} className="btn-3d is-bad h-10 px-4 text-[15px]">
              Try again
            </button>
          )}
        </p>
      )}
      {!busy && !chat.error && chat.messages.length > 1 && <FollowUps onPick={send} />}
      <div ref={end} />
      <div className="sticky -bottom-5 -mx-1 bg-card pt-1 pb-4">
        <Composer streaming={busy} onSend={send} onStop={chat.stop} />
      </div>
    </div>
  );
}
