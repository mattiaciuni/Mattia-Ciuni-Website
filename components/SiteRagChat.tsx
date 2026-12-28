"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clearChatMessages, loadChatMessages, saveChatMessages, type ChatMessage } from "@/lib/chat-storage";
import { processDocument } from "@/lib/document-processor";
import BrainEntity, { setBrainScrollInput, type BrainState } from "@/components/BrainEntity";
import MindCursor, { type UnderlineRect } from "@/components/MindCursor";
import MindTooltip, { readTooltipDismissed } from "@/components/MindTooltip";
import MindVoiceBar, { type VoicePrep } from "@/components/MindVoiceBar";
import { hasNeuralVoice, loadTTS, speak as speakLocal, stopSpeaking as stopLocalSpeech } from "@/lib/local-tts";
import MindComposer, { type ComposerStatus } from "@/components/MindComposer";
import MindBubbles, { type BubbleMessage } from "@/components/MindBubbles";
import { EnergyVAD } from "@/lib/local-vad";
import { isSTTLoaded, loadSTT, setSTTLanguage, transcribeAudio, unloadSTT } from "@/lib/local-stt";
import { generateChat, isLLMLoaded, loadLLM, unloadLLM } from "@/lib/local-llm";
import { DEFAULT_MODEL_ID, detectDevice, pickModelForDevice } from "@/lib/model-registry";
import { buildIndex, retrieve, selectEvidence, type EmbeddingsData, type MindEntry } from "@/lib/mind-retrieval";
import {
  buildPrompt,
  canonicalHint,
  cleanModelOutput,
  composeGroundedAnswer,
  deterministicAnswer,
  evidenceAnswersType,
  route,
  validateAnswer,
  type MindContext,
  type MindTurn,
} from "@/lib/mind-engine";
import { runTools } from "@/lib/mind-tools";
import { clearPassageHighlight, locatePassage, validateTarget } from "@/lib/guided-navigation";

/**
 * The Living Mind.
 *
 * Three surfaces, one session: the brain at the top, the compact composer
 * beneath it, and — in text mode only — independent bubbles bottom-right.
 * Nothing else exists at rest.
 */

type Attachment = { id: string; name: string; size: number; state: "reading" | "ready" | "error"; text: string; error?: string };

const MAX_FILE_BYTES = 10 * 1024 * 1024;

function readExpanded() {
  try {
    return sessionStorage.getItem("mind-expanded") === "true";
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

/** Cut an attached document into retrievable passages. */
function chunkDocument(text: string, name: string, url: string, language: string): MindEntry[] {
  const clean = text.replace(/\r/g, "").replace(/[ \t]+/g, " ").trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\n{2,}/).filter((part) => part.trim().length > 24);
  const chunks: string[] = [];
  let buffer = "";
  for (const paragraph of paragraphs.length ? paragraphs : [clean]) {
    if ((buffer + "\n\n" + paragraph).length > 900 && buffer) {
      chunks.push(buffer);
      buffer = paragraph;
    } else {
      buffer = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks.map((content, index) => ({
    id: `attachment-${index}`,
    title: name,
    description: "",
    content,
    url,
    type: "attachment",
    language,
  }));
}

let idCounter = 0;
const nextId = () => `m${Date.now().toString(36)}-${++idCounter}`;

export function SiteRagChat() {
  const [path, setPath] = useState(() => (typeof window === "undefined" ? "/" : window.location.pathname.replace(/\/$/, "") || "/"));
  const [expanded, setExpanded] = useState(() => readExpanded());
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [discovery, setDiscovery] = useState(() => (typeof window === "undefined" ? false : !readTooltipDismissed()));
  const [textMode, setTextMode] = useState(false);
  const [voicePrep, setVoicePrep] = useState<VoicePrep>({ ready: false, engine: "neural" });
  const [preparing, setPreparing] = useState(true);
  const [tipSuppressed, setTipSuppressed] = useState(false);
  const [labelExpanded, setLabelExpanded] = useState(false);

  const [value, setValue] = useState("");
  const [messages, setMessages] = useState<BubbleMessage[]>([]);
  const [status, setStatus] = useState<ComposerStatus>("idle");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [amplitude, setAmplitude] = useState(0);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [preparingPct, setPreparingPct] = useState<number | null>(null);
  const [humanTranscript, setHumanTranscript] = useState("");
  const [humanFinal, setHumanFinal] = useState(false);
  const [spokenSentence, setSpokenSentence] = useState("");
  const [callActive, setCallActive] = useState(false);

  const knowledgeRef = useRef<MindEntry[] | null>(null);
  const indexRef = useRef<ReturnType<typeof buildIndex> | null>(null);
  const embeddingsRef = useRef<EmbeddingsData | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number; visible: boolean }>({ x: 0, y: 0, visible: false });
  const [underline, setUnderline] = useState<UnderlineRect[]>([]);
  const passageRef = useRef("");

  const abortRef = useRef<AbortController | null>(null);
  const turnRef = useRef(0);
  const modelReadyRef = useRef(false);
  const sttReadyRef = useRef(false);
  const messagesRef = useRef<BubbleMessage[]>([]);
  const pendingRevealRef = useRef<string | null>(typeof window === "undefined" ? null : takePendingReveal());
  const streamElRef = useRef<string>("");

  // voice
  const vadRef = useRef<EnergyVAD | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const callActiveRef = useRef(false);
  const listeningRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  const recordStartRef = useRef(0);
  const endpointAtRef = useRef(0);
  const bargeRef = useRef<EnergyVAD | null>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  /* ------------------------------------------------------- persistence */

  useEffect(() => {
    let cancelled = false;
    loadChatMessages()
      .then((stored) => {
        if (cancelled || !stored?.length) return;
        setMessages(
          stored.slice(-12).map((message: ChatMessage) => ({
            id: nextId(),
            role: message.role,
            text: message.text,
            sources: message.sources,
          })),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((list: BubbleMessage[]) => {
    const payload: ChatMessage[] = list.slice(-12).map((message) => ({
      role: message.role,
      text: message.text,
      sources: message.sources,
    }));
    void saveChatMessages(payload).catch(() => undefined);
  }, []);

  /* --------------------------------------------------- knowledge loading */

  const ensureKnowledge = useCallback(async () => {
    if (knowledgeRef.current) return knowledgeRef.current;
    try {
      const res = await fetch("/rag/index.json");
      if (!res.ok) throw new Error("index");
      const data = (await res.json()) as { entries: MindEntry[] };
      knowledgeRef.current = data.entries;
      indexRef.current = buildIndex(data.entries);
      fetch("/rag/embeddings.json")
        .then((response) => (response.ok ? response.json() : null))
        .then((embeddings) => {
          embeddingsRef.current = embeddings;
        })
        .catch(() => undefined);
      return data.entries;
    } catch {
      return [];
    }
  }, []);

  /* --------------------------------------------------------------- brain */

  // Scroll affects the artwork only: a couple of degrees of damped rotation.
  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const delta = window.scrollY - last;
        last = window.scrollY;
        setBrainScrollInput(Math.max(-1, Math.min(1, delta / 90)), 0);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Keep the route in sync when the visitor navigates internally.
  useEffect(() => {
    const sync = () => setPath(window.location.pathname.replace(/\/$/, "") || "/");
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const brainState: BrainState =
    status === "listening" || status === "transcribing"
      ? "listening"
      : status === "thinking" || status === "generating"
        ? "thinking"
        : status === "speaking"
          ? "speaking"
          : cursor.visible
            ? "navigating"
            : expanded
              ? "active"
              : hovered
                ? "hover"
                : "idle";

  /* ------------------------------------------------------------ guidance */

  const clearGuidance = useCallback(() => {
    setCursor((current) => ({ ...current, visible: false }));
    setUnderline([]);
    clearPassageHighlight();
    passageRef.current = "";
  }, []);

  const guideToPassage = useCallback((passage: string) => {
    const found = locatePassage(passage);
    if (!found) return false;
    passageRef.current = passage;
    setUnderline(found.rects);
    setCursor({ x: found.anchor.x, y: found.anchor.y, visible: true });
    const first = found.rects[0];
    window.scrollTo({ top: Math.max(0, first.y + window.scrollY - window.innerHeight * 0.35), behavior: "smooth" });
    return true;
  }, []);

  const guideToSource = useCallback(
    (url: string, passage?: string) => {
      const known = (knowledgeRef.current ?? []).map((entry) => entry.url);
      const target = validateTarget(url, known);
      if (!target) return;
      const normalize = (input: string) => input.replace(/\/+$/, "") || "/";
      if (normalize(target.split("?")[0].split("#")[0]) === normalize(window.location.pathname)) {
        if (passage) guideToPassage(passage);
        return;
      }
      if (passage) {
        try {
          sessionStorage.setItem("mind-reveal", JSON.stringify({ url: target, passage }));
          pendingRevealRef.current = passage;
        } catch {
          /* ignore */
        }
      }
      window.location.assign(target);
    },
    [guideToPassage],
  );

  useEffect(() => {
    if (!pendingRevealRef.current) return;
    const passage = pendingRevealRef.current;
    const timer = window.setTimeout(() => {
      pendingRevealRef.current = null;
      guideToPassage(passage);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [guideToPassage]);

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

  /* ---------------------------------------------------------------- voice */

  const releaseMic = useCallback(() => {
    vadRef.current?.stop();
    vadRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    cancelAnimationFrame(rafRef.current);
    listeningRef.current = false;
    setAmplitude(0);
  }, []);

  const stopSpeaking = useCallback(() => {
    stopLocalSpeech();
    bargeRef.current?.stop();
    bargeRef.current = null;
    setSpokenSentence("");
    setSpeakingId(null);
    setAmplitude(0);
    setStatus((current) => (current === "speaking" ? "idle" : current));
  }, []);

  const speak = useCallback(
    (text: string, messageId?: string) => {
      if (typeof window === "undefined") return;
      setSpeakingId(messageId ?? null);
      setStatus("speaking");
      const language = /[àèéìòù]/.test(text) ? "it" : "en";
      void speakLocal(text, language, {
        onSentence: (sentence) => {
          setSpokenSentence(sentence);
          setAmplitude(0.7);
        },
        onEngine: (engine) => {
          setVoicePrep((current) => ({ ...current, engine }));
        },
      })
        .catch(() => undefined)
        .then(() => {
          setSpokenSentence("");
          setSpeakingId(null);
          setAmplitude(0);
          setStatus("idle");
          if (callActiveRef.current) void beginListening();
        });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /* ------------------------------------------------------------- answering */

  const ask = useCallback(
    async (rawText: string, attachmentText?: string, documentName?: string) => {
      const text = rawText.trim();
      if (!text && !attachmentText) return;
      const turn = ++turnRef.current;

      setMessages((current) => {
        const next: BubbleMessage[] = [...current, { id: nextId(), role: "user", text: text || "(document)" }];
        persist(next);
        return next;
      });
      setValue("");
      setStatus("thinking");
      abortRef.current = new AbortController();

      const history: MindTurn[] = messagesRef.current.slice(-8).map((message) => ({ role: message.role, text: message.text }));
      const context: MindContext = { turns: history, pagePath: path };
      const routeResult = route(text, context);

      // 1. Deterministic answers: no retrieval, no model, no latency.
      const fixed = deterministicAnswer(routeResult, context);
      if (fixed) {
        setStatus("idle");
        if (fixed.text) {
          setMessages((current) => {
            const next: BubbleMessage[] = [...current, { id: nextId(), role: "assistant", text: fixed.text }];
            persist(next);
            return next;
          });
          if (callActiveRef.current) speak(fixed.text);
        }
        return;
      }

      // 2. Deterministic tools.
      const tool = runTools(routeResult.question || routeResult.resolvedQuery, routeResult.language);
      if (tool) {
        const answer = tool.ok ? tool.text : tool.error ?? tool.text;
        setStatus("idle");
        setMessages((current) => {
          const next: BubbleMessage[] = [...current, { id: nextId(), role: "assistant", text: answer }];
          persist(next);
          return next;
        });
        if (callActiveRef.current) speak(answer);
        return;
      }

      // 3. Retrieval: an attached document answers first, the public index after.
      await ensureKnowledge();
      const entries = knowledgeRef.current ?? [];
      const searchIndex = indexRef.current ?? buildIndex(entries);
      const queryText = routeResult.resolvedQuery || routeResult.question;
      let selected: ReturnType<typeof selectEvidence> = [];
      if (attachmentText) {
        const documents = chunkDocument(attachmentText, documentName ?? "document", path, routeResult.language);
        if (documents.length) {
          const documentIndex = buildIndex(documents);
          const fromDocument = retrieve({ query: queryText, entries: documents, index: documentIndex, language: routeResult.language, currentPath: path, k: 3 });
          if (fromDocument.entries.length) selected = selectEvidence(fromDocument.entries, queryText, 4);
        }
      }
      if (!selected.length) {
        const retrieval = retrieve({
          query: queryText,
          entries,
          index: searchIndex,
          embeddings: embeddingsRef.current,
          language: routeResult.language,
          currentPath: path,
          preferPath: canonicalHint(routeResult),
          k: 4,
        });
        selected = selectEvidence(retrieval.entries, queryText, 5);
      }
      const evidence = evidenceAnswersType(routeResult.question, selected) ? selected : [];
      const sources: { title: string; url: string; passage?: string }[] = evidence.slice(0, 2).map((item) => ({
        title: item.entry.title,
        url: item.entry.url,
        passage: item.sentence.slice(0, 200),
      }));

      // 4. Local model when the visitor consented and it is ready.
      let finalText = "";
      let origin = "grounded-extractive";
      if (modelReadyRef.current && isLLMLoaded()) {
        setStatus("generating");
        streamElRef.current = "";
        const bubbleId = nextId();
        setMessages((current) => [...current, { id: bubbleId, role: "assistant", text: "", sources, streaming: true }]);
        try {
          const { messages: chatMessages } = buildPrompt(routeResult, evidence, context, { voice: callActiveRef.current });
          const raw = await generateChat(chatMessages, {
            maxTokens: 160,
            temperature: 0.2,
            signal: abortRef.current.signal,
            onToken: (partial) => {
              if (turnRef.current !== turn) return;
              const cleaned = cleanModelOutput(partial, "");
              streamElRef.current = cleaned;
              setMessages((current) => current.map((message) => (message.id === bubbleId ? { ...message, text: cleaned } : message)));
            },
          });
          const cleaned = cleanModelOutput(raw, "");
          const check = validateAnswer(cleaned, routeResult, evidence, entries);
          if (check.ok && check.repaired.length > 12) {
            finalText = check.repaired;
            origin = "model";
          }
        } catch {
          /* aborted or failed: fall back to the grounded composer */
        }
        if (turnRef.current !== turn) return;
      }

      if (!finalText) {
        const composed = composeGroundedAnswer(evidence, routeResult);
        finalText = composed.text;
        origin = composed.origin;
        if (composed.sources.length) {
          sources.splice(0, sources.length, ...composed.sources.map((source) => ({ title: source.title, url: source.url, passage: source.passage })));
        }
      }

      if (turnRef.current !== turn) return;
      setStatus("idle");
      setMessages((current) => {
        const streamingBubble = current.find((message) => message.streaming);
        const next = streamingBubble
          ? current.map((message) => (message.id === streamingBubble.id ? { ...message, text: finalText, sources, streaming: false } : message))
          : [...current, { id: nextId(), role: "assistant" as const, text: finalText, sources }];
        persist(next);
        return next;
      });

      if (callActiveRef.current || (window as unknown as { __mindVoice?: boolean }).__mindVoice) {
        speak(finalText);
      }
      void origin;
    },
    [ensureKnowledge, path, persist, speak],
  );

  /* --------------------------------------------------------------- voice input */

  async function ensureSpeech() {
    if (sttReadyRef.current && isSTTLoaded()) return true;
    sttReadyRef.current = true;
    setSTTLanguage("en");
    return loadSTT();
  }

  async function beginListening() {
    if (listeningRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("idle");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      setStatus("idle");
      setCallActive(false);
      callActiveRef.current = false;
      return;
    }
    streamRef.current = stream;
    listeningRef.current = true;
    chunksRef.current = [];
    recordStartRef.current = Date.now();
    setStatus("listening");
    setHumanTranscript("");
    setHumanFinal(false);
    setSpokenSentence("");

    const vad = new EnergyVAD(0.02, undefined, {
      onLevel: (level) => setAmplitude(level),
      onEndpoint: () => {
        endpointAtRef.current = Date.now();
        const recorder = recorderRef.current;
        if (recorder && recorder.state !== "inactive") recorder.stop();
      },
    });
    vadRef.current = vad;
    await vad.start(stream).catch(() => undefined);

    const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      const seconds = (Date.now() - recordStartRef.current) / 1000;
      listeningRef.current = false;
      vadRef.current?.stop();
      vadRef.current = null;
      setAmplitude(0);
      if (seconds < 0.35 || blob.size < 1200) {
        // Nothing was said: never submit empty audio.
        if (callActiveRef.current) {
          void beginListening();
        } else {
          setStatus("idle");
          releaseMic();
        }
        return;
      }
      setStatus("transcribing");
      await ensureSpeech().catch(() => false);
      setHumanFinal(true);
      const transcript = isSTTLoaded() ? await transcribeAudio(blob).catch(() => "") : "";
      if (!transcript.trim()) {
        setStatus("idle");
        if (callActiveRef.current) void beginListening();
        else releaseMic();
        return;
      }
      setHumanTranscript(transcript.trim());
      releaseMic();
      setStatus("thinking");
      await ask(transcript.trim());
    };
    recorderRef.current = recorder;
    recorder.start();
  }

  function startVoiceQuestion() {
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = true;
    setCallActive(false);
    callActiveRef.current = false;
    void beginListening();
  }

  function startCall() {
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = true;
    setCallActive(true);
    callActiveRef.current = true;
    void beginListening();
  }

  function endCall() {
    setCallActive(false);
    callActiveRef.current = false;
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = false;
    stopSpeaking();
    releaseMic();
    setStatus("idle");
    setHumanTranscript("");
    setHumanFinal(false);
  }

  function stopCurrent() {
    abortRef.current?.abort();
    turnRef.current++;
    if (status === "listening" || status === "transcribing") {
      releaseMic();
      setStatus("interrupted");
      window.setTimeout(() => setStatus("idle"), 600);
      return;
    }
    if (status === "speaking") {
      stopSpeaking();
      return;
    }
    setStatus("idle");
  }

  useEffect(() => () => releaseMic(), [releaseMic]);

  /* ------------------------------------------------------------ attachments */

  const handleFiles = useCallback(async (files: FileList) => {
    for (const file of Array.from(files).slice(0, 4)) {
      const id = nextId();
      if (file.size > MAX_FILE_BYTES) {
        setAttachments((current) => [...current, { id, name: file.name, size: file.size, state: "error", text: "", error: "Over 10 MB" }]);
        continue;
      }
      setAttachments((current) => [...current, { id, name: file.name, size: file.size, state: "reading", text: "" }]);
      const result = await processDocument(file).catch(() => ({ text: "", error: "Unreadable" }));
      setAttachments((current) =>
        current.map((item) => (item.id === id ? { ...item, state: result.error ? "error" : "ready", text: result.text ?? "", error: result.error } : item)),
      );
    }
  }, []);

  const submitText = useCallback(() => {
    const text = value.trim();
    if (!text) return;
    const ready = attachments.filter((item) => item.state === "ready");
    const attachmentText = ready.map((item) => `${item.name}\n${item.text}`).join("\n\n");
    setAttachments([]);
    void ask(text, attachmentText, ready[0]?.name);
  }, [ask, attachments, value]);

  /* ------------------------------------------------------------- activation */

  const activate = useCallback(() => {
    setExpanded(true);
    setTextMode(false);
    setDiscovery(false);
    try {
      sessionStorage.setItem("mind-expanded", "true");
    } catch {
      /* ignore */
    }
    void ensureKnowledge();
    // Voice is the product: this deliberate click starts the call.
    setTipSuppressed(true);
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = true;
    setCallActive(true);
    callActiveRef.current = true;
    void beginListening();
  }, [ensureKnowledge]);

  /* Automatic provisioning: no configuration screens. The voice model is
     prepared in the background on a suitable connection and cached by the
     browser; the visitor only ever sees "Preparing Mind…" and then the Mind. */
  useEffect(() => {
    let cancelled = false;
    const connection = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const metered = Boolean(connection?.saveData) || /(^|-)2g$/.test(connection?.effectiveType ?? "");
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          await navigator.storage?.persist?.();
        } catch {
          /* not supported: the browser keeps what it can */
        }
        await ensureKnowledge();
        if (cancelled) return;
        if (!hasNeuralVoice("en") || metered) {
          setVoicePrep({ ready: true, engine: "system" });
          setPreparing(false);
          return;
        }
        const ok = await loadTTS((ratio) => {
          if (!cancelled) setVoicePrep((current) => ({ ...current, ratio }));
        });
        if (cancelled) return;
        setVoicePrep({ ready: ok, engine: ok ? "neural" : "system" });
        setPreparing(false);
      })().catch(() => {
        if (!cancelled) {
          setVoicePrep({ ready: true, engine: "system" });
          setPreparing(false);
        }
      });
    }, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ensureKnowledge]);

  const switchToText = useCallback(() => {
    endCall();
    setTextMode(true);
    setExpanded(true);
  }, [endCall]);

  const switchToVoice = useCallback(() => {
    setTextMode(false);
    setCallActive(true);
    callActiveRef.current = true;
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = true;
    void beginListening();
  }, []);

  /* The generative model is provisioned automatically too: same rules as the
     voice — capable device, unmetered connection, cached by the browser — and
     the grounded local engine answers meanwhile, so nothing is ever blocked. */
  useEffect(() => {
    let cancelled = false;
    const connection = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const metered = Boolean(connection?.saveData) || /(^|-)2g$/.test(connection?.effectiveType ?? "");
    const capabilities = detectDevice();
    if (metered || capabilities.tier === "constrained" || modelReadyRef.current) return;
    const model = pickModelForDevice(capabilities);
    const timer = window.setTimeout(() => {
      void (async () => {
        // Never start a large download the browser cannot keep.
        try {
          const estimate = await navigator.storage?.estimate?.();
          const headroom = estimate && estimate.quota != null && estimate.usage != null ? estimate.quota - estimate.usage : Number.POSITIVE_INFINITY;
          if (headroom < 900 * 1024 * 1024) return;
        } catch {
          /* no estimate available: proceed on the device tier only */
        }
        if (cancelled) return;
        return loadLLM((pct, state) => {
          if (cancelled) return;
          setPreparingPct(state === "ready" ? null : pct);
          if (state === "ready") modelReadyRef.current = true;
        }, model.id).catch(() => {
          if (!cancelled) setPreparingPct(null);
        });
      })();
    }, 6000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const collapse = useCallback(() => {
    abortRef.current?.abort();
    if (callActiveRef.current) endCall();
    if (status === "speaking") stopSpeaking();
    clearGuidance();
    setExpanded(false);
    try {
      sessionStorage.setItem("mind-expanded", "false");
    } catch {
      /* ignore */
    }
  }, [clearGuidance, status, stopSpeaking]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && expanded) collapse();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [collapse, expanded]);

  if (path.startsWith("/admin")) return null;

  const voiceMode = expanded && !textMode;

  return (
    <>
      <MindCursor x={cursor.x} y={cursor.y} visible={cursor.visible} underline={underline} />

      <div
        data-mind-root=""
        className="pointer-events-none fixed inset-x-0 top-0 z-40 flex flex-col items-center"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
      >
        <div className="relative flex flex-col items-center">
          <button
            type="button"
            onClick={() => (expanded ? collapse() : activate())}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => {
              setHovered(false);
              setTilt({ x: 0, y: 0 });
            }}
            onPointerMove={(event) => {
              if (!expanded) return;
              const rect = event.currentTarget.getBoundingClientRect();
              setTilt({ x: ((event.clientX - rect.left) / rect.width) * 2 - 1, y: ((event.clientY - rect.top) / rect.height) * 2 - 1 });
            }}
            onFocus={() => setHovered(true)}
            onBlur={() => setHovered(false)}
            aria-label={expanded ? "Close the Living Mind" : "Open the Living Mind"}
            aria-expanded={expanded}
            className="pointer-events-auto rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
          >
            <BrainEntity
              state={brainState}
              amplitude={amplitude}
              density={attachments.some((item) => item.state === "reading") ? 0.6 : 1}
              tiltX={tilt.x}
              tiltY={tilt.y}
              size={expanded ? 56 : 64}
              className="transition-[width,height] duration-200"
            />
          </button>

          {/* Hover affordance before activation; persistent discreet label after. */}
          {!expanded && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap text-[11px] tracking-wide text-[#398ED5] transition-opacity duration-200"
              style={{ opacity: hovered ? 1 : 0 }}
            >
              {discovery ? "" : "Explore my mind"}
            </span>
          )}
        </div>

        {/* Persistent discreet label after activation, with the full explanation on hover/focus. */}
        {expanded && textMode && (
          <div className="mt-1 flex flex-col items-center">
            <button
              type="button"
              onPointerEnter={() => setLabelExpanded(true)}
              onPointerLeave={() => setLabelExpanded(false)}
              onFocus={() => setLabelExpanded(true)}
              onBlur={() => setLabelExpanded(false)}
              onClick={() => setLabelExpanded((current) => !current)}
              className="pointer-events-auto text-[10px] uppercase tracking-[0.16em] text-[#398ED5]/80 transition-colors hover:text-[#0877D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
            >
              Explore my mind
            </button>
            {labelExpanded && (
              <p className="pointer-events-auto mt-1 max-w-[min(320px,calc(100vw-2rem))] text-center text-[11px] leading-relaxed text-[rgb(var(--tc-gray-1000))]">
                This is Mattia Ciuni&apos;s AI-powered Personal Mind, built with ToMinds. It answers from his published work. It is AI, not Mattia himself.
              </p>
            )}
          </div>
        )}

        {/* Voice is the product: the top surface is the call, not a text box. */}
        {voiceMode && (
          <MindVoiceBar
            status={status}
            humanTranscript={humanTranscript}
            humanFinal={humanFinal}
            spokenSentence={spokenSentence}
            prep={voicePrep}
            onTypeInstead={switchToText}
            onEnd={collapse}
            onStop={stopCurrent}
          />
        )}

        {/* Text is opt-in: revealed only when the visitor asks for it. */}
        {(textMode || attachments.length > 0) && (
          <MindComposer
            value={value}
            onChange={setValue}
            onSubmit={submitText}
            status={status}
            humanTranscript={humanTranscript}
            humanFinal={humanFinal}
            spokenSentence={spokenSentence}
            callActive={callActive}
            attachments={attachments.map((item) => ({ id: item.id, name: item.name, size: item.size, state: item.state, error: item.error }))}
            preparingPct={preparingPct}
            onAttach={(files) => void handleFiles(files)}
            onRemoveAttachment={(id) => setAttachments((current) => current.filter((item) => item.id !== id))}
            onStartVoice={switchToVoice}
            onStartCall={startCall}
            onStop={stopCurrent}
            onEndCall={endCall}
            onStopSpeaking={stopSpeaking}
            onDismissAttachments={() => setAttachments([])}
          />
        )}
      </div>

      {preparing && !expanded && !tipSuppressed && (
        <span className="mind-preparing" role="status" aria-live="polite">
          Preparing Mind…
        </span>
      )}

      <MindTooltip
        language={"en"}
        show={discovery && !expanded && !preparing}
        onOpen={activate}
        onDismiss={() => setDiscovery(false)}
      />

      <MindBubbles
        messages={messages}
        hidden={!textMode || callActive || status === "listening" || status === "transcribing" || status === "speaking"}
        onCite={(url, passage) => guideToSource(url, passage)}
        onCopy={(text) => void navigator.clipboard?.writeText(text)}
        onListen={(message) => speak(message.text, message.id)}
        onRegenerate={(message) => {
          const index = messages.findIndex((item) => item.id === message.id);
          const previous = [...messages.slice(0, index)].reverse().find((item) => item.role === "user");
          if (previous) {
            setMessages((current) => current.filter((item) => item.id !== message.id));
            void ask(previous.text);
          }
        }}
        speakingId={speakingId}
        onStopSpeaking={stopSpeaking}
        onDismiss={(id) => setMessages((current) => current.filter((item) => item.id !== id))}
      />
    </>
  );
}

export default SiteRagChat;

/** Utility kept for the privacy panel: clears stored conversations. */
export async function clearMindHistory() {
  await clearChatMessages();
}

export { unloadLLM, unloadSTT, DEFAULT_MODEL_ID };
