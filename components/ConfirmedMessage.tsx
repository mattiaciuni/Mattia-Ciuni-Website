"use client";

import { useSyncExternalStore } from "react";
import { confirmationForSlug } from "@/lib/careers/confirmation";

// Il messaggio di conferma è per ruolo, ma la pagina è esportata statica
// (niente searchParams lato server). Lo slug arriva dal redirect dell'endpoint
// di verifica (?job=slug) e si legge lato client: la pagina è noindex, il
// contenuto di default è quello generico.
const subscribe = () => () => undefined;
const getJobSlug = () => new URLSearchParams(window.location.search).get("job");
const getServerJobSlug = () => null;

export function ConfirmedMessage() {
  const slug = useSyncExternalStore(subscribe, getJobSlug, getServerJobSlug);
  const confirmation = confirmationForSlug(slug);

  return (
    <>
      <h1 className="font-semibold font-serif text-4xl">{confirmation.title}</h1>
      <p className="mt-6 max-w-[560px] text-[17px] leading-relaxed text-gray-1100">{confirmation.body}</p>
      <p className="mt-8 text-gray-1200">Mattia</p>
    </>
  );
}
