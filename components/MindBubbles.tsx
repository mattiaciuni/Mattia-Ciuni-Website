"use client";

import { useEffect, useRef } from "react";

/**
 * Floating bubbles (text mode).
 *
 * Independent bubbles anchored bottom-right: no panel, no header, no outer
 * background, no blur, no second composer. The site stays visible between them.
 * Each bubble carries its own contrast so the page behind cannot interfere.
 */

export type BubbleMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  sources?: { title: string; url: string; passage?: string }[];
  /** Still arriving: show the streaming caret. */
  streaming?: boolean;
};

interface MindBubblesProps {
  messages: BubbleMessage[];
  onCite: (url: string, passage?: string) => void;
  onCopy: (text: string) => void;
  onListen: (message: BubbleMessage) => void;
  onRegenerate: (message: BubbleMessage) => void;
  speakingId: string | null;
  onStopSpeaking: () => void;
  onDismiss: (id: string) => void;
  hidden: boolean;
}

/** Square microdot texture in Heaven Blue (Deep at low opacity): no circles, no grid lines. */
const DOT_TEXTURE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='6'%3E%3Crect x='1' y='1' width='2' height='2' fill='%230877D8' fill-opacity='0.12'/%3E%3C/svg%3E\")";

export default function MindBubbles({
  messages,
  onCite,
  onCopy,
  onListen,
  onRegenerate,
  speakingId,
  onStopSpeaking,
  onDismiss,
  hidden,
}: MindBubblesProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  // Autoscroll only when the visitor is already reading the newest message:
  // reviewing older messages must not be yanked away.
  useEffect(() => {
    const el = listRef.current;
    if (!el || !nearBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, messages[messages.length - 1]?.text]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  if (hidden || !messages.length) return null;

  return (
    <div
      ref={listRef}
      onScroll={onScroll}
      data-mind-bubbles=""
      className="pointer-events-none fixed bottom-[max(20px,env(safe-area-inset-bottom))] right-[max(20px,env(safe-area-inset-right))] z-30 flex max-h-[min(46vh,460px)] w-[min(360px,calc(100vw-1.5rem))] flex-col gap-2 overflow-y-auto overscroll-contain pr-0.5"
      style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      aria-live="polite"
    >
      {messages.slice(-6).map((message) => {
        const isUser = message.role === "user";
        return (
          <div
            key={message.id}
            className={`flex ${isUser ? "justify-end" : "justify-start"} motion-safe:animate-[mind-bubble-in_240ms_ease-out_1]`}
          >
            {isUser ? (
              <p className="max-w-[86%] rounded-2xl rounded-br-md border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))] px-3 py-1.5 font-pixel text-[13px] leading-relaxed text-[rgb(var(--tc-gray-1200))]">
                {message.text}
              </p>
            ) : (
              <div className="pointer-events-auto max-w-[92%] rounded-2xl rounded-bl-md px-3 py-2 font-pixel text-[13px] leading-relaxed text-[rgb(var(--tc-gray-1200))]" style={{ background: "rgba(230,245,255,0.98)", backgroundImage: DOT_TEXTURE, border: "1px solid rgba(105,184,237,0.4)" }}>
                <p className="whitespace-pre-wrap">
                  {message.text}
                  {message.streaming && <span className="ml-0.5 inline-block h-[10px] w-[2px] translate-y-[1px] animate-pulse bg-[#398ED5]" aria-hidden="true" />}
                </p>

                {message.sources?.length ? (
                  <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-[#0877D8]">
                    {message.sources.slice(0, 3).map((source) => (
                      <button
                        key={source.url}
                        type="button"
                        onClick={() => onCite(source.url, source.passage)}
                        className="text-left underline decoration-[#69B8ED] underline-offset-2 transition-colors hover:text-[#398ED5]"
                      >
                        {source.title}
                      </button>
                    ))}
                  </div>
                ) : null}

                {!message.streaming && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 font-pixel text-[10px] text-[rgb(var(--tc-gray-1000))]/70">
                    <button type="button" onClick={() => onCopy(message.text)} className="transition-colors hover:text-[#0877D8]">
                      Copy
                    </button>
                    {speakingId === message.id ? (
                      <button type="button" onClick={onStopSpeaking} className="transition-colors hover:text-[#0877D8]">
                        Stop
                      </button>
                    ) : (
                      <button type="button" onClick={() => onListen(message)} className="transition-colors hover:text-[#0877D8]">
                        Listen
                      </button>
                    )}
                    <button type="button" onClick={() => onRegenerate(message)} className="transition-colors hover:text-[#0877D8]">
                      Regenerate
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismiss(message.id)}
                      aria-label="Dismiss this answer"
                      className="ml-auto transition-colors hover:text-[#0877D8]"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
