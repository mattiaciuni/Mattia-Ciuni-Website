import type { Metadata } from "next";
import Link from "next/link";
import { HistoryBackButton } from "@/components/HistoryBackButton";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";
import { canonicalProfileImage, canonicalProfileImageUrl, profileImageJsonLd } from "@/lib/identity-registry";

const pageTitle = "Work — Founder & CEO of Anyone";
const description =
  "Mattia Ciuni is the Founder & CEO of Anyone, an Intelligence Network exploring the Human Intelligence Economy. Building intelligence. Staying human.";
const card = socialImages("/og.png", pageTitle);
const base = site.url.replace(/\/$/, "");

export const metadata: Metadata = {
  title: pageTitle,
  description,
  alternates: { canonical: "/work/", types: { "text/markdown": "/work.md" }, languages: languageAlternates("/work/") },
  openGraph: {
    type: "profile",
    firstName: "Mattia",
    lastName: "Ciuni",
    username: "mattiaciuni",
    url: "/work/",
    siteName: "Mattia Ciuni",
    title: pageTitle,
    description,
    images: [
      ...(Array.isArray(card.og) ? card.og : card.og ? [card.og] : []),
      { url: canonicalProfileImageUrl, width: canonicalProfileImage.width, height: canonicalProfileImage.height, alt: canonicalProfileImage.caption, type: "image/jpeg" },
    ],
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
  about: { "@type": "Person", "@id": `${base}/#mattia-ciuni`, name: identity.person, url: site.url, image: profileImageJsonLd(base), sameAs: Object.values(site.social) },
  mainEntity: {
    "@type": "ItemList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Anyone", url: `${base}${identity.currentProjectPath}` },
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
        <h1 id="work-page-title" className="max-w-[620px] font-serif text-4xl font-semibold leading-tight text-gray-1200 sm:text-5xl">
          Building intelligence. Staying human.
        </h1>
        <p className="mt-6 max-w-[600px] text-lg leading-relaxed text-text-paragraph">
          Mattia Ciuni is the Founder &amp; CEO of Anyone, an Intelligence Network exploring a new economy of work where human knowledge, experience and perspectives become more valuable.
        </p>
      </section>

      <section id="work-anyone" aria-labelledby="work-anyone-title" className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="work-anyone-title" className="font-serif text-3xl font-semibold">Anyone</h2>
          <span className="text-sm text-gray-1000">Intelligence Network · {identity.status}</span>
        </div>
        <p className="mt-5 max-w-[600px] text-text-paragraph">
          Anyone explores the Human Intelligence Economy: human knowledge networks, human agency, and AI that amplifies rather than replaces people. The thesis is that the next economic revolution should not make human intelligence economically irrelevant. It should make human intelligence more valuable.
        </p>
        <p className="mt-4 max-w-[600px] text-text-paragraph">
          This is a vision in development. No launch date, pricing, live capability, funding or legal registration is claimed here.
        </p>
        <Link href={site.currentProjectPath} className="mt-5 inline-flex article-underline text-sm text-gray-1000">Read about Anyone →</Link>
      </section>

      <section id="archive" aria-labelledby="archive-title" className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="archive-title" className="font-serif text-3xl font-semibold">Previous work</h2>
          <span className="text-sm text-gray-1000">Public archive</span>
        </div>
        <p className="mt-5 max-w-[600px] text-text-paragraph">
          Explore my previous work in the public archive: Celeste Browser (sold and acquired by an investment fund), Payle (acquired by an investment fund) and Know Computer (archived entrepreneurial venture), kept for historical context with their original dates and links.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-1000">
          <Link href={site.archivePath} className="article-underline">Open the public archive →</Link>
        </div>
      </section>

      <section id="evidence" aria-labelledby="evidence-title" className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="evidence-title" className="font-serif text-3xl font-semibold">Evidence and limits</h2>
          <span className="text-sm text-gray-1000">Dated artifacts</span>
        </div>
        <p className="mt-5 max-w-[600px] text-text-paragraph">
          Two dated artifacts from the site repository. They document engineering and benchmark work, not adoption or commercial results.
        </p>
        <article className="mt-6 border-b border-gray-300 pb-6">
          <h3 className="font-serif text-xl font-semibold">Engineering pass on this site</h3>
          <p className="mt-1 text-sm text-gray-1000">27 December 2026 · measured on the static export</p>
          <dl className="mt-4 space-y-2 text-sm text-text-paragraph">
            <div>
              <dt className="inline font-medium text-gray-1200">What changed: </dt>
              <dd className="inline">Animated icon components moved to server-rendered SVG with CSS transitions, page images converted to WebP derivatives, and the framework patched to Next.js 16.5.3.</dd>
            </div>
            <div>
              <dt className="inline font-medium text-gray-1200">Evidence: </dt>
              <dd className="inline">
                <a href="https://github.com/mattiaciuni/Mattia-Ciuni-Website/blob/main/ENGINEERING_EXCELLENCE.md" rel="noopener" className="article-underline">ENGINEERING_EXCELLENCE.md</a>{" "}
                records the commands, before/after figures and findings.
              </dd>
            </div>
            <div>
              <dt className="inline font-medium text-gray-1200">What it does not prove: </dt>
              <dd className="inline">users, adoption, revenue, independent certification, or current production performance beyond the recorded local measurement.</dd>
            </div>
          </dl>
        </article>
        <article className="mt-6">
          <h3 className="font-serif text-xl font-semibold">Personal Mind local benchmark</h3>
          <p className="mt-1 text-sm text-gray-1000">27 December 2026 · self-run test</p>
          <dl className="mt-4 space-y-2 text-sm text-text-paragraph">
            <div>
              <dt className="inline font-medium text-gray-1200">What changed: </dt>
              <dd className="inline">150 benchmark cases were executed against the local Personal Mind engine with 367 knowledge entries indexed.</dd>
            </div>
            <div>
              <dt className="inline font-medium text-gray-1200">Evidence: </dt>
              <dd className="inline">
                <a href="https://github.com/mattiaciuni/Mattia-Ciuni-Website/blob/main/MIND_BENCHMARKS.md" rel="noopener" className="article-underline">MIND_BENCHMARKS.md</a>{" "}
                and <a href="https://github.com/mattiaciuni/Mattia-Ciuni-Website/blob/main/MIND_BENCHMARK_RESULTS.json" rel="noopener" className="article-underline">MIND_BENCHMARK_RESULTS.json</a>{" "}
                keep the measured results and their stated limitations.
              </dd>
            </div>
            <div>
              <dt className="inline font-medium text-gray-1200">What it does not prove: </dt>
              <dd className="inline">external validation, production usage, or language-model generation speed; the benchmark used extractive answers and was run locally.</dd>
            </div>
          </dl>
        </article>
      </section>

      <nav aria-label="Explore the work" className="border-t border-gray-300">
        <Link href="/about/" className="group flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">About Mattia Ciuni</span>
          <span className="text-sm text-gray-1000">Founder &amp; CEO of Anyone →</span>
        </Link>
        <Link href="/thoughts/" className="group flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">Thoughts</span>
          <span className="text-sm text-gray-1000">The arguments and decisions →</span>
        </Link>
        <Link href="/notes/" className="group flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">Notes</span>
          <span className="text-sm text-gray-1000">The slower context →</span>
        </Link>
      </nav>
    </main>
  );
}
