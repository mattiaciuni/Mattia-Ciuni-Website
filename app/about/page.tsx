import type { Metadata } from "next";
import Link from "next/link";
import { HistoryBackButton } from "@/components/HistoryBackButton";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { BRAND } from "@/lib/brand";
import { canonicalProfileImage, canonicalProfileImageUrl, identityRegistry, profileImageJsonLd } from "@/lib/identity-registry";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const pageTitle = "About — Founder of Anyone";
const description =
  "Mattia Ciuni is the founder of Anyone, an Intelligence Network exploring the Human Intelligence Economy. Building intelligence. Staying human.";
const card = socialImages("/og.png", pageTitle);

export const metadata: Metadata = {
  title: pageTitle,
  description,
  alternates: { canonical: "/about/", languages: languageAlternates("/about/") },
  openGraph: {
    type: "profile",
    firstName: "Mattia",
    lastName: "Ciuni",
    username: "mattiaciuni",
    url: "/about/",
    siteName: "Mattia Ciuni",
    title: pageTitle,
    description,
    images: [
      ...(Array.isArray(card.og) ? card.og : card.og ? [card.og] : []),
      { url: canonicalProfileImageUrl, width: canonicalProfileImage.width, height: canonicalProfileImage.height, alt: canonicalProfileImage.caption, type: "image/jpeg" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description,
    images: card.twitter,
  },
};

const base = site.url.replace(/\/$/, "");
const profileJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  name: pageTitle,
  url: `${base}/about/`,
  mainEntity: {
    "@type": "Person",
    "@id": `${base}/#mattia-ciuni`,
    identifier: identityRegistry.personId,
    name: identity.person,
    url: site.url,
    image: profileImageJsonLd(base),
    jobTitle: identity.role,
    worksFor: { "@type": "Organization", "@id": `${base}/#organization`, name: BRAND.name, url: BRAND.website, logo: { "@type": "ImageObject", url: `${base}/logo.svg` } },
    description: site.description,
    sameAs: Object.values(site.social),
    knowsAbout: [
      "Intelligence Networks",
      "Human Intelligence Economy",
      "Human Knowledge Networks",
      "Human Agency",
      "Future of Work",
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
        <h1 id="about-title" className="max-w-[620px] font-serif text-4xl font-semibold leading-tight text-gray-1200 sm:text-5xl">
          Mattia Ciuni is the founder of Anyone.
        </h1>
        <p className="mt-6 max-w-[600px] text-lg leading-relaxed text-text-paragraph">
          Anyone is an Intelligence Network exploring the Human Intelligence Economy. The ambition is to make human knowledge, experience and capability more accessible, and to create sustainable economic opportunities for the people behind it.
        </p>
        <p className="mt-5 font-serif text-xl font-semibold text-gray-1100">{identity.tagline}</p>
        <p className="mt-5 max-w-[600px] text-text-paragraph">Official domain: <a href={BRAND.website} className="article-underline">{BRAND.domain}</a>.</p>
      </section>

      <section aria-labelledby="work-title" className="mb-16 sm:mb-24">
        <h2 id="work-title" className="mb-4 font-serif text-2xl font-semibold">What Mattia Ciuni does</h2>
        <div className="space-y-4 text-text-paragraph">
          <p>
            Mattia Ciuni is the Founder &amp; CEO of Anyone, an Intelligence Network in development. Its long-term vision connects human knowledge, experience and perspectives, and explores a new economy of work in which people participate in the value created through their knowledge.
          </p>
          <p>
            The core thesis is that the next economic revolution should not make human intelligence economically irrelevant. It should make human intelligence more valuable. Anyone communicates this as a vision and does not present unimplemented features as established facts.
          </p>
          <p>
            Mattia writes about intelligence networks, the Human Intelligence Economy, founders, technology and building in public.
          </p>
          <p>
            Explore my previous work in the{" "}
            <Link href={site.archivePath} className="article-underline">public archive</Link>.
          </p>
        </div>
      </section>

      <nav aria-label="Explore Mattia Ciuni's work" className="border-t border-gray-300">
        <Link href={site.currentProjectPath} className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">Anyone</span>
          <span className="text-sm text-gray-1000">An Intelligence Network in development →</span>
        </Link>
        <Link href="/work/" className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">Work</span>
          <span className="text-sm text-gray-1000">Current focus and previous work →</span>
        </Link>
        <Link href={site.archivePath} className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">Public archive</span>
          <span className="text-sm text-gray-1000">Previous work in the public archive →</span>
        </Link>
        <Link href="/thoughts/" className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">Thoughts</span>
          <span className="text-sm text-gray-1000">Essays on intelligence networks and building in public →</span>
        </Link>
        <Link href="/notes/" className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">Notes</span>
          <span className="text-sm text-gray-1000">Longer pieces on AI and software →</span>
        </Link>
      </nav>
    </main>
  );
}
