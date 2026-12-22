"use client";
import { useEffect, useRef, useState } from "react";

const BOTAO = "min-h-9 rounded-lg px-3 font-bold text-marinho hover:bg-azul-claro disabled:opacity-40 disabled:hover:bg-transparent";

/**
 * Foto de um documento, com girar e ampliar. O tamanho é calculado de verdade (e não só esticado por cima
 * da tela), então dá para rolar até qualquer canto da foto ampliada, também depois de girar.
 */
export function Foto({ src, alt, altura = 0.75, children }: { src: string; alt: string; altura?: number; children?: React.ReactNode }) {
  const area = useRef<HTMLDivElement>(null);
  const imagem = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState<{ l: number; a: number } | null>(null);
  const [espaco, setEspaco] = useState<{ l: number; a: number } | null>(null);
  const [giro, setGiro] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const medir = () => area.current && setEspaco({ l: area.current.clientWidth - 16, a: window.innerHeight * altura });
    medir();
    const obs = new ResizeObserver(medir);
    if (area.current) obs.observe(area.current);
    window.addEventListener("resize", medir);
    return () => { obs.disconnect(); window.removeEventListener("resize", medir); };
  }, [altura]);

  const carregou = () => {
    const i = imagem.current;
    if (i?.naturalWidth) setNatural({ l: i.naturalWidth, a: i.naturalHeight });
  };
  // A foto pode terminar de carregar antes de o React ligar o onLoad
  useEffect(carregou, [src]);

  const deitada = giro % 180 !== 0;
  let caixa: { l: number; a: number } | null = null;
  let foto: { l: number; a: number } | null = null;
  if (natural && espaco) {
    const [l, a] = deitada ? [natural.a, natural.l] : [natural.l, natural.a];
    const escala = Math.min(espaco.l / l, espaco.a / a, 1) * zoom;
    caixa = { l: l * escala, a: a * escala };
    foto = { l: natural.l * escala, a: natural.a * escala };
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 border-b border-linha px-3 py-1.5 text-sm">
        {children}
        <span className="ml-auto flex items-center">
          <button type="button" className={BOTAO} onClick={() => setGiro((g) => (g + 90) % 360)}>Girar</button>
          <button type="button" className={BOTAO} aria-label="Diminuir zoom" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>−</button>
          <span className="w-11 text-center tabular-nums text-suave" aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button type="button" className={BOTAO} aria-label="Aumentar zoom" disabled={zoom >= 4} onClick={() => setZoom((z) => Math.min(4, z + 0.5))}>+</button>
        </span>
      </div>
      <div ref={area} tabIndex={0} role="group" aria-label={`${alt}. Use as setas para rolar quando ampliado.`} className="max-h-[80dvh] overflow-auto p-2">
        {falhou ? (
          <p role="alert" className="p-8 text-center text-suave">Não foi possível abrir a foto agora. Feche e abra de novo.</p>
        ) : (
          <div className="relative mx-auto" style={caixa ? { width: caixa.l, height: caixa.a } : { minHeight: "16rem" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imagem} src={src} alt={alt} onLoad={carregou} onError={() => setFalhou(true)}
              className={foto ? "absolute left-1/2 top-1/2 max-w-none" : "mx-auto max-h-[60vh] max-w-full object-contain"}
              style={foto ? { width: foto.l, height: foto.a, transform: `translate(-50%, -50%) rotate(${giro}deg)` } : undefined}
            />
          </div>
        )}
      </div>
    </>
  );
}
