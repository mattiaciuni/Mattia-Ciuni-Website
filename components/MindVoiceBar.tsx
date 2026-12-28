"use client";

import type { ComposerStatus } from "@/components/MindComposer";

/**
 * The voice control surface.
 *
 * One compact opaque strip under the brain while a call is active: the live
 * transcript, the sentence currently being spoken, a quiet status line, one
 * action to switch to text and one to end the call. No chat bubbles, no scroll.
 */

export type VoicePrep = { ready: boolean; ratio?: number; engine: "neural" | "system"; needsConsent: boolean };

interface MindVoiceBarProps {
  status: ComposerStatus;
  humanTranscript: string;
  humanFinal: boolean;
  spokenSentence: string;
  prep: VoicePrep;
  onAcceptDownload: () => void;
  onUseSystemVoice: () => void;
  onTypeInstead: () => void;
  onEnd: () => void;
  onStop: () => void;
}

const STATUS: Partial<Record<ComposerStatus, string>> = {
  listening: "Listening",
  transcribing: "Transcribing",
  thinking: "Thinking",
  generating: "Answering",
  speaking: "Speaking",
  interrupted: "Interrupted",
  preparing: "Preparing",
};

export default function MindVoiceBar(props: MindVoiceBarProps) {
  const { status, humanTranscript, humanFinal, spokenSentence, prep, onAcceptDownload, onUseSystemVoice, onTypeInstead, onEnd, onStop } = props;
  const label = STATUS[status] ?? "";
  const transcript = humanTranscript.trim();
  const busy = status === "thinking" || status === "generating" || status === "transcribing";

  return (
    <div
      data-mind-voice=""
      className="pointer-events-auto mt-2 flex w-[min(400px,calc(100vw-1.5rem))] flex-col gap-1.5 rounded-[20px] border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))] px-3 py-2"
      aria-live="polite"
    >
      {prep.needsConsent ? (
        <div className="flex flex-col gap-1 text-[12px] leading-snug text-[rgb(var(--tc-gray-1200))]">
          <p>Natural voice needs a one-time 90 MB download, done on this device.</p>
          <div className="flex items-center gap-3 text-[11px]">
            <button type="button" onClick={onAcceptDownload} className="rounded-full bg-[#398ED5] px-2.5 py-[3px] font-medium text-white transition-opacity hover:opacity-85">
              Download voice
            </button>
            <button type="button" onClick={onUseSystemVoice} className="underline decoration-dotted underline-offset-2 text-[rgb(var(--tc-gray-1000))] hover:text-[#398ED5]">
              Use system voice
            </button>
            <button type="button" onClick={onTypeInstead} className="underline decoration-dotted underline-offset-2 text-[rgb(var(--tc-gray-1000))] hover:text-[#398ED5]">
              Type instead
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="min-h-[20px]">
            {spokenSentence ? (
              <p className="truncate text-[13px] leading-snug text-[#398ED5]">{spokenSentence}</p>
            ) : transcript ? (
              <p className={`truncate text-[13px] leading-snug ${humanFinal ? "text-[rgb(var(--tc-gray-1200))]" : "text-[rgb(var(--tc-gray-1000))]/70"}`}>
                {transcript}
                {!humanFinal && <span className="ml-0.5 text-[#69B8ED]">…</span>}
              </p>
            ) : (
              <p className="truncate text-[13px] leading-snug text-[rgb(var(--tc-gray-1000))]/60">
                {status === "listening" ? "Listening…" : label ? `${label}…` : "Speak whenever you are ready"}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[rgb(var(--tc-gray-1000))]/75">
            {label && <span>{prep.ratio != null && status === "preparing" ? `Preparing ${Math.round(prep.ratio)}%` : `${label}…`}</span>}
            {prep.engine === "system" && <span title="Italian neural voice is not available offline; the browser voice is used">system voice</span>}
            <span className="ml-auto flex items-center gap-2">
              {busy && (
                <button type="button" onClick={onStop} className="underline decoration-dotted underline-offset-2 hover:text-[#398ED5]">
                  Stop
                </button>
              )}
              <button
                type="button"
                onClick={onTypeInstead}
                aria-label="Type instead"
                title="Type instead"
                className="flex h-6 w-6 items-center justify-center rounded-full text-[rgb(var(--tc-gray-1000))] transition-colors hover:text-[#398ED5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="3" />
                  <path d="M6 10h1M10 10h1M14 10h1M18 10h1M7 14h10" />
                </svg>
              </button>
              <button
                type="button"
                onClick={onEnd}
                aria-label="End the call"
                className="rounded-full bg-[#0877D8] px-2.5 py-[3px] text-[11px] font-medium text-white transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
              >
                End
              </button>
            </span>
          </div>
        </>
      )}
    </div>
  );
}
