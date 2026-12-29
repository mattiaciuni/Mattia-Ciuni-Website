import { BRAND } from "./brand";

/**
 * The single public fact source for the current identity.
 *
 * Founder-approved identity (29 December 2026):
 * - Mattia Ciuni is the Founder & CEO of Anyone.
 * - Anyone is one word, capital A, in every language.
 * - Anyone is an Intelligence Network exploring the Human Intelligence Economy.
 * - Positioning line: "Building intelligence. Staying human."
 * - Official company website: https://anyoneis.com (declared in lib/brand.ts).
 *
 * Deliberately not claimed: funding, incorporation details, legal
 * registrations, revenue, users, investors, partnerships, launch dates or live
 * product capabilities. The contact address stays anyone@mattiaciuni.com until
 * an approved replacement exists. Previous work lives in the public archive.
 */
const CONTACT_EMAIL = "anyone@mattiaciuni.com";

export const identity = {
  person: BRAND.founder,
  role: BRAND.role,
  handle: "@mattia0dev",
  email: CONTACT_EMAIL,
  currentProject: BRAND.name,
  companyWebsite: BRAND.website,
  category: BRAND.category,
  vision: BRAND.vision,
  tagline: BRAND.tagline,
  status: BRAND.status,
  homeTitle: `${BRAND.founder} | ${BRAND.role}`,
  profileDescriptor: BRAND.profileDescriptor,
  descriptor: BRAND.descriptor,
  thesis:
    "The next economic revolution should not make human intelligence economically irrelevant. It should make human intelligence more valuable.",
  intro: `I'm the ${BRAND.role}, building the next era of human intelligence. I build in public, test what I ship, and care more about working systems than impressive demos.`,
  bio: `I'm the ${BRAND.role}, building the next era of human intelligence. I build in public, test what I ship, and care more about working systems than impressive demos.\n\nMy inbox is always open. Reach me at ${CONTACT_EMAIL} or find me on X, GitHub, LinkedIn, Instagram, YouTube, Spotify and Crunchbase.`,
  historicalNote: `I'm the ${BRAND.role}. You can explore my previous work in the public archive.`,
  previousWorkNote: "Explore my previous work in the public archive.",
  currentProjectPath: BRAND.workPath,
  archivePath: BRAND.archivePath,
  social: {
    x: "https://x.com/mattia0dev",
    github: "https://github.com/mattiaciuni",
    linkedin: "https://www.linkedin.com/in/mattiaciuni",
    instagram: "https://www.instagram.com/mattia0dev",
    youtube: "https://www.youtube.com/@mattiaciuni",
    spotify: "https://open.spotify.com/show/7n9YvyiUCS1xX4tp6518JQ",
    crunchbase: "https://www.crunchbase.com/person/mattia-ciuni",
  },
} as const;
