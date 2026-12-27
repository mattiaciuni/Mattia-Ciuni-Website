import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: identity.homeTitle,
    short_name: "Mattia",
    description: site.description,
    start_url: "/",
    display: "standalone",
    background_color: "#FCFCFC",
    theme_color: "#FCFCFC",
    icons: [{ src: "/icon.png", sizes: "96x96", type: "image/png" }],
  };
}
