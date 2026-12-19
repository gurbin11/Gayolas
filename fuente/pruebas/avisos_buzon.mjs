// Para las pruebas: el buzón de avisos (avisos/worker.js) en un servidor local, con un KV en memoria.
// Uso: node avisos_buzon.mjs <puerto> <url de las claves OIDC de prueba>
import http from "node:http";
import worker from "../../avisos/worker.js";

const [puerto = "8798", jwks = "http://127.0.0.1:8799/jwks"] = process.argv.slice(2);

/** KV en memoria con lo que usa el buzón: get, put (metadata, expirationTtl), delete y list (prefijo, límite, cursor). */
class KV {
  constructor() { this.m = new Map(); }
  async get(k, tipo) {
    const x = this.m.get(k);
    if (!x || (x.caduca && x.caduca < Date.now())) return null;
    return tipo === "json" ? JSON.parse(x.v) : x.v;
  }
  async getWithMetadata(k, tipo) {
    const x = this.m.get(k);
    if (!x || (x.caduca && x.caduca < Date.now())) return { value: null, metadata: null };
    return { value: tipo === "json" ? JSON.parse(x.v) : x.v, metadata: x.meta };
  }
  async put(k, v, o = {}) { this.m.set(k, { v, meta: o.metadata ?? null, caduca: o.expirationTtl ? Date.now() + o.expirationTtl * 1000 : 0 }); }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = "", limit = 1000, cursor } = {}) {
    const todas = [...this.m.keys()].filter(k => k.startsWith(prefix)).sort();
    const desde = cursor ? Number(cursor) : 0, trozo = todas.slice(desde, desde + limit);
    const fin = desde + limit >= todas.length;
    return { keys: trozo.map(name => ({ name, metadata: this.m.get(name).meta })), list_complete: fin, cursor: fin ? undefined : String(desde + limit) };
  }
}

/** Límite de peticiones como el de Cloudflare: «limit» por clave en una ventana de 60 s. */
class Limite {
  constructor(limit) { this.limit_ = limit; this.m = new Map(); }
  async limit({ key }) {
    const ahora = Date.now(), x = this.m.get(key);
    if (!x || ahora - x.desde > 60000) { this.m.set(key, { desde: ahora, n: 1 }); return { success: true }; }
    x.n++;
    return { success: x.n <= this.limit_ };
  }
}

const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
const { x, y, d } = await crypto.subtle.exportKey("jwk", par.privateKey);
const env = {
  SUS: new KV(), VAPID_JWK: JSON.stringify({ x, y, d }), REPO: "gurbin11/Gayolas",
  ORIGENES: "https://gurbin11.github.io,http://127.0.0.1:8765", OIDC_JWKS: jwks, PRUEBAS: "1",
  GH_DISPATCH: "token-de-prueba", LIMITE: new Limite(12), GITHUB_API: jwks.replace(/\/jwks$/, "/gh"),
};

http.createServer(async (req, res) => {
  if (req.url === "/_cron") {  // solo para las pruebas: lo que hace el buzón cada 10 minutos
    const espera = [];
    await worker.scheduled({ cron: "*/10 7-22 * * *" }, env, { waitUntil: p => espera.push(p) });
    const r = await Promise.all(espera);
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify(r));
  }
  if (req.url === "/_kv") {   // solo para las pruebas: lo que hay guardado
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify([...env.SUS.m].map(([k, v]) => [k, v.meta])));
  }
  const trozos = [];
  for await (const t of req) trozos.push(t);
  const cuerpo = Buffer.concat(trozos);
  const r = await worker.fetch(new Request(`http://127.0.0.1:${puerto}${req.url}`, {
    method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : cuerpo }), env);
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(Number(puerto), "127.0.0.1", () => console.log("buzón listo"));
