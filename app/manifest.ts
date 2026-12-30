import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "LABURO — Conectamos trabajo",
    short_name: "LABURO",
    description: "Encontrá trabajo, profesionales y oportunidades en toda Argentina.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#080b0a",
    theme_color: "#080b0a",
    lang: "es-AR",
    categories: ["business", "productivity", "social"],
    icons: [
      { src: "/laburo-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/laburo-icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }
    ]
  };
}
