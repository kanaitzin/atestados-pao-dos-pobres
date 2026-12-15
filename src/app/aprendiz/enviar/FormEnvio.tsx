"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export type Correcao = {
  id: string; protocolo: string; tipo_id: string; descricao_outros: string | null; data_inicio: string;
  data_fim: string; observacao: string | null; motivo_status: string | null;
};
type Tipo = { id: string; nome: string; exige_descricao: boolean };
type Anexo = { id: string; arquivo: File; previa?: string };

const MAX_MB = 10;

/** Reduz fotos grandes do celular (4 MB → ~400 KB) antes de enviar. PDF e HEIC vão como estão. */
async function comprimir(arquivo: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type) || arquivo.size < 600_000) return arquivo;
  try {
    const img = await createImageBitmap(arquivo);
    const escala = Math.min(1, 2000 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * escala);
    canvas.height = Math.round(img.height * escala);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
    if (!blob || blob.size >= arquivo.size) return arquivo;
    return new File([blob], arquivo.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return arquivo;
  }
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
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);

  const tipo = tipos.find((t) => t.id === tipoId);
  const foraDoPrazo = !!inicio && hoje > somarDias(inicio, 2);

  async function adicionar(lista: FileList | null) {
    if (!lista) return;
    setErro(null);
    const novos: Anexo[] = [];
    for (const original of Array.from(lista)) {
      const arquivo = await comprimir(original);
      if (arquivo.size > MAX_MB * 1024 * 1024) {
        setErro(`O arquivo “${original.name}” passa de ${MAX_MB} MB. Tire uma foto em vez de escanear em alta resolução.`);
        continue;
      }
      novos.push({ id: crypto.randomUUID(), arquivo, previa: arquivo.type.startsWith("image/") && arquivo.type !== "image/heic" ? URL.createObjectURL(arquivo) : undefined });
    }
    setAnexos((a) => [...a, ...novos].slice(0, 5));
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    if (!tipoId) return setErro("Escolha o tipo de documento.");
    if (!anexos.length) return setErro("Anexe uma foto ou o PDF do documento.");
    const dados = new FormData(e.currentTarget);
    dados.delete("arquivo-camera");
    dados.delete("arquivo-galeria");
    anexos.forEach((a) => dados.append("arquivos", a.arquivo));
    if (correcao) dados.set("corrigir", correcao.id);
    setEnviando(true);
    try {
      const r = await fetch("/api/envios", { method: "POST", body: dados });
      const corpo = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(corpo.erro ?? "Não foi possível enviar agora. Tente de novo em alguns minutos.");
      router.push(`/aprendiz/comprovante/${corpo.id}?novo=1`);
    } catch (err) {
      setErro((err as Error).message);
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="mt-6 space-y-8" noValidate>
      <fieldset>
        <legend className="rotulo text-lg">Que documento é?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {tipos.map((t) => (
            <label key={t.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-azul ${tipoId === t.id ? "border-azul ring-2 ring-azul/25" : "border-linha"}`}>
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
        <p className="ajuda mb-3">Foto nítida, com o documento inteiro aparecendo. Até 5 arquivos (frente, verso…).</p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => camera.current?.click()} className="botao-secundario">Tirar foto</button>
          <button type="button" onClick={() => galeria.current?.click()} className="botao-secundario">Escolher arquivo</button>
        </div>
        <input ref={camera} name="arquivo-camera" type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={(e) => { adicionar(e.target.files); e.target.value = ""; }} />
        <input ref={galeria} name="arquivo-galeria" type="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" multiple className="sr-only" tabIndex={-1} onChange={(e) => { adicionar(e.target.files); e.target.value = ""; }} />
        {anexos.length > 0 && (
          <ul className="mt-4 space-y-2">
            {anexos.map((a) => (
              <li key={a.id} className="flex items-center gap-3 rounded-xl border border-linha bg-white p-2 pr-3">
                {a.previa ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.previa} alt="" className="size-14 rounded-lg object-cover" />
                ) : (
                  <span className="grid size-14 place-items-center rounded-lg bg-azul-claro text-sm font-bold text-marinho">{a.arquivo.type === "application/pdf" ? "PDF" : "Foto"}</span>
                )}
                <span className="min-w-0 flex-1 truncate text-sm">{a.arquivo.name}<br /><span className="text-suave">{(a.arquivo.size / 1024).toFixed(0)} KB</span></span>
                <button type="button" onClick={() => setAnexos((l) => l.filter((x) => x.id !== a.id))} className="text-sm font-bold text-erro underline underline-offset-2">Remover</button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <div>
        <label htmlFor="observacao" className="rotulo">Quer avisar algo à secretaria? <span className="font-normal text-suave">(opcional)</span></label>
        <textarea id="observacao" name="observacao" maxLength={500} rows={3} defaultValue={correcao?.observacao ?? ""} className="campo py-3" />
      </div>

      <label className="flex items-start gap-3">
        <input type="checkbox" name="ciencia" required className="mt-1 size-5 accent-azul" />
        <span className="text-sm">
          Confirmo que o documento é meu e verdadeiro. Sei que ele será visto só pela secretaria do programa, para registrar minha ausência no curso e na empresa.
        </span>
      </label>

      {erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro">{erro}</p>}

      <button type="submit" disabled={enviando} className="botao-primario w-full min-h-14 text-lg">
        {enviando ? "Enviando…" : correcao ? "Reenviar para a secretaria" : "Enviar para a secretaria"}
      </button>
    </form>
  );
}
