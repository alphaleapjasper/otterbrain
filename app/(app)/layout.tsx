import { GameSync } from "@/components/game/game-sync";
import { NavShell } from "@/components/nav-shell";
import { isConfigured } from "@/lib/env";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <NavShell>
      {isConfigured() && <GameSync />}
      {children}
    </NavShell>
  );
}
