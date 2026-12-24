
/* =====================================================================
   5. ESTADO, PERSISTENCIA Y UTILIDADES
   ===================================================================== */
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));
const clonar = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = (n, cls = "") => `<svg class="ic ${cls}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
const nuevoId = pref => pref + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const entero = v => { if (v === "" || v === null || v === undefined) return null; const n = Number(v); return Number.isInteger(n) ? n : null; };
const RES_TXT = { V: "Victoria", E: "Empate", D: "Derrota", N: "Sin jugar" };

/** Valida y completa un objeto de datos (guardado, importado o inicial). Lanza Error si no sirve. */
function normalizarDatos(d) {
  if (!d || typeof d !== "object") throw new Error("El archivo no contiene datos de la liga.");
  if (d.datos && typeof d.datos === "object") d = d.datos;        // formato de exportación
  if (!Array.isArray(d.equipos) || !Array.isArray(d.partidos)) throw new Error("Faltan los equipos o los partidos.");
  const listaTextos = x => (Array.isArray(x) ? x : []).map(a => String(a || "").trim()).filter(Boolean);
  const equipos = d.equipos.filter(e => e && e.id && e.nombre).map(e => {
    const aliasWeb = listaTextos(e.aliasWeb);   // nombres con los que aparece en la web del Ayuntamiento
    if (!aliasWeb.length && NOMBRES_WEB_EQUIPOS[e.id]) aliasWeb.push(NOMBRES_WEB_EQUIPOS[e.id]);
    return { id: String(e.id), nombre: String(e.nombre), abrev: String(e.abrev || e.nombre).toUpperCase().slice(0, 4), aliasWeb };
  });
  const ids = new Set(equipos.map(e => e.id));
  const normEquipo = e => ({ id: String(e.id), nombre: String(e.nombre), abrev: String(e.abrev || e.nombre).toUpperCase().slice(0, 4), aliasWeb: listaTextos(e.aliasWeb) });
  const normPartidos = (lista, ids, grupo) => (Array.isArray(lista) ? lista : [])
    .filter(p => p && p.id && ids.has(p.local) && ids.has(p.visitante) && p.local !== p.visitante && Number.isInteger(Number(p.jornada)))
    .map(p => {
      const gl = entero(p.golesLocal), gv = entero(p.golesVisitante);
      const estado = ESTADOS[p.estado] ? p.estado : (gl !== null && gv !== null ? "jugado" : "programado");
      return {
        id: String(p.id), jornada: Number(p.jornada), local: p.local, visitante: p.visitante,
        fecha: p.fecha || null, campo: p.campo || "", golesLocal: gl, golesVisitante: gv, estado,
        noPresentado: estado === "incomparecencia" && (p.noPresentado === p.local || p.noPresentado === p.visitante) ? p.noPresentado : null,
        fechaReprogramada: p.fechaReprogramada || null,
        ...(grupo ? { grupo } : {}),
        ...(p.acta && /^\d+$/.test(String(p.acta)) ? { acta: String(p.acta) } : {}),   // Federación: número del acta en la RFFM
      };
    });
  const normAjustes = (lista, ids) => (Array.isArray(lista) ? lista : [])
    .filter(a => a && ids.has(a.equipo) && Number.isFinite(Number(a.puntos)))
    .map(a => ({ id: a.id || nuevoId("a"), equipo: a.equipo, puntos: Number(a.puntos), motivo: String(a.motivo || "") }));
  const partidos = normPartidos(d.partidos, ids, null);
  if (!partidos.length) throw new Error("No hay partidos válidos.");
  // Otros grupos de la liga. Si los datos no los traen (guardados o exportados antes de existir), se toman los del archivo.
  const delArchivoGrupos = typeof DATOS_INICIALES === "object" && Array.isArray(DATOS_INICIALES.grupos) ? DATOS_INICIALES.grupos : [];
  const fuenteGrupos = Array.isArray(d.grupos) ? [...d.grupos] : clonar(delArchivoGrupos);
  // Grupos nuevos del archivo (p. ej. uno que se añadió después) que aún no están en los datos guardados
  // y grupos que el archivo trae de otra fuente (origen distinto: p. ej. se cambió de grupo de la Federación) o más nuevos
  // (la Federación la actualiza GitHub cada día y le pone su fecha «actualizado»), que se sustituyen
  if (d !== DATOS_INICIALES) delArchivoGrupos.forEach(g => {
    if (!g || !g.id) return;
    const k = fuenteGrupos.findIndex(x => x && x.id === g.id);
    if (k < 0) fuenteGrupos.push(clonar(g));
    else if (g.origen && (fuenteGrupos[k].origen !== g.origen || (g.actualizado && !(fuenteGrupos[k].actualizado >= g.actualizado)))) fuenteGrupos[k] = clonar(g);
  });
  const idsUsados = new Set(ids);
  const grupos = fuenteGrupos.filter(g => g && g.id && Array.isArray(g.equipos) && Array.isArray(g.partidos)).map(g => {
    const gid = String(g.id);
    const eqs = g.equipos.filter(e => e && e.id && e.nombre && !idsUsados.has(String(e.id))).map(normEquipo);
    const idsG = new Set(eqs.map(e => e.id));
    idsG.forEach(id => idsUsados.add(id));
    const descansos = {};
    if (g.descansos && typeof g.descansos === "object") Object.keys(g.descansos).forEach(k => { if (idsG.has(g.descansos[k]) && /^\d+$/.test(k)) descansos[k] = g.descansos[k]; });
    const dia = Number(g.dia);
    const dj = Number(g.diaJornada);
    return { id: gid, nombre: String(g.nombre || gid), ...(g.subtitulo ? { subtitulo: String(g.subtitulo) } : {}), ...(g.origen ? { origen: String(g.origen) } : {}),
      ...(g.diaJornada != null && Number.isInteger(dj) && dj >= 0 && dj <= 6 ? { diaJornada: dj } : {}),
      ...(typeof g.actualizado === "string" && !isNaN(Date.parse(g.actualizado)) ? { actualizado: g.actualizado } : {}),
      // destacado: equipo que se resalta en esa liga (como Gayolas en la suya); si los datos guardados no lo traen, el del archivo
      ...(() => { const f = delArchivoGrupos.find(x => x && x.id === gid && x.origen === g.origen) || {}; const dst = String(g.destacado || f.destacado || "");
        return idsG.has(dst) ? { destacado: dst } : {}; })(),
      dia: Number.isInteger(dia) && dia >= 0 && dia <= 6 ? dia : 6,
      equipos: eqs, partidos: normPartidos(g.partidos, idsG, gid), descansos, ajustesPuntos: normAjustes(g.ajustesPuntos, idsG) };
  }).filter(g => g.equipos.length && g.partidos.length);
  const jugadores = (Array.isArray(d.jugadores) ? d.jugadores : []).filter(j => j && j.id && j.nombre)
    .map(j => {
      const n = parseInt(j.dorsal, 10);   // dorsal: número de la camiseta (0-99) o null
      return { id: String(j.id), nombre: String(j.nombre), activo: j.activo !== false, dorsal: Number.isInteger(n) && n >= 0 && n <= 99 ? n : null };
    });
  const detalleGayolas = {};
  if (d.detalleGayolas && typeof d.detalleGayolas === "object") {
    Object.keys(d.detalleGayolas).forEach(k => {
      const x = d.detalleGayolas[k] || {};
      detalleGayolas[k] = {
        participantes: Array.isArray(x.participantes) ? x.participantes.map(String) : null,
        goles: (Array.isArray(x.goles) ? x.goles : []).map(g => ({
          id: g.id || nuevoId("g"), equipo: g.equipo === "rival" ? "rival" : "gay",
          parte: g.parte === 1 || g.parte === 2 ? g.parte : null, minuto: entero(g.minuto),
          goleador: g.goleador || "desconocido", asistente: g.asistente || "desconocido",
        })),
        descanso: x.descanso && (entero(x.descanso.local) !== null || entero(x.descanso.visitante) !== null)
          ? { local: entero(x.descanso.local), visitante: entero(x.descanso.visitante) } : null,
        arbitro: String(x.arbitro || ""),
        canas: Array.isArray(x.canas) ? x.canas.map(String) : [],
        expulsiones: Array.isArray(x.expulsiones) ? x.expulsiones.map(String) : [],
        premios: Object.fromEntries(PREMIOS.map(([k]) => [k, x.premios && x.premios[k] ? String(x.premios[k]) : null])),
        cronica: typeof x.cronica === "string" ? x.cronica : "",
        convocatoria: x.convocatoria && typeof x.convocatoria === "object" ? x.convocatoria : {},
      };
    });
  }
  const ajustesPuntos = normAjustes(d.ajustesPuntos, ids);
  // Campos: los definidos y, si algún partido usa uno que no está, se añade con una abreviatura automática
  const campos = [];
  const buscarCampo = nombre => campos.find(c => c.nombre.toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es"));
  const añadirCampo = (nombre, abrev, alias) => {
    nombre = String(nombre || "").trim().replace(/\s+/g, " ");
    if (!nombre || buscarCampo(nombre)) return;
    const a = limpiarAbrev(abrev);
    const aliasWeb = listaTextos(alias);   // nombres con los que aparece en la web del Ayuntamiento
    if (!aliasWeb.length) Object.keys(EQUIVALENCIA_CAMPOS).forEach(w => { if (EQUIVALENCIA_CAMPOS[w].toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es")) aliasWeb.push(w); });
    campos.push({ nombre, abrev: a.length >= 2 ? a : abrevCampoAuto(nombre), aliasWeb });
  };
  (Array.isArray(d.campos) ? d.campos : []).forEach(c => c && añadirCampo(c.nombre, c.abrev, c.aliasWeb));
  // (datos guardados antes de existir la lista: se toma la abreviatura del archivo si el campo está en él)
  const delArchivo = nombre => ((typeof DATOS_INICIALES === "object" && Array.isArray(DATOS_INICIALES.campos)) ? DATOS_INICIALES.campos : [])
    .find(c => c && String(c.nombre || "").toLocaleLowerCase("es") === nombre.trim().toLocaleLowerCase("es"));
  // (los pabellones de la Federación no son campos de la liga municipal: se quedan como texto en cada partido)
  [partidos, ...grupos.filter(g => g.diaJornada == null).map(g => g.partidos)].forEach(lista => lista.forEach(p => {
    if (p.campo) { añadirCampo(p.campo, (delArchivo(p.campo) || {}).abrev); p.campo = buscarCampo(p.campo.trim().replace(/\s+/g, " ")).nombre; }
  }));
  const actualizado = typeof d.actualizado === "string" && !isNaN(Date.parse(d.actualizado)) ? d.actualizado : null;
  const ed = d.edicion;
  const edicion = ed && ed.alg === "pbkdf2-sha256" && Number.isInteger(ed.iter) && ed.iter >= 100000 && typeof ed.sal === "string"
    && /^[0-9a-f]{64}$/.test(ed.huella || "") ? { alg: ed.alg, iter: ed.iter, sal: ed.sal, huella: ed.huella, fecha: typeof ed.fecha === "string" ? ed.fecha : "" } : null;
  return { version: 1, actualizado, equipos, campos, partidos, jugadores, detalleGayolas, ajustesPuntos, grupos, ...(edicion ? { edicion } : {}) };
}

/** Abreviaturas (equipos y campos): mayúsculas, solo letras y números, hasta 4. */
function limpiarAbrev(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9ÁÉÍÓÚÑÜ]/g, "").slice(0, 4); }
/** Abreviatura propuesta para un campo nuevo: iniciales si tiene varias palabras, si no las 4 primeras letras. */
function abrevCampoAuto(nombre) {
  const palabras = String(nombre || "").trim().split(/\s+/).map(limpiarAbrev).filter(Boolean);
  const a = palabras.length > 1 ? palabras.map(w => w[0]).join("").slice(0, 4) : limpiarAbrev(nombre);
  return a.length >= 2 ? a : (a + "X").slice(0, 2);
}

/* ---------- Modo edición ----------
 * Todo lo que cambia datos queda oculto salvo en modo edición, que se activa en Ajustes con contraseña.
 * Es por dispositivo (no viaja en los datos compartidos) y se mantiene hasta salir de él.
 * En el archivo solo está la huella de la contraseña (sin distinguir mayúsculas), no la contraseña.
 * Se cambia en Ajustes › Cambiar contraseña (en modo edición): su huella va entonces en los datos
 * (datos.edicion = { alg: "pbkdf2-sha256", iter, sal, huella, fecha }), con sal y 400 000 vueltas para que no se pueda
 * adivinar probando, y llega a todos los móviles al publicar en GitHub. Mientras no se cambie, vale HUELLA_EDICION.
 * Ojo: es una protección para evitar cambios por error, no una seguridad fuerte (lo que protege GitHub es el token). */
// Huella (SHA-256) de la contraseña de edición. Las pruebas ponen la de una contraseña suya (window.__HUELLA_PRUEBAS):
// la de verdad no se escribe nunca en el repositorio.
const HUELLA_EDICION = (typeof window !== "undefined" && window.__HUELLA_PRUEBAS) || "7e17d49a20d4b57c0c185e749d1f0c8b344a2a924968c1e8de00c127850ba731";
const CLAVE_EDICION = "ligaChamartin.gayolas.edicion";
const CLAVE_RECORDAR = "ligaChamartin.gayolas.edicion.recordar";   // contraseña recordada en este dispositivo (se guarda su huella)
const ITER_CLAVE = 400000;
let modoEdicion = false;   // se mira al cargar los datos (la contraseña vigente puede ir en ellos)
const normClave = c => String(c || "").trim().toLocaleLowerCase("es");
/** Huella de la contraseña vigente: la cambiada desde la app (en los datos) o, si no, la de siempre. */
function huellaVigente() { return (typeof datos === "object" && datos && datos.edicion && datos.edicion.huella) || HUELLA_EDICION; }
/** PBKDF2-SHA256 de la contraseña con su sal (base64), en hexadecimal. */
async function pbkdf2(clave, sal, iter) {
  if (!(window.crypto && crypto.subtle)) throw new Error("Este navegador no puede comprobar la contraseña: abre la app desde su dirección (https)");
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
  const sb = Uint8Array.from(atob(sal), c => c.charCodeAt(0));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sb, iterations: iter }, k, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
}
/** ¿Es la contraseña de edición vigente? */
async function claveCorrecta(clave) {
  const e = datos.edicion;
  if (e) return (await pbkdf2(normClave(clave), e.sal, e.iter)) === e.huella;
  return sha256(normClave(clave)) === HUELLA_EDICION;
}
/** SHA-256 en hexadecimal (implementación propia: funciona también sin contexto seguro). */
function sha256(texto) {
  const bytes = new TextEncoder().encode(texto);
  const rot = (v, n) => (v >>> n) | (v << (32 - n));
  const h = [], k = [], compuesto = {};
  for (let c = 2, n = 0; n < 64; c++) {
    if (compuesto[c]) continue;
    for (let i = 0; i < 313; i += c) compuesto[i] = c;
    if (n < 8) h[n] = (Math.pow(c, 1 / 2) * 2 ** 32) | 0;
    k[n++] = (Math.pow(c, 1 / 3) * 2 ** 32) | 0;
  }
  const largo = bytes.length, total = Math.ceil((largo + 9) / 64) * 64;
  const m = new Uint8Array(total); m.set(bytes); m[largo] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor(largo / 2 ** 29)); dv.setUint32(total - 4, (largo * 8) >>> 0);
  const w = new Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + k[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  return h.map(v => (v >>> 0).toString(16).padStart(8, "0")).join("");
}
/** Activa el modo edición si la contraseña es correcta (y, si se pide, la recuerda en este dispositivo). */
async function activarModoEdicion(clave, recordar = false) {
  if (!(await claveCorrecta(clave))) return false;
  modoEdicion = true;
  try {
    localStorage.setItem(CLAVE_EDICION, huellaVigente());
    if (recordar) localStorage.setItem(CLAVE_RECORDAR, huellaVigente());
  } catch (e) { /* solo durante esta sesión */ }
  return true;
}
/** ¿Está la contraseña vigente recordada en este dispositivo? (si se cambia, deja de estarlo) */
function claveRecordada() { try { return localStorage.getItem(CLAVE_RECORDAR) === huellaVigente(); } catch (e) { return false; } }
/** Entra en modo edición sin escribir la contraseña (solo si está recordada). */
function entrarConClaveRecordada() {
  if (!claveRecordada()) return false;
  modoEdicion = true;
  try { localStorage.setItem(CLAVE_EDICION, huellaVigente()); } catch (e) { /* solo durante esta sesión */ }
  return true;
}
/** Cambia la contraseña de edición (en los datos de este móvil: hay que publicar para que valga en todos).
 *  Devuelve el motivo si no se puede, o "" si se ha cambiado. */
async function cambiarClave(actual, nueva, repetida) {
  if (!(await claveCorrecta(actual))) return "La contraseña actual no es correcta";
  const n = normClave(nueva);
  if (n.length < 10) return "La nueva tiene que tener al menos 10 caracteres (mejor una frase de varias palabras)";
  if (n !== normClave(repetida)) return "Las dos nuevas no coinciden";
  if (await claveCorrecta(n)) return "La nueva es igual que la actual";
  const sal = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const huella = await pbkdf2(n, sal, ITER_CLAVE);
  const recordada = claveRecordada();
  datos.edicion = { alg: "pbkdf2-sha256", iter: ITER_CLAVE, sal, huella, fecha: new Date().toISOString() };
  guardar();
  try {
    localStorage.setItem(CLAVE_EDICION, huella);
    if (recordada) localStorage.setItem(CLAVE_RECORDAR, huella);
  } catch (e) { /* solo durante esta sesión */ }
  return "";
}
function olvidarClave() { try { localStorage.removeItem(CLAVE_RECORDAR); } catch (e) { /* sin almacenamiento */ } }
function salirModoEdicion() {
  modoEdicion = false; ui.ligaEdicion = false;
  try { localStorage.removeItem(CLAVE_EDICION); } catch (e) { /* sin almacenamiento */ }
}

/** ¿Se puede guardar en este visor? (algunos visores y vistas previas lo bloquean) */
function probarAlmacenamiento() {
  try { const k = CLAVE_STORAGE + ".prueba"; localStorage.setItem(k, "1"); localStorage.removeItem(k); return true; }
  catch (e) { return false; }
}
const almacenamientoOk = probarAlmacenamiento();
const FECHA_ARCHIVO = typeof DATOS_INICIALES.actualizado === "string" ? DATOS_INICIALES.actualizado : null;
const datosDelArchivo = () => normalizarDatos(clonar(DATOS_INICIALES));

/* ---------- Lo que viene de la web y lo que es de este móvil ----------
 * De cada partido de la liga de Gayolas, el horario, el campo y el resultado vienen de la web del Ayuntamiento
 * (GitHub los pone al día cada hora). Lo demás es de cada móvil: goles, asistencias y convocatorias de Gayolas,
 * jugadores, ajustes de puntos, equipos… Cuando llegan datos más nuevos a un móvil con cambios propios (al abrirlo
 * o al publicar), se juntan: lo de la web se coge de los nuevos y lo demás se queda como está en el móvil.
 * Si algo de la web se cambió en el móvil y en los datos nuevos sigue como estaba, se queda lo del móvil: p. ej. el
 * resultado puesto a mano el domingo, hasta que la web publique el suyo (lunes o martes), que es el que vale. */
const DATOS_WEB = { horario: ["fecha", "fechaReprogramada"], campo: ["campo"], resultado: ["estado", "golesLocal", "golesVisitante", "noPresentado"] };
const huellaWeb = (p, k) => JSON.stringify(DATOS_WEB[k].map(c => p[c] === undefined ? null : p[c]));
/** Lo de la web de cada partido de la liga de Gayolas, tal como estaba en los datos de los que parte el móvil. */
const webDePartidos = partidos => Object.fromEntries(partidos.map(p => [p.id, Object.fromEntries(Object.keys(DATOS_WEB).map(k => [k, huellaWeb(p, k)]))]));
const conResultado = p => p.estado === "jugado" || p.estado === "incomparecencia";
/** Junta los datos de este móvil con otros más nuevos (los del archivo o los de GitHub). baseWeb: lo de la web de los
 *  datos de los que partía el móvil; si no se tiene (móviles de antes), un resultado puesto aquí se queda solo mientras
 *  los nuevos no traigan ninguno. Devuelve { datos, partidos: cuántos partidos se han puesto al día }. */
function juntarConNuevos(locales, nuevos, baseWeb) {
  const r = clonar(locales);
  const porId = new Map(r.partidos.map(p => [p.id, p]));
  let n = 0;
  nuevos.partidos.forEach(a => {
    const l = porId.get(a.id);
    if (!l) return;
    const b = baseWeb && baseWeb[a.id];
    let cambia = false;
    Object.keys(DATOS_WEB).forEach(k => {
      const ha = huellaWeb(a, k);
      if (ha === huellaWeb(l, k)) return;
      const soloEnEsteMovil = b ? b[k] === ha : k === "resultado" && conResultado(l) && !conResultado(a);
      if (soloEnEsteMovil) return;
      DATOS_WEB[k].forEach(c => { l[c] = a[c] === undefined ? null : a[c]; });
      cambia = true;
    });
    if (cambia) n++;
  });
  // Campos nuevos y otros grupos que llegan de una fuente (origen) más nuevos, como al cargar
  nuevos.campos.forEach(c => { if (!r.campos.some(x => x.nombre.toLocaleLowerCase("es") === c.nombre.toLocaleLowerCase("es"))) r.campos.push(clonar(c)); });
  nuevos.grupos.forEach(g => {
    const k = r.grupos.findIndex(x => x.id === g.id);
    if (k < 0) r.grupos.push(clonar(g));
    else if (g.origen && (r.grupos[k].origen !== g.origen || (g.actualizado && !(r.grupos[k].actualizado >= g.actualizado)))) r.grupos[k] = clonar(g);
  });
  // Contraseña de edición: la cambiada más tarde (la del archivo, salvo que en este móvil se haya cambiado después)
  if (nuevos.edicion && !(r.edicion && r.edicion.fecha > nuevos.edicion.fecha)) r.edicion = clonar(nuevos.edicion);
  r.actualizado = nuevos.actualizado || r.actualizado;
  return { datos: r, partidos: n };
}
const sinFecha = d => JSON.stringify({ ...d, actualizado: null });

/**
 * CARGA. En localStorage se guarda { base, cambios, baseWeb, datos }:
 *  - base: fecha («actualizado») de los datos de archivo de los que parten los de este móvil;
 *  - cambios: si se han tocado datos en este móvil desde entonces;
 *  - baseWeb: lo de la web de cada partido en esos datos (webDePartidos), para juntar sin perder nada.
 * Si se abre un app.html con datos más nuevos que la base: sin cambios propios se cargan
 * directamente; con cambios propios se juntan con los del móvil (juntarConNuevos).
 */
let almacen = { base: FECHA_ARCHIVO, cambios: false, baseWeb: null };
let avisoInicial = "";
let datos = (function cargarDatos() {
  let guardado = null, base = null, cambios = true, baseWeb = null;
  try {
    const s = localStorage.getItem(CLAVE_STORAGE);
    if (s) {
      const g = JSON.parse(s);
      if (g && g.datos) {
        guardado = normalizarDatos(g.datos); base = g.base || null; cambios = g.cambios !== false;
        baseWeb = g.baseWeb && typeof g.baseWeb === "object" ? g.baseWeb : null;
      }
      else { guardado = normalizarDatos(g); base = guardado.actualizado; }   // formato antiguo (solo datos)
    }
  } catch (e) { guardado = null; /* sin almacenamiento o datos dañados: se usan los del archivo */ }
  const deArchivo = aviso => {
    const d = datosDelArchivo();
    almacen = { base: FECHA_ARCHIVO, cambios: false, baseWeb: webDePartidos(d.partidos) };
    avisoInicial = aviso;
    try { localStorage.setItem(CLAVE_STORAGE, JSON.stringify({ ...almacen, datos: d })); } catch (e) { /* sin almacenamiento o se reintenta al guardar */ }
    return d;
  };
  // Primera vez en este navegador: se guarda ya la fecha de estos datos, para que abrir después
  // un archivo más antiguo no sustituya a los más nuevos.
  if (!guardado) return deArchivo("");
  const archivoMasNuevo = !!FECHA_ARCHIVO && (!base || FECHA_ARCHIVO > base);
  if (archivoMasNuevo && !cambios) return deArchivo("Datos actualizados con los de este archivo");
  if (archivoMasNuevo) {
    // Con cambios propios: resultados, horarios y campos del archivo; lo demás (lo de Gayolas), del móvil
    const archivo = datosDelArchivo();
    const j = juntarConNuevos(guardado, archivo, baseWeb);
    almacen = { base: FECHA_ARCHIVO, cambios: sinFecha(j.datos) !== sinFecha(archivo), baseWeb: webDePartidos(archivo.partidos) };
    try { localStorage.setItem(CLAVE_STORAGE, JSON.stringify({ ...almacen, datos: j.datos })); } catch (e) { /* se reintenta al guardar */ }
    return j.datos;
  }
  almacen = { base, cambios, baseWeb };
  return guardado;
})();
modoEdicion = (() => { try { return localStorage.getItem(CLAVE_EDICION) === huellaVigente(); } catch (e) { return false; } })();
let calc = null;                // resultados derivados (clasificación, eliminaciones, jornadas…)
let temporizadorGuardado = null;
let avisoGuardadoMostrado = false;

/** Punto en la rueda de Ajustes mientras este móvil tenga cambios sin publicar (solo para quien puede publicarlos). */
function pintarPendientes() {
  const b = $("#btn-ajustes"), hay = almacen.cambios && (modoEdicion || claveRecordada());
  b.classList.toggle("con-pendientes", hay);
  b.setAttribute("aria-label", "Ajustes y datos" + (hay ? ". Tienes cambios sin publicar" : ""));
}
/** Guarda en localStorage. Por defecto marca que hay cambios propios en este móvil. */
function guardar(sinCambios) {
  clearTimeout(temporizadorGuardado); temporizadorGuardado = null;
  if (!sinCambios) almacen.cambios = true;
  pintarPendientes();
  try { localStorage.setItem(CLAVE_STORAGE, JSON.stringify({ base: almacen.base, cambios: almacen.cambios, baseWeb: almacen.baseWeb || null, datos })); return true; }
  catch (e) {
    if (!avisoGuardadoMostrado) { avisoGuardadoMostrado = true; avisar("No se han podido guardar los datos en este dispositivo"); }
    return false;
  }
}
function guardarPronto(sinCambios) {
  if (!sinCambios) almacen.cambios = true;
  pintarPendientes();
  clearTimeout(temporizadorGuardado);
  temporizadorGuardado = setTimeout(() => guardar(true), 400);
}

const ui = {
  tab: "inicio",                       // inicio | clasificacion | partidos | equipo | grupos (otros grupos)
  subPartidos: "calendario",           // calendario | liga | cruzada
  subEquipo: "rankings",               // rankings (pestaña «Destacados») | jugadores
  filtroLiga: { j: "", e: [], estado: "todos", gay: false },   // e: equipos elegidos (vacío = todos); gay: solo Gayolas (vista de sus partidos)
  ligaEdicion: false,                  // modo edición de resultados en Liga
  ligaIrAJornada: false,               // al entrar en Liga, llevar la vista a la próxima jornada
  clasifJornada: "",                   // "" = clasificación actual; número = tras esa jornada
  ordenJug: "pj",                      // pj | pg | pctg | pp | pctp | canas | goles | asist | exp | crack | dandy | vayadia | duro | nombre
  ordenJugInv: false,                  // true = orden al revés (de menos a más, o Z-A)
  grupoJug: "partidos",                // partidos | indiv (actuación individual): columnas de la tabla de jugadores
  ordenFed: "pj",                      // Federación › Equipo: columna por la que se ordena (pj | pg | pp | goles | tit | exp | ama | nombre)
  ordenFedInv: false,
  ordenFicha: "goles",                 // Jugadores en la ficha de un equipo de la Federación (nombre | pj | tit | goles | ama | exp)
  ordenFichaInv: false,
  grupo: "",                           // Otras ligas: id del grupo que se ve ("" = la Federación)
  subGrupo: "clasificacion",           // clasificacion | calendario | partidos | cruzada
  ctx: "mun",                          // liga que se ve: mun (Liga Municipal Chamartín, Gayolas) | fed (Federación, FS Chamberí)
  filtroFed: { j: "", e: [], estado: "todos", gay: false },   // Federación › Partidos › Liga (gay: solo FS Chamberí)
  clasifFed: "",                       // Federación › Clasificación: "" = actual; número = tras esa jornada
  filtroGrupo: { j: "", e: [], estado: "todos", gay: false },  // filtros de Otras ligas › Partidos (gay: solo el equipo destacado)
  clasifGrupo: "",                     // Otros grupos › Clasificación: "" = actual; número = tras esa jornada
  vueltas: {},                         // Partidos de un equipo: vuelta elegida (1 o 2) según liga|equipo|filtro, o por ficha
};

/* ---------- Consultas sobre los datos ---------- */
/** Grupo de Gayolas (los demás están en datos.grupos). */
const GRUPO_PROPIO = { id: "dm1", nombre: "Domingo Mañana 1", dia: 0 };
const grupoPorId = id => datos.grupos.find(g => g.id === id) || null;
/* Dos ligas, que se cambian desde el título de la barra de arriba: la Liga Municipal Chamartín (Gayolas, con
   Otros grupos) y la Federación (FS Chamberí). La Federación es un grupo más de datos.grupos, pero no sale en Otros grupos. */
const LIGA_FED = "fed";
const SUB_INICIAL = {};   // sección con la que se abre cada grupo (ninguno especial: mantiene la que había)
const SIN_PUESTOS_TOP = new Set(["fed"]);   // ligas en las que no se resaltan los dos primeros (la Federación)
/** Otros grupos: los de la liga municipal (sin la Federación). */
const gruposMunicipales = () => datos.grupos.filter(g => g.id !== LIGA_FED);
const grupoVisible = () => gruposMunicipales().find(g => g.id === ui.grupo) || gruposMunicipales()[0] || null;
/** Partidos de todos los grupos (el de Gayolas primero). */
const todosLosPartidos = () => [datos.partidos, ...datos.grupos.map(g => g.partidos)].flat();
const partidoPorId = id => datos.partidos.find(p => p.id === id) || datos.grupos.reduce((r, g) => r || g.partidos.find(p => p.id === id), null);
const equipoPorId = id => (calc && calc.todos && calc.todos.get(id)) || datos.equipos.find(e => e.id === id)
  || datos.grupos.reduce((r, g) => r || g.equipos.find(e => e.id === id), null);
/** Cálculos (clasificación, jornadas…) del grupo de un partido. */
const calcDe = p => (p && p.grupo && calcsGrupos[p.grupo]) || calc;
/** Una liga lista para las vistas: la de Gayolas o uno de los otros grupos.
 *  propio: id de Gayolas (solo en su grupo). filtro y clasif: estado de la vista (Partidos y Clasificación). */
function ligaPropia() {
  return { ...GRUPO_PROPIO, propio: EQUIPO_PROPIO, equipos: datos.equipos, partidos: datos.partidos, ajustesPuntos: datos.ajustesPuntos,
    descansos: {}, calc, filtro: ui.filtroLiga, clasif: ui.clasifJornada };
}
function ligaGrupo(g) {
  return { id: g.id, nombre: g.nombre, dia: g.dia, diaJornada: g.diaJornada, propio: null, destacado: g.destacado || null, equipos: g.equipos, partidos: g.partidos, ajustesPuntos: g.ajustesPuntos,
    descansos: g.descansos || {}, calc: calcsGrupos[g.id], filtro: ui.filtroGrupo, clasif: ui.clasifGrupo };
}
/** La Federación como liga principal (cuando se elige arriba): sus filtros y su clasificación son los suyos. */
function ligaFed() {
  const g = grupoPorId(LIGA_FED);
  return g ? { ...ligaGrupo(g), principal: true, filtro: ui.filtroFed, clasif: ui.clasifFed } : ligaPropia();
}
/** Liga principal que se ve (la municipal de Gayolas o la Federación, según lo elegido arriba). */
const ligaPrincipal = () => (ui.ctx === LIGA_FED && grupoPorId(LIGA_FED) ? ligaFed() : ligaPropia());
/** Liga de la pestaña que se ve (Otros grupos o la principal). */
const ligaVisible = () => (ui.tab === "grupos" && grupoVisible() ? ligaGrupo(grupoVisible()) : ligaPrincipal());
/** Dónde se guardan los filtros de Partidos › Liga y la clasificación elegida de la liga que se ve. */
const filtroClave = () => (ui.tab === "grupos" ? "filtroGrupo" : ui.ctx === LIGA_FED ? "filtroFed" : "filtroLiga");
const clasifClave = () => (ui.tab === "grupos" ? "clasifGrupo" : ui.ctx === LIGA_FED ? "clasifFed" : "clasifJornada");
const filtroVacio = () => ({ j: "", e: [], estado: "todos", gay: false });
/** Grupo al que pertenece un equipo (para los nombres de las listas). */
const grupoDeEquipo = id => datos.equipos.some(e => e.id === id) ? GRUPO_PROPIO : datos.grupos.find(g => g.equipos.some(e => e.id === id)) || null;
const nombreEq = id => (equipoPorId(id) || {}).nombre || "?";
const abrevEq = id => (equipoPorId(id) || {}).abrev || "?";
const esGay = p => p.local === EQUIPO_PROPIO || p.visitante === EQUIPO_PROPIO;
const rivalDe = p => (p.local === EQUIPO_PROPIO ? p.visitante : p.local);
const jugadorPorId = id => datos.jugadores.find(j => j.id === id);
const partidosGay = () => datos.partidos.filter(esGay).sort((a, b) => a.jornada - b.jornada);

const detalleVacio = () => ({ participantes: null, goles: [], descanso: null, arbitro: "", canas: [], expulsiones: [], premios: {}, cronica: "", convocatoria: {} });
/** Detalle de un partido de Gayolas para leer (no crea nada si no existe). */
function verDetalle(id) { return datos.detalleGayolas[id] || detalleVacio(); }
/** Detalle de un partido de Gayolas para editar (lo crea si no existe). */
function detalle(id) {
  if (!datos.detalleGayolas[id]) datos.detalleGayolas[id] = detalleVacio();
  const d = datos.detalleGayolas[id];
  if (!Array.isArray(d.goles)) d.goles = [];
  if (!Array.isArray(d.canas)) d.canas = [];
  if (!Array.isArray(d.expulsiones)) d.expulsiones = [];
  if (!d.premios || typeof d.premios !== "object") d.premios = {};
  if (typeof d.cronica !== "string") d.cronica = "";
  if (!d.convocatoria || typeof d.convocatoria !== "object") d.convocatoria = {};
  if (d.participantes !== null && !Array.isArray(d.participantes)) d.participantes = null;
  return d;
}

/** Recalcula todo lo derivado. Devuelve los avisos de eliminación / readmisión. */
/** Cálculos derivados de una liga: clasificación, cruces y jornadas (con su fecha y estado).
 *  registrar(r) deja el resultado accesible antes de calcular los estados (situacion lo necesita). */
function construirCalc(equipos, partidos, ajustes, registrar, opc = {}) {
  const r = calcularClasificacion(equipos, partidos, ajustes);
  r.ahora = Date.now();
  r.hoy = hoyMadrid();
  r.equipos = new Map(equipos.map(e => [e.id, e]));
  r.cruce = new Map(partidos.map(p => [p.local + "|" + p.visitante, p]));
  // Jornadas: fecha = la más repetida entre las fechas originales de sus partidos
  r.jornadas = new Map();
  partidos.forEach(p => {
    if (!r.jornadas.has(p.jornada)) r.jornadas.set(p.jornada, { num: p.jornada, partidos: [] });
    r.jornadas.get(p.jornada).partidos.push(p);
  });
  r.jornadas = new Map([...r.jornadas.entries()].sort((a, b) => a[0] - b[0]));
  r.jornadas.forEach(j => {
    const cuenta = {};
    j.partidos.forEach(p => { const d = (p.fecha || "").slice(0, 10); if (d) cuenta[d] = (cuenta[d] || 0) + 1; });
    j.fecha = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a] || a.localeCompare(b))[0] || "";
    // Jornada de fin de semana (Federación): se fecha en su domingo (o el día indicado) aunque haya partidos el sábado
    if (j.fecha && opc.diaJornada != null) {
      const f = parseFecha(j.fecha), d = new Date(Date.UTC(f.y, f.mo - 1, f.d));
      let delta = (opc.diaJornada - d.getUTCDay() + 7) % 7;
      if (delta > 3) delta -= 7;
      j.fecha = new Date(d.getTime() + delta * 86400000).toISOString().slice(0, 10);
    }
  });
  registrar(r);
  let proximaMarcada = false;
  r.jornadas.forEach(j => {
    const sits = j.partidos.map(situacion);
    j.conResultado = sits.filter(s => s.tipo === "jugado" || s.tipo === "inc").length;
    j.sinResultado = sits.filter(s => s.tipo === "pendiente").length;
    j.reprogramados = j.partidos.filter(p => p.fechaReprogramada || p.estado === "aplazado").length;
    j.jugada = (j.fecha && j.fecha < r.hoy) || j.conResultado === j.partidos.length;
    j.estado = j.jugada ? "jugada" : (!proximaMarcada ? "proxima" : "pendiente");
    if (!j.jugada && !proximaMarcada) proximaMarcada = true;
  });
  return r;
}
let calcsGrupos = {};          // cálculos de los otros grupos, por id de grupo
function recalcular() {
  const eliminadosDe = () => new Set([calc, ...Object.values(calcsGrupos)].flatMap(c => [...c.eliminados.keys()]));
  const antes = calc ? eliminadosDe() : null;
  construirCalc(datos.equipos, datos.partidos, datos.ajustesPuntos, r => { calc = r; });
  const nuevos = {};
  datos.grupos.forEach(g => construirCalc(g.equipos, g.partidos, g.ajustesPuntos, r => { nuevos[g.id] = r; calcsGrupos[g.id] = r; }, { diaJornada: g.diaJornada }));
  calcsGrupos = nuevos;
  calc.todos = new Map([...datos.equipos, ...datos.grupos.flatMap(g => g.equipos)].map(e => [e.id, e]));
  const avisos = [];
  if (antes) {
    const ahora = eliminadosDe();
    ahora.forEach(id => { if (!antes.has(id)) avisos.push(`${nombreEq(id)} queda eliminado de la liga`); });
    antes.forEach(id => { if (!ahora.has(id)) avisos.push(`${nombreEq(id)} vuelve a la liga`); });
  }
  return avisos;
}

/** Situación visible de un partido en este momento. */
function situacion(p) {
  const fe = fechaEfectiva(p);
  const t = instante(fe);
  const C = calcDe(p);
  const j = C.jornadas.get(p.jornada);
  const s = { tipo: "futuro", anulado: C.anulados.has(p.id), fecha: fe, reprogramado: !!p.fechaReprogramada,
    jornadaPasada: !!(j && j.fecha && j.fecha < calc.hoy) };
  if (resultadoValido(p)) s.tipo = p.estado === "incomparecencia" ? "inc" : "jugado";
  else if (p.estado === "aplazado" && !p.fechaReprogramada) s.tipo = "aplazado";
  else if (Number.isFinite(t) && t <= calc.ahora) s.tipo = "pendiente";
  return s;
}
const tieneResultado = s => s.tipo === "jugado" || s.tipo === "inc";
/** Partidos de una liga con el resultado pendiente de actualizar: sin resultado (y no anulados) cuando ya ha
 *  transcurrido su jornada, es decir, cuando ha acabado el último partido de esa liga de ese día (un aplazado, el día
 *  en que se juega). El aviso dura hasta que llega el resultado (la web del Ayuntamiento, el lunes o el martes). */
const DURACION_PARTIDO = 60 * 60000;
function partidosPorActualizar(partidos = datos.partidos) {
  const fin = {};   // día → cuándo acaba el último partido de esa liga ese día
  partidos.forEach(p => {
    const fe = fechaEfectiva(p);
    if (!fe) return;
    const d = fe.slice(0, 10), t = fe.length > 10 ? instante(fe) + DURACION_PARTIDO : instante(d + "T23:59");
    if (Number.isFinite(t)) fin[d] = Math.max(fin[d] === undefined ? -Infinity : fin[d], t);
  });
  return partidos.filter(p => { const s = situacion(p); return s.tipo === "pendiente" && !s.anulado && fin[diaPartido(p)] <= calc.ahora; });
}
/** Ligas municipales (la de Gayolas y los otros grupos) con resultados de jornada pendientes de actualizar. */
const ligasPorActualizar = () => [{ id: "", nombre: "Gayolas", partidos: datos.partidos }, ...gruposMunicipales()]
  .map(L => ({ id: L.id, nombre: L.nombre, pend: partidosPorActualizar(L.partidos) })).filter(L => L.pend.length);
/** Jornadas de una lista de partidos, ordenadas. */
const jornadasDe = lista => [...new Set(lista.map(p => p.jornada))].sort((a, b) => a - b);
/** «jornada 8» o «jornadas 7 y 8». */
const textoJornadas = js => js.length === 1 ? `jornada ${js[0]}` : `jornadas ${js.slice(0, -1).join(", ")} y ${js[js.length - 1]}`;
const textoFaltan = n => n === 1 ? "falta 1 resultado" : `faltan ${n} resultados`;
/** «J8» o «J4 y J8» (para el aviso corto de Inicio). */
const jornadasCorto = js => js.length === 1 ? `J${js[0]}` : `${js.slice(0, -1).map(j => "J" + j).join(", ")} y J${js[js.length - 1]}`;

/** Día (AAAA-MM-DD) en que se juega un partido (la nueva fecha si se aplazó). */
const diaPartido = p => (fechaEfectiva(p) || "").slice(0, 10);
/** Partido «siguiente» de Gayolas. El día del partido sigue siéndolo todo el día (aunque ya haya empezado o acabado). */
function proximoGay(lista = partidosGay()) {
  const deHoy = lista.find(p => diaPartido(p) === calc.hoy && situacion(p).tipo !== "aplazado");
  if (deHoy) return deHoy;
  const futuros = lista.filter(p => situacion(p).tipo === "futuro")
    .sort((a, b) => instante(fechaEfectiva(a)) - instante(fechaEfectiva(b)));
  return futuros[0] || lista.filter(p => situacion(p).tipo === "pendiente").pop() || lista[lista.length - 1] || null;
}

/** Próximo partido del equipo destacado de otra liga (FS Chamberí, en la Federación), si queda alguno. */
function proximoDestacado(gid = LIGA_FED) {
  const g = grupoPorId(gid), e = g && g.destacado;
  if (!e) return null;
  const p = proximoGay(g.partidos.filter(x => x.local === e || x.visitante === e).sort((a, b) => a.jornada - b.jornada));
  return p && (!esPasado(situacion(p)) || diaPartido(p) === calc.hoy) ? p : null;
}
/** Partido del destacado (FS Chamberí) del mismo fin de semana que un partido de Gayolas: el que se juega
 *  ese sábado o domingo (con día y hora ya confirmados) o, si no, el de la jornada de ese domingo (aunque sea otro día). */
function destacadoDelFinde(pg, gid = LIGA_FED) {
  const g = grupoPorId(gid), e = g && g.destacado, d = pg ? diaPartido(pg) : "";
  if (!e || !d) return null;
  const f = parseFecha(d), base = Date.UTC(f.y, f.mo - 1, f.d);
  const dom = new Date(base + ((7 - new Date(base).getUTCDay()) % 7) * 86400000).toISOString().slice(0, 10);
  const sab = new Date(Date.parse(dom) - 86400000).toISOString().slice(0, 10);
  const suyos = g.partidos.filter(p => p.local === e || p.visitante === e), cg = calcsGrupos[g.id];
  return suyos.find(p => [sab, dom].includes(diaPartido(p)) && (fmtHora(fechaEfectiva(p)) || p.fechaReprogramada))
    || suyos.find(p => !p.fechaReprogramada && cg && (cg.jornadas.get(p.jornada) || {}).fecha === dom) || null;
}
/** ¿Coinciden el próximo partido de Gayolas (pg) y el del destacado (pc)?
 *  verde: otro día · amarillo: el mismo día · rojo: el mismo día y el del destacado empieza hasta 2 h después
 *  del de Gayolas, o el de Gayolas hasta 3 h después del suyo · pend: aún no se sabe el día del del destacado. */
function coincidencia(pg, pc) {
  if (!pg || !pc) return null;
  const fG = fechaEfectiva(pg), fC = fechaEfectiva(pc), hG = fmtHora(fG), hC = fmtHora(fC);
  const g = grupoPorId(pc.grupo);
  if (!hC && g && g.diaJornada != null && !pc.fechaReprogramada) return { c: "pend", txt: "Día y hora por confirmar" };
  if (diaPartido(pg) !== diaPartido(pc)) return { c: "verde", txt: "Otro día que Gayolas" };
  if (hG && hC) {
    const dif = (instante(fC) - instante(fG)) / 60000;   // minutos del inicio del de Gayolas al del destacado
    if ((dif >= 0 && dif <= 120) || (dif < 0 && -dif <= 180)) return { c: "rojo", txt: "Mismo día y horas que se pisan" };
  }
  return { c: "amarillo", txt: "Mismo día que Gayolas" };
}

/* =====================================================================
   6. HISTORIAL (botón atrás del móvil) Y CAPAS (hojas y diálogos)
   Cada detalle, diálogo o salto a una ficha añade una entrada al
   historial; el botón atrás (o ←) la deshace.
   ===================================================================== */
const pila = [];
const overlays = [];
let historialOk = true;
let esperandoPop = false;
let trasAtras = [];

function empujar(deshacer) {
  pila.push(deshacer);
  if (historialOk) { try { history.pushState({ n: pila.length }, ""); } catch (e) { historialOk = false; } }
  actualizarBotonAtras();
}
function ejecutarTrasAtras() { const fns = trasAtras; trasAtras = []; fns.forEach(f => f()); }
function atras(luego) {
  if (luego) trasAtras.push(luego);
  if (!pila.length) return ejecutarTrasAtras();
  // Solo se usa history.back() si la entrada actual es nuestra (así nunca se sale de la página).
  const nuestra = historialOk && history.state && history.state.n === pila.length;
  if (!nuestra) { pila.pop()(); actualizarBotonAtras(); return ejecutarTrasAtras(); }
  const n = pila.length;
  esperandoPop = true;
  history.back();
  setTimeout(() => {          // por si el navegador no emite popstate (p. ej. dentro de un iframe aislado)
    if (esperandoPop && pila.length === n) {
      historialOk = false; esperandoPop = false;
      pila.pop()(); actualizarBotonAtras(); ejecutarTrasAtras();
    }
  }, 700);
}
function cerrarTodo(luego, hasta = 0) {
  const k = overlays.length - hasta;
  if (!k) { if (luego) luego(); return; }
  if (luego) trasAtras.push(luego);
  if (historialOk && history.state && history.state.n === pila.length) { esperandoPop = true; history.go(-k); setTimeout(() => { if (esperandoPop) { historialOk = false; esperandoPop = false; while (overlays.length && pila.length) pila.pop()(); actualizarBotonAtras(); ejecutarTrasAtras(); } }, 700); }
  else { for (let i = 0; i < k; i++) pila.pop()(); actualizarBotonAtras(); ejecutarTrasAtras(); }
}
window.addEventListener("popstate", e => {
  esperandoPop = false;
  const n = (e.state && e.state.n) || 0;
  while (pila.length > n) pila.pop()();
  actualizarBotonAtras();
  ejecutarTrasAtras();
});
function actualizarBotonAtras() {
  const b = $("#btn-atras");
  const arriba = pila[pila.length - 1];
  // Solo se muestra si lo último que se puede deshacer es un salto de vista (no una hoja o diálogo)
  const ver = pila.length > overlays.length && !!arriba && (!arriba.visible || arriba.visible());
  b.hidden = !ver;
  b.setAttribute("aria-label", (ver && arriba.etiqueta) || "Volver");   // p. ej. «Salir de Otras ligas»
  $("#appbar-inner").classList.toggle("con-atras", ver);
}

function abrirOverlay(cfg) {
  // cabDer: botones a la derecha del título; trasPintar(cuerpo): tras pintar el contenido (ya en la página);
  // pie: texto o función (si es función, se vuelve a pintar con el contenido)
  const { tipo = "sheet", titulo = "", contenido, pie = "", acciones = {}, alEntrada = null, alCambio = null, alCerrar = null, refrescable = false, cabDer = "", trasPintar = null } = cfg;
  const el = document.createElement("div");
  el.className = `ov ov--${tipo}`;
  const idT = nuevoId("t");
  el.innerHTML = `<div class="ov__scrim" data-action="ov-cerrar"></div>
    <section class="ov__panel" role="dialog" aria-modal="true" ${titulo ? `aria-labelledby="${idT}"` : `aria-label="Diálogo"`} tabindex="-1">
      ${titulo ? `<header class="ov__head"><button class="icon-btn tap" data-action="ov-cerrar" aria-label="Volver">${ic("back")}</button><h2 class="ov__title" id="${idT}">${titulo}</h2>${cabDer}</header>` : ""}
      <div class="ov__body"></div>
      ${pie ? `<footer class="ov__foot">${typeof pie === "function" ? pie() : pie}</footer>` : ""}
    </section>`;
  const o = { el, acciones, alEntrada, alCambio, alCerrar, refrescable, cuerpo: $(".ov__body", el), contenido };
  o.pintar = () => {
    const y = o.cuerpo.scrollTop; o.cuerpo.innerHTML = o.contenido(); o.cuerpo.scrollTop = y;
    if (typeof pie === "function") { const f = $(".ov__foot", el); if (f) f.innerHTML = pie(); }
    if (trasPintar && el.isConnected) trasPintar(o.cuerpo);
  };
  o.pintar();
  el.style.zIndex = String(200 + overlays.length * 2);
  document.body.appendChild(el);
  overlays.push(o);
  if (trasPintar) trasPintar(o.cuerpo);
  document.body.style.overflow = "hidden";
  empujar(() => cerrarOverlay(o));
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("abierto")));
  setTimeout(() => { const f = $("[autofocus]", el); (f || $(".ov__panel", el)).focus({ preventScroll: true }); }, 60);
  return o;
}
function cerrarOverlay(o) {
  const i = overlays.indexOf(o);
  if (i < 0) return;
  overlays.splice(i, 1);
  o.el.classList.remove("abierto");
  setTimeout(() => o.el.remove(), 260);
  if (!overlays.length) document.body.style.overflow = "";
  if (o.alCerrar) o.alCerrar();
}
function refrescarOverlays() { overlays.forEach(o => { if (o.refrescable) o.pintar(); }); }

/* ---------- Snackbar ---------- */
const colaAvisos = [];
let avisoEnCurso = false;
function avisar(texto) { colaAvisos.push(texto); if (!avisoEnCurso) siguienteAviso(); }
function siguienteAviso() {
  const sb = $("#snackbar");
  if (!colaAvisos.length) { avisoEnCurso = false; return; }
  avisoEnCurso = true;
  sb.textContent = colaAvisos.shift();
  sb.classList.add("visible");
  setTimeout(() => { sb.classList.remove("visible"); setTimeout(siguienteAviso, 250); }, 2800);
}

/** Tras cambiar datos que afectan a la clasificación: guarda, recalcula y repinta todo. */
function aplicarCambios(mensaje, sinCambios) {
  guardar(sinCambios);
  const avisos = recalcular();
  render();
  refrescarOverlays();
  return [mensaje, ...avisos].filter(Boolean);
}

