import type { Metadata } from "next";
import Link from "next/link";
import { HistoryBackButton } from "@/components/HistoryBackButton";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const pageTitle = "Work by Mattia Ciuni | To Minds and earlier projects";
const description =
  "The work of Mattia Ciuni: building To Minds, an Intelligence Network, with earlier projects including Celeste, Payle, Ceilya, Noesia and Know Computer.";
const card = socialImages("/og.png", "Work | Mattia Ciuni");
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
  isPartOf: { "@type": "WebSite", name: site.name, url: base + "/" },
  about: { "@id": `${base}/#mattia-ciuni` },
  mainEntity: {
    "@type": "ItemList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "To Minds",
        url: `${base}/work/to-minds/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Know Computer (earlier project)",
        url: `${base}/work/archive/#know-computer`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "Celeste (earlier project)",
        url: `${base}/work/archive/#celeste`,
      },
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
          Building To Minds, and the questions that came before.
        </h1>
        <p className="mt-6 max-w-[600px] text-lg leading-relaxed text-text-paragraph">
          This is the short map of Mattia Ciuni&apos;s work. The current focus is To Minds, an Intelligence Network exploring the Human Intelligence Economy. Earlier projects remain part of the public work archive.
        </p>
      </section>

      <section id="to-minds" aria-labelledby="to-minds-title" className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="to-minds-title" className="font-serif text-3xl font-medium">To Minds</h2>
          <span className="text-sm text-gray-1000">Current focus · {identity.status}</span>
        </div>
        <p className="mt-5 max-w-[600px] text-text-paragraph">
          To Minds is an Intelligence Network in development, built around human knowledge, consent and verified economic participation. The ambition is the Human Intelligence Economy: a network that makes human knowledge, experience and capability more accessible, and creates sustainable economic opportunities for the people behind it.
        </p>
        <p className="mt-4 max-w-[600px] text-text-paragraph">
          The direction is a research thesis, not a claim that the product is live. No launch date, pricing or live capability is stated here, and the site does not link a company domain until its control and launch status are verified.
        </p>
        <Link href="/work/to-minds/" className="mt-5 inline-flex article-underline text-sm text-gray-1000">Read about To Minds →</Link>
      </section>

      <section id="archive" aria-labelledby="archive-title" className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="archive-title" className="font-serif text-3xl font-medium">Earlier work</h2>
          <span className="text-sm text-gray-1000">Archive</span>
        </div>
        <p className="mt-5 max-w-[600px] text-text-paragraph">
          My earlier work includes Know Computer, Celeste, Payle, Ceilya and Noesia. These projects remain part of my public work archive. They are history, not my current work.
        </p>
        <p className="mt-4 max-w-[600px] text-text-paragraph">
          Know Computer was a personal context layer for the AI era. The founder essay dated 9 October 2026 explains why I built it, and the note dated 9 October 2026 records the change of name from Noesia to Know Computer.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-1000">
          <Link href="/work/archive/" className="article-underline">Full work archive →</Link>
          <Link href="/thoughts/why-im-building-knowcomputer/" className="article-underline">The essay on why I built Know Computer →</Link>
          <Link href="/notes/noesia-is-now-know-computer/" className="article-underline">The founder update →</Link>
        </div>
      </section>

      <section aria-labelledby="topics-title" className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
        <h2 id="topics-title" className="font-serif text-3xl font-medium">The topics underneath</h2>
        <p className="mt-5 max-w-[600px] text-text-paragraph">
          The projects are connected by a set of questions I keep returning to: how intelligence can respect consent, how software receives authority without losing accountability, how an outcome can be measured honestly, and how a founder can build in public without turning the work into theatre. These are the subjects behind the site, and they are more useful than a page of invented expertise.
        </p>
        <ul className="mt-6 grid gap-x-8 gap-y-3 text-text-paragraph sm:grid-cols-2">
          <li>Intelligence networks</li>
          <li>Human Intelligence Economy</li>
          <li>Consent, identity and revocation</li>
          <li>Verified economic participation</li>
          <li>AI agents and controlled actions</li>
          <li>Data ownership and permissions</li>
          <li>Building in public</li>
          <li>Reliable systems</li>
        </ul>
      </section>

      <nav aria-label="Explore the work" className="border-t border-gray-300">
        <Link href="/about/" className="group flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">About Mattia Ciuni</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">The person behind the work →</span>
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
