import "server-only";
import { randomUUID, createHash } from "node:crypto";
import { fakerPT_BR as faker } from "@faker-js/faker";
import bcrypt from "bcryptjs";
import type { Q } from "./db";
import sharp from "sharp";
import { pdfFicticio } from "./pdf-ficticio";
import { paginasDoPdf } from "./documentos/paginas-pdf";
import { DEMO } from "./demo";
import { salvarArquivo } from "./storage";
import { PRAZO_DIAS, hojeEmPortoAlegre, somarDias, formatarData } from "./regras";


/**
 * "Foto de celular" do documento fictício: a página do PDF sobre uma mesa, um pouco torta.
 * O texto vem do PDF (com fonte embutida), então funciona em qualquer servidor.
 */
async function fotoFicticia(pdf: Uint8Array): Promise<Uint8Array | null> {
  const [pagina] = await paginasDoPdf(pdf, { max: 1, escala: 1.4 });
  if (!pagina) return null;
  const angulo = faker.number.float({ min: -3, max: 3, fractionDigits: 1 });
  const mesa = faker.helpers.arrayElement(["#7d8186", "#9a8f80", "#6f7a86"]);
  const foto = await sharp(pagina.bytes)
    .extend({ top: 40, bottom: 40, left: 40, right: 40, background: mesa })
    .rotate(angulo, { background: mesa })
    .modulate({ brightness: faker.number.float({ min: 0.93, max: 1.03, fractionDigits: 2 }) })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
  return new Uint8Array(foto);
}

function gerarCpf(): string {
  const n = Array.from({ length: 9 }, () => faker.number.int(9));
  const dv = (base: number[], peso: number) => {
    const r = (base.reduce((s, d, i) => s + d * (peso - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  n.push(dv(n, 10));
  n.push(dv(n, 11));
  return n.join("");
}

/** Dias e horários fictícios para as turmas que ainda não têm (também nos bancos de exemplo criados antes deles existirem). */
const semearHorarios = (q: Q) => q(
  `update turmas t set dias = (array['1,3', '2,4', '3,5', '1,2', '4,5'])[1 + x.n % 5],
          hora_inicio = case t.turno when 'manha' then '08:00' else '13:30' end, hora_fim = case t.turno when 'manha' then '12:00' else '17:30' end
     from (select id, row_number() over (order by nome)::int as n from turmas) x where x.id = t.id and t.dias is null`);

/** Pedidos fictícios, só se ainda não houver nenhum. A pessoa do login de teste fica sem, para quem apresentar fazer o primeiro. */
const semearPedidos = (q: Q) => q(
  `insert into pedidos (aprendiz_id, tipo, detalhe, situacao, resposta, respondido_por, respondido_em, criado_em)
   select a.id, x.tipo, x.detalhe, x.situacao, x.resposta,
          case when x.situacao <> 'aberto' then (select id from usuarios_equipe where papel = 'secretaria' order by nome limit 1) end,
          case when x.situacao <> 'aberto' then now() - make_interval(days => x.dias - 1) end, now() - make_interval(days => x.dias)
     from (values (1, 'certificado', 'É para uma vaga de emprego. Preciso até sexta-feira.', 'aberto', null, 1),
                  (2, 'frequencia', 'Dos meses de outubro e novembro, para a escola.', 'aberto', null, 2),
                  (3, 'outro', 'Queria uma segunda via da carteirinha do curso.', 'aberto', null, 3),
                  (4, 'empresa', 'Para abrir conta no banco.', 'andamento', 'Estamos vendo com a empresa. Avisamos por aqui.', 4),
                  (5, 'certificado', null, 'pronto', 'Pode buscar na secretaria, das 8h às 17h.', 9),
                  (6, 'cadastro', 'Meu telefone mudou.', 'pronto', 'Já corrigimos no cadastro.', 12)) as x (n, tipo, detalhe, situacao, resposta, dias)
     join (select id, row_number() over (order by nome_completo)::int as n from aprendizes where ativo and cpf <> '12345678909') a on a.n = x.n * 7
    where not exists (select 1 from pedidos)`);

/** Na demonstração quem assina é a administradora fictícia, nunca o nome de uma pessoa de verdade. */
const autorizarAssinatura = (q: Q) => q("update usuarios_equipe set assina_como = 'Coordenadora da Aprendizagem' where email = $1 and assina_como is null", [DEMO.admin.email]);

/** O que entrou depois da primeira versão dos exemplos. Roda também nos bancos de demonstração que já existem, sem apagar nada. */
export async function completarExemplos(q: Q) {
  await semearHorarios(q);
  await semearPedidos(q);
  await autorizarAssinatura(q);
}

export async function semear(q: Q) {
  faker.seed(2026);
  const hoje = hojeEmPortoAlegre();

  // Cursos do "Guia Captação Novas Empresas Aprendizagem" (15 profissionalizantes + 1 de qualificação).
  const cursos: [string, string][] = [
    ["Assistente Administrativo", "ADM"],
    ["Suporte em TI", "TI"],
    ["Desenvolvimento Web", "WEB"],
    ["Vendas e Atendimento", "VEN"],
    ["Telemarketing", "TEL"],
    ["Gastronomia", "GAS"],
    ["Auxiliar de Cozinha", "COZ"],
    ["Mecânica Automotiva", "MEC"],
    ["Climatização e Refrigeração", "CLI"],
    ["Eletromecânica de Elevadores", "ELE"],
    ["Projetista de Móveis", "MOV"],
    ["Corte, Costura e Modelagem Sustentável", "COS"],
    ["Assistente de Cabeleireiro", "CAB"],
    ["Gestão Ambiental", "AMB"],
    ["Desporto Esportivo", "DES"],
    ["Orquestra Jovem RS", "ORQ"],
  ];
  const cursoId: Record<string, string> = {};
  for (const [nome, sigla] of cursos) {
    const [r] = await q<{ id: string }>("insert into cursos (nome, sigla) values ($1, $2) returning id", [nome, sigla]);
    cursoId[sigla] = r.id;
  }

  const empresas = ["Hospital Modelo", "Supermercados Modelo", "Metalúrgica Modelo", "Transportes Modelo", "Clínica Modelo"];
  const empresaId: Record<string, string> = {};
  for (const nome of empresas) {
    const [r] = await q<{ id: string }>("insert into empresas (nome) values ($1) returning id", [nome]);
    empresaId[nome] = r.id;
  }

  // Todo curso tem turma de manhã e de tarde. Suporte em TI tem 4 turmas por turno
  // (TI 1, TI 2, TI 3 e Canoas): 8 ao todo.
  const turmas: [sigla: string, nome: string, turno: "manha" | "tarde"][] = [];
  for (const [nome, sigla] of cursos) {
    const grupos = sigla === "TI" ? ["Suporte TI 1", "Suporte TI 2", "Suporte TI 3", "Suporte TI Canoas"] : [nome];
    for (const g of grupos) for (const turno of ["manha", "tarde"] as const) turmas.push([sigla, g, turno]);
  }
  const turmaRows: { id: string; empresa: string | null }[] = [];
  for (const [sigla, grupo, turno] of turmas) {
    const nome = `${grupo} · ${turno === "manha" ? "manhã" : "tarde"}`;
    const [r] = await q<{ id: string }>(
      "insert into turmas (curso_id, empresa_id, turno, ciclo, nome) values ($1, null, $2, '2026', $3) returning id",
      [cursoId[sigla], turno, nome],
    );
    turmaRows.push({ id: r.id, empresa: null });
  }

  const tipos: [string, boolean][] = [
    ["Atestado médico", false],
    ["Declaração de comparecimento", false],
    ["Escolar", false],
    ["Comprovante de vacinação", false],
    ["Serviço militar", false],
    ["Audiência / Justiça", false],
    ["Outros", true],
  ];
  const tipoIds: { id: string; nome: string }[] = [];
  for (const [i, [nome, exige]] of tipos.entries()) {
    const [r] = await q<{ id: string }>("insert into tipos_documento (nome, exige_descricao, ordem) values ($1, $2, $3) returning id", [nome, exige, i]);
    tipoIds.push({ id: r.id, nome });
  }

  const hash = await bcrypt.hash(DEMO.equipe.senha, 10);
  const [secretaria] = await q<{ id: string }>(
    "insert into usuarios_equipe (nome, email, senha_hash, papel) values ('Secretaria (demonstração)', $1, $2, 'secretaria') returning id",
    [DEMO.equipe.email, hash],
  );
  await q(
    "insert into usuarios_equipe (nome, email, senha_hash, papel) values ('Administradora (demonstração)', $1, $2, 'admin')",
    [DEMO.admin.email, hash],
  );

  // Aprendizes
  const aprendizes: { id: string; nome: string; turma: (typeof turmaRows)[number] }[] = [];
  for (let i = 0; i < 140; i++) {
    const demo = i === 0;
    const nome = demo ? DEMO.aprendiz.nome : `${faker.person.firstName()} ${faker.person.lastName()} ${faker.person.lastName()}`;
    const cpf = demo ? "12345678909" : gerarCpf();
    const nasc = demo ? DEMO.aprendiz.nascimento : faker.date.between({ from: "2004-01-01", to: "2010-12-31" }).toISOString().slice(0, 10);
    const [r] = await q<{ id: string }>(
      "insert into aprendizes (nome_completo, cpf, data_nascimento, email) values ($1, $2, $3, $4) on conflict (cpf) do nothing returning id",
      [nome, cpf, nasc, faker.internet.email({ firstName: nome.split(" ")[0], provider: "exemplo.com" }).toLowerCase()],
    );
    if (!r) continue;
    const turma = turmaRows[i % turmaRows.length];
    await q("insert into matriculas (aprendiz_id, turma_id, data_inicio) values ($1, $2, '2026-03-02')", [r.id, turma.id]);
    const empresa = turma.empresa ?? faker.helpers.arrayElement(empresas);
    await q("insert into contratos (aprendiz_id, empresa_id, data_inicio) values ($1, $2, '2026-03-02')", [r.id, empresaId[empresa]]);
    aprendizes.push({ id: r.id, nome, turma });
  }

  // Envios espalhados de outubro até hoje
  const pesosTipo = [50, 15, 12, 8, 3, 4, 8];
  const escolherTipo = () => {
    let x = faker.number.int(99);
    for (const [i, p] of pesosTipo.entries()) if ((x -= p) < 0) return tipoIds[i];
    return tipoIds[0];
  };
  const descOutros = ["Atestado de acompanhamento familiar", "Doação de sangue", "Prova do Enem", "Consulta odontológica"];
  const motivosCorrecao = ["A foto ficou cortada, falta a data do atestado.", "O documento está ilegível. Mande uma foto com mais luz."];

  for (let i = 0; i < 130; i++) {
    const a = i < 3 ? aprendizes[0] : faker.helpers.arrayElement(aprendizes);
    // O segundo envio da Ana é uma correção pedida: foi mandado no próprio dia, há 5 dias. O reenvio tem de continuar no prazo.
    const correcaoDaAna = i === 1;
    const diasAtrasSorteado = i < 22 ? faker.number.int({ min: 0, max: 6 }) : faker.number.int({ min: 7, max: 75 });
    const folga = faker.number.int(1);
    const diasAtras = correcaoDaAna ? 5 : diasAtrasSorteado;
    const inicio = somarDias(hoje, -diasAtras - (correcaoDaAna ? 0 : folga));
    const tipo = escolherTipo();
    const duracao = tipo.nome === "Atestado médico" ? faker.helpers.weightedArrayElement([{ weight: 6, value: 0 }, { weight: 3, value: 1 }, { weight: 2, value: 2 }, { weight: 1, value: 4 }]) : 0;
    const fim = somarDias(inicio, duracao);
    const atraso = faker.helpers.weightedArrayElement([{ weight: 8, value: 0 }, { weight: 4, value: 1 }, { weight: 2, value: 2 }, { weight: 2, value: 4 }]);
    const enviadoDia = somarDias(inicio, correcaoDaAna ? 0 : Math.min(atraso, diasAtras));
    const enviadoEm = new Date(`${enviadoDia}T${String(faker.number.int({ min: 10, max: 23 })).padStart(2, "0")}:${String(faker.number.int(59)).padStart(2, "0")}:00Z`);
    const prazo = somarDias(inicio, PRAZO_DIAS);

    let status = "enviado";
    let retirado = false;
    if (i >= 22) {
      status = faker.helpers.weightedArrayElement([{ weight: 80, value: "aceito" }, { weight: 6, value: "correcao" }, { weight: 4, value: "recusado" }]);
      retirado = status === "aceito" && diasAtras > 25;
    }
    if (i === 1) status = "correcao";
    if (i === 2) status = "aceito";
    const motivo = status === "correcao" ? faker.helpers.arrayElement(motivosCorrecao) : status === "recusado" ? "Documento de outra pessoa." : null;
    const triadoEm = status !== "enviado" ? new Date(enviadoEm.getTime() + 86_400_000) : null;
    const retiradoEm = retirado && triadoEm ? new Date(triadoEm.getTime() + 3 * 86_400_000) : null;

    const [{ seq }] = await q<{ seq: string }>("select nextval('envios_protocolo_seq') as seq");
    const protocolo = `ATS-${inicio.slice(0, 4)}-${String(seq).padStart(6, "0")}`;
    const [e] = await q<{ id: string }>(
      `insert into envios (protocolo, aprendiz_id, turma_id, empresa_id, tipo_id, descricao_outros, data_inicio, data_fim, observacao,
                           prazo_limite, no_prazo, status, motivo_status, triado_por, triado_em, retirado_por, retirado_em, criado_em, atualizado_em)
       values ($1, $2, $3, (select empresa_id from contratos where aprendiz_id = $2 limit 1), $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $17)
       returning id`,
      [
        protocolo, a.id, a.turma.id, tipo.id,
        tipo.nome === "Outros" ? faker.helpers.arrayElement(descOutros) : null,
        inicio, fim,
        faker.datatype.boolean(0.15) ? "Estive no posto de saúde pela manhã." : null,
        prazo, enviadoDia <= prazo, status, motivo,
        triadoEm ? secretaria.id : null, triadoEm, retiradoEm ? secretaria.id : null, retiradoEm, enviadoEm,
      ],
    );

    const pdf = pdfFicticio([
      tipo.nome.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, ""),
      `Paciente: ${a.nome}`,
      `Periodo: ${formatarData(inicio)} a ${formatarData(fim)}`,
      "Unidade de Saude Exemplo, Porto Alegre/RS",
    ]);
    // Como na vida real: a maioria manda foto pelo celular; alguns mandam o PDF da clínica, e uns poucos frente e verso
    const arquivosDoEnvio: { bytes: Uint8Array; mime: string; ext: string }[] = [];
    const foto = faker.datatype.boolean(0.7) ? await fotoFicticia(pdf) : null;
    if (foto) {
      arquivosDoEnvio.push({ bytes: foto, mime: "image/jpeg", ext: "jpg" });
      if (faker.datatype.boolean(0.12)) {
        const verso = await fotoFicticia(pdfFicticio(["VERSO", "Carimbo e assinatura do profissional", "CRM 00000 RS (ficticio)"]));
        if (verso) arquivosDoEnvio.push({ bytes: verso, mime: "image/jpeg", ext: "jpg" });
      }
    } else {
      arquivosDoEnvio.push({ bytes: pdf, mime: "application/pdf", ext: "pdf" });
    }
    for (const [k, arq] of arquivosDoEnvio.entries()) {
      const storagePath = `${randomUUID()}.${arq.ext}`;
      await salvarArquivo(storagePath, arq.bytes, arq.mime);
      await q(
        "insert into arquivos (envio_id, nome_original, mime, tamanho, sha256, storage_path, criado_em) values ($1, $2, $3, $4, $5, $6, $7)",
        [e.id, `documento-${i + 1}${k ? "-verso" : ""}.${arq.ext}`, arq.mime, arq.bytes.length, createHash("sha256").update(arq.bytes).digest("hex"), storagePath, new Date(enviadoEm.getTime() + k * 1000)],
      );
    }
    await q("insert into eventos (envio_id, tipo, em) values ($1, 'enviado', $2)", [e.id, enviadoEm]);
    if (triadoEm) await q("insert into eventos (envio_id, tipo, motivo, usuario_id, em) values ($1, $2, $3, $4, $5)", [e.id, status, motivo, secretaria.id, triadoEm]);
    if (retiradoEm) await q("insert into eventos (envio_id, tipo, usuario_id, em) values ($1, 'retirado', $2, $3)", [e.id, secretaria.id, retiradoEm]);
  }
  await completarExemplos(q);
}
