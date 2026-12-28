import { audioEpisodes, audioVoice, type AudioEpisode } from "./audio";
import { site } from "./site";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function rfc2822(date: string): string {
  return new Date(`${date}T09:00:00Z`).toUTCString();
}

function itunesDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

const LOCALE_LABEL: Record<string, string> = {
  en: "English",
  it: "Italiano",
  fr: "Français",
  es: "Español",
  de: "Deutsch",
};

export function podcastFeedPath(locale: string): string {
  return locale === "en" ? "/podcast.xml" : `/podcast/${locale}.xml`;
}

/**
 * Valid RSS 2.0 + iTunes podcast feed generated from the same audio manifest
 * that powers the on-site player. Channel artwork is the original Heaven Blue
 * dot artwork; episode artwork is the article's square-microdot OG card.
 * Language-specific feeds publish the same editorial episodes with a localised
 * channel language/title so platforms can surface language variants.
 */
export function buildPodcastFeed(locale = "en"): string {
  const base = site.url.replace(/\/$/, "");
  const language = LOCALE_LABEL[locale] ? locale : "en";
  const channelTitle = language === "en"
    ? "Mattia Ciuni — Thoughts (Audio Edition)"
    : `Mattia Ciuni — Thoughts (Audio Edition, ${LOCALE_LABEL[language]})`;
  const channelDescription =
    "Full-length spoken editions of Mattia Ciuni's published articles on ToMinds, AI agents, authorization and building in public. " +
    "AI-generated narration of the author's complete text, read by a local neural voice. Written articles remain the primary edition.";
  const feedHref = `${base}${podcastFeedPath(language)}`;

  const items = audioEpisodes.map((episode: AudioEpisode) => {
    const articleUrl = `${base}${language === "en" ? "" : `/${language}`}/thoughts/${episode.slug}/`;
    const enclosure = `${base}${episode.src}`;
    const artwork = `${base}/thoughts/${episode.slug}/og.png`;
    return `    <item>
      <title>${escapeXml(episode.title)}</title>
      <link>${escapeXml(articleUrl)}</link>
      <guid isPermaLink="false">urn:tominds:editorial-audio:${escapeXml(episode.slug)}</guid>
      <pubDate>${rfc2822(episode.date)}</pubDate>
      <description>${escapeXml(`${episode.description} ${episode.disclosure}`)}</description>
      <enclosure url="${escapeXml(enclosure)}" length="${episode.bytes}" type="audio/mpeg"/>
      <itunes:duration>${itunesDuration(episode.durationSeconds)}</itunes:duration>
      <itunes:author>Mattia Ciuni</itunes:author>
      <itunes:summary>${escapeXml(`${episode.description} ${episode.disclosure}`)}</itunes:summary>
      <itunes:image href="${escapeXml(artwork)}"/>
      <itunes:episodeType>full</itunes:episodeType>
      <itunes:explicit>false</itunes:explicit>
      <itunes:keywords>${escapeXml(episode.tags.join(", "))}</itunes:keywords>
      <content:encoded><![CDATA[<p>${escapeXml(episode.description)}</p><p>${escapeXml(episode.disclosure)}</p><p><a href="${escapeXml(articleUrl)}">Read the written article</a>.</p>]]></content:encoded>
    </item>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
  xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"
  xmlns:content="http://purl.org/rss/1.0/modules/content/"
  xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channelTitle)}</title>
    <link>${base}/thoughts/</link>
    <atom:link href="${escapeXml(feedHref)}" rel="self" type="application/rss+xml"/>
    <description>${escapeXml(channelDescription)}</description>
    <language>${language}</language>
    <copyright>Mattia Ciuni</copyright>
    <generator>ToMinds Editorial Audio</generator>
    <lastBuildDate>${rfc2822(audioEpisodes[0]?.updated ?? audioEpisodes[0]?.date ?? "2026-01-01")}</lastBuildDate>
    <itunes:author>Mattia Ciuni</itunes:author>
    <itunes:summary>${escapeXml(channelDescription)}</itunes:summary>
    <itunes:type>episodic</itunes:type>
    <itunes:explicit>false</itunes:explicit>
    <itunes:owner><itunes:name>Mattia Ciuni</itunes:name></itunes:owner>
    <itunes:image href="${base}/og.png"/>
    <itunes:category text="Society &amp; Culture"/>
    <itunes:category text="Technology"/>
    <image>
      <url>${base}/og.png</url>
      <title>${escapeXml(channelTitle)}</title>
      <link>${base}/thoughts/</link>
    </image>
    <itunes:new-feed-url>${escapeXml(feedHref)}</itunes:new-feed-url>
${items}
  </channel>
</rss>`;
}

export function podcastVoiceDisclosure(): string {
  return audioVoice.disclosure;
}
