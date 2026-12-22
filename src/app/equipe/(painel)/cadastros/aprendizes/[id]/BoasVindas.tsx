import { CopiarMensagem } from "@/components/CopiarMensagem";
import { celularParaWhatsApp } from "@/lib/boas-vindas";

/** Aberta logo depois do cadastro; nas outras visitas fica recolhida, para quem veio pela planilha ou perdeu a mensagem. */
export function BoasVindas({ mensagem, telefone, aberta }: { mensagem: string; telefone: string | null; aberta: boolean }) {
  const celular = celularParaWhatsApp(telefone);
  return (
    <details open={aberta} className="mt-6 cartao p-5">
      <summary className="cursor-pointer text-lg font-bold text-marinho">Mensagem de boas-vindas</summary>
      <p className="mt-2 text-suave">Mande para a pessoa saber como entrar. O texto não leva o CPF nem a data de nascimento.</p>
      <pre className="mt-3 whitespace-pre-wrap break-words rounded-xl border border-linha p-4 font-sans text-sm">{mensagem}</pre>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {celular && <a href={`https://wa.me/${celular}?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer" className="botao-primario">Abrir no WhatsApp</a>}
        <CopiarMensagem texto={mensagem} />
      </div>
      {!celular && <p className="mt-3 text-sm text-suave">{telefone ? "O telefone do cadastro não é um celular com DDD." : "Com o celular no cadastro, aparece aqui o botão do WhatsApp."}</p>}
    </details>
  );
}
