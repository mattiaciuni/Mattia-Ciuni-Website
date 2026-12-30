/**
 * Google Search Console performance report (server-side only).
 *
 * Requires the same service-account credentials already used by the sitemap
 * submission step:
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL
 *   GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
 *   GOOGLE_SEARCH_CONSOLE_SITE_URL (optional; defaults to the exported origin)
 *
 * Usage:
 *   node scripts/gsc-report.mjs [--days 60] [--out gsc-report.json]
 *
 * The report contains daily totals, branded vs non-branded queries, device
 * splits and zero-click query opportunities. No credentials or query rows are
 * written to the public export unless --out explicitly points there.
 */
import { createSign } from "node:crypto";
import { writeFileSync } from "node:fs";

const BRAED = /\b(mattia ciuni|anyoneis|anyone\.com|anyone is|founder of anyone)\b/i;
const daysArg = process.argv.indexOf("--days");
const outArg = process.argv.indexOf("--out");
const days = Math.max(1, Math.min(180, Number(daysArg >= 0 ? process.argv[daysArg + 1] : process.env.GSC_DAYS || 60) || 60));
const outPath = outArg >= 0 ? process.argv[outArg + 1] : process.env.GSC_REPORT_PATH || "";
const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");
const property = (process.env.GOOGLE_SEARCH_CONSOLE_SITE_URL || "https://mattiaciuni.com").replace(/\/+$/, "");
const brandPattern = process.env.GSC_BRAND_REGEX ? new RegExp(process.env.GSC_BRAND_REGEX, "i") : BRAED;

if (!email || !privateKey) {
  console.log("gsc-report: skipped (GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY are not configured)");
  process.exit(0);
}

const now = Math.floor(Date.now() / 1000);
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const header = encode({ alg: "RS256", typ: "JWT" });
const claim = encode({
  iss: email,
  scope: "https://www.googleapis.com/auth/webmasters.readonly",
  aud: "https://oauth2.googleapis.com/token",
  iat: now,
  exp: now + 3600,
});
const signer = createSign("RSA-SHA256");
signer.update(`${header}.${claim}`);
const assertion = `${header}.${signer.sign(privateKey, "base64url")}`;

const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
});
if (!tokenResponse.ok) {
  console.error(`gsc-report: token request failed (${tokenResponse.status})`);
  process.exit(1);
}
const { access_token: token } = await tokenResponse.json();

const end = new Date();
end.setUTCDate(end.getUTCDate() - 2);
const start = new Date(end);
start.setUTCDate(start.getUTCDate() - days + 1);
const iso = (date) => date.toISOString().slice(0, 10);
const range = { startDate: iso(start), endDate: iso(end) };

async function query(body) {
  const response = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...range, rowLimit: 25000, ...body }),
    },
  );
  if (!response.ok) throw new Error(`Search Analytics ${response.status}: ${await response.text()}`);
  return (await response.json()).rows || [];
}

const rows = (list) => list.map((row) => ({
  keys: row.keys || [],
  clicks: row.clicks || 0,
  impressions: row.impressions || 0,
  ctr: row.ctr || 0,
  position: row.position || 0,
}));
const totalsOf = (list) => list.reduce(
  (acc, row) => ({
    clicks: acc.clicks + row.clicks,
    impressions: acc.impressions + row.impressions,
  }),
  { clicks: 0, impressions: 0 },
);
const summarize = (list) => {
  const totals = totalsOf(list);
  return {
    ...totals,
    ctr: totals.impressions ? totals.clicks / totals.impressions : 0,
    position: list.length ? list.reduce((sum, row) => sum + row.position * row.impressions, 0) / Math.max(1, totals.impressions) : 0,
  };
};

const [daily, queries, devices] = await Promise.all([
  query({ dimensions: ["date"] }),
  query({ dimensions: ["query"] }),
  query({ dimensions: ["device"] }),
]);

const dailyRows = rows(daily).sort((a, b) => a.keys[0].localeCompare(b.keys[0]));
const queryRows = rows(queries);
const branded = queryRows.filter((row) => brandPattern.test(row.keys[0] || ""));
const nonBranded = queryRows.filter((row) => !brandPattern.test(row.keys[0] || ""));
const opportunities = nonBranded
  .filter((row) => row.impressions >= 5)
  .sort((a, b) => b.impressions - a.impressions || a.position - b.position)
  .slice(0, 50)
  .map((row) => ({
    query: row.keys[0],
    impressions: row.impressions,
    clicks: row.clicks,
    ctr: row.ctr,
    position: row.position,
  }));

const report = {
  generatedAt: new Date().toISOString(),
  property,
  period: range,
  days,
  totals: summarize(queryRows),
  daily: dailyRows,
  devices: rows(devices).map((row) => ({ device: row.keys[0], ...row })),
  branded: { totals: summarize(branded), topQueries: branded.sort((a, b) => b.impressions - a.impressions).slice(0, 20) },
  nonBranded: { totals: summarize(nonBranded), topQueries: nonBranded.sort((a, b) => b.impressions - a.impressions).slice(0, 20) },
  opportunities,
};

if (!outPath) {
  console.log(JSON.stringify(report, null, 2));
} else {
  writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(`gsc-report: wrote ${outPath} (${range.startDate}..${range.endDate}, ${report.totals.impressions} impressions)`);
}
