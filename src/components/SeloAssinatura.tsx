import type { Emitida } from "@/lib/declaracao-servidor";
import { Selo } from "./Status";

export function SeloAssinatura({ d }: { d: Emitida }) {
  if (d.assinatura) return <Selo tom="ok">Assinada</Selo>;
  return d.pedida ? <Selo tom="aviso">Esperando assinatura</Selo> : <Selo tom="neutro">Sem assinatura</Selo>;
}
