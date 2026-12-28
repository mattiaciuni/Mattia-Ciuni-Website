"use client";

import { FormEvent, useEffect, useRef } from "react";

/**
 * The compact composer (Delphi reference): one row, 340–420 × 42–48 px on
 * desktop, opaque surface, rounded, no nested focus ring on the input.
 *
 * In voice mode the same element becomes the live transcript: partial human
 * words in neutral text, the current spoken sentence in Heaven Blue. There is
 * never a second composer or a separate subtitle panel.
 */

export type ComposerStatus = "idle" | "listening" | "transcribing" | "thinking" | "generating" | "speaking" | "interrupted" | "preparing";

export type ComposerAttachment = {
  id: string;
  name: string;
  size: number;
  state: "reading" | "ready" | "error";
  error?: string;
};

interface MindComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  status: ComposerStatus;
  /** Live transcript of the visitor's speech (partial or final). */
  humanTranscript?: string;
  humanFinal?: boolean;
  /** The sentence currently being spoken by the Mind. */
  spokenSentence?: string;
  callActive: boolean;
  attachments: ComposerAttachment[];
  /** Voice and text share one surface; only the input modality differs. */
  textMode?: boolean;
  /** Switch the shared surface from voice to typing. */
  onType?: () => void;
  /** End the session and return to the resting brain. */
  onEnd?: () => void;
  onAttach: (files: FileList) => void;
  onRemoveAttachment: (id: string) => void;
  onStartVoice: () => void;
  onStartCall: () => void;
  onStop: () => void;
  onEndCall: () => void;
  onStopSpeaking: () => void;
  onDismissAttachments: () => void;
}

function sizeLabel(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const STATUS_LABEL: Record<ComposerStatus, string> = {
  idle: "",
  listening: "Listening",
  transcribing: "Transcribing",
  thinking: "Thinking",
  generating: "Answering",
  speaking: "Speaking",
  interrupted: "Interrupted",
  preparing: "Preparing",
};

export default function MindComposer(props: MindComposerProps) {
  const {
    value,
    onChange,
    onSubmit,
    status,
    humanTranscript,
    humanFinal,
    spokenSentence,
    callActive,
    textMode = false,
    onType,
    onEnd,
    attachments,

    onAttach,
    onRemoveAttachment,
    onStartVoice,
    onStartCall,
    onStop,
    onEndCall,
    onStopSpeaking,
    onDismissAttachments,
  } = props;

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Natural multiline expansion, capped so the composer never becomes a panel.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(96, Math.max(24, el.scrollHeight))}px`;
  }, [value]);

  const voiceMode = !textMode;
  const busy = status === "thinking" || status === "generating" || status === "transcribing";
  const canSend = value.trim().length > 0 && !busy;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) onSubmit();
  };

  const label = STATUS_LABEL[status];
  const transcript = humanTranscript?.trim() ?? "";

  return (
    <div data-mind-surface="" className="pointer-events-auto mt-2 flex w-[min(420px,calc(100vw-1.5rem))] flex-col items-center gap-1.5">
      {attachments.length > 0 && (
        <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
          {attachments.map((attachment) => (
            <span
              key={attachment.id}
              className="flex max-w-[200px] items-center gap-1.5 rounded-full border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))] px-2 py-0.5 text-[11px] text-[rgb(var(--tc-gray-1000))]"
            >
              <span className="truncate">{attachment.name}</span>
              <span className={attachment.state === "error" ? "text-red-500" : "text-[#398ED5]"}>
                {attachment.state === "reading" ? "Reading…" : attachment.state === "error" ? (attachment.error ?? "Failed") : sizeLabel(attachment.size)}
              </span>
              <button
                type="button"
                onClick={() => onRemoveAttachment(attachment.id)}
                aria-label={`Remove ${attachment.name}`}
                className="text-[13px] leading-none text-[rgb(var(--tc-gray-1000))]/60 transition-colors hover:text-[#398ED5]"
              >
                ×
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onDismissAttachments}
            className="text-[10px] text-[rgb(var(--tc-gray-1000))]/60 underline decoration-dotted underline-offset-2 hover:text-[#398ED5]"
          >
            clear
          </button>
        </div>
      )}

      <form
        onSubmit={submit}
        className="relative flex w-full items-end gap-1 rounded-[22px] border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))] px-2 py-1.5 transition-colors duration-200 focus-within:border-[#69B8ED]"
        style={{ minHeight: 48 }}
      >
        {/* Attachment */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Attach a file"
          title="Attach a file"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[rgb(var(--tc-gray-1000))] transition-colors duration-200 hover:text-[#398ED5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          multiple
          accept=".txt,.md,.csv,.json,.pdf,.docx,.xlsx,.pptx"
          onChange={(event) => {
            if (event.target.files?.length) onAttach(event.target.files);
            event.target.value = "";
          }}
        />

        {/* The one primary input: transparent, no outline, no inner ring. */}
        {voiceMode ? (
          <div className="min-w-0 flex-1 px-1 py-[3px]" aria-live="polite">
            {spokenSentence ? (
              <p className="truncate font-pixel text-[13px] leading-snug text-[#398ED5]">{spokenSentence}</p>
            ) : transcript ? (
              <p className={`truncate font-pixel text-[13px] leading-snug ${humanFinal ? "text-[rgb(var(--tc-gray-1200))]" : "text-[rgb(var(--tc-gray-1000))]/70"}`}>
                {transcript}
                {!humanFinal && <span className="ml-0.5 text-[#69B8ED]">…</span>}
              </p>
            ) : (
              <p className="truncate font-pixel text-[13px] leading-snug text-[rgb(var(--tc-gray-1000))]/60">
                {status === "listening" ? "Listening…" : label ? `${label}…` : "Ask Mattia anything…"}
              </p>
            )}
          </div>
        ) : (
          <>
            <label htmlFor="mind-input" className="sr-only">
              Ask the Living Mind about this page
            </label>
            {!value && (
              <span aria-hidden="true" className="pointer-events-none absolute left-10 top-1/2 -translate-y-1/2 font-pixel text-[13px] text-[rgb(var(--tc-gray-1000))]/45">
                Ask Mattia anything…
              </span>
            )}
            <textarea
              id="mind-input"
              ref={inputRef}
              rows={1}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  if (canSend) onSubmit();
                }
              }}
              placeholder=""
              autoComplete="off"
              disabled={busy}
              className="min-w-0 flex-1 resize-none appearance-none border-0 bg-transparent px-1 py-[3px] font-pixel text-[13px] leading-[1.45] text-[rgb(var(--tc-gray-1200))] shadow-none outline-none placeholder:text-[rgb(var(--tc-gray-1000))]/55 focus:border-0 focus:outline-none focus:ring-0 focus-visible:outline-none"
              style={{ outline: "none", boxShadow: "none", border: "none", background: "transparent" }}
            />
          </>
        )}

        {/* Primary action: voice when empty, send when typed, stop when working. */}
        {status === "speaking" ? (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="flex h-7 shrink-0 items-center rounded-full bg-[#398ED5] px-2.5 text-[11px] font-medium text-white transition-opacity duration-200 hover:opacity-85"
          >
            Interrupt
          </button>
        ) : busy ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop"
            title="Stop"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#398ED5] text-white transition-opacity duration-200 hover:opacity-85"
          >
            <span className="block h-[9px] w-[9px] rounded-[1px] bg-white" />
          </button>
        ) : voiceMode ? (
          <>
            <button
              type="button"
              onClick={onType}
              aria-label="Type instead"
              title="Type instead"
              className="flex h-7 shrink-0 items-center rounded-full px-2 text-[11px] text-[rgb(var(--tc-gray-1000))] transition-colors duration-200 hover:text-[#398ED5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
            >
              Type
            </button>
            <button
              type="button"
              onClick={onEnd}
              aria-label={callActive ? "End the call" : "Close the Mind"}
              className="flex h-7 shrink-0 items-center justify-center rounded-full bg-[#0877D8] px-2.5 text-[11px] font-medium text-white transition-opacity duration-200 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
            >
              {callActive ? "End" : "Close"}
            </button>
          </>
        ) : value.trim() ? (
          <button
            type="submit"
            aria-label="Send"
            title="Send"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#398ED5] text-[13px] text-white transition-opacity duration-200 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
          >
            ↑
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onStartVoice}
              aria-label="Ask by voice"
              title="Ask by voice"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[rgb(var(--tc-gray-1000))] transition-colors duration-200 hover:text-[#398ED5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            </button>
            <button
              type="button"
              onClick={callActive ? onEndCall : onStartCall}
              aria-label={callActive ? "End the call" : "Start a hands-free call"}
              title={callActive ? "End call" : "Hands-free call"}
              className={`flex h-7 shrink-0 items-center justify-center rounded-full px-2 text-[11px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED] ${
                callActive ? "bg-[#0877D8] text-white" : "text-[rgb(var(--tc-gray-1000))] hover:text-[#398ED5]"
              }`}
            >
              {callActive ? "End" : "Call"}
            </button>
          </>
        )}
      </form>

      {/* Status is a single quiet line, never a dashboard. */}
      {label && (
        <div className="flex items-center gap-2 text-[11px] text-[rgb(var(--tc-gray-1000))]/75" aria-live="polite">
          <span>{label}…</span>
          {(status === "thinking" || status === "generating" || status === "listening") && (
            <button type="button" onClick={onStop} className="underline decoration-dotted underline-offset-2 hover:text-[#398ED5]">
              Stop
            </button>
          )}
          {callActive && (
            <button type="button" onClick={onEndCall} className="underline decoration-dotted underline-offset-2 hover:text-[#398ED5]">
              End call
            </button>
          )}
        </div>
      )}
    </div>
  );
}
