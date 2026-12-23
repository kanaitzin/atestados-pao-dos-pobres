import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "@hyzyla/pdfium"],
  // O motor de PDF é lido do disco em tempo de execução: garante que ele vá junto para a Vercel
  outputFileTracingIncludes: { "/api/**": ["./node_modules/@hyzyla/pdfium/dist/pdfium.wasm"] },
  poweredByHeader: false,
  // Formulários com arquivo (planilha de importação, anexo dos pedidos). O padrão é 1 MB; a Vercel aceita até 4,5 MB por pedido.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(self), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
        ],
      },
      {
        // Política básica de conteúdo. Fica de fora a rota que entrega o PDF/foto,
        // porque o visualizador de PDF do navegador não funciona com object-src 'none'.
        source: "/:caminho((?!api/arquivos/).*)",
        headers: [
          { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
