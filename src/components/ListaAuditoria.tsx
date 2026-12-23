import Link from "next/link";
import { diferencas, type LinhaAuditoria } from "@/lib/auditoria";
import { diasPorExtenso } from "@/lib/declaracao";
import { formatarCpf, TURNOS } from "@/lib/regras";

const CAMPOS: Record<string, string> = {
  nome_completo: "Nome", nome_social: "Nome social", cpf: "CPF", data_nascimento: "Nascimento", email: "E-mail",
  telefone: "Telefone", ativo: "Ativo", ativa: "Ativa", turma: "Turma", empresa: "Empresa", nome: "Nome", sigla: "Sigla",
  turno: "Turno", dias: "Dias", hora_inicio: "Começa às", hora_fim: "Termina às", ciclo: "Ciclo", curso_id: "Curso", empresa_id: "Empresa", papel: "Papel", assina_como: "Assina declarações como", senha: "Senha",
  exige_descricao: "Pede descrição", ordem: "Ordem", arquivo: "Arquivo", novos: "Novos", atualizados: "Atualizados",
  ignoradas_por_erro: "Linhas com erro", envios: "Envios", arquivos: "Arquivos", meses: "Retenção (meses)", ate: "Até",
  lista: "Lista", mes: "Mês", documentos: "Documentos", formato: "Formato", codigo: "Código", situacao: "Situação", anexo: "Documento anexado",
};
const ENTIDADES: Record<string, string> = {
  aprendiz: "Aprendiz", turma: "Turma", empresa: "Empresa", curso: "Curso", tipo: "Tipo de documento",
  equipe: "Equipe", importacao: "Importação", expurgo: "Expurgo", download: "Download", declaracao: "Declaração", pedido: "Pedido",
};
const ACOES: Record<string, string> = { criar: "criou", alterar: "alterou", importar: "importou", expurgar: "expurgou", baixar: "baixou", anular: "anulou", responder: "respondeu", assinar: "assinou" };
const ORDEM = Object.keys(CAMPOS);
const ordem = (c: string) => (ORDEM.includes(c) ? ORDEM.indexOf(c) : ORDEM.length);
const LINKS: Record<string, string> = { aprendiz: "aprendizes", turma: "turmas", equipe: "equipe" };

function valor(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "vazio";
  if (typeof v === "boolean") return v ? "sim" : "não";
  if (campo === "cpf") return formatarCpf(String(v));
  if (campo === "turno") return TURNOS[String(v)] ?? String(v);
  if (campo === "dias") return diasPorExtenso(String(v));
  if (campo === "papel") return v === "admin" ? "administradora" : "secretaria";
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return String(v).split("-").reverse().join("/");
  return String(v);
}

function Mudancas({ l }: { l: LinhaAuditoria }) {
  // Senha: só dizemos o que aconteceu, nunca mostramos a impressão.
  const lista = diferencas(l.antes, l.depois)
    .filter((d) => !d.campo.endsWith("_id"))
    .sort((x, y) => ordem(x.campo) - ordem(y.campo));
  if (!lista.length) return <span className="text-suave">sem mudanças nos campos</span>;
  return (
    <ul className="space-y-0.5">
      {lista.map((d) => (
        <li key={d.campo}>
          <span className="font-bold">{CAMPOS[d.campo] ?? d.campo}:</span>{" "}
          {d.campo === "senha"
            ? (d.para ? (d.de ? "trocada" : "definida") : "removida (entra só pelo Google)")
            : l.antes && l.acao !== "criar"
              ? <><span className="text-suave line-through decoration-1">{valor(d.campo, d.de)}</span> → {valor(d.campo, d.para)}</>
              : valor(d.campo, d.para)}
        </li>
      ))}
    </ul>
  );
}

const quando = (d: Date) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(d));

export function ListaAuditoria({ linhas, mostrarEntidade = true }: { linhas: LinhaAuditoria[]; mostrarEntidade?: boolean }) {
  if (!linhas.length) return <p className="text-suave">Nenhuma alteração registrada.</p>;
  return (
    <ol className="divide-y divide-linha/70 cartao">
      {linhas.map((l) => {
        const nome = (l.depois?.nome_completo ?? l.depois?.nome ?? l.antes?.nome_completo ?? l.antes?.nome ?? l.depois?.arquivo) as string | undefined;
        const link = l.entidade_id && LINKS[l.entidade] ? `/equipe/cadastros/${LINKS[l.entidade]}/${l.entidade_id}` : null;
        return (
          <li key={l.id} className="grid gap-x-6 gap-y-1 px-4 py-3 text-sm sm:grid-cols-[12rem_1fr]">
            <div>
              <time className="tabular-nums text-suave">{quando(l.em)}</time>
              <p className="font-bold text-marinho">{l.usuario ?? "Sistema"} {ACOES[l.acao] ?? l.acao}</p>
            </div>
            <div>
              {mostrarEntidade && (
                <p className="mb-1">
                  <span className="mr-2 rounded-full bg-azul-claro px-2 py-0.5 text-xs font-bold text-marinho">{ENTIDADES[l.entidade] ?? l.entidade}</span>
                  {nome && (link ? <Link href={link} className="font-bold text-marinho hover:underline">{nome}</Link> : <span className="font-bold">{nome}</span>)}
                </p>
              )}
              <Mudancas l={l} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
