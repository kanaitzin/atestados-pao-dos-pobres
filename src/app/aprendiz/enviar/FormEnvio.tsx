"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type Correcao = {
  id: string; protocolo: string; tipo_id: string; descricao_outros: string | null; data_inicio: string;
  data_fim: string; observacao: string | null; motivo_status: string | null;
  /** Dia do primeiro envio (AAAA-MM-DD): é ele que vale para o prazo. */
  enviado_em: string;
};
type Tipo = { id: string; nome: string; exige_descricao: boolean };
type Anexo = { id: string; arquivo: File; previa?: string };

const MAX_MB = 5;

const ehHeic = (a: File) => /^image\/hei[cf]$/.test(a.type) || /\.hei[cf]$/i.test(a.name);

/**
 * Reduz fotos grandes do celular (4 MB → ~400 KB) antes de enviar. PDF vai como está.
 * HEIC (iPhone) vira JPEG quando o navegador sabe abrir: a secretaria não consegue ver HEIC no computador.
 */
async function comprimir(arquivo: File): Promise<File> {
  const heic = ehHeic(arquivo);
  if (!heic && (!/^image\/(jpeg|png|webp)$/.test(arquivo.type) || arquivo.size < 600_000)) return arquivo;
  try {
    const img = await createImageBitmap(arquivo);
    const escala = Math.min(1, 2000 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * escala);
    canvas.height = Math.round(img.height * escala);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
    if (!blob || (!heic && blob.size >= arquivo.size)) return arquivo;
    return new File([blob], arquivo.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return arquivo;
  }
}

/** PUT do arquivo para a URL de envio, com progresso (XHR, porque fetch não informa progresso de upload). */
function subir(destino: { url: string; metodo: string; headers: Record<string, string> }, arquivo: File, onPct: (n: number) => void) {
  return new Promise<void>((ok, falha) => {
    const xhr = new XMLHttpRequest();
    xhr.open(destino.metodo, destino.url);
    Object.entries(destino.headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (ev) => ev.lengthComputable && onPct(Math.round((ev.loaded / ev.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? ok() : falha(new Error(`O arquivo “${arquivo.name}” não subiu. Confira a internet e tente de novo.`)));
    xhr.onerror = () => falha(new Error("Sem conexão. Confira a internet e tente de novo."));
    // Conexão que trava no meio: avisa, em vez de deixar a barra parada para sempre
    let parada: ReturnType<typeof setTimeout>;
    const vigiar = () => { clearTimeout(parada); parada = setTimeout(() => { xhr.abort(); falha(new Error("A internet está muito lenta e o envio parou. Tente de novo, de preferência no Wi-Fi.")); }, 60_000); };
    xhr.upload.addEventListener("progress", vigiar);
    xhr.addEventListener("loadend", () => clearTimeout(parada));
    vigiar();
    xhr.send(arquivo);
  });
}

function somarDias(iso: string, dias: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function FormEnvio({ tipos, hoje, correcao }: { tipos: Tipo[]; hoje: string; correcao: Correcao | null }) {
  const router = useRouter();
  const [tipoId, setTipoId] = useState(correcao?.tipo_id ?? "");
  const [inicio, setInicio] = useState(correcao?.data_inicio ?? hoje);
  const [fim, setFim] = useState(correcao?.data_fim ?? hoje);
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [ampliado, setAmpliado] = useState<Anexo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [grandes, setGrandes] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [progresso, setProgresso] = useState<{ atual: number; total: number; pct: number } | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);

  const tipo = tipos.find((t) => t.id === tipoId);
  const foraDoPrazo = !!inicio && (correcao?.enviado_em ?? hoje) > somarDias(inicio, 2);

  async function adicionar(lista: FileList | null) {
    if (!lista) return;
    setErro(null);
    setGrandes([]);
    const novos: Anexo[] = [];
    for (const original of Array.from(lista)) {
      const arquivo = await comprimir(original);
      if (arquivo.size > MAX_MB * 1024 * 1024) {
        setGrandes((g) => [...g, `${original.name} (${(arquivo.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB)`]);
        continue;
      }
      novos.push({ id: crypto.randomUUID(), arquivo, previa: arquivo.type.startsWith("image/") && !ehHeic(arquivo) ? URL.createObjectURL(arquivo) : undefined });
    }
    setAnexos((a) => [...a, ...novos].slice(0, 5));
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    if (!tipoId) return setErro("Escolha o tipo de documento.");
    if (!anexos.length) return setErro("Anexe uma foto ou o PDF do documento.");
    const form = new FormData(e.currentTarget);
    if (!form.get("ciencia")) return setErro("Marque a confirmação no fim do formulário.");
    setEnviando(true);
    try {
      // 1) Cada arquivo sobe direto para o armazenamento, com uma URL de uso único.
      const uploads: string[] = [];
      for (const [i, a] of anexos.entries()) {
        setProgresso({ atual: i + 1, total: anexos.length, pct: 0 });
        const r = await fetch("/api/uploads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nome: a.arquivo.name, mime: a.arquivo.type, tamanho: a.arquivo.size }),
        });
        const destino = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(destino.erro ?? "Não foi possível preparar o envio.");
        await subir(destino, a.arquivo, (pct) => setProgresso({ atual: i + 1, total: anexos.length, pct }));
        uploads.push(destino.id);
      }
      // 2) Os dados do envio vão num JSON pequeno.
      setProgresso(null);
      const r = await fetch("/api/envios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo_id: tipoId,
          descricao_outros: form.get("descricao_outros") ?? "",
          data_inicio: inicio,
          data_fim: fim,
          observacao: form.get("observacao") ?? "",
          ciencia: true,
          corrigir: correcao?.id ?? "",
          uploads,
        }),
      });
      const corpo = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(corpo.erro ?? "Não foi possível enviar agora. Tente de novo em alguns minutos.");
      router.push(`/aprendiz/comprovante/${corpo.id}?novo=1`);
    } catch (err) {
      setErro(err instanceof TypeError ? "Sem conexão. Confira a internet e tente de novo." : (err as Error).message);
      setEnviando(false);
      setProgresso(null);
    }
  }

  return (
    <form onSubmit={enviar} className="mt-6 space-y-8" noValidate>
      <fieldset>
        <legend className="rotulo text-lg">Que documento é?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {tipos.map((t) => (
            <label key={t.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-superficie px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-azul ${tipoId === t.id ? "border-azul ring-2 ring-azul/25" : "border-linha"}`}>
              <input type="radio" name="tipo_id" value={t.id} checked={tipoId === t.id} onChange={() => setTipoId(t.id)} className="size-5 accent-azul" />
              <span className="font-bold text-marinho">{t.nome}</span>
            </label>
          ))}
        </div>
        {tipo?.exige_descricao && (
          <div className="mt-3">
            <label htmlFor="descricao_outros" className="rotulo">Qual documento?</label>
            <input id="descricao_outros" name="descricao_outros" required maxLength={80} defaultValue={correcao?.descricao_outros ?? ""} placeholder="Ex.: Doação de sangue" className="campo" />
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend className="rotulo text-lg">Quais dias o documento cobre?</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="data_inicio" className="text-sm font-bold text-suave">Primeiro dia</label>
            <input id="data_inicio" name="data_inicio" type="date" required value={inicio} max={somarDias(hoje, 30)}
              onChange={(e) => { setInicio(e.target.value); if (!fim || fim < e.target.value) setFim(e.target.value); }} className="campo mt-1" />
          </div>
          <div>
            <label htmlFor="data_fim" className="text-sm font-bold text-suave">Último dia</label>
            <input id="data_fim" name="data_fim" type="date" required value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} className="campo mt-1" />
          </div>
        </div>
        <p className="ajuda">Atestado de um dia só: use a mesma data nos dois campos.</p>
        {foraDoPrazo && (
          <p className="mt-3 rounded-xl bg-aviso-fundo px-4 py-3 text-aviso">
            Já passaram mais de 48 horas da data do documento. Envie mesmo assim. Ele vai marcado como fora do prazo e a secretaria decide.
          </p>
        )}
      </fieldset>

      <fieldset>
        <legend className="rotulo text-lg">Foto ou arquivo do documento</legend>
        <p className="ajuda mb-3">Foto nítida, com o documento inteiro aparecendo. Até 5 arquivos (frente, verso…), com no máximo {MAX_MB} MB cada.</p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => camera.current?.click()} className="botao-secundario">Tirar foto</button>
          <button type="button" onClick={() => galeria.current?.click()} className="botao-secundario">Escolher arquivo</button>
        </div>
        <input ref={camera} name="arquivo-camera" type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Tirar foto" onChange={(e) => { adicionar(e.target.files); e.target.value = ""; }} />
        <input ref={galeria} name="arquivo-galeria" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple className="sr-only" tabIndex={-1} aria-label="Escolher arquivo" onChange={(e) => { adicionar(e.target.files); e.target.value = ""; }} />
        {grandes.length > 0 && <DicaArquivoGrande arquivos={grandes} />}
        {anexos.length > 0 && (
          <>
            <p className="mt-4 text-sm font-bold text-marinho">Confira antes de enviar. Toque na foto para ver maior, ou no ✕ para tirar.</p>
            <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {anexos.map((a, i) => (
                <li key={a.id} className="relative overflow-hidden rounded-xl border border-linha bg-superficie">
                  <button type="button" onClick={() => setAmpliado(a)} aria-label={`Ver maior: ${a.arquivo.name}`} className="block aspect-[3/4] w-full bg-fundo">
                    {a.previa ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.previa} alt="" className="size-full object-cover" />
                    ) : (
                      <span data-rotulo={a.arquivo.type === "application/pdf" ? "PDF" : "Foto"} className="grid size-full place-items-center text-lg font-bold text-marinho after:content-[attr(data-rotulo)]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnexos((l) => l.filter((x) => x.id !== a.id))}
                    aria-label={`Remover ${a.arquivo.name}`}
                    className="absolute right-1.5 top-1.5 grid size-11 place-items-center rounded-full bg-superficie/95 text-lg font-bold text-erro shadow ring-1 ring-linha"
                  >
                    ✕
                  </button>
                  <p className="truncate px-2 py-1.5 text-xs">
                    <span className="font-bold text-marinho">Arquivo {i + 1}</span> · <span className="text-suave">{(a.arquivo.size / 1024).toFixed(0)} KB</span>
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
        {anexos.some((a) => ehHeic(a.arquivo)) && (
          <p role="status" className="mt-3 rounded-xl bg-aviso-fundo px-4 py-3 text-sm text-aviso">
            Uma das fotos está no formato HEIC, que a secretaria pode não conseguir abrir. Se der, tire a foto de novo pelo botão “Tirar foto”.
          </p>
        )}
        {ampliado && <Ampliar anexo={ampliado} fechar={() => setAmpliado(null)} />}
      </fieldset>

      <div>
        <label htmlFor="observacao" className="rotulo">Quer avisar algo à secretaria? <span className="font-normal text-suave">(opcional)</span></label>
        <textarea id="observacao" name="observacao" maxLength={500} rows={3} defaultValue={correcao?.observacao ?? ""} className="campo py-3" />
      </div>

      <label className="flex items-start gap-3">
        <input type="checkbox" name="ciencia" required className="mt-1 size-5 accent-azul" />
        <span className="text-sm">
          Confirmo que o documento é meu e verdadeiro. Sei que ele será visto pela secretaria do programa e, quando preciso, repassado à minha empresa, para registrar minha ausência no curso e no trabalho.
        </span>
      </label>
      <p className="-mt-2 text-sm text-suave">
        <Link href="/privacidade" target="_blank" className="underline underline-offset-2 hover:text-marinho">Como cuidamos dos seus documentos</Link>
      </p>

      {erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro">{erro}</p>}

      {progresso && (
        <div aria-live="polite">
          <p className="mb-1.5 text-sm font-bold text-marinho">
            Enviando arquivo {progresso.atual} de {progresso.total}… {progresso.pct}%
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-linha" role="progressbar" aria-valuenow={progresso.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do envio">
            <div className="h-full rounded-full bg-azul transition-[width]" style={{ width: `${progresso.pct}%` }} />
          </div>
        </div>
      )}

      <button type="submit" disabled={enviando} className="botao-primario w-full min-h-14 text-lg">
        {enviando ? "Enviando…" : correcao ? "Reenviar para a secretaria" : "Enviar para a secretaria"}
      </button>
    </form>
  );
}

/** Aparece quando um arquivo passa do limite, mesmo depois da compressão automática. */
function DicaArquivoGrande({ arquivos }: { arquivos: string[] }) {
  return (
    <div role="alert" className="mt-4 rounded-2xl border border-aviso/30 bg-aviso-fundo p-5 text-tinta">
      <p className="font-bold text-aviso">
        {arquivos.length === 1 ? "Esse arquivo é grande demais" : "Esses arquivos são grandes demais"}: o máximo é {MAX_MB} MB.
      </p>
      <p className="mt-1 text-sm text-suave">{arquivos.join(" · ")}</p>
      <p className="mt-4 font-bold text-marinho">Como diminuir o tamanho</p>
      <ul className="mt-2 space-y-3 text-sm">
        <li><strong>Tire um print da foto.</strong> Abra a foto na galeria e faça uma captura de tela. Ela fica bem menor e o texto continua legível.</li>
        <li><strong>Ou use o editor do próprio celular.</strong> Na galeria, recorte a foto deixando só o documento, ou diminua o tamanho ao compartilhar. Não mande o atestado para aplicativos ou sites de terceiros: ele é um dado de saúde.</li>
        <li><strong>É um PDF?</strong> Tire uma foto do papel com o botão “Tirar foto”, em vez de enviar o PDF.</li>
      </ul>
    </div>
  );
}

/** Prévia grande de um anexo, antes de enviar. Fecha no ✕, no Esc ou tocando fora. */
function Ampliar({ anexo, fechar }: { anexo: Anexo; fechar: () => void }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [pdf, setPdf] = useState<string | null>(null);
  useEffect(() => {
    janela.current?.showModal();
    if (anexo.arquivo.type !== "application/pdf") return;
    const u = URL.createObjectURL(anexo.arquivo);
    setPdf(u);
    return () => URL.revokeObjectURL(u);
  }, [anexo]);
  return (
    <dialog
      ref={janela}
      aria-label={`Prévia: ${anexo.arquivo.name}`}
      onClose={fechar}
      onClick={(e) => { if (e.target === janela.current) janela.current?.close(); }}
      className="m-auto w-[min(48rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-hidden rounded-2xl border border-linha bg-superficie p-0 text-tinta backdrop:bg-black/55"
    >
      <div className="flex items-center justify-between gap-3 border-b border-linha px-4 py-3">
        <p className="min-w-0 truncate font-bold text-marinho">{anexo.arquivo.name}</p>
        <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar prévia"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-linha text-lg font-bold text-marinho">
          ✕
        </button>
      </div>
      <div className="grid max-h-[calc(100dvh-6rem)] place-items-center overflow-auto bg-superficie2 p-3">
        {anexo.previa ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={anexo.previa} alt="Prévia do documento escolhido" className="max-h-[78dvh] max-w-full object-contain" />
        ) : pdf ? (
          <iframe src={pdf} title="Prévia do PDF escolhido" className="h-[78dvh] w-full bg-superficie" />
        ) : (
          <p className="p-8 text-center text-suave">Este formato não tem prévia no navegador, mas pode ser enviado normalmente.</p>
        )}
      </div>
    </dialog>
  );
}
