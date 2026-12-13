import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AffordableHomes.co",
    short_name: "AffordableHomes",
    description:
      "Modern. Affordable. Built Right. Browse affordable modular homes, tiny homes, park models, ADUs, compact cabins, and DIY house kits delivered nationwide.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5ef",
    theme_color: "#ba470c",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
