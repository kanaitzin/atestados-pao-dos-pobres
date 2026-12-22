// Imita as rotas do Supabase Storage usadas pelo @supabase/supabase-js, com CORS como o gateway do Supabase.
import http from "node:http";
import { randomUUID } from "node:crypto";

const objetos = new Map(); // "bucket/caminho" -> { bytes, tipo }
const tokens = new Map();  // token -> "bucket/caminho"
const log = [];
const buckets = new Map(); // id -> opções de criação
const ler = (req) => new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });
const json = (res, status, corpo) => { res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" }); res.end(JSON.stringify(corpo)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:3300");
  const p = decodeURIComponent(url.pathname);
  log.push(`${req.method} ${p}`);
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
      "access-control-allow-headers": req.headers["access-control-request-headers"] || "*",
      "access-control-max-age": "3600",
    });
    return res.end();
  }
  if (p === "/_log") return json(res, 200, { log, objetos: [...objetos.keys()], buckets: Object.fromEntries(buckets) });
  // Teste da limpeza: uma exportação vencida (31 min) e uma recente
  if (p === "/_exportacoes-de-teste") {
    for (const [nome, min] of [["vencida.bin", 31], ["recente.bin", 5]])
      objetos.set(`exportacoes/${nome}`, { bytes: Buffer.from("teste"), criado: new Date(Date.now() - min * 60_000).toISOString() });
    return json(res, 200, {});
  }
  const servico = req.headers.authorization === "Bearer chave-servico-teste";
  let m;
  // Buckets: começa sem nenhum, para testar a criação automática do site de demonstração
  if (p.startsWith("/storage/v1/bucket") && !servico) return json(res, 403, { message: "sem chave de serviço" });
  if (req.method === "GET" && (m = p.match(/^\/storage\/v1\/bucket\/([^/]+)$/))) {
    if (!buckets.has(m[1])) return json(res, 404, { statusCode: "404", error: "Bucket not found", message: "Bucket not found" });
    return json(res, 200, buckets.get(m[1]));
  }
  if (req.method === "POST" && p === "/storage/v1/bucket") {
    const b = JSON.parse((await ler(req)).toString() || "{}");
    buckets.set(b.name ?? b.id, b);
    return json(res, 200, { name: b.name ?? b.id });
  }
  // criar URL assinada de envio (servidor, com a chave de serviço)
  if (req.method === "POST" && (m = p.match(/^\/storage\/v1\/object\/upload\/sign\/([^/]+)\/(.+)$/))) {
    if (!servico) return json(res, 401, { message: "sem autorização" });
    const token = randomUUID();
    tokens.set(token, `${m[1]}/${m[2]}`);
    return json(res, 200, { url: `/object/upload/sign/${m[1]}/${m[2]}?token=${token}` });
  }
  // envio pelo navegador para a URL assinada (sem chave, só o token)
  if (req.method === "PUT" && (m = p.match(/^\/storage\/v1\/object\/upload\/sign\/([^/]+)\/(.+)$/))) {
    const alvo = tokens.get(url.searchParams.get("token") ?? "");
    if (alvo !== `${m[1]}/${m[2]}`) return json(res, 400, { message: "token inválido" });
    if (objetos.has(alvo) && req.headers["x-upsert"] !== "true") return json(res, 409, { message: "já existe" });
    tokens.delete(url.searchParams.get("token"));
    objetos.set(alvo, { bytes: await ler(req), tipo: req.headers["content-type"] });
    return json(res, 200, { Key: alvo });
  }
  // link assinado de download (exportações grandes): o servidor pede, o navegador baixa.
  // O cabeçalho imita o do Supabase (filename sem acentos e filename* com o nome certo).
  if (req.method === "POST" && (m = p.match(/^\/storage\/v1\/object\/sign\/([^/]+)\/(.+)$/))) {
    if (!servico) return json(res, 401, { message: "sem autorização" });
    if (!objetos.has(`${m[1]}/${m[2]}`)) return json(res, 404, { message: "Object not found" });
    const token = randomUUID();
    tokens.set(token, `${m[1]}/${m[2]}`);
    return json(res, 200, { signedURL: `/object/sign/${m[1]}/${m[2]}?token=${token}` });
  }
  if (req.method === "GET" && (m = p.match(/^\/storage\/v1\/object\/sign\/([^/]+)\/(.+)$/))) {
    const alvo = tokens.get(url.searchParams.get("token") ?? "");
    const o = alvo === `${m[1]}/${m[2]}` && objetos.get(alvo);
    if (!o) return json(res, 400, { message: "token inválido" });
    const nome = url.searchParams.get("download");
    res.writeHead(200, { "content-type": o.tipo || "application/octet-stream", ...(nome ? { "content-disposition": `attachment; filename="${nome.replace(/[^\x20-\x7e]|["\\]/gu, "_")}"; filename*=UTF-8''${encodeURIComponent(nome)}` } : {}) });
    return res.end(o.bytes);
  }
  // listar (limpeza das exportações)
  if (req.method === "POST" && (m = p.match(/^\/storage\/v1\/object\/list\/([^/]+)$/))) {
    if (!servico) return json(res, 401, { message: "sem autorização" });
    const lista = [...objetos.entries()].filter(([k]) => k.startsWith(`${m[1]}/`)).map(([k, o]) => ({ name: k.slice(m[1].length + 1), id: k, created_at: o.criado }));
    return json(res, 200, lista);
  }
  // envio pelo servidor
  if (req.method === "POST" && (m = p.match(/^\/storage\/v1\/object\/([^/]+)\/(.+)$/))) {
    if (!servico) return json(res, 401, { message: "sem autorização" });
    // O bucket das exportações começa sem existir: testa a criação automática
    if (m[1] === "exportacoes" && !buckets.has(m[1])) return json(res, 400, { statusCode: "404", error: "Bucket not found", message: "Bucket not found" });
    objetos.set(`${m[1]}/${m[2]}`, { bytes: await ler(req), tipo: req.headers["content-type"], criado: new Date().toISOString() });
    return json(res, 200, { Key: `${m[1]}/${m[2]}`, Id: randomUUID() });
  }
  if (req.method === "GET" && (m = p.match(/^\/storage\/v1\/object\/([^/]+)\/(.+)$/))) {
    if (!servico) return json(res, 401, { message: "sem autorização" });
    const o = objetos.get(`${m[1]}/${m[2]}`);
    if (!o) return json(res, 404, { message: "Object not found" });
    res.writeHead(200, { "content-type": o.tipo || "application/octet-stream" });
    return res.end(o.bytes);
  }
  if (req.method === "DELETE" && (m = p.match(/^\/storage\/v1\/object\/([^/]+)$/))) {
    if (!servico) return json(res, 401, { message: "sem autorização" });
    const { prefixes = [] } = JSON.parse((await ler(req)).toString() || "{}");
    const removidos = prefixes.filter((x) => objetos.delete(`${m[1]}/${x}`));
    return json(res, 200, removidos.map((name) => ({ name })));
  }
  json(res, 404, { message: `rota não imitada: ${req.method} ${p}` });
}).listen(3300, () => console.log("storage falso em 3300"));
