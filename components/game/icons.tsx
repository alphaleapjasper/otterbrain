import { Prop } from "../ui/prop";

interface IconProps {
  className?: string;
}

/** Shells: what lessons pay and the closet takes. */
export function ShellIcon({ className }: IconProps) {
  return <Prop name="shell" className={className} />;
}

export function FlameIcon({ className, lit = true }: IconProps & { lit?: boolean }) {
  return <Prop name="flame" dim={!lit} className={className} />;
}
