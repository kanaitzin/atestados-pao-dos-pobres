"use client";

import { useEffect } from "react";

/** Último recurso: falhou até a moldura do site. Os estilos vão aqui dentro, porque os do site podem não ter carregado. */
export default function ErroGeral({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { console.error(error); }, [error]);
  const botao = { display: "block", marginTop: 12, padding: "14px 20px", borderRadius: 12, font: "inherit", fontWeight: 700, cursor: "pointer", textDecoration: "none" } as const;
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#f5f8fc", color: "#1b2a3d", font: "16px/1.5 system-ui, sans-serif" }}>
        <title>Algo deu errado · Atestados · Pão dos Pobres</title>
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ color: "#003262", fontSize: 30, lineHeight: 1.15 }}>Algo deu errado</h1>
          <p>Não foi possível abrir o portal de atestados agora. Espere alguns segundos e tente de novo. Se continuar, avise a secretaria.</p>
          <button type="button" onClick={() => location.reload()} style={{ ...botao, width: "100%", border: 0, background: "#005993", color: "#fff" }}>Tentar de novo</button>
          {/* Recarrega de verdade: a navegação do site pode estar quebrada */}
          <a href="/" style={{ ...botao, border: "1px solid #d6e0eb", background: "#fff", color: "#003262" }}>Voltar para o início</a>
          {error.digest && <p style={{ fontSize: 12, color: "#5b6b80" }}>Código do erro: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
