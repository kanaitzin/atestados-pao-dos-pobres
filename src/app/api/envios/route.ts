import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { query, transacao } from "@/lib/db";
import { aprendizAtual } from "@/lib/sessao";
import { EXTENSAO, salvarArquivo } from "@/lib/storage";
import { LIMITE_MB, MAX_ARQUIVOS, TAMANHO_MAX_ARQUIVO, calcularPrazo, detectarMime, hojeEmPortoAlegre, validarPeriodo } from "@/lib/regras";

const Campos = z.object({
  tipo_id: z.uuid({ message: "Escolha o tipo de documento." }),
  descricao_outros: z.string().trim().max(80).optional(),
  data_inicio: z.string(),
  data_fim: z.string(),
  observacao: z.string().trim().max(500).optional(),
  ciencia: z.literal("on", { message: "Marque a confirmação no fim do formulário." }),
  corrigir: z.uuid().optional(),
});

const erro = (mensagem: string, status = 400) => NextResponse.json({ erro: mensagem }, { status });

export async function POST(req: Request) {
  const aprendiz = await aprendizAtual();
  if (!aprendiz) return erro("Sua sessão expirou. Entre de novo com CPF e data de nascimento.", 401);

  const form = await req.formData();
  const vazio = (v: FormDataEntryValue | null) => (v === null || v === "" ? undefined : v);
  const parsed = Campos.safeParse({
    tipo_id: vazio(form.get("tipo_id")),
    descricao_outros: vazio(form.get("descricao_outros")),
    data_inicio: form.get("data_inicio") ?? "",
    data_fim: form.get("data_fim") ?? "",
    observacao: vazio(form.get("observacao")),
    ciencia: vazio(form.get("ciencia")),
    corrigir: vazio(form.get("corrigir")),
  });
  if (!parsed.success) return erro(parsed.error.issues[0].message);
  const c = parsed.data;

  const erroPeriodo = validarPeriodo(c.data_inicio, c.data_fim, hojeEmPortoAlegre());
  if (erroPeriodo) return erro(erroPeriodo);

  const [tipo] = await query<{ id: string; exige_descricao: boolean }>("select id, exige_descricao from tipos_documento where id = $1 and ativo", [c.tipo_id]);
  if (!tipo) return erro("Tipo de documento inválido.");
  if (tipo.exige_descricao && !c.descricao_outros) return erro("Escreva qual é o documento.");

  // Arquivos: quantidade, tamanho, tipo real e duplicados
  const arquivos = form.getAll("arquivos").filter((f): f is File => f instanceof File && f.size > 0);
  if (!arquivos.length) return erro("Anexe uma foto ou o PDF do documento.");
  if (arquivos.length > MAX_ARQUIVOS) return erro(`Envie no máximo ${MAX_ARQUIVOS} arquivos.`);
  const prontos: { nome: string; mime: string; bytes: Uint8Array; sha: string; path: string }[] = [];
  for (const f of arquivos) {
    if (f.size > TAMANHO_MAX_ARQUIVO) return erro(`O arquivo “${f.name}” passa de ${LIMITE_MB} MB. Diminua o tamanho e envie de novo.`, 413);
    const bytes = new Uint8Array(await f.arrayBuffer());
    const mime = detectarMime(bytes);
    if (!mime) return erro(`O arquivo “${f.name}” não é PDF nem foto. Envie PDF, JPG, PNG ou HEIC.`);
    const sha = createHash("sha256").update(bytes).digest("hex");
    prontos.push({ nome: f.name.slice(0, 120), mime, bytes, sha, path: `${randomUUID()}.${EXTENSAO[mime]}` });
  }
  const shas = prontos.map((p) => p.sha);
  const [dup] = await query<{ protocolo: string }>(
    `select e.protocolo from arquivos ar join envios e on e.id = ar.envio_id
      where e.aprendiz_id = $1 and ar.sha256 = any($2::text[]) and e.id <> coalesce($3::uuid, '00000000-0000-0000-0000-000000000000') limit 1`,
    [aprendiz.id, shas, c.corrigir ?? null],
  );
  if (dup) return erro(`Esse arquivo já foi enviado no protocolo ${dup.protocolo}. Se for outro documento, tire uma nova foto.`, 409);

  for (const p of prontos) await salvarArquivo(p.path, p.bytes);

  const { prazoLimite, noPrazo } = calcularPrazo(c.data_inicio);
  const descricao = tipo.exige_descricao ? c.descricao_outros : null;

  const id = await transacao(async (q) => {
    let envioId: string;
    let versao = 1;
    if (c.corrigir) {
      const [e] = await q<{ id: string; versao: number }>(
        `update envios set tipo_id = $3, descricao_outros = $4, data_inicio = $5, data_fim = $6, observacao = $7,
                prazo_limite = $8, no_prazo = $9, status = 'enviado', motivo_status = null, atualizado_em = now()
          where id = $1 and aprendiz_id = $2 and status = 'correcao'
        returning id, (select coalesce(max(versao), 0) + 1 from arquivos where envio_id = $1) as versao`,
        [c.corrigir, aprendiz.id, c.tipo_id, descricao, c.data_inicio, c.data_fim, c.observacao ?? null, prazoLimite, noPrazo],
      );
      if (!e) throw new Error("correcao-invalida");
      envioId = e.id;
      versao = e.versao;
      await q("insert into eventos (envio_id, tipo) values ($1, 'reenviado')", [envioId]);
    } else {
      const [{ seq }] = await q<{ seq: string }>("select nextval('envios_protocolo_seq') as seq");
      const [e] = await q<{ id: string }>(
        `insert into envios (protocolo, aprendiz_id, turma_id, empresa_id, tipo_id, descricao_outros, data_inicio, data_fim, observacao, prazo_limite, no_prazo)
         values ($1, $2,
                 (select turma_id from matriculas where aprendiz_id = $2 and (data_fim is null or data_fim >= current_date) order by data_inicio desc limit 1),
                 (select empresa_id from contratos where aprendiz_id = $2 and (data_fim is null or data_fim >= current_date) order by data_inicio desc limit 1),
                 $3, $4, $5, $6, $7, $8, $9)
         returning id`,
        [`ATS-${hojeEmPortoAlegre().slice(0, 4)}-${String(seq).padStart(6, "0")}`, aprendiz.id, c.tipo_id, descricao, c.data_inicio, c.data_fim, c.observacao ?? null, prazoLimite, noPrazo],
      );
      envioId = e.id;
      await q("insert into eventos (envio_id, tipo) values ($1, 'enviado')", [envioId]);
    }
    for (const p of prontos) {
      await q(
        "insert into arquivos (envio_id, nome_original, mime, tamanho, sha256, storage_path, versao) values ($1, $2, $3, $4, $5, $6, $7)",
        [envioId, p.nome, p.mime, p.bytes.length, p.sha, p.path, versao],
      );
    }
    return envioId;
  }).catch((e: Error) => (e.message === "correcao-invalida" ? null : Promise.reject(e)));

  if (!id) return erro("Esse envio não está mais aguardando correção. Atualize a página.", 409);
  // TODO produção: enviar e-mail de comprovante (Resend) para o aprendiz.
  return NextResponse.json({ id });
}
