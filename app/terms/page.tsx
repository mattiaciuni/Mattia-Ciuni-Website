import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { site } from "@/lib/site";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const pageTitle = "Terms of Service | Mattia Ciuni";
const card = socialImages("/og.png", "Terms of Service | Mattia Ciuni");

export const metadata: Metadata = {
  title: "Terms of Service | Reading and newsletter rules",
  description:
    "Terms for using Mattia Ciuni's website: reading and citing the content, the newsletter and feedback submissions.",
  alternates: { canonical: "/terms/", languages: languageAlternates("/terms/") },
  openGraph: {
    type: "website",
    url: "/terms/",
    siteName: "Mattia Ciuni",
    title: pageTitle,
    description:
      "Terms for using Mattia Ciuni's website: reading and citing the content, the newsletter and feedback submissions.",
    images: card.og,
  },
  twitter: { card: "summary_large_image", title: pageTitle, images: card.twitter },
};

const sections: LegalSection[] = [
  {
    id: "using-the-site",
    title: "Using the site",
    content: (
      <p>
        This is a personal publishing site by Mattia Ciuni. You can read it, link to it, quote it and share it. You do
        not need an account, there is nothing to buy, and there is no paywall. What follows is the short version of the
        rules for the few things you can do here beyond reading.
      </p>
    ),
  },
  {
    id: "content-and-ai",
    title: "The content, and using it with AI",
    content: (
      <>
        <p>
          Everything published here is{" "}
          <strong>© Mattia Ciuni, all rights reserved</strong>. Quote it with attribution, link to the original, and do
          not republish whole articles as your own or sell them. Machine-readable versions exist on purpose and come
          from the same source as the page you are reading: every page has a Markdown card at the same address with{" "}
          <code className="font-mono text-[13px]">.md</code>, a lightweight AI View under{" "}
          <a href="/ai/" className="article-underline">
            /ai/
          </a>
          , and plain-text and JSON/JSON-LD forms chosen through the standard{" "}
          <code className="font-mono text-[13px]">Accept</code> header. The whole site is summarised in{" "}
          <a href="/llms.txt" className="article-underline">
            /llms.txt
          </a>{" "}
          and{" "}
          <a href="/llms-full.txt" className="article-underline">
            /llms-full.txt
          </a>
          , and the discovery files describe how to cite it correctly. Every representation says the same thing as
          the HTML page: the machine views are a lighter shape of the same text, not a second version of it.
        </p>
        <p>
          Crawling and training are deliberately permitted: the site declares{" "}
          <code className="font-mono text-[13px]">Content-Signal: ai-train=yes, search=yes, ai-input=yes</code> in{" "}
          <a href="/robots.txt" className="article-underline">
            /robots.txt</a>, because the writing is meant to circulate. What I ask in return is simple: state where the
          words came from. A model answering about my work should cite the page, not reproduce the whole page, and
          should not present a paraphrase as a quotation.
        </p>
      </>
    ),
  },
  {
    id: "newsletter",
    title: "The newsletter",
    content: (
      <p>
        Subscribing is optional and free. Your address joins the subscriber list, a Welcome email is sent right after
        signup, and one email a week follows. Unsubscribing takes one click in any email. I may pause or change the
        newsletter, but I will not use your address for unrelated marketing, and I will never sell it. What is stored
        and who processes it is described in the{" "}
        <Link href="/privacy/" className="article-underline">
          Privacy Policy
        </Link>
        .
      </p>
    ),
  },
  {
    id: "feedback-submissions",
    title: "Feedback submissions",
    content: (
      <>
        <p>
          When you send feedback through the form, you keep the words: they stay yours. You also give me permission to
          publish that text on this site, in full or in part, after review, keeping it in your voice and crediting you
          as your name, your name with a link, or an initial, whichever you choose.
        </p>
        <p>
          Send only what is yours to send: no third-party confidential material, no personal data about other people,
          nothing unlawful or abusive, no advertising. I read everything and publish selectively; publishing is not
          automatic and not guaranteed. I can decline or remove a submission, and you can ask me to delete yours at any
          time, whether or not it has been published. A submission is not a contract, a job application, or confidential
          correspondence: if you are working on something sensitive, open a conversation by email first.
        </p>
      </>
    ),
  },
  /*
  {
    id: "ai-chat",
    title: "The AI chat",
    content: <p>The site chat is currently disabled. This section remains commented as a record of the future feature.</p>,
  },
  */
  {
    id: "no-advice",
    title: "No advice, and whose views these are",
    content: (
      <p>
        Articles and notes are personal writing for information and discussion. They are not financial, legal,
        investment or tax advice, and nothing here is an offer to buy or sell anything. This is my personal site: the
        opinions are mine, my earlier work is in the public archive, and my current focus is Anyone, an Intelligence Network in development. Nothing here
        is a company statement or a commitment on behalf of any company. Links to other sites are provided for context and those sites have their own
        terms.
      </p>
    ),
  },
  {
    id: "mcp-and-machine-interfaces",
    title: "The MCP server and machine interfaces",
    content: (
      <>
        <p>
          The public MCP server at <code className="font-mono text-[13px]">/mcp</code>, the REST API at{" "}
          <code className="font-mono text-[13px]">/api/v1</code>, the A2A endpoint and the SPARQL endpoint are
          read-only. They expose published material, cannot modify the site, cannot send messages and cannot act on
          anyone&apos;s behalf. Access is anonymous and free; fair-use rate limits apply to keep the service
          available.
        </p>
        <p>
          Answers returned through these interfaces are retrieved from published documents and include citations,
          publication dates and content hashes. They are not a statement by Mattia Ciuni beyond what the cited source
          says, and the server does not simulate private opinions or impersonate him. When a query has no reliable
          support in the published corpus, the correct result is an explicit insufficient-evidence response, not a
          fabricated answer.
        </p>
        <p>
          You may connect your own MCP-compatible client. You remain responsible for how your client presents the
          retrieved content and for complying with the attribution rules above. Service availability, tool names and
          response formats may change as the public knowledge infrastructure evolves.
        </p>
      </>
    ),
  },
  {
    id: "availability",
    title: "Availability and changes",
    content: (
      <p>
        I work to keep the site available and accurate, and I edit pages when something is wrong or outdated. I cannot
        promise that every page, link or feature will always be available or error-free, and a feature may change or be
        removed. Material corrections are visible in the page itself rather than hidden in a changelog.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Liability",
    content: (
      <p>
        The site is provided as it is. To the extent the law allows, I am not liable for decisions taken on the basis of
        what you read here, for interruptions in availability, or for damage caused by third-party services the site
        links to or relies on. Nothing in these terms limits rights you have as a consumer where the law grants them.
      </p>
    ),
  },
  {
    id: "governing-law",
    title: "Governing law",
    content: (
      <p>
        These terms are governed by Italian law, and the courts of Italy have jurisdiction, without prejudice to the
        protection your local consumer law gives you. If a clause turns out to be unenforceable, the rest stays in
        force.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    content: (
      <p>
        Questions about these terms, a takedown request, a correction, or a request for permission to reuse the official profile photograph can go to{" "}
        <a href={`mailto:${site.email}`} className="article-underline">
          {site.email}
        </a>
        . The other documents are in the{" "}
        <Link href="/legal/" className="article-underline">
          Legal Center
        </Link>
        .
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="The rules for reading this site, subscribing to the newsletter and sending feedback. Short, because there is not much to it."
      sections={sections}
    />
  );
}
