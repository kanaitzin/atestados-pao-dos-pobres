import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import { Suspense } from "react";
import { SCRIPT_DO_TEMA, TEMA_PADRAO } from "@/lib/temas";
import "./globals.css";
import { Navegacao } from "@/components/Navegacao";
import { emDemonstracao } from "@/lib/demo";

const atkinson = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-atkinson" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--font-bricolage" });

export const metadata: Metadata = {
  // Sem nome de aprendiz no título: ele fica no histórico do navegador
  title: { default: "Atestados · Jovem Aprendiz · Pão dos Pobres", template: "%s · Atestados · Pão dos Pobres" },
  description: "Envio de atestados e documentos dos aprendizes direto para a secretaria.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Atestados", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#003262", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-tema={TEMA_PADRAO} suppressHydrationWarning className={`${atkinson.variable} ${bricolage.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: SCRIPT_DO_TEMA }} /></head>
      <body className={emDemonstracao() ? "min-h-dvh [--faixa:2.0625rem]" : "min-h-dvh"}>
        {emDemonstracao() && (
          <aside aria-label="Aviso de demonstração" className="sticky top-0 z-40 h-[var(--faixa)] truncate border-b border-linha bg-azul-claro px-4 py-1.5 text-center text-sm leading-5 text-marinho print:hidden">
            <strong><span className="hidden sm:inline">Ambiente de d</span><span className="sm:hidden">D</span>emonstração</strong> · Não envie documentos reais
          </aside>
        )}
        {children}
        <Suspense><Navegacao /></Suspense>
      </body>
    </html>
  );
}
