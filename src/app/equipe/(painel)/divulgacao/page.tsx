import type { Metadata } from "next";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { Logo } from "@/components/Logo";
import { exigirEquipe } from "@/lib/sessao";
import { CopiarMensagem, Imprimir } from "./Acoes";

export const metadata: Metadata = { title: "Divulgação" };

/** Endereço público do site: APP_URL em produção; sem ela, o endereço que está sendo usado agora. */
async function enderecoDoSite() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export default async function Divulgacao() {
  await exigirEquipe();
  const site = await enderecoDoSite();
  const qr = await QRCode.toString(site, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#003262", light: "#0000" } });
  const curto = site.replace(/^https?:\/\//, "");
  const mensagem = [
    "*Atestados do Jovem Aprendiz agora pelo celular* 📄",
    "",
    "Faltou no curso ou na empresa? Mande o atestado direto para a secretaria:",
    site,
    "",
    "1. Entre com seu CPF e sua data de nascimento",
    "2. Escolha o tipo de documento e as datas",
    "3. Tire uma foto nítida ou anexe o PDF",
    "",
    "⏰ Prazo: até 48 horas depois da data do atestado.",
    "Você recebe um número de protocolo na hora. Guarde esse número.",
    "",
    "Não precisa mais entregar o atestado para o professor ou educador.",
  ].join("\n");

  return (
    <main>
      <div className="print:hidden">
        <h1 className="text-3xl font-extrabold">Divulgação</h1>
        <p className="mt-1 max-w-2xl text-suave">
          Cartaz para imprimir e colar nas salas, e mensagem pronta para os grupos das turmas. O QR code leva para {curto}.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Imprimir />
        </div>
      </div>

      {/* Cartaz A4 */}
      <article className="mx-auto mt-6 flex aspect-[210/297] w-full max-w-[680px] flex-col rounded-2xl bg-white p-[6%] shadow-[0_1px_0_#d6e0eb,0_18px_40px_-24px_rgba(0,50,98,.45)] print:mt-0 print:h-[273mm] print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <Logo largura={150} />
        <h2 className="mt-[7%] text-[2.6rem] font-extrabold leading-[1.05] text-marinho sm:text-5xl print:text-[50pt]!">
          Faltou? Mande seu atestado pelo celular.
        </h2>
        <p className="mt-4 text-xl text-tinta print:text-[19pt]!">Direto para a secretaria do Jovem Aprendiz. Leva dois minutos.</p>

        <div className="mt-[5%] rounded-2xl bg-marinho px-6 py-4 text-white print:px-8 print:py-6 print:text-[17pt]!">
          <p className="text-2xl font-extrabold print:text-[30pt]!">Prazo: até 48 horas</p>
          <p className="text-white/85">depois da data do atestado. Fora do prazo? Mande mesmo assim.</p>
        </div>

        <div className="mt-auto grid grid-cols-[1fr_auto] items-end gap-6 pt-6">
          <ol className="space-y-3 text-lg print:space-y-5 print:text-[18pt]!">
            {["Entre com CPF e data de nascimento", "Escolha o tipo e as datas", "Tire uma foto nítida ou anexe o PDF", "Guarde o número do protocolo"].map((t, i) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-azul font-titulo font-bold text-white print:size-12">{i + 1}</span>
                <span className="font-bold text-marinho">{t}</span>
              </li>
            ))}
          </ol>
          <div className="text-center">
            <div className="size-40 rounded-xl border-4 border-azul-claro p-2 sm:size-48 print:size-[68mm]!" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="mt-2 font-bold text-marinho print:text-[15pt]">Aponte a câmera</p>
          </div>
        </div>
        <p className="mt-5 border-t border-linha pt-3 text-center text-lg font-bold text-azul print:text-[20pt]!">{curto}</p>
        <p className="mt-1 text-center text-sm text-suave print:text-[11pt]">Seus documentos vão direto para a secretaria do programa. Não precisa mais entregar ao professor.</p>
      </article>

      <section className="mt-10 max-w-2xl print:hidden">
        <h2 className="text-xl font-bold">Mensagem para o WhatsApp das turmas</h2>
        <pre className="mt-3 whitespace-pre-wrap rounded-2xl border border-linha bg-white p-4 font-sans text-sm">{mensagem}</pre>
        <CopiarMensagem texto={mensagem} />
      </section>
    </main>
  );
}
