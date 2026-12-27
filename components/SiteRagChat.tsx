"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { clearChatMessages, loadChatMessages, saveChatMessages } from "@/lib/chat-storage";
import { processDocument } from "@/lib/document-processor";
import BrainEntity, { type BrainState } from "@/components/BrainEntity";
import MindCursor, { type UnderlineRect } from "@/components/MindCursor";
import { AVAILABLE_MODELS } from "@/lib/model-registry";
import { EnergyVAD } from "@/lib/local-vad";
import { loadKnowledgeIndex, loadEmbeddings, hybridRetrieve, extractiveAnswer, type RagEntry } from "@/lib/local-knowledge";
import { loadLLM, isLLMLoaded, generateText, unloadLLM } from "@/lib/local-llm";
import { loadSTT, isSTTLoaded, transcribeAudio, unloadSTT } from "@/lib/local-stt";
import { clearPassageHighlight, locatePassage, validateTarget } from "@/lib/guided-navigation";

type ChatMessage = import("@/lib/chat-storage").ChatMessage;

/**
 * The Living Mind interaction layer.
 *
 * Idle: a floating brain, nothing else. Every other piece of interface is
 * disclosed only by an intentional action, and collapses again on its own.
 */

type Phase = "idle" | "activated" | "listening" | "speaking" | "guided";

type Attachment = {
  id: string;
  name: string;
  size: number;
  state: "reading" | "ready" | "error";
  progress: number;
  text: string;
  error?: string;
};

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPT = ".txt,.md,.csv,.json,.pdf,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.gif,.webp,.mp3,.wav,.ogg";

function initialPrompts(path: string) {
  if (path.startsWith("/thoughts/")) return ["Summarize this Thought", "Show me related Thoughts"];
  if (path.startsWith("/notes/")) return ["Summarize this Note", "Show me related Notes"];
  if (path.startsWith("/feedback/")) return ["What changed thanks to this feedback?", "Show me the Feedback index"];
  if (path.startsWith("/work/tominds")) return ["What is ToMinds?", "What is the Human Intelligence Economy?"];
  return ["Who is Mattia Ciuni?", "What is ToMinds?", "Show me the latest Notes"];
}

function pageLabel(path: string) {
  if (path === "/") return "Home";
  if (path === "/thoughts") return "Thoughts";
  if (path === "/notes") return "Notes";
  if (path === "/feedback") return "Feedback";
  if (path === "/work/tominds") return "ToMinds";
  if (path === "/about") return "About";
  const tail = path.split("/").filter(Boolean).pop();
  return tail ? tail.replace(/-/g, " ") : "This page";
}

function formatSeconds(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function readFlag(key: string) {
  try {
    return sessionStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function takePendingReveal() {
  try {
    const raw = sessionStorage.getItem("mind-reveal");
    if (!raw) return null;
    sessionStorage.removeItem("mind-reveal");
    const parsed = JSON.parse(raw) as { url: string; passage: string };
    const here = window.location.pathname.replace(/\/$/, "") || "/";
    return parsed.url.replace(/\/$/, "") === here ? parsed.passage : null;
  } catch {
    return null;
  }
}

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SiteRagChat() {
  const router = useRouter();

  // ---- composition state ----
  const [phase, setPhase] = useState<Phase>(() => (readFlag("mind-expanded") ? "activated" : "idle"));
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [path] = useState(() => (typeof window === "undefined" ? "/" : window.location.pathname.replace(/\/$/, "") || "/"));
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [amplitude, setAmplitude] = useState(0);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [voiceNote, setVoiceNote] = useState<{ url: string; seconds: number } | null>(null);
  const [expanded, setExpanded] = useState(() => readFlag("mind-expanded"));
  const [pendingReveal, setPendingReveal] = useState<string | null>(() => takePendingReveal());
  const [showPrivacy, setShowPrivacy] = useState(false);

  // ---- intelligence state (unchanged engine) ----
  const [knowledge, setKnowledge] = useState<RagEntry[]>([]);
  const [embeddings, setEmbeddings] = useState<Awaited<ReturnType<typeof loadEmbeddings>>>(null);
  const [consentLLM, setConsentLLM] = useState(false);
  const [consentSTT, setConsentSTT] = useState(false);
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  const [offlineReady] = useState(() => typeof indexedDB !== "undefined");

  // ---- guidance ----
  const [cursor, setCursor] = useState<{ x: number; y: number; visible: boolean }>({ x: 0, y: 0, visible: false });
  const [underline, setUnderline] = useState<UnderlineRect[]>([]);
  const passageRef = useRef<string>("");
  const askRef = useRef<(value: string) => void>(() => undefined);

  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  const vadRef = useRef<EnergyVAD | null>(null);
  const speakRafRef = useRef(0);
  const recordStartRef = useRef(0);

  // ---- lifecycle: load local knowledge, restore conversation ----
  useEffect(() => {
    void loadChatMessages().then((saved) => {
      if (saved.length) setMessages(saved);
    });
    loadKnowledgeIndex()
      .then((entries) => setKnowledge(entries))
      .catch(() => setKnowledge([]));
    loadEmbeddings().then((e) => setEmbeddings(e)).catch(() => undefined);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (messages.length) void saveChatMessages(messages);
  }, [messages]);

  useEffect(() => {
    try {
      sessionStorage.setItem("mind-expanded", String(expanded));
    } catch {
      /* ignore */
    }
  }, [expanded]);

  // Cleans up audio resources on unmount.
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      cancelAnimationFrame(speakRafRef.current);
      audioCtxRef.current?.close().catch(() => undefined);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
    };
  }, []);

  const prompts = useMemo(() => initialPrompts(path), [path]);
  const readyAttachments = useMemo(() => attachments.filter((a) => a.state === "ready"), [attachments]);
  const readingAttachment = useMemo(() => attachments.some((a) => a.state === "reading"), [attachments]);

  // ---- brain state derives from real activity, never from a timer ----
  const brainState: BrainState = recording
    ? "listening"
    : busy
      ? "thinking"
      : speaking
        ? "speaking"
        : readingAttachment
          ? "reading"
          : cursor.visible
            ? "navigating"
            : expanded
              ? "active"
              : hovered
                ? "hover"
                : online
                  ? "idle"
                  : "offline";

  // =====================================================================
  // Guidance
  // =====================================================================

  const clearGuidance = useCallback(() => {
    setCursor((c) => ({ ...c, visible: false }));
    setUnderline([]);
    clearPassageHighlight();
    passageRef.current = "";
  }, []);

  function guideToPassage(passage: string) {
    const found = locatePassage(passage);
    if (!found) return false;
    passageRef.current = passage;
    setUnderline(found.rects);
    setCursor({ x: found.anchor.x, y: found.anchor.y, visible: true });
    const first = found.rects[0];
    const target = first.y + window.scrollY - window.innerHeight * 0.35;
    window.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
    setPhase("guided");
    return true;
  }

  function guideToSource(url: string, passage?: string) {
    const known = knowledge.map((entry) => entry.url);
    const target = validateTarget(url, known);
    if (!target) return;
    const normalize = (value: string) => value.replace(/\/+$/, "") || "/";
    const here = normalize(window.location.pathname);
    if (normalize(target.split("?")[0].split("#")[0]) === here) {
      if (passage) guideToPassage(passage);
      return;
    }
    if (passage) {
      try {
        sessionStorage.setItem("mind-reveal", JSON.stringify({ url: target, passage }));
      } catch {
        /* ignore */
      }
    }
    setExpanded(false);
    setPhase("idle");
    router.push(target);
  }

  // Resume a guided passage that was requested before a page change.
  useEffect(() => {
    if (!pendingReveal) return;
    const timer = window.setTimeout(() => {
      guideToPassage(pendingReveal);
      setPendingReveal(null);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [pendingReveal]);

  // Keep the underline aligned while the visitor scrolls during guidance.
  useEffect(() => {
    if (!underline.length || !passageRef.current) return;
    const onScroll = () => {
      const found = locatePassage(passageRef.current);
      if (found) {
        setUnderline(found.rects);
        setCursor({ x: found.anchor.x, y: found.anchor.y, visible: true });
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [underline.length]);

  // =====================================================================
  // Voice
  // =====================================================================

  function stopMicMeter() {
    cancelAnimationFrame(rafRef.current);
    setAmplitude(0);
  }

  const startRecording = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    // Speech recognition loads on first voice use, never before.
    if (!isSTTLoaded() && !consentSTT) {
      setConsentSTT(true);
      void loadSTT();
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return;
    }
    streamRef.current = stream;
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser);
    audioCtxRef.current = ctx;

    const buffer = new Uint8Array(analyser.frequencyBinCount);
    let lastPush = 0;
    const meter = (now: number) => {
      rafRef.current = requestAnimationFrame(meter);
      analyser.getByteFrequencyData(buffer);
      let sum = 0;
      for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i];
      const rms = Math.sqrt(sum / buffer.length) / 255;
      if (now - lastPush > 45) {
        lastPush = now;
        setAmplitude(Math.min(1, rms * 2.4));
      }
    };
    rafRef.current = requestAnimationFrame(meter);

    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recordStartRef.current = Date.now();
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = async () => {
      stopMicMeter();
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      audioCtxRef.current?.close().catch(() => undefined);
      audioCtxRef.current = null;
      setRecording(false);
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      const seconds = (Date.now() - recordStartRef.current) / 1000;
      const url = URL.createObjectURL(blob);
      setVoiceNote({ url, seconds });
      if (!isSTTLoaded()) {
        await loadSTT().catch(() => false);
      }
      const text = isSTTLoaded() ? await transcribeAudio(blob).catch(() => "") : "";
      if (text.trim()) {
        setQuestion(text.trim());
        askRef.current(text.trim());
      }
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
    setPhase("activated");
    setExpanded(true);
  }, [consentSTT]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  }, []);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    cancelAnimationFrame(speakRafRef.current);
    setSpeaking(false);
    setAmplitude(0);
    setPhase("activated");
  }, []);

  /**
   * Speaks an answer and exposes a real (event-driven) level so the dots move
   * with the words that are actually being pronounced.
   */
  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.slice(0, 1200));
      utterance.lang = "en-US";
      let level = 0;
      const decay = () => {
        level *= 0.92;
        setAmplitude(level);
        if (level > 0.01) speakRafRef.current = requestAnimationFrame(decay);
        else setAmplitude(0);
      };
      utterance.onboundary = () => {
        level = 0.6 + Math.random() * 0.35;
        setAmplitude(level);
        cancelAnimationFrame(speakRafRef.current);
        speakRafRef.current = requestAnimationFrame(decay);
      };
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => {
        setSpeaking(false);
        cancelAnimationFrame(speakRafRef.current);
        setAmplitude(0);
      };
      utterance.onerror = () => {
        setSpeaking(false);
        setAmplitude(0);
      };
      window.speechSynthesis.speak(utterance);
    },
    [],
  );

  // Barge-in: a real microphone level cancels the voice as soon as the visitor speaks.
  const speakWithBargeIn = useCallback(
    async (text: string) => {
      if (!("speechSynthesis" in window)) return;
      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        speak(text);
        return;
      }
      const vad = new EnergyVAD(0.02, (isSpeaking) => {
        if (!isSpeaking) return;
        vad.stop();
        stream?.getTracks().forEach((track) => track.stop());
        stopSpeaking();
      });
      vadRef.current = vad;
      await vad.start(stream).catch(() => undefined);
      speak(text);
      const timer = window.setInterval(() => {
        if (!window.speechSynthesis.speaking) {
          window.clearInterval(timer);
          vad.stop();
          stream?.getTracks().forEach((track) => track.stop());
        }
      }, 300);
    },
    [speak, stopSpeaking],
  );

  // =====================================================================
  // Attachments
  // =====================================================================

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, 4);
    for (const file of list) {
      const id = `${file.name}-${file.size}-${Date.now()}`;
      if (file.size > MAX_FILE_BYTES) {
        setAttachments((current) => [
          ...current,
          { id, name: file.name, size: file.size, state: "error", progress: 0, text: "", error: "Over 10 MB" },
        ]);
        continue;
      }
      setAttachments((current) => [
        ...current,
        { id, name: file.name, size: file.size, state: "reading", progress: 12, text: "" },
      ]);
      const result = await processDocument(file).catch(() => ({ text: "", error: "Unreadable" }));
      setAttachments((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                state: result.error ? "error" : "ready",
                progress: 100,
                text: result.text ?? "",
                error: result.error,
              }
            : item,
        ),
      );
    }
  }, []);

  const removeAttachment = useCallback((id: string) => {
    setAttachments((current) => current.filter((item) => item.id !== id));
  }, []);

  // =====================================================================
  // Intelligence (unchanged engine)
  // =====================================================================

  const tryLocalAction = useCallback(
    (value: string): string | null => {
      const calc = value.match(/^\s*(?:calculate|what is)\s+([\d\s+\-*/().]+)\s*$/i);
      if (calc) {
        try {
          const expr = calc[1].replace(/[^0-9+\-*/().\s]/g, "");
          if (expr.trim()) {
              const result = Function(`"use strict"; return (${expr})`)();
            if (typeof result === "number" && Number.isFinite(result)) return `Result: ${result}`;
          }
        } catch {
          /* not an expression */
        }
      }
      return null;
    },
    [],
  );

  const ask = useCallback(
    async (value: string) => {
      const trimmed = value.trim();
      const attachmentText = readyAttachments.map((a) => `${a.name}\n${a.text}`).join("\n\n");
      if (!trimmed && !attachmentText) return;
      setQuestion("");
      setMessages((current) => [...current, { role: "user", text: trimmed || "(attachment)" }]);
      setBusy(true);
      setStreamingText("");
      abortRef.current = new AbortController();

      const local = tryLocalAction(trimmed);
      if (local) {
        setMessages((current) => [...current, { role: "assistant", text: local }]);
        setBusy(false);
        return;
      }

      const fullQuestion = attachmentText
        ? `${trimmed}\n\n[Attached: ${readyAttachments.map((a) => a.name).join(", ")}]\n${attachmentText.slice(0, 4000)}`
        : trimmed;

      // The local model downloads once, on first use, and only when asked to.
      if (!isLLMLoaded() && !consentLLM) {
        setConsentLLM(true);
        const model = AVAILABLE_MODELS[2]?.id ?? AVAILABLE_MODELS[0].id;
        void loadLLM(undefined, model);
      }

      try {
        const sources = await hybridRetrieve(knowledge, fullQuestion, embeddings, 4, path);
        const sourceList = sources.map((source) => ({
          title: source.title,
          url: source.url,
          passage: source.content.replace(/\s+/g, " ").trim().slice(0, 160),
        }));

        if (!isLLMLoaded() || !consentLLM) {
          const answer = extractiveAnswer(fullQuestion, sources);
          setMessages((current) => [...current, { role: "assistant", text: answer, sources: sourceList }]);
          setBusy(false);
          return;
        }

        const context = sources
          .map((source, index) => `SOURCE ${index + 1}\nTITLE: ${source.title}\nURL: ${source.url}\nCONTENT: ${source.content.slice(0, 500)}`)
          .join("\n\n");
        const prompt = `You are the private site guide for Mattia Ciuni's personal website. Answer only from the provided sources. Be concise, warm, and cite sources. If the sources do not answer, say so.\n\nQUESTION: ${trimmed}\n\nSITE SOURCES:\n${context || "No matching source."}\n\nANSWER:`;

        let accumulated = "";
        const answer = await generateText(
          prompt,
          (token) => {
            accumulated = token;
            setStreamingText(token);
          },
          abortRef.current.signal,
        );
        const finalAnswer = answer || accumulated || extractiveAnswer(fullQuestion, sources);
        setMessages((current) => [...current, { role: "assistant", text: finalAnswer, sources: sourceList }]);
        setStreamingText("");
      } catch (error) {
        if (error instanceof Error && error.message === "aborted") {
          setMessages((current) => [...current, { role: "assistant", text: "Stopped." }]);
        } else {
          const sources = await hybridRetrieve(knowledge, fullQuestion, embeddings, 4, path);
          const answer = extractiveAnswer(fullQuestion, sources);
          setMessages((current) => [
            ...current,
            { role: "assistant", text: answer, sources: sources.map((s) => ({ title: s.title, url: s.url })) },
          ]);
        }
        setStreamingText("");
      } finally {
        setBusy(false);
        abortRef.current = null;
      }
    },
    [consentLLM, embeddings, knowledge, path, readyAttachments, tryLocalAction],
  );

  useEffect(() => {
    askRef.current = ask;
  }, [ask]);

  // =====================================================================
  // Interaction handlers
  // =====================================================================

  const activate = useCallback(() => {
    setPhase("activated");
    setExpanded(true);
    window.setTimeout(() => inputRef.current?.focus(), 120);
  }, []);

  const collapse = useCallback(() => {
    if (recording) stopRecording();
    if (speaking) stopSpeaking();
    abortRef.current?.abort();
    clearGuidance();
    setPhase("idle");
    setExpanded(false);
    setHovered(false);
  }, [clearGuidance, recording, speaking, stopRecording, stopSpeaking]);

  const submit = useCallback(
    (event?: FormEvent<HTMLFormElement>) => {
      event?.preventDefault();
      void ask(question);
    },
    [ask, question],
  );

  const onBrainClick = useCallback(() => {
    if (phase === "idle") activate();
    else if (!recording && !busy) collapse();
  }, [activate, busy, collapse, phase, recording]);

  // Escape always collapses the interface, and only the visitor can do it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && phase !== "idle") {
        event.preventDefault();
        collapse();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [collapse, phase]);

  if (path.startsWith("/admin")) return null;

  const isIdle = phase === "idle";
  const isGuided = cursor.visible;
  const status = recording ? "Listening" : speaking ? "Speaking" : busy ? "Thinking" : null;

  return (
    <>
      <MindCursor x={cursor.x} y={cursor.y} visible={cursor.visible} underline={underline} />
      <div
        ref={rootRef}
        data-mind-root=""
        className="pointer-events-none fixed inset-x-0 top-0 z-40 flex flex-col items-center"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
      >
        {/* THE BRAIN IS THE INTERFACE */}
        <div className="relative flex flex-col items-center">
          <button
            type="button"
            onClick={onBrainClick}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => {
              setHovered(false);
              setTilt({ x: 0, y: 0 });
            }}
            onPointerMove={(event) => {
              if (isIdle) return;
              const rect = event.currentTarget.getBoundingClientRect();
              setTilt({
                x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
                y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
              });
            }}
            onFocus={() => setHovered(true)}
            onBlur={() => setHovered(false)}
            aria-label={isIdle ? "Open the Living Mind" : recording || busy ? "Living Mind is working" : "Close the Living Mind"}
            aria-expanded={!isIdle}
            className="pointer-events-auto rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
            style={{ transition: "transform 240ms ease" , transform: `scale(${hovered && isIdle ? 1.06 : 1})` }}
          >
            <BrainEntity
              state={brainState}
              amplitude={amplitude}
              density={readingAttachment ? 0.55 : 1}
              tiltX={tilt.x}
              tiltY={tilt.y}
              size={isIdle ? 60 : 48}
              className="transition-[width,height] duration-200"
            />
          </button>

          {/* Hover affordance: discreet, never permanent. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] tracking-wide text-[#398ED5] transition-opacity duration-200"
            style={{ opacity: hovered && isIdle ? 1 : 0 }}
          >
            Ask Mattia anything
          </span>
        </div>

        {/* VOICE / PROCESSING STATUS — progressive disclosure */}
        {status && (
          <div className="pointer-events-auto mt-2 flex items-center gap-2 text-[12px] text-[rgb(var(--tc-gray-1000))]">
            <span className="tracking-wide">{status}…</span>
            <button
              type="button"
              onClick={recording ? stopRecording : speaking ? stopSpeaking : () => abortRef.current?.abort()}
              className="flex h-6 items-center gap-1 rounded-full border border-[rgb(var(--tc-gray-300))] px-2 text-[11px] transition-colors duration-200 hover:border-[#398ED5] hover:text-[#398ED5]"
            >
              {recording ? "Stop" : speaking ? "Interrupt" : "Stop"}
            </button>
          </div>
        )}

        {/* GUIDED NAVIGATION — brain, cursor, evidence */}
        {isGuided && !status && (
          <div className="pointer-events-auto mt-2 flex items-center gap-2 text-[12px] text-[rgb(var(--tc-gray-1000))]">
            <span className="tracking-wide">Here.</span>
            <button
              type="button"
              onClick={() => {
                clearGuidance();
                setPhase("activated");
              }}
              className="rounded-full border border-[rgb(var(--tc-gray-300))] px-2 py-0.5 text-[11px] transition-colors duration-200 hover:border-[#398ED5] hover:text-[#398ED5]"
            >
              Done
            </button>
          </div>
        )}

        {/* COMPOSER — only after an intentional activation */}
        {expanded && !status && !isGuided && (
          <div className="pointer-events-auto mt-2 flex w-[min(440px,calc(100vw-1.5rem))] flex-col items-center gap-2">
            {(attachments.length > 0 || voiceNote) && (
              <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
                {attachments.map((attachment) => (
                  <span
                    key={attachment.id}
                    className="flex max-w-[220px] items-center gap-1.5 rounded-full border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))]/90 px-2 py-0.5 text-[11px] text-[rgb(var(--tc-gray-1000))]"
                  >
                    <span className="truncate">{attachment.name}</span>
                    <span className={attachment.state === "error" ? "text-red-500" : "text-[#398ED5]"}>
                      {attachment.state === "reading"
                        ? "Reading…"
                        : attachment.state === "error"
                          ? (attachment.error ?? "Failed")
                          : `${fileSize(attachment.size)} ready`}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAttachment(attachment.id)}
                      aria-label={`Remove ${attachment.name}`}
                      className="text-[13px] leading-none text-[rgb(var(--tc-gray-1000))]/60 transition-colors hover:text-[#398ED5]"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {voiceNote && (
                  <span className="flex items-center gap-1.5 rounded-full border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))]/90 px-2 py-0.5 text-[11px] text-[rgb(var(--tc-gray-1000))]">
                    <button
                      type="button"
                      onClick={() => {
                        const audio = new Audio(voiceNote.url);
                        const ctx = new AudioContext();
                        const src = ctx.createMediaElementSource(audio);
                        const analyser = ctx.createAnalyser();
                        analyser.fftSize = 128;
                        src.connect(analyser);
                        analyser.connect(ctx.destination);
                        const buf = new Uint8Array(analyser.frequencyBinCount);
                        const tick = () => {
                          if (audio.paused || audio.ended) {
                            setAmplitude(0);
                            ctx.close().catch(() => undefined);
                            return;
                          }
                          analyser.getByteFrequencyData(buf);
                          let sum = 0;
                          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
                          setAmplitude(Math.min(1, (Math.sqrt(sum / buf.length) / 255) * 2.4));
                          requestAnimationFrame(tick);
                        };
                        audio.play().then(() => requestAnimationFrame(tick)).catch(() => undefined);
                      }}
                      aria-label="Play voice message"
                      className="hover:text-[#398ED5]"
                    >
                      ▶
                    </button>
                    <span>{formatSeconds(voiceNote.seconds)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(voiceNote.url);
                        setVoiceNote(null);
                      }}
                      aria-label="Discard voice message"
                      className="text-[13px] leading-none text-[rgb(var(--tc-gray-1000))]/60 transition-colors hover:text-[#398ED5]"
                    >
                      ×
                    </button>
                  </span>
                )}
              </div>
            )}

            <form
              onSubmit={submit}
              className="flex w-full items-center gap-1.5 rounded-full border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))]/95 px-2 py-1.5 backdrop-blur-sm transition-colors duration-200 focus-within:border-[#398ED5]"
            >
              <label
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[rgb(var(--tc-gray-1000))] transition-colors duration-200 hover:text-[#398ED5]"
                aria-label="Attach a file"
                title="Attach a file"
              >
                <input
                  type="file"
                  className="hidden"
                  accept={ACCEPT}
                  multiple
                  onChange={(event) => {
                    if (event.target.files?.length) void handleFiles(event.target.files);
                    event.target.value = "";
                  }}
                />
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </label>

              <label htmlFor="mind-input" className="sr-only">
                Ask the Living Mind about this page
              </label>
              <input
                id="mind-input"
                ref={inputRef}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask Mattia anything…"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[rgb(var(--tc-gray-1000))]/60"
                disabled={busy}
              />

              {(question.trim() || readyAttachments.length > 0) && (
                <button
                  type="submit"
                  aria-label="Send"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#398ED5] text-[13px] text-white transition-opacity duration-200 hover:opacity-85"
                >
                  ↑
                </button>
              )}

              <button
                type="button"
                onClick={startRecording}
                aria-label="Start voice input"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[rgb(var(--tc-gray-1000))] transition-colors duration-200 hover:text-[#398ED5]"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="23" />
                  <line x1="8" y1="23" x2="16" y2="23" />
                </svg>
              </button>
            </form>

            {!messages.length && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void ask(prompt)}
                    className="rounded-full border border-[rgb(var(--tc-gray-300))] px-2.5 py-1 text-[11px] text-[rgb(var(--tc-gray-1000))] transition-colors duration-200 hover:border-[#398ED5] hover:text-[#398ED5]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 text-[10px] text-[rgb(var(--tc-gray-1000))]/70">
              <span>{online ? "On-device · " : "Offline · on-device · "}{pageLabel(path)}</span>
              <button
                type="button"
                onClick={() => setShowPrivacy((value) => !value)}
                aria-expanded={showPrivacy}
                className="underline decoration-dotted underline-offset-2 transition-colors duration-200 hover:text-[#398ED5]"
              >
                Privacy
              </button>
            </div>

            {showPrivacy && (
              <div className="w-full rounded-2xl border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))]/95 p-3 text-[11px] text-[rgb(var(--tc-gray-1000))]">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      void clearChatMessages();
                    }}
                    className="rounded-full border border-[rgb(var(--tc-gray-300))] px-2.5 py-1 transition-colors duration-200 hover:border-[#398ED5] hover:text-[#398ED5]"
                  >
                    Clear conversation
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const { exportConversations } = await import("@/lib/local-memory");
                      const data = await exportConversations();
                      const blob = new Blob([data], { type: "application/json" });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement("a");
                      link.href = url;
                      link.download = "conversation.json";
                      link.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="rounded-full border border-[rgb(var(--tc-gray-300))] px-2.5 py-1 transition-colors duration-200 hover:border-[#398ED5] hover:text-[#398ED5]"
                  >
                    Export
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unloadLLM();
                      setConsentLLM(false);
                    }}
                    className="rounded-full border border-[rgb(var(--tc-gray-300))] px-2.5 py-1 transition-colors duration-200 hover:border-[#398ED5] hover:text-[#398ED5]"
                  >
                    Remove downloaded model
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unloadSTT();
                      setConsentSTT(false);
                    }}
                    className="rounded-full border border-[rgb(var(--tc-gray-300))] px-2.5 py-1 transition-colors duration-200 hover:border-[#398ED5] hover:text-[#398ED5]"
                  >
                    Remove speech recognition
                  </button>
                </div>
                <p className="mt-2">
                  Everything runs on this device. No audio, file or conversation leaves it.{" "}
                  {offlineReady ? "Works offline once cached. " : ""}
                  <Link href="/privacy/" className="underline decoration-dotted underline-offset-2 hover:text-[#398ED5]">Privacy</Link>
                  {" · "}
                  <Link href="/ai-transparency/" className="underline decoration-dotted underline-offset-2 hover:text-[#398ED5]">AI transparency</Link>
                </p>
              </div>
            )}
          </div>
        )}

        {/* CONVERSATION — expands downward, never a page or a modal */}
        {(messages.length > 0 || streamingText.length > 0) && expanded && !isGuided && (
          <div className="pointer-events-auto mt-2 w-[min(440px,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-2xl bg-[rgb(var(--tc-background))]/97 px-4 py-3 shadow-[0_1px_0_rgba(8,119,216,0.06)] backdrop-blur-md" style={{ maxHeight: "min(46vh, 380px)" }}>
            <ol className="space-y-3">
              {messages.map((message, index) => (
                <li key={`${message.role}-${index}`} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div className={message.role === "user" ? "max-w-[85%] rounded-2xl rounded-br-md bg-[#398ED5]/12 px-3 py-1.5 text-[13px] leading-relaxed text-[rgb(var(--tc-gray-1200))]" : "max-w-[94%] text-[13.5px] leading-relaxed text-[rgb(var(--tc-gray-1200))]"}>
                    {message.text}
                    {message.sources?.length ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[rgb(var(--tc-gray-1000))]">
                        {message.sources.slice(0, 3).map((source) => (
                          <span key={source.url} className="flex items-center gap-1">
                            <Link
                              href={source.url}
                              onClick={(event) => {
                                event.preventDefault();
                                guideToSource(source.url, source.passage);
                              }}
                              className="underline decoration-[#69B8ED] underline-offset-2 transition-colors hover:text-[#398ED5]"
                            >
                              {source.title}
                            </Link>
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {message.role === "assistant" && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-[rgb(var(--tc-gray-1000))]/70">
                        <button type="button" onClick={() => navigator.clipboard?.writeText(message.text)} className="transition-colors hover:text-[#398ED5]">
                          Copy
                        </button>
                        <button type="button" onClick={() => (speaking ? stopSpeaking() : speakWithBargeIn(message.text))} className="transition-colors hover:text-[#398ED5]">
                          {speaking ? "Stop" : "Speak"}
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
              {streamingText && (
                <li className="flex justify-start">
                  <p className="max-w-[94%] text-[13.5px] leading-relaxed text-[rgb(var(--tc-gray-1200))]">{streamingText}</p>
                </li>
              )}
            </ol>
          </div>
        )}
      </div>
    </>
  );
}
