import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { isConfigured } from "@/lib/env";
import { listRecentChats, loadChat } from "@/lib/data/chats";
import { TutorClient } from "./tutor-client";

export const metadata: Metadata = { title: "Tutor" };

type SearchParams = PageProps<"/tutor">["searchParams"];

async function Tutor({ searchParams }: { searchParams: SearchParams }) {
  if (!isConfigured()) return <TutorClient demo chatId={null} initialMessages={[]} recentChats={[]} />;

  const sp = await searchParams;
  const requested = z.uuid().safeParse(Array.isArray(sp.chat) ? sp.chat[0] : sp.chat);
  const [recentChats, messages] = await Promise.all([
    listRecentChats(),
    requested.success ? loadChat(requested.data) : Promise.resolve(null),
  ]);
  const chatId = requested.success && messages ? requested.data : null;
  return (
    <TutorClient
      key={chatId ?? "new"}
      demo={false}
      chatId={chatId}
      initialMessages={messages ?? []}
      recentChats={recentChats}
    />
  );
}

export default function TutorPage({ searchParams }: PageProps<"/tutor">) {
  return (
    <Suspense fallback={<div className="h-dvh" aria-busy="true" />}>
      <Tutor searchParams={searchParams} />
    </Suspense>
  );
}
