import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const TMP = "C:/Users/Mattia Ciuni/AppData/Local/Temp/opencode";
const verifiedPath = path.join(TMP, "primary_sources_verified.json");
const verified = JSON.parse(fs.readFileSync(verifiedPath, "utf-8"));

// Fix HTML entity false negatives from first pass
const rawAll = JSON.parse(fs.readFileSync(path.join(TMP, "primary_sources.json"), "utf-8"));
for (const [k, v] of Object.entries(rawAll)) {
  if (v.status === 200 && !v.verified && v.title) {
    const t = v.title.replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&#8211;/g, "-");
    if (
      (k === "arxiv_injection" && t.toLowerCase().includes("not what you")) ||
      (k === "arxiv_sycophancy" && t.toLowerCase().includes("sycophancy")) ||
      (k === "arxiv_agent_survey" && t.toLowerCase().includes("large language model based")) ||
      (k === "schema_article" || k === "schema_blogposting" || k === "schema_person")
    ) {
      v.title = t;
      v.verified = true;
      verified[k] = v;
    }
  }
}
// Add confirmed PDFs without title strings (already verified 200 application/pdf)
for (const k of ["bezos_1997_pdf", "lamport_1978", "simon_pdf_gwern", "nist_ai_600_1"]) {
  if (rawAll[k] && rawAll[k].status === 200) {
    rawAll[k].verified = true;
    verified[k] = rawAll[k];
  }
}
// kleppmann_arxiv & kleppmann_paper_arxiv point to wrong paper -> remove
delete verified.kleppmann_arxiv;
delete verified.kleppmann_paper_arxiv;
delete verified.worldbank_digital; // returned WDR 2022 Finance, not WDR 2021 data

const BROWSER_TARGETS = {
  w3c_prov: ["https://www.w3.org/TR/prov-o/", ["w3c prov", "prov-o", "provenance", "attribution"], "PROV-O: The PROV Ontology"],
  w3c_odrl: ["https://www.w3.org/TR/odrl-model/", ["w3c odrl", "odrl", "permissions", "prohibitions"], "ODRL Information Model"],
  w3c_vc: ["https://www.w3.org/TR/vc-data-model-2.0/", ["w3c vc", "verifiable credential"], "Verifiable Credentials"],
  w3c_did: ["https://www.w3.org/TR/did-core/", ["w3c did", "decentralized identifier"], "Decentralized Identifiers"],
  w3c_wcag22: ["https://www.w3.org/TR/WCAG22/", ["w3c wcag", "wcag 2.2", "accessibility"], "Web Content Accessibility Guidelines"],
  w3c_dcat: ["https://www.w3.org/TR/vocab-dcat-3/", ["w3c dcat", "dcat", "dataset catalog"], "Data Catalog Vocabulary"],
  gdpr_celex: ["https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32016R0679", ["gdpr", "regulation (eu) 2016/679", "data protection"], "Regulation (EU) 2016/679"],
  ai_act_celex: ["https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32024R1689", ["ai act", "regulation (eu) 2024/1689", "artificial intelligence"], "Regulation (EU) 2024/1689"],
  data_act_celex: ["https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R2854", ["data act", "regulation (eu) 2023/2854"], "Regulation (EU) 2023/2854"],
  dsa_celex: ["https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065", ["digital services act", "regulation (eu) 2022/2065"], "Regulation (EU) 2022/2065"],
  psd2_celex: ["https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32015L2366", ["psd2", "2015/2366", "payment services"], "Directive (EU) 2015/2366"],
  nist_ai_rmf: ["https://www.nist.gov/itl/ai-risk-management-framework", ["ai risk management", "ai rmf"], "AI Risk Management Framework"],
  oecd_employment_2023: ["https://www.oecd.org/en/publications/oecd-employment-outlook-2023_08785bba-en.html", ["employment outlook 2023", "artificial intelligence"], "OECD Employment Outlook 2023"],
  oecd_ai_jobs: ["https://www.oecd.org/en/publications/the-impact-of-ai-on-the-workplace_7735e567-en.html", ["workplace", "artificial intelligence", "ai"], "The impact of AI on the workplace"],
  imf_genai_labor: ["https://www.imf.org/en/Publications/Staff-Discussion-Notes/Issues/2024/01/14/Gen-AI-Artificial-Intelligence-and-the-Future-of-Work-542379", ["artificial intelligence", "future of work", "imf"], "Gen-AI: Artificial Intelligence and the Future of Work"],
  imf_ai_labor_blog: ["https://www.imf.org/en/Blogs/Articles/2024/01/14/ai-will-transform-the-global-economy-lets-make-sure-it-benefits-humanity", ["ai will transform the global economy", "imf"], "AI Will Transform the Global Economy"],
  ico_ai_guidance: ["https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/artificial-intelligence/", ["artificial intelligence", "guidance"], "Artificial intelligence"],
  ico_consent: ["https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/consent/", ["consent"], "Consent"],
  ftc_endorsements_home: ["https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking", ["endorsement"], "Endorsement"],
  ftc_advertising_marketing: ["https://www.ftc.gov/business-guidance/advertising-marketing/endorsements-influencers-reviews", ["endorsement", "influencer"], "Endorsements"],
  ftc_ai_claims: ["https://www.ftc.gov/business-guidance/blog/2023/02/keep-your-ai-claims-check", ["ai claims", "keep your ai claims"], "Keep your AI claims"],
  thiel_wsj: ["https://www.wsj.com/articles/peter-thiel-competition-is-for-losers-1410535536", ["competition is for losers", "thiel"], "Competition Is for Losers"],
  thiel_yt: ["https://www.youtube.com/watch?v=5_0dVHMpJlo", ["thiel", "competition"], "Competition"],
  wef_jobs_2025: ["https://www.weforum.org/publications/the-future-of-jobs-report-2025/", ["future of jobs report 2025"], "The Future of Jobs Report 2025"],
  ilo_genai: ["https://www.ilo.org/publications/working-papers/WCMS_890761/lang--en/index.htm", ["generative ai", "jobs"], "Generative AI"],
};

// Additional candidate arXiv papers to find exact IDs via arxiv search HTML
const ARXIV_QUERIES = [
  ["local-first software", "Local-first software"],
  ["InjecAgent", "InjecAgent"],
  ["machine unlearning survey", "A Survey on Machine Unlearning"],
  ["sycophancy language models", "Towards Understanding Sycophancy"],
  ["agentic misalignment", "Agentic Misalignment"],
  ["AI agents governance", "Governing AI Agents"],
  ["data markets pricing", "data markets"],
  ["Shapley value data valuation", "data valuation"],
  ["online labor platforms", "online labor platforms"],
  ["algorithmic collusion pricing", "algorithmic collusion"],
  ["reputation systems", "reputation systems"],
  ["cognitive load theory", "cognitive load"],
  ["choice overload", "choice overload"],
  ["information overload", "information overload"],
  ["communities of practice", "communities of practice"],
  ["tacit knowledge", "tacit knowledge"],
  ["collective intelligence", "collective intelligence"],
  ["wisdom of crowds", "wisdom of crowds"],
  ["prediction markets", "prediction markets"],
  ["public goods funding", "public goods"],
  ["quadratic funding", "quadratic funding"],
  ["mechanism design", "mechanism design"],
  ["principal agent problem", "principal-agent"],
  ["audit trails LLM agents", "LLM agents"],
];

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  locale: "en-US",
});

for (const [key, [url, tags, mustAny]] of Object.entries(BROWSER_TARGETS)) {
  const page = await ctx.newPage();
  try {
    const resp = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
    const status = resp ? resp.status() : 0;
    await page.waitForTimeout(2000);
    const title = await page.title();
    const bodyText = (await page.evaluate(() => document.body ? document.body.innerText.slice(0, 60000) : "")).toLowerCase();
    const hay = (title + " " + bodyText).toLowerCase();
    const ok = status === 200 && (!mustAny || mustAny.some((m) => hay.includes(m.toLowerCase())));
    console.log(`${key}: status=${status} ok=${ok} title=${title.slice(0, 80)}`);
    if (ok) {
      verified[key] = { url, final_url: page.url(), status, verified: true, title, tags, content_type: "text/html", via: "playwright" };
    }
  } catch (e) {
    console.log(`${key}: ERR ${String(e).slice(0, 120)}`);
  } finally {
    await page.close();
  }
  fs.writeFileSync(verifiedPath, JSON.stringify(verified, null, 2), "utf-8");
}

// Use arXiv export API for exact papers by search query
for (const [slugPart, query] of ARXIV_QUERIES) {
  const api = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent('"' + query + '"')}&start=0&max_results=3`;
  const page = await ctx.newPage();
  try {
    const resp = await page.goto(api, { waitUntil: "domcontentloaded", timeout: 20000 });
    const xml = await page.evaluate(() => document.documentElement.textContent || document.body.innerText);
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
    for (const e of entries.slice(0, 2)) {
      const idm = e[1].match(/<id>(https?:\/\/arxiv\.org\/abs\/([^<]+))<\/id>/);
      const tm = e[1].match(/<title>([\s\S]*?)<\/title>/);
      const sm = e[1].match(/<summary>([\s\S]*?)<\/summary>/);
      if (!idm || !tm) continue;
      const absUrl = idm[1].trim();
      const title = tm[1].replace(/\s+/g, " ").trim();
      const summary = sm ? sm[1].replace(/\s+/g, " ").trim().slice(0, 600) : "";
      const key = "arxivq_" + slugPart.replace(/[^a-z0-9]+/gi, "_").slice(0, 28) + "_" + idm[2].replace(/[^0-9v]/g, "");
      // verify abs page 200 directly
      const rp = await ctx.newPage();
      try {
        const r2 = await rp.goto(absUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
        const t2 = await rp.title();
        if (r2 && r2.status() === 200 && t2.toLowerCase().includes(title.slice(0, 18).toLowerCase())) {
          verified[key] = { url: absUrl, status: 200, verified: true, title: t2, summary, tags: ["arxiv", slugPart], content_type: "text/html" };
          console.log(`ARXIV OK ${key}: ${t2.slice(0, 85)}`);
          break;
        }
      } finally {
        await rp.close();
      }
    }
  } catch (e) {
    console.log(`ARXIVQ ERR ${slugPart}: ${String(e).slice(0, 100)}`);
  } finally {
    await page.close();
  }
}

await browser.close();
fs.writeFileSync(verifiedPath, JSON.stringify(verified, null, 2), "utf-8");
console.log(`TOTAL VERIFIED NOW: ${Object.keys(verified).length}`);
