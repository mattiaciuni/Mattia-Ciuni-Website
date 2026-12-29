"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { site } from "@/lib/site";

export default function NowSection() {
  const [updated, setUpdated] = useState("");

  useEffect(() => {
    const update = () =>
      setUpdated(
        new Date().toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        }),
      );
    update();
  }, []);

  return (
    <section aria-labelledby="now" className="mb-16 sm:mb-24">
      <h2 id="now" className="mb-2 font-serif text-3xl font-semibold">Now</h2>
      <p className="m-0 mb-1 text-text-paragraph">
        <Link href={site.currentProjectPath} className="article-underline">
          {site.currentProject}
        </Link>
        <span> is an Intelligence Network in development. The Anyone page explains the thesis and what it does not claim yet.</span>
      </p>
      <p className="m-0 text-sm text-gray-1000">
        Last updated: {updated || "…"} ·{" "}
        <Link href="/work/#evidence" className="article-underline">Dated evidence</Link>
      </p>
    </section>
  );
}
