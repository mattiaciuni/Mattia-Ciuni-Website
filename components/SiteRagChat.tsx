"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { clearChatMessages, loadChatMessages, saveChatMessages } from "@/lib/chat-storage";
import { savePersonalization, loadPersonalization } from "@/lib/local-memory";
import { processDocument } from "@/lib/document-processor";
import { TopicDotArt } from "@/components/TopicDotArt";
import { AVAILABLE_MODELS } from "@/lib/model-registry";
import { EnergyVAD } from "@/lib/local-vad";
import { startPrivacyMonitor } from "@/lib/privacy-check";
import { bm25Retrieve, loadKnowledgeIndex, loadEmbeddings, hybridRetrieve, extractiveAnswer, type RagEntry, type ScoredEntry } from "@/lib/local-knowledge";
import { loadLLM, isLLMLoaded, generateText, unloadLLM } from "@/lib/local-llm";
import { loadSTT, isSTTLoaded, transcribeAudio, unloadSTT } from "@/lib/local-stt";

type Source = { title: string; url: string };
type ChatMessage = import("@/lib/chat-storage").ChatMessage;
type View = "profile" | "chat" | "call";

const TOPICS = [
  "ToMinds",
  "AI agents",
  "Payments",
  "Permission systems",
  "Know Computer",
  "Building in public",
  "Hiring",
  "Open source",
];

function initialPrompts(path: string) {
  if (path.startsWith("/thoughts/")) return ["Summarize this Thought", "Show me related Thoughts"];
  if (path.startsWith("/notes/")) return ["Summarize this Note", "Show me related Notes"];
  if (path.startsWith("/feedback/")) return ["What changed thanks to this feedback?", "Show me the Feedback index"];
  return ["Who is Mattia Ciuni?", "What is ToMinds?", "Show me the latest Notes"];
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function capabilities() {
  return {
    webgpu: typeof (navigator as any).gpu !== "undefined",
    wasm: typeof WebAssembly !== "undefined",
    speechSynthesis: typeof window !== "undefined" && "speechSynthesis" in window,
    mediaRecorder: typeof MediaRecorder !== "undefined",
    indexedDB: typeof indexedDB !== "undefined",
  };
}

export function SiteRagChat() {
  const [view, setView] = useState<View>("profile");
  const [expanded, setExpanded] = useState(false);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [path, setPath] = useState("/");
  const [recording, setRecording] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [callStatus, setCallStatus] = useState<"idle" | "listening" | "thinking" | "speaking">("idle");
  const [callTranscript, setCallTranscript] = useState("");
  const [handsFree, setHandsFree] = useState(false);
  const vadRef = useRef<EnergyVAD | null>(null);
  const [knowledge, setKnowledge] = useState<RagEntry[]>([]);
  const [knowledgeLoaded, setKnowledgeLoaded] = useState(false);
  const [embeddings, setEmbeddings] = useState<any>(null);
  const [llmStatus, setLlmStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [llmProgress, setLlmProgress] = useState(0);
  const [llmError, setLlmError] = useState("");
  const [selectedModel, setSelectedModel] = useState(AVAILABLE_MODELS[0].id);
  const [sttStatus, setSttStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [sttProgress, setSttProgress] = useState(0);
  const [consentLLM, setConsentLLM] = useState(false);
  const [consentSTT, setConsentSTT] = useState(false);
  const [attachmentText, setAttachmentText] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [muted, setMuted] = useState(false);
  const [online, setOnline] = useState(true);
  const [privacyReport, setPrivacyReport] = useState<{ passed: boolean; violations: string[] } | null>(null);
  const [personalization, setPersonalization] = useState<Record<string, any> | null>(null);
  const [showPersonalize, setShowPersonalize] = useState(false);
  const [personalizeStep, setPersonalizeStep] = useState(0);
  const [personalizeAnswers, setPersonalizeAnswers] = useState<string[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const callTimerRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const waveformRef = useRef<number[]>([]);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const caps = useMemo(() => capabilities(), []);

  // Load knowledge index on mount
  useEffect(() => {
    setPath(window.location.pathname.replace(/\/$/, "") || "/");
    void loadChatMessages().then((saved) => { if (saved.length) setMessages(saved); });
    void loadPersonalization().then((p) => { if (p) setPersonalization(p); });
    loadKnowledgeIndex()
      .then((entries) => { setKnowledge(entries); setKnowledgeLoaded(true); })
      .catch(() => setKnowledgeLoaded(false));
    loadEmbeddings().then((e) => { if (e) setEmbeddings(e); });
    // Register service worker for offline caching
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    setOnline(navigator.onLine);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, []);

  useEffect(() => {
    if (!messages.length) return;
    void saveChatMessages(messages);
  }, [messages]);

  useEffect(() => {
    if (!callActive) return;
    callTimerRef.current = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => { if (callTimerRef.current) window.clearInterval(callTimerRef.current); };
  }, [callActive]);

  const prompts = useMemo(() => initialPrompts(path), [path]);

  async function ask(value: string, attachment?: string) {
    const trimmed = value.trim();
    if (!trimmed && !attachment) return;
    const fullQuestion = attachment ? `${trimmed}\n\n[Attached document: ${attachmentName}]\n${attachment}` : trimmed;
    setQuestion("");
    setMessages((current) => [...current, { role: "user", text: trimmed || "(attachment)" }]);
    setBusy(true);
    setStreamingText("");
    abortRef.current = new AbortController();

    // Check tools first
    const toolResult = tryTool(fullQuestion);
    if (toolResult) {
      setMessages((current) => [...current, { role: "assistant", text: toolResult }]);
      setBusy(false);
      return;
    }

    try {
      // Local retrieval
      const sources = await hybridRetrieve(knowledge, fullQuestion, embeddings, 4);
      const sourceList = sources.map((s) => ({ title: s.title, url: s.url }));

      if (!isLLMLoaded() || !consentLLM) {
        // Extractive answer (no LLM)
        const answer = extractiveAnswer(fullQuestion, sources);
        setMessages((current) => [...current, { role: "assistant", text: answer, sources: sourceList }]);
        setBusy(false);
        return;
      }

      // LLM generation with RAG context
      const context = sources.map((s, i) => `SOURCE ${i + 1}\nTITLE: ${s.title}\nURL: ${s.url}\nCONTENT: ${s.content.slice(0, 500)}`).join("\n\n");
      const system = `You are the private site guide for Mattia Ciuni's personal website. Answer only from the provided sources. Be concise, warm, and cite sources. If the sources do not answer, say so.`;
      const prompt = `${system}\n\nQUESTION: ${trimmed}\n\nSITE SOURCES:\n${context || "No matching source."}\n\nANSWER:`;

      let accumulated = "";
      const answer = await generateText(prompt, (token) => {
        accumulated = token;
        setStreamingText(token);
      }, abortRef.current.signal);
      const finalAnswer = answer || accumulated || extractiveAnswer(fullQuestion, sources);
      setMessages((current) => [...current, { role: "assistant", text: finalAnswer, sources: sourceList }]);
      setStreamingText("");
    } catch (error) {
      if (error instanceof Error && error.message === "aborted") {
        setMessages((current) => [...current, { role: "assistant", text: "Stopped." }]);
      } else {
        const sources = await hybridRetrieve(knowledge, fullQuestion, embeddings, 4);
        const answer = extractiveAnswer(fullQuestion, sources);
        setMessages((current) => [...current, { role: "assistant", text: answer, sources: sources.map((s) => ({ title: s.title, url: s.url })) }]);
      }
      setStreamingText("");
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question, attachmentText || undefined);
  }

  function clearConversation() {
    setMessages([]);
    void clearChatMessages();
  }

  function stopGeneration() {
    abortRef.current?.abort();
  }

  // Capability detection + consent
  async function enableLLM() {
    setConsentLLM(true);
    setLlmStatus("loading");
    setLlmProgress(0);
    const ok = await loadLLM((pct, status) => {
      setLlmProgress(pct);
      if (status.startsWith("error")) setLlmError(status);
    }, selectedModel);
    setLlmStatus(ok ? "ready" : "error");
  }

  async function enableSTT() {
    setConsentSTT(true);
    setSttStatus("loading");
    setSttProgress(0);
    const ok = await loadSTT((pct) => setSttProgress(pct));
    setSttStatus(ok ? "ready" : "error");
  }

  // Voice recording
  function startRecording() {
    if (!caps.mediaRecorder) { alert("Recording not supported."); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      // Set up analyser for waveform
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      waveformRef.current = [];
      const captureWaveform = () => {
        if (!analyserRef.current) return;
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        waveformRef.current.push(avg);
        if (recording) requestAnimationFrame(captureWaveform);
      };
      captureWaveform();

      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (isSTTLoaded()) {
          const text = await transcribeAudio(blob);
          setQuestion(text);
        } else {
          // Fallback: just show that recording happened
          setQuestion("(voice recorded; enable local STT for transcription)");
        }
        setRecording(false);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
    }).catch(() => {
      alert("Microphone access denied.");
    });
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
  }

  // Attachment handling
  async function handleAttachment(file: File) {
    if (file.size > 10 * 1024 * 1024) { alert("File too large (max 10MB)."); return; }
    setAttachmentName(file.name + " (reading...)");
    const result = await processDocument(file);
    if (result.error) {
      alert("Failed to read file: " + result.error);
      setAttachmentName("");
      return;
    }
    setAttachmentText(result.text);
    setAttachmentName(file.name);
  }

  function clearAttachment() {
    setAttachmentText("");
    setAttachmentName("");
  }

  // Call controls
  const callStreamRef = useRef<MediaStream | null>(null);
  const callRecorderRef = useRef<MediaRecorder | null>(null);
  const callChunksRef = useRef<Blob[]>([]);

  function startCall() {
    setCallActive(true);
    setCallSeconds(0);
    setTranscript("");
    setCallTranscript("");
    setCallStatus("idle");
  }

  function endCall() {
    setCallActive(false);
    if (callTimerRef.current) window.clearInterval(callTimerRef.current);
    if (callRecorderRef.current && callRecorderRef.current.state !== "inactive") {
      callRecorderRef.current.stop();
    }
    if (vadRef.current) { vadRef.current.stop(); vadRef.current = null; }
    if (callStreamRef.current) {
      callStreamRef.current.getTracks().forEach((t) => t.stop());
      callStreamRef.current = null;
    }
    window.speechSynthesis?.cancel();
    setCallStatus("idle");
  }

  async function callListen() {
    if (!caps.mediaRecorder) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      callStreamRef.current = stream;
      const mr = new MediaRecorder(stream);
      callChunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) callChunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        callStreamRef.current = null;
        const blob = new Blob(callChunksRef.current, { type: "audio/webm" });
        setCallStatus("thinking");
        try {
          let text = "";
          if (isSTTLoaded()) {
            text = await transcribeAudio(blob);
          } else {
            text = "(voice not transcribed; enable local STT)";
          }
          setCallTranscript(text);
          setTranscript(text);
          // Generate response
          const sources = await hybridRetrieve(knowledge, text, embeddings, 4);
          const sourceList = sources.map((s) => ({ title: s.title, url: s.url }));
          let answer = "";
          if (isLLMLoaded() && consentLLM) {
            const context = sources.map((s, i) => `SOURCE ${i + 1}\nTITLE: ${s.title}\nCONTENT: ${s.content.slice(0, 500)}`).join("\n\n");
            const prompt = `You are Mattia Ciuni's AI. Answer concisely from sources.\n\nQUESTION: ${text}\n\nSOURCES:\n${context}\n\nANSWER:`;
            answer = await generateText(prompt);
          } else {
            answer = extractiveAnswer(text, sources);
          }
          setMessages((current) => [...current, { role: "user", text }, { role: "assistant", text: answer, sources: sourceList }]);
          setCallStatus("speaking");
          speakText(answer);
          // Wait for speech to finish
          const checkSpeech = setInterval(() => {
            if (!window.speechSynthesis?.speaking) {
              clearInterval(checkSpeech);
              setCallStatus("idle");
            }
          }, 200);
        } catch (e) {
          setCallStatus("idle");
        }
      };
      callRecorderRef.current = mr;
      mr.start();
      setCallStatus("listening");
    } catch (e) {
      alert("Microphone access denied.");
    }
  }

  function callStopListening() {
    if (callRecorderRef.current && callRecorderRef.current.state !== "inactive") {
      callRecorderRef.current.stop();
    }
  }

  async function startHandsFree() {
    if (!caps.mediaRecorder) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      callStreamRef.current = stream;
      const vad = new EnergyVAD(0.015, (speaking) => {
        if (speaking) {
          // Start recording
          if (!callRecorderRef.current || callRecorderRef.current.state === "inactive") {
            const mr = new MediaRecorder(stream);
            callChunksRef.current = [];
            mr.ondataavailable = (e) => { if (e.data.size > 0) callChunksRef.current.push(e.data); };
            mr.onstop = async () => {
              const blob = new Blob(callChunksRef.current, { type: "audio/webm" });
              setCallStatus("thinking");
              try {
                let text = "";
                if (isSTTLoaded()) text = await transcribeAudio(blob);
                else text = "(enable STT)";
                setCallTranscript(text);
                const sources = await hybridRetrieve(knowledge, text, embeddings, 4);
                const sourceList = sources.map((s) => ({ title: s.title, url: s.url }));
                let answer = "";
                if (isLLMLoaded() && consentLLM) {
                  const context = sources.map((s, i) => `SOURCE ${i + 1}\nTITLE: ${s.title}\nCONTENT: ${s.content.slice(0, 500)}`).join("\n\n");
                  const prompt = `You are Mattia Ciuni's AI. Answer concisely.\n\nQUESTION: ${text}\n\nSOURCES:\n${context}\n\nANSWER:`;
                  answer = await generateText(prompt);
                } else {
                  answer = extractiveAnswer(text, sources);
                }
                setMessages((current) => [...current, { role: "user", text }, { role: "assistant", text: answer, sources: sourceList }]);
                setCallStatus("speaking");
                speakText(answer);
                const checkSpeech = setInterval(() => {
                  if (!window.speechSynthesis?.speaking) { clearInterval(checkSpeech); setCallStatus("idle"); }
                }, 200);
              } catch { setCallStatus("idle"); }
            };
            callRecorderRef.current = mr;
            mr.start();
            setCallStatus("listening");
          }
        } else {
          // Stop recording after silence
          if (callRecorderRef.current && callRecorderRef.current.state !== "inactive") {
            callRecorderRef.current.stop();
          }
        }
      });
      vadRef.current = vad;
      await vad.start(stream);
      setCallActive(true);
      setCallSeconds(0);
      setCallStatus("idle");
    } catch (e) {
      alert("Microphone access denied.");
    }
  }

  function speakText(text: string) {
    if (!caps.speechSynthesis || muted) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    window.speechSynthesis.speak(u);
  }

  // Tools
  function tryTool(q: string): string | null {
    // Calculator
    const calcMatch = q.match(/calculate\s+(.+)/i) || q.match(/what is\s+([\d\s+\-*/().]+)/i);
    if (calcMatch) {
      try {
        const expr = calcMatch[1].replace(/[^0-9+\-*/().\s]/g, "");
        // eslint-disable-next-line no-eval
        const result = Function(`"use strict"; return (${expr})`)();
        return `Result: ${result}`;
      } catch {}
    }
    // Navigation
    if (/\b(go to|open|show)\s+(thoughts|notes|feedback|home)/i.test(q)) {
      const m = q.match(/\b(thoughts|notes|feedback|home)\b/i);
      if (m) {
        const map: Record<string, string> = { thoughts: "/thoughts/", notes: "/notes/", feedback: "/feedback/", home: "/" };
        const url = map[m[1].toLowerCase()];
        if (url) { window.location.assign(url); return `Navigating to ${url}`; }
      }
    }
    return null;
  }

  if (path.startsWith("/admin")) return null;

  // ---- Collapsed ----
  if (!expanded) {
    return (
      <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2">
        <form onSubmit={submit} className="flex items-center gap-2 rounded-full border border-gray-300 bg-preview-bg px-3 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur">
          <label className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-gray-1000 hover:text-gray-1200">
            <input type="file" className="hidden" accept=".txt,.md,.csv,.json,.pdf,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.gif,.webp,.mp3,.wav,.ogg" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleAttachment(f); }} />
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
          </label>
          <input
            ref={inputRef}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask Mattia Ciuni anything..."
            className="min-w-[180px] max-w-[300px] bg-transparent text-sm outline-none placeholder:text-gray-1000/60 sm:min-w-[260px]"
            disabled={busy}
          />
          {attachmentName && (
            <button type="button" onClick={clearAttachment} className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] text-gray-1000">
              {attachmentName} ×
            </button>
          )}
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            aria-label={recording ? "Stop recording" : "Voice input"}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${recording ? "bg-red-500 text-white" : "text-gray-1000 hover:text-gray-1200"}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>
          </button>
          {question.trim() || attachmentText ? (
            <button type="submit" disabled={busy} aria-label="Send" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#398ED5] text-white transition-opacity disabled:opacity-25">
              {busy ? "■" : "↑"}
            </button>
          ) : (
            <button type="button" onClick={() => setExpanded(true)} aria-label="Open Mind" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#398ED5] text-white transition-opacity hover:opacity-80">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
            </button>
          )}
          <button type="button" onClick={() => setExpanded(true)} className="ml-1 text-[10px] text-gray-1000/60">ToMinds</button>
        </form>
      </div>
    );
  }

  // ---- Expanded ----
  return (
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 w-[min(440px,calc(100vw-2rem))]">
      <div className="flex flex-col overflow-hidden rounded-2xl border border-gray-300 bg-preview-bg shadow-[0_18px_70px_rgba(0,0,0,0.18)]" style={{ height: "min(680px, calc(100dvh - 2rem))" }}>
        <header className="flex shrink-0 items-center justify-between border-b border-gray-200 px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-[#398ED5]" />
            <div>
              <p className="font-serif text-lg leading-none">Mattia Ciuni</p>
              <p className="mt-0.5 text-[10px] text-gray-1000">AI representation · based on public knowledge</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={clearConversation} className="rounded-full px-2 py-1 text-xs text-gray-1000 hover:text-gray-1200" aria-label="New conversation">New</button>
            <button type="button" onClick={async () => { const data = await import("@/lib/local-memory").then((m) => m.exportConversations()); const blob = new Blob([data], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "conversation.json"; a.click(); URL.revokeObjectURL(url); }} className="rounded-full px-2 py-1 text-xs text-gray-1000 hover:text-gray-1200" aria-label="Export">Export</button>
            <button type="button" onClick={() => setExpanded(false)} className="rounded-full px-2 py-1 text-xl leading-none text-gray-1000 hover:text-gray-1200" aria-label="Minimize">×</button>
          </div>
        </header>

        <nav className="flex shrink-0 gap-1 border-b border-gray-200 px-4 py-2">
          {(["profile", "chat", "call"] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`rounded-full px-3 py-1 text-xs capitalize transition-colors ${view === v ? "bg-gray-1200 text-gray-background" : "text-gray-1000 hover:text-gray-1200"}`}
            >
              {v}
            </button>
          ))}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {view === "profile" && (
            <div className="space-y-5">
              <div>
                <p className="font-serif text-2xl">Mattia Ciuni</p>
                <p className="text-sm text-gray-1000">Founder & CEO of ToMinds</p>
                <p className="mt-3 text-sm leading-relaxed text-gray-1000">
                  Building intelligence. Staying human. A personal context layer for the AI era.
                </p>
              </div>

              {/* LLM enable */}
              <div className="rounded-xl border border-gray-200 p-3">
                <p className="text-xs font-medium text-gray-1200">Local AI model</p>
                <p className="mt-1 text-[11px] text-gray-1000">
                  {llmStatus === "ready" ? "Ready. Runs on your device." :
                   llmStatus === "loading" ? `Downloading... ${llmProgress}%` :
                   llmStatus === "error" ? `Error: ${llmError}` :
                   "Not loaded. Enable for generative answers."}
                </p>
                {llmStatus !== "ready" && llmStatus !== "loading" && (
                  <>
                    <select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)} className="mt-2 w-full rounded-lg border border-gray-300 bg-transparent px-2 py-1 text-xs text-gray-1200">
                      {AVAILABLE_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} ({m.size}, {m.languages})</option>
                      ))}
                    </select>
                    <button type="button" onClick={enableLLM} className="mt-2 rounded-full bg-[#398ED5] px-3 py-1 text-xs text-white">
                      Enable local AI
                    </button>
                  </>
                )}
                {llmStatus === "loading" && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                    <div className="h-full bg-[#398ED5] transition-all" style={{ width: `${llmProgress}%` }} />
                  </div>
                )}
              </div>

              {/* STT enable */}
              <div className="rounded-xl border border-gray-200 p-3">
                <p className="text-xs font-medium text-gray-1200">Local speech recognition</p>
                <p className="mt-1 text-[11px] text-gray-1000">
                  {sttStatus === "ready" ? "Ready." :
                   sttStatus === "loading" ? `Downloading... ${sttProgress}%` :
                   sttStatus === "error" ? "Error loading." :
                   "Not loaded."}
                </p>
                {sttStatus !== "ready" && sttStatus !== "loading" && (
                  <button type="button" onClick={enableSTT} className="mt-2 rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-1000">
                    Enable (~75MB download)
                  </button>
                )}
              </div>

              <div>
                <p className="mb-2 text-xs uppercase tracking-wider text-gray-1000">Ask me about</p>
                <div className="flex flex-wrap gap-2">
                  {TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => { setView("chat"); void ask(`Tell me about ${t}`); }}
                      className="flex items-center gap-2 rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-1000 hover:border-gray-1200 hover:text-gray-1200"
                    >
                      <TopicDotArt label={t} size={24} />
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs uppercase tracking-wider text-gray-1000">Perspectives</p>
                <p className="text-sm text-gray-1000">Select a topic above to start a conversation grounded in published content.</p>
              </div>

              {/* Personalization */}
              <div className="rounded-xl border border-gray-200 p-3">
                <p className="text-xs font-medium text-gray-1200">Tailor my Mind to you</p>
                {!personalization && !showPersonalize && (
                  <button type="button" onClick={() => { setShowPersonalize(true); setPersonalizeStep(0); setPersonalizeAnswers([]); }} className="mt-2 rounded-full bg-[#398ED5] px-3 py-1 text-xs text-white">Start</button>
                )}
                {personalization && !showPersonalize && (
                  <div className="mt-2">
                    <p className="text-[11px] text-gray-1000">Personalized. Depth: {personalization.depth || "balanced"}.</p>
                    <button type="button" onClick={() => { setShowPersonalize(true); setPersonalizeStep(0); setPersonalizeAnswers([]); }} className="mt-1 text-[10px] text-gray-1000 hover:text-gray-1200">Redo</button>
                  </div>
                )}
                {showPersonalize && (
                  <div className="mt-2 space-y-2">
                    {personalizeStep === 0 && (
                      <>
                        <p className="text-[11px] text-gray-1000">What brings you here?</p>
                        <div className="flex flex-wrap gap-1">
                          {["Learning", "Research", "Curiosity", "Work"].map((o) => (
                            <button key={o} type="button" onClick={() => { setPersonalizeAnswers([o]); setPersonalizeStep(1); }} className="rounded-full border border-gray-300 px-2 py-0.5 text-[10px] text-gray-1000">{o}</button>
                          ))}
                        </div>
                      </>
                    )}
                    {personalizeStep === 1 && (
                      <>
                        <p className="text-[11px] text-gray-1000">Preferred depth?</p>
                        <div className="flex flex-wrap gap-1">
                          {["Brief", "Balanced", "Deep"].map((o) => (
                            <button key={o} type="button" onClick={() => { setPersonalizeAnswers((a) => [...a, o]); setPersonalizeStep(2); }} className="rounded-full border border-gray-300 px-2 py-0.5 text-[10px] text-gray-1000">{o}</button>
                          ))}
                        </div>
                      </>
                    )}
                    {personalizeStep === 2 && (
                      <>
                        <p className="text-[11px] text-gray-1000">Topics of interest?</p>
                        <div className="flex flex-wrap gap-1">
                          {["AI", "Payments", "Writing", "Career"].map((o) => (
                            <button key={o} type="button" onClick={async () => {
                              const answers = [...personalizeAnswers, o];
                              const data = { goal: answers[0], depth: answers[1].toLowerCase(), topic: answers[2] };
                              await savePersonalization(data);
                              setPersonalization(data);
                              setShowPersonalize(false);
                            }} className="rounded-full border border-gray-300 px-2 py-0.5 text-[10px] text-gray-1000">{o}</button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Capabilities */}
              <div className="rounded-xl border border-gray-200 p-3">
                <p className="text-xs font-medium text-gray-1200">Device capabilities</p>
                <ul className="mt-1 space-y-0.5 text-[11px] text-gray-1000">
                  <li>WebGPU: {caps.webgpu ? "yes" : "no"}</li>
                  <li>WASM: {caps.wasm ? "yes" : "no"}</li>
                  <li>Speech synthesis: {caps.speechSynthesis ? "yes" : "no"}</li>
                  <li>MediaRecorder: {caps.mediaRecorder ? "yes" : "no"}</li>
                  <li>Knowledge loaded: {knowledgeLoaded ? `${knowledge.length} pages` : "no"}</li>
                </ul>
              </div>

              {/* Memory controls */}
              <div className="rounded-xl border border-gray-200 p-3">
                <p className="text-xs font-medium text-gray-1200">Memory & data</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={clearConversation} className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-1000">Clear conversations</button>
                  <button type="button" onClick={() => { unloadLLM(); setLlmStatus("idle"); setConsentLLM(false); }} className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-1000">Remove model</button>
                  <button type="button" onClick={() => { unloadSTT(); setSttStatus("idle"); setConsentSTT(false); }} className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-1000">Remove STT</button>
                </div>
                <p className="mt-2 text-[10px] text-gray-1000/80">All data stays on this device. No audio or conversations are uploaded.</p>
                <button type="button" onClick={() => {
                  const monitor = startPrivacyMonitor();
                  // Run a quick test: ask a question
                  setTimeout(() => {
                    const report = monitor.stop();
                    setPrivacyReport(report);
                  }, 2000);
                }} className="mt-2 rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-1000">Run privacy check</button>
                {privacyReport && (
                  <p className={`mt-1 text-[10px] ${privacyReport.passed ? "text-green-600" : "text-red-500"}`}>
                    {privacyReport.passed ? "No violations detected." : `Violations: ${privacyReport.violations.join(", ")}`}
                  </p>
                )}
              </div>
            </div>
          )}

          {view === "chat" && (
            <div className="space-y-4">
              {!messages.length && (
                <div className="pt-6 text-center">
                  <p className="font-serif text-xl">What would you like to know?</p>
                  <p className="mx-auto mt-2 max-w-[280px] text-sm text-gray-1000">Ask about Mattia, ToMinds, the Thoughts, the Notes, or anything published here.</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {prompts.map((p) => (
                      <button key={p} type="button" onClick={() => void ask(p)} className="rounded-full border border-gray-300 px-3 py-1.5 text-xs text-gray-1000 hover:border-gray-1200 hover:text-gray-1200">{p}</button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div className={message.role === "user" ? "max-w-[84%] rounded-2xl rounded-br-md bg-[#398ED5] px-4 py-2.5 text-sm leading-relaxed text-white" : "max-w-[94%] text-[15px] leading-relaxed text-gray-1200"}>
                    {message.text}
                    {message.sources?.length ? (
                      <div className="mt-2 space-y-1 border-t border-gray-200 pt-2 text-xs text-gray-1000">
                        {message.sources.slice(0, 3).map((source) => (
                          <Link key={source.url} href={source.url} className="block underline decoration-gray-300 underline-offset-2 hover:text-gray-1200">
                            Read: {source.title}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                    {message.role === "assistant" && (
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => { navigator.clipboard?.writeText(message.text); }} className="text-[10px] text-gray-1000 hover:text-gray-1200">Copy</button>
                        <button type="button" onClick={() => speakText(message.text)} className="text-[10px] text-gray-1000 hover:text-gray-1200">Speak</button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {streamingText && (
                <div className="flex justify-start">
                  <div className="max-w-[94%] text-[15px] leading-relaxed text-gray-1200">{streamingText}<span className="ml-0.5 inline-block h-4 w-px animate-pulse bg-gray-1200" /></div>
                </div>
              )}
              {busy && !streamingText && <div className="flex items-center gap-1 text-gray-1000" aria-label="Thinking"><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:120ms]" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:240ms]" /></div>}
              {busy && (
                <div className="flex justify-center">
                  <button type="button" onClick={stopGeneration} className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-1000">Stop</button>
                </div>
              )}
            </div>
          )}

          {view === "call" && (
            <div className="flex flex-col items-center justify-center space-y-6 py-8">
              <div className={`h-24 w-24 rounded-full ${callActive ? "animate-pulse bg-[#398ED5]/40" : "bg-[#398ED5]/20"}`} />
              <p className="font-serif text-2xl">{callActive ? formatTime(callSeconds) : "Ready to talk"}</p>
              <p className="text-sm text-gray-1000">AI representation of Mattia Ciuni</p>
              {transcript && <p className="max-w-[280px] text-center text-sm text-gray-1000">{transcript}</p>}
              <div className="flex gap-3">
                {!callActive ? (
                  <button type="button" onClick={handsFree ? startHandsFree : startCall} className="rounded-full bg-[#398ED5] px-6 py-2.5 text-sm text-white">Start call</button>
                ) : (
                  <>
                    {callStatus === "idle" && (
                      <button type="button" onClick={callListen} className="rounded-full bg-[#398ED5] px-6 py-2.5 text-sm text-white">Listen</button>
                    )}
                    {callStatus === "listening" && (
                      <button type="button" onClick={callStopListening} className="rounded-full bg-red-500 px-6 py-2.5 text-sm text-white">Stop & send</button>
                    )}
                    {callStatus === "thinking" && (
                      <button type="button" disabled className="rounded-full bg-gray-400 px-6 py-2.5 text-sm text-white">Thinking...</button>
                    )}
                    {callStatus === "speaking" && (
                      <button type="button" onClick={() => { window.speechSynthesis?.cancel(); setCallStatus("idle"); }} className="rounded-full bg-gray-400 px-6 py-2.5 text-sm text-white">Interrupt</button>
                    )}
                    <button type="button" onClick={endCall} className="rounded-full border border-gray-300 px-4 py-2.5 text-sm text-gray-1000">End call</button>
                  </>
                )}
              </div>
              {callStatus === "listening" && <p className="text-xs text-[#398ED5] animate-pulse">Listening...</p>}
              <label className="flex items-center gap-2 text-xs text-gray-1000">
                <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} />
                Hands-free (VAD)
              </label>
              {callTranscript && <p className="max-w-[280px] text-center text-xs text-gray-1000">You: {callTranscript}</p>}
              <p className="text-xs text-gray-1000/80">
                {caps.speechSynthesis ? "TTS uses local browser voices." : "Speech synthesis not available."}
                {" "}Voice calls use local processing where available.
              </p>
              {!caps.speechSynthesis && (
                <p className="text-xs text-red-500">Speech synthesis unavailable on this device.</p>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-gray-200 px-4 pb-4 pt-3">
          <form onSubmit={submit} className="flex items-center gap-2 rounded-xl border border-gray-300 px-3 py-2 focus-within:border-gray-1200">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Message Mattia Ciuni AI..."
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-1000/60"
              disabled={busy}
            />
            <button type="submit" disabled={busy || (!question.trim() && !attachmentText)} aria-label="Send" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-1200 text-sm text-gray-background transition-opacity disabled:opacity-25">
              ↑
            </button>
          </form>
          <p className="mt-2 text-center text-[10px] text-gray-1000/80">AI representation of Mattia Ciuni. {online ? "Online" : "Offline"} · Local processing.</p>
        </div>
      </div>
    </div>
  );
}