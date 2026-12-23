import Link from "next/link";
import { Otter, type OtterPose } from "../otter/otter";

interface EmptyPageProps {
  pose: OtterPose;
  heading: string;
  body: string;
  action?: { href: string; label: string };
}

export function EmptyPage({ pose, heading, body, action }: EmptyPageProps) {
  return (
    <main className="flex min-h-[calc(100dvh-90px)] flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <Otter pose={pose} priority className="size-56" />
      <h1 className="max-w-[26rem] text-[32px] leading-[1.05] font-black md:text-[40px]">{heading}</h1>
      <p className="mt-1 max-w-[28rem] text-[17px] leading-[26px] text-ink-2">{body}</p>
      {action && (
        <Link href={action.href} className="btn-3d mt-5 h-14 px-7 text-[18px]">
          {action.label}
        </Link>
      )}
    </main>
  );
}
