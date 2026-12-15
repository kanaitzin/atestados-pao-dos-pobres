// Servidor OIDC falso, só para teste local do "Entrar com Google".
import http from "node:http";
import { createHash, randomUUID } from "node:crypto";
import * as jose from "jose";

const ISS = "http://localhost:3200";
const { publicKey, privateKey } = await jose.generateKeyPair("RS256", { extractable: true });
const jwk = { ...(await jose.exportJWK(publicKey)), kid: "k1", alg: "RS256", use: "sig" };
const codigos = new Map();
let proximo = { email: "admin@exemplo.org", hd: "exemplo.org", verificado: true };

const ler = (req) => new Promise((r) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => r(b)); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, ISS);
  if (url.pathname === "/proximo") {
    proximo = JSON.parse(await ler(req));
    return res.end("ok");
  }
  if (url.pathname === "/auth") {
    const p = url.searchParams;
    const code = randomUUID();
    codigos.set(code, { nonce: p.get("nonce"), desafio: p.get("code_challenge"), cliente: p.get("client_id"), redirect: p.get("redirect_uri"), hdPedido: p.get("hd"), ...proximo });
    const volta = new URL(p.get("redirect_uri"));
    if (proximo.cancelar) volta.searchParams.set("error", "access_denied");
    else volta.searchParams.set("code", code);
    volta.searchParams.set("state", proximo.estadoFalso ?? p.get("state"));
    res.writeHead(302, { location: volta.toString() });
    return res.end();
  }
  if (url.pathname === "/token" && req.method === "POST") {
    const f = new URLSearchParams(await ler(req));
    const c = codigos.get(f.get("code"));
    codigos.delete(f.get("code"));
    const desafio = createHash("sha256").update(f.get("code_verifier") ?? "").digest("base64url");
    if (!c || desafio !== c.desafio || f.get("client_secret") !== "segredo-teste" || f.get("redirect_uri") !== c.redirect) {
      res.writeHead(400, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: "invalid_grant" }));
    }
    const idToken = await new jose.SignJWT({ email: c.email, email_verified: c.verificado, nonce: c.nonce, ...(c.hd ? { hd: c.hd } : {}) })
      .setProtectedHeader({ alg: "RS256", kid: "k1" }).setIssuer(ISS).setAudience(c.cliente).setSubject("123").setIssuedAt().setExpirationTime("5m")
      .sign(privateKey);
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ id_token: idToken, access_token: "x", token_type: "Bearer" }));
  }
  if (url.pathname === "/jwks") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ keys: [jwk] }));
  }
  res.writeHead(404).end();
}).listen(3200, () => console.log("google falso em 3200"));
