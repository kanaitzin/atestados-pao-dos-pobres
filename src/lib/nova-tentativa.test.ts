import { describe, expect, it, vi } from "vitest";
import { comNovaTentativa } from "./nova-tentativa";

const semVaga = () => Object.assign(new Error("(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15"), { code: "XX000" });

describe("comNovaTentativa", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});

  it("tenta de novo quando faltam vagas no pooler e depois funciona", async () => {
    let n = 0;
    const r = await comNovaTentativa(async () => { if (++n < 3) throw semVaga(); return "ok"; }, 4, 1);
    expect(r).toBe("ok");
    expect(n).toBe(3);
  });

  it("desiste depois do limite de tentativas", async () => {
    let n = 0;
    await expect(comNovaTentativa(async () => { n++; throw semVaga(); }, 4, 1)).rejects.toThrow(/max clients/);
    expect(n).toBe(4);
    n = 0;
    await expect(comNovaTentativa(async () => { n++; throw semVaga(); }, undefined, 1)).rejects.toThrow(/max clients/);
    expect(n).toBe(6); // padrão: 6 tentativas
  });

  it("não repete outros erros (ex.: SQL errado)", async () => {
    let n = 0;
    await expect(comNovaTentativa(async () => { n++; throw new Error('relation "x" does not exist'); }, 4, 1)).rejects.toThrow();
    expect(n).toBe(1);
  });

  it("não repete uma transação que já começou", async () => {
    let n = 0;
    await expect(comNovaTentativa(async (comecou) => { n++; comecou(); throw semVaga(); }, 4, 1)).rejects.toThrow();
    expect(n).toBe(1);
  });

  it("repete erro de tempo esgotado ao conectar", async () => {
    let n = 0;
    const r = await comNovaTentativa(async () => { if (++n < 2) throw Object.assign(new Error("write CONNECT_TIMEOUT host:6543"), { code: "CONNECT_TIMEOUT" }); return 1; }, 4, 1);
    expect(r).toBe(1);
  });
});
