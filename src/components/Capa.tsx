import { Coracao } from "./Logo";

/** Fundo colorido no alto das telas públicas: a logo é pintada nele e o cartão da tela entra por cima. */
export function Capa({ className = "h-72" }: { className?: string }) {
  return (
    <div aria-hidden className={`cor-forte absolute inset-x-0 top-0 -z-10 overflow-hidden rounded-b-[2rem] sm:rounded-b-[3rem] ${className}`}>
      <Coracao className="-right-12 -top-6 w-72 opacity-10 sm:right-[6%] sm:w-[26rem]" />
    </div>
  );
}
