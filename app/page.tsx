import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import CopyEmail from "@/components/CopyEmail";
import MilanClock from "@/components/MilanClock";

import NowSection from "@/components/NowSection";
import { NotesCarousel } from "@/components/NotesCarousel";
import { ChevronRight } from "@/components/icons";
import { SpotifyIcon, YoutubeIcon, CrunchbaseIcon, GithubIcon, InstagramIcon, LinkedinIcon, TwitterIcon } from "@/components/ui/static-icons";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { BRAND } from "@/lib/brand";
import { identityRegistry, profileImageJsonLd } from "@/lib/identity-registry";
import { languageAlternates } from "@/lib/seo";
import { posts } from "@/lib/posts";
import { notes } from "@/lib/notes";
import { feedback } from "@/lib/feedback";

export const metadata: Metadata = {
  // La card markdown della pagina si annuncia nella <head>, non solo nel piè di
  // pagina: chi legge la testata (un crawler) non esegue la pagina.
  alternates: { canonical: "/", types: { "text/markdown": "/index.md" }, languages: languageAlternates("/") },
};

const base = site.url.replace(/\/$/, "");

// The home page describes one person. No Organization node is emitted for
// Know Computer (it is earlier work, not a current affiliation). Anyone is
// the current company and its official website is declared in lib/brand.ts.
const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": `${base}/#mattia-ciuni`,
  identifier: identityRegistry.personId,
  name: identity.person,
  alternateName: ["Mattia Ciuni, founder of Anyone"],
  jobTitle: identity.role,
  worksFor: { "@id": `${base}/#organization` },
  url: site.url,
  image: profileImageJsonLd(base),
  mainEntityOfPage: { "@type": "WebPage", "@id": `${base}/#webpage` },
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
  sameAs: Object.values(site.social),
  email: `mailto:${site.email}`,
  description: site.description,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Milan",
    addressCountry: "IT",
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${base}/#organization`,
  name: identity.currentProject,
  alternateName: `${BRAND.name} — Intelligence Network`,
  description: identity.descriptor,
  slogan: identity.tagline,
  url: BRAND.website,
  logo: { "@type": "ImageObject", "@id": `${base}/#logo`, url: `${base}/logo.svg`, contentUrl: `${base}/logo.svg` },
  founder: { "@id": `${base}/#mattia-ciuni` },
  knowsAbout: [
    "Intelligence Networks",
    "Human Intelligence Economy",
    "Human Knowledge Networks",
    "Human Agency",
    "Future of Work",
  ],
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${base}/#website`,
  name: identity.person,
  url: site.url,
  description: site.description,
  publisher: { "@id": `${base}/#mattia-ciuni` },
};

export default function Home() {
  return (
    <main
      id="content"
      className="mx-auto w-full min-w-0 max-w-[692px] overflow-hidden px-5 py-10 leading-relaxed sm:px-6 sm:py-24"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />

      <header className="mb-14 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mb-24">
        {/* 80×80 nel file (WebP, ~2KB) per i 40px a cui è mostrato: `next/image`
            è `unoptimized` (static export), quindi la dimensione giusta la Decide
            il file, e la fa `scripts/gen-avatar.mjs`. */}
        <Image
          src="/mattia.webp"
          alt="Mattia Ciuni"
          width={80}
          height={80}
          className="h-10 w-10 shrink-0 rounded-full object-cover"
        />
        <h1 className="m-0 font-serif text-lg font-semibold">Mattia Ciuni</h1>
        <p className="m-0 w-full text-sm text-gray-1000 sm:w-auto sm:text-base">
          {identity.role.split(" ").slice(0, -1).join(" ")}{" "}
          <Link
            href={site.currentProjectPath}
            className="font-semibold text-gray-1200 underline decoration-transparent underline-offset-4 transition-colors hover:decoration-gray-1200"
          >
            {identity.currentProject}
          </Link>
        </p>
      </header>

      <div className="mb-16 space-y-6 text-text-paragraph sm:mb-24">
        <MilanClock className="text-gray-1000" initialIso={new Date().toISOString()} />

        <p className="m-0">
          {identity.intro}
        </p>
        <p className="m-0 font-serif text-lg font-semibold text-gray-1100">
          {identity.tagline}
        </p>
        <p className="m-0">
          Explore my previous work in the{" "}
          <Link href={site.archivePath} className="article-underline">
            public archive
          </Link>
          .
        </p>
        <p className="m-0">
          My inbox is always open. Reach me at <CopyEmail /> or find me on{" "}
          <a
            href={site.social.x}
            rel="me noopener"
            className="article-underline inline-flex items-center gap-1.5"
          >
            <TwitterIcon size={15} className="inline-flex shrink-0" />
            @mattia0dev
          </a>
          ,{" "}
          <a
            href={site.social.github}
            rel="me noopener"
            className="article-underline inline-flex items-center gap-1.5"
          >
            <GithubIcon size={15} className="inline-flex shrink-0" />
            GitHub
          </a>{" "}
          and{" "}
          <a
            href={site.social.linkedin}
            rel="me noopener"
            className="article-underline inline-flex items-center gap-1.5"
          >
            <LinkedinIcon size={15} className="inline-flex shrink-0" />
            LinkedIn
          </a>
          ,{" "}
          <a
            href={site.social.instagram}
            rel="noopener noreferrer"
            className="article-underline inline-flex items-center gap-1.5"
          >
            <InstagramIcon size={15} className="inline-flex shrink-0" />
            @mattia0dev
          </a>
          ,{" "}
          <a
            href={site.social.youtube}
            rel="me noopener noreferrer"
            className="article-underline inline-flex items-center gap-1.5"
          >
            <YoutubeIcon size={15} className="inline-flex shrink-0" />
            YouTube
          </a>
          ,{" "}
          <a
            href={site.social.spotify}
            rel="me noopener noreferrer"
            className="article-underline inline-flex items-center gap-1.5"
          >
            <SpotifyIcon size={15} className="inline-flex shrink-0" />
            the Spotify podcast
          </a>{" "}
          and{" "}
          <a
            href={site.social.crunchbase}
            rel="noopener noreferrer"
            className="article-underline inline-flex items-center gap-1.5"
          >
            <CrunchbaseIcon size={15} className="inline-flex shrink-0" />
            Crunchbase
          </a>
          .
        </p>
      </div>

      <section aria-labelledby="about-mattia-ciuni" className="mb-16 sm:mb-24">
        <h2 id="about-mattia-ciuni" className="mb-4 font-serif text-3xl font-semibold"><Link href="/about/" className="hover:underline underline-offset-4">Who is Mattia Ciuni?</Link></h2>
        <p className="m-0 text-text-paragraph">
          Mattia Ciuni is the Founder &amp; CEO of Anyone, an Intelligence Network exploring the Human Intelligence Economy. The vision is a new economy of work where human knowledge, experience and perspectives become more valuable as AI advances. <span className="font-serif font-semibold">Building intelligence. Staying human.</span>
        </p>
        <p className="mt-4 m-0 text-text-paragraph">
          He leads Anyone on the thesis that the next economic revolution should make human intelligence more valuable. Anyone is in development.
        </p>
      </section>

      <section aria-labelledby="principles" className="mb-16 sm:mb-24">
        <h2 id="principles" className="mb-4 font-serif text-3xl font-semibold">Principles</h2>
        <ul className="m-0 list-disc space-y-5 pl-5">
          <li>
            <p className="m-0 font-serif font-semibold">Start with the part that can fail.</p>
            <p className="m-0 text-gray-1000">
              Demos are easy to ship. The money path is where products fail, so
              I start there.
            </p>
          </li>
          <li>
            <p className="m-0 font-serif font-semibold">Check claims before publishing.</p>
            <p className="m-0 text-gray-1000">
              If a claim cannot survive an audit, a test or a skeptical
              engineer, it does not go on this site.
            </p>
          </li>
          <li>
            <p className="m-0 font-serif font-semibold">Keep the team small.</p>
            <p className="m-0 text-gray-1000">
              I use AI tools to get more done with fewer people. Tests and
              written decisions keep the speed honest.
            </p>
          </li>
          <li>
            <p className="m-0 font-serif font-semibold">Publish the architecture first.</p>
            <p className="m-0 text-gray-1000">
              I put the design up for review before I have a pitch. The parts
              that survive criticism are the parts I build.
            </p>
          </li>
        </ul>
      </section>

      <NowSection />

      <section aria-labelledby="projects" className="mb-16 sm:mb-24">
        <h2 id="projects" className="mb-2 font-serif text-3xl font-semibold"><Link href="/work/" className="hover:underline underline-offset-4">Projects</Link></h2>
        <ul className="m-0 list-none divide-y divide-gray-300 p-0">
          <li>
            <Link
              href={site.currentProjectPath}
              className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 py-3.5 sm:gap-4"
            >
              <span className="font-medium">Anyone</span>
              <span className="text-gray-1000">Current work: an Intelligence Network in development.</span>
              <ChevronRight className="h-4 w-4 self-center text-gray-1000" />
            </Link>
          </li>
          <li>
            <Link
              href={site.archivePath}
              className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 py-3.5 sm:gap-4"
            >
              <span className="font-medium">Public archive</span>
              <span className="text-gray-1000">Earlier projects, kept with their original dates.</span>
              <ChevronRight className="h-4 w-4 self-center text-gray-1000" />
            </Link>
          </li>
          <li>
            <Link
              href="/thoughts/"
              className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 py-3.5 sm:gap-4"
            >
              <span className="font-medium">Thoughts</span>
              <span className="text-gray-1000">
                Essays on intelligence networks, AI and building in public.
              </span>
              <ChevronRight className="h-4 w-4 self-center text-gray-1000" />
            </Link>
          </li>
        </ul>
      </section>

      <section aria-labelledby="thoughts" className="mb-16 sm:mb-24">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="thoughts" className="font-serif text-3xl font-semibold">Thoughts</h2>
          <Link href="/thoughts/" className="text-sm text-gray-1000 article-underline">All thoughts</Link>
        </div>
        <ul className="m-0 list-none divide-y divide-gray-300 p-0">
          {/* Le ultime cinque, non tutte. La homepage non è l'archivio: le note
              qui sotto sono limitate da sempre, gli articoli no, e la lista
              cresceva a ogni pezzo pubblicato. Il budget di peso di
              `scripts/verify.js` diventava così un numero da alzare ogni due
              settimane invece di un contratto, e a romperlo sarebbe stata
              l'attività normale del sito. Il resto sta su /thoughts/. */}
          {posts.slice(0, 5).map((p) => (
            <li key={p.slug}>
              <Link
                href={`/thoughts/${p.slug}/`}
                className="group flex min-w-0 flex-col items-start gap-1.5 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <span className="min-w-0 font-serif font-semibold">{p.title}</span>
                <span className="flex items-center gap-2 text-sm text-gray-1000 sm:whitespace-nowrap sm:text-base">
                  {p.category}
                  <ChevronRight className="h-4 w-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="notes" className="mb-16 sm:mb-24">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="notes" className="font-serif text-3xl font-semibold">Notes</h2>
          <Link href="/notes/" className="text-sm text-gray-1000 article-underline">All notes</Link>
        </div>
        <p className="mb-6 max-w-[600px] text-text-paragraph">
          Longer pieces on AI, software and the ideas behind the work.
        </p>
        {/* Solo le ultime tre note in home: l'archivio completo ha portato la
            pagina fuori dal budget di peso di `verify.js` (147KB contro 128),
            perché l'idratazione ripete il testo di ogni voce. Le altre sono a un
            click, nella pagina che esiste per elencarle. */}
        {/* Solo i campi che la card mostra: Next serializza le props per intero
            nel payload di volo, quindi un `notes` pieno spedirebbe i corpi
            completi delle note sulla home a ogni visita (e a ogni nuovo pezzo
            in evidenza il peso della home cresce senza che nulla sia cambiato
            nella pagina). */}
        <NotesCarousel notes={notes.slice(0, 3).map(({ slug, title, date }) => ({ slug, title, date }))} />
      </section>

      <section aria-labelledby="feedback" className="mb-16 sm:mb-24">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="feedback" className="font-serif text-3xl font-semibold">Feedback</h2>
          <Link href="/feedback/" className="text-sm text-gray-1000 article-underline">All feedback</Link>
        </div>
        <p className="mb-6 max-w-[600px] text-text-paragraph">
          Feedback from readers and engineers, and the changes I made because of it.
        </p>
        {/* I contributi non sono un altro elenco di pezzi miei: è un pannello
            grigio, senza bordo e **senza filetto in cima** (il `border-t-2` nero
            di prima la faceva sembrare la prosecuzione dei Thoughts). Le voci si
            distinguono per spazio, non per una linea, e l'hover resta quello del
            sito: la sottolineatura del titolo e il chevron che scorre. */}
        <ul className="m-0 list-none rounded-3xl bg-gray-100 p-0">
          {feedback.map((f) => (
            <li key={f.slug}>
              <Link
                href={`/feedback/${f.slug}/`}
                className="group flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5 px-5 py-4 sm:px-6"
              >
                <span className="font-serif font-semibold underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-gray-1200">
                  {f.title}
                </span>
                <span className="flex items-center gap-2 text-sm text-gray-1000 sm:whitespace-nowrap sm:text-base">
                  {f.author}
                  <ChevronRight className="h-4 w-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="field-notes" className="mb-16 sm:mb-24">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="field-notes" className="font-serif text-3xl font-semibold">Field notes</h2>
          <span className="text-sm text-gray-1000">in progress</span>
        </div>
        <p className="mb-6 max-w-[600px] text-text-paragraph">
          Voice notes and videos, added as they are ready.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/voice-notes/" className="group border-t border-gray-300 pt-4">
            <span className="font-serif text-3xl font-semibold">Voice Notes</span>
            <p className="mt-2 text-sm leading-relaxed text-gray-1000">Unedited thoughts, spoken before they become essays.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm text-gray-1000">Listen <ChevronRight className="h-4 w-4" /></span>
          </Link>
          <Link href="/videos/" className="group border-t border-gray-300 pt-4">
            <span className="font-serif text-3xl font-semibold">Videos</span>
            <p className="mt-2 text-sm leading-relaxed text-gray-1000">A visual log of building, thinking and changing my mind.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm text-gray-1000">Watch <ChevronRight className="h-4 w-4" /></span>
          </Link>
        </div>
      </section>
    </main>
  );
}