/* =====================================================================
   10c. AVISOS AL MÓVIL (notificaciones): Ajustes › Avisos.
   El móvil se apunta en el buzón de avisos (avisos/worker.js, en Cloudflare) con los tipos que elige, y las
   actualizaciones automáticas de GitHub mandan los avisos cuando la web del Ayuntamiento o la de la Federación
   publican algo (herramientas/avisos.py). La dirección del buzón y su clave pública están en avisos.json (lo escribe
   GitHub al preparar el buzón): sin él, Ajustes no enseña «Avisos». En iPhone solo funcionan con la app en la
   pantalla de inicio. Los tipos elegidos se guardan en el móvil (y una copia para sw.js, por si renueva la dirección).
   ===================================================================== */
const TIPOS_AVISO = [
  ["Liga de Gayolas", [
    ["res_gay", "Resultados de la liga", "Cuando se publican los de una jornada (salen todos a la vez)"],
    ["cambio_gay", "Cambios en el próximo partido", "Si cambian el día, la hora o el campo del partido de Gayolas, o se aplaza"]]],
  ["Federación", [
    ["res_cha", "Resultado del Chamberí", "En cuanto se actualiza el de su partido"],
    ["horario_cha", "Horario del Chamberí", "Cuando se publican o cambian el día, la hora o el pabellón de su partido"],
    ["res_fed", "Todos los resultados", "Uno por partido, cuando se actualiza su resultado"]]],
];
const ORDEN_AVISOS = TIPOS_AVISO.flatMap(([, ts]) => ts.map(t => t[0]));
const TIPOS_AVISO_INICIO = ["res_gay", "cambio_gay", "res_cha", "horario_cha"];
const CLAVE_AVISOS = "gayolas-avisos";
const avisosEst = { cfg: undefined, sub: null, ocupado: false, error: "" };

const avisosPosibles = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const esIPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const permisoAvisos = () => (avisosPosibles() ? Notification.permission : "default");
const avisosActivos = () => !!avisosEst.sub && permisoAvisos() === "granted";
function leerAvisosLocal() { try { return JSON.parse(localStorage.getItem(CLAVE_AVISOS)) || {}; } catch (e) { return {}; } }
function guardarAvisosLocal(x) {
  try { localStorage.setItem(CLAVE_AVISOS, JSON.stringify(x)); } catch (e) { /* sin almacenamiento */ }
  try { caches.open(CLAVE_AVISOS).then(c => c.put("./_avisos_tipos", new Response(JSON.stringify(x.tipos || [])))).catch(() => {}); } catch (e) { /* sin caché */ }
}
const tiposElegidos = () => { const l = leerAvisosLocal(); return Array.isArray(l.tipos) ? l.tipos.filter(t => ORDEN_AVISOS.includes(t)) : TIPOS_AVISO_INICIO.slice(); };
const bytesDeB64u = s => { const t = s.replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(t + "===".slice((t.length + 3) % 4)), c => c.charCodeAt(0)); };
/** El trabajador de la app (sw.js), ya activo; si no llega en 10 s, error. */
function swListo() {
  return Promise.race([navigator.serviceWorker.ready,
    new Promise((_, no) => setTimeout(() => no(new Error("la app no está lista en este móvil; ciérrala y vuelve a abrirla")), 10000))]);
}
async function pedirBuzon(ruta, cuerpo) {
  let r;
  try {
    r = await fetch(avisosEst.cfg.url.replace(/\/$/, "") + ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  } catch (e) { throw new Error("sin conexión con el buzón de avisos"); }
  let d = {};
  try { d = await r.json(); } catch (e) { /* sin cuerpo */ }
  if (!r.ok) throw new Error(d.error || "el buzón de avisos no responde");
  return d;
}
async function suscribirse(reg) {
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesDeB64u(avisosEst.cfg.clave) });
}

/** Al abrir la app: ¿hay buzón? ¿tiene este móvil los avisos activados? Si cambió la clave del buzón, se vuelve a
 *  apuntar; y cada semana se le recuerda al buzón (por si se perdió). Sin avisos ni ruido si algo falla. */
async function iniciarAvisos() {
  if (!ES_WEB_PUBLICADA || !(avisosPosibles() || esIPhone())) { avisosEst.cfg = null; return; }
  try {
    const r = await fetch("avisos.json", { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    avisosEst.cfg = j && typeof j.url === "string" && typeof j.clave === "string" ? j : null;
  } catch (e) { avisosEst.cfg = null; }
  if (avisosEst.cfg && avisosPosibles()) {
    try {
      const reg = await swListo();
      avisosEst.sub = await reg.pushManager.getSubscription();
      const l = leerAvisosLocal();
      if (avisosEst.sub && Notification.permission === "granted" && Array.isArray(l.tipos)) {
        let renovar = !l.ultimo || Date.now() - l.ultimo > 7 * 864e5;
        if (l.clave && l.clave !== avisosEst.cfg.clave) { await avisosEst.sub.unsubscribe(); avisosEst.sub = await suscribirse(reg); renovar = true; }
        if (renovar) {
          await pedirBuzon("/suscribir", { sub: avisosEst.sub.toJSON(), tipos: tiposElegidos() });
          guardarAvisosLocal({ ...l, clave: avisosEst.cfg.clave, ultimo: Date.now() });
        }
      }
    } catch (e) { /* se reintenta la próxima vez */ }
  }
  refrescarOverlays();
}
window.addEventListener("load", () => { iniciarAvisos(); });

/** Texto bajo «Avisos» en Ajustes. */
function textoEstadoAvisos() {
  if (!avisosPosibles()) return esIPhone() && !enModoApp() ? "En iPhone, con la app en la pantalla de inicio" : "Este navegador no los permite";
  if (permisoAvisos() === "denied") return "Bloqueados en los ajustes del móvil";
  if (avisosActivos()) { const n = tiposElegidos().length; return n ? `Activados: ${plural(n, "tipo", "tipos")}` : "Activados, pero sin ningún tipo elegido"; }
  return "Resultados y horarios en el móvil, aunque la app esté cerrada";
}

function contenidoAvisos() {
  const tipos = new Set(tiposElegidos()), puede = avisosPosibles() && !!avisosEst.cfg, permiso = permisoAvisos(), activos = avisosActivos();
  let estado;
  if (!avisosPosibles()) estado = esIPhone() && !enModoApp()
    ? `<div class="aviso aviso--info">${ic("info")}<span>En iPhone, los avisos solo llegan con la app en la pantalla de inicio. En Safari, toca <b>Compartir › Añadir a pantalla de inicio</b>, abre la app desde su icono y vuelve aquí.</span></div>`
    : `<div class="aviso">${ic("warn")}<span>Este navegador no permite avisos. En Android, abre la app con Chrome; en iPhone, desde su icono de la pantalla de inicio.</span></div>`;
  else if (permiso === "denied") estado = `<div class="aviso">${ic("warn")}<span>Los avisos de esta app están bloqueados. Para recibirlos, permítelos en los ajustes del móvil (Notificaciones › Gayolas o Chrome) y vuelve aquí.</span></div>`;
  else if (activos) estado = `<div class="aviso aviso--ok">${ic("check")}<span>Avisos activados en este móvil. ${tipos.size ? "Toca un tipo para quitarlo o ponerlo: se guarda solo." : "No tienes ningún tipo elegido: no te llegará ninguno."}</span></div>`;
  else estado = `<p class="av-intro">Elige qué quieres que te avise el móvil y toca «Activar avisos». Te pedirá permiso para enviarte notificaciones.</p>`;
  const lista = TIPOS_AVISO.map(([grupo, ts]) => `<h3 class="av-grupo">${esc(grupo)}</h3>` + ts.map(([k, t, sub]) =>
    `<label class="av-tipo"><input type="checkbox" data-tipo="${k}" ${tipos.has(k) ? "checked" : ""} ${puede && permiso !== "denied" && !avisosEst.ocupado ? "" : "disabled"}><span><strong>${esc(t)}</strong><small>${esc(sub)}</small></span></label>`).join("")).join("");
  const botones = activos
    ? `<button class="btn btn--tonal tap" data-action="av-prueba" ${avisosEst.ocupado || !tipos.size ? "disabled" : ""}>${ic("bell")} Enviar uno de prueba</button>
       <button class="btn btn--outline tap" data-action="av-desactivar" ${avisosEst.ocupado ? "disabled" : ""}>Desactivar avisos</button>`
    : puede && permiso !== "denied" ? `<button class="btn btn--primary btn--block tap" data-action="av-activar" ${avisosEst.ocupado || !tipos.size ? "disabled" : ""}>${ic("bell")} ${avisosEst.ocupado ? "Activando…" : "Activar avisos"}</button>` : "";
  return `${estado}<div class="av-lista">${lista}</div>
    ${avisosEst.error ? `<div class="aviso">${ic("warn")}<span>${esc(avisosEst.error)}</span></div>` : ""}
    ${botones ? `<div class="botonera av-botones">${botones}</div>` : ""}
    <p class="nota">Llegan cuando la web del Ayuntamiento o la de la Federación publican algo nuevo. GitHub las consulta cada hora (cada 10 minutos los días de partido de la Federación), así que pueden tardar un poco. Cada móvil elige los suyos.</p>`;
}

function abrirAvisos() {
  avisosEst.error = "";
  const o = abrirOverlay({
    tipo: "full", titulo: "Avisos", refrescable: true, contenido: contenidoAvisos,
    acciones: { "av-activar": () => activarAvisos(), "av-prueba": () => probarAvisos(), "av-desactivar": () => desactivarAvisos() },
    alEntrada: (el, ev) => { if (ev.type === "change" && el.dataset.tipo) cambiarTipoAviso(el.dataset.tipo, el.checked); },
  });
  return o;
}

async function activarAvisos() {
  const tipos = tiposElegidos();
  if (avisosEst.ocupado || !tipos.length) return;
  avisosEst.error = "";
  let permiso;
  try { permiso = await Notification.requestPermission(); }   // lo primero, justo tras el toque (iPhone lo exige)
  catch (e) { permiso = "default"; }
  if (permiso !== "granted") {
    avisosEst.error = permiso === "denied" ? "" : "Sin tu permiso, el móvil no puede enseñar los avisos.";
    refrescarOverlays(); return;
  }
  avisosEst.ocupado = true; refrescarOverlays();
  try {
    const reg = await swListo();
    let sub = await reg.pushManager.getSubscription();
    const l = leerAvisosLocal();
    if (sub && l.clave && l.clave !== avisosEst.cfg.clave) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await suscribirse(reg);
    await pedirBuzon("/suscribir", { sub: sub.toJSON(), tipos });
    avisosEst.sub = sub;
    guardarAvisosLocal({ tipos, clave: avisosEst.cfg.clave, ultimo: Date.now() });
    avisar("Avisos activados");
  } catch (e) {
    avisosEst.error = "No se han podido activar: " + (e && e.message ? e.message : e);
  }
  avisosEst.ocupado = false; refrescarOverlays();
}

async function cambiarTipoAviso(k, on) {
  const s = new Set(tiposElegidos());
  if (on) s.add(k); else s.delete(k);
  const tipos = ORDEN_AVISOS.filter(t => s.has(t)), l = leerAvisosLocal();
  guardarAvisosLocal({ ...l, tipos });
  avisosEst.error = "";
  if (avisosActivos()) {
    try {
      await pedirBuzon("/suscribir", { sub: avisosEst.sub.toJSON(), tipos });
      guardarAvisosLocal({ ...leerAvisosLocal(), ultimo: Date.now() });
      avisar(on ? "Aviso añadido" : "Aviso quitado");
    } catch (e) { avisosEst.error = "No se ha podido guardar en el buzón: " + e.message + ". Se volverá a intentar al abrir la app."; guardarAvisosLocal({ ...leerAvisosLocal(), ultimo: 0 }); }
  }
  refrescarOverlays();
}

async function probarAvisos() {
  if (!avisosActivos() || avisosEst.ocupado) return;
  avisosEst.error = ""; avisosEst.ocupado = true; refrescarOverlays();
  try {
    await pedirBuzon("/prueba", { endpoint: avisosEst.sub.endpoint });
    avisar("Aviso de prueba enviado: llegará en unos segundos");
  } catch (e) { avisosEst.error = "No se ha podido enviar: " + e.message; }
  avisosEst.ocupado = false; refrescarOverlays();
}

async function desactivarAvisos() {
  if (!avisosEst.sub || avisosEst.ocupado) return;
  avisosEst.error = ""; avisosEst.ocupado = true; refrescarOverlays();
  const endpoint = avisosEst.sub.endpoint;
  try { await avisosEst.sub.unsubscribe(); } catch (e) { /* ya no estaba */ }
  avisosEst.sub = null;
  try { await pedirBuzon("/baja", { endpoint }); } catch (e) { /* el buzón la borrará al ver que ya no existe */ }
  guardarAvisosLocal({ tipos: tiposElegidos() });
  avisosEst.ocupado = false;
  avisar("Avisos desactivados");
  refrescarOverlays();
}
