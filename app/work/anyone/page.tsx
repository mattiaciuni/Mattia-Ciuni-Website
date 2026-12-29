import type { Metadata } from "next";
import { AnyonePage } from "@/components/AnyonePage";
import { identityPages } from "@/lib/identity-pages";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const copy = identityPages.en.project;
const card = socialImages("/og.png", copy.title);

export const metadata: Metadata = {
  title: copy.title,
  description: copy.description,
  alternates: {
    canonical: "/work/anyone/",
    types: { "text/markdown": "/work/anyone.md" },
    languages: languageAlternates("/work/anyone/"),
  },
  openGraph: {
    type: "website",
    url: "/work/anyone/",
    siteName: "Mattia Ciuni",
    title: copy.title,
    description: copy.description,
    images: card.og,
  },
  twitter: { card: "summary_large_image", title: copy.title, description: copy.description, images: card.twitter },
};

export default function AnyoneRoute() {
  return <AnyonePage locale="en" />;
}
