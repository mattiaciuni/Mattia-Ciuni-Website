"use client";

import { useEffect, useMemo, useState } from "react";

type Entity = { id: string; type: string; name: string; aliases?: string[]; description?: string; url?: string; status?: string };
type Relationship = { subject_id: string; predicate: string; object_id: string; subject_type: string; object_type: string; evidence?: Record<string, unknown> };
type Graph = { snapshot_version: string; entities: Entity[]; relationships: Relationship[] };

export function GraphExplorer() {
  const [graph, setGraph] = useState<Graph | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>("mattia-ciuni");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/knowledge/graph.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive) return;
        if (data?.entities) setGraph(data);
        else setFailed(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (!graph) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return graph.entities;
    return graph.entities.filter((e) => `${e.name} ${e.id} ${(e.aliases || []).join(" ")} ${e.type} ${e.description || ""}`.toLowerCase().includes(needle));
  }, [graph, query]);

  const active = graph?.entities.find((e) => e.id === selected) || filtered[0];
  const relations = useMemo(() => {
    if (!graph || !active) return [];
    return graph.relationships.filter((r) => r.subject_id === active.id || r.object_id === active.id).slice(0, 40);
  }, [graph, active]);

  if (failed) return <p className="text-sm text-gray-1000">The knowledge graph could not be loaded. The machine-readable graph remains available at <a href="/graph.jsonld" className="article-underline">/graph.jsonld</a>.</p>;
  if (!graph) return <p className="text-sm text-gray-1000">Loading public knowledge graph…</p>;

  const nameOf = (id: string) => {
    const entity = graph.entities.find((e) => e.id === id);
    if (entity) return entity.name;
    return id.replace(/^.*\/doc\//, "").replace(/\//g, " · ");
  };
  const typeOf = (rel: Relationship, id: string) => {
    if (rel.subject_id === id) return rel.object_type;
    return rel.subject_type;
  };

  return (
    <div className="space-y-5">
      <label className="block">
        <span className="mb-1 block font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Filter entities</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search entities, aliases or concepts"
          className="w-full rounded border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-1200 outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED]"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <ul className="max-h-96 space-y-1 overflow-y-auto border-b border-gray-200 pb-2" aria-label="Entities">
          {filtered.map((entity) => (
            <li key={entity.id}>
              <button
                type="button"
                onClick={() => setSelected(entity.id)}
                aria-pressed={active?.id === entity.id}
                className={`w-full rounded px-2 py-1 text-left text-sm ${active?.id === entity.id ? "bg-[#69B8ED]/15 text-[#0877D8] dark:text-[#69B8ED]" : "text-gray-1000 hover:text-gray-1200"}`}
              >
                {entity.name}
                <span className="ml-1 font-pixel text-[10px] uppercase">{entity.type}</span>
              </button>
            </li>
          ))}
          {!filtered.length && <li className="text-xs text-gray-1000">No entity matches.</li>}
        </ul>
        {active && (
          <div className="min-w-0 space-y-4">
            <div>
              <h3 className="font-serif text-2xl text-gray-1200">{active.name}</h3>
              <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">{active.type} · {active.id}</p>
              {active.description && <p className="mt-2 text-sm text-gray-1000">{active.description}</p>}
              {active.status && <p className="mt-1 text-xs text-gray-1000">Status: {active.status}</p>}
              {active.url && <p className="mt-1 text-xs"><a href={active.url} className="article-underline" rel="noopener noreferrer">{active.url}</a></p>}
            </div>
            <div>
              <p className="mb-2 font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Documented relationships ({relations.length})</p>
              <ul className="space-y-2 text-sm">
                {relations.map((rel, index) => {
                  const other = rel.subject_id === active.id ? rel.object_id : rel.subject_id;
                  return (
                    <li key={`${rel.predicate}-${other}-${index}`} className="border-b border-gray-200 pb-2">
                      <span className="font-mono text-xs text-[#0877D8] dark:text-[#69B8ED]">{rel.predicate}</span>{" "}
                      <span className="text-gray-1200">{nameOf(other)}</span>{" "}
                      <span className="font-pixel text-[10px] uppercase text-gray-1000">({typeOf(rel, active.id)})</span>
                      {Boolean(rel.evidence?.rule) && <p className="text-xs text-gray-1000">Rule: {String(rel.evidence?.rule)}{rel.evidence?.source_document ? ` · source: ${String(rel.evidence.source_document)}` : ""}</p>}
                    </li>
                  );
                })}
                {!relations.length && <li className="text-gray-1000">No documented relationships for this entity.</li>}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
