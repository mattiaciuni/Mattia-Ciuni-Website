"use client";

import { useEffect, useState } from "react";

type Manifest = {
  snapshot_version: string;
  generated_at: string;
  counts: { documents: number; entities: number; relationships: number; triples: number; languages: string[] };
};

export function KnowledgeStatus({ compact = false }: { compact?: boolean }) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/knowledge/manifest.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive) return;
        if (data?.snapshot_version) setManifest(data);
        else setFailed(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  if (failed) return <span className="text-gray-1000">Snapshot metadata unavailable.</span>;
  if (!manifest) return <span className="text-gray-1000">Loading snapshot metadata…</span>;
  if (compact) {
    return (
      <span className="font-pixel text-[10px] text-gray-1000">
        {manifest.snapshot_version} · {manifest.counts.documents} docs · {manifest.counts.entities} entities
      </span>
    );
  }
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      <div><dt className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Snapshot</dt><dd className="font-mono text-xs">{manifest.snapshot_version}</dd></div>
      <div><dt className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Documents</dt><dd>{manifest.counts.documents}</dd></div>
      <div><dt className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Entities</dt><dd>{manifest.counts.entities}</dd></div>
      <div><dt className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Triples</dt><dd>{manifest.counts.triples}</dd></div>
    </dl>
  );
}
