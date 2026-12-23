"use client";

import { useState } from "react";
import { ChatView } from "@/components/tutor/chat-view";
import type { ChatSummary } from "@/components/tutor/chat-history-sheet";
import { mockTransport } from "@/lib/tutor/mock";
import { createHttpTransport } from "@/lib/tutor/http";
import type { ChatMessage } from "@/lib/tutor/types";

interface TutorClientProps {
  demo: boolean;
  chatId: string | null;
  initialMessages: readonly ChatMessage[];
  recentChats: readonly ChatSummary[];
}

export function TutorClient({ demo, chatId, initialMessages, recentChats }: TutorClientProps) {
  const [http] = useState(() => createHttpTransport(chatId));
  return (
    <ChatView
      transport={demo ? mockTransport : http.transport}
      onReset={demo ? undefined : http.reset}
      initialMessages={initialMessages}
      recentChats={recentChats}
      demo={demo}
    />
  );
}
