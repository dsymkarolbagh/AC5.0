import type { MetadataRoute } from "next";

/** Lets phones install the site as an app (Add to Home screen). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Augustine Championship 5.0",
    short_name: "AC 5.0",
    description: "Fixtures, live scores, tables and the stream for Augustine Championship 5.0, Karol Bagh.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F2E8D2",
    theme_color: "#0B192C",
    lang: "en-IN",
    categories: ["sports"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Live", url: "/live" },
      { name: "Fixtures", url: "/fixtures" },
      { name: "Tables", url: "/tables" },
    ],
  };
}
