import type { Metadata } from "next";
import Link from "next/link";
import { query } from "@/lib/db";
import { exigirAdmin } from "@/lib/sessao";
import { googleConfigurado } from "@/lib/google";
import { Aviso } from "../Aviso";

export const metadata: Metadata = { title: "Equipe" };

export default async function Equipe({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const eu = await exigirAdmin();
  const f = await searchParams;
  const membros = await query<{ id: string; nome: string; email: string; papel: string; ativo: boolean; tem_senha: boolean; ultimo_acesso: Date | null }>(
    "select id, nome, email, papel, ativo, senha_hash is not null as tem_senha, ultimo_acesso from usuarios_equipe order by ativo desc, nome");
  const quando = (d: Date | null) => (d ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(d) : "nunca");
  return (
    <section>
      <Aviso ok={f.ok} erro={f.erro} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-suave">
          Quem pode abrir a área da secretaria. {googleConfigurado()
            ? "Com o login do Google, basta cadastrar o e-mail institucional da pessoa."
            : "O login com Google ainda não está configurado: cada pessoa precisa de uma senha."}
        </p>
        <Link href="/equipe/cadastros/equipe/nova" className="botao-primario min-h-10 text-sm">Adicionar pessoa</Link>
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-linha bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-linha text-marinho">
            <tr><th className="px-3 py-3">Nome</th><th className="px-3 py-3">E-mail</th><th className="px-3 py-3">Papel</th><th className="px-3 py-3">Entra com</th><th className="px-3 py-3">Último acesso</th></tr>
          </thead>
          <tbody className="divide-y divide-linha/70">
            {membros.map((m) => (
              <tr key={m.id} className={m.ativo ? "" : "text-suave"}>
                <td className="px-3 py-2.5">
                  <Link href={`/equipe/cadastros/equipe/${m.id}`} className="font-bold text-marinho hover:underline">{m.nome}</Link>
                  {m.id === eu.id && <span className="ml-2 text-xs text-suave">(você)</span>}
                  {!m.ativo && <span className="ml-2 rounded-full bg-linha px-2 text-xs font-bold text-tinta">sem acesso</span>}
                </td>
                <td className="px-3 py-2.5">{m.email}</td>
                <td className="px-3 py-2.5">{m.papel === "admin" ? "Administradora" : "Secretaria"}</td>
                <td className="px-3 py-2.5">{[googleConfigurado() && "Google", m.tem_senha && "senha"].filter(Boolean).join(" ou ") || <span className="text-suave">Nenhum</span>}</td>
                <td className="px-3 py-2.5 tabular-nums">{quando(m.ultimo_acesso)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-suave">
        <strong>Secretaria</strong> faz triagem, envio às empresas e cadastros. <strong>Administradora</strong> também gerencia a equipe, vê a auditoria e a retenção.
      </p>
    </section>
  );
}
