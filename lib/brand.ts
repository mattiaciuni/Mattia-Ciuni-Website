/**
 * Canonical brand, declared once.
 *
 * Every public representation (Human View, AI View, llms.txt, llms-full.txt,
 * structured data, RAG corpus, feeds, emails and generated cards) reads the
 * brand from here. The personal site stays on mattiaciuni.com; Anyone's
 * official website is https://anyoneis.com.
 */
export const BRAND = {
  name: "Anyone",
  domain: "anyoneis.com",
  website: "https://anyoneis.com",
  founder: "Mattia Ciuni",
  role: "Founder of Anyone",
  roleLong: "Founder & CEO of Anyone",
  category: "Intelligence Network",
  vision: "Human Intelligence Economy",
  tagline: "Building intelligence. Staying human.",
  status: "in development",
  descriptor:
    "Anyone is an Intelligence Network in development, exploring the Human Intelligence Economy. Building intelligence. Staying human.",
  profileDescriptor:
    "Founder of Anyone, an Intelligence Network exploring the Human Intelligence Economy. Building intelligence. Staying human.",
  workPath: "/work/anyone/",
  archivePath: "/work/archive/",
} as const;
