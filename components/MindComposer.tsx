"use client";

import { FormEvent, useEffect, useRef } from "react";

/**
 * The compact composer (Delphi reference): one row, 340–420 × 48 px on
 * desktop, opaque surface, rounded, no nested focus ring on the input.
 *
 * Voice and text share one surface. In voice mode the same element becomes
 * the live transcript: partial human words in neutral text, the current
 * spoken sentence in Heaven Blue. There is never a second composer or a
 * separate subtitle panel, and the current state is shown once.
 */

export type ComposerStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "transcribing"
  | "thinking"
  | "speaking"
  | "error";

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
  /** Detail for the single status line when `status` is `error`. */
  errorMessage?: string;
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

const STATUS_COPY: Record<Exclude<ComposerStatus, "idle">, string> = {
  connecting: "Connecting…",
  listening: "Listening…",
  transcribing: "Transcribing…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  error: "Voice unavailable",
};

const ACTIVE_STATUSES = new Set<ComposerStatus>(["connecting", "listening", "transcribing", "thinking"]);

const baseButton =
  "shrink-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED] focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--tc-preview-bg))] disabled:pointer-events-none disabled:opacity-50";
const iconButton = `${baseButton} flex h-8 w-8 items-center justify-center rounded-full`;
const pillButton = `${baseButton} flex h-8 items-center justify-center rounded-full px-3 text-[12px] font-medium leading-none`;
const ghostButton = `${iconButton} text-[rgb(var(--tc-gray-1000))] hover:bg-[#69B8ED]/10 hover:text-[#398ED5]`;
const ghostPill = `${pillButton} text-[rgb(var(--tc-gray-1000))] hover:bg-[#69B8ED]/10 hover:text-[#398ED5]`;
const primaryPill = `${pillButton} bg-[#0877D8] text-white hover:bg-[#398ED5]`;
const activeIcon = `${iconButton} bg-[#398ED5] text-white hover:bg-[#0877D8]`;

function sizeLabel(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MindComposer(props: MindComposerProps) {
  const {
    value,
    onChange,
    onSubmit,
    status,
    errorMessage,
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

  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(false);

  const voiceMode = !textMode;
  const busy = ACTIVE_STATUSES.has(status);
  const canSend = value.trim().length > 0 && !busy;

  // Natural multiline expansion, capped so the composer never becomes a panel.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(96, Math.max(20, el.scrollHeight))}px`;
  }, [value, textMode]);

  // Keep keyboard focus inside the composer: move it in when the surface
  // opens or changes modality, and recover it when the focused action is
  // replaced (Stop → End, Send → Call).
  useEffect(() => {
    if (typeof document === "undefined") return;
    const form = formRef.current;
    const active = document.activeElement;
    const inside = !!form && !!active && form.contains(active);
    const firstRender = !mountedRef.current;
    mountedRef.current = true;
    const lostFocus = !active || active === document.body;
    if (!firstRender && !lostFocus) return;
    if (firstRender && inside) return;
    if (voiceMode) {
      form?.querySelector<HTMLElement>("[data-mind-primary]")?.focus({ preventScroll: true });
    } else {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [status, voiceMode]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) onSubmit();
  };

  const transcript = humanTranscript?.trim() ?? "";
  const statusCopy = status === "idle" ? "" : status === "error" ? errorMessage?.trim() || STATUS_COPY.error : STATUS_COPY[status];
  const statusPulse = status === "connecting" || status === "listening" || status === "speaking";

  const micAction = (
    <button
      key="voice"
      type="button"
      onClick={onStartVoice}
      aria-label="Ask by voice"
      title="Ask by voice"
      className={ghostButton}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="23" />
        <line x1="8" y1="23" x2="16" y2="23" />
      </svg>
    </button>
  );

  const leadingAction = (() => {
    if (status === "speaking") return null;
    if (voiceMode) {
      return (
        <button key="type" type="button" onClick={onType} aria-label="Type instead" title="Type instead" className={ghostPill}>
          Type
        </button>
      );
    }
    if (busy || value.trim()) return null;
    return micAction;
  })();

  const centerAction = busy ? (
    <button
      key="stop"
      type="button"
      onClick={onStop}
      aria-label="Stop"
      title="Stop"
      data-mind-primary={voiceMode ? undefined : ""}
      className={`${baseButton} motion-safe:animate-[mind-fade-in_160ms_ease-out_1] flex h-8 w-8 items-center justify-center rounded-full ${
        voiceMode
          ? "border border-[#69B8ED]/50 text-[#398ED5] hover:bg-[#69B8ED]/10"
          : "bg-[#398ED5] text-white hover:bg-[#0877D8]"
      }`}
    >
      <span className="block h-[9px] w-[9px] rounded-[1px] bg-current" />
    </button>
  ) : voiceMode && !callActive && status !== "speaking" ? (
    <span key="retry" className="motion-safe:animate-[mind-fade-in_160ms_ease-out_1]">
      {micAction}
    </span>
  ) : null;

  const primaryAction = (() => {
    if (status === "speaking") {
      return (
        <button
          key="interrupt"
          type="button"
          onClick={onStopSpeaking}
          data-mind-primary=""
          className={`${pillButton} motion-safe:animate-[mind-fade-in_160ms_ease-out_1] bg-[#398ED5] text-white hover:bg-[#0877D8]`}
        >
          Interrupt
        </button>
      );
    }
    if (voiceMode) {
      return (
        <button
          key="end"
          type="button"
          onClick={onEnd}
          aria-label={callActive ? "End the call" : "Close the Mind"}
          data-mind-primary=""
          className={`${callActive ? primaryPill : ghostPill} motion-safe:animate-[mind-fade-in_160ms_ease-out_1]`}
        >
          {callActive ? "End" : "Close"}
        </button>
      );
    }
    if (busy) return null;
    if (value.trim()) {
      return (
        <button
          key="send"
          type="submit"
          aria-label="Send"
          title="Send"
          data-mind-primary=""
          className={`${activeIcon} motion-safe:animate-[mind-fade-in_160ms_ease-out_1]`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      );
    }
    return (
      <button
        key="call"
        type="button"
        onClick={callActive ? onEndCall : onStartCall}
        aria-label={callActive ? "End the call" : "Start a hands-free call"}
        title={callActive ? "End call" : "Hands-free call"}
        data-mind-primary=""
        className={`${callActive ? primaryPill : ghostPill} motion-safe:animate-[mind-fade-in_160ms_ease-out_1]`}
      >
        {callActive ? "End" : "Call"}
      </button>
    );
  })();

  return (
    <div data-mind-surface="" className="pointer-events-auto mt-2 flex w-[min(420px,calc(100vw-1.5rem))] flex-col items-center gap-1.5">
      {attachments.length > 0 && (
        <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
          {attachments.map((attachment) => (
            <span
              key={attachment.id}
              className="flex h-6 max-w-[220px] items-center gap-1.5 rounded-full border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))] pl-2.5 pr-1 text-[11px] leading-none text-[rgb(var(--tc-gray-1000))] motion-safe:animate-[mind-fade-in_160ms_ease-out_1]"
            >
              <span className="truncate">{attachment.name}</span>
              <span className={`shrink-0 ${attachment.state === "error" ? "text-red-500" : "text-[#398ED5]"}`}>
                {attachment.state === "reading" ? "Reading…" : attachment.state === "error" ? (attachment.error ?? "Failed") : sizeLabel(attachment.size)}
              </span>
              <button
                type="button"
                onClick={() => onRemoveAttachment(attachment.id)}
                aria-label={`Remove ${attachment.name}`}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[13px] leading-none text-[rgb(var(--tc-gray-1000))]/60 transition-colors hover:bg-[#69B8ED]/10 hover:text-[#398ED5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED]"
              >
                ×
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onDismissAttachments}
            className="flex h-6 items-center rounded-full px-2 text-[10px] leading-none text-[rgb(var(--tc-gray-1000))]/60 underline decoration-dotted underline-offset-2 transition-colors hover:text-[#398ED5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED]"
          >
            Clear
          </button>
        </div>
      )}

      <form
        ref={formRef}
        onSubmit={submit}
        aria-label="Ask Mattia anything"
        className="relative flex min-h-12 w-full items-center gap-1.5 rounded-[24px] border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))] px-1.5 py-1.5 transition-colors duration-200 focus-within:border-[#69B8ED]"
      >
        {/* Attachment */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Attach a file"
          title="Attach a file"
          className={ghostButton}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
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
          <div className="flex min-h-6 min-w-0 flex-1 items-center py-0.5" aria-live="polite">
            {spokenSentence ? (
              <p className="truncate font-pixel text-[13px] leading-5 text-[#398ED5]">{spokenSentence}</p>
            ) : transcript ? (
              <p className={`truncate font-pixel text-[13px] leading-5 ${humanFinal ? "text-[rgb(var(--tc-gray-1200))]" : "text-[rgb(var(--tc-gray-1000))]/70"}`}>
                {transcript}
                {!humanFinal && <span className="ml-0.5 text-[#69B8ED]">…</span>}
              </p>
            ) : (
              <p className="truncate font-pixel text-[13px] leading-5 text-[rgb(var(--tc-gray-1000))]/55">Ask Mattia anything…</p>
            )}
          </div>
        ) : (
          <>
            <label htmlFor="mind-input" className="sr-only">
              Ask the Living Mind about this page
            </label>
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
              placeholder="Ask Mattia anything…"
              autoComplete="off"
              disabled={busy}
              className="block min-h-6 min-w-0 flex-1 resize-none appearance-none border-0 bg-transparent px-0 py-0.5 font-pixel text-[13px] leading-5 text-[rgb(var(--tc-gray-1200))] shadow-none outline-none placeholder:text-[rgb(var(--tc-gray-1000))]/55 focus:border-0 focus:outline-none focus:ring-0 focus-visible:outline-none disabled:cursor-default"
              style={{ outline: "none", boxShadow: "none", border: "none", background: "transparent" }}
            />
          </>
        )}

        {/* Actions: fixed slot so state changes never shift the input. */}
        <div className="flex h-8 w-[136px] shrink-0 items-center justify-end gap-1" data-mind-actions="">
          {leadingAction}
          {centerAction}
          {primaryAction}
        </div>
      </form>

      {/* Single state indicator: reserved height, so transitions never move the composer. */}
      <div className="flex h-[18px] w-full items-center justify-center" role="status" aria-live="polite" aria-atomic="true">
        {statusCopy ? (
          <span
            className={`flex items-center gap-1.5 text-[11px] leading-none motion-safe:animate-[mind-fade-in_160ms_ease-out_1] ${
              status === "error" ? "text-red-500" : "text-[rgb(var(--tc-gray-1000))]/75"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${status === "error" ? "bg-red-500" : "bg-[#398ED5]"} ${
                statusPulse ? "motion-safe:animate-pulse" : ""
              }`}
            />
            {statusCopy}
          </span>
        ) : null}
      </div>
    </div>
  );
}
