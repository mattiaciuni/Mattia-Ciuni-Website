"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clearChatMessages, loadChatMessages, saveChatMessages, type ChatMessage } from "@/lib/chat-storage";
import { processDocument } from "@/lib/document-processor";
import BrainEntity, { setBrainScrollInput, type BrainState } from "@/components/BrainEntity";
import MindCursor, { type UnderlineRect } from "@/components/MindCursor";
import { speak as speakLocal, stopSpeaking as stopLocalSpeech } from "@/lib/local-tts";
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
  const [autoModel, setAutoModel] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return localStorage.getItem("mind-auto-model") !== "0";
    } catch {
      return true;
    }
  });
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [textMode, setTextMode] = useState(false);
  // The voice engine is recorded for honest labelling, never shown as a control.
  const voiceEngineRef = useRef<"neural" | "system">("neural");

  const [value, setValue] = useState("");
  const [messages, setMessages] = useState<BubbleMessage[]>([]);
  const [status, setStatus] = useState<ComposerStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [amplitude, setAmplitude] = useState(0);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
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
  const leaveTimerRef = useRef<number | null>(null);
  const pendingRevealRef = useRef<string | null>(typeof window === "undefined" ? null : takePendingReveal());
  const streamElRef = useRef<string>("");

  // voice
  const vadRef = useRef<EnergyVAD | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const callActiveRef = useRef(false);
  const listeningRef = useRef(false);
  const startingRef = useRef(false);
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
    status === "connecting" || status === "listening" || status === "transcribing"
      ? "listening"
      : status === "thinking"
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
    startingRef.current = false;
    setAmplitude(0);
  }, []);

  const stopSpeaking = useCallback(() => {
    stopLocalSpeech();
    bargeRef.current?.stop();
    bargeRef.current = null;
    setSpokenSentence("");
    setSpeakingId(null);
    setAmplitude(0);
    if (callActiveRef.current) {
      // In a hands-free call an interruption hands the turn back to the visitor.
      void beginListening();
    } else {
      setStatus("idle");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speak = useCallback(
    (text: string, messageId?: string) => {
      if (typeof window === "undefined") return;
      setErrorMessage("");
      setSpeakingId(messageId ?? null);
      setStatus("speaking");
      const language = /[àèéìòù]/.test(text) ? "it" : "en";
      void speakLocal(text, language, {
        onSentence: (sentence) => {
          setSpokenSentence(sentence);
          setAmplitude(0.7);
        },
        onEngine: (engine) => {
          voiceEngineRef.current = engine;
        },
      })
        .catch(() => undefined)
        .then(() => {
          setSpokenSentence("");
          setSpeakingId(null);
          setAmplitude(0);
          if (callActiveRef.current) void beginListening();
          else setStatus("idle");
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
      const shouldSpeak = () => callActiveRef.current || Boolean((window as unknown as { __mindVoice?: boolean }).__mindVoice);

      setMessages((current) => {
        const next: BubbleMessage[] = [...current, { id: nextId(), role: "user", text: text || "(document)" }];
        persist(next);
        return next;
      });
      setValue("");
      setErrorMessage("");
      setStatus("thinking");
      abortRef.current = new AbortController();

      const history: MindTurn[] = messagesRef.current.slice(-8).map((message) => ({ role: message.role, text: message.text }));
      const context: MindContext = { turns: history, pagePath: path };
      const routeResult = route(text, context);

      // 1. Deterministic answers: no retrieval, no model, no latency.
      const fixed = deterministicAnswer(routeResult, context);
      if (fixed) {
        if (fixed.text) {
          setMessages((current) => {
            const next: BubbleMessage[] = [...current, { id: nextId(), role: "assistant", text: fixed.text }];
            persist(next);
            return next;
          });
          if (shouldSpeak()) speak(fixed.text);
          else setStatus("idle");
        } else {
          setStatus("idle");
        }
        return;
      }

      // 2. Deterministic tools.
      const tool = runTools(routeResult.question || routeResult.resolvedQuery, routeResult.language);
      if (tool) {
        const answer = tool.ok ? tool.text : tool.error ?? tool.text;
        setMessages((current) => {
          const next: BubbleMessage[] = [...current, { id: nextId(), role: "assistant", text: answer }];
          persist(next);
          return next;
        });
        if (shouldSpeak()) speak(answer);
        else setStatus("idle");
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
      setMessages((current) => {
        const streamingBubble = current.find((message) => message.streaming);
        const next = streamingBubble
          ? current.map((message) => (message.id === streamingBubble.id ? { ...message, text: finalText, sources, streaming: false } : message))
          : [...current, { id: nextId(), role: "assistant" as const, text: finalText, sources }];
        persist(next);
        return next;
      });

      if (shouldSpeak()) speak(finalText);
      else setStatus("idle");
      void origin;
    },
    [ensureKnowledge, path, persist, speak],
  );

  /* --------------------------------------------------------------- voice input */

  async function ensureSpeech() {
    // The page language is the hint the recogniser decodes with; it is re-read
    // on every turn so switching site language switches the voice too.
    setSTTLanguage(document.documentElement.lang || "en");
    if (sttReadyRef.current && isSTTLoaded()) return true;
    sttReadyRef.current = true;
    return loadSTT();
  }

  function leaveVoice() {
    turnRef.current += 1;
    setCallActive(false);
    callActiveRef.current = false;
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = false;
  }

  function voiceError(message: string) {
    leaveVoice();
    releaseMic();
    setHumanTranscript("");
    setHumanFinal(false);
    setSpokenSentence("");
    setErrorMessage(message);
    setStatus("error");
  }

  async function beginListening() {
    if (listeningRef.current || startingRef.current) return;
    startingRef.current = true;
    const turn = ++turnRef.current;
    setErrorMessage("");
    setStatus("connecting");
    setHumanTranscript("");
    setHumanFinal(false);
    setSpokenSentence("");

    if (!navigator.mediaDevices?.getUserMedia) {
      startingRef.current = false;
      voiceError("Voice input isn't available in this browser.");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (error) {
      startingRef.current = false;
      const denied = error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError");
      voiceError(denied ? "Microphone access is blocked." : "Microphone unavailable.");
      return;
    }

    // The visitor stopped or left while the browser was asking for the mic.
    if (turnRef.current !== turn) {
      stream.getTracks().forEach((track) => track.stop());
      startingRef.current = false;
      return;
    }

    startingRef.current = false;
    streamRef.current = stream;
    listeningRef.current = true;
    chunksRef.current = [];
    recordStartRef.current = Date.now();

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
    if (turnRef.current !== turn) {
      releaseMic();
      return;
    }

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
      // The visitor already left this turn (switched to typing, closed the
      // Mind): finish quietly, never resurrect a stale status or reply.
      if (turnRef.current !== turn) return;
      if (seconds < 0.35 || blob.size < 1200) {
        // Nothing was said: never submit empty audio.
        releaseMic();
        if (callActiveRef.current) {
          void beginListening();
        } else {
          setStatus("idle");
        }
        return;
      }
      setStatus("transcribing");
      setHumanFinal(true);
      const note = (kind: string, detail: string) => {
        console.debug(`[mind] ${kind}`, detail);
        const log = (window as unknown as { __mindTranscripts?: string[] }).__mindTranscripts ?? [];
        log.push(`${kind}: ${detail}`);
        (window as unknown as { __mindTranscripts?: string[] }).__mindTranscripts = log.slice(-12);
      };
      let transcript = "";
      let sttFailed = false;
      try {
        const ready = await ensureSpeech().catch(() => false);
        if (!ready || !isSTTLoaded()) throw new Error("stt_unavailable");
        transcript = await transcribeAudio(blob);
      } catch (error) {
        sttFailed = true;
        note("stt-error", error instanceof Error ? error.message : String(error));
      }
      if (turnRef.current !== turn) return;
      if (transcript.trim()) note("transcript", `${document.documentElement.lang.slice(0, 2)}\t${Math.round(seconds * 1000)}ms\t${transcript.trim()}`);
      if (sttFailed) {
        voiceError("Couldn't transcribe your voice. Try again.");
        return;
      }
      if (!transcript.trim()) {
        releaseMic();
        if (callActiveRef.current) {
          void beginListening();
        } else {
          setStatus("idle");
        }
        return;
      }
      setHumanTranscript(transcript.trim());
      releaseMic();
      setStatus("thinking");
      await ask(transcript.trim());
    };
    recorderRef.current = recorder;
    recorder.start();
    setStatus("listening");
  }

  function startVoiceQuestion() {
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = true;
    setTextMode(false);
    setCallActive(false);
    callActiveRef.current = false;
    setErrorMessage("");
    void beginListening();
  }

  function startCall() {
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = true;
    setTextMode(false);
    setCallActive(true);
    callActiveRef.current = true;
    setErrorMessage("");
    void beginListening();
  }

  function endCall() {
    leaveVoice();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        /* already stopped */
      }
    }
    stopSpeaking();
    releaseMic();
    setStatus("idle");
    setErrorMessage("");
    setHumanTranscript("");
    setHumanFinal(false);
    setSpokenSentence("");
  }

  function switchToText() {
    if (callActiveRef.current || status !== "idle") endCall();
    setTextMode(true);
  }

  function stopCurrent() {
    abortRef.current?.abort();
    turnRef.current++;
    if (status === "connecting" || status === "listening" || status === "transcribing") {
      leaveVoice();
      releaseMic();
      setHumanTranscript("");
      setHumanFinal(false);
      setStatus("idle");
      return;
    }
    if (status === "speaking") {
      stopSpeaking();
      return;
    }
    if (status === "thinking") {
      setHumanFinal(false);
      if (callActiveRef.current) void beginListening();
      else setStatus("idle");
      return;
    }
    setStatus("idle");
  }

  useEffect(() => () => {
    turnRef.current += 1;
    releaseMic();
  }, [releaseMic]);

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
    try {
      sessionStorage.setItem("mind-expanded", "true");
    } catch {
      /* ignore */
    }
    // Auto-initialize the local model in the background; never block.
    if (!modelReadyRef.current && canAutoDownloadModel()) {
      const capabilities = detectDevice();
      if (capabilities.tier !== "constrained") enableModel();
    }
    void ensureKnowledge();
    // Voice is the product: this deliberate click starts the call.
    setErrorMessage("");
    setHumanTranscript("");
    setHumanFinal(false);
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = true;
    setCallActive(true);
    callActiveRef.current = true;
    void beginListening();
  }, [ensureKnowledge]);

  function canAutoDownloadModel(): boolean {
    try {
      if (localStorage.getItem("mind-auto-model") === "0") return false;
    } catch {
      /* ignore */
    }
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    const conn = nav.connection;
    if (conn?.saveData) return false;
    const et = conn?.effectiveType;
    if (et && (et === "slow-2g" || et === "2g")) return false;
    return true;
  }

  const enableModel = useCallback(() => {
    const capabilities = detectDevice();
    if (capabilities.tier === "constrained" || modelReadyRef.current) return;
    const model = pickModelForDevice(capabilities);
    void loadLLM((_pct, state) => {
      if (state === "ready") modelReadyRef.current = true;
    }, model.id).catch(() => {
      /* ignore */
    });
  }, []);

  // Auto-initialize the local AI engine in the background on first mount.
  useEffect(() => {
    if (!canAutoDownloadModel()) return;
    const capabilities = detectDevice();
    if (capabilities.tier !== "constrained") {
      enableModel();
    }
  }, [enableModel]);

  const collapse = useCallback(() => {
    abortRef.current?.abort();
    turnRef.current += 1;
    setCallActive(false);
    callActiveRef.current = false;
    (window as unknown as { __mindVoice?: boolean }).__mindVoice = false;
    stopSpeaking();
    releaseMic();
    setStatus("idle");
    setErrorMessage("");
    setHumanTranscript("");
    setHumanFinal(false);
    setSpokenSentence("");
    clearGuidance();
    setExpanded(false);
    try {
      sessionStorage.setItem("mind-expanded", "false");
    } catch {
      /* ignore */
    }
  }, [clearGuidance, releaseMic, stopSpeaking]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && expanded) collapse();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [collapse, expanded]);

  // Expose activation to the announcement pill (the single entry point at
  // first paint). The pill lives outside this component, so it reaches us
  // through a window handle plus a fallback custom event.
  useEffect(() => {
    const w = window as unknown as { __mindActivate?: () => void };
    w.__mindActivate = () => {
      if (!expanded) activate();
    };
    const onOpen = () => {
      if (!expanded) activate();
    };
    window.addEventListener("mind:open", onOpen);
    return () => {
      delete w.__mindActivate;
      window.removeEventListener("mind:open", onOpen);
    };
  }, [activate, expanded]);

  if (path.startsWith("/admin")) return null;

  const showComposer = expanded && !cursor.visible;

  return (
    <>
      <MindCursor x={cursor.x} y={cursor.y} visible={cursor.visible} underline={underline} />

      {/* Immersive blur overlay when a conversation is open. */}
      {expanded && (
        <div
          aria-hidden="true"
          onClick={() => { if (!callActiveRef.current) collapse(); }}
          className="fixed inset-0 z-[50] bg-black/30 backdrop-blur-md transition-opacity duration-200"
          style={{ opacity: 1 }}
        />
      )}

      {expanded && (
      <div
        data-mind-root=""
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[55] flex flex-col-reverse items-center gap-2 bg-gradient-to-t from-preview-bg/80 to-transparent py-2"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="relative flex flex-col items-center">
          <button
            type="button"
            onClick={() => (expanded ? collapse() : activate())}
            onPointerEnter={() => {
              if (leaveTimerRef.current) {
                window.clearTimeout(leaveTimerRef.current);
                leaveTimerRef.current = null;
              }
              setHovered(true);
            }}
            onPointerLeave={() => {
              leaveTimerRef.current = window.setTimeout(() => setHovered(false), 150);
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

          {/* Hover pill before activation: text (left) + voice (right). */}
          {!expanded && (
            <div
              className="pointer-events-auto absolute left-1/2 bottom-full -translate-x-1/2 mb-2 flex items-center gap-0 rounded-xl border border-white/60 bg-white/70 px-1 py-1 shadow-lg backdrop-blur-md transition-all duration-150 ease-out"
              style={{
                opacity: hovered ? 1 : 0,
                transform: hovered ? "translateY(0)" : "translateY(4px)",
                pointerEvents: hovered ? "auto" : "none",
              }}
              onPointerEnter={() => setHovered(true)}
              onPointerLeave={() => {
                leaveTimerRef.current = window.setTimeout(() => setHovered(false), 150);
              }}
            >
              <button
                type="button"
                onClick={() => activate()}
                className="font-pixel flex h-8 w-8 items-center justify-center rounded-lg text-[#0877D8] transition-colors hover:bg-[#69B8ED]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
                aria-label="Text conversation"
                title="Text"
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                  <path d="M2 3h12v8H5l-3 3V3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="M5 6h6M5 8h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
              <span aria-hidden="true" className="h-5 w-px bg-[#69B8ED]/40" />
              <button
                type="button"
                onClick={() => {
                  activate();
                  startCall();
                }}
                className="font-pixel flex h-8 w-8 items-center justify-center rounded-lg text-[#0877D8] transition-colors hover:bg-[#69B8ED]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
                aria-label="Voice conversation"
                title="Voice"
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                  <path d="M2 8h1.5M4.5 5v6M7 3v10M9.5 5v6M12 7v2M14 8h-0.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Persistent discreet label after activation, with the full explanation on hover/focus. */}

        {/* Live voice transcript doubles as the composer in voice mode. */}
        {(showComposer || status !== "idle" || callActive || attachments.length > 0) && (
          <MindComposer
            value={value}
            onChange={setValue}
            onSubmit={submitText}
            status={status}
            errorMessage={errorMessage}
            humanTranscript={humanTranscript}
            humanFinal={humanFinal}
            spokenSentence={spokenSentence}
            callActive={callActive}
            textMode={textMode}
            attachments={attachments.map((item) => ({ id: item.id, name: item.name, size: item.size, state: item.state, error: item.error }))}
            onAttach={(files) => void handleFiles(files)}
            onRemoveAttachment={(id) => setAttachments((current) => current.filter((item) => item.id !== id))}
            onType={switchToText}
            onEnd={collapse}
            onStartVoice={startVoiceQuestion}
            onStartCall={startCall}
            onStop={stopCurrent}
            onEndCall={endCall}
            onStopSpeaking={stopSpeaking}
            onDismissAttachments={() => setAttachments([])}
          />
        )}
        {expanded && (
          <button
            type="button"
            onClick={() => {
              const next = !autoModel;
              setAutoModel(next);
              try { localStorage.setItem("mind-auto-model", next ? "1" : "0"); } catch { /* ignore */ }
              if (next && !modelReadyRef.current) enableModel();
            }}
            className="pointer-events-auto font-pixel text-[10px] text-[rgb(var(--tc-gray-1000))]/60 transition-colors hover:text-[#398ED5]"
          >
            {autoModel ? "AI model: auto" : "AI model: off (click to enable)"}
          </button>
        )}
      </div>
      )}

      <MindBubbles
        messages={messages}
        hidden={false}
        expanded={expanded}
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
        onDismiss={(id) => setMessages((current) => {
          const next = current.filter((item) => item.id !== id);
          persist(next);
          return next;
        })}
        onClearAll={() => {
          setMessages([]);
          persist([]);
        }}
        onContinue={!expanded && messages.length > 0 ? () => activate() : undefined}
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
