import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Words",
    short_name: "Words",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    theme_color: "#fbfaf7",
    background_color: "#fbfaf7",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
