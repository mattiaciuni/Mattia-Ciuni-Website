import BlogPost from "@/app/thoughts/[slug]/page";
import { getPost, posts } from "@/lib/posts";
import { LOCALES, isLocale } from "@/lib/i18n";
import { languageAlternates, isSearchArchive } from "@/lib/seo";

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => posts.map((post) => ({ locale, slug: post.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) return {};
  const post = getPost(slug);
  return post ? { title: post.seoTitle ?? post.title, description: post.description, ...(isSearchArchive(`/thoughts/${slug}/`) ? { robots: { index: false, follow: true } } : {}), alternates: { canonical: `/${raw}/thoughts/${slug}/`, ...(isSearchArchive(`/thoughts/${slug}/`) ? {} : { languages: languageAlternates(`/thoughts/${slug}/`) }) } } : {};
}

export default async function LocalizedArticle({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : "en";
  return <div lang={locale}><BlogPost params={Promise.resolve({ slug })} fallbackHref={`/${locale}/thoughts/`} locale={locale} /></div>;
}
