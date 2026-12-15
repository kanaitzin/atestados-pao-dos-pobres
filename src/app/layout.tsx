import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-atkinson" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--font-bricolage" });

export const metadata: Metadata = {
  title: "Atestados · Jovem Aprendiz · Pão dos Pobres",
  description: "Envio de atestados e documentos dos aprendizes direto para a secretaria.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Atestados", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#003262", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${atkinson.variable} ${bricolage.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
