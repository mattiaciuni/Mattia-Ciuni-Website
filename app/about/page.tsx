import type { Metadata } from "next";
import Link from "next/link";
import { HistoryBackButton } from "@/components/HistoryBackButton";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const pageTitle = "About Mattia Ciuni | Building To Minds";
const description =
  "Mattia Ciuni is an Italian founder building To Minds, an Intelligence Network exploring the Human Intelligence Economy. Earlier work includes Celeste.";
const card = socialImages("/og.png", pageTitle);

export const metadata: Metadata = {
  title: pageTitle,
  description,
  alternates: { canonical: "/about/", languages: languageAlternates("/about/") },
  openGraph: {
    type: "profile",
    url: "/about/",
    siteName: "Mattia Ciuni",
    title: pageTitle,
    description,
    images: card.og,
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description,
    images: card.twitter,
  },
};

const personId = `${site.url.replace(/\/$/, "")}/#mattia-ciuni`;
const profileJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  name: pageTitle,
  url: `${site.url.replace(/\/$/, "")}/about/`,
  mainEntity: {
    "@type": "Person",
    "@id": personId,
    name: identity.person,
    url: site.url,
    jobTitle: identity.role,
    description: site.description,
    sameAs: Object.values(site.social),
    knowsAbout: [
      "Intelligence networks",
      "Human Intelligence Economy",
      "consent and data rights",
      "AI agents",
      "agentic commerce",
      "software engineering",
    ],
  },
};

export default function AboutPage() {
  return (
    <main id="content" className="mx-auto max-w-[692px] px-6 py-12 leading-relaxed sm:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(profileJsonLd) }} />
      <header className="mb-16 flex items-center gap-4 sm:mb-24">
        <HistoryBackButton fallbackLabel="Go back" />
        <span className="text-sm text-gray-1000">About</span>
      </header>

      <section aria-labelledby="about-title" className="mb-16 sm:mb-24">
        <h1 id="about-title" className="max-w-[600px] font-serif text-4xl font-medium leading-tight text-gray-1200 sm:text-5xl">
          Mattia Ciuni is building To Minds.
        </h1>
        <p className="mt-6 max-w-[600px] text-lg leading-relaxed text-text-paragraph">
          Mattia Ciuni is an Italian founder building To Minds, an Intelligence Network in development. The ambition is to make human knowledge, experience and capability more accessible, and to create sustainable economic opportunities for the people behind it.
        </p>
      </section>

      <section aria-labelledby="work-title" className="mb-16 sm:mb-24">
        <h2 id="work-title" className="mb-4 font-serif text-2xl font-medium">What Mattia Ciuni does</h2>
        <div className="space-y-4 text-text-paragraph">
          <p>He is building To Minds, an Intelligence Network exploring the Human Intelligence Economy. The focus is human knowledge, consent and verified economic participation. To Minds is in development; this site describes the direction, not launched features.</p>
          <p>Earlier work includes Celeste, an AI browser, and financial infrastructure for AI agents through Payle, Ceilya and Noesia. Most recently he built Know Computer, a personal context layer for the AI era. Those projects remain part of his public work archive; the current focus is To Minds.</p>
          <p>He writes about intelligence networks, the Human Intelligence Economy and the decisions behind building in public.</p>
        </div>
      </section>

      <nav aria-label="Explore Mattia Ciuni's work" className="border-t border-gray-300">
        <Link href="/work/to-minds/" className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">To Minds</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">An Intelligence Network in development →</span>
        </Link>
        <Link href="/work/" className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">Work</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">Current focus and earlier projects →</span>
        </Link>
        <Link href="/work/archive/" className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">Work archive</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">Celeste, Payle, Ceilya, Noesia and Know Computer →</span>
        </Link>
        <Link href="/thoughts/" className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">Thoughts</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">Essays on intelligence networks and building in public →</span>
        </Link>
        <Link href="/notes/" className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-serif text-lg">Notes</span>
          <span className="text-sm text-gray-1000 transition-transform group-hover:translate-x-1">Longer, slower pieces →</span>
        </Link>
      </nav>
    </main>
  );
}
