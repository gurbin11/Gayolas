
/* =====================================================================
   2. CONSTANTES
   ===================================================================== */
const EQUIPO_PROPIO = "gay";                 // id de Gayolas en DATOS_INICIALES.equipos
const ULTIMA_JORNADA_PRIMERA_VUELTA = 9;     // Primera vuelta = J1–J9; segunda vuelta = J10 en adelante
const INCOMPARECENCIAS_PARA_ELIMINAR = 2;
const PUNTOS = { victoria: 3, empate: 1, derrota: 0, penalizacionIncomparecencia: -2 };
const CLAVE_STORAGE = "ligaChamartin.gayolas.v1";  // clave versionada de localStorage
const VERSION_APP = "@@VERSION_APP@@";   // fecha de esta versión de la app (la pone el montaje); sirve para no publicar encima de una más nueva
const ZONA_HORARIA = "Europe/Madrid";
// Equivalencia aplicada al extraer el calendario (los datos ya guardan el nombre corto):
const EQUIVALENCIA_CAMPOS = {
  "CDM Chamartín: PAB FS": "Polideportivo",
  "IDB SANTA HORTENSIA:EXT:FS:1 - CHAMARTIN": "IBM",
  "IDB ROSA JARDON:EXT:FS:1 - CHAMARTIN": "Rosa Jardón",
  "IDB MARCENADO:EXT:FS:1 - CHAMARTIN": "Marcenado",
  "CCN S.RAMON Y S.ANTONIO:EXT:FS:1 - CHAMARTIN": "San Ramón y San Antonio",
  "IDB PADRE CLARET:EXT:FS:1/ - CHAMARTIN": "Padre Claret",
  "Pista exteriorTechada Futbol Sala Moratalaz": "Moratalaz",
};
// Nombre de cada equipo en la web de Deportes del Ayuntamiento (para «Actualizar desde la web»,
// aunque en la app se le cambie el nombre). Los nombres que no estén aquí se preguntan y se recuerdan.
const NOMBRES_WEB_EQUIPOS = {
  gay: "Gayolas", abl: "All Blacks", alc: "Alcantaras", basi: "BASI", cat: "Catacrokers FC",
  ceb: "LOS CEBOLLITAS", mojo: "MOJO PICON", mvc: "MV CHAMARTIN", pan: "PANTHERS", q107: "Q-107",
};
// La lista de campos (nombre y abreviatura) vive en los datos (datos.campos) y se edita en Ajustes › Campos.
const ESTADOS = { programado: "Programado", jugado: "Jugado", aplazado: "Aplazado", incomparecencia: "Incomparecencia" };
const MOTIVOS_BAJA = ["Lesión", "Viaje", "Sanción", "Otro"];
// Destacados de cada partido jugado de Gayolas: [clave, nombre, icono]
const PREMIOS = [["crack", "El crack", "estrella"], ["dandy", "El dandy", "dandy"], ["vayadia", "Vaya día", "vayadia"], ["duro", "El duro", "duro"]];

/* =====================================================================
   3. FECHAS (siempre en hora de Madrid)
   Las fechas se guardan como texto local de Madrid: "AAAA-MM-DDTHH:MM"
   (o "AAAA-MM-DD" si no se conoce la hora). Para saber si un partido es
   pasado o futuro se convierte a instante absoluto y se compara con la
   hora actual del dispositivo (Date.now()), nunca con una fecha fija.
   ===================================================================== */
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const MESES_LARGOS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function parseFecha(s) {
  if (!s || typeof s !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(s);
  if (!m) return null;
  return { y: +m[1], mo: +m[2], d: +m[3], h: m[4] ? +m[4] : 0, mi: m[5] ? +m[5] : 0, conHora: !!m[4] };
}

let _fmtMadrid = null;
function partesMadrid(ms) {
  // Devuelve la fecha y hora de pared en Madrid para un instante dado.
  try {
    if (!_fmtMadrid) {
      _fmtMadrid = new Intl.DateTimeFormat("en-US", {
        timeZone: ZONA_HORARIA, hourCycle: "h23",
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
      });
    }
    const o = {};
    _fmtMadrid.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; });
    return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
  } catch (e) {
    // Respaldo sin Intl: regla de horario de verano de la UE (CET/CEST).
    const d = new Date(ms + offsetUE(ms));
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() };
  }
}
function offsetUE(ms) {
  const y = new Date(ms).getUTCFullYear();
  const ultDomingo = (mes) => { const d = new Date(Date.UTC(y, mes + 1, 0)); return Date.UTC(y, mes, d.getUTCDate() - d.getUTCDay(), 1); };
  return (ms >= ultDomingo(2) && ms < ultDomingo(9)) ? 7200000 : 3600000;
}
function offsetMadrid(ms) {
  const p = partesMadrid(ms);
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
}
/** Convierte "AAAA-MM-DDTHH:MM" (hora de Madrid) en milisegundos absolutos. */
function instante(s) {
  const f = parseFecha(s);
  if (!f) return NaN;
  const local = Date.UTC(f.y, f.mo - 1, f.d, f.h, f.mi);
  let t = local - offsetMadrid(local);
  t = local - offsetMadrid(t);
  return t;
}
function hoyMadrid() {
  const p = partesMadrid(Date.now());
  return `${p.y}-${String(p.mo).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}
function diaSemana(f) { return new Date(Date.UTC(f.y, f.mo - 1, f.d)).getUTCDay(); }
/** "dom 14 dic" */
function fmtDia(s) { const f = parseFecha(s); return f ? `${DIAS[diaSemana(f)]} ${f.d} ${MESES[f.mo - 1]}` : "Sin fecha"; }
/** "10:00" */
function fmtHora(s) { const f = parseFecha(s); return f && f.conHora ? `${String(f.h).padStart(2, "0")}:${String(f.mi).padStart(2, "0")}` : ""; }
/** "dom 14 dic · 10:00" */
function fmtFecha(s) { const h = fmtHora(s); return h ? `${fmtDia(s)} · ${h}` : fmtDia(s); }

/* =====================================================================
   4. LÓGICA DE LA LIGA (funciones puras: no tocan la interfaz)
   ===================================================================== */

/** Un partido tiene resultado válido si está jugado con los dos marcadores
 *  o si es una incomparecencia con el equipo que no se presentó. */
function resultadoValido(p) {
  if (p.estado === "jugado") return Number.isInteger(p.golesLocal) && Number.isInteger(p.golesVisitante);
  if (p.estado === "incomparecencia") return p.noPresentado === p.local || p.noPresentado === p.visitante;
  return false;
}
/** Fecha en la que se juega realmente (la reprogramada si existe). */
function fechaEfectiva(p) { return p.fechaReprogramada || p.fecha || null; }
/** La vuelta depende del número de jornada, no de la fecha (un aplazado sigue en su jornada). */
function esPrimeraVuelta(p) { return p.jornada <= ULTIMA_JORNADA_PRIMERA_VUELTA; }

/** Aportación de un partido (con resultado válido) a un equipo.
 *  Incomparecencia: cuenta como jugado para los dos; el que se presentó gana (3 pts);
 *  el que no se presentó pierde y se le restan 2 pts; ninguno suma goles. */
function aportacion(p, equipoId) {
  const r = { pj: 1, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, pts: 0, res: "" };
  if (p.estado === "incomparecencia") {
    if (p.noPresentado === equipoId) { r.pp = 1; r.pts = PUNTOS.derrota + PUNTOS.penalizacionIncomparecencia; r.res = "D"; }
    else { r.pg = 1; r.pts = PUNTOS.victoria; r.res = "V"; }
    return r;
  }
  const local = p.local === equipoId;
  r.gf = local ? p.golesLocal : p.golesVisitante;
  r.gc = local ? p.golesVisitante : p.golesLocal;
  if (r.gf > r.gc) { r.pg = 1; r.pts = PUNTOS.victoria; r.res = "V"; }
  else if (r.gf === r.gc) { r.pe = 1; r.pts = PUNTOS.empate; r.res = "E"; }
  else { r.pp = 1; r.pts = PUNTOS.derrota; r.res = "D"; }
  return r;
}
/** "V" | "E" | "D" | null desde el punto de vista de un equipo. */
function resultadoPara(p, equipoId) { return resultadoValido(p) ? aportacion(p, equipoId).res : null; }

/**
 * ELIMINACIÓN POR INCOMPARECENCIAS
 * - Un equipo con 2 incomparecencias queda eliminado.
 * - Se ordenan sus incomparecencias por número de jornada y se mira la 2.ª:
 *     · 2.ª en la primera vuelta (J ≤ 9)  → ambas en la 1.ª vuelta → se anulan TODOS sus partidos.
 *     · 2.ª en la segunda vuelta (J ≥ 10) → se mantienen sus resultados de la 1.ª vuelta y se
 *       anulan todos sus partidos de la 2.ª vuelta (jugados y pendientes).
 * - Se calcula siempre desde los resultados: si se corrige una incomparecencia, el equipo vuelve.
 * Devuelve { eliminados: Map(equipoId → {tipo:"total"|"segunda", jornadas:[...]}), anulados: Set(partidoId) }
 *
 * Casos de prueba (ver pruebasLiga(), I1–I4):
 *   I1. 1 incomparecencia de A (J2): A no queda eliminado; PJ cuenta, A suma -2 y el rival +3, sin goles.
 *   I2. 2 incomparecencias de A en la 1.ª vuelta (J1 y J3): A eliminado (tipo "total"); se anulan
 *       todos sus partidos (también el B–A 4-1 de J10 y el pendiente de J12). B y C solo cuentan B–C.
 *   I3. A no se presenta en J1 (1.ª vuelta) y en J12 (2.ª vuelta): eliminado (tipo "segunda"); se
 *       mantienen J1 (B gana, A -2) y J3 (A gana 3-1 a C); se anulan J10 (B–A 2-2) y J12.
 *   I4. Igual que I2 pero corrigiendo J3 a jugado: A deja de estar eliminado y no hay anulados.
 */
function calcularEliminaciones(partidos) {
  const porEquipo = new Map();
  partidos.forEach(p => {
    if (p.estado === "incomparecencia" && resultadoValido(p)) {
      if (!porEquipo.has(p.noPresentado)) porEquipo.set(p.noPresentado, []);
      porEquipo.get(p.noPresentado).push(p);
    }
  });
  const eliminados = new Map();
  const anulados = new Set();
  porEquipo.forEach((lista, equipoId) => {
    if (lista.length < INCOMPARECENCIAS_PARA_ELIMINAR) return;
    lista.sort((a, b) => a.jornada - b.jornada || (instante(fechaEfectiva(a)) || 0) - (instante(fechaEfectiva(b)) || 0));
    const decisiva = lista[INCOMPARECENCIAS_PARA_ELIMINAR - 1];
    const tipo = esPrimeraVuelta(decisiva) ? "total" : "segunda";
    eliminados.set(equipoId, { tipo, jornadas: lista.map(p => p.jornada) });
    partidos.forEach(p => {
      if (p.local !== equipoId && p.visitante !== equipoId) return;
      if (tipo === "total" || !esPrimeraVuelta(p)) anulados.add(p.id);
    });
  });
  return { eliminados, anulados };
}

/** Orden por criterios generales: diferencia de goles, goles a favor y orden alfabético. */
function ordenarPorGeneral(grupo) {
  return [...grupo].sort((a, b) => (b.dg - a.dg) || (b.gf - a.gf) ||
    a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
}

/**
 * DESEMPATE (mismo método para 2, 3, 4 o más equipos empatados a puntos)
 * 1. Enfrentamientos directos, SOLO si ya se han jugado todos los partidos del calendario entre
 *    los empatados (ida y vuelta, sin contar anulados). Minitabla ordenada por:
 *      a. puntos en esos partidos (misma puntuación que la liga, incomparecencias incluidas);
 *      b. diferencia de goles en esos partidos.
 * 2. Diferencia de goles general: si falta algún partido entre ellos se va directamente aquí; si tras
 *    el punto 1 siguen empatados algunos, los ya separados mantienen su orden y este criterio solo
 *    ordena a los que siguen empatados (sin repetir con ellos el enfrentamiento directo).
 * 3. Más goles a favor en general y, por último, orden alfabético.
 *
 * Casos de prueba (ver pruebasLiga(), D1–D3):
 *   D1. Empate a 2 (A y B, 7 pts) con la ida y la vuelta jugadas: A gana el directo (4 pts a 1)
 *       aunque B tiene mejor DG general (+12 frente a +1) → A, B.
 *   D2. Empate a 3 (A, B y C, 10 pts) con los 6 directos jugados: A gana la minitabla (8 pts);
 *       B y C empatan en la minitabla (4 pts, DG -1) → se ordenan por DG general: B (+5), C (+2).
 *       Resultado A, B, C, aunque B tiene mejor DG general que A.
 *   D3. Empate a 2 (A y B, 3 pts) con la vuelta B–A pendiente: no se aplica el directo (que
 *       favorecería a A, 3-0); decide la DG general: B (+2) por delante de A (+1).
 */
function desempatar(grupo, partidos, anulados) {
  const ids = new Set(grupo.map(f => f.id));
  const entre = partidos.filter(p => !anulados.has(p.id) && ids.has(p.local) && ids.has(p.visitante));
  const completos = entre.length > 0 && entre.every(resultadoValido);
  if (!completos) {
    return { orden: ordenarPorGeneral(grupo), criterio: "general", pendientes: entre.filter(p => !resultadoValido(p)).length };
  }
  const mini = new Map(grupo.map(f => [f.id, { pts: 0, dg: 0 }]));
  entre.forEach(p => {
    [p.local, p.visitante].forEach(id => {
      const a = aportacion(p, id);
      const m = mini.get(id);
      m.pts += a.pts; m.dg += a.gf - a.gc;
    });
  });
  const clave = f => mini.get(f.id);
  const ordenado = [...grupo].sort((a, b) => (clave(b).pts - clave(a).pts) || (clave(b).dg - clave(a).dg));
  const orden = [];
  for (let i = 0; i < ordenado.length;) {
    let j = i;
    while (j + 1 < ordenado.length && clave(ordenado[j + 1]).pts === clave(ordenado[i]).pts && clave(ordenado[j + 1]).dg === clave(ordenado[i]).dg) j++;
    const sub = ordenado.slice(i, j + 1);
    orden.push(...(sub.length > 1 ? ordenarPorGeneral(sub) : sub));
    i = j + 1;
  }
  return { orden, criterio: "directo", mini };
}

/**
 * CLASIFICACIÓN
 * - Victoria 3, empate 1, derrota 0; incomparecencia según aportacion(); ajustes manuales sumados.
 * - No cuentan: partidos sin resultado válido (p. ej. «Pendiente de resultado») ni anulados.
 * - Equipos activos ordenados por puntos y desempate; eliminados al final, sin posición.
 * - "ultimos": hasta 5 resultados (V/E/D) por fecha efectiva, el más reciente al final.
 */
function calcularClasificacion(equipos, partidos, ajustes) {
  const { eliminados, anulados } = calcularEliminaciones(partidos);
  const filas = new Map(equipos.map(e => [e.id, {
    id: e.id, nombre: e.nombre, abrev: e.abrev,
    pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dg: 0, pts: 0, ajuste: 0,
    ultimos: [], eliminado: eliminados.has(e.id), pos: null,
  }]));
  const computables = partidos
    .filter(p => !anulados.has(p.id) && resultadoValido(p) && filas.has(p.local) && filas.has(p.visitante))
    .sort((a, b) => ((instante(fechaEfectiva(a)) || 0) - (instante(fechaEfectiva(b)) || 0)) || a.jornada - b.jornada);
  computables.forEach(p => {
    [p.local, p.visitante].forEach(id => {
      const f = filas.get(id), a = aportacion(p, id);
      f.pj += a.pj; f.pg += a.pg; f.pe += a.pe; f.pp += a.pp; f.gf += a.gf; f.gc += a.gc; f.pts += a.pts;
      f.ultimos.push({ res: a.res, partidoId: p.id });
    });
  });
  (ajustes || []).forEach(a => {
    const f = filas.get(a.equipo);
    if (f && Number.isFinite(a.puntos)) { f.ajuste += a.puntos; f.pts += a.puntos; }
  });
  filas.forEach(f => { f.dg = f.gf - f.gc; f.ultimos = f.ultimos.slice(-5); });

  const activos = [...filas.values()].filter(f => !f.eliminado).sort((a, b) => b.pts - a.pts);
  const desempates = [];
  const orden = [];
  for (let i = 0; i < activos.length;) {
    let j = i;
    while (j + 1 < activos.length && activos[j + 1].pts === activos[i].pts) j++;
    const grupo = activos.slice(i, j + 1);
    if (grupo.length > 1) {
      const r = desempatar(grupo, partidos, anulados);
      orden.push(...r.orden);
      desempates.push({ equipos: r.orden.map(f => f.id), pts: grupo[0].pts, criterio: r.criterio, pendientes: r.pendientes || 0 });
    } else orden.push(grupo[0]);
    i = j + 1;
  }
  orden.forEach((f, i) => { f.pos = i + 1; });
  const elim = ordenarPorGeneral([...filas.values()].filter(f => f.eliminado)).sort((a, b) => b.pts - a.pts);
  return { filas: [...orden, ...elim], porId: filas, eliminados, anulados, desempates };
}

/* ---------------------------------------------------------------------
   Casos de prueba. Ejecuta pruebasLiga() en la consola del navegador:
   devuelve la lista de casos con ok: true/false y muestra una tabla.
   --------------------------------------------------------------------- */
function pruebasLiga() {
  const eq = ids => ids.map(id => ({ id, nombre: id, abrev: id }));
  const fechaJ = j => `2026-${String(1 + Math.floor((j - 1) / 28)).padStart(2, "0")}-${String(((j - 1) % 28) + 1).padStart(2, "0")}T10:00`;
  let n = 0;
  const P = (j, l, v, gl, gv) => ({ id: "t" + (++n), jornada: j, local: l, visitante: v, fecha: fechaJ(j), campo: "",
    golesLocal: gl === undefined ? null : gl, golesVisitante: gv === undefined ? null : gv,
    estado: gl === undefined ? "programado" : "jugado", noPresentado: null, fechaReprogramada: null });
  const INC = (j, l, v, ausente) => ({ ...P(j, l, v), estado: "incomparecencia", noPresentado: ausente });
  const orden = r => r.filas.map(f => f.id).join(",");
  const fila = (r, id) => r.porId.get(id);
  const casos = [];
  const caso = (nombre, ok, detalle) => casos.push({ caso: nombre, ok: !!ok, detalle });

  // D1 — empate a 2 con el directo completo
  let r = calcularClasificacion(eq(["A", "B", "C"]), [
    P(1, "A", "B", 2, 1), P(10, "B", "A", 1, 1),
    P(2, "A", "C", 0, 1), P(11, "C", "A", 1, 2),
    P(3, "B", "C", 8, 0), P(12, "C", "B", 0, 5),
  ], []);
  caso("D1 empate a 2, directo completo", orden(r) === "A,B,C" && fila(r, "A").pts === 7 && fila(r, "B").pts === 7, orden(r));

  // D2 — empate a 3 con el directo completo; B y C siguen empatados → DG general
  r = calcularClasificacion(eq(["A", "B", "C", "D"]), [
    P(1, "A", "B", 1, 0), P(10, "B", "A", 2, 2),
    P(2, "A", "C", 1, 0), P(11, "C", "A", 2, 2),
    P(3, "B", "C", 3, 1), P(12, "C", "B", 3, 1),
    P(4, "A", "D", 0, 0), P(13, "D", "A", 1, 1),
    P(5, "B", "D", 5, 0), P(14, "D", "B", 0, 1),
    P(6, "C", "D", 2, 0), P(15, "D", "C", 0, 1),
  ], []);
  caso("D2 empate a 3, directo completo", orden(r) === "A,B,C,D" && [fila(r, "A").pts, fila(r, "B").pts, fila(r, "C").pts].join() === "10,10,10" && fila(r, "B").dg === 5, orden(r));

  // D3 — empate a 2 con un partido pendiente entre ellos → DG general
  r = calcularClasificacion(eq(["A", "B", "C"]), [
    P(1, "A", "B", 3, 0), P(10, "B", "A"),
    P(2, "A", "C", 0, 1), P(11, "C", "A", 1, 0),
    P(3, "B", "C", 6, 0), P(12, "C", "B", 1, 0),
  ], []);
  caso("D3 empate a 2 con directo pendiente", orden(r) === "C,B,A" && r.desempates[0].criterio === "general", orden(r));

  // I1 — una incomparecencia
  r = calcularClasificacion(eq(["A", "B", "C"]), [
    P(1, "A", "B", 2, 1), INC(2, "A", "C", "A"), P(3, "B", "C", 1, 1), P(10, "B", "A", 0, 0),
    P(11, "C", "B"), P(12, "C", "A"),
  ], []);
  let a = fila(r, "A"), c = fila(r, "C");
  caso("I1 una incomparecencia", !a.eliminado && a.pj === 3 && a.pts === 2 && a.gf === 2 && a.gc === 1 && c.pts === 4 && c.gf === 1 && c.gc === 1 && r.anulados.size === 0,
    `A ${a.pj}PJ ${a.pts}pts ${a.gf}-${a.gc} · C ${c.pts}pts`);

  // I2 — dos incomparecencias en la primera vuelta
  const baseI2 = [INC(1, "A", "B", "A"), P(2, "B", "C", 2, 0), INC(3, "C", "A", "A"), P(10, "B", "A", 4, 1), P(11, "C", "B"), P(12, "A", "C")];
  r = calcularClasificacion(eq(["A", "B", "C"]), baseI2, []);
  let b = fila(r, "B"); a = fila(r, "A"); c = fila(r, "C");
  caso("I2 dos incomparecencias en 1.ª vuelta", a.eliminado && r.eliminados.get("A").tipo === "total" && r.anulados.size === 4 &&
    a.pj === 0 && b.pj === 1 && b.pts === 3 && b.gf === 2 && c.pts === 0 && orden(r) === "B,C,A",
    `anulados ${r.anulados.size} · B ${b.pts}pts · ${orden(r)}`);

  // I3 — una en la primera vuelta y otra en la segunda
  r = calcularClasificacion(eq(["A", "B", "C"]), [
    INC(1, "A", "B", "A"), P(2, "B", "C", 2, 0), P(3, "C", "A", 1, 3),
    P(10, "B", "A", 2, 2), P(11, "C", "B", 1, 1), INC(12, "A", "C", "A"),
  ], []);
  a = fila(r, "A"); b = fila(r, "B"); c = fila(r, "C");
  caso("I3 una en 1.ª vuelta y otra en 2.ª", a.eliminado && r.eliminados.get("A").tipo === "segunda" && r.anulados.size === 2 &&
    a.pj === 2 && a.pts === 1 && a.gf === 3 && b.pj === 3 && b.pts === 7 && c.pts === 1 && b.ultimos.map(u => u.res).join("") === "VVE",
    `A ${a.pj}PJ ${a.pts}pts · B ${b.pts}pts ${b.ultimos.map(u => u.res).join("")}`);

  // I4 — se corrige la segunda incomparecencia: el equipo vuelve a la liga
  const corregido = baseI2.map(p => p.jornada === 3 ? { ...p, estado: "jugado", noPresentado: null, golesLocal: 1, golesVisitante: 1 } : p);
  r = calcularClasificacion(eq(["A", "B", "C"]), corregido, []);
  caso("I4 corrección de incomparecencia", !fila(r, "A").eliminado && r.anulados.size === 0, `eliminados ${r.eliminados.size}`);

  // Ajuste manual de puntos
  r = calcularClasificacion(eq(["A", "B"]), [P(1, "A", "B", 1, 0)], [{ equipo: "A", puntos: -4, motivo: "prueba" }]);
  caso("Ajuste de puntos (sanción)", fila(r, "A").pts === -1 && orden(r) === "B,A", orden(r));

  try { console.table(casos); } catch (e) { /* sin consola */ }
  return casos;
}
