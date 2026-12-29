"use client";

import { useEffect, useState } from "react";
import { ClockIcon, GlobeIcon } from "@/components/ui/static-icons";

const LOCATION = "San Francisco time";

function formatPacific(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "America/Los_Angeles",
    timeZoneName: "short",
  }).format(new Date(iso));
}

/**
 * Server-rendered clock for the header line under "Mattia Ciuni".
 *
 * `initialIso` is stamped at build time by the static page, so the location and
 * a real timestamp are present even before hydration or with JavaScript
 * disabled. On the client the effect immediately switches to the live second
 * ticker. The tabular, fixed-width time slot prevents layout shift when the
 * digits change.
 */
export default function MilanClock({
  className = "",
  initialIso,
}: {
  className?: string;
  initialIso?: string;
}) {
  const [t, setT] = useState<{ fmt: string; iso: string } | null>(() =>
    initialIso ? { fmt: formatPacific(initialIso), iso: initialIso } : null,
  );

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setT({ fmt: formatPacific(d.toISOString()), iso: d.toISOString() });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 ${className}`}>
      <GlobeIcon size={14} className="inline-flex shrink-0" />
      {LOCATION}
      <ClockIcon size={14} className="inline-flex shrink-0" />
      <time dateTime={t?.iso ?? ""} className="inline-block min-w-[7.25rem] tabular-nums">
        {t?.fmt ?? "–:–:–"}
      </time>
    </span>
  );
}
