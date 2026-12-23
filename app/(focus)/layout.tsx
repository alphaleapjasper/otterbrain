import { GameSync } from "@/components/game/game-sync";
import { isConfigured } from "@/lib/env";

/** Full-screen flows with no navigation, such as working on a paper. */
export default function FocusLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh">
      {isConfigured() && <GameSync />}
      {children}
    </div>
  );
}
