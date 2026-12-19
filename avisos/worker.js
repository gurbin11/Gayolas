// Buzón de avisos de la app de Gayolas (Cloudflare Worker).
//
// Guarda la «dirección» de cada móvil que activa los avisos (su suscripción Web Push) con los tipos de aviso que
// quiere, y los envía cuando se lo pide el robot de GitHub (las actualizaciones automáticas de la liga municipal y de
// la Federación). Los avisos se cifran para cada móvil y se firman con la clave VAPID, que solo está aquí (secreto
// VAPID_JWK, se crea al desplegar). El robot se identifica con el token OIDC que GitHub da a sus ejecuciones: no hay
// ninguna contraseña compartida.
//
//   GET  /clave       → { clave }: clave pública VAPID (la app la necesita para suscribirse)
//   POST /suscribir   { sub, tipos }   → guarda (o actualiza) un móvil; sin tipos, lo borra
//   POST /baja        { endpoint }     → borra un móvil
//   POST /prueba      { endpoint }     → manda un aviso de prueba a ese móvil (si está guardado)
//   POST /enviar      { aviso, cursor } (solo el robot de GitHub) → manda un aviso a los móviles que lo quieren,
//                     de 40 en 40: si devuelve «cursor», hay que volver a llamar con él.
// Además, cada 10 minutos (cron de wrangler.toml) pide a GitHub que compruebe la Federación (workflow
// federacion.yml, modo «cada-10»): los horarios propios de GitHub se retrasan mucho. Necesita el secreto GH_DISPATCH
// (token de GitHub con permiso «Actions: escribir» solo en este repositorio); sin él no hace nada.
//
// Variables (wrangler.toml): REPO (dueño/repositorio de GitHub), ORIGENES (webs desde las que se puede suscribir,
// separadas por comas). KV: SUS (las suscripciones, «s:<huella>», y los avisos ya enviados, «h:<id>»).
// LIMITE (límite de peticiones de Cloudflare): /suscribir, /baja y /prueba, como mucho 12 por minuto desde una misma
// dirección IP, para que nadie llene el buzón de móviles falsos ni gaste su cupo diario.

export const TIPOS = ["res_gay", "cambio_gay", "res_cha", "horario_cha", "res_fed"];
const AUDIENCIA = "gayolas-avisos";
const OIDC_ISS = "https://token.actions.githubusercontent.com";
const POR_LLAMADA = 40;            // móviles por llamada a /enviar (el plan gratuito deja 50 peticiones por llamada)
const TTL_AVISO = 24 * 3600;       // si el móvil está apagado, el aviso se guarda un día como mucho
const HOSTS_PUSH = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|[a-z0-9.-]*\.push\.apple\.com|[a-z0-9.-]*\.notify\.windows\.com)$/;

/* ---------- Utilidades ---------- */
const te = new TextEncoder();
export const b64u = buf => {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const deB64u = s => {
  const t = String(s).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "===".slice((t.length + 3) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};
const unir = (...partes) => {
  const out = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) { out.set(p, i); i += p.length; }
  return out;
};
async function huella(texto) {
  return b64u(await crypto.subtle.digest("SHA-256", te.encode(texto))).slice(0, 32);
}

/* ---------- Web Push: cifrado (RFC 8291, aes128gcm) y firma VAPID (RFC 8292) ---------- */
async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8));
}
/** Cifra el mensaje para un móvil (sus claves p256dh y auth). Devuelve el cuerpo listo para enviar. */
export async function cifrar(texto, p256dh, auth) {
  const uaPub = deB64u(p256dh), secreto = deB64u(auth);
  const ua = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const efimera = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", efimera.publicKey));
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: ua }, efimera.privateKey, 256));
  const ikm = await hkdf(secreto, compartido, unir(te.encode("WebPush: info\0"), uaPub, asPub), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(sal, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const clave = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, clave, unir(te.encode(texto), new Uint8Array([2]))));
  const cab = new Uint8Array(21);
  cab.set(sal, 0);
  new DataView(cab.buffer).setUint32(16, 4096);
  cab[20] = asPub.length;
  return unir(cab, asPub, cifrado);
}
let vapidCache = null;
async function vapid(env) {
  if (vapidCache && vapidCache.jwk === env.VAPID_JWK) return vapidCache;
  if (!env.VAPID_JWK) throw new Error("Falta la clave VAPID (secreto VAPID_JWK)");
  const jwk = JSON.parse(env.VAPID_JWK);
  const privada = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d, ext: true },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const publica = b64u(unir(new Uint8Array([4]), deB64u(jwk.x), deB64u(jwk.y)));
  vapidCache = { jwk: env.VAPID_JWK, privada, publica, firmas: new Map() };
  return vapidCache;
}
/** Cabecera Authorization VAPID para el servicio de avisos del móvil (Google, Apple, Mozilla…). Se reutiliza 1 hora. */
async function cabeceraVapid(env, endpoint) {
  const v = await vapid(env), aud = new URL(endpoint).origin, ahora = Math.floor(Date.now() / 1000);
  const hecha = v.firmas.get(aud);
  if (hecha && hecha.hasta > ahora + 3600) return hecha.cab;
  const exp = ahora + 12 * 3600;
  const datos = `${b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })))}.${b64u(te.encode(JSON.stringify({ aud, exp, sub: env.CONTACTO || "https://gurbin11.github.io/Gayolas/app.html" })))}`;
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, v.privada, te.encode(datos));
  const cab = `vapid t=${datos}.${b64u(firma)}, k=${v.publica}`;
  v.firmas.set(aud, { cab, hasta: exp });
  return cab;
}
/** Manda un aviso a un móvil. Devuelve el código HTTP del servicio de avisos (201 = enviado; 404/410 = ya no existe). */
export async function enviarPush(env, sub, mensaje, opc = {}) {
  const cuerpo = await cifrar(JSON.stringify(mensaje), sub.keys.p256dh, sub.keys.auth);
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await cabeceraVapid(env, sub.endpoint), "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream", TTL: String(opc.ttl ?? TTL_AVISO), Urgency: opc.urgencia || "normal",
    },
    body: cuerpo,
  });
  return r.status;
}

/* ---------- El robot de GitHub: token OIDC de la ejecución (RS256) ---------- */
let jwksCache = { url: "", hasta: 0, claves: [] };
async function clavesGithub(env, forzar = false) {
  const url = env.OIDC_JWKS || `${OIDC_ISS}/.well-known/jwks`;
  if (!forzar && jwksCache.url === url && jwksCache.hasta > Date.now()) return jwksCache.claves;
  const r = await fetch(url);
  if (!r.ok) throw new Error("No se pudieron leer las claves de GitHub");
  jwksCache = { url, hasta: Date.now() + 3600e3, claves: (await r.json()).keys || [] };
  return jwksCache.claves;
}
/** Comprueba que quien llama es una ejecución de GitHub Actions de este repositorio. Devuelve el motivo si no lo es. */
export async function comprobarRobot(req, env) {
  const m = /^Bearer\s+([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(req.headers.get("Authorization") || "");
  if (!m) return "falta el token";
  let cab, d;
  try { cab = JSON.parse(new TextDecoder().decode(deB64u(m[1]))); d = JSON.parse(new TextDecoder().decode(deB64u(m[2]))); }
  catch (e) { return "token ilegible"; }
  if (cab.alg !== "RS256") return "algoritmo no válido";
  let jwk = (await clavesGithub(env)).find(k => k.kid === cab.kid);
  if (!jwk) jwk = (await clavesGithub(env, true)).find(k => k.kid === cab.kid);
  if (!jwk) return "clave desconocida";
  const clave = await crypto.subtle.importKey("jwk", { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", clave, deB64u(m[3]), te.encode(`${m[1]}.${m[2]}`));
  if (!ok) return "firma no válida";
  const ahora = Date.now() / 1000;
  if (d.iss !== (env.OIDC_ISS || OIDC_ISS)) return "emisor no válido";
  if (d.aud !== AUDIENCIA) return "audiencia no válida";
  if (!(d.exp > ahora) || (d.nbf && d.nbf > ahora + 60)) return "token caducado";
  if (d.repository !== env.REPO) return "otro repositorio";
  return null;
}

/* ---------- Suscripciones (KV) ---------- */
function validarSub(sub, env) {
  if (!sub || typeof sub.endpoint !== "string" || sub.endpoint.length > 1000 || !sub.keys) return "suscripción incompleta";
  const { p256dh, auth } = sub.keys;
  try {
    if (typeof p256dh !== "string" || typeof auth !== "string" || deB64u(p256dh).length !== 65 || deB64u(auth).length !== 16) return "claves no válidas";
  } catch (e) { return "claves no válidas"; }
  let u;
  try { u = new URL(sub.endpoint); } catch (e) { return "dirección no válida"; }
  const local = env.PRUEBAS === "1" && u.protocol === "http:" && u.hostname === "127.0.0.1";
  if (!local && (u.protocol !== "https:" || !HOSTS_PUSH.test(u.hostname))) return "servicio de avisos desconocido";
  return null;
}
const claveSub = endpoint => huella(endpoint).then(h => "s:" + h);

/** ¿Ha hecho demasiadas peticiones esta dirección IP en el último minuto? (sin el límite configurado, nunca) */
async function frenar(req, env) {
  if (!env.LIMITE) return false;
  const ip = req.headers.get("CF-Connecting-IP") || "desconocida";
  try { return !(await env.LIMITE.limit({ key: "movil:" + ip })).success; }
  catch (e) { return false; }   // si el límite falla, se deja pasar: el buzón sigue funcionando
}

/* ---------- Respuestas ---------- */
function cors(req, env) {
  const origen = req.headers.get("Origin") || "";
  const ok = (env.ORIGENES || "").split(",").map(s => s.trim()).filter(Boolean).includes(origen);
  return ok ? { "Access-Control-Allow-Origin": origen, "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" } : { Vary: "Origin" };
}
const json = (datos, estado = 200, extra = {}) => new Response(JSON.stringify(datos), {
  status: estado, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });
async function leerJson(req) {
  const t = await req.text();
  if (t.length > 8000) throw new Error("demasiado largo");
  return JSON.parse(t || "{}");
}

/* ---------- Envío de un aviso a los móviles que lo quieren ---------- */
function validarAviso(a) {
  if (!a || typeof a.id !== "string" || !a.id || a.id.length > 200) return "aviso sin id";
  if (!Array.isArray(a.tipos) || !a.tipos.length || a.tipos.some(t => !TIPOS.includes(t))) return "tipos no válidos";
  if (typeof a.titulo !== "string" || !a.titulo || typeof a.cuerpo !== "string") return "aviso sin texto";
  return null;
}
async function enviarAviso(env, aviso, cursor) {
  const marca = "h:" + await huella(aviso.id);
  if (!cursor && await env.SUS.get(marca)) return { repetido: true, enviados: 0, fallidos: 0, borrados: 0, cursor: null };
  const lista = await env.SUS.list({ prefix: "s:", limit: POR_LLAMADA, cursor: cursor || undefined });
  const mensaje = { t: aviso.titulo.slice(0, 120), b: aviso.cuerpo.slice(0, 400), tag: aviso.tag || aviso.id.slice(0, 60), url: aviso.url || "./app.html" };
  let enviados = 0, fallidos = 0, borrados = 0;
  const quieren = lista.keys.filter(k => (k.metadata && k.metadata.t || []).some(t => aviso.tipos.includes(t)));
  await Promise.all(quieren.map(async k => {
    try {
      const sub = await env.SUS.get(k.name, "json");
      if (!sub) return;
      const st = await enviarPush(env, sub, mensaje);
      if (st === 404 || st === 410) { await env.SUS.delete(k.name); borrados++; }
      else if (st >= 200 && st < 300) enviados++;
      else fallidos++;
    } catch (e) { fallidos++; }
  }));
  const siguiente = lista.list_complete ? null : lista.cursor;
  if (!siguiente) await env.SUS.put(marca, "1", { expirationTtl: 30 * 24 * 3600 });
  return { repetido: false, enviados, fallidos, borrados, cursor: siguiente };
}

/* ---------- Cada 10 minutos: comprobar la Federación ---------- */
export async function lanzarFederacion(env) {
  if (!env.GH_DISPATCH) return "sin token";
  const r = await fetch(`${env.GITHUB_API || "https://api.github.com"}/repos/${env.REPO}/actions/workflows/federacion.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GH_DISPATCH}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "gayolas-avisos", "Content-Type": "application/json" },
    body: JSON.stringify({ ref: "main", inputs: { modo: "cada-10" } }),
  });
  if (r.status !== 204) console.log("GitHub no lanzó la Federación:", r.status, (await r.text()).slice(0, 300));
  return r.status;
}

/* ---------- Peticiones ---------- */
export default {
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(lanzarFederacion(env));
  },
  async fetch(req, env) {
    const url = new URL(req.url), c = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: c });
    try {
      if (req.method === "GET" && url.pathname === "/clave") return json({ clave: (await vapid(env)).publica }, 200, c);
      if (req.method !== "POST") return json({ error: "no existe" }, 404, c);

      if (url.pathname === "/enviar") {
        const motivo = await comprobarRobot(req, env);
        if (motivo) return json({ error: "no autorizado: " + motivo }, 401);
        const { aviso, cursor } = await leerJson(req);
        const mal = validarAviso(aviso);
        if (mal) return json({ error: mal }, 400);
        return json(await enviarAviso(env, aviso, cursor));
      }

      // Lo demás lo pide la app desde el móvil: solo desde sus webs
      if (!c["Access-Control-Allow-Origin"]) return json({ error: "origen no permitido" }, 403);
      if (await frenar(req, env)) return json({ error: "demasiadas peticiones: espera un minuto" }, 429, { ...c, "Retry-After": "60" });
      const datos = await leerJson(req);
      if (url.pathname === "/suscribir") {
        const mal = validarSub(datos.sub, env);
        if (mal) return json({ error: mal }, 400, c);
        const tipos = [...new Set((Array.isArray(datos.tipos) ? datos.tipos : []).filter(t => TIPOS.includes(t)))];
        const k = await claveSub(datos.sub.endpoint);
        if (!tipos.length) { await env.SUS.delete(k); return json({ ok: true, tipos }, 200, c); }
        const sub = { endpoint: datos.sub.endpoint, keys: { p256dh: datos.sub.keys.p256dh, auth: datos.sub.keys.auth } };
        await env.SUS.put(k, JSON.stringify(sub), { metadata: { t: tipos, f: new Date().toISOString().slice(0, 10) } });
        return json({ ok: true, tipos }, 200, c);
      }
      if (url.pathname === "/baja") {
        if (typeof datos.endpoint !== "string") return json({ error: "falta el móvil" }, 400, c);
        await env.SUS.delete(await claveSub(datos.endpoint));
        return json({ ok: true }, 200, c);
      }
      if (url.pathname === "/prueba") {
        if (typeof datos.endpoint !== "string") return json({ error: "falta el móvil" }, 400, c);
        const k = await claveSub(datos.endpoint);
        const { value: sub, metadata } = await env.SUS.getWithMetadata(k, "json");
        if (!sub) return json({ error: "este móvil no tiene los avisos activados" }, 404, c);
        const freno = "p:" + k.slice(2);
        if (await env.SUS.get(freno)) return json({ error: "espera un minuto para otra prueba" }, 429, c);
        await env.SUS.put(freno, "1", { expirationTtl: 60 });
        // Un ejemplo de cada liga que ha elegido: así se ve cómo se distinguen
        const tipos = (metadata && metadata.t) || [];
        const ejemplos = [
          ...(tipos.some(t => ["res_gay", "cambio_gay"].includes(t)) ? [{ t: "Avisos de la liga de Gayolas", b: "Así te llegarán los de Gayolas (resultados y cambios de horario).", tag: "prueba", url: "./app.html?ctx=mun" }] : []),
          ...(tipos.some(t => ["res_cha", "horario_cha", "res_fed"].includes(t)) ? [{ t: "Avisos de la Federación", b: "Y así los del Chamberí y la Federación, con su escudo.", tag: "prueba-fed", url: "./app.html?ctx=fed" }] : []),
        ];
        let st = 0;
        for (const m of ejemplos) {
          st = await enviarPush(env, sub, m, { ttl: 600, urgencia: "high" });
          if (st === 404 || st === 410) { await env.SUS.delete(k); return json({ error: "el móvil ya no acepta avisos: vuelve a activarlos" }, 410, c); }
        }
        return json({ ok: st >= 200 && st < 300, estado: st, enviados: ejemplos.length }, 200, c);
      }
      return json({ error: "no existe" }, 404, c);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500, c);
    }
  },
};
