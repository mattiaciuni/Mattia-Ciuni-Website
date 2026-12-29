import { SITE_ORIGIN } from "./site-origin";
import { withSiteSettings } from "./cms-settings";
import { identity } from "./identity";
import { BRAND } from "./brand";

const siteDefaults = {
  // Current brand: Anyone (one word, capital A), official website https://anyoneis.com.
  name: "Mattia Ciuni",
  // Definitive founder-approved identity.
  role: identity.role,
  tagline: identity.tagline,
  currentProject: BRAND.name,
  companyWebsite: BRAND.website,
  currentProjectPath: BRAND.workPath,
  archivePath: BRAND.archivePath,
  // Archived earlier company: kept for preserved articles, job feeds and the
  // archive pages. It is never presented as the current company.
  historicalCompany: {
    name: "Know Computer",
    url: "https://knowcomputer.com",
  },
  // Dominio di produzione. `lib/site-origin.ts` valida la configurazione
  // `NEXT_PUBLIC_SITE_URL` del progetto Pages e restituisce sempre l'unica
  // origine SEO autorizzata. Usato da metadataBase, canonical, sitemap,
  // robots, llms.txt, JSON-LD, RSS e OG.
  // Current canonical host: mattiaciuni.com (declared in lib/site-origin.ts).
  url: SITE_ORIGIN,
  description: identity.profileDescriptor,
  email: identity.email,
  locale: "en_US",
  language: "en",
  social: identity.social,
} as const;

/**
 * `site` e' il default in codice con l'eventuale override del pannello applicato
 * sopra. Il tipo resta quello del default (`as const` del literal): un override
 * non puo' cambiare la forma dell'oggetto, solo i valori delle chiavi gia'
 * dichiarate, quindi `site.social.linkedin` resta una stringa per il compilatore.
 */
export const site = withSiteSettings(siteDefaults);
