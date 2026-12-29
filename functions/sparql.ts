/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Read-only SPARQL 1.1 Query endpoint at https://mattiaciuni.com/sparql
 *
 * Parsed by `sparqljs` (no regex parser) and evaluated against the deterministic
 * public RDF graph emitted by `scripts/gen-knowledge.mjs`. This is a bounded
 * subset: SELECT, ASK, CONSTRUCT, DESCRIBE with basic graph patterns, FILTER,
 * OPTIONAL, UNION, BIND, VALUES, GROUP BY + COUNT, DISTINCT, ORDER BY,
 * LIMIT/OFFSET. SPARQL UPDATE, SERVICE, arbitrary graph loading and file access
 * are rejected. Resource limits are enforced.
 */

// @ts-expect-error sparqljs ships its parser as a CommonJS-friendly module.
import { Parser } from "sparqljs";

type AssetFetcher = { fetch(input: Request | string, init?: RequestInit): Promise<Response> };
type Env = { ASSETS: AssetFetcher };

type RdfObject = { value: string; type: "uri" | "literal"; lang?: string; datatype?: string };
type StoredTriple = { s: string; p: string; o: RdfObject };

type Binding = Record<string, RdfObject>;

const MAX_QUERY_CHARS = 8000;
const MAX_PATTERNS = 60;
const MAX_ROWS = 200;
const MAX_SCAN = 250000;

const buckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(request: Request): boolean {
  const key = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "anonymous";
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + 60000 };
    buckets.set(key, bucket);
  }
  bucket.count++;
  if (buckets.size > 5000) for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  return bucket.count <= 120;
}

function cors(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin && origin.startsWith("https://") ? origin : "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    Vary: "Origin",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  };
}

function tripleStore(snapshot: any): StoredTriple[] {
  return snapshot.triples.map((t: any) => ({
    s: t.subject,
    p: t.predicate,
    o: t.objectType === "iri"
      ? { type: "uri", value: t.object }
      : { type: "literal", value: String(t.object), ...(t.language ? { lang: t.language } : {}), ...(t.datatype ? { datatype: t.datatype } : {}) },
  }));
}

function termKey(term: RdfObject): string {
  return `${term.type}:${term.value}${term.lang ? "@" + term.lang : ""}${term.datatype ? "^^" + term.datatype : ""}`;
}

function patternToTerm(term: any, binding: Binding): RdfObject | null | "var" {
  if (!term) return null;
  if (term.termType === "Variable") {
    if (term.value === undefined) return null;
    return binding[term.value] || "var";
  }
  if (term.termType === "NamedNode") return { type: "uri", value: term.value };
  if (term.termType === "Wildcard") return "var";
  if (term.termType === "BlankNode") return binding["?b" + term.value] || "var";
  if (term.termType === "Literal" || term.type === "literal") {
    const value = term.value ?? "";
    const datatype = term.datatype?.value;
    return {
      type: "literal",
      value: String(value),
      ...(term.language ? { lang: term.language } : {}),
      ...(datatype && datatype !== "http://www.w3.org/2001/XMLSchema#string" ? { datatype } : {}),
    };
  }
  return null;
}

function matchesTerm(term: any, value: RdfObject, binding: Binding): boolean {
  if (!term) return true;
  if (term.termType === "Variable") {
    const existing = binding[term.value];
    if (existing) return termKey(existing) === termKey(value);
    binding[term.value] = value;
    return true;
  }
  const fixed = patternToTerm(term, binding);
  if (fixed === "var" || fixed === null) return true;
  if (fixed.type !== value.type) {
    // Numeric/string literal cross-comparison for FILTER is handled elsewhere.
    return false;
  }
  if (fixed.type === "uri") return fixed.value === value.value;
  if (fixed.value !== value.value) return false;
  if (fixed.lang && fixed.lang !== value.lang) return false;
  if (fixed.datatype && fixed.datatype !== value.datatype) return false;
  return true;
}

class QueryLimits {
  scans = 0;
  bump() {
    this.scans++;
    if (this.scans > MAX_SCAN) throw new Error("Query complexity limit exceeded");
  }
}

function matchBgp(triples: StoredTriple[], patterns: any[], input: Binding, limits: QueryLimits): Binding[] {
  let solutions: Binding[] = input ? [{ ...input }] : [{}];
  for (const pattern of patterns) {
    const next: Binding[] = [];
    for (const binding of solutions) {
      for (const triple of triples) {
        limits.bump();
        const trial = { ...binding };
        if (!matchesTerm(pattern.subject, { type: "uri", value: triple.s }, trial)) continue;
        if (!matchesTerm(pattern.predicate, { type: "uri", value: triple.p }, trial)) continue;
        if (!matchesTerm(pattern.object, triple.o, trial)) continue;
        next.push(trial);
        if (next.length > 5000) throw new Error("Intermediate result set limit exceeded");
      }
    }
    solutions = next;
    if (!solutions.length) break;
  }
  return solutions;
}

function compareTerms(a: RdfObject | undefined, b: RdfObject | undefined): number {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  if (a.type === "literal" && b.type === "literal") {
    const an = Number(a.value);
    const bn = Number(b.value);
    if (Number.isFinite(an) && Number.isFinite(bn)) return an - bn;
  }
  return a.value.localeCompare(b.value);
}

function evalExpr(expr: any, binding: Binding): RdfObject | boolean | number | string | undefined {
  if (!expr) return undefined;
  if (expr.termType === "Variable") return binding[expr.value];
  if (expr.termType === "NamedNode") return { type: "uri", value: expr.value };
  if (expr.termType === "Literal") return { type: "literal", value: String(expr.value), ...(expr.language ? { lang: expr.language } : {}) };
  if (expr.type === "operation") {
    const op = expr.operator;
    const args = expr.args || [];
    if (op === "&&") return Boolean(evalExpr(args[0], binding)) && Boolean(evalExpr(args[1], binding));
    if (op === "||") return Boolean(evalExpr(args[0], binding)) || Boolean(evalExpr(args[1], binding));
    if (op === "!") return !evalExpr(args[0], binding);
    if (op === "bound") {
      const arg = args[0];
      return arg?.termType === "Variable" && Boolean(binding[arg.value]);
    }
    if (op === "contains") {
      const a = evalExpr(args[0], binding);
      const b = evalExpr(args[1], binding);
      return String((a as RdfObject)?.value ?? "").toLowerCase().includes(String((b as RdfObject)?.value ?? "").toLowerCase());
    }
    if (op === "regex") {
      const text = String((evalExpr(args[0], binding) as RdfObject)?.value ?? "");
      const pattern = String((evalExpr(args[1], binding) as RdfObject)?.value ?? "");
      const flags = args[2] ? String((evalExpr(args[2], binding) as RdfObject)?.value ?? "") : "";
      try {
        return new RegExp(pattern, flags).test(text);
      } catch {
        return false;
      }
    }
    if (op === "lang") {
      const a = evalExpr(args[0], binding) as RdfObject;
      return { type: "literal", value: a?.lang || "" };
    }
    if (op === "str") {
      const a = evalExpr(args[0], binding) as RdfObject;
      return { type: "literal", value: a?.value ?? "" };
    }
    if (op === "langmatches") {
      const tag = String((evalExpr(args[0], binding) as RdfObject)?.value ?? "").toLowerCase();
      const range = String((evalExpr(args[1], binding) as RdfObject)?.value ?? "").toLowerCase();
      return range === "*" ? tag.length > 0 : tag === range || tag.startsWith(range + "-");
    }
    if (op === "isiri" || op === "isuri") {
      const a = evalExpr(args[0], binding) as RdfObject;
      return a?.type === "uri";
    }
    if (op === "isliteral") {
      const a = evalExpr(args[0], binding) as RdfObject;
      return a?.type === "literal";
    }
    if (["=", "!=", "<", ">", "<=", ">="].includes(op)) {
      const a = evalExpr(args[0], binding);
      const b = evalExpr(args[1], binding);
      const av = a && typeof a === "object" ? (a as RdfObject).value : a;
      const bv = b && typeof b === "object" ? (b as RdfObject).value : b;
      const an = Number(av);
      const bn = Number(bv);
      const numeric = Number.isFinite(an) && Number.isFinite(bn);
      const left = numeric ? an : String(av ?? "");
      const right = numeric ? bn : String(bv ?? "");
      if (op === "=") return left === right;
      if (op === "!=") return left !== right;
      if (op === "<") return left < right;
      if (op === ">") return left > right;
      if (op === "<=") return left <= right;
      return left >= right;
    }
    if (op === "+" || op === "-" || op === "*" || op === "/") {
      const a = Number((evalExpr(args[0], binding) as RdfObject)?.value);
      const b = Number((evalExpr(args[1], binding) as RdfObject)?.value);
      const result = op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b;
      return { type: "literal", value: String(result), datatype: "http://www.w3.org/2001/XMLSchema#decimal" };
    }
    if (op === "coalesce") {
      for (const arg of args) {
        const v = evalExpr(arg, binding);
        if (v !== undefined) return v;
      }
    }
    return undefined;
  }
  if (expr.type === "functionCall") {
    const fn = expr.function;
    if (fn === "lang" || fn === "str") return evalExpr({ type: "operation", operator: fn, args: expr.args }, binding);
  }
  return undefined;
}

function evalPatterns(patterns: any[], triples: StoredTriple[], input: Binding, limits: QueryLimits): Binding[] {
  let solutions: Binding[] = [input];
  for (const pattern of patterns || []) {
    if (pattern.type === "bgp") {
      const out: Binding[] = [];
      for (const binding of solutions) out.push(...matchBgp(triples, pattern.triples, binding, limits));
      solutions = out;
    } else if (pattern.type === "filter") {
      solutions = solutions.filter((b) => Boolean(evalExpr(pattern.expression, b)));
    } else if (pattern.type === "optional") {
      const out: Binding[] = [];
      for (const binding of solutions) {
        const results = evalPatterns(pattern.patterns || [], triples, binding, limits);
        if (results.length) out.push(...results);
        else out.push(binding);
      }
      solutions = out;
    } else if (pattern.type === "union") {
      const out: Binding[] = [];
      for (const binding of solutions) {
        for (const p of pattern.patterns || []) out.push(...evalPatterns([p], triples, binding, limits));
      }
      solutions = out;
    } else if (pattern.type === "group") {
      const out: Binding[] = [];
      for (const binding of solutions) out.push(...evalPatterns(pattern.patterns || [], triples, binding, limits));
      solutions = out;
    } else if (pattern.type === "bind") {
      solutions = solutions.map((b) => {
        const value = evalExpr(pattern.expression, b);
        if (value && typeof value === "object" && "value" in value) {
          const clone = { ...b };
          clone[pattern.variable.value] = value as RdfObject;
          return clone;
        }
        return b;
      });
    } else if (pattern.type === "values") {
      const values: Binding[] = [];
      for (const row of pattern.values || []) {
        const binding = { ...row };
        for (const key of Object.keys(binding)) {
          const v = binding[key];
          if (v && typeof v === "object" && "termType" in v) {
            const t = v as any;
            binding[key] = t.termType === "NamedNode" ? { type: "uri", value: t.value } : { type: "literal", value: String(t.value ?? "") };
          }
        }
        values.push(binding as Binding);
      }
      const out: Binding[] = [];
      for (const binding of solutions) {
        for (const v of values) {
          let ok = true;
          for (const [k, val] of Object.entries(v)) {
            if (binding[k] && termKey(binding[k]) !== termKey(val as RdfObject)) ok = false;
          }
          if (ok) out.push({ ...binding, ...v });
        }
      }
      solutions = out;
    } else {
      throw new Error(`Unsupported graph pattern: ${pattern.type}`);
    }
    if (solutions.length > 5000) throw new Error("Intermediate result set limit exceeded");
  }
  return solutions;
}

function countPatterns(patterns: any[]): number {
  let count = 0;
  for (const p of patterns || []) {
    if (p.type === "bgp") count += (p.triples || []).length;
    if (p.patterns) count += countPatterns(p.patterns);
    if (p.type === "union") for (const u of p.patterns || []) count += countPatterns([u]);
  }
  return count;
}

function serializeTerm(term: any): any {
  if (!term) return null;
  const out: any = { type: term.type, value: term.value };
  if (term.lang) out["xml:lang"] = term.lang;
  if (term.datatype && term.datatype !== "http://www.w3.org/2001/XMLSchema#string") out.datatype = term.datatype;
  return out;
}

function bindingToJson(binding: Binding, vars: string[]) {
  const out: Record<string, unknown> = {};
  for (const v of vars) if (binding[v]) out[v] = serializeTerm(binding[v]);
  return out;
}

function rdfTermForOutput(term: RdfObject): string {
  if (term.type === "uri") return `<${term.value}>`;
  const escaped = term.value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
  if (term.lang) return `"${escaped}"@${term.lang}`;
  if (term.datatype) return `"${escaped}"^^<${term.datatype}>`;
  return `"${escaped}"`;
}

function toCsvValue(binding: Binding, v: string): string {
  const val = binding[v]?.value ?? "";
  return `"${val.replace(/"/g, '""')}"`;
}

function executeQuery(snapshot: any, query: string, acceptFormat: string | null, accept: string) {
  if (query.length > MAX_QUERY_CHARS) throw new Error("Query exceeds the maximum length");
  let ast: any;
  try {
    ast = new Parser().parse(query);
  } catch (error: any) {
    throw new Error("Invalid SPARQL query: " + (error?.message || "parse error"));
  }
  if (ast.type === "update" || ast.updates) throw new Error("SPARQL Update is disabled");
  if (!["SELECT", "ASK", "CONSTRUCT", "DESCRIBE"].includes(ast.queryType)) throw new Error("Unsupported query form");
  if (query.match(/\bSERVICE\b/i)) throw new Error("SERVICE clauses are disabled");
  const patternCount = countPatterns(ast.where);
  if (patternCount > MAX_PATTERNS) throw new Error(`Query exceeds the maximum of ${MAX_PATTERNS} triple patterns`);
  if (ast.limit && Number(ast.limit) > MAX_ROWS) throw new Error(`LIMIT exceeds the maximum of ${MAX_ROWS}`);
  if (ast.offset && Number(ast.offset) > 10000) throw new Error("OFFSET exceeds the allowed maximum");

  const triples = tripleStore(snapshot);
  const limits = new QueryLimits();
  const solutions = ast.where ? evalPatterns(ast.where, triples, {}, limits) : [{}];

  if (ast.queryType === "ASK") {
    return { kind: "ask", value: solutions.length > 0 };
  }

  if (ast.queryType === "CONSTRUCT") {
    const out: StoredTriple[] = [];
    const offset = Number(ast.offset || 0);
    const limit = Math.min(Number(ast.limit || MAX_ROWS), MAX_ROWS);
    for (const binding of solutions.slice(offset, offset + limit)) {
      for (const tpl of ast.template || []) {
        const s = patternToTerm(tpl.subject, binding);
        const p = patternToTerm(tpl.predicate, binding);
        const o = patternToTerm(tpl.object, binding);
        if (s && s !== "var" && p && p !== "var" && o && o !== "var" && s.type === "uri" && p.type === "uri") {
          out.push({ s: s.value, p: p.value, o });
        }
      }
    }
    return { kind: "construct", triples: out.slice(0, limit) };
  }

  if (ast.queryType === "DESCRIBE") {
    const described: string[] = [];
    if (ast.variables && ast.variables.length) {
      for (const binding of solutions) {
        for (const variable of ast.variables) {
          if (variable.termType === "Variable" && binding[variable.value]?.type === "uri") described.push(binding[variable.value].value);
          if (variable.termType === "NamedNode") described.push(variable.value);
        }
      }
    } else {
      for (const t of ast.where ? [] : triples.slice(0, 1)) described.push(t.s);
    }
    const set = new Set(described.slice(0, 20));
    const out = triples.filter((t) => set.has(t.s) || (t.o.type === "uri" && set.has(t.o.value))).slice(0, MAX_ROWS);
    return { kind: "construct", triples: out };
  }

  // SELECT
  if (ast.group) {
    const groupVars = (ast.group || []).map((g: any) => g.expression).filter((g: any) => g?.termType === "Variable").map((g: any) => g.value);
    const groups = new Map<string, Binding[]>();
    for (const binding of solutions) {
      const key = groupVars.map((v: string) => binding[v] ? termKey(binding[v]) : "").join("|");
      const list = groups.get(key) || [];
      list.push(binding);
      groups.set(key, list);
    }
    const aggregated: Binding[] = [];
    for (const rows of groups.values()) {
      const row: Binding = {};
      for (const v of groupVars) if (rows[0]?.[v]) row[v] = rows[0][v];
      for (const variable of ast.variables || []) {
        if (variable.expression?.type === "aggregate") {
          const agg = variable.expression;
          const name = variable.variable?.value;
          if (name && String(agg.aggregation).toLowerCase() === "count") {
            const distinctKeys = new Set(rows.map((r) => termKey(r[agg.expression?.value] || { type: "literal", value: "" })));
            row[name] = { type: "literal", value: String(agg.distinct ? distinctKeys.size : rows.length), datatype: "http://www.w3.org/2001/XMLSchema#integer" };
          } else if (name) {
            throw new Error(`Unsupported aggregate: ${agg.aggregation}`);
          }
        }
      }
      aggregated.push(row);
    }
    solutions.length = 0;
    solutions.push(...aggregated);
  }

  let rows = solutions;
  const vars: string[] = [];
  const projected: string[] = [];
  for (const variable of ast.variables || []) {
    if (variable.termType === "Variable") {
      vars.push(variable.value);
      projected.push(variable.value);
    } else if (variable.variable?.value) {
      vars.push(variable.variable.value);
      projected.push(variable.variable.value);
    } else if (variable.termType === "Wildcard") {
      const keys = new Set<string>();
      for (const row of rows) for (const k of Object.keys(row)) keys.add(k);
      for (const k of keys) {
        vars.push(k);
        projected.push(k);
      }
    }
  }
  if (!vars.length) {
    const keys = new Set<string>();
    for (const row of rows) for (const k of Object.keys(row)) keys.add(k);
    vars.push(...keys);
    projected.push(...keys);
  }
  if (ast.distinct) {
    const seen = new Set<string>();
    rows = rows.filter((b) => {
      const key = JSON.stringify(projected.map((k) => [k, b[k] ? termKey(b[k]) : ""]));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (ast.order && ast.order.length) {
    rows = rows.slice().sort((a, b) => {
      for (const ord of ast.order) {
        const expr = ord.expression;
        const av = expr.termType === "Variable" ? a[expr.value] : evalExpr(expr, a);
        const bv = expr.termType === "Variable" ? b[expr.value] : evalExpr(expr, b);
        const cmp = compareTerms(av as RdfObject, bv as RdfObject);
        if (cmp !== 0) return ord.descending ? -cmp : cmp;
      }
      return 0;
    });
  }
  const offset = Number(ast.offset || 0);
  const limit = Math.min(Number(ast.limit || MAX_ROWS), MAX_ROWS);
  rows = rows.slice(offset, offset + limit);

  const bindings = rows.map((row) => bindingToJson(row, projected));
  const wantCsv = acceptFormat === "csv" || (!acceptFormat && accept.includes("text/csv"));
  const wantTsv = acceptFormat === "tsv" || (!acceptFormat && accept.includes("text/tab-separated-values"));
  if (wantCsv) {
    const body = [vars.map((v) => `"${v}"`).join(","), ...rows.map((row) => vars.map((v) => toCsvValue(row, v)).join(","))].join("\n") + "\n";
    return { kind: "serialized", contentType: "text/csv; charset=utf-8", body };
  }
  if (wantTsv) {
    const body = [vars.join("\t"), ...rows.map((row) => vars.map((v) => (row[v]?.value ?? "").replace(/\t/g, " ").replace(/\n/g, " ")).join("\t"))].join("\n") + "\n";
    return { kind: "serialized", contentType: "text/tab-separated-values; charset=utf-8", body };
  }
  return { kind: "select", vars, bindings };
}

function serializedRdf(triples: StoredTriple[], format: string | null, accept: string): { contentType: string; body: string } {
  const wantTurtle = format === "ttl" || format === "turtle" || (!format && accept.includes("text/turtle"));
  const wantJsonLd = format === "jsonld" || format === "json-ld" || (!format && accept.includes("application/ld+json"));
  if (wantJsonLd) {
    const graph = triples.map((t) => ({ "@id": t.s, [t.p]: t.o.type === "uri" ? { "@id": t.o.value } : { "@value": t.o.value, ...(t.o.lang ? { "@language": t.o.lang } : {}) } }));
    return { contentType: "application/ld+json; charset=utf-8", body: JSON.stringify({ "@context": { "@vocab": "https://schema.org/" }, "@graph": graph }, null, 2) };
  }
  if (wantTurtle) {
    const body = triples.map((t) => `<${t.s}> <${t.p}> ${rdfTermForOutput(t.o)} .`).join("\n") + (triples.length ? "\n" : "");
    return { contentType: "text/turtle; charset=utf-8", body };
  }
  const body = triples.map((t) => `<${t.s}> <${t.p}> ${rdfTermForOutput(t.o)} .`).join("\n") + (triples.length ? "\n" : "");
  return { contentType: "application/n-triples; charset=utf-8", body };
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const origin = request.headers.get("Origin");
  const method = request.method.toUpperCase();
  if (method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });

  const url = new URL(request.url);
  const accept = (request.headers.get("Accept") || "").toLowerCase();
  let query = "";
  let format: string | null = url.searchParams.get("format");

  if (method === "GET") {
    query = url.searchParams.get("query") || "";
    if (!query) {
      if (accept.includes("text/html")) {
        const page = await env.ASSETS.fetch(new Request(new URL("/sparql/", url).toString()));
        if (page.ok) {
          return new Response(page.body, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", Vary: "Accept" } });
        }
      }
      return new Response(JSON.stringify({ error: { code: "missing_query", message: "Provide a SPARQL query using ?query= or POST application/sparql-query." } }), {
        status: 400,
        headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
  } else if (method === "POST") {
    if (!rateLimit(request)) {
      return new Response(JSON.stringify({ error: { code: "rate_limited", message: "Too many queries." } }), { status: 429, headers: { ...cors(origin), "Content-Type": "application/json", "Retry-After": "60" } });
    }
    const contentType = (request.headers.get("Content-Type") || "").toLowerCase();
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > MAX_QUERY_CHARS + 2000) {
      return new Response(JSON.stringify({ error: { code: "query_too_large", message: "Query request too large." } }), { status: 413, headers: { ...cors(origin), "Content-Type": "application/json" } });
    }
    if (contentType.includes("application/sparql-query")) {
      query = raw;
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      const params = new URLSearchParams(raw);
      query = params.get("query") || "";
      format = format || params.get("format");
    } else if (contentType.includes("application/json")) {
      try {
        const body = JSON.parse(raw);
        query = body.query || "";
        format = format || body.format || null;
      } catch {
        query = "";
      }
    } else {
      query = raw;
    }
    if (!query) {
      return new Response(JSON.stringify({ error: { code: "missing_query", message: "Provide a SPARQL query in the request body." } }), {
        status: 400,
        headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8" },
      });
    }
  } else {
    return new Response(JSON.stringify({ error: { code: "method_not_allowed", message: "Use GET or POST." } }), {
      status: 405,
      headers: { ...cors(origin), "Content-Type": "application/json", Allow: "GET, POST, OPTIONS" },
    });
  }

  if (!rateLimit(request)) {
    return new Response(JSON.stringify({ error: { code: "rate_limited", message: "Too many queries." } }), { status: 429, headers: { ...cors(origin), "Content-Type": "application/json", "Retry-After": "60" } });
  }

  let snapshot: any;
  try {
    snapshot = await (await env.ASSETS.fetch(new Request(new URL("/knowledge/graph.json", url).toString()))).json();
  } catch {
    return new Response(JSON.stringify({ error: { code: "snapshot_unavailable", message: "Knowledge graph is temporarily unavailable." } }), { status: 503, headers: { ...cors(origin), "Content-Type": "application/json" } });
  }

  try {
    const result: any = executeQuery(snapshot, query, format, accept);
    const base = { ...cors(origin), "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
    if (result.kind === "ask") {
      return new Response(JSON.stringify({ head: {}, boolean: result.value }), { status: 200, headers: { ...base, "Content-Type": "application/sparql-results+json; charset=utf-8" } });
    }
    if (result.kind === "select") {
      return new Response(JSON.stringify({ head: { vars: result.vars }, results: { bindings: result.bindings } }), {
        status: 200,
        headers: { ...base, "Content-Type": "application/sparql-results+json; charset=utf-8" },
      });
    }
    if (result.kind === "serialized") {
      return new Response(result.body, { status: 200, headers: { ...base, "Content-Type": result.contentType } });
    }
    const serialized = serializedRdf(result.triples || [], format, accept);
    return new Response(serialized.body, { status: 200, headers: { ...base, "Content-Type": serialized.contentType } });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: { code: "query_error", message: error?.message || "Query failed" } }), {
      status: 400,
      headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
};
