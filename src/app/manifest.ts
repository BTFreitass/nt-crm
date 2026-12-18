import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NT CRM · Gestão Imobiliária",
    short_name: "NT CRM",
    description: "CRM imobiliário completo: leads, pré-cadastros, crédito Caixa, consórcios e pós-venda.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#e3261c",
    lang: "pt-BR",
    icons: [
      {
        src: "/brand/pwa-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/brand/pwa-icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
