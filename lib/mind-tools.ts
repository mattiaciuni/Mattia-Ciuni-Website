/**
 * Deterministic local tools for the Living Mind.
 *
 * Every tool is a pure function: the model may propose an action, but the
 * validator resolves it to an allowlisted operation and the runtime reports the
 * real outcome. No generated code is ever executed.
 */

export type ToolName = "calculate" | "today" | "convert" | "none";

export type ToolCall = {
  name: ToolName;
  input: string;
  /** Seconds of computation, for diagnostics. */
  ms?: number;
};

export type ToolResult = {
  ok: boolean;
  text: string;
  data?: unknown;
  error?: string;
};

/* --------------------------------------------------------------- calculator */

/**
 * A tiny recursive-descent evaluator: + - * / % ^, parentheses, unary minus and
 * a handful of functions. It never calls eval or Function, so an injection in a
 * question cannot turn into code execution.
 */
export function evaluateExpression(source: string): number {
  const input = source.replace(/,/g, ".").replace(/\s+/g, "");
  let index = 0;

  const peek = () => input[index];
  const eat = (value: string) => {
    if (input.startsWith(value, index)) {
      index += value.length;
      return true;
    }
    return false;
  };

  function parseNumber(): number {
    const match = /^\d+(\.\d+)?/.exec(input.slice(index));
    if (!match) throw new Error("numero atteso");
    index += match[0].length;
    return Number(match[0]);
  }

  function parsePrimary(): number {
    if (eat("(")) {
      const value = parseSum();
      if (!eat(")")) throw new Error("parentesi non chiusa");
      return value;
    }
    if (eat("sqrt(")) {
      const value = parseSum();
      if (!eat(")")) throw new Error("parentesi non chiusa");
      return Math.sqrt(value);
    }
    if (eat("pi")) return Math.PI;
    const value = parseNumber();
    if (eat("%")) return value / 100;
    return value;
  }

  function parsePower(): number {
    const base = parsePrimary();
    if (eat("^")) return Math.pow(base, parsePower());
    return base;
  }

  function parseUnary(): number {
    if (eat("-")) return -parseUnary();
    if (eat("+")) return parseUnary();
    return parsePower();
  }

  function parseProduct(): number {
    let value = parseUnary();
    for (;;) {
      if (eat("*")) value *= parseUnary();
      else if (eat("/")) {
        const divisor = parseUnary();
        if (divisor === 0) throw new Error("divisione per zero");
        value /= divisor;
      } else break;
    }
    return value;
  }

  function parseSum(): number {
    let value = parseProduct();
    for (;;) {
      if (eat("+")) value += parseProduct();
      else if (eat("-")) value -= parseProduct();
      else break;
    }
    return value;
  }

  const result = parseSum();
  if (index < input.length) throw new Error("espressione non valida");
  if (!Number.isFinite(result)) throw new Error("risultato non finito");
  return result;
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(6)));
}

/** Detect and solve arithmetic questions, including percentages and unit math. */
export function tryCalculate(question: string): ToolResult | null {
  const text = question.trim();
  // "15% of 80" / "il 20% di 150"
  const percent = /(-?\d+(?:\.\d+)?)\s*%\s*(?:of|di|del|della|dei|delle|su)\s*(-?\d+(?:\.\d+)?)/i.exec(text);
  if (percent) {
    const pct = Number(percent[1]);
    const total = Number(percent[2]);
    const value = (pct / 100) * total;
    return { ok: true, text: `${formatNumber(pct)}% of ${formatNumber(total)} is ${formatNumber(value)}.` };
  }
  // A bare expression, or one introduced by a verb.
  const expression = text
    .replace(/^(what is|what's|whats|calculate|compute|quanto (?:fa|è|e')|calcola|how much is)\s+/i, "")
    .replace(/[?¿]+$/g, "")
    // Thousands separators are formatting, not two numbers.
    .replace(/(\d)[,_](?=\d{3}\b)/g, "$1")
    .trim();
  if (!/^[\d\s+\-*/().,%^]+$/.test(expression) || !/[+\-*/^%]/.test(expression) || !/\d/.test(expression)) return null;
  try {
    const value = evaluateExpression(expression);
    return { ok: true, text: `${expression.replace(/\s+/g, " ")} = ${formatNumber(value)}` };
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------- date & time */

const LOCALE_BY_LANGUAGE: Record<string, string> = {
  en: "en-GB",
  it: "it-IT",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
};

export function tryDateTime(question: string, language: string, now = new Date()): ToolResult | null {
  const text = question.toLowerCase();
  const asksTime = /\b(what time|che ore|che ora|ora attuale|current time|time is it)\b/.test(text);
  const asksDate = /\b(what('| i)?s? (today'?s )?date|che giorno|data di oggi|today'?s date|what day is it)\b/.test(text);
  if (!asksTime && !asksDate) return null;
  const locale = LOCALE_BY_LANGUAGE[language] ?? "en-GB";
  if (asksTime) {
    return { ok: true, text: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(now) };
  }
  return { ok: true, text: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now) };
}

/* ------------------------------------------------------------------ converter */

const UNIT_GROUPS: Record<string, { base: string; units: Record<string, number> }> = {
  length: { base: "m", units: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, mi: 1609.344 } },
  mass: { base: "kg", units: { g: 0.001, kg: 1, lb: 0.45359237, oz: 0.028349523125, t: 1000 } },
  volume: { base: "L", units: { ml: 0.001, l: 1, gal: 3.785411784 } },
  data: { base: "B", units: { kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12 } },
};

/** Convert units when both sides are in the same allowlisted group. */
export function tryConvert(question: string): ToolResult | null {
  const text = question.toLowerCase().replace(/,/g, ".");
  const match = /(-?\d+(?:\.\d+)?)\s*([a-z]+)\s*(?:in|to|into|a|in)\s+([a-z]+)/.exec(text);
  if (!match) return null;
  const value = Number(match[1]);
  const from = match[2];
  const to = match[3];
  for (const group of Object.values(UNIT_GROUPS)) {
    if (from in group.units && to in group.units) {
      const result = (value * group.units[from]) / group.units[to];
      return { ok: true, text: `${value} ${from} = ${formatNumber(result)} ${to}` };
    }
  }
  return null;
}

/** Run the deterministic tools in priority order. */
export function runTools(question: string, language: string, now = new Date()): ToolResult | null {
  return tryDateTime(question, language, now) ?? tryCalculate(question) ?? tryConvert(question);
}
