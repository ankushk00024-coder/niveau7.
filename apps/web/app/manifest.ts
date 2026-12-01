import type { MetadataRoute } from "next";

/** Home-screen app: opens straight into the learner's dashboard, in Parlé 7's colours. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Parlé 7",
    short_name: "Parlé 7",
    description: "French for TEF and TCF Canada: the shortest path to NCLC 7.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#002654",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
