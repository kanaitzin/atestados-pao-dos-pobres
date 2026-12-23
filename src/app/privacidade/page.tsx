import type { Metadata } from "next";
import Link from "next/link";
import { Aparencia } from "@/components/Aparencia";
import { Capa } from "@/components/Capa";
import { Logo } from "@/components/Logo";
import { mesesDeRetencao } from "@/lib/retencao";

export const metadata: Metadata = { title: "Privacidade" };

/**
 * Aviso de privacidade para o aprendiz (LGPD, art. 9º).
 * RASCUNHO: os trechos entre colchetes e o texto inteiro precisam ser revisados pelo encarregado de dados (DPO)
 * da Fundação antes de receber atestados de verdade. Descreve só o que o sistema faz hoje.
 */
export default function Privacidade() {
  const meses = mesesDeRetencao();
  return (
    <main className="mx-auto max-w-2xl px-6 pb-10 pt-7">
      <Capa className="h-32" />
      <Aparencia curto="celular" noForte className="absolute right-4 top-3.5 z-20" />
      <Link href="/" aria-label="Voltar para o início" className="na-cor-forte inline-block rounded-lg focus-visible:outline-lat"><Logo largura={120} /></Link>
      <p className="mt-14 text-sm font-bold uppercase tracking-widest text-azul">Seus dados</p>
      <h1 className="mt-2 text-3xl font-extrabold">Como cuidamos dos seus documentos</h1>
      <p className="mt-3 text-suave">
        Este portal recebe atestados e outros documentos de ausência dos aprendizes do Programa Jovem Aprendiz da
        Fundação Pão dos Pobres. Atestado médico é um dado de saúde, e a lei (LGPD) pede cuidado especial com ele.
      </p>

      <div className="mt-8 space-y-7 leading-relaxed [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:text-marinho [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_p]:mt-2">
        <section>
          <h2>Para que usamos</h2>
          <p>Só para registrar e justificar as suas ausências no curso e na empresa onde você faz a aprendizagem, e para
            emitir as suas declarações.</p>
        </section>

        <section>
          <h2>O que guardamos</h2>
          <ul>
            <li>Seu cadastro: nome (e nome social, se houver), CPF, data de nascimento, e-mail, telefone, turma e empresa.</li>
            <li>Os documentos que você envia (foto ou PDF), o tipo, as datas e a situação de cada envio.</li>
            <li>As declarações que você baixa ou que a secretaria faz para você: a data, o que estava escrito nelas e quem assinou.</li>
            <li>Os pedidos que você faz à secretaria, as respostas dela e os documentos que ela mandar.</li>
            <li>Tentativas de entrada com dados errados (CPF e endereço de rede), por até 2 dias, para impedir que alguém tente adivinhar os seus dados.</li>
          </ul>
        </section>

        <section>
          <h2>Quem vê</h2>
          <p>
            Só a equipe da secretaria do programa, com login próprio. Tudo o que ela abre ou baixa fica registrado.
            Quando for preciso justificar a falta, a secretaria repassa o documento à sua empresa.
          </p>
          <p>
            As declarações só vão para quem você entregar. Com o código da folha, a pessoa confere na internet o que está
            escrito nela, menos o CPF. A de faltas mostra os dias, nunca o motivo.
          </p>
          <p>
            Os e-mails que você recebe trazem só o número do protocolo e a situação, nunca o tipo do documento nem
            datas. Não usamos os seus documentos para mais nada e não os vendemos nem compartilhamos com mais ninguém.
          </p>
        </section>

        <section>
          <h2>Por quanto tempo</h2>
          <p>
            {meses
              ? `O arquivo do documento é apagado ${meses} meses depois do fim do afastamento.`
              : "O arquivo do documento é apagado depois do prazo definido pela Fundação [prazo a definir com o encarregado de dados]."}{" "}
            Fica só o registro do envio (protocolo, tipo, datas e situação), que a secretaria precisa para comprovar a
            justificativa da falta.
          </p>
        </section>

        <section>
          <h2>Onde ficam</h2>
          <p>
            Em serviços de nuvem contratados pela Fundação [nomes e país a confirmar no lançamento], com conexão
            protegida (HTTPS) e acesso restrito.
          </p>
        </section>

        <section>
          <h2>Seus direitos</h2>
          <p>
            Você pode pedir para ver, corrigir ou saber como os seus dados são usados. Fale com a secretaria do programa
            ou com o encarregado de dados da Fundação: [nome e e-mail do encarregado].
          </p>
        </section>
      </div>

      <p className="mt-10 text-sm text-suave">Última atualização: [data da versão aprovada].</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/entrar" className="botao-primario">Entrar como aluno</Link>
        <Link href="/" className="botao-secundario">Voltar para o início</Link>
      </div>
    </main>
  );
}
