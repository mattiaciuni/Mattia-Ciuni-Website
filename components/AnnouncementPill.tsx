"use client";

import Link from "next/link";
import BrainEntity from "@/components/BrainEntity";

export default function AnnouncementPill() {
  return (
    <div
      className="fixed z-[60] top-[max(12px,env(safe-area-inset-top))] right-[max(12px,env(safe-area-inset-right))] md:top-[max(24px,env(safe-area-inset-top))] md:right-[max(24px,env(safe-area-inset-right))]"
    >
      <Link
        href="/work/tominds"
        className="group inline-flex items-center gap-2 rounded-full border border-[#69B8ED]/25 bg-white/65 px-3 py-1.5 text-[12px] leading-none text-[#0877D8] shadow-sm backdrop-blur-md dark:bg-black/40 dark:text-[#69B8ED] sm:text-[13px]"
        style={{ maxWidth: "calc(100vw - 24px)" }}
      >
        <BrainEntity size={16} state="idle" />
        <span className="whitespace-nowrap">Building the next era of human intelligence.</span>
        <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">
          →
        </span>
      </Link>
    </div>
  );
}