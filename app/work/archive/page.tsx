import type { Metadata } from "next";
import { ArchivePage } from "@/components/ArchivePage";
import { identityPages } from "@/lib/identity-pages";
import { socialImages } from "@/lib/social";

const copy = identityPages.en.archive;
const card = socialImages("/og.png", copy.title);

export const metadata: Metadata = {
  title: copy.title,
  description: copy.description,
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/work/archive/",
    types: { "text/markdown": "/work/archive.md" },
  },
  openGraph: {
    type: "website",
    url: "/work/archive/",
    siteName: "Mattia Ciuni",
    title: copy.title,
    description: copy.description,
    images: card.og,
  },
  twitter: { card: "summary_large_image", title: copy.title, description: copy.description, images: card.twitter },
};

export default function ArchiveRoute() {
  return <ArchivePage locale="en" />;
}
