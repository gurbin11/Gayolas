// App instalable de Gayolas: permite abrirla aunque no haya conexión.
// Siempre intenta primero la versión de la web (con los datos al día). Si no hay red, o tarda más de
// unos segundos, abre la última que se guardó en el móvil (y sigue bajando la nueva para la próxima vez).
const CACHE = "gayolas-v2";
const BASICOS = ["./app.html", "./manifest.webmanifest", "./iconos/gayolas-192.png", "./iconos/gayolas-512.png"];
const ESPERA = 6000;   // milisegundos que se espera a la red antes de abrir la versión guardada

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASICOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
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
