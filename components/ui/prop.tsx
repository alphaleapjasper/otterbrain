/** The 3D icon set, rendered by scripts/art/props.mjs. */
export type PropName =
  | "abacus" | "bolt" | "book" | "bulb" | "camera" | "chart" | "chat" | "fish" | "fish-blue" | "fish-green" | "flame" | "flask" | "freeze" | "gift"
  | "heart" | "lens" | "lock" | "map" | "medal" | "papers" | "paw" | "pencil" | "rocket" | "shell" | "star" | "target" | "timer" | "trophy";

interface PropProps {
  name: PropName;
  className?: string;
  /** Greyed out: an unlit streak, a badge not earned yet. */
  dim?: boolean;
}

export function Prop({ name, className = "size-8", dim = false }: PropProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small, already compressed art
    <img
      src={`/art/props/${name}.webp`}
      alt=""
      width={256}
      height={256}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`shrink-0 object-contain select-none ${dim ? "opacity-45 grayscale" : ""} ${className}`}
    />
  );
}
