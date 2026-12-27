import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { site } from "@/lib/site";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const pageTitle = "AI Transparency | Mattia Ciuni";
const card = socialImages("/og.png", "AI Transparency | Mattia Ciuni");

export const metadata: Metadata = {
  title: "AI Transparency | How AI is used on this site",
  description: "How artificial intelligence is used on mattiaciuni.com, including the Personal Mind widget, generated illustrations, and content labeling.",
  alternates: { canonical: "/ai-transparency/", languages: languageAlternates("/ai-transparency/") },
  openGraph: { type: "website", url: "/ai-transparency/", siteName: "Mattia Ciuni", title: pageTitle, description: "How AI is used on this site.", images: card.og },
  twitter: { card: "summary_large_image", title: pageTitle, images: card.twitter },
};

const sections: LegalSection[] = [
  {
    id: "overview",
    title: "Overview",
    content: (
      <>
        <p>This site uses artificial intelligence in a small number of specific ways. This page describes each one.</p>
        <p>The Personal Mind widget is an AI representation of Mattia Ciuni, based on his public knowledge and perspectives. It is not Mattia personally responding.</p>
      </>
    ),
  },
  {
    id: "personal-mind",
    title: "Personal Mind widget",
    content: (
      <>
        <p>The &quot;Ask Mattia Ciuni AI&quot; widget answers questions using Mattia&apos;s published content. It runs on the visitor&apos;s device where possible. Conversations are stored locally in the browser and can be cleared at any time.</p>
        <p>Disclosure shown in the widget: &quot;AI representation of Mattia Ciuni, based on his public knowledge and perspectives. Not Mattia himself.&quot;</p>
      </>
    ),
  },
  {
    id: "generated-illustrations",
    title: "AI-generated illustrations",
    content: (
      <p>Article hero images, in-article illustrations and Open Graph images are generated deterministically from the article&apos;s own text using a mathematical dot-field engine. They are not produced by a generative image model. They are labeled as generative editorial art.</p>
    ),
  },
  {
    id: "voice",
    title: "Voice",
    content: (
      <p>Voice features, where available, use a clearly disclosed synthetic voice. Mattia Ciuni&apos;s personal voice model is not distributed until authorization and legal requirements are documented.</p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    content: (
      <p>Questions about AI use on this site: <a href={`mailto:${site.email}`} className="article-underline">{site.email}</a>.</p>
    ),
  },
];

export default function Page() {
  return <LegalPage title="AI Transparency" intro="How artificial intelligence is used on mattiaciuni.com." sections={sections} />;
}
