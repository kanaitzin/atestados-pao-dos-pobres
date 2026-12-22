import { ENVIADO_A_EMPRESA, STATUS } from "@/lib/regras";

const TONS = {
  neutro: "bg-neutro-fundo text-neutro",
  ok: "bg-ok-fundo text-ok",
  aviso: "bg-aviso-fundo text-aviso",
  erro: "bg-erro-fundo text-erro",
};

export function Status({ status, retirado }: { status: string; retirado?: boolean }) {
  if (retirado) return <span className="inline-flex rounded-full px-2.5 py-0.5 text-sm font-bold bg-linha/60 text-suave">{ENVIADO_A_EMPRESA}</span>;
  const s = STATUS[status] ?? { rotulo: status, tom: "neutro" as const };
  return <Selo tom={s.tom}>{s.rotulo}</Selo>;
}

export function Selo({ tom, children }: { tom: keyof typeof TONS; children: React.ReactNode }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-bold ${TONS[tom]}`}>{children}</span>;
}

export function Prazo({ noPrazo }: { noPrazo: boolean }) {
  return noPrazo ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-suave"><span aria-hidden className="size-2 rounded-full bg-ok" />No prazo</span>
  ) : (
    <span className="inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-bold bg-aviso-fundo text-aviso">Fora do prazo</span>
  );
}
