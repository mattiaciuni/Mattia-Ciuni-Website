/**
 * The single public fact source for the current identity.
 *
 * Verified public facts only (27 December 2026):
 * - Mattia Ciuni's current project direction is To Minds.
 * - To Minds is described as an Intelligence Network in development, exploring
 *   the Human Intelligence Economy. No launch, pricing, live capability, legal
 *   entity or corporate relation to Know Computer is claimed here.
 * - `tominds.co` is deliberately absent: its control and launch status were
 *   not verified, so the site does not link it or assert ownership.
 * - The contact email stays `m@knowcomputer.com` until an approved replacement
 *   exists. It is a contact detail, not a current-role statement.
 * - Know Computer, Celeste, Payle, Ceilya and Noesia are archived history.
 *
 * Update this file (and `docs/identity-migration.md`) when a fact changes.
 */
export const identity = {
  person: "Mattia Ciuni",
  role: "Building To Minds",
  currentProject: "To Minds",
  category: "Intelligence Network",
  vision: "Human Intelligence Economy",
  status: "in development",
  homeTitle: "Mattia Ciuni | Building To Minds",
  profileDescriptor:
    "Founder building To Minds, an Intelligence Network exploring the Human Intelligence Economy.",
  descriptor:
    "To Minds is an Intelligence Network in development, built around human knowledge, consent and verified economic participation.",
  intro:
    "I'm building To Minds, an Intelligence Network exploring the Human Intelligence Economy. The ambition is to make human knowledge, experience and capability more accessible, and to create sustainable economic opportunities for the people behind it.",
  historicalNote:
    "My earlier work includes Celeste, Payle, Ceilya, Noesia and Know Computer. These projects remain part of my public work archive. My current focus is To Minds.",
  history:
    "Earlier work includes Celeste, an AI browser, and financial infrastructure for AI agents through Payle, Ceilya and Noesia. Most recently I built Know Computer, a personal context layer for the AI era. Those projects remain part of my public work archive; my current focus is To Minds.",
  currentProjectPath: "/work/to-minds/",
  archivePath: "/work/archive/",
} as const;
