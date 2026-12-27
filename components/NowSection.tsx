"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";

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
      <h2 id="now" className="mb-2 font-serif text-3xl font-medium">Now</h2>
      <p className="m-0 mb-1 text-text-paragraph">
        Founder &amp; CEO of{" "}
        <Link href={site.currentProjectPath} className="article-underline">
          {site.currentProject}
        </Link>
        , an Intelligence Network exploring the Human Intelligence Economy.{" "}
        {identity.status.charAt(0).toUpperCase() + identity.status.slice(1)}.
      </p>
      <p className="m-0 text-sm text-gray-1000">
        Last updated: {updated || "…"}
      </p>
    </section>
  );
}
