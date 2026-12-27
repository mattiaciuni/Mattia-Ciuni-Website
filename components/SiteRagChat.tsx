"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { clearChatMessages, loadChatMessages, saveChatMessages } from "@/lib/chat-storage";

type Source = { title: string; url: string };
type ChatMessage = import("@/lib/chat-storage").ChatMessage;

type View = "profile" | "chat" | "call";

const promptsByPath: Record<string, string[]> = {
  "/": ["Who is Mattia Ciuni?", "What is ToMinds?", "Show me the latest Notes"],
  "/thoughts/": ["What is Mattia building?", "Show me the latest Thought"],
  "/notes/": ["What are the Notes about?", "Show me the latest Note"],
  "/feedback/": ["What is the Feedback series?", "How do I send feedback?", "Show me the latest exchange"],
};

function initialPrompts(path: string) {
  if (promptsByPath[path]) return promptsByPath[path];
  if (path.startsWith("/thoughts/")) return ["Summarize this Thought", "Show me related Thoughts"];
  if (path.startsWith("/notes/")) return ["Summarize this Note", "Show me related Notes"];
  if (path.startsWith("/feedback/")) return ["What changed thanks to this feedback?", "Show me the Feedback index"];
  return ["Who is Mattia Ciuni?", "What is ToMinds?"];
}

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

export function SiteRagChat() {
  const [view, setView] = useState<View>("profile");
  const [expanded, setExpanded] = useState(false);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typingIndex, setTypingIndex] = useState<number | null>(null);
  const [path, setPath] = useState("/");
  const [recording, setRecording] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const callTimerRef = useRef<any>(null);

  useEffect(() => {
    setPath(window.location.pathname.replace(/\/$/, "") || "/");
    void loadChatMessages().then((saved) => { if (saved.length) setMessages(saved); });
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

  async function ask(value: string) {
    const trimmed = value.trim();
    if (!trimmed || busy) return;
    setQuestion("");
    setMessages((current) => [...current, { role: "user", text: trimmed }]);
    setBusy(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, path }),
      });
      const data = (await response.json()) as { answer?: string; sources?: Source[]; navigateTo?: string | null };
      if (!response.ok) throw new Error(data.answer || "The site guide is unavailable right now.");
      const answer = data.answer || "I could not find that in the site's published content.";
      setMessages((current) => [...current, { role: "assistant", text: answer, sources: data.sources }]);
      setTypingIndex(messages.length + 1);
      if (data.navigateTo) {
        window.setTimeout(() => {
          if (data.navigateTo?.startsWith("/")) window.location.assign(data.navigateTo);
        }, 250);
      }
    } catch (error) {
      setMessages((current) => [...current, { role: "assistant", text: error instanceof Error ? error.message : "Something went wrong. Try again." }]);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  function clearConversation() {
    setMessages([]);
    setTypingIndex(null);
    void clearChatMessages();
  }

  function startRecording() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert("Speech recognition not supported in this browser."); return; }
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.onresult = (e: any) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setQuestion(t);
    };
    rec.onend = () => setRecording(false);
    recognitionRef.current = rec;
    rec.start();
    setRecording(true);
  }

  function stopRecording() {
    recognitionRef.current?.stop();
    setRecording(false);
  }

  function startCall() {
    setCallActive(true);
    setCallSeconds(0);
    setTranscript("");
  }

  function endCall() {
    setCallActive(false);
    if (callTimerRef.current) window.clearInterval(callTimerRef.current);
  }

  function formatTime(s: number) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  }

  if (path.startsWith("/admin")) return null;

  // Collapsed composer
  if (!expanded) {
    return (
      <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2">
        <form
          onSubmit={submit}
          className="flex items-center gap-2 rounded-full border border-gray-300 bg-preview-bg px-3 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur"
        >
          <button type="button" aria-label="Attach file" className="flex h-8 w-8 items-center justify-center rounded-full text-gray-1000 hover:text-gray-1200">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
          </button>
          <input
            ref={inputRef}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask Mattia Ciuni anything..."
            className="min-w-[200px] max-w-[320px] bg-transparent text-sm outline-none placeholder:text-gray-1000/60 sm:min-w-[280px]"
            disabled={busy}
          />
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            aria-label={recording ? "Stop recording" : "Voice input"}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${recording ? "bg-red-500 text-white" : "text-gray-1000 hover:text-gray-1200"}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>
          </button>
          {question.trim() ? (
            <button type="submit" disabled={busy} aria-label="Send" className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-1200 text-gray-background transition-opacity disabled:opacity-25">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
            </button>
          ) : (
            <button type="button" onClick={() => setExpanded(true)} aria-label="Voice call" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#398ED5] text-white transition-opacity hover:opacity-80">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
            </button>
          )}
          <button type="button" onClick={() => setExpanded(true)} aria-label="Expand" className="ml-1 text-[10px] text-gray-1000/60">
            ToMinds
          </button>
        </form>
      </div>
    );
  }

  // Expanded widget
  return (
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 w-[min(420px,calc(100vw-2rem))]">
      <div className="flex flex-col overflow-hidden rounded-2xl border border-gray-300 bg-preview-bg shadow-[0_18px_70px_rgba(0,0,0,0.18)]" style={{ height: "min(640px, calc(100dvh - 2rem))" }}>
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
              <div>
                <p className="mb-2 text-xs uppercase tracking-wider text-gray-1000">Ask me about</p>
                <div className="flex flex-wrap gap-2">
                  {TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => { setView("chat"); void ask(`Tell me about ${t}`); }}
                      className="rounded-full border border-gray-300 px-3 py-1.5 text-xs text-gray-1000 hover:border-gray-1200 hover:text-gray-1200"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs uppercase tracking-wider text-gray-1000">Perspectives</p>
                <p className="text-sm text-gray-1000">Select a topic above to start a conversation.</p>
              </div>
            </div>
          )}

          {view === "chat" && (
            <div className="space-y-4">
              {!messages.length && (
                <div className="pt-6 text-center">
                  <p className="font-serif text-xl">What would you like to know?</p>
                  <p className="mx-auto mt-2 max-w-[280px] text-sm text-gray-1000">Ask about Mattia, ToMinds, the Thoughts, the Notes, or anything published here.</p>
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
                  </div>
                </div>
              ))}
              {busy && <div className="flex items-center gap-1 text-gray-1000" aria-label="Thinking"><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:120ms]" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:240ms]" /></div>}
            </div>
          )}

          {view === "call" && (
            <div className="flex flex-col items-center justify-center space-y-6 py-8">
              <div className="h-24 w-24 rounded-full bg-[#398ED5]/20" />
              <p className="font-serif text-2xl">{callActive ? formatTime(callSeconds) : "Ready to talk"}</p>
              <p className="text-sm text-gray-1000">AI representation of Mattia Ciuni</p>
              {transcript && <p className="max-w-[280px] text-center text-sm text-gray-1000">{transcript}</p>}
              <div className="flex gap-3">
                {!callActive ? (
                  <button type="button" onClick={startCall} className="rounded-full bg-[#398ED5] px-6 py-2.5 text-sm text-white">Start call</button>
                ) : (
                  <>
                    <button type="button" onClick={endCall} className="rounded-full bg-red-500 px-6 py-2.5 text-sm text-white">End call</button>
                  </>
                )}
              </div>
              <p className="text-xs text-gray-1000/80">Voice calls use browser speech APIs. No audio is uploaded.</p>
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
            <button type="submit" disabled={busy || !question.trim()} aria-label="Send" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-1200 text-sm text-gray-background transition-opacity disabled:opacity-25">
              ↑
            </button>
          </form>
          <p className="mt-2 text-center text-[10px] text-gray-1000/80">AI representation of Mattia Ciuni. Answers come from published content.</p>
        </div>
      </div>
    </div>
  );
}
