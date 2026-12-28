import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { site } from "@/lib/site";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const pageTitle = "Accessibility | Mattia Ciuni";
const card = socialImages("/og.png", "Accessibility | Mattia Ciuni");

export const metadata: Metadata = {
  title: "Accessibility | Mattia Ciuni",
  description: "Accessibility statement for mattiaciuni.com: WCAG 2.2 AA target, keyboard navigation, focus states, reduced motion and how to report an issue.",
  alternates: { canonical: "/accessibility/", languages: languageAlternates("/accessibility/") },
  openGraph: { type: "website", url: "/accessibility/", siteName: "Mattia Ciuni", title: pageTitle, description: "WCAG 2.2 AA target, keyboard navigation and how to report an accessibility issue.", images: card.og },
  twitter: { card: "summary_large_image", title: pageTitle, images: card.twitter },
};

const sections: LegalSection[] = [
  {
    id: "commitment",
    title: "Commitment",
    content: <p>This site targets WCAG 2.2 Level AA. Accessibility issues can be reported to <a href={`mailto:${site.email}`} className="article-underline">{site.email}</a>.</p>,
  },
  {
    id: "features",
    title: "Accessibility features",
    content: (
      <ul className="m-0 list-disc space-y-1 pl-5">
        <li>Semantic HTML and keyboard navigation.</li>
        <li>Visible focus states.</li>
        <li>Reduced motion support.</li>
        <li>Light and dark themes.</li>
        <li>Text alternatives for images.</li>
        <li>Responsive layouts.</li>
      </ul>
    ),
  },
];

export default function Page() {
  return <LegalPage title="Accessibility" intro="Accessibility information for mattiaciuni.com." sections={sections} />;
}
