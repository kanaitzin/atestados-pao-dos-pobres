// Imita as rotas do Supabase Storage usadas pelo @supabase/supabase-js, com CORS como o gateway do Supabase.
import http from "node:http";
import { randomUUID } from "node:crypto";

const objetos = new Map(); // "bucket/caminho" -> { bytes, tipo }
const tokens = new Map();  // token -> "bucket/caminho"
const log = [];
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
  if (p === "/_log") return json(res, 200, { log, objetos: [...objetos.keys()] });
  const servico = req.headers.authorization === "Bearer chave-servico-teste";
  let m;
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
  // envio pelo servidor
  if (req.method === "POST" && (m = p.match(/^\/storage\/v1\/object\/([^/]+)\/(.+)$/))) {
    if (!servico) return json(res, 401, { message: "sem autorização" });
    objetos.set(`${m[1]}/${m[2]}`, { bytes: await ler(req), tipo: req.headers["content-type"] });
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
