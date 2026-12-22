"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const MINIMO_MS = 60_000;

/** Quem volta para esta aba depois de um minuto vê a lista em dia, sem precisar recarregar. */
export function AtualizarSozinho() {
  const router = useRouter();
  const ultima = useRef(0);
  useEffect(() => {
    ultima.current = Date.now();
    const olhar = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine || document.querySelector("dialog[open]") || Date.now() - ultima.current < MINIMO_MS) return;
      ultima.current = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", olhar);
    window.addEventListener("focus", olhar);
    return () => { document.removeEventListener("visibilitychange", olhar); window.removeEventListener("focus", olhar); };
  }, [router]);
  return null;
}
