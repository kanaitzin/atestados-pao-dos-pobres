import type { MetadataRoute } from "next";

/** Permite "Adicionar à tela inicial" no celular: o aprendiz abre direto, como um app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Atestados · Jovem Aprendiz · Pão dos Pobres",
    short_name: "Atestados",
    description: "Envie seus atestados direto para a secretaria do Jovem Aprendiz.",
    start_url: "/aprendiz",
    scope: "/",
    display: "standalone",
    background_color: "#f5f8fc",
    theme_color: "#003262",
    lang: "pt-BR",
    icons: [
      { src: "/brand/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
