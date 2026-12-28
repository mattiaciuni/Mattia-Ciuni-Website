"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  audioCategories,
  audioEpisodes,
  audioLanguages,
  audioTags,
  formatAudioDurationLong,
  formatAudioTime,
  getAudioEpisode,
  type AudioEpisode,
} from "@/lib/audio";
import { audioUi, type AudioUi } from "@/lib/audio-ui";
import {
  audioActions,
  availableSpeeds,
  resumeTimeFor,
  selectRemainingSeconds,
  useAudio,
  type AudioState,
} from "@/lib/audio-store";
import { LOCALES, type Locale } from "@/lib/i18n";

const HEAVEN = {
  ice: [230, 245, 255],
  heaven: [143, 205, 244],
  sky: [105, 184, 237],
  azure: [57, 142, 213],
  deep: [8, 119, 216],
} as const;

function rgba(rgb: readonly [number, number, number], alpha: number) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}

function mix(a: readonly [number, number, number], b: readonly [number, number, number], t: number): [number, number, number] {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}

/** Square Heaven Blue microdot waveform, drawn from the real audio RMS buckets. */
function MicrodotWaveform({
  waveform,
  progress,
  label,
}: {
  waveform: number[];
  progress: number;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const update = () => setDark(root.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 288;
    const H = 36;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cols = 72;
    const cell = 4;
    const square = 3;
    const rows = 9;
    const p = Math.max(0, Math.min(1, progress));
    const currentCol = p > 0 ? Math.min(cols - 1, Math.floor(p * cols)) : -1;
    for (let col = 0; col < cols; col++) {
      const value = waveform[col] ?? 0;
      if (value <= 0.01) continue;
      const litRows = Math.max(1, Math.round(value * rows));
      const played = col < currentCol || (p >= 1 && col <= currentCol);
      for (let row = 0; row < litRows; row++) {
        const y = (rows - 1 - row) * cell;
        let color: string;
        if (dark) {
          // Dark mode: Deep shadows, luminous Heaven/Ice toward the played edge.
          color = played
            ? rgba(mix(HEAVEN.heaven, HEAVEN.ice, col / cols), 0.95)
            : rgba(HEAVEN.sky, 0.34 + row * 0.035);
        } else {
          // Light mode: Heaven/Sky in waiting, Azure/Deep for what has played.
          color = played
            ? rgba(mix(HEAVEN.azure, HEAVEN.deep, col / cols), 0.92)
            : rgba(mix(HEAVEN.heaven, HEAVEN.sky, row / rows), 0.6 + row * 0.03);
        }
        if (col === currentCol && played) {
          color = dark ? rgba(HEAVEN.ice, 1) : rgba(HEAVEN.deep, 1);
        }
        ctx.fillStyle = color;
        ctx.fillRect(col * cell, y, square, square);
      }
    }
  }, [waveform, progress, dark]);

  return <canvas ref={canvasRef} aria-hidden="true" role="presentation" data-waveform={label} className="block h-9 w-[288px] max-w-full select-none" />;
}

function PlayPauseIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4 fill-current">
      <path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4 fill-current">
      <path d="m5 2.5 7 5.5-7 5.5z" />
    </svg>
  );
}

function IconButton({
  label,
  onClick,
  children,
  disabled,
  className = "",
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-300 px-2 text-xs text-gray-1100 transition-colors hover:border-[#69B8ED] hover:text-gray-1200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED] disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

function WaveformSeek({
  episode,
  progress,
  currentTime,
  duration,
  ui,
  onSeek,
}: {
  episode: AudioEpisode;
  progress: number;
  currentTime: number;
  duration: number;
  ui: AudioUi;
  onSeek: (time: number) => void;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  return (
    <div className="relative min-w-0 flex-1">
      <div ref={canvasRef} className="pointer-events-none">
        <MicrodotWaveform waveform={episode.waveform} progress={progress} label={episode.title} />
      </div>
      <input
        type="range"
        aria-label={`${ui.seek}: ${episode.title}`}
        aria-valuetext={`${formatAudioTime(currentTime)} / ${formatAudioTime(duration)}`}
        min={0}
        max={Math.max(1, Math.round(duration))}
        step={1}
        value={Math.min(Math.round(currentTime), Math.max(1, Math.round(duration)))}
        onChange={(event) => onSeek(Number(event.target.value))}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
}

/** Sentence-level read-along + "select a paragraph and play from here". */
function useReadAlong(slug: string, state: AudioState, ui: AudioUi) {
  const [selection, setSelection] = useState<{ x: number; y: number; start: number } | null>(null);
  const activeRef = useRef<{ index: number; block: number }>({ index: -1, block: -2 });

  useEffect(() => {
    const container = document.querySelector<HTMLElement>("[data-article-content]");
    if (!container) return;
    const episode = getAudioEpisode(slug);
    if (!episode) return;

    function rangesFor(sentenceText: string, block: number): Range | null {
      const roots: Element[] = [];
      if (block === -1) {
        const h1 = container!.querySelector("h1");
        if (h1) roots.push(h1);
      } else {
        const blockEl = container!.querySelector(`[data-audio-block="${block}"]`);
        if (blockEl) roots.push(blockEl);
      }
      if (!roots.length) roots.push(container!);
      const targetNorm = sentenceText.replace(/\s+/g, "");
      if (!targetNorm) return null;
      for (const root of roots) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const nodes: { node: Text; start: number; end: number }[] = [];
        let raw = "";
        let current: Node | null = walker.nextNode();
        while (current) {
          const text = current as Text;
          nodes.push({ node: text, start: raw.length, end: raw.length + text.data.length });
          raw += text.data;
          current = walker.nextNode();
        }
        const compactChars: string[] = [];
        const map: number[] = [];
        for (let i = 0; i < raw.length; i++) {
          if (!/\s/.test(raw[i])) {
            compactChars.push(raw[i]);
            map.push(i);
          }
        }
        const compact = compactChars.join("");
        const probe = targetNorm.slice(0, Math.min(90, targetNorm.length));
        const hit = compact.indexOf(probe);
        if (hit < 0) continue;
        const rawStart = map[hit];
        const rawEnd = map[Math.min(compact.length - 1, hit + targetNorm.length - 1)] + 1;
        let startNode: Text | undefined;
        let startOffset = 0;
        let endNode: Text | undefined;
        let endOffset = 0;
        for (const item of nodes) {
          if (!startNode && rawStart >= item.start && rawStart < item.end) {
            startNode = item.node;
            startOffset = rawStart - item.start;
          }
          if (rawEnd > item.start && rawEnd <= item.end) {
            endNode = item.node;
            endOffset = rawEnd - item.start;
            break;
          }
        }
        if (startNode && endNode) {
          const range = document.createRange();
          range.setStart(startNode, startOffset);
          range.setEnd(endNode, endOffset);
          return range;
        }
      }
      return null;
    }

    const styleId = "audio-read-along-style";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent =
        "::highlight(audio-sentence){background-color:rgba(143,205,244,.34);color:inherit;}html.dark ::highlight(audio-sentence){background-color:rgba(57,142,213,.38);}"
        + "[data-audio-active]{text-decoration-color:#398ED5;}";
      document.head.appendChild(style);
    }
    return () => undefined;
  }, [slug]);

  const active = useMemo(() => {
    const episode = getAudioEpisode(slug);
    if (!episode || state.currentSlug !== slug) return { index: -1, block: -2 };
    if (!state.playing && state.currentTime <= 0) return { index: -1, block: -2 };
    let index = -1;
    for (let i = 0; i < episode.sentences.length; i++) {
      if (state.currentTime >= episode.sentences[i].start) index = i;
      else break;
    }
    if (index < 0) return { index: -1, block: -2 };
    const sentence = episode.sentences[index];
    if (state.currentTime > sentence.end + 0.8) return { index: -1, block: -2 };
    return { index, block: sentence.block };
  }, [slug, state.currentSlug, state.playing, state.currentTime]);

  useEffect(() => {
    const container = document.querySelector<HTMLElement>("[data-article-content]");
    if (!container) return;
    const episode = getAudioEpisode(slug);
    const highlights = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    const HighlightCtor = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
    if (active.index < 0 || !episode) {
      if (highlights) highlights.delete("audio-sentence");
      container.querySelectorAll("[data-audio-active]").forEach((el) => el.removeAttribute("data-audio-active"));
      activeRef.current = { index: -1, block: -2 };
      return;
    }
    if (activeRef.current.index === active.index) return;
    activeRef.current = active;
    const sentence = episode.sentences[active.index];
    container.querySelectorAll("[data-audio-active]").forEach((el) => el.removeAttribute("data-audio-active"));
    const blockEl = sentence.block >= 0 ? container.querySelector<HTMLElement>(`[data-audio-block="${sentence.block}"]`) : null;
    blockEl?.setAttribute("data-audio-active", "true");

    // Locate the real sentence in the rendered DOM.
    const root = sentence.block === -1 ? container.querySelector("h1") : blockEl ?? container;
    let range: Range | null = null;
    if (root) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes: { node: Text; start: number; end: number }[] = [];
      let raw = "";
      let current: Node | null = walker.nextNode();
      while (current) {
        const text = current as Text;
        nodes.push({ node: text, start: raw.length, end: raw.length + text.data.length });
        raw += text.data;
        current = walker.nextNode();
      }
      const target = sentence.text.replace(/\s+/g, "");
      const compact: string[] = [];
      const map: number[] = [];
      for (let i = 0; i < raw.length; i++) {
        if (!/\s/.test(raw[i])) {
          compact.push(raw[i]);
          map.push(i);
        }
      }
      const hit = compact.join("").indexOf(target.slice(0, Math.min(90, target.length)));
      if (hit >= 0) {
        const rawStart = map[hit];
        const rawEnd = map[Math.min(map.length - 1, hit + target.length - 1)] + 1;
        let sn: Text | undefined;
        let so = 0;
        let en: Text | undefined;
        let eo = 0;
        for (const item of nodes) {
          if (!sn && rawStart >= item.start && rawStart < item.end) {
            sn = item.node;
            so = rawStart - item.start;
          }
          if (rawEnd > item.start && rawEnd <= item.end) {
            en = item.node;
            eo = rawEnd - item.start;
            break;
          }
        }
        if (sn && en) {
          range = document.createRange();
          range.setStart(sn, so);
          range.setEnd(en, eo);
        }
      }
    }
    try {
      if (highlights) {
        if (range && HighlightCtor) highlights.set("audio-sentence", new HighlightCtor(range));
        else highlights.delete("audio-sentence");
      }
      if (range && state.autoScroll && state.playing) {
        const rect = range.getBoundingClientRect();
        if (rect.top < 80 || rect.bottom > window.innerHeight - 120) {
          const scrollTarget = range.startContainer.parentElement;
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          scrollTarget?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
        }
      }
    } catch {
      /* CSS Custom Highlight unsupported: block attribute remains as fallback */
    }
  }, [active, slug, state.autoScroll, state.playing]);

  // Selection -> "Play from here".
  useEffect(() => {
    const container = document.querySelector<HTMLElement>("[data-article-content]");
    if (!container) return;
    const inspect = () => {
      const selectionObj = window.getSelection();
      if (!selectionObj || selectionObj.isCollapsed || selectionObj.rangeCount === 0) {
        setSelection(null);
        return;
      }
      const range = selectionObj.getRangeAt(0);
      const anchor = range.commonAncestorContainer;
      const element = anchor.nodeType === Node.ELEMENT_NODE ? (anchor as Element) : anchor.parentElement;
      if (!element || !container.contains(element)) {
        setSelection(null);
        return;
      }
      const blockEl = element.closest<HTMLElement>("[data-audio-block]") ?? container.querySelector("h1");
      const block = blockEl?.hasAttribute("data-audio-block") ? Number(blockEl.getAttribute("data-audio-block")) : -1;
      const episode = getAudioEpisode(slug);
      if (!episode) return;
      const selected = selectionObj.toString().replace(/\s+/g, "").slice(0, 60);
      let sentence = episode.sentences.find((item) => item.block === block && selected && item.text.replace(/\s+/g, "").includes(selected));
      if (!sentence) sentence = episode.sentences.find((item) => item.block === block);
      if (!sentence) sentence = episode.sentences.find((item) => item.block === -1);
      if (!sentence) return;
      const rect = range.getBoundingClientRect();
      setSelection({
        x: Math.max(8, Math.min(window.innerWidth - 168, rect.left + rect.width / 2 - 78)),
        y: Math.max(8, Math.min(window.innerHeight - 56, rect.bottom + 8)),
        start: sentence.start,
      });
    };
    container.addEventListener("mouseup", inspect);
    container.addEventListener("touchend", inspect);
    container.addEventListener("keyup", inspect);
    window.addEventListener("scroll", () => setSelection(null), { passive: true });
    return () => {
      container.removeEventListener("mouseup", inspect);
      container.removeEventListener("touchend", inspect);
      container.removeEventListener("keyup", inspect);
    };
  }, [slug]);

  return { selection, clearSelection: () => setSelection(null), ui };
}

/** Inline "Listen to this article" player + read-along for an article page. */
export function ArticleAudioPlayer({ slug, locale }: { slug: string; locale: Locale }) {
  const { state, actions } = useAudio();
  const ui = audioUi[locale] ?? audioUi.en;
  const episode = getAudioEpisode(slug);
  const { selection, clearSelection } = useReadAlong(slug, state, ui);

  if (!episode) return null;
  const isCurrent = state.currentSlug === slug;
  const currentTime = isCurrent ? state.currentTime : 0;
  const duration = episode.durationSeconds;
  const progress = isCurrent && duration > 0 ? currentTime / duration : 0;
  const playing = isCurrent && state.playing;
  const resume = resumeTimeFor(slug, state.history);
  const saved = state.saved.includes(slug);
  const offline = state.offline.includes(slug);
  const downloading = state.downloading.includes(slug);
  const prefix = locale === "en" ? "" : `/${locale}`;

  function startFromResume() {
    void actions.playEpisode(slug, { startAt: resume, fresh: true });
  }

  return (
    <section
      aria-label={ui.listen}
      data-editorial-audio-inline=""
      data-audio-slug={slug}
      className="my-6 border-y border-gray-300 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-[11px] uppercase tracking-[0.16em] text-gray-1000">{ui.listen}</p>
        <p className="text-[11px] text-gray-1000">
          {formatAudioDurationLong(duration)} · {episode.voiceDisplayName}
        </p>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          aria-label={playing ? ui.pause : ui.play}
          onClick={() => {
            if (isCurrent) actions.togglePlay();
            else void actions.playEpisode(slug, { startAt: resume > 0 ? resume : undefined });
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#69B8ED] bg-[#E6F5FF] text-[#0877D8] transition-colors hover:bg-[#8FCDF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
        >
          <PlayPauseIcon playing={playing} />
        </button>
        <WaveformSeek
          episode={episode}
          progress={progress}
          currentTime={currentTime}
          duration={duration}
          ui={ui}
          onSeek={(time) => {
            if (isCurrent) actions.seek(time);
            else void actions.playEpisode(slug, { startAt: time });
          }}
        />
        <span className="shrink-0 text-xs tabular-nums text-gray-1000" aria-live="off">
          {formatAudioTime(currentTime)} / {formatAudioTime(duration)}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <IconButton label={ui.skipBack} onClick={() => actions.skip(-15)} disabled={!isCurrent}>
          <span aria-hidden="true">−15s</span>
        </IconButton>
        <IconButton label={ui.skipForward} onClick={() => actions.skip(15)} disabled={!isCurrent}>
          <span aria-hidden="true">+15s</span>
        </IconButton>
        <label className="inline-flex items-center gap-1 text-[11px] text-gray-1000">
          <span className="sr-only">{ui.speed}</span>
          <select
            aria-label={ui.speed}
            value={state.speed}
            onChange={(event) => actions.setSpeed(Number(event.target.value))}
            className="h-8 rounded-md border border-gray-300 bg-transparent px-1.5 text-xs text-gray-1100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
          >
            {availableSpeeds().map((speed) => (
              <option key={speed} value={speed}>{speed}x</option>
            ))}
          </select>
        </label>
        {resume > 0 && !isCurrent ? (
          <IconButton label={`${ui.resume} ${formatAudioTime(resume)}`} onClick={startFromResume}>
            {ui.resume} · {formatAudioTime(resume)}
          </IconButton>
        ) : null}
        <IconButton label={saved ? ui.saved : ui.save} onClick={() => actions.toggleSaved(slug)}>
          {saved ? ui.saved : ui.save}
        </IconButton>
        <IconButton label={offline ? ui.downloaded : ui.download} onClick={() => void actions.downloadOffline(slug)} disabled={downloading || !state.cacheSupported}>
          {downloading ? ui.downloading : offline ? ui.downloaded : ui.download}
        </IconButton>
        <label className="inline-flex items-center gap-1.5 text-[11px] text-gray-1000">
          <input
            type="checkbox"
            checked={state.autoScroll}
            onChange={(event) => actions.setAutoScroll(event.target.checked)}
            className="h-3.5 w-3.5 accent-[#398ED5]"
          />
          {ui.autoScroll}
        </label>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-gray-1000">{ui.aiNote}</p>
      {isCurrent && state.error ? (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-1100">
          <span>{ui.loadError}</span>
          <IconButton label={ui.fallback} onClick={() => actions.useFallback()}>{ui.fallback}</IconButton>
        </div>
      ) : null}

      {selection ? (
        <button
          type="button"
          style={{ left: selection.x, top: selection.y }}
          onClick={() => {
            void actions.playEpisode(slug, { startAt: selection.start, fresh: true });
            clearSelection();
            window.getSelection()?.removeAllRanges();
          }}
          className="fixed z-[60] inline-flex items-center gap-1.5 rounded-md border border-[#398ED5] bg-[#E6F5FF] px-2.5 py-1.5 text-xs font-medium text-[#0877D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
        >
          <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[#0877D8]" />
          {ui.playFromHere}
        </button>
      ) : null}
    </section>
  );
}

type DockTab = "queue" | "archive" | "saved" | "history" | "offline";

function EpisodeRow({
  episode,
  state,
  ui,
  locale,
  onPlay,
}: {
  episode: AudioEpisode;
  state: AudioState;
  ui: AudioUi;
  locale: Locale;
  onPlay: () => void;
}) {
  const prefix = locale === "en" ? "" : `/${locale}`;
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-gray-300/70 py-2 last:border-b-0">
      <div className="min-w-0 flex-1">
        <Link href={`${prefix}/thoughts/${episode.slug}/`} className="block truncate text-xs font-medium text-gray-1200 hover:text-[#398ED5]">
          {episode.title}
        </Link>
        <span className="text-[11px] text-gray-1000">{episode.date} · {formatAudioTime(episode.durationSeconds)}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <IconButton label={`${ui.play}: ${episode.title}`} onClick={onPlay}><PlayPauseIcon playing={false} /></IconButton>
        <IconButton label={ui.addToQueue} onClick={() => audioActions.addToQueue(episode.slug)}><span aria-hidden="true">+</span></IconButton>
        <IconButton label={state.saved.includes(episode.slug) ? ui.saved : ui.save} onClick={() => audioActions.toggleSaved(episode.slug)}>
          <span aria-hidden="true">{state.saved.includes(episode.slug) ? "★" : "☆"}</span>
        </IconButton>
        <IconButton
          label={state.offline.includes(episode.slug) ? ui.downloaded : ui.download}
          onClick={() => void audioActions.downloadOffline(episode.slug)}
          disabled={state.downloading.includes(episode.slug) || !state.cacheSupported}
        >
          <span aria-hidden="true">{state.offline.includes(episode.slug) ? "✓" : "↓"}</span>
        </IconButton>
      </div>
    </li>
  );
}

function FullControls({ state, ui, duration, currentTime, playing }: { state: AudioState; ui: AudioUi; duration: number; currentTime: number; playing: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <IconButton label={ui.previous} onClick={() => audioActions.previous()}><span aria-hidden="true">⏮</span></IconButton>
      <IconButton label={ui.skipBack} onClick={() => audioActions.skip(-15)}><span aria-hidden="true">−15s</span></IconButton>
      <button
        type="button"
        aria-label={playing ? ui.pause : ui.play}
        onClick={() => audioActions.togglePlay()}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#69B8ED] bg-[#E6F5FF] text-[#0877D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
      >
        <PlayPauseIcon playing={playing} />
      </button>
      <IconButton label={ui.skipForward} onClick={() => audioActions.skip(15)}><span aria-hidden="true">+15s</span></IconButton>
      <IconButton label={ui.next} onClick={() => audioActions.next()}><span aria-hidden="true">⏭</span></IconButton>
      <select
        aria-label={ui.speed}
        value={state.speed}
        onChange={(event) => audioActions.setSpeed(Number(event.target.value))}
        className="h-8 rounded-md border border-gray-300 bg-transparent px-1.5 text-xs text-gray-1100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
      >
        {availableSpeeds().map((speed) => (
          <option key={speed} value={speed}>{speed}x</option>
        ))}
      </select>
      <span className="text-[11px] tabular-nums text-gray-1000">{formatAudioTime(currentTime)} / {formatAudioTime(duration)}</span>
    </div>
  );
}

/** One persistent, minimal editorial audio dock. Mounted once in the root layout. */
export default function EditorialAudioDock() {
  const { state, actions } = useAudio();
  const pathname = usePathname() || "/";
  const segment = pathname.split("/")[1] || "";
  const locale: Locale = (LOCALES as readonly string[]).includes(segment) ? (segment as Locale) : "en";
  const ui = audioUi[locale];
  const prefix = locale === "en" ? "" : `/${locale}`;
  const [tab, setTab] = useState<DockTab>("archive");
  const [category, setCategory] = useState("all");
  const [topic, setTopic] = useState("all");
  const [language, setLanguage] = useState("all");
  // Keep the dock above the existing bottom consent banner so floating
  // interfaces never stack on top of each other's controls.
  const [bottomOffset, setBottomOffset] = useState(0);
  useEffect(() => {
    const update = () => {
      const banner = document.querySelector<HTMLElement>('[aria-label="Analytics choice"]');
      if (!banner) {
        setBottomOffset(0);
        return;
      }
      const rect = banner.getBoundingClientRect();
      setBottomOffset(rect.height > 0 ? Math.ceil(rect.height + 12) : 0);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);
  const dockStyle = bottomOffset ? { bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom))` } : undefined;
  const current = state.currentSlug ? getAudioEpisode(state.currentSlug) : undefined;
  const duration = current?.durationSeconds ?? state.duration;
  const progress = current && duration > 0 ? state.currentTime / duration : 0;
  const savedEpisodes = state.saved.map((slug) => getAudioEpisode(slug)).filter((ep): ep is AudioEpisode => !!ep);
  const historyEntries = Object.values(state.history)
    .filter((entry) => !!getAudioEpisode(entry.slug))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const filtered = audioEpisodes.filter((episode) =>
    (category === "all" || episode.category === category) &&
    (topic === "all" || episode.tags.includes(topic)) &&
    (language === "all" || episode.language === language),
  );
  const remaining = selectRemainingSeconds(state);
  const offlineBytes = state.storage?.usage ?? 0;
  const offlineQuota = state.storage?.quota ?? 0;
  const tabs: { id: DockTab; label: string }[] = [
    { id: "queue", label: `${ui.queue}${state.queue.length ? ` (${state.queue.length})` : ""}` },
    { id: "archive", label: ui.archive },
    { id: "saved", label: `${ui.listenLater}${savedEpisodes.length ? ` (${savedEpisodes.length})` : ""}` },
    { id: "history", label: ui.history },
    { id: "offline", label: ui.offline },
  ];

  if (segment === "admin") return null;

  if (!state.dockOpen) {
    return (
      <button
        type="button"
        onClick={() => actions.openDock()}
        aria-label={ui.listenAll}
        style={dockStyle}
        className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-[45] inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-gray-background/95 px-2.5 py-1.5 text-[11px] text-gray-1000 backdrop-blur-sm transition-colors hover:border-[#69B8ED] hover:text-gray-1200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
      >
        <span aria-hidden="true" className="grid grid-cols-2 gap-[2px]">
          <span className="h-1 w-1 bg-[#0877D8]" /><span className="h-1 w-1 bg-[#69B8ED]" />
          <span className="h-1 w-1 bg-[#8FCDF4]" /><span className="h-1 w-1 bg-[#398ED5]" />
        </span>
        {ui.listenShort}
      </button>
    );
  }

  const showPanel = state.expanded || !current;

  return (
    <aside
      aria-label={ui.listenShort}
      data-editorial-audio-dock=""
      data-mind-bubbles=""
      style={dockStyle}
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-[45] w-[min(560px,calc(100vw-1rem))] -translate-x-1/2 rounded-xl border border-gray-300 bg-gray-background/95 text-gray-1200 backdrop-blur-sm"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2">
        <button
          type="button"
          aria-label={state.playing ? ui.pause : ui.play}
          onClick={() => actions.togglePlay()}
          disabled={!current}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#69B8ED] bg-[#E6F5FF] text-[#0877D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED] disabled:opacity-40"
        >
          <PlayPauseIcon playing={state.playing} />
        </button>
        <div className="min-w-0 flex-1">
          {current ? (
            <Link href={`${prefix}/thoughts/${current.slug}/`} className="block truncate text-xs font-medium hover:text-[#398ED5]">
              {current.title}
            </Link>
          ) : (
            <span className="block truncate text-xs font-medium">{ui.listenAll}</span>
          )}
          <span className="text-[11px] text-gray-1000">
            {current ? (
              <>
                {formatAudioTime(state.currentTime)} / {formatAudioTime(duration)} · {ui.remaining} {formatAudioTime(remaining)}
                {state.sleep.kind === "timer" && state.sleepRemaining !== null ? ` · ☾ ${formatAudioTime(state.sleepRemaining)}` : state.sleep.kind === "end" ? ` · ☾ ${ui.sleepEnd}` : ""}
              </>
            ) : (
              `${audioEpisodes.length} · ${formatAudioDurationLong(audioEpisodes.reduce((sum, ep) => sum + ep.durationSeconds, 0))}`
            )}
          </span>
        </div>
        <IconButton label={showPanel ? ui.collapse : ui.expand} onClick={() => actions.expand(!state.expanded && !!current)}>
          <span aria-hidden="true">{showPanel ? "▾" : "▴"}</span>
        </IconButton>
        <IconButton label={ui.close} onClick={() => actions.closeDock()}><span aria-hidden="true">×</span></IconButton>
      </div>

      {current ? (
        <div className="flex items-center gap-2 px-3 pb-2">
          <WaveformSeek
            episode={current}
            progress={progress}
            currentTime={state.currentTime}
            duration={duration}
            ui={ui}
            onSeek={(time) => actions.seek(time)}
          />
        </div>
      ) : null}

      {showPanel ? (
        <div className="max-h-[62vh] overflow-y-auto border-t border-gray-300 px-3 pb-3 pt-2 text-xs">
          {current ? (
            <div className="space-y-2 pb-2">
              <FullControls state={state} ui={ui} duration={duration} currentTime={state.currentTime} playing={state.playing} />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-gray-1000">
                  <input type="checkbox" checked={state.continuous} onChange={(event) => actions.setContinuous(event.target.checked)} className="h-3.5 w-3.5 accent-[#398ED5]" />
                  {ui.autoplay}
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-gray-1000">
                  <input type="checkbox" checked={state.autoScroll} onChange={(event) => actions.setAutoScroll(event.target.checked)} className="h-3.5 w-3.5 accent-[#398ED5]" />
                  {ui.autoScroll}
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-gray-1000">
                  <span>{ui.sleep}</span>
                  <select
                    aria-label={ui.sleep}
                    value={state.sleep.kind === "off" ? "off" : state.sleep.kind === "end" ? "end" : "timer"}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value === "off" || value === "end") actions.setSleep(value);
                      else actions.setSleep("timer", Number(value));
                    }}
                    className="h-7 rounded-md border border-gray-300 bg-transparent px-1 text-[11px] text-gray-1100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
                  >
                    <option value="off">{ui.sleepOff}</option>
                    <option value="timer" disabled>{ui.sleep}</option>
                    {[10, 20, 30, 45, 60].map((minutes) => (
                      <option key={minutes} value={minutes}>{ui.sleepMinutes(minutes)}</option>
                    ))}
                    <option value="end">{ui.sleepEnd}</option>
                  </select>
                </label>
              </div>
              <p className="text-[11px] leading-relaxed text-gray-1000">{current.disclosure}</p>
              {state.error ? (
                <div role="alert" className="flex flex-wrap items-center gap-2 text-[11px] text-gray-1100">
                  <span>{ui.loadError}</span>
                  <IconButton label={ui.fallback} onClick={() => actions.useFallback()}>{ui.fallback}</IconButton>
                </div>
              ) : null}
            </div>
          ) : null}

          <div role="tablist" aria-label={ui.listenShort} className="flex flex-wrap gap-1 border-b border-gray-300 pb-1">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-md px-2 py-1 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED] ${tab === item.id ? "bg-[#E6F5FF] font-medium text-[#0877D8] dark:bg-[#0877D8]/25 dark:text-[#E6F5FF]" : "text-gray-1000 hover:text-gray-1200"}`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "queue" ? (
            <div role="tabpanel" className="pt-2">
              {state.queue.length === 0 ? (
                <p className="py-3 text-[11px] text-gray-1000">{ui.emptyQueue}</p>
              ) : (
                <ol className="m-0 list-none p-0">
                  {state.queue.map((slug, index) => {
                    const episode = getAudioEpisode(slug);
                    if (!episode) return null;
                    const active = index === state.queueIndex;
                    return (
                      <li key={`${slug}-${index}`} className={`flex items-center gap-2 border-b border-gray-300/70 py-1.5 last:border-b-0 ${active ? "text-gray-1200" : "text-gray-1000"}`}>
                        <span className="w-4 shrink-0 text-[10px] tabular-nums">{active && state.playing ? "▸" : index + 1}</span>
                        <button
                          type="button"
                          onClick={() => actions.playQueueIndex(index)}
                          className="min-w-0 flex-1 truncate text-left text-xs hover:text-[#398ED5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
                        >
                          {episode.title}
                        </button>
                        <span className="shrink-0 text-[10px] tabular-nums text-gray-1000">{formatAudioTime(episode.durationSeconds)}</span>
                        <IconButton label={ui.moveUp} onClick={() => actions.moveQueueItem(index, -1)} disabled={index === 0}><span aria-hidden="true">↑</span></IconButton>
                        <IconButton label={ui.moveDown} onClick={() => actions.moveQueueItem(index, 1)} disabled={index === state.queue.length - 1}><span aria-hidden="true">↓</span></IconButton>
                        <IconButton label={ui.remove} onClick={() => actions.removeFromQueue(index)}><span aria-hidden="true">×</span></IconButton>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          ) : null}

          {tab === "archive" ? (
            <div role="tabpanel" className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label={ui.categories}
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="h-7 rounded-md border border-gray-300 bg-transparent px-1 text-[11px] text-gray-1100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
                >
                  <option value="all">{ui.categories}: {ui.all}</option>
                  {audioCategories().map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                <select
                  aria-label={ui.topics}
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  className="h-7 max-w-[150px] rounded-md border border-gray-300 bg-transparent px-1 text-[11px] text-gray-1100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
                >
                  <option value="all">{ui.topics}: {ui.all}</option>
                  {audioTags().map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                <select
                  aria-label={ui.languages}
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                  className="h-7 rounded-md border border-gray-300 bg-transparent px-1 text-[11px] text-gray-1100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
                >
                  <option value="all">{ui.languages}: {ui.all}</option>
                  {audioLanguages().map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                <IconButton label={ui.listenAll} onClick={() => actions.playArchiveList(filtered.map((ep) => ep.slug), 0)} disabled={!filtered.length}>
                  <span aria-hidden="true">▶</span> {ui.listenAll}
                </IconButton>
                <IconButton label={ui.latest} onClick={() => actions.playArchiveList(filtered.slice(0, 5).map((ep) => ep.slug), 0)} disabled={!filtered.length}>
                  {ui.latest}
                </IconButton>
              </div>
              <ul className="m-0 list-none p-0">
                {filtered.map((episode) => (
                  <EpisodeRow
                    key={episode.slug}
                    episode={episode}
                    state={state}
                    ui={ui}
                    locale={locale}
                    onPlay={() => actions.playArchiveList(filtered.map((ep) => ep.slug), filtered.findIndex((ep) => ep.slug === episode.slug))}
                  />
                ))}
              </ul>
            </div>
          ) : null}

          {tab === "saved" ? (
            <div role="tabpanel" className="pt-2">
              {savedEpisodes.length === 0 ? (
                <p className="py-3 text-[11px] text-gray-1000">{ui.emptySaved}</p>
              ) : (
                <ul className="m-0 list-none p-0">
                  {savedEpisodes.map((episode) => (
                    <EpisodeRow
                      key={episode.slug}
                      episode={episode}
                      state={state}
                      ui={ui}
                      locale={locale}
                      onPlay={() => actions.playArchiveList(savedEpisodes.map((ep) => ep.slug), savedEpisodes.findIndex((ep) => ep.slug === episode.slug))}
                    />
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {tab === "history" ? (
            <div role="tabpanel" className="pt-2">
              {historyEntries.length === 0 ? (
                <p className="py-3 text-[11px] text-gray-1000">{ui.emptyHistory}</p>
              ) : (
                <ul className="m-0 list-none p-0">
                  {historyEntries.map((entry) => {
                    const episode = getAudioEpisode(entry.slug);
                    if (!episode) return null;
                    const pct = entry.duration ? Math.min(100, Math.round((entry.position / entry.duration) * 100)) : 0;
                    const resumeAt = resumeTimeFor(entry.slug, state.history);
                    return (
                      <li key={entry.slug} className="flex flex-wrap items-center gap-2 border-b border-gray-300/70 py-2 last:border-b-0">
                        <div className="min-w-0 flex-1">
                          <Link href={`${prefix}/thoughts/${entry.slug}/`} className="block truncate text-xs font-medium hover:text-[#398ED5]">
                            {episode.title}
                          </Link>
                          <div className="mt-1 flex items-center gap-2 text-[10px] text-gray-1000">
                            <span className="inline-block h-1 w-20 overflow-hidden bg-gray-300" aria-hidden="true">
                              <span className="block h-full bg-[#398ED5]" style={{ width: `${entry.completed ? 100 : pct}%` }} />
                            </span>
                            <span>{entry.completed ? "100%" : `${formatAudioTime(entry.position)} / ${formatAudioTime(entry.duration)}`}</span>
                          </div>
                        </div>
                        <IconButton
                          label={resumeAt > 0 ? `${ui.resume} ${formatAudioTime(resumeAt)}` : ui.play}
                          onClick={() => void actions.playEpisode(entry.slug, { startAt: resumeAt, fresh: true })}
                        >
                          {resumeAt > 0 ? `${ui.resume} ${formatAudioTime(resumeAt)}` : ui.play}
                        </IconButton>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}

          {tab === "offline" ? (
            <div role="tabpanel" className="space-y-2 pt-2">
              <p className="text-[11px] leading-relaxed text-gray-1000">
                {ui.offline}: {state.offline.length} / {audioEpisodes.length}
                {offlineQuota ? ` · ${(offlineBytes / 1024 / 1024).toFixed(1)} MB / ${(offlineQuota / 1024 / 1024).toFixed(0)} MB` : ""}
              </p>
              {!state.cacheSupported ? <p className="text-[11px] text-gray-1000">{ui.emptyOffline}</p> : null}
              {state.offline.length > 0 ? (
                <ul className="m-0 list-none p-0">
                  {state.offline.map((slug) => {
                    const episode = getAudioEpisode(slug);
                    if (!episode) return null;
                    return (
                      <li key={slug} className="flex items-center gap-2 border-b border-gray-300/70 py-2 last:border-b-0">
                        <span className="min-w-0 flex-1 truncate text-xs">{episode.title}</span>
                        <IconButton label={ui.remove} onClick={() => void actions.removeOffline(slug)}>{ui.remove}</IconButton>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[11px] text-gray-1000">{ui.emptyOffline}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <IconButton label={ui.download} onClick={() => { if (filtered[0]) void actions.downloadOffline(filtered[0].slug); }} disabled={!filtered.length}>
                  {ui.download}: {filtered[0]?.title.slice(0, 28) ?? "—"}
                </IconButton>
                <IconButton label={ui.clearOffline} onClick={() => void actions.clearOffline()} disabled={!state.offline.length}>
                  {ui.clearOffline}
                </IconButton>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </aside>
  );
}
