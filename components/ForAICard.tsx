"use client";

import { usePathname } from "next/navigation";
import { aiPathFor, markdownCardFor } from "@/lib/ai-view";

export function ForAICard() {
  const pathname = usePathname() ?? "/";
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p.startsWith("/_")) return null;
  // La dashboard privata non ha una card, quindi non se ne annuncia una: il link
  // in fondo a `/admin/feedback/` puntava a `/admin/feedback.md`, cioè raccontava
  // a chiunque leggesse l'HTML che esiste una versione macchina di quella pagina.
  // Le pagine private non si annunciano, qui come in ogni indice.
  if (p === "/admin" || p.startsWith("/admin/")) return null;
  if (p === "/nda" || p.startsWith("/nda/")) return null;
  const card = markdownCardFor(pathname);
  return (
    <p className="text-xs">
      For AI: <a href={card}>{card.replace(/^\//, "")}</a> · <a href={aiPathFor(pathname)}>AI View</a>
    </p>
  );
}
