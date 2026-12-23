"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-3d is-ghost h-12 px-4 text-[16px]">
      <Printer className="size-5" strokeWidth={2.75} />
      Print or save as PDF
    </button>
  );
}
