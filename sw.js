// App instalable de Gayolas: permite abrirla aunque no haya conexión.
// Siempre intenta primero la versión de la web (con los datos al día). Si no hay red, o tarda más de
// unos segundos, abre la última que se guardó en el móvil (y sigue bajando la nueva para la próxima vez).
// Además enseña los avisos que manda el buzón de avisos (Ajustes › Avisos; ver avisos/worker.js).
const CACHE = "gayolas-v2";
const BASICOS = ["./app.html", "./manifest.webmanifest", "./iconos/gayolas-192.png", "./iconos/gayolas-512.png"];
const ESPERA = 6000;   // milisegundos que se espera a la red antes de abrir la versión guardada

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASICOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  // Se borran las versiones viejas de la app guardada (no la caché de los avisos, «gayolas-avisos»)
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("gayolas-v") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const r = e.request;
  // Solo lo de esta web; lo demás (GitHub, el tiempo…) va directo a la red, sin pasar por aquí
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  const url = new URL(r.url); url.search = ""; url.hash = "";
  const red = fetch(url.href, { cache: "no-store" }).then(resp => {
    if (resp.ok) { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(url.href, copia)); }
    return resp;
  });
  const guardada = () => caches.match(url.href).then(m => m || (r.mode === "navigate" ? caches.match("./app.html") : undefined));
  e.respondWith(new Promise(resolve => {
    let hecho = false;
    const dar = x => { if (!hecho && x) { hecho = true; resolve(x); } };
    const t = setTimeout(() => guardada().then(dar), ESPERA);
    red.then(resp => { clearTimeout(t); dar(resp); })
      .catch(() => { clearTimeout(t); guardada().then(m => dar(m || Response.error())); });
  }));
  e.waitUntil(red.then(() => {}, () => {}));
});

/* ---------- Avisos al móvil (notificaciones) ---------- */
// Cada aviso llega cifrado del buzón: { t: título, b: texto, tag: los del mismo partido se sustituyen, url: qué abrir }.
// Los de la Federación (abren ?ctx=fed) llevan el escudo del Chamberí a la derecha; los de la liga de Gayolas, ninguno:
// ya sale el de la app a la izquierda.
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { b: e.data ? e.data.text() : "" }; }
  const fed = /[?&]ctx=fed\b/.test(d.url || "");
  e.waitUntil(self.registration.showNotification(d.t || "Gayolas", {
    body: d.b || "", tag: d.tag || undefined, renotify: !!d.tag, lang: "es",
    ...(fed ? { icon: "iconos/chamberi-192.png" } : {}), badge: "iconos/aviso-badge.png", data: { url: d.url || "./app.html" },
  }));
});
// Al tocarlo: se abre la app (o se trae al frente la que ya estaba abierta) en la liga del aviso
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./app.html", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) {
      try { await c.navigate(url); } catch (x) { /* no se pudo cambiar de página: se trae al frente tal cual */ }
      return c.focus();
    }
    return self.clients.openWindow(url);
  }));
});
// Si el navegador renueva la «dirección» del móvil, se vuelve a apuntar en el buzón con los mismos tipos
const b64aBytes = s => { const t = s.replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(t + "===".slice((t.length + 3) % 4)), c => c.charCodeAt(0)); };
self.addEventListener("pushsubscriptionchange", e => {
  e.waitUntil((async () => {
    const cfg = await (await fetch("avisos.json", { cache: "no-store" })).json();
    const guardado = await (await caches.open("gayolas-avisos")).match("./_avisos_tipos");
    const tipos = guardado ? await guardado.json() : [];
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(cfg.clave) });
    const pedir = (ruta, cuerpo) => fetch(cfg.url.replace(/\/$/, "") + ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    if (e.oldSubscription) await pedir("/baja", { endpoint: e.oldSubscription.endpoint }).catch(() => {});
    if (tipos.length) await pedir("/suscribir", { sub: sub.toJSON(), tipos });
  })().catch(() => { /* la próxima vez que se abra la app lo vuelve a intentar */ }));
});
