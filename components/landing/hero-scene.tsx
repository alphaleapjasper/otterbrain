import { Otter } from "../otter/otter";

/** The river through the neighbourhood, in three layers so the train can pass behind the trees. */
function Layer({ name, className = "" }: { name: "back" | "train" | "front"; className?: string }) {
  return (
    <span className={`absolute inset-0 ${className}`}>
      {(["", "-night"] as const).map((time) => (
        // eslint-disable-next-line @next/next/no-img-element -- pre-sized art
        <img key={time} src={`/art/hero/hero-${name}${time}.webp`} alt="" width={2800} height={1213} loading="lazy" fetchPriority={name === "back" ? "high" : "auto"} draggable={false} className={`absolute inset-0 size-full select-none ${time ? "hidden dark:block" : "dark:hidden"}`} />
      ))}
    </span>
  );
}

interface HeroSceneProps {
  /** Kaki beside the river on phones; on wider screens he waves from behind the skyline. */
  kaki?: boolean;
}

export function HeroScene({ kaki = true }: HeroSceneProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0" aria-hidden>
      {kaki && (
        <div className="absolute right-[5%] bottom-[61%] hidden w-[clamp(420px,45vw,860px)] md:block">
          <picture className="contents">
            <source media="(prefers-reduced-motion: no-preference)" srcSet="/art/kaki/peek-loop.webp" />
            { }
            <img src="/art/kaki/peek.webp" alt="" width={900} height={900} loading="lazy" fetchPriority="high" className="w-full select-none dark:brightness-[.72]" />
          </picture>
        </div>
      )}
      <div className="overflow-x-clip">
        <div className="relative left-1/2 aspect-[2800/1213] w-[max(100%,1080px)] -translate-x-1/2">
          <Layer name="back" />
          <Layer name="train" className="train-pass" />
          <Layer name="front" />
        </div>
      </div>
      {kaki && (
        <div className="absolute bottom-[-2%] left-1/2 w-[250px] -translate-x-1/2 md:hidden">
          <Otter pose="wave" className="w-full dark:brightness-75" />
        </div>
      )}
    </div>
  );
}
