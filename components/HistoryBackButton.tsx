"use client";

import { useRouter } from "next/navigation";

type HistoryBackButtonProps = {
  fallbackHref?: string;
  fallbackLabel?: string;
  className?: string;
};

export function HistoryBackButton({
  fallbackHref = "/",
  fallbackLabel = "Go back",
  className = "",
}: HistoryBackButtonProps) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={fallbackLabel}
      className={`flex h-9 w-9 items-center justify-center rounded-full bg-[#E6F5FF] text-[#0877D8] transition-colors hover:bg-[#D7ECFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED] dark:bg-[#69B8ED]/15 dark:text-[#69B8ED] ${className}`}
    >
      <span aria-hidden="true" className="font-pixel text-[13px] leading-none">←</span>
    </button>
  );
}
