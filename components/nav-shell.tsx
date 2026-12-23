"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { POP } from "@/lib/motion";
import { useGame } from "./game/use-game";
import { Logo } from "./logo";
import { OtterFace } from "./otter/otter";
import { Prop, type PropName } from "./ui/prop";

interface Tab {
  href: string;
  label: string;
  prop: PropName | "me";
  /** Other routes that belong to this tab. */
  also?: readonly string[];
}

const TABS: readonly Tab[] = [
  { href: "/learn", label: "River", prop: "map", also: ["/practice", "/review"] },
  { href: "/papers", label: "Papers", prop: "papers" },
  { href: "/tutor", label: "Ask Kaki", prop: "chat" },
  { href: "/progress", label: "Progress", prop: "chart" },
  { href: "/me", label: "Me", prop: "me", also: ["/settings", "/resources"] },
];

/** Full-screen flows hide the navigation so there is only one thing to do. */
const FOCUS_ROUTES = ["/practice/run", "/learn/lesson", "/review", "/welcome"];
const under = (pathname: string, route: string) => pathname === route || pathname.startsWith(`${route}/`);

function TabIcon({ tab, className }: { tab: Tab; className: string }) {
  const { state } = useGame();
  if (tab.prop !== "me") return <Prop name={tab.prop} className={className} />;
  return (
    <span className={`relative overflow-hidden rounded-full bg-sun ${className}`}>
      <OtterFace accessory={state.outfit} className="absolute top-[12%] left-[4%] w-[92%]" />
    </span>
  );
}

export function NavShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (FOCUS_ROUTES.some((r) => under(pathname, r))) return <div className="min-h-dvh">{children}</div>;
  const active = TABS.find((t) => under(pathname, t.href) || t.also?.some((r) => under(pathname, r)))?.href;

  return (
    <div className="min-h-dvh md:pl-[108px] print:min-h-0 print:pl-0">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-sun focus:px-5 focus:py-3 focus:font-display focus:font-bold focus:text-sun-ink">
        Skip to content
      </a>
      <aside style={{ viewTransitionName: "app-nav" }} className="no-print fixed inset-y-0 left-0 z-40 hidden w-[108px] flex-col items-center bg-card py-5 shadow-card md:flex">
        <Link href="/learn" aria-label="OtterBrain, home" className="rounded-[18px]">
          <Logo className="size-14" />
        </Link>
        <nav aria-label="Main" className="mt-7 flex w-full flex-col gap-1.5 px-2.5">
          {TABS.map((tab) => {
            const on = tab.href === active;
            return (
              <Link key={tab.href} href={tab.href} aria-current={on ? "page" : undefined} className="group relative flex h-[78px] flex-col items-center justify-center gap-1 rounded-[20px] font-display text-[14px] font-bold text-ink-2 aria-[current=page]:text-ink">
                {on && <motion.span layoutId="dock-active" transition={POP} className="absolute inset-0 rounded-[20px] bg-sun-soft" />}
                <TabIcon tab={tab} className="relative size-10 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105" />
                <span className="relative">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div id="content" tabIndex={-1} className="min-w-0 outline-none focus-visible:outline-none pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-0 print:pb-0">{children}</div>

      <nav aria-label="Main" style={{ viewTransitionName: "app-tabs" }} className="no-print fixed inset-x-0 bottom-0 z-40 rounded-t-[24px] bg-card pb-[env(safe-area-inset-bottom)] shadow-float md:hidden">
        <ul className="mx-auto grid h-[76px] max-w-lg grid-cols-5 px-1.5">
          {TABS.map((tab) => {
            const on = tab.href === active;
            return (
              <li key={tab.href} className="flex items-center">
                <Link href={tab.href} aria-current={on ? "page" : undefined} className="relative flex h-[62px] w-full flex-col items-center justify-center gap-0.5 rounded-[18px] font-display text-[12.5px] font-bold text-ink-3 aria-[current=page]:text-ink">
                  {on && <motion.span layoutId="tab-active" transition={POP} className="absolute inset-x-0.5 inset-y-0 rounded-[18px] bg-sun-soft" />}
                  <motion.span className="relative" animate={{ y: on ? -1 : 0, scale: on ? 1.08 : 1 }} transition={POP}>
                    <TabIcon tab={tab} className="block size-8" />
                  </motion.span>
                  <span className="relative">{tab.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
