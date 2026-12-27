import type { Metadata } from "next";
import Link from "next/link";
import { HistoryBackButton } from "@/components/HistoryBackButton";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const pageTitle = "Work — Founder & CEO of ToMinds";
const description =
  "Mattia Ciuni is the Founder & CEO of ToMinds, an Intelligence Network exploring the Human Intelligence Economy. Building intelligence. Staying human.";
const card = socialImages("/og.png", pageTitle);
const base = site.url.replace(/\/$/, "");

export const metadata: Metadata = {
  title: pageTitle,
  description,
  alternates: { canonical: "/work/", types: { "text/markdown": "/work.md" }, languages: languageAlternates("/work/") },
  openGraph: {
    type: "profile",
    url: "/work/",
    siteName: "Mattia Ciuni",
    title: pageTitle,
    description,
    images: card.og,
  },
  twitter: { card: "summary_large_image", title: pageTitle, description, images: card.twitter },
};

const workJsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "@id": `${base}/work/#webpage`,
  url: `${base}/work/`,
  name: pageTitle,
  description,
  isPartOf: { "@type": "WebSite", name: site.name, url: `${base}/` },
  about: { "@id": `${base}/#mattia-ciuni` },
  mainEntity: {
    "@type": "ItemList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ToMinds", url: `${base}${identity.currentProjectPath}` },
      { "@type": "ListItem", position: 2, name: "Public archive", url: `${base}${identity.archivePath}` },
    ],
  },
};

export default function WorkPage() {
  return (
    <main id="content" className="mx-auto max-w-[692px] px-6 py-12 leading-relaxed sm:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(workJsonLd) }} />
      <header className="mb-16 flex items-center gap-4 sm:mb-24">
        <HistoryBackButton fallbackLabel="Go back" />
        <span className="text-sm text-gray-1000">Work</span>
      </header>

      <section aria-labelledby="work-page-title" className="mb-16 sm:mb-24">
        <h1 id="work-page-title" className="max-w-[620px] font-serif text-4xl font-medium leading-tight text-gray-1200 sm:text-5xl">
          Building intelligence. Staying human.
        </h1>
        <p className="mt-6 max-w-[600px] text-lg leading-relaxed text-text-paragraph">
          Mattia Ciuni is the Founder &amp; CEO of ToMinds, an Intelligence Network exploring a new economy of work where human knowledge, experience and perspectives become more valuable.
        </p>
      </section>

      <section id="work-tominds" aria-labelledby="work-tominds-title" className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="work-tominds-title" className="font-serif text-3xl font-medium">ToMinds</h2>
          <span className="text-sm text-gray-1000">Intelligence Network · {identity.status}</span>
        </div>
        <p className="mt-5 max-w-[600px] text-text-paragraph">
          ToMinds explores the Human Intelligence Economy: human knowledge networks, human agency, and AI that amplifies rather than replaces people. The thesis is that the next economic revolution should not make human intelligence economically irrelevant. It should make human intelligence more valuable.
        </p>
        <p className="mt-4 max-w-[600px] text-text-paragraph">
          This is a vision in development. No launch date, pricing, live capability, funding or legal registration is claimed here.
        </p>
        <Link href={site.currentProjectPath} className="mt-5 inline-flex article-underline text-sm text-gray-1000">Read about ToMinds →</Link>
      </section>

      <section id="archive" aria-labelledby="archive-title" className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="archive-title" className="font-serif text-3xl font-medium">Previous work</h2>
          <span className="text-sm text-gray-1000">Public archive</span>
        </div>
        <p className="mt-5 max-w-[600px] text-text-paragraph">
          Explore my previous work in the public archive: Celeste Browser, Know Computer and Payle, kept for historical context with their original dates and links.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-1000">
          <Link href={site.archivePath} className="article-underline">Open the public archive →</Link>
        </div>
      </section>

      <nav aria-label="Explore the work" className="border-t border-gray-300">
        <Link href="/about/" className="group flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">About Mattia Ciuni</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">Founder &amp; CEO of ToMinds →</span>
        </Link>
        <Link href="/thoughts/" className="group flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">Thoughts</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">The arguments and decisions →</span>
        </Link>
        <Link href="/notes/" className="group flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">Notes</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">The slower context →</span>
        </Link>
      </nav>
    </main>
  );
}
