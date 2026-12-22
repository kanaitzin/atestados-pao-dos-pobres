"use client";
import { useAcao } from "@/components/useAcao";
import { salvarMembro } from "../../actions";

export type ValoresMembro = { id: string; nome: string; email: string; papel: string; ativo: boolean; tem_senha: boolean; assina_como: string | null };

export function FormMembro({ valores: v, google, souEu }: { valores: ValoresMembro | null; google: boolean; souEu: boolean }) {
  const [estado, aoEnviar, salvando] = useAcao(salvarMembro, {});
  return (
    <form onSubmit={aoEnviar} className="mt-6 space-y-4 cartao p-5">
      <input type="hidden" name="id" value={v?.id ?? ""} />
      <div>
        <label htmlFor="nome" className="rotulo">Nome</label>
        <input id="nome" name="nome" required defaultValue={v?.nome} className="campo" />
      </div>
      <div>
        <label htmlFor="email" className="rotulo">E-mail {google && "institucional"}</label>
        <input id="email" name="email" type="email" required defaultValue={v?.email} className="campo" />
        {google && <p className="ajuda">É com esse e-mail que a pessoa entra pelo botão “Entrar com Google”.</p>}
      </div>
      <fieldset>
        <legend className="rotulo">Papel</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[["secretaria", "Secretaria", "Triagem, envio às empresas e cadastros"], ["admin", "Administradora", "Tudo isso, mais equipe, auditoria e retenção"]].map(([valor, rotulo, ajuda]) => (
            <label key={valor} className="flex cursor-pointer gap-3 rounded-xl border border-linha p-3 has-checked:border-azul has-checked:ring-2 has-checked:ring-azul/25">
              <input type="radio" name="papel" value={valor} defaultChecked={(v?.papel ?? "secretaria") === valor} disabled={souEu && valor === "secretaria"} className="mt-1 size-4 accent-azul" />
              <span><span className="block font-bold text-marinho">{rotulo}</span><span className="text-sm text-suave">{ajuda}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="assina_como" className="rotulo">Assina declarações como <span className="font-normal text-suave">(vazio: não assina)</span></label>
        <input id="assina_como" name="assina_como" maxLength={60} defaultValue={v?.assina_como ?? ""} placeholder="Ex.: Coordenadora da Aprendizagem" className="campo" />
        <p className="ajuda">O cargo que sai na folha, embaixo do nome. Preencha só para quem pode assinar pela Fundação: a pessoa assina com o próprio login.</p>
      </div>
      <div>
        <label htmlFor="senha" className="rotulo">
          {v ? "Nova senha" : "Senha"} <span className="font-normal text-suave">{v ? "(deixe vazio para manter)" : google ? "(opcional: sem senha, entra só pelo Google)" : ""}</span>
        </label>
        <input id="senha" name="senha" type="password" autoComplete="new-password" minLength={10} className="campo" />
        <p className="ajuda">Pelo menos 10 caracteres. Combine a senha pessoalmente, nunca por e-mail ou WhatsApp.</p>
        {v?.tem_senha && google && (
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" name="sem_senha" className="size-4 accent-azul" /> Remover a senha (passa a entrar só pelo Google)
          </label>
        )}
      </div>
      {v && (
        <label className="flex items-center gap-2">
          <input type="checkbox" name="ativo" defaultChecked={v.ativo} disabled={souEu} className="size-5 accent-azul" />
          Tem acesso à área da secretaria
          {souEu && <input type="hidden" name="ativo" value="on" />}
        </label>
      )}
      {souEu && <input type="hidden" name="papel" value="admin" />}
      {estado.erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
      <button disabled={salvando} className="botao-primario">{salvando ? "Salvando…" : v ? "Salvar" : "Adicionar à equipe"}</button>
    </form>
  );
}
