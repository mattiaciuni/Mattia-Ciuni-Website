import rawManifest from "@/content/audio/manifest.json";

/**
 * Editorial audio manifest.
 *
 * Produced by `scripts/gen-audio.mts` from the published articles and committed
 * with the MP3 files in `public/audio/`. Every value here (duration, sentence
 * timestamps, waveform buckets) is measured from the real generated audio;
 * nothing is estimated in the browser.
 */
export type AudioSentence = {
  i: number;
  start: number;
  end: number;
  /** Index of the content block in `lib/posts.ts` (-1 = article title). */
  block: number;
  /** Display text exactly as rendered in the article, used for read-along. */
  text: string;
};

export type AudioEpisode = {
  slug: string;
  title: string;
  description: string;
  category: string;
  date: string;
  updated?: string;
  tags: string[];
  language: string;
  src: string;
  duration: number;
  durationSeconds: number;
  bytes: number;
  contentHash: string;
  voice: string;
  voiceDisplayName: string;
  disclosure: string;
  /** 72 real RMS buckets (0..1) from the encoded narration. */
  waveform: number[];
  sentences: AudioSentence[];
  generatedAt: string;
};

export type AudioManifest = {
  version: number;
  voice: {
    provider: string;
    model: string;
    language: string;
    displayName: string;
    disclosure: string;
  };
  voiceConfig: { length_scale: number; noise_scale: number; noise_w_scale: number };
  pipelineVersion: number;
  generatedAt: string;
  episodes: AudioEpisode[];
};

const manifest = rawManifest as unknown as AudioManifest;

export const audioManifest = manifest;
export const audioVoice = manifest.voice;
export const audioLanguage = manifest.voice.language || "en";

/** Newest first, the same order as the article archive. */
export const audioEpisodes: AudioEpisode[] = [...(manifest.episodes ?? [])].sort((a, b) =>
  a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug),
);

export const audioEpisodeBySlug = new Map(audioEpisodes.map((episode) => [episode.slug, episode]));

export function getAudioEpisode(slug: string): AudioEpisode | undefined {
  return audioEpisodeBySlug.get(slug);
}

export function formatAudioTime(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const total = Math.floor(value);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatAudioDurationLong(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${hours} h ${minutes % 60} min`;
  }
  return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
}

/** ISO 8601 duration for schema.org AudioObject and podcast feeds. */
export function isoDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `PT${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}H` : ""}${Math.floor((s % 3600) / 60) ? `${Math.floor((s % 3600) / 60)}M` : ""}${s % 60 ? `${s % 60}S` : ""}` || "PT0S";
}

export function audioCategories(): string[] {
  return [...new Set(audioEpisodes.map((episode) => episode.category))].sort();
}

export function audioTags(): string[] {
  return [...new Set(audioEpisodes.flatMap((episode) => episode.tags))].sort((a, b) => a.localeCompare(b));
}

export function audioLanguages(): string[] {
  return [...new Set(audioEpisodes.map((episode) => episode.language))].sort();
}
