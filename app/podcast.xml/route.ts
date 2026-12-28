import { buildPodcastFeed } from "@/lib/podcast";

export const dynamic = "force-static";

export async function GET() {
  return new Response(buildPodcastFeed("en"), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
