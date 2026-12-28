"use client";

import { useCallback } from "react";
import Link from "next/link";
import BrainEntity from "@/components/BrainEntity";

export default function AnnouncementPill() {
  const openMind = useCallback(() => {
    const w = window as unknown as { __mindActivate?: () => void };
    if (typeof w.__mindActivate === "function") {
      w.__mindActivate();
    } else {
      window.dispatchEvent(new CustomEvent("mind:open"));
    }
  }, []);

  return (
    <div
      className="fixed z-[60] top-[max(12px,env(safe-area-inset-top))] right-[max(12px,env(safe-area-inset-right))] md:top-[max(24px,env(safe-area-inset-top))] md:right-[max(24px,env(safe-area-inset-right))]"
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-[#69B8ED]/25 bg-white/65 px-3 py-1.5 shadow-sm backdrop-blur-md dark:bg-black/40 sm:text-[13px]">
        <button
          type="button"
          onClick={openMind}
          aria-label="Open the Living Mind"
          title="Open the Living Mind"
          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED]"
        >
          <BrainEntity size={16} state="idle" />
        </button>
        <Link
          href="/work/tominds"
          className="group inline-flex items-center gap-2 text-[12px] leading-none text-[#0877D8] dark:text-[#69B8ED]"
        >
          <span className="whitespace-nowrap">Building the next era of human intelligence.</span>
          <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">
            →
          </span>
        </Link>
      </div>
    </div>
  );
}
