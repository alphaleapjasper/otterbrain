import type { OtterAccessory } from "@/lib/game/closet";

/**
 * Kaki the otter, rendered from the 3D model in scripts/art. Each pose is a still picture;
 * some also have a short loop. Outfits come in the poses listed in DRESSED.
 */
export type OtterPose = "wave" | "think" | "cheer" | "oops" | "sleep" | "proud" | "mark" | "teach" | "trophy" | "swim";
export type { OtterAccessory };

const DRESSED: ReadonlySet<OtterPose> = new Set(["wave", "swim", "cheer", "proud", "think"]);
const LOOPS: ReadonlySet<OtterPose> = new Set(["wave", "swim", "cheer", "think", "mark", "sleep"]);

interface OtterProps {
  pose?: OtterPose;
  accessory?: OtterAccessory;
  className?: string;
  /** When set, the otter is announced to screen readers with this label. */
  label?: string;
  /** Turn off motion, e.g. for small pictures in a list. */
  still?: boolean;
  /** Load straight away: for pictures at the top of a page. */
  priority?: boolean;
}

export function Otter({ pose = "wave", accessory = "none", className = "", label, still = false, priority = false }: OtterProps) {
  const dressed = accessory !== "none" && DRESSED.has(pose);
  const name = dressed ? `${pose}-${accessory}` : pose;
  const loop = !still && !dressed && LOOPS.has(pose);
  const idle = still || loop ? "" : pose === "swim" ? "kaki-bob" : "kaki-breathe";
  return (
    <picture className="contents">
      {loop && <source media="(prefers-reduced-motion: no-preference)" srcSet={`/art/kaki/${pose}-loop.webp`} />}
      { }
      <img
        src={`/art/kaki/${name}.webp`}
        srcSet={loop ? undefined : `/art/kaki/s/${name}.webp 300w, /art/kaki/${name}.webp 720w`}
        sizes={loop ? undefined : "200px"}
        alt={label ?? ""}
        width={720}
        height={720}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        draggable={false}
        className={`object-contain select-none ${idle} ${className}`}
      />
    </picture>
  );
}

/** Just his face: chat bubbles, the profile button and the logo. */
export function OtterFace({ accessory = "none", className = "" }: { accessory?: OtterAccessory; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- art is already sized and compressed
    <img src={`/art/kaki/head${accessory === "none" ? "" : `-${accessory}`}.webp`} alt="" width={384} height={384} draggable={false} className={`object-contain select-none ${className}`} />
  );
}
