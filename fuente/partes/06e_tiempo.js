
/* =====================================================================
   9 quater. EL TIEMPO del próximo partido (previsión por horas de Open-Meteo, zona de Chamartín).
   eltiempo.es no ofrece datos para otras webs; Open-Meteo sí (gratis, sin clave, licencia CC BY 4.0).
   La previsión llega hasta unos 16 días; se guarda en el móvil y se renueva cada hora.
   ===================================================================== */
const TIEMPO_LUGAR = { lat: 40.452, lon: -3.674, nombre: "Chamartín" };
const CLAVE_TIEMPO = "ligaChamartin.gayolas.tiempo";
const URL_AEMET_MADRID = "https://www.aemet.es/es/eltiempo/prediccion/municipios/horas/tabla/madrid-id28079";
const TIEMPO_CADUCA = 60 * 60 * 1000;     // se pide de nuevo pasada una hora
const TIEMPO_REINTENTO = 5 * 60 * 1000;   // tras un fallo (sin conexión), no se reintenta antes de 5 minutos
let previsionTiempo = null;               // { t: cuándo se pidió, hasta: última hora, horas: { "AAAA-MM-DDTHH:00": [temp, prob. lluvia, mm, código, viento] } }
let tiempoPidiendo = false, tiempoFallo = 0;
try {
  const g = JSON.parse(localStorage.getItem(CLAVE_TIEMPO) || "null");
  if (g && g.horas && g.hasta) previsionTiempo = g;
} catch (e) { /* sin previsión guardada */ }

/** Código WMO del estado del cielo → [texto, icono]. */
function estadoCielo(c) {
  if (c === 0) return ["Despejado", "sol"];
  if (c === 1) return ["Poco nuboso", "solnube"];
  if (c === 2) return ["Intervalos nubosos", "solnube"];
  if (c === 3) return ["Nublado", "nube"];
  if (c === 45 || c === 48) return ["Niebla", "niebla"];
  if (c >= 51 && c <= 57) return ["Llovizna", "lluvia"];
  if (c === 65 || c === 67) return ["Lluvia fuerte", "lluvia"];
  if (c >= 61 && c <= 67) return ["Lluvia", "lluvia"];
  if (c >= 71 && c <= 77) return ["Nieve", "nieve"];
  if (c >= 80 && c <= 82) return ["Chubascos", "lluvia"];
  if (c === 85 || c === 86) return ["Chubascos de nieve", "nieve"];
  if (c >= 95) return ["Tormenta", "tormenta"];
  return ["", "nube"];
}
/** Lo malo que es un estado del cielo (para quedarse con el peor de varias horas). */
function gravedadCielo(c) {
  if (c === null || c === undefined) return -1;
  if (c >= 95) return 9;
  if (c >= 71 && c <= 77 || c === 85 || c === 86) return 8;
  if (c === 65 || c === 67 || c === 82) return 7;
  if (c >= 61 && c <= 66 || c === 80 || c === 81) return 6;
  if (c >= 51 && c <= 57) return 5;
  if (c === 45 || c === 48) return 4;
  return c;   // 0 despejado … 3 nublado
}
/** Campo cubierto (pabellón): el tiempo importa menos. Se reconoce por su nombre en la web («PAB») o en la app. */
function campoCubierto(nombre) {
  const c = (datos.campos || []).find(x => x.nombre === nombre);
  const textos = [nombre || "", ...((c && c.aliasWeb) || [])];
  return textos.some(t => /\bPAB\b|pabell/i.test(t));
}
/** Hora de la previsión ("AAAA-MM-DDTHH:00") desplazada n horas. */
function horaMas(clave, n) {
  const f = parseFecha(clave);
  const d = new Date(Date.UTC(f.y, f.mo - 1, f.d, f.h + n));
  return d.toISOString().slice(0, 13) + ":00";
}

/** Pide la previsión si no hay una reciente; al llegar, actualiza lo que haya en pantalla. */
async function actualizarTiempo() {
  if (tiempoPidiendo || typeof fetch !== "function") return;
  if (previsionTiempo && Date.now() - previsionTiempo.t < TIEMPO_CADUCA) return;
  if (Date.now() - tiempoFallo < TIEMPO_REINTENTO) return;
  tiempoPidiendo = true;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${TIEMPO_LUGAR.lat}&longitude=${TIEMPO_LUGAR.lon}` +
      "&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m&timezone=Europe%2FMadrid&forecast_days=16";
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const h = (await r.json()).hourly;
    if (!h || !Array.isArray(h.time) || !h.time.length) throw new Error("Sin datos");
    const horas = {};
    const n = (lista, i) => (lista && Number.isFinite(lista[i]) ? lista[i] : null);
    h.time.forEach((t, i) => {
      horas[t.slice(0, 13) + ":00"] = [n(h.temperature_2m, i), n(h.precipitation_probability, i), n(h.precipitation, i), n(h.weather_code, i), n(h.wind_speed_10m, i)];
    });
    previsionTiempo = { t: Date.now(), hasta: h.time[h.time.length - 1].slice(0, 13) + ":00", horas };
    try { localStorage.setItem(CLAVE_TIEMPO, JSON.stringify(previsionTiempo)); } catch (e) { /* sin espacio: se usa solo ahora */ }
  } catch (e) {
    tiempoFallo = Date.now();   // sin conexión o sin acceso: se queda la previsión guardada (si la hay)
  } finally {
    tiempoPidiendo = false;
    pintarTiempos();
  }
}
function pintarTiempos() {
  document.querySelectorAll("[data-tiempo]").forEach(el => {
    const p = partidoPorId(el.dataset.tiempo);
    const html = p ? contenidoTiempo(p, el.dataset.tiempoModo) : "";
    if (el.innerHTML !== html) el.innerHTML = html;
    el.hidden = !html;
  });
}

/** Lo que se muestra del tiempo de un partido por jugar (vacío si ya se jugó, no tiene fecha o no hay previsión).
 *  modo "det": línea completa con la fuente (detalle y convocatoria); "mini": icono, temperatura y lluvia en dos líneas (Inicio). */
function contenidoTiempo(p, modo) {
  const detalle = modo === "det", mini = modo === "mini";
  const s = situacion(p);
  if (esPasado(s) || !s.fecha) return "";
  const clave = (s.fecha.length > 10 ? s.fecha.slice(0, 13) : s.fecha + "T12") + ":00";
  const cubierto = campoCubierto(p.campo);
  const fuente = detalle ? `<small class="tiempo__fuente">Previsión para ${TIEMPO_LUGAR.nombre}: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · <a href="${URL_AEMET_MADRID}" target="_blank" rel="noopener">ver en AEMET</a></small>` : "";
  if (!previsionTiempo) return tiempoPidiendo && !mini ? `<span class="tiempo__nota">${ic("nube", "ic--s")} Consultando el tiempo…</span>` : "";
  const x = previsionTiempo.horas[clave];
  if (!x) {
    if (clave > previsionTiempo.hasta && !mini) {
      const desde = horaMas(clave, -15 * 24).slice(0, 10);
      return `<span class="tiempo__nota">${ic("nube", "ic--s")} El tiempo previsto se verá desde el ${esc(fmtDia(desde).replace(/^\S+ /, ""))}</span>`;
    }
    return "";
  }
  // Ventana: desde 3 horas antes del partido hasta que acaba (p. ej. a las 10:00 → de 7:00 a 11:00), para saber si llega mojada la pista.
  // La lluvia de Open-Meteo de cada hora es la de la hora anterior (la de las 8:00 es la de 7:00 a 8:00).
  const ini = horaMas(clave, -3), fin = horaMas(clave, s.fecha.slice(14, 16) > "00" ? 2 : 1);
  const ventana = [];
  for (let k = horaMas(ini, 1); k <= fin; k = horaMas(k, 1)) if (previsionTiempo.horas[k]) ventana.push(previsionTiempo.horas[k]);
  const v = ventana.length ? ventana : [x];   // si no se puede (fuera de la previsión), la hora del partido
  const prob = Math.max(0, ...v.map(h => h[1] || 0));
  const mm = Math.round(v.reduce((t, h) => t + (h[2] || 0), 0) * 10) / 10;
  const peor = v.reduce((a, h) => (gravedadCielo(h[3]) > gravedadCielo(a) ? h[3] : a), x[3]);
  const viento = Math.round(Math.max(0, ...v.map(h => h[4] || 0)));
  const [texto, icono] = estadoCielo(peor);
  const hhmm = k => String(Number(k.slice(11, 13))) + ":00";
  const franja = ventana.length ? `de ${hhmm(ini)} a ${hhmm(fin)}` : `a las ${hhmm(clave)}`;
  const temp = x[0] === null ? "" : `<b>${Math.round(x[0])}°</b>`;
  const viejo = Date.now() - previsionTiempo.t > 6 * TIEMPO_CADUCA ? ` <small>(previsión de ${esc(fmtInstante(new Date(previsionTiempo.t).toISOString()))})</small>` : "";
  const aria = `Tiempo previsto ${franja}: ${texto}, ${x[0] === null ? "" : Math.round(x[0]) + " grados a la hora del partido, "}${prob}% de probabilidad de lluvia${mm ? ", " + String(mm).replace(".", ",") + " litros" : ""}, viento hasta ${viento} km/h${cubierto ? ", pista cubierta" : ""}`;
  if (mini) return `<span class="tiempo__mini" role="img" aria-label="${esc(aria)}" title="${esc(texto + " " + franja)}"><span>${ic("tc-" + icono, "ic--tiempo ic--color")}${temp}</span>
      <span>${ic(cubierto ? "techo" : "gota", "ic--xs")} ${cubierto ? "Cubierta" : prob + "%"}</span></span>`;
  return `<span class="tiempo__franja">Tiempo previsto ${esc(franja)}</span><span class="tiempo__linea" role="img" aria-label="${esc(aria)}">${ic("tc-" + icono, "ic--tiempo ic--color")}${temp}<span class="tiempo__txt">${esc(texto)}</span>
      <span class="tiempo__dato">${ic("gota", "ic--xs")} ${prob}%${mm ? ` · ${String(mm).replace(".", ",")} l/m²` : ""}</span><span class="tiempo__dato">${ic("viento", "ic--xs")} ${viento} km/h</span>${cubierto ? `<span class="tiempo__dato">${ic("techo", "ic--xs")} Cubierta</span>` : ""}</span>${viejo}${fuente}`;
}
/** Bloque del tiempo para insertar en una vista: se rellena (o se actualiza) cuando llega la previsión. */
function bloqueTiempo(p, clase = "", modo = "") {
  const s = situacion(p);
  if (esPasado(s) || !s.fecha) return "";
  setTimeout(actualizarTiempo, 0);
  const html = contenidoTiempo(p, modo);
  return `<div class="tiempo ${clase}" data-tiempo="${p.id}" data-tiempo-modo="${modo}" ${html ? "" : "hidden"}>${html}</div>`;
}
