"use client";

import Link from "next/link";
import { Sheet } from "../ui/sheet";

export interface ChatSummary {
  id: string;
  title: string;
  updatedAt: string;
}

const fmt = new Intl.DateTimeFormat("en-SG", { day: "numeric", month: "short" });

export function ChatHistorySheet({
  open,
  onClose,
  chats,
}: {
  open: boolean;
  onClose: () => void;
  chats: readonly ChatSummary[];
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Recent chats">
      <ul className="flex flex-col gap-0.5">
        {chats.map((c) => (
          <li key={c.id}>
            <Link
              href={`/tutor?chat=${c.id}`}
              onClick={onClose}
              className="flex min-h-14 items-center justify-between gap-4 rounded-[18px] px-3 py-2 text-[17px] transition-colors hover:bg-raised"
            >
              <span className="min-w-0 truncate">{c.title}</span>
              <span className="shrink-0 text-[15px] text-ink-3 tabular-nums">{fmt.format(new Date(c.updatedAt))}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
