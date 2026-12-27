import type { Metadata } from "next";
import { ToMindsPage } from "@/components/ToMindsPage";
import { identityPages } from "@/lib/identity-pages";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const copy = identityPages.en.project;
const card = socialImages("/og.png", copy.title);

export const metadata: Metadata = {
  title: copy.title,
  description: copy.description,
  alternates: {
    canonical: "/work/tominds/",
    types: { "text/markdown": "/work/tominds.md" },
    languages: languageAlternates("/work/tominds/"),
  },
  openGraph: {
    type: "website",
    url: "/work/tominds/",
    siteName: "Mattia Ciuni",
    title: copy.title,
    description: copy.description,
    images: card.og,
  },
  twitter: { card: "summary_large_image", title: copy.title, description: copy.description, images: card.twitter },
};

export default function ToMindsRoute() {
  return <ToMindsPage locale="en" />;
}
