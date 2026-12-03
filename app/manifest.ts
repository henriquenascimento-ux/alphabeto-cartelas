import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ALPHABETO",
    short_name: "ALPHABETO",
    description:
      "Catálogo digital de cores, identificador por imagem, fichas técnicas e chat interno.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F7F9F8",
    theme_color: "#0E151A",
    lang: "pt-BR",
    icons: [
      {
        src: "/pwa-192x192.png?v=20261020-transparent",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-512x512.png?v=20261020-transparent",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
