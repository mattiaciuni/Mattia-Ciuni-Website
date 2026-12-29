"use client";

import { useState } from "react";
import { CopyIcon } from "@/components/ui/static-icons";
import { Check } from "./icons";
import { track } from "@/lib/analytics";
import type { Locale } from "@/lib/i18n";
import { articleUi } from "@/lib/article-ui";

export default function CopyPostLink({ locale = "en" }: { locale?: Locale }) {
  const text = articleUi[locale];
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    track("copy_link", { copy_kind: "article", content_kind: "thought" });
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={copied ? text.copied : text.copyLink}
      aria-label={copied ? text.copied : text.copyLink}
      aria-live="polite"
      className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E6F5FF] text-[#0877D8] transition-colors hover:bg-[#D7ECFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED] dark:bg-[#69B8ED]/15 dark:text-[#69B8ED]"
    >
      {copied ? <Check className="h-4 w-4" /> : <CopyIcon size={16} />}
    </button>
  );
}