export function Aviso({ ok, erro }: { ok?: string; erro?: string }) {
  if (erro) return <p role="alert" className="mb-4 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{erro}</p>;
  if (ok) return <p role="status" className="mb-4 rounded-xl bg-ok-fundo px-4 py-3 font-bold text-ok">{ok}</p>;
  return null;
}
