"use client";

import { useEffect, useState } from "react";
import { ClockIcon, GlobeIcon } from "@/components/ui/static-icons";

export default function MilanClock({ className = "" }: { className?: string }) {
  const [t, setT] = useState<{ fmt: string; iso: string } | null>(null);

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "America/Los_Angeles",
      timeZoneName: "short",
    });
    const tick = () => {
      const d = new Date();
      setT({ fmt: fmt.format(d), iso: d.toISOString() });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className={`flex items-center gap-1.5 ${className}`}>
      <GlobeIcon size={14} className="inline-flex shrink-0" />
      San Francisco time
      <ClockIcon size={14} className="inline-flex shrink-0" />
      <time dateTime={t?.iso ?? ""}>{t?.fmt ?? "–:–:–"}</time>
    </span>
  );
}