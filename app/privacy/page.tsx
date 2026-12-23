import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { billingEnabled } from "@/lib/billing/plan";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "What OtterBrain stores", description: "The data OtterBrain keeps, where it goes, and how to download or delete it." };

/** Plain facts about what the code does. Update this page when that changes. */
const SECTIONS: readonly { title: string; items: readonly string[] }[] = [
  {
    title: "Kept with your account",
    items: [
      "The email you sign in with.",
      "Level, daily goal, language, streak, shells, badges and place on each river.",
      "Answers to practice questions and whether they were right, so progress and second catches work.",
      "Chats with Kaki, and photos sent in them. Photos are private to your account.",
      "Marks and feedback for papers that were handed in.",
    ],
  },
  { title: "Kept only on your device", items: ["Handwriting on papers, and pictures of each answered question. Clearing the browser’s data removes them.", "Sound and day or night settings."] },
  {
    title: "Sent to an AI service",
    items: ["Messages and photos sent to Kaki, so it can reply.", "A picture of each answered paper question, so the handwriting can be read and marked.", "Your email and account details are not included. Children should not write their full name or school in a message or on a paper."],
  },
  ...(billingEnabled() ? [{ title: "Sent to Stripe if you pay", items: ["The account’s email, to set up the Family plan. Card details go straight to Stripe and never reach OtterBrain.", "We keep only the plan’s status and renewal date."] }] : []),
  { title: "Not collected", items: ["OtterBrain has no field for a child’s name, school, address or phone number, and is told not to ask for them.", "Advertising or tracking cookies. The only cookies keep you signed in."] },
  { title: "Your choices", items: ["Download the data stored with the account from Settings.", "Delete the account from Settings. That removes the progress, chats, photos and marks, and can’t be undone."] },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-[760px] px-5 pt-6 pb-20 md:px-8 md:pt-10">
      <Link href="/" className="flex items-center gap-3 self-start font-display text-[24px] font-black">
        <Logo className="size-11" />
        {BRAND.name}
      </Link>
      <h1 className="mt-10 text-[44px] leading-[0.96] font-black md:text-[60px]">What OtterBrain stores</h1>
      {SECTIONS.map((s) => (
        <section key={s.title} className="mt-9">
          <h2 className="text-[25px] font-extrabold">{s.title}</h2>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[18px] leading-[28px] text-ink-2 marker:text-accent">
            {s.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
