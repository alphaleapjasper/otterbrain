import type { Badge, BadgeTone } from "@/lib/game/badges";
import { Prop, type PropName } from "../ui/prop";

/** Which 3D icon stands for each badge's idea. */
const ART: Record<string, PropName> = {
  waves: "map", footprints: "paw", sailboat: "map", target: "target", crosshair: "target", flame: "flame", "flame-kindling": "flame", rocket: "rocket",
  hash: "abacus", "search-check": "lens", camera: "camera", trophy: "trophy", calculator: "abacus", "flask-conical": "flask", "book-a": "book",
  star: "star", "heart-handshake": "heart", medal: "medal", "file-check": "papers", award: "medal", fish: "fish",
};

const TONES: Record<BadgeTone, string> = {
  xp: "var(--sun-soft)", flame: "var(--flame-soft)", accent: "var(--accent-soft)", shell: "var(--shell-soft)", sky: "var(--sky-soft)",
  maths: "var(--maths-soft)", science: "var(--science-soft)", english: "var(--english-soft)",
};

interface BadgeMedalProps {
  badge: Badge;
  earned: boolean;
  size?: number;
}

/** A badge: its 3D icon on a coloured disc, greyed out until it is earned. */
export function BadgeMedal({ badge, earned, size = 72 }: BadgeMedalProps) {
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size, background: earned ? TONES[badge.tone] : "var(--raised)" }}>
      <Prop name={ART[badge.icon] ?? "medal"} dim={!earned} className="size-[74%]" />
    </span>
  );
}
