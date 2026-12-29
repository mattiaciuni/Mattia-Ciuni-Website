"use client";

import { useState } from "react";

const examples = [
  {
    label: "All articles",
    query: "PREFIX schema: <https://schema.org/>\nSELECT ?doc ?title ?date WHERE {\n  ?doc <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> schema:Article .\n  ?doc schema:name ?title .\n  OPTIONAL { ?doc schema:datePublished ?date }\n} ORDER BY DESC(?date) LIMIT 20",
  },
  {
    label: "Entities discussed",
    query: "PREFIX matti: <https://mattiaciuni.com/vocab#>\nPREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\nSELECT ?entity ?label (COUNT(?doc) AS ?count) WHERE {\n  ?doc matti:discusses ?entity .\n  ?entity rdfs:label ?label .\n} GROUP BY ?entity ?label ORDER BY DESC(?count) LIMIT 15",
  },
  {
    label: "Anyone relationships",
    query: "PREFIX schema: <https://schema.org/>\nSELECT ?predicate ?object WHERE {\n  <https://mattiaciuni.com/knowledge/entity/anyone> ?predicate ?object .\n} LIMIT 25",
  },
  {
    label: "Ask: does Mattia found Anyone?",
    query: "ASK { <https://mattiaciuni.com/knowledge/entity/mattia-ciuni> <https://mattiaciuni.com/vocab#founded> <https://mattiaciuni.com/knowledge/entity/anyone> }",
  },
];

export function SparqlConsole() {
  const [query, setQuery] = useState(examples[0].query);
  const [result, setResult] = useState<string>("");
  const [vars, setVars] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, { value: string; type: string }>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function run(customQuery?: string) {
    const q = customQuery ?? query;
    if (customQuery) setQuery(customQuery);
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/sparql?format=json", {
        method: "POST",
        headers: { "Content-Type": "application/sparql-query", Accept: "application/sparql-results+json" },
        body: q,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Query failed");
        setResult("");
        setRows([]);
        setVars([]);
      } else if (data.boolean !== undefined) {
        setResult(`ASK → ${String(data.boolean)}`);
        setRows([]);
        setVars([]);
      } else if (data.results) {
        setVars(data.head?.vars || []);
        setRows(data.results.bindings || []);
        setResult("");
      } else {
        setResult(JSON.stringify(data).slice(0, 2000));
        setRows([]);
        setVars([]);
      }
    } catch {
      setError("SPARQL endpoint unavailable.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {examples.map((example) => (
          <button
            key={example.label}
            type="button"
            onClick={() => run(example.query)}
            className="rounded-full border border-gray-300 px-2.5 py-1 font-pixel text-[10px] text-gray-1000 hover:text-[#0877D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED]"
          >
            {example.label}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="mb-1 block font-pixel text-[10px] uppercase tracking-wide text-gray-1000">SPARQL query</span>
        <textarea
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          rows={10}
          spellCheck={false}
          className="w-full rounded border border-gray-300 bg-gray-50 p-3 font-mono text-xs text-gray-1200 outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED]"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => run()}
          disabled={running}
          className="rounded-full bg-gray-1200 px-3 py-1.5 font-pixel text-[10px] disabled:opacity-50"
        >
          {running ? "Running…" : "Run query"}
        </button>
        <span className="text-xs text-gray-1000">Read-only · SELECT, ASK, CONSTRUCT, DESCRIBE · no SERVICE or UPDATE</span>
      </div>
      {error && <p role="alert" className="text-sm text-gray-1200">{error}</p>}
      {result && <p className="font-mono text-sm text-gray-1200">{result}</p>}
      {vars.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-gray-300 font-pixel text-[10px] uppercase text-gray-1000">
                {vars.map((v) => <th key={v} className="py-2">{v}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-gray-200">
                  {vars.map((v) => <td key={v} className="max-w-64 break-words py-1.5 font-mono text-gray-1200">{row[v]?.value ?? ""}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-1000">{rows.length} row(s).</p>
        </div>
      )}
    </div>
  );
}
