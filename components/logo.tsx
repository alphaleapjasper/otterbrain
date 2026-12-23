import { OtterFace } from "./otter/otter";

/** Kaki's face on a sunny tile: the app mark. */
export function Logo({ className = "size-10" }: { className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden rounded-[30%] bg-sun ${className}`}>
      <OtterFace className="absolute inset-x-[4%] top-[9%] w-[92%]" />
    </span>
  );
}
