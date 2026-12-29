import type { Metadata } from "next";
import { AnyonePage } from "@/components/AnyonePage";
import { identityPages } from "@/lib/identity-pages";
import { LOCALES, isLocale } from "@/lib/i18n";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = identityPages[locale].project;
  const card = socialImages("/og.png", copy.title);
  return {
    title: copy.title,
    description: copy.description,
    alternates: { canonical: `/${locale}/work/anyone/`, languages: languageAlternates("/work/anyone/") },
    openGraph: { type: "website", url: `/${locale}/work/anyone/`, siteName: "Mattia Ciuni", title: copy.title, description: copy.description, images: card.og },
    twitter: { card: "summary_large_image", title: copy.title, description: copy.description, images: card.twitter },
  };
}

export default async function LocalizedAnyonePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  return <AnyonePage locale={locale} />;
}
