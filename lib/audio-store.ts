"use client";

import { useEffect, useSyncExternalStore } from "react";
import { audioEpisodes, getAudioEpisode, type AudioEpisode } from "./audio";

const PREFS_KEY = "tominds-audio-prefs-v1";
const HISTORY_KEY = "tominds-audio-history-v1";
const SAVED_KEY = "tominds-audio-saved-v1";
const QUEUE_KEY = "tominds-audio-queue-v1";
const OFFLINE_CACHE = "tominds-editorial-audio-v1";
const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export type AudioHistoryEntry = {
  slug: string;
  position: number;
  duration: number;
  updatedAt: number;
  completed: boolean;
};
export type AudioSleep = { kind: "off" | "timer" | "end"; endsAt: number | null };
export type AudioPrefs = { speed: number; autoScroll: boolean; continuous: boolean };

export type AudioState = {
  ready: boolean;
  currentSlug: string | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  speed: number;
  queue: string[];
  queueIndex: number;
  saved: string[];
  history: Record<string, AudioHistoryEntry>;
  sleep: AudioSleep;
  sleepRemaining: number | null;
  continuous: boolean;
  autoScroll: boolean;
  expanded: boolean;
  dockOpen: boolean;
  offline: string[];
  downloading: string[];
  storage: { usage: number; quota: number } | null;
  error: string | null;
  fallback: boolean;
  offlineSupported: boolean;
  cacheSupported: boolean;
};

const ARCHIVE_SLUGS = audioEpisodes.map((episode) => episode.slug);

const INITIAL_STATE: AudioState = {
  ready: false,
  currentSlug: null,
  playing: false,
  currentTime: 0,
  duration: 0,
  speed: 1,
  queue: [],
  queueIndex: 0,
  saved: [],
  history: {},
  sleep: { kind: "off", endsAt: null },
  sleepRemaining: null,
  continuous: true,
  autoScroll: false,
  expanded: false,
  dockOpen: false,
  offline: [],
  downloading: [],
  storage: null,
  error: null,
  fallback: false,
  // Keep the server snapshot deterministic: real capabilities are detected in
  // ensureClient() after hydration so SSR markup and the first client render match.
  offlineSupported: false,
  cacheSupported: false,
};

let state: AudioState = INITIAL_STATE;
let audio: HTMLAudioElement | null = null;
let initialized = false;
let pendingSeek: number | null = null;
let lastHistorySave = 0;
let sleepSecondKey = -1;
let objectUrl: string | null = null;
const offlineObjectUrls = new Map<string, string>();
let usingFallback = false;
let fallbackTimer: number | null = null;
let fallback = { active: false, slug: "", index: 0, startedAt: 0, baseTime: 0 };
let watchdog: number | null = null;
const listeners = new Set<() => void>();

function emit(next: Partial<AudioState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function readJson<T>(key: string, fallbackValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallbackValue;
  } catch {
    return fallbackValue;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: playback still works */
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function savePrefs() {
  writeJson(PREFS_KEY, { speed: state.speed, autoScroll: state.autoScroll, continuous: state.continuous } satisfies AudioPrefs);
}

function saveQueueState() {
  writeJson(QUEUE_KEY, {
    currentSlug: state.currentSlug,
    time: state.currentTime,
    queue: state.queue,
    queueIndex: state.queueIndex,
  });
}

function savePosition(slug: string, force = false) {
  const ep = getAudioEpisode(slug);
  if (!ep || !audio) return;
  const now = Date.now();
  if (!force && now - lastHistorySave < 2500) return;
  lastHistorySave = now;
  const time = usingFallback ? state.currentTime : audio.currentTime;
  const duration = audio.duration && Number.isFinite(audio.duration) ? audio.duration : ep.durationSeconds;
  const position = clamp(time, 0, duration);
  const completed = position >= duration - 5;
  const entry: AudioHistoryEntry = {
    slug,
    position: completed ? 0 : position,
    duration,
    updatedAt: now,
    completed,
  };
  const history = { ...state.history, [slug]: entry };
  writeJson(HISTORY_KEY, history);
  emit({ history });
}

function persistHistory(entry: AudioHistoryEntry) {
  const history = { ...state.history, [entry.slug]: entry };
  writeJson(HISTORY_KEY, history);
  emit({ history });
}

export function resumeTimeFor(slug: string, history: Record<string, AudioHistoryEntry>): number {
  const entry = history[slug];
  if (!entry || entry.completed) return 0;
  const ep = getAudioEpisode(slug);
  const duration = ep?.durationSeconds ?? entry.duration;
  if (entry.position < 4 || entry.position >= duration - 8) return 0;
  return entry.position;
}

export function selectRemainingSeconds(current: AudioState): number {
  const ep = current.currentSlug ? getAudioEpisode(current.currentSlug) : undefined;
  let seconds = 0;
  if (ep) seconds += Math.max(0, ep.durationSeconds - current.currentTime);
  if (current.continuous) {
    for (let i = current.queueIndex + 1; i < current.queue.length; i++) {
      seconds += getAudioEpisode(current.queue[i])?.durationSeconds ?? 0;
    }
  }
  return seconds / Math.max(0.75, current.speed);
}

export function availableSpeeds(): readonly number[] {
  return SPEEDS;
}

function updateMediaSession(ep: AudioEpisode | undefined, playing: boolean) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  try {
    const ms = navigator.mediaSession;
    if (ep) {
      ms.metadata = new MediaMetadata({
        title: ep.title,
        artist: "Mattia Ciuni",
        album: "Thoughts — Audio Edition",
        artwork: [
          { src: `/thoughts/${ep.slug}/og.png`, sizes: "1200x630", type: "image/png" },
          { src: "/og.png", sizes: "1200x630", type: "image/png" },
        ],
      });
    }
    ms.playbackState = playing ? "playing" : "paused";
  } catch {
    /* Media Session is best-effort */
  }
}

function updatePositionState() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !audio) return;
  const ep = state.currentSlug ? getAudioEpisode(state.currentSlug) : undefined;
  const duration = audio.duration && Number.isFinite(audio.duration) ? audio.duration : ep?.durationSeconds ?? 0;
  if (!duration || !Number.isFinite(duration)) return;
  try {
    navigator.mediaSession.setPositionState({
      duration,
      playbackRate: audio.playbackRate || 1,
      position: clamp(audio.currentTime || 0, 0, duration),
    });
  } catch {
    /* ignore unsupported position state */
  }
}

function pauseOtherMedia() {
  if (typeof document === "undefined") return;
  document.querySelectorAll<HTMLMediaElement>("audio, video").forEach((media) => {
    if (media !== audio && !media.paused) media.pause();
  });
}

function announceFocus(playing: boolean) {
  try {
    window.dispatchEvent(new CustomEvent("tominds:audio-focus", { detail: { owner: "editorial-audio", playing } }));
  } catch {
    /* no-op */
  }
}

function clearFallback() {
  usingFallback = false;
  fallback.active = false;
  if (fallbackTimer) {
    window.clearInterval(fallbackTimer);
    fallbackTimer = null;
  }
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* no-op */
  }
}

function finishEpisode() {
  const slug = state.currentSlug;
  if (!slug) return;
  const ep = getAudioEpisode(slug);
  persistHistory({
    slug,
    position: 0,
    duration: ep?.durationSeconds ?? state.duration,
    updatedAt: Date.now(),
    completed: true,
  });
  if (state.sleep.kind === "end") {
    emit({ playing: false, sleep: { kind: "off", endsAt: null }, sleepRemaining: null, currentTime: ep?.durationSeconds ?? state.duration });
    updateMediaSession(ep, false);
    announceFocus(false);
    return;
  }
  if (state.continuous && state.queueIndex + 1 < state.queue.length) {
    const nextSlug = state.queue[state.queueIndex + 1];
    void playEpisode(nextSlug, { queue: { slugs: state.queue, index: state.queueIndex + 1 }, fresh: true });
    return;
  }
  emit({ playing: false, currentTime: ep?.durationSeconds ?? state.duration });
  updateMediaSession(ep, false);
  announceFocus(false);
}

function pickBrowserVoice(): SpeechSynthesisVoice | null {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => /^en[-_]US/i.test(voice.lang) && /google|natural|premium|siri|daniel|alex/i.test(voice.name)) ||
    voices.find((voice) => /^en[-_]US/i.test(voice.lang)) ||
    voices.find((voice) => /^en/i.test(voice.lang)) ||
    null
  );
}

function speakFallbackFrom(index: number) {
  const ep = state.currentSlug ? getAudioEpisode(state.currentSlug) : undefined;
  if (!ep || !usingFallback) return;
  if (index >= ep.sentences.length) {
    finishEpisode();
    return;
  }
  const sentence = ep.sentences[index];
  fallback.index = index;
  fallback.baseTime = sentence.start;
  fallback.startedAt = performance.now();
  emit({ currentTime: sentence.start, duration: ep.durationSeconds, playing: true, fallback: true });
  const utterance = new SpeechSynthesisUtterance(sentence.text);
  const voice = pickBrowserVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = "en-US";
  utterance.rate = clamp(state.speed, 0.75, 2);
  utterance.onend = () => {
    if (!usingFallback) return;
    speakFallbackFrom(index + 1);
  };
  utterance.onerror = () => {
    if (!usingFallback) return;
    stopFallbackInternal();
    emit({ playing: false, fallback: false, error: "load" });
  };
  window.speechSynthesis.speak(utterance);
}

function stopFallbackInternal() {
  clearFallback();
}

function startFallback(slug: string, fromTime?: number) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  clearFallback();
  if (audio) audio.pause();
  const ep = getAudioEpisode(slug);
  if (!ep) return;
  const time = fromTime ?? state.currentTime;
  const index = Math.max(0, ep.sentences.findIndex((sentence) => time < sentence.end));
  usingFallback = true;
  fallback = { active: true, slug, index, startedAt: performance.now(), baseTime: ep.sentences[index]?.start ?? 0 };
  pauseOtherMedia();
  emit({ currentSlug: slug, dockOpen: true, playing: true, fallback: true, error: null, duration: ep.durationSeconds });
  updateMediaSession(ep, true);
  speakFallbackFrom(index);
}

async function startAudioForSlug(ep: AudioEpisode): Promise<boolean> {
  if (!audio) return false;
  const changed = audio.dataset.slug !== ep.slug;
  if (changed) {
    audio.pause();
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    let src = ep.src;
    // Explicit offline downloads live in Cache API; playing them uses a blob URL.
    // Resolve synchronously from the in-memory map so audio.play() keeps the user
    // gesture (Cache API reads are async and would drop it on Safari/iOS).
    const cachedObjectUrl = offlineObjectUrls.get(ep.slug);
    if (cachedObjectUrl) src = cachedObjectUrl;
    else if (typeof caches !== "undefined" && state.offline.includes(ep.slug)) {
      // Fall back to network streaming now; resolve the blob URL in the background.
      void resolveOfflineObjectUrl(ep.slug);
    }
    audio.dataset.slug = ep.slug;
    audio.src = src;
    audio.preload = "metadata";
    audio.load();
  }
  return changed;
}

type PlayOptions = {
  startAt?: number;
  fresh?: boolean;
  resume?: boolean;
  queue?: { slugs: string[]; index: number };
};

async function playEpisode(slug: string, options: PlayOptions = {}) {
  ensureClient();
  const ep = getAudioEpisode(slug);
  if (!ep || !audio) return;
  const queue = options.queue
    ? { slugs: options.queue.slugs, index: options.queue.index }
    : state.queue.includes(slug)
      ? { slugs: state.queue, index: state.queue.indexOf(slug) }
      : { slugs: ARCHIVE_SLUGS, index: Math.max(0, ARCHIVE_SLUGS.indexOf(slug)) };
  const resume = options.startAt ?? (options.fresh || options.resume === false ? 0 : resumeTimeFor(slug, state.history));
  clearFallback();
  pauseOtherMedia();
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* no-op */
  }
  pendingSeek = resume > 0 ? resume : null;
  const sameEpisode = audio.dataset.slug === slug;
  emit({
    currentSlug: slug,
    duration: ep.durationSeconds,
    currentTime: resume,
    queue: queue.slugs,
    queueIndex: queue.index,
    dockOpen: true,
    expanded: state.expanded,
    error: null,
    fallback: false,
    sleepRemaining: state.sleep.kind === "timer" && state.sleep.endsAt ? Math.max(0, Math.round((state.sleep.endsAt - Date.now()) / 1000)) : state.sleepRemaining,
  });
  try {
    if (sameEpisode && audio.src && resume <= 0 && audio.currentTime > 0) {
      try { audio.currentTime = 0; } catch { /* not ready */ }
    }
    if (sameEpisode && resume > 0 && !pendingSeek) {
      try { audio.currentTime = resume; } catch { /* not ready */ }
    }
    if (!sameEpisode || !audio.src) await startAudioForSlug(ep);
    audio.playbackRate = state.speed;
    updateMediaSession(ep, true);
    if (audio.readyState >= 1 && pendingSeek !== null) {
      audio.currentTime = pendingSeek;
      pendingSeek = null;
    }
    await audio.play();
    saveQueueState();
  } catch (error) {
    const name = (error as Error).name;
    if (name === "NotAllowedError") {
      emit({ playing: false });
    } else {
      emit({ playing: false, error: "load" });
    }
  }
}

function togglePlay() {
  ensureClient();
  if (state.fallback) {
    if (state.playing) {
      clearFallback();
      emit({ playing: false, fallback: false });
      announceFocus(false);
    } else {
      startFallback(state.currentSlug ?? audioEpisodes[0]?.slug ?? "", state.currentTime);
    }
    return;
  }
  if (state.playing) {
    audio?.pause();
    return;
  }
  if (!state.currentSlug) {
    const first = audioEpisodes[0]?.slug;
    if (first) void playEpisode(first, { queue: { slugs: ARCHIVE_SLUGS, index: 0 } });
    return;
  }
  if (audio && audio.dataset.slug === state.currentSlug && audio.src) {
    audio.playbackRate = state.speed;
    void audio.play().catch(() => {
      void playEpisode(state.currentSlug!, { startAt: state.currentTime });
    });
  } else {
    void playEpisode(state.currentSlug, { startAt: state.currentTime > 1 ? state.currentTime : undefined });
  }
}

function pausePlayback() {
  if (state.fallback) {
    clearFallback();
    emit({ playing: false, fallback: false });
    announceFocus(false);
    return;
  }
  audio?.pause();
}

function seek(seconds: number) {
  ensureClient();
  const ep = state.currentSlug ? getAudioEpisode(state.currentSlug) : undefined;
  const max = audio?.duration && Number.isFinite(audio.duration) ? audio.duration : ep?.durationSeconds ?? 0;
  const target = clamp(seconds, 0, Math.max(0, max));
  if (state.fallback) {
    const wasPlaying = state.playing;
    clearFallback();
    emit({ currentTime: target, playing: false, fallback: false });
    if (wasPlaying && state.currentSlug) startFallback(state.currentSlug, target);
    return;
  }
  if (audio) {
    try { audio.currentTime = target; } catch { /* not ready */ }
  }
  emit({ currentTime: target });
  updatePositionState();
}

function skip(delta: number) {
  seek((state.currentTime || 0) + delta);
}

function playQueueIndex(index: number) {
  const slug = state.queue[index];
  if (!slug) return;
  void playEpisode(slug, { queue: { slugs: state.queue, index }, fresh: true });
}

function next() {
  ensureClient();
  if (state.queueIndex + 1 < state.queue.length) {
    playQueueIndex(state.queueIndex + 1);
  } else if (state.queue.length <= 1 && state.currentSlug) {
    const index = ARCHIVE_SLUGS.indexOf(state.currentSlug);
    if (index >= 0 && index + 1 < ARCHIVE_SLUGS.length) {
      void playEpisode(ARCHIVE_SLUGS[index + 1], { queue: { slugs: ARCHIVE_SLUGS, index: index + 1 }, fresh: true });
    }
  }
}

function previous() {
  ensureClient();
  if (state.queueIndex > 0) {
    playQueueIndex(state.queueIndex - 1);
  } else if (state.currentSlug) {
    const index = ARCHIVE_SLUGS.indexOf(state.currentSlug);
    if (index > 0) void playEpisode(ARCHIVE_SLUGS[index - 1], { queue: { slugs: ARCHIVE_SLUGS, index: index - 1 }, fresh: true });
    else seek(0);
  }
}

function setSpeed(speed: number) {
  ensureClient();
  const nextSpeed = SPEEDS.includes(speed as (typeof SPEEDS)[number]) ? speed : 1;
  if (audio) audio.playbackRate = nextSpeed;
  emit({ speed: nextSpeed });
  savePrefs();
  if (state.fallback && state.playing && state.currentSlug) startFallback(state.currentSlug, state.currentTime);
}

function setContinuous(value: boolean) {
  emit({ continuous: value });
  savePrefs();
}

function setAutoScroll(value: boolean) {
  emit({ autoScroll: value });
  savePrefs();
}

function setSleep(kind: AudioSleep["kind"], minutes?: number) {
  ensureClient();
  if (kind === "off") {
    emit({ sleep: { kind: "off", endsAt: null }, sleepRemaining: null });
    return;
  }
  if (kind === "end") {
    emit({ sleep: { kind: "end", endsAt: null }, sleepRemaining: null });
    return;
  }
  const endsAt = Date.now() + (minutes ?? 20) * 60_000;
  sleepSecondKey = Math.round((minutes ?? 20) * 60);
  emit({ sleep: { kind: "timer", endsAt }, sleepRemaining: sleepSecondKey });
}

function toggleSaved(slug: string) {
  ensureClient();
  const saved = state.saved.includes(slug) ? state.saved.filter((item) => item !== slug) : [slug, ...state.saved];
  writeJson(SAVED_KEY, saved);
  emit({ saved });
}

function addToQueue(slug: string) {
  ensureClient();
  if (state.queue.includes(slug)) return;
  const queue = state.currentSlug ? [...state.queue, slug] : [slug, ...ARCHIVE_SLUGS.filter((item) => item !== slug)];
  emit({ queue, queueIndex: state.currentSlug ? state.queueIndex : 0 });
  saveQueueState();
}

function playNextInQueue(slug: string) {
  ensureClient();
  const queue = state.queue.filter((item) => item !== slug);
  const insertAt = state.currentSlug ? state.queueIndex + 1 : 0;
  queue.splice(insertAt, 0, slug);
  emit({ queue, queueIndex: state.currentSlug && insertAt <= state.queueIndex ? state.queueIndex + 1 : state.queueIndex });
  saveQueueState();
}

function removeFromQueue(index: number) {
  ensureClient();
  const queue = state.queue.filter((_, i) => i !== index);
  let queueIndex = state.queueIndex;
  if (index < state.queueIndex) queueIndex = Math.max(0, queueIndex - 1);
  else if (index === state.queueIndex) queueIndex = Math.min(queue.length - 1, queueIndex);
  emit({ queue, queueIndex: Math.max(0, queueIndex) });
  saveQueueState();
}

function moveQueueItem(index: number, direction: -1 | 1) {
  ensureClient();
  const target = index + direction;
  if (target < 0 || target >= state.queue.length) return;
  const queue = [...state.queue];
  [queue[index], queue[target]] = [queue[target], queue[index]];
  let queueIndex = state.queueIndex;
  if (queueIndex === index) queueIndex = target;
  else if (queueIndex === target) queueIndex = index;
  emit({ queue, queueIndex });
  saveQueueState();
}

function playArchiveList(slugs: string[], startIndex = 0) {
  const queue = slugs.filter((slug) => getAudioEpisode(slug));
  if (!queue.length) return;
  const index = clamp(startIndex, 0, queue.length - 1);
  void playEpisode(queue[index], { queue: { slugs: queue, index }, fresh: true });
}

async function refreshStorage() {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return;
  try {
    const estimate = await navigator.storage.estimate();
    emit({ storage: { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 } });
  } catch {
    /* ignore */
  }
}

async function resolveOfflineObjectUrl(slug: string) {
  const ep = getAudioEpisode(slug);
  if (!ep || typeof caches === "undefined") return;
  if (offlineObjectUrls.has(slug)) return;
  try {
    const cache = await caches.open(OFFLINE_CACHE);
    const cached = await cache.match(new URL(ep.src, window.location.origin).href);
    if (cached) {
      const blob = await cached.blob();
      if (blob.size >= 4096) {
        const url = URL.createObjectURL(blob);
        offlineObjectUrls.set(slug, url);
      }
    }
  } catch {
    /* ignore */
  }
}

async function downloadOffline(slug: string) {
  ensureClient();
  const ep = getAudioEpisode(slug);
  if (!ep || typeof caches === "undefined") return;
  if (state.downloading.includes(slug)) return;
  emit({ downloading: [...state.downloading, slug], error: null });
  try {
    const response = await fetch(ep.src, { cache: "force-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    if (blob.size < 4096) throw new Error("empty audio");
    const cache = await caches.open(OFFLINE_CACHE);
    await cache.put(new URL(ep.src, window.location.origin).href, new Response(blob, { headers: { "Content-Type": "audio/mpeg" } }));
    const offline = [...new Set([...state.offline, slug])];
    emit({ offline, downloading: state.downloading.filter((item) => item !== slug) });
    void resolveOfflineObjectUrl(slug);
    void refreshStorage();
  } catch {
    emit({ downloading: state.downloading.filter((item) => item !== slug), error: "load" });
  }
}

async function removeOffline(slug: string) {
  ensureClient();
  const ep = getAudioEpisode(slug);
  if (!ep || typeof caches === "undefined") return;
  try {
    const cache = await caches.open(OFFLINE_CACHE);
    await cache.delete(new URL(ep.src, window.location.origin).href);
  } catch {
    /* ignore */
  }
  const url = offlineObjectUrls.get(slug);
  if (url) {
    URL.revokeObjectURL(url);
    offlineObjectUrls.delete(slug);
  }
  emit({ offline: state.offline.filter((item) => item !== slug) });
  void refreshStorage();
}

async function clearOffline() {
  ensureClient();
  if (typeof caches === "undefined") return;
  try {
    await caches.delete(OFFLINE_CACHE);
  } catch {
    /* ignore */
  }
  emit({ offline: [] });
  void refreshStorage();
}

async function detectOffline() {
  if (typeof caches === "undefined") return;
  try {
    const cache = await caches.open(OFFLINE_CACHE);
    const keys = await cache.keys();
    const urls = new Set(keys.map((request) => new URL(request.url).pathname));
    const offline = audioEpisodes.filter((episode) => urls.has(episode.src)).map((episode) => episode.slug);
    if (offline.length !== state.offline.length || offline.some((slug) => !state.offline.includes(slug))) emit({ offline });
    offline.forEach((slug) => void resolveOfflineObjectUrl(slug));
    void refreshStorage();
  } catch {
    /* ignore */
  }
}

function expand(expanded: boolean) {
  ensureClient();
  emit({ expanded, dockOpen: expanded || state.currentSlug ? true : state.dockOpen });
}

function openDock() {
  ensureClient();
  emit({ dockOpen: true });
}

function closeDock() {
  ensureClient();
  if (state.playing) pausePlayback();
  emit({ dockOpen: false, expanded: false });
}

function clearError() {
  emit({ error: null });
}

function useFallback() {
  ensureClient();
  if (state.currentSlug) startFallback(state.currentSlug, state.currentTime);
}

function ensureClient() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  const prefs = readJson<Partial<AudioPrefs>>(PREFS_KEY, {});
  const history = readJson<Record<string, AudioHistoryEntry>>(HISTORY_KEY, {});
  const saved = readJson<string[]>(SAVED_KEY, []).filter((slug) => !!getAudioEpisode(slug));
  const queueState = readJson<{ currentSlug?: string | null; time?: number; queue?: string[]; queueIndex?: number }>(QUEUE_KEY, {});
  const restoredSlug = queueState.currentSlug && getAudioEpisode(queueState.currentSlug) ? queueState.currentSlug : null;
  const queue = (queueState.queue ?? []).filter((slug) => !!getAudioEpisode(slug));
  const restoredTime = restoredSlug ? resumeTimeFor(restoredSlug, history) || clamp(queueState.time ?? 0, 0, 100000) : 0;
  const speed = typeof prefs.speed === "number" && SPEEDS.includes(prefs.speed as (typeof SPEEDS)[number]) ? prefs.speed : 1;

  emit({
    ready: true,
    speed,
    autoScroll: !!prefs.autoScroll,
    continuous: prefs.continuous !== false,
    history,
    saved,
    queue: queue.length ? queue : [],
    queueIndex: clamp(queueState.queueIndex ?? 0, 0, Math.max(0, queue.length - 1)),
    currentSlug: restoredSlug,
    currentTime: restoredSlug ? restoredTime : 0,
    duration: restoredSlug ? getAudioEpisode(restoredSlug)?.durationSeconds ?? 0 : 0,
    offlineSupported: typeof navigator !== "undefined" && "onLine" in navigator,
    cacheSupported: typeof caches !== "undefined",
  });

  audio = new Audio();
  audio.preload = "none";
  audio.setAttribute("playsinline", "");
  audio.addEventListener("timeupdate", () => {
    if (!audio || usingFallback) return;
    const duration = audio.duration && Number.isFinite(audio.duration) ? audio.duration : state.duration;
    emit({ currentTime: audio.currentTime, duration });
    if (state.currentSlug) savePosition(state.currentSlug);
    updatePositionState();
  });
  audio.addEventListener("loadedmetadata", () => {
    if (!audio) return;
    const duration = audio.duration && Number.isFinite(audio.duration) ? audio.duration : state.duration;
    if (pendingSeek !== null) {
      try { audio.currentTime = pendingSeek; } catch { /* ignore */ }
      emit({ currentTime: pendingSeek, duration });
      pendingSeek = null;
    } else {
      emit({ duration });
    }
    audio.playbackRate = state.speed;
    updatePositionState();
  });
  audio.addEventListener("play", () => {
    emit({ playing: true, fallback: false, error: null });
    const ep = state.currentSlug ? getAudioEpisode(state.currentSlug) : undefined;
    updateMediaSession(ep, true);
    announceFocus(true);
  });
  audio.addEventListener("pause", () => {
    if (usingFallback) return;
    emit({ playing: false });
    if (state.currentSlug) savePosition(state.currentSlug, true);
    updateMediaSession(state.currentSlug ? getAudioEpisode(state.currentSlug) : undefined, false);
    announceFocus(false);
  });
  audio.addEventListener("ended", () => finishEpisode);
  audio.addEventListener("error", () => {
    if (!audio || !audio.src) return;
    emit({ playing: false, error: "load" });
  });

  // Media Session actions (lock screen, headset keys, background controls).
  if ("mediaSession" in navigator) {
    try {
      const ms = navigator.mediaSession;
      ms.setActionHandler("play", () => togglePlay());
      ms.setActionHandler("pause", () => pausePlayback());
      ms.setActionHandler("stop", () => { pausePlayback(); });
      ms.setActionHandler("seekbackward", (details) => skip(-(details.seekOffset ?? 15)));
      ms.setActionHandler("seekforward", (details) => skip(details.seekOffset ?? 15));
      ms.setActionHandler("seekto", (details) => { if (typeof details.seekTime === "number") seek(details.seekTime); });
      ms.setActionHandler("nexttrack", () => next());
      ms.setActionHandler("previoustrack", () => previous());
    } catch {
      /* ignore unsupported handlers */
    }
  }

  // Single audio focus: another media element starting pauses article narration.
  document.addEventListener("play", (event) => {
    const target = event.target as HTMLMediaElement | null;
    if (target && audio && target !== audio && audio.dataset.slug) {
      if (!audio.paused) audio.pause();
    }
  }, true);

  if (watchdog === null) {
    watchdog = window.setInterval(() => {
      if (!state.playing) return;
      // Audio focus with ToMinds Personal Mind: if the browser starts speaking
      // (Mind's SpeechSynthesis), hold the article narration until it finishes.
      if (!usingFallback) {
        try {
          if (window.speechSynthesis?.speaking && audio && !audio.paused) {
            audio.pause();
            announceFocus(false);
            return;
          }
        } catch { /* no-op */ }
      }
      if (usingFallback && fallback.active) {
        const ep = state.currentSlug ? getAudioEpisode(state.currentSlug) : undefined;
        const sentence = ep?.sentences[fallback.index];
        if (sentence) {
          const elapsed = ((performance.now() - fallback.startedAt) / 1000) * state.speed;
          const time = Math.min(sentence.end, fallback.baseTime + elapsed);
          if (Math.abs(time - state.currentTime) > 0.15) emit({ currentTime: time });
        }
      }
      if (state.sleep.kind === "timer" && state.sleep.endsAt) {
        const remaining = Math.max(0, Math.ceil((state.sleep.endsAt - Date.now()) / 1000));
        if (remaining !== sleepSecondKey) {
          sleepSecondKey = remaining;
          emit({ sleepRemaining: remaining });
        }
        if (remaining <= 0) {
          pausePlayback();
          emit({ sleep: { kind: "off", endsAt: null }, sleepRemaining: null });
        }
      }
    }, 500);
  }

  window.addEventListener("online", () => emit({ offlineSupported: true }));
  window.addEventListener("offline", () => emit({ offlineSupported: false }));
  window.addEventListener("pagehide", () => {
    if (state.currentSlug) {
      savePosition(state.currentSlug, true);
      saveQueueState();
    }
  });
  void detectOffline();
  void refreshStorage();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensureClient();
  return () => listeners.delete(listener);
}

function getSnapshot(): AudioState {
  return state;
}

function getServerSnapshot(): AudioState {
  return INITIAL_STATE;
}

export const audioActions = {
  playEpisode,
  playArchiveList,
  togglePlay,
  pausePlayback,
  seek,
  skip,
  next,
  previous,
  playQueueIndex,
  setSpeed,
  setContinuous,
  setAutoScroll,
  setSleep,
  toggleSaved,
  addToQueue,
  playNextInQueue,
  removeFromQueue,
  moveQueueItem,
  downloadOffline,
  removeOffline,
  clearOffline,
  expand,
  openDock,
  closeDock,
  clearError,
  useFallback,
};

export function useAudio() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => {
    ensureClient();
  }, []);
  return { state: snapshot, actions: audioActions };
}
