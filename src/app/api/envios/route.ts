import { NextResponse, after } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { query, transacao } from "@/lib/db";
import { aprendizAtual } from "@/lib/sessao";
import { armazenamento } from "@/lib/storage";
import { avisarEnvioRecebido } from "@/lib/email";
import { LIMITE_MB, MAX_ARQUIVOS, TAMANHO_MAX_ARQUIVO, calcularPrazo, detectarMime, hojeEmPortoAlegre, validarPeriodo } from "@/lib/regras";

const Envio = z.object({
  tipo_id: z.uuid({ message: "Escolha o tipo de documento." }),
  descricao_outros: z.string().trim().max(80).optional(),
  data_inicio: z.string(),
  data_fim: z.string(),
  observacao: z.string().trim().max(500).optional(),
  ciencia: z.literal(true, { message: "Marque a confirmação no fim do formulário." }),
  corrigir: z.uuid().optional(),
  uploads: z.array(z.uuid()).min(1, { message: "Anexe uma foto ou o PDF do documento." }).max(MAX_ARQUIVOS, { message: `Envie no máximo ${MAX_ARQUIVOS} arquivos.` }),
});

const erro = (mensagem: string, status = 400) => NextResponse.json({ erro: mensagem }, { status });

/**
 * Passo 2 do envio: os arquivos já estão no Storage (passo 1, /api/uploads).
 * Aqui chegam só os dados (JSON pequeno). O servidor relê cada arquivo e confere tamanho e tipo real.
 */
export async function POST(req: Request) {
  const aprendiz = await aprendizAtual();
  if (!aprendiz) return erro("Sua sessão expirou. Entre de novo com CPF e data de nascimento.", 401);

  const corpo = await req.json().catch(() => null);
  const parsed = Envio.safeParse(corpo && { ...corpo, descricao_outros: corpo.descricao_outros || undefined, observacao: corpo.observacao || undefined, corrigir: corpo.corrigir || undefined });
  if (!parsed.success) return erro(parsed.error.issues[0].message);
  const c = parsed.data;

  const erroPeriodo = validarPeriodo(c.data_inicio, c.data_fim, hojeEmPortoAlegre());
  if (erroPeriodo) return erro(erroPeriodo);

  const [tipo] = await query<{ id: string; exige_descricao: boolean }>("select id, exige_descricao from tipos_documento where id = $1 and ativo", [c.tipo_id]);
  if (!tipo) return erro("Tipo de documento inválido.");
  if (tipo.exige_descricao && !c.descricao_outros) return erro("Escreva qual é o documento.");

  const uploads = await query<{ id: string; storage_path: string; nome_original: string }>(
    "select id, storage_path, nome_original from uploads where id = any($1::uuid[]) and aprendiz_id = $2 and usado_em is null",
    [c.uploads, aprendiz.id],
  );
  if (uploads.length !== new Set(c.uploads).size) return erro("Algum arquivo não chegou ou já foi usado. Anexe de novo.", 409);

  // Relê cada arquivo do Storage: o navegador pode mentir sobre tipo e tamanho.
  const prontos: { uploadId: string; nome: string; mime: string; tamanho: number; sha: string; path: string }[] = [];
  for (const u of uploads) {
    const bytes = await armazenamento.ler(u.storage_path).catch(() => null);
    if (!bytes) return erro(`O arquivo “${u.nome_original}” não chegou. Anexe de novo.`, 409);
    if (bytes.length > TAMANHO_MAX_ARQUIVO) return erro(`O arquivo “${u.nome_original}” passa de ${LIMITE_MB} MB.`, 413);
    const mime = detectarMime(new Uint8Array(bytes));
    if (!mime) {
      await armazenamento.apagar([u.storage_path]).catch(() => undefined);
      return erro(`O arquivo “${u.nome_original}” não é PDF nem foto. Envie PDF, JPG, PNG ou HEIC.`);
    }
    prontos.push({ uploadId: u.id, nome: u.nome_original, mime, tamanho: bytes.length, sha: createHash("sha256").update(bytes).digest("hex"), path: u.storage_path });
  }

  const [dup] = await query<{ protocolo: string }>(
    `select e.protocolo from arquivos ar join envios e on e.id = ar.envio_id
      where e.aprendiz_id = $1 and ar.sha256 = any($2::text[]) and e.id <> coalesce($3::uuid, '00000000-0000-0000-0000-000000000000') limit 1`,
    [aprendiz.id, prontos.map((p) => p.sha), c.corrigir ?? null],
  );
  if (dup) return erro(`Esse arquivo já foi enviado no protocolo ${dup.protocolo}. Se for outro documento, tire uma nova foto.`, 409);

  // Correção: vale a data do primeiro envio. Quem mandou no prazo não perde o prazo porque a secretaria pediu outra foto.
  const [primeiro] = c.corrigir
    ? await query<{ criado_em: Date }>("select criado_em from envios where id = $1 and aprendiz_id = $2", [c.corrigir, aprendiz.id])
    : [];
  const { prazoLimite, noPrazo } = calcularPrazo(c.data_inicio, primeiro?.criado_em);
  const descricao = tipo.exige_descricao ? c.descricao_outros : null;

  const resultado = await transacao(async (q) => {
    // Reserva os arquivos primeiro: dois toques em "Enviar" não criam dois envios com o mesmo documento.
    const reservados = await q("update uploads set usado_em = now() where id = any($1::uuid[]) and usado_em is null returning id", [prontos.map((p) => p.uploadId)]);
    if (reservados.length !== prontos.length) throw new Error("ja-enviado");
    let envioId: string;
    let protocolo: string;
    let versao = 1;
    if (c.corrigir) {
      const [e] = await q<{ id: string; protocolo: string; versao: number }>(
        `update envios set tipo_id = $3, descricao_outros = $4, data_inicio = $5, data_fim = $6, observacao = $7,
                prazo_limite = $8, no_prazo = $9, status = 'enviado', motivo_status = null, atualizado_em = now()
          where id = $1 and aprendiz_id = $2 and status = 'correcao' and expurgado_em is null
        returning id, protocolo, (select coalesce(max(versao), 0) + 1 from arquivos where envio_id = $1) as versao`,
        [c.corrigir, aprendiz.id, c.tipo_id, descricao, c.data_inicio, c.data_fim, c.observacao ?? null, prazoLimite, noPrazo],
      );
      if (!e) throw new Error("correcao-invalida");
      ({ id: envioId, protocolo, versao } = e);
      await q("insert into eventos (envio_id, tipo) values ($1, 'reenviado')", [envioId]);
    } else {
      const [{ seq }] = await q<{ seq: string }>("select nextval('envios_protocolo_seq') as seq");
      protocolo = `ATS-${hojeEmPortoAlegre().slice(0, 4)}-${String(seq).padStart(6, "0")}`;
      const [e] = await q<{ id: string }>(
        `insert into envios (protocolo, aprendiz_id, turma_id, empresa_id, tipo_id, descricao_outros, data_inicio, data_fim, observacao, prazo_limite, no_prazo)
         values ($1, $2,
                 (select turma_id from vinculos_atuais where aprendiz_id = $2),
                 (select empresa_id from vinculos_atuais where aprendiz_id = $2),
                 $3, $4, $5, $6, $7, $8, $9)
         returning id`,
        [protocolo, aprendiz.id, c.tipo_id, descricao, c.data_inicio, c.data_fim, c.observacao ?? null, prazoLimite, noPrazo],
      );
      envioId = e.id;
      await q("insert into eventos (envio_id, tipo) values ($1, 'enviado')", [envioId]);
    }
    for (const p of prontos) {
      await q(
        "insert into arquivos (envio_id, nome_original, mime, tamanho, sha256, storage_path, versao) values ($1, $2, $3, $4, $5, $6, $7)",
        [envioId, p.nome, p.mime, p.tamanho, p.sha, p.path, versao],
      );
    }
    return { envioId, protocolo };
  }).catch((e: Error) => (["correcao-invalida", "ja-enviado"].includes(e.message) ? e.message : Promise.reject(e)));

  if (resultado === "ja-enviado") return erro("Esse documento já foi recebido. Confira em “Meus envios”.", 409);
  if (typeof resultado === "string") return erro("Esse envio não está mais aguardando correção. Atualize a página.", 409);
  // Depois de responder: e-mail de comprovante (não atrasa o aprendiz).
  after(() => avisarEnvioRecebido(aprendiz.id, resultado.protocolo, !!c.corrigir));
  return NextResponse.json({ id: resultado.envioId });
}
