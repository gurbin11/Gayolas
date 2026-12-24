
/* =====================================================================
   7. COMPONENTES
   ===================================================================== */
function circulo(res, extra = "") {
  return `<span class="rc rc--${res} ${extra}" title="${RES_TXT[res] || ""}" aria-label="${RES_TXT[res] || ""}">${res === "N" ? "–" : res}</span>`;
}
function circulosUltimos(ultimos) {
  const huecos = Math.max(0, 5 - ultimos.length);
  return `<span class="ult" aria-label="Últimos 5: ${ultimos.map(u => RES_TXT[u.res]).join(", ") || "sin partidos"}">` +
    Array.from({ length: huecos }, () => `<span class="rc rc--vacio" aria-hidden="true"></span>`).join("") +
    ultimos.map(u => circulo(u.res)).join("") + `</span>`;
}
function textoIncomparecencia(p) {
  const gana = p.noPresentado === p.local ? p.visitante : p.local;
  return `Incomparecencia de ${nombreEq(p.noPresentado)} · gana ${nombreEq(gana)}`;
}
function marcadorTexto(p) {
  if (p.estado === "incomparecencia" && resultadoValido(p)) return `INC · ${abrevEq(p.noPresentado)}`;
  if (resultadoValido(p)) return `${p.golesLocal}-${p.golesVisitante}`;
  return "";
}
const esPasado = s => tieneResultado(s) || s.tipo === "pendiente";
/** Nombres cortos para las vistas estrechas (filas de primera y segunda vuelta): los que no caben enteros en un móvil. */
const NOMBRE_CORTO = {
  fed02: "C. Spínola", fed03: "C. Torrejón B", fed10: "Fusión S. Fdo.", fed15: "S. L. Abantos", cat: "Catacrokers",
};
const nombreCorto = id => NOMBRE_CORTO[id] || nombreEq(id);
/** Pabellones de la liga municipal: su dirección para el mapa. Los demás (Federación, otros nuevos) se buscan por su nombre. */
const DIRECCION_CAMPO = {
  "Polideportivo": "Centro Deportivo Municipal Chamartín, Plaza del Perú, Madrid",
  "IBM": "Calle de Santa Hortensia, 34, Madrid",
  "Rosa Jardón": "Calle de Rosa Jardón, 11, Madrid",
  "Marcenado": "Calle de Marcenado, 49, Madrid",
  "San Ramón y San Antonio": "Calle de Rodríguez Marín, 57, Madrid",
  "Padre Claret": "Calle del Padre Claret, 18, Madrid",
  "Moratalaz": "Centro Deportivo Municipal Moratalaz, Calle de Valdebernardo, 2, Madrid",
};
/** Lo que se busca en el mapa: la dirección conocida o el nombre del pabellón con las abreviaturas de la RFFM escritas
 *  enteras («Torrejón de Ardoz - P.M. Joaquín Blume» → «Pabellón Municipal Joaquín Blume, Torrejón de Ardoz»). */
function direccionCampo(campo) {
  if (DIRECCION_CAMPO[campo]) return DIRECCION_CAMPO[campo];
  const m = String(campo).match(/^(.+?) - (.+)$/);
  let lugar = m ? m[1] : "Madrid", sitio = m ? m[2] : String(campo);
  const largo = t => t.replace(/\bP\.M\./g, "Pabellón Municipal").replace(/\bPab\. Mpal\./g, "Pabellón Municipal").replace(/\bPolid\./g, "Polideportivo")
    .replace(/\bCol\./g, "Colegio").replace(/\bNtra\. Sra\./g, "Nuestra Señora").replace(/\bC\.D\.M\./g, "Centro Deportivo Municipal")
    .replace(/\bS\.S\. Reyes\b/g, "San Sebastián de los Reyes");
  sitio = largo(sitio).replace(/\s+Principal$/i, "");
  return `${sitio}, ${largo(lugar)}`;
}
const urlMapa = campo => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(direccionCampo(campo));
/** Pabellón que se puede tocar: abre Google Maps para ir (en el móvil, la app de mapas). */
function linkCampo(campo, icono = "ic--s") {
  return campo ? `<a class="campo-link" href="${esc(urlMapa(campo))}" target="_blank" rel="noopener" aria-label="Cómo llegar a ${esc(campo)} (abre el mapa)">${ic("pin", icono)}<span>${esc(campo)}</span></a>` : "";
}
/** Nombre de un equipo que se puede tocar: lleva a sus partidos (Partidos › Liga filtrada por él). */
function btnEq(id, cls = "", txt = nombreEq(id)) {
  return `<button class="eq-link ${cls}" data-action="equipo-partidos" data-e="${esc(id)}" aria-label="Ver los partidos de ${esc(nombreEq(id))}">${esc(txt)}</button>`;
}
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Tarjeta de partido de liga.
 *  opc.equipo: colorea según el resultado de ese equipo (V/E/D). opc.equipos: equipos filtrados (se subrayan).
 *  opc.editable: modo edición, al tocarla se edita el resultado.
 *  opc.ajustada: siempre en dos líneas (nombres cortos y el pabellón, cortado si no cabe), para ver la jornada entera sin scroll.
 *  Fuera del modo edición solo el partido de Gayolas es pulsable (abre su detalle o la convocatoria). */
function filaPartido(p, opc = {}) {
  const s = situacion(p);
  const gp = p.grupo ? grupoPorId(p.grupo) : null;
  const dest = gp ? gp.destacado || null : EQUIPO_PROPIO;   // Gayolas en su liga; en otra, su equipo destacado (si tiene)
  const gay = !!dest && (p.local === dest || p.visitante === dest);
  let centro;
  if (s.tipo === "jugado") centro = `<span class="score">${p.golesLocal}-${p.golesVisitante}</span>`;
  else if (s.tipo === "inc") centro = `<span class="score score--inc">INC · ${esc(abrevEq(p.noPresentado))}</span>`;
  else if (s.tipo === "aplazado") centro = `<span class="score score--txt">Aplazado</span>`;
  else centro = `<span class="score score--hora">${esc(fmtHora(s.fecha) || "—")}</span>`;
  const resEq = opc.equipo && (p.local === opc.equipo || p.visitante === opc.equipo) && tieneResultado(s) && !s.anulado ? resultadoPara(p, opc.equipo) : null;
  const chips = [];
  if (s.anulado) chips.push(`<span class="chip">Anulado</span>`);
  if (s.tipo === "pendiente") chips.push(`<span class="chip chip--outline">${opc.ajustada ? "Pendiente" : "Pendiente de resultado"}</span>`);
  if (resEq) chips.push(circulo(resEq));
  else if (gay && tieneResultado(s) && !s.anulado && !opc.equipo) chips.push(circulo(resultadoPara(p, dest)));
  // La hora no se repite: si el centro ya la muestra, abajo va solo la fecha (o nada, en Liga, donde la fecha está en la cabecera)
  const horaAbajo = tieneResultado(s) && fmtHora(p.fecha) ? ` · ${fmtHora(p.fecha)}` : "";
  // Jornadas de fin de semana (Federación): cada partido puede ser el sábado o el domingo; sin día y hora aún, «por confirmar»
  const finde = !!gp && gp.diaJornada != null;
  const jf = ((calcDe(p).jornadas.get(p.jornada)) || {}).fecha;
  const porConfirmar = finde && !fmtHora(p.fecha) && !esPasado(s) && !p.fechaReprogramada;
  const otroDia = opc.compacto && !opc.conFecha && finde && fmtHora(p.fecha) && (p.fecha || "").slice(0, 10) !== jf;
  const fecha = p.fechaReprogramada
    ? `<span class="txt-alerta">${ic("clock", "ic--xs")} Aplazado al ${esc(fmtFecha(p.fechaReprogramada))}</span>`
    : porConfirmar ? `<span>${ic("clock", "ic--xs")} ${opc.ajustada ? "Por confirmar" : "Día y hora por confirmar"}</span>`
    : otroDia ? `<span class="match__dia">${ic("cal", "ic--xs")} ${esc(fmtDia(p.fecha))}</span>`
    : opc.compacto && !opc.conFecha ? (horaAbajo ? `<span>${ic("clock", "ic--xs")} ${esc(fmtHora(p.fecha))}</span>` : "")
    : `<span>${ic("cal", "ic--xs")} ${esc(fmtDia(p.fecha) + horaAbajo)}</span>`;
  const etiqueta = `${nombreEq(p.local)} contra ${nombreEq(p.visitante)}, jornada ${p.jornada}`;
  const propio = id => (id === dest ? "es-propio" : "") + ((opc.equipo && id === opc.equipo) || (opc.equipos && opc.equipos.includes(id)) ? " es-filtro" : "");
  // Gayolas: su partido; Federación: su acta (goles, tarjetas, alineaciones)
  const accion = opc.editable ? "editar" : esGay(p) ? "partido" : finde ? "acta" : "";
  // Los nombres de los equipos llevan a sus partidos; el resto de la tarjeta abre el partido (o su edición)
  const nombre = opc.ajustada ? nombreCorto : nombreEq, sinIncAparte = opc.ajustada && s.tipo === "inc";
  const equipo = (id, cls) => opc.editable ? `<span class="match__team ${cls}">${esc(nombre(id))}</span>` : btnEq(id, `match__team ${cls}`, nombre(id));
  const contenido = `<span class="match__main">
        ${equipo(p.local, `match__team--local ${propio(p.local)}`)}
        ${centro}
        ${equipo(p.visitante, propio(p.visitante))}
      </span>
      ${opc.textoInc && s.tipo === "inc" && !sinIncAparte ? `<span class="match__inc" style="display:block">${esc(textoIncomparecencia(p))}</span>` : ""}
      <span class="match__meta">${fecha}${finde && !p.campo ? "" : `<span class="match__campo">${ic("pin", "ic--xs")} <span>${esc(sinIncAparte ? "No se presentó " + nombreCorto(p.noPresentado) : p.campo || "Sin campo")}</span></span>`}${chips.join("")}</span>`;
  const cuerpo = accion
    ? `<button class="match__abrir tap" data-action="${accion}" data-id="${p.id}" aria-label="${esc(etiqueta)}${resEq ? ", " + RES_TXT[resEq] + " de " + esc(nombreEq(opc.equipo)) : ""}${opc.editable ? ": editar el resultado" : accion === "acta" ? ": ver el acta" : ": abrir el partido"}"></button>
      <div class="match__body match__body--capa">${contenido}</div>`
    : `<div class="match__body">${contenido}</div>`;
  return `<div class="match ${opc.compacto ? "match--compacto" : ""} ${opc.editable ? "match--editable" : ""} ${gay ? "es-gay" : ""} ${s.anulado ? "anulado" : ""} ${resEq ? "match--" + resEq : ""}">
    ${cuerpo}${opc.editable ? `<span class="match__lapiz" aria-hidden="true">${ic("edit")}</span>` : ""}</div>`;
}
/** Botón para entrar y salir del modo edición de resultados. */
function botonEdicion(accion, activo, corto = false) {
  if (!modoEdicion) return "";   // fuera del modo edición no se ofrece editar
  return `<button class="btn ${activo ? "btn--primary" : "btn--text"} btn--edicion tap" data-action="${accion}" aria-pressed="${activo}" aria-label="${activo ? "Terminar de editar" : "Editar resultados"}">${ic(activo ? "check" : "edit", "ic--s")} ${activo ? "Hecho" : corto ? "Editar" : "Editar resultados"}</button>`;
}
const avisoEdicion = () => `<p class="aviso-edicion">${ic("edit", "ic--s")} Toca un partido para editar su resultado</p>`;

function vacio(texto, icono = "info") { return `<div class="vacio">${ic(icono)}<span>${esc(texto)}</span></div>`; }
function pestañas(grupo, actual, lista, apiladas = false) {
  // [valor, texto, icono, soloIcono]: las de solo icono llevan el texto como nombre accesible y como título.
  // apiladas: icono encima del texto en todas (sin pestañas de solo icono)
  if (apiladas) return `<div class="tabs tabs--apiladas ${lista.length >= 5 ? "tabs--5" : ""}" role="tablist">${lista.map(([v, t, i]) =>
    `<button class="tab tap" role="tab" aria-selected="${v === actual}" data-action="${grupo}" data-v="${v}">${ic(i, i === "escudo" ? "ic--escudo" : i.startsWith("escudo-") ? "ic--escudo-img" : "")}<span>${t}</span></button>`).join("")}</div>`;
  return `<div class="tabs" role="tablist">${lista.map(([v, t, i, soloIcono]) => soloIcono
    ? `<button class="tab tab--icono tap" role="tab" aria-selected="${v === actual}" data-action="${grupo}" data-v="${v}" aria-label="${t}" title="${t}">${ic(i)}</button>`
    : `<button class="tab tap" role="tab" aria-selected="${v === actual}" data-action="${grupo}" data-v="${v}">${ic(i, "ic--s")}<span>${t}</span></button>`).join("")}</div>`;
}
/** Filtro de estado con iconos: todos, jugados y pendientes. */
const ESTADOS_FILTRO = [["todos", "Todos", "list"], ["jugados", "Jugados", "check"], ["pendientes", "Pendientes", "clock"]];
function segIconos(accion, actual) {
  return `<div class="seg seg--iconos" role="group" aria-label="Mostrar partidos">${ESTADOS_FILTRO.map(([v, t, i]) =>
    `<button class="${v === actual ? "on" : ""}" data-action="${accion}" data-v="${v}" aria-pressed="${v === actual}" aria-label="${t}" title="${t}">${ic(i, "ic--s")}</button>`).join("")}</div>`;
}
const textoEstado = v => (ESTADOS_FILTRO.find(x => x[0] === v) || ESTADOS_FILTRO[0])[1];
/** Agrupa una lista por mes de la fecha que devuelva fechaDe. */
function porMes(lista, fechaDe) {
  const m = new Map();
  lista.forEach(x => {
    const f = parseFecha(fechaDe(x));
    const k = f ? `${f.y}-${String(f.mo).padStart(2, "0")}` : "sin";
    if (!m.has(k)) m.set(k, { titulo: f ? `${MESES_LARGOS[f.mo - 1]} ${f.y}` : "Sin fecha", items: [] });
    m.get(k).items.push(x);
  });
  return [...m.values()];
}

/* ---------- Ayudas de Gayolas: convocatoria, goles, cañas ---------- */
function estadoConv(d, id) { return (d.convocatoria[id] && d.convocatoria[id].estado) || "sin"; }
function nBajas(p) { const d = verDetalle(p.id); return datos.jugadores.filter(j => j.activo && estadoConv(d, j.id) === "baja").length; }
const nombreJug = id => (jugadorPorId(id) || {}).nombre || "?";
/** Dorsal del jugador dentro de una camiseta negra (vacía y en gris si aún no tiene dorsal). */
function dorsalHtml(j, clase = "") {
  if (!j) return "";
  const tiene = Number.isInteger(j.dorsal);
  return `<span class="dorsal ${tiene ? "" : "dorsal--sin"} ${clase}" ${tiene ? `role="img" aria-label="dorsal ${j.dorsal}"` : `aria-hidden="true"`}><svg class="dorsal__ic" aria-hidden="true" focusable="false"><use href="#i-camiseta"></use></svg>${tiene ? `<b>${j.dorsal}</b>` : ""}</span>`;
}
/** Jugador con su dorsal delante (para listas). */
const jugConDorsal = (j, clase = "") => `<span class="jug-d ${clase}">${dorsalHtml(j)}<span>${esc(j.nombre)}</span></span>`;

function golesRegistrados(p, d) {
  const local = p.local === EQUIPO_PROPIO;
  const r = { local: 0, visitante: 0 };
  d.goles.forEach(g => { const esLocal = (g.equipo === "gay") === local; r[esLocal ? "local" : "visitante"]++; });
  return r;
}
function descansoCalculado(p, d) {
  if (d.goles.length && d.goles.every(g => g.parte === 1 || g.parte === 2)) {
    const local = p.local === EQUIPO_PROPIO, r = { local: 0, visitante: 0 };
    d.goles.filter(g => g.parte === 1).forEach(g => { r[(g.equipo === "gay") === local ? "local" : "visitante"]++; });
    return r;
  }
  if (!d.goles.length && p.estado === "jugado" && p.golesLocal === 0 && p.golesVisitante === 0) return { local: 0, visitante: 0 };
  return null;
}
/** Orden cronológico de los goles: por parte (si todos la tienen) y por minuto (si todos los de esa parte lo tienen). */
function ordenarGoles(goles) {
  if (!goles.length || !goles.every(g => g.parte === 1 || g.parte === 2)) return goles.slice();
  const conMin = { 1: goles.filter(g => g.parte === 1).every(g => Number.isInteger(g.minuto)), 2: goles.filter(g => g.parte === 2).every(g => Number.isInteger(g.minuto)) };
  return goles.map((g, i) => [g, i]).sort((a, b) => (a[0].parte - b[0].parte) || (conMin[a[0].parte] ? a[0].minuto - b[0].minuto : 0) || (a[1] - b[1])).map(x => x[0]);
}
/** Texto de un gol: "Pepe (Edu)", "Edu (en propia)", "En propia (rival)". */
function textoGol(g) {
  if (g.equipo === "gay") {
    let t = jugadorPorId(g.goleador) ? nombreJug(g.goleador) : g.goleador === "pp" ? "En propia (rival)" : "";
    if (jugadorPorId(g.asistente)) t += `${t ? " " : ""}(${nombreJug(g.asistente)})`;
    return t;
  }
  if (typeof g.goleador === "string" && g.goleador.startsWith("pp:")) return `${jugadorPorId(g.goleador.slice(3)) ? nombreJug(g.goleador.slice(3)) : "?"} (en propia)`;
  if (g.goleador === "pp") return "En propia";
  return "";
}
/** Quién marcó un gol, el texto pequeño de debajo (asistencia o en propia puerta) y si fue en propia. */
function quienGol(g, rival) {
  const gol = String(g.goleador || "");
  if (g.equipo === "gay") {
    const extra = jugadorPorId(g.asistente) ? "Asistencia de " + nombreJug(g.asistente) : "";
    if (jugadorPorId(gol)) return { quien: nombreJug(gol), extra, pp: false };
    return gol === "pp" ? { quien: "En propia de " + nombreCorto(rival), extra, pp: true } : { quien: "Gol de " + nombreEq(EQUIPO_PROPIO), extra, pp: false };
  }
  if (gol.startsWith("pp:")) return { quien: jugadorPorId(gol.slice(3)) ? nombreJug(gol.slice(3)) : "?", extra: "En propia puerta", pp: true };
  return gol === "pp" ? { quien: "En propia de " + nombreEq(EQUIPO_PROPIO), extra: "", pp: true } : { quien: "Gol de " + nombreCorto(rival), extra: "", pp: false };
}
/** Goles del partido de Gayolas en una lista, por partes, con el marcador tras cada gol (en negrita, el número que sube),
 *  el goleador y, debajo, la asistencia. Los del rival, en gris; los goles en propia puerta, con el balón rojo. */
function lineaGoles(p, d) {
  const goles = ordenarGoles(d.goles);
  if (!goles.length) return "";
  const localGay = p.local === EQUIPO_PROPIO, rival = localGay ? p.visitante : p.local;
  const conPartes = goles.every(g => g.parte === 1 || g.parte === 2);
  const cab = n => `<li class="gl-parte">${n}ª parte</li>`, sinGoles = `<li class="gl-nada">Sin goles</li>`;
  let gl = 0, gv = 0, parte = 0;
  const filas = [];
  goles.forEach(g => {
    if (conPartes && g.parte !== parte) {
      if (g.parte === 2 && parte === 0) filas.push(cab(1), sinGoles);
      filas.push(cab(g.parte)); parte = g.parte;
    }
    const gay = g.equipo === "gay", paraLocal = gay === localGay;
    if (paraLocal) gl++; else gv++;
    const { quien, extra, pp } = quienGol(g, rival);
    const marc = paraLocal ? `<b>${gl}</b>-${gv}` : `${gl}-<b>${gv}</b>`;
    filas.push(`<li class="gl-fila ${gay ? "gl--gay" : "gl--riv"}"><span class="gl-marc">${marc}</span>${ic("ball", "gl-ic" + (pp ? " ic--pp" : ""))}<span class="gl-txt"><span class="gl-q">${esc(quien)}</span>${extra ? `<small>${esc(extra)}</small>` : ""}</span>${Number.isInteger(g.minuto) ? `<span class="gl-min">${g.minuto}'</span>` : ""}</li>`);
  });
  if (conPartes && parte === 1) filas.push(cab(2), sinGoles);
  return `<section class="card sec gl" aria-label="Goles"><h3 class="sec__title">${ic("ball")} Goles</h3><ol class="gl-lista">${filas.join("")}</ol></section>`;
}

/* =====================================================================
   8. VISTAS
   ===================================================================== */
/** Secciones de una liga de Otras ligas: van abajo, en lugar del menú principal (Equipo, solo con equipo destacado). */
function seccionesLiga(g) {
  const l = [["clasificacion", "Clasificación", "trophy"], ["calendario", "Calendario", "cal"], ["partidos", "Partidos", "liga"], ["cruzada", "Vista<br>cruzada", "grid"]];
  if (g.destacado) l.push(["equipo", "Equipo", "escudo-" + g.id]);
  return l;
}
const seccionLiga = g => (seccionesLiga(g).some(x => x[0] === ui.subGrupo) ? ui.subGrupo : "clasificacion");
/** Barra de abajo: el menú de la liga municipal, el de la Federación o, dentro de Otros grupos, las secciones del grupo. */
let NAV_PRINCIPAL = null;
function pintarNavbar() {
  const nav = $("#app-nav"), inner = $(".navbar__inner", nav);
  if (NAV_PRINCIPAL === null) NAV_PRINCIPAL = inner.innerHTML;
  const g = ui.tab === "grupos" && grupoVisible();
  if (g) {
    const sub = seccionLiga(g);
    inner.innerHTML = seccionesLiga(g).map(([v, t, i]) => `<button class="nav-btn ${t.includes("<br>") ? "nav-btn--2" : ""} ${v === sub ? "activo" : ""}" data-action="sub-grupo" data-v="${v}" ${v === sub ? `aria-current="page"` : ""}><span class="nav-ic">${ic(i, i.startsWith("escudo-") ? "ic--escudo-img" : "")}</span><span class="nav-lbl">${t}</span></button>`).join("");
    nav.classList.add("navbar--liga"); nav.setAttribute("aria-label", "Secciones de " + g.nombre);
    return;
  }
  const modo = ui.ctx === LIGA_FED ? "fed" : "mun";
  if (nav.classList.contains("navbar--liga") || nav.dataset.modo !== modo) {
    inner.innerHTML = modo === "fed"
      ? [["inicio", "Inicio", "home"], ["clasificacion", "Clasificación", "trophy"], ["partidos", "Partidos", "ball"], ["equipo", "Equipo", "escudo-" + LIGA_FED]].map(([v, t, i]) =>
        `<button class="nav-btn" data-action="tab" data-tab="${v}"><span class="nav-ic">${ic(i, i.startsWith("escudo-") ? "ic--escudo-img" : "")}</span><span class="nav-lbl">${t}</span></button>`).join("")
      : NAV_PRINCIPAL;
    nav.classList.remove("navbar--liga"); nav.dataset.modo = modo;
    nav.setAttribute("aria-label", modo === "fed" ? "Navegación de la Federación" : "Navegación principal");
  }
  $$(".nav-btn", inner).forEach(b => {
    const on = b.dataset.tab === ui.tab;
    b.classList.toggle("activo", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
}
function render() {
  pintarNavbar();
  if (ui.ctx === LIGA_FED && (ui.tab === "grupos" || !grupoPorId(LIGA_FED))) { if (!grupoPorId(LIGA_FED)) ui.ctx = "mun"; else ui.tab = "inicio"; }
  const vistas = ui.ctx === LIGA_FED
    ? { inicio: vistaInicioFed, clasificacion: () => vistaClasificacion(), partidos: vistaPartidos, equipo: () => vistaEquipoFed(ligaFed()) }
    : { inicio: vistaInicio, clasificacion: () => vistaClasificacion(), partidos: vistaPartidos, equipo: vistaEquipo, grupos: vistaGrupos };
  const v = $("#vista");
  v.classList.toggle("vista--home", ui.tab === "inicio");
  v.classList.toggle("vista--grupos", ui.tab === "grupos");
  v.innerHTML = (vistas[ui.tab] || vistaInicio)();
  // Título de la barra de arriba: en Otros grupos, el grupo (al tocarlo, se elige otro); si no, las dos ligas, Chamartín
  // y Federación, una al lado de la otra: un toque cambia de liga
  const g = ui.tab === "grupos" && grupoVisible();
  const nomLiga = ui.ctx === LIGA_FED ? "Federación" : "Liga Municipal Chamartín";
  $(".appbar__title").innerHTML = g
    ? `<button class="appbar__liga tap" data-action="elegir-liga" aria-haspopup="dialog" aria-label="Grupo: ${esc(g.nombre)}. Cambiar de grupo"><span>${esc(g.nombre)}</span>${ic("down", "ic--s")}</button>`
    : grupoPorId(LIGA_FED)
      ? `<span class="sr-only">${nomLiga}</span><span class="ctx-seg" role="group" aria-label="Liga">${[["mun", "Chamartín", "Liga Municipal Chamartín"], [LIGA_FED, "Federación", "Federación"]]
          .map(([c, t, l]) => `<button class="ctx-seg__btn tap ${ui.ctx === c ? "on" : ""}" data-action="cambiar-ctx" data-v="${c}" aria-pressed="${ui.ctx === c}" aria-label="${l}">${t}</button>`).join("")}</span>`
      : nomLiga;
  document.documentElement.classList.toggle("liga-fed", ui.ctx === LIGA_FED);
  // Color de la barra del sistema del móvil, a juego con la de arriba
  const tc = $('meta[name="theme-color"]'); if (tc) tc.setAttribute("content", ui.ctx === LIGA_FED ? "#fff3bf" : "#1f2226");
  document.documentElement.classList.toggle("snap-liga", !!$(".liga-jornadas"));
  document.documentElement.classList.toggle("modo-edicion", modoEdicion);
  // Lápiz de la barra: entra y sale del modo edición con un toque, para quien tiene la contraseña recordada (o ya está dentro)
  const lapiz = $("#btn-edicion");
  lapiz.hidden = !(modoEdicion || claveRecordada());
  lapiz.setAttribute("aria-pressed", String(modoEdicion));
  pintarPendientes();
  if (ui.ligaIrAJornada) { ui.ligaIrAJornada = false; irAJornadaLiga(); }
  prepararVueltas(v);
  actualizarBotonAtras();
}

/** Liga: lleva la vista a la jornada por defecto (la próxima) al entrar o cambiar filtros. */
function irAJornadaLiga() {
  const cont = $(".liga-jornadas");
  if (!cont) { window.scrollTo(0, 0); return; }
  const sec = cont.querySelector(`.liga-jor[data-j="${cont.dataset.inicio}"]`);
  if (!sec || sec === cont.firstElementChild) { window.scrollTo(0, 0); return; }
  const fijo = $(".liga-filtros--fijo") || $(".tabs");
  const tope = fijo ? fijo.getBoundingClientRect().bottom : 0;
  window.scrollTo(0, Math.max(0, window.scrollY + sec.getBoundingClientRect().top - tope - 8));
}

/* ---------- 1. INICIO: resumen en una pantalla ---------- */
/** Clase de color de una jornada según el resultado de Gayolas (para la tira y el calendario). */
/** Color de una jornada de otro grupo: jugada (con todos los resultados), con resultados pendientes, próxima o por jugar. */
function colorJornadaGrupo(j) {
  if (j.estado === "proxima") return { c: "prox", txt: "próxima jornada" };
  if (j.estado !== "jugada") return { c: "fut", txt: "por jugar" };
  return j.sinResultado ? { c: "pend", txt: plural(j.sinResultado, "resultado pendiente", "resultados pendientes") } : { c: "jug", txt: "jugada" };
}
function colorJornada(j, eq = EQUIPO_PROPIO) {
  const pgj = j.partidos.find(p => p.local === eq || p.visitante === eq), s = pgj ? situacion(pgj) : null;
  const res = s && tieneResultado(s) && !s.anulado ? resultadoPara(pgj, eq) : null;
  const c = s && s.anulado ? "anul" : res ? res : j.estado === "proxima" ? "prox" : j.estado === "jugada" ? "pend" : "fut";
  return { c, res, pgj, s };
}
function tramoJornada(j, eq = EQUIPO_PROPIO, gid = "") {
  const { c, res, pgj } = colorJornada(j, eq);
  const txt = res ? RES_TXT[res] + (pgj ? " " + marcadorTexto(pgj) : "") : { prox: "próxima", pend: "falta el resultado", anul: "anulado", fut: "por jugar" }[c];
  return `<button class="tira__j tira--${c}${j.estado === "proxima" && c !== "prox" ? " tira--proxb" : ""} tap" data-action="jornada" data-j="${j.num}"${gid ? ` data-g="${gid}"` : ""}
    aria-label="Jornada ${j.num}, ${esc(fmtDia(j.fecha))}: ${esc(txt)}${j.reprogramados ? ", con partido aplazado" : ""}">J${j.num}${j.reprogramados ? `<span class="tira__dot" aria-hidden="true"></span>` : ""}</button>`;
}
function vistaInicio() {
  const pg = proximoGay();
  let prox = "";
  if (pg) {
    const s = situacion(pg);
    const futuro = !esPasado(s);
    const esHoy = diaPartido(pg) === calc.hoy;
    const bajas = futuro || esHoy ? nBajas(pg) : 0;
    const local = pg.local === EQUIPO_PROPIO;
    // FS Chamberí (destacado de la Federación): su escudo, con el borde verde, amarillo o rojo según coincida con este partido
    const pc = futuro || esHoy ? proximoDestacado() : null, co = pc ? coincidencia(pg, pc) : null;
    const gD = pc ? grupoPorId(pc.grupo) : null;
    const hC = pc ? fmtHora(fechaEfectiva(pc)) : "";
    const txtDest = co ? `${nombreEq(gD.destacado)}: ${co.c === "pend" ? "día y hora por confirmar" : fmtDia(fechaEfectiva(pc)) + (hC ? " a las " + hC : "")} (${co.txt.charAt(0).toLocaleLowerCase("es") + co.txt.slice(1)})` : "";
    const escDest = co ? `<span class="esc-dest esc-dest--${co.c}" title="${esc(txtDest)}">${ic("escudo-" + gD.id, "esc-dest__ic")}</span>` : "";
    prox = `<section class="home-prox" aria-label="${esHoy ? "Partido de hoy" : futuro ? "Próximo partido" : "Último partido"}">
      <svg class="hero__pista" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g fill="none" stroke="#fff" stroke-width="3"><rect x="10" y="10" width="380" height="180" rx="4"/><path d="M200 10v180"/><circle cx="200" cy="100" r="34"/>
        <path d="M10 40a60 60 0 0 1 0 120M390 40a60 60 0 0 0 0 120"/></g></svg>
      <div class="home-prox__top"><span class="hero__overline">${ic("ball", "ic--s")} ${esHoy ? "Hoy" : futuro ? "Próximo" : "Último"} · J${pg.jornada} · ${local ? "Local" : "Visitante"}</span>
        <span class="home-prox__der">${bajas ? `<span class="chip chip--bajas">${ic("warn", "ic--xs")} ${plural(bajas, "baja", "bajas")}</span>` : ""}${escDest}${ic("chev-r", "home-prox__chev")}</span></div>
      <div class="home-prox__fila"><div class="home-prox__rival"><span class="sr-only">Rival: </span>${esc(nombreEq(rivalDe(pg)))}${tieneResultado(s) ? ` <span class="home-prox__res">${esc(marcadorTexto(pg))}</span>` : ""}</div>
        ${futuro ? bloqueTiempo(pg, "tiempo--hero", "mini") : ""}</div>
      <div class="home-prox__meta"><span>${ic("cal", "ic--s")} ${esc(fmtDia(s.fecha))}</span>${fmtHora(s.fecha) ? `<span>${ic("clock", "ic--s")} ${esc(fmtHora(s.fecha))}</span>` : ""}${pg.campo ? linkCampo(pg.campo) : `<span>${ic("pin", "ic--s")} Sin campo</span>`}</div>
      <button class="home-prox__abrir tap" data-action="abrir-prox" data-id="${pg.id}"
        aria-label="Abrir el partido de la jornada ${pg.jornada} contra ${esc(nombreEq(rivalDe(pg)))}${futuro ? ": convocatoria y jornada" : ""}${txtDest ? ". " + esc(txtDest) : ""}"></button>
    </section>`;
  }
  // Clasificación resumida: 2 primeros + Gayolas (o los 3 primeros si Gayolas está entre los 2 primeros)
  const activos = calc.filas.filter(f => !f.eliminado);
  const fg = calc.porId.get(EQUIPO_PROPIO);
  const mostrar = fg && !fg.eliminado && fg.pos <= 2 ? activos.slice(0, 3) : [...activos.slice(0, 2), fg].filter(Boolean);
  const filasClas = mostrar.map((f, i) => {
    const salto = i === 2 && f.id === EQUIPO_PROPIO && (f.eliminado || f.pos > 3);
    return `${salto ? `<tr class="sep" aria-hidden="true"><td colspan="4">···</td></tr>` : ""}
      <tr class="${f.id === EQUIPO_PROPIO ? "row-gay" : ""}" data-action="equipo-partidos" data-e="${f.id}"><td><span class="pos ${!f.eliminado && f.pos <= 2 ? "pos--top" : ""}">${f.eliminado ? "–" : f.pos}</span></td>
      <td class="eq"><button class="eq-btn" data-action="equipo-partidos" data-e="${f.id}" aria-label="Ver los partidos de ${esc(f.nombre)}">${esc(f.nombre)}</button>${f.eliminado ? ` <span class="chip">Eliminado</span>` : ""}</td><td class="pj">${f.pj} <small>PJ</small></td><td class="pts">${f.pts} <small>pts</small></td></tr>`;
  }).join("");
  const clas = `<section class="card home-clas">
      <div class="home-cab"><h2>${ic("trophy", "ic--s")} Clasificación</h2><button class="btn btn--text tap" data-action="tab" data-tab="clasificacion">Ver toda ${ic("chev-r", "ic--xs")}</button></div>
      <table class="mini-tabla"><thead class="sr-only"><tr><th scope="col">Posición</th><th scope="col">Equipo</th><th scope="col">Partidos jugados</th><th scope="col">Puntos</th></tr></thead>
      <tbody>${filasClas}</tbody></table></section>`;
  // Temporada: tira por vueltas
  const js = [...calc.jornadas.values()];
  const v1 = js.filter(j => j.num <= ULTIMA_JORNADA_PRIMERA_VUELTA), v2 = js.filter(j => j.num > ULTIMA_JORNADA_PRIMERA_VUELTA);
  const jugadas = js.filter(j => j.estado === "jugada").length;
  const vuelta = (t, lista) => lista.length ? `<div class="vuelta"><div class="vuelta__t"><span>${t}</span><span>J${lista[0].num}–J${lista[lista.length - 1].num}</span></div>
      <div class="tira">${lista.map(j => tramoJornada(j)).join("")}</div></div>` : "";
  const temp = `<section class="card home-temp">
      <div class="home-cab"><h2>${ic("cal", "ic--s")} Temporada</h2><span class="home-cab__dato"><b>${jugadas}</b> de ${js.length} jugadas</span></div>
      ${vuelta("1.ª vuelta", v1)}${vuelta("2.ª vuelta", v2)}
      ${js.some(j => j.reprogramados) ? `<div class="leyenda leyenda--mini leyenda--home"><span><i class="dot dot--apl"></i>Jornada con partido aplazado</span></div>` : ""}
    </section>`;
  const avisoGuardado = almacenamientoOk ? "" : `<div class="aviso">${ic("warn")}<span>Este visor no permite guardar datos: los cambios se perderán al cerrarlo. Ábrelo en Chrome o usa Ajustes › Avanzado › Exportar datos antes de salir.</span></div>`;
  // Aviso: resultados de jornada pendientes de actualizar, solo de la liga de Gayolas (desde que acaba el último partido
  // de la jornada hasta que llegan sus resultados). Los Otros grupos llevan el suyo arriba de cada grupo. Al tocarlo se
  // abre la jornada; en modo edición, para ponerlos a mano.
  const filaAct = L => {
    const js = jornadasDe(L.pend), n = L.pend.length;
    return `<button class="home-alerta__l tap" data-action="${modoEdicion ? "actualizar-jornada" : "jornada"}" data-j="${js[0]}"${L.id ? ` data-g="${L.id}"` : ""}
      aria-label="${esc(`${L.nombre}: ${textoJornadas(js)}, ${textoFaltan(n)}. Abrir la jornada`)}">
      <span>${esc(`${L.nombre} · ${jornadasCorto(js)} · ${n === 1 ? "falta 1" : `faltan ${n}`}`)}</span>${ic("chev-r", "ic--xs")}</button>`;
  };
  const porAct = ligasPorActualizar().filter(L => !L.id);
  const avisoAct = !porAct.length ? "" : `<div class="home-alerta home-alerta--lista" role="status">
      <div class="home-alerta__cab">${ic("warn")}<b>Resultados de jornada pendientes de actualización</b></div>${porAct.map(filaAct).join("")}</div>`;
  return `<div class="home ${avisoAct ? "home--alerta" : ""}">${avisoGuardado}${avisoAct}${prox}${clas}${temp}</div>`;
}

/* ---------- 2. CLASIFICACIÓN ---------- */
/** Clasificación tras la jornada n: partidos de las jornadas 1..n jugados hasta el día de esa jornada. */
function clasificacionTras(n, L = ligaPrincipal()) {
  const j = L.calc.jornadas.get(n);
  const limite = j && j.fecha ? instante(j.fecha + "T23:59") : Infinity;
  const partidos = L.partidos.filter(p => p.jornada <= n).map(p => {
    const t = instante(fechaEfectiva(p));
    return resultadoValido(p) && Number.isFinite(t) && t > limite ? { ...p, estado: "programado", golesLocal: null, golesVisitante: null, noPresentado: null } : p;
  });
  return { cl: calcularClasificacion(L.equipos, partidos, L.ajustesPuntos), partidos };
}
function vistaClasificacion(L = ligaPrincipal()) {
  const calc = L.calc;
  const jugadas = [...calc.jornadas.values()].filter(j => j.estado === "jugada").map(j => j.num);
  const sel = L.clasif !== "" && jugadas.includes(Number(L.clasif)) ? Number(L.clasif) : null;
  let cl = calc, partidos = L.partidos;
  if (sel) ({ cl, partidos } = clasificacionTras(sel, L));
  // Partidos pendientes: de jornadas ya disputadas, sin resultado y no anulados
  const ref = sel || (jugadas.length ? Math.max(...jugadas) : 0);
  const pend = new Map();
  partidos.forEach(p => {
    if (p.jornada <= ref && !resultadoValido(p) && !cl.anulados.has(p.id)) [p.local, p.visitante].forEach(id => pend.set(id, (pend.get(id) || 0) + 1));
  });
  let activosVistos = 0;
  const top = SIN_PUESTOS_TOP.has(L.id) ? 0 : 2;   // los dos primeros resaltados (en la Federación, ninguno)
  const filas = cl.filas.map(f => {
    if (!f.eliminado) activosVistos++;
    const corte = !f.eliminado && top && activosVistos === top;
    const np = pend.get(f.id) || 0;
    const tPend = np ? plural(np, "partido pendiente", "partidos pendientes") + " de jugar" : "";
    return `<tr class="${f.id === (L.propio || L.destacado) ? "row-gay" : ""} ${f.eliminado ? "row-elim" : ""} ${corte ? "fila-corte" : ""} ${!f.eliminado && f.pos <= top ? "row-top" : ""}" data-action="equipo-partidos" data-e="${f.id}">
      <td class="c-pos">${f.eliminado ? "" : `<span class="pos ${f.pos <= top ? "pos--top" : ""}">${f.pos}</span>`}</td>
      <th scope="row" class="c-eq"><button class="eq-btn" data-action="equipo-partidos" data-e="${f.id}" aria-label="Ver los partidos de ${esc(f.nombre)}">${esc(f.nombre)}</button>${np ? ` <span class="chip chip--pend pend-ancho" title="${tPend}">${ic("clock", "ic--xs")} ${np} pend.</span>` : ""}</th>
      <td class="c-pj">${f.pj}</td><td class="c-pg">${f.pg}</td><td class="c-pe">${f.pe}</td><td class="c-pp">${f.pp}</td><td class="c-gf">${f.gf}</td><td class="c-gc">${f.gc}</td>
      <td class="c-dg">${f.dg > 0 ? "+" + f.dg : f.dg}</td>
      <td class="c-pts">${f.pts}${f.ajuste ? `<span class="aj" title="Incluye ajuste de ${f.ajuste} pts">*</span>` : ""}</td>
      <td class="c-ult">${f.eliminado ? `<span class="chip">Eliminado</span>` : circulosUltimos(f.ultimos)}</td>
      <td class="c-pend">${np ? `<span class="pend-mini" title="${tPend}" aria-label="${tPend}">${ic("clock", "ic--xs")}${np}</span>` : ""}</td></tr>`;
  }).join("");
  const notas = cl.desempates.map(d => {
    const crit = d.criterio === "directo" ? "enfrentamiento directo (y DG general si persiste)"
      : `diferencia de goles general${d.pendientes ? ` (${plural(d.pendientes, "partido pendiente", "partidos pendientes")} entre ellos)` : ""}`;
    return `<li>Empate a ${d.pts} pts: ${esc(d.equipos.map(nombreEq).join(", "))} → ${crit}.</li>`;
  }).join("");
  const elim = [...cl.eliminados.entries()].map(([id, x]) =>
    `<li>${esc(nombreEq(id))}: eliminado por incomparecencias (J${x.jornadas.join(", J")}). ${x.tipo === "total" ? "Se anulan todos sus partidos." : "Se mantienen sus resultados de la primera vuelta y se anulan los de la segunda."}</li>`).join("");
  const aj = L.ajustesPuntos.length ? `<li>* Incluye ajustes de puntos (Ajustes › Ajustes de puntos).</li>` : "";
  const desc = Object.keys(L.descansos).length ? `<li>Con ${L.equipos.length} equipos, cada jornada descansa uno.</li>` : "";
  const opciones = `<option value="">Actual</option>` + jugadas.map(n => `<option value="${n}" ${sel === n ? "selected" : ""}>Tras la J${n} · ${esc(fmtDia(calc.jornadas.get(n).fecha).replace(/^\S+ /, ""))}</option>`).join("");
  // En Otros grupos la pestaña ya dice «Clasificación»: en su lugar, cuántos equipos y qué día se juega
  const titulo = L.propio || L.principal ? `<h2 class="titulo-seccion">${ic("trophy")} Clasificación</h2>`
    : `<p class="clas-sub"><span class="sr-only">Clasificación de ${esc(L.nombre)}: </span><b>${plural(L.equipos.length, "equipo", "equipos")}</b><span>los ${DIAS_LARGOS[L.dia]}${L.dia === 0 || L.dia === 6 ? "s" : ""}</span></p>`;
  return `<div class="clas-cab">${titulo}
      <label class="clas-filtro"><span class="sr-only">Ver la clasificación</span><select class="select" data-change="clasif-jornada">${opciones}</select></label></div>
    <div class="table-wrap"><table class="standings">
      <caption class="sr-only">Clasificación ${sel ? "tras la jornada " + sel + " (partidos jugados hasta ese día)" : "actual"}</caption>
      <thead><tr><th class="c-pos" scope="col">Pos</th><th class="c-eq" scope="col">Equipo</th>
        <th scope="col" class="c-pj" title="Partidos jugados">PJ</th><th scope="col" class="c-pg" title="Ganados">PG</th><th scope="col" class="c-pe" title="Empatados">PE</th><th scope="col" class="c-pp" title="Perdidos">PP</th>
        <th scope="col" class="c-gf" title="Goles a favor">GF</th><th scope="col" class="c-gc" title="Goles en contra">GC</th><th scope="col" class="c-dg" title="Diferencia de goles">DG</th>
        <th scope="col" class="c-pts">Pts</th><th scope="col" class="c-ult">Últimos 5</th><th scope="col" class="c-pend"><span class="sr-only">Pendientes</span></th></tr></thead>
      <tbody>${filas}</tbody></table></div>
    ${notas || elim || aj || desc ? `<ul class="nota notas-clas">${elim}${notas}${aj}${desc}</ul>` : ""}`;
}

/* ---------- 3. PARTIDOS ---------- *//* ---------- 3. PARTIDOS ---------- */
function vistaPartidos() {
  const tabs = pestañas("sub-partidos", ui.subPartidos, [["calendario", "Calendario", "cal"], ["liga", "Liga", "liga"], ["cruzada", "Vista cruzada", "grid"]], true);
  const vistas = { liga: () => vistaLiga(), calendario: () => vistaCalendario(), cruzada: () => vistaCruzada() };
  return tabs + (vistas[ui.subPartidos] || vistas.calendario)();
}

/* ---------- 5. OTROS GRUPOS: el resto de grupos de fútbol sala de Chamartín ---------- */
function vistaGrupos() {
  const g = grupoVisible();
  if (!g) return vacio("No hay otros grupos en los datos", "users");
  const L = ligaGrupo(g);
  // La liga se elige en la barra de arriba (su nombre, con ▾): aquí solo sus secciones, sin las demás ligas a la vista
  // Las secciones de la liga (Clasificación, Calendario… y, en la Federación, Equipo) están en la barra de abajo
  const vistas = { clasificacion: vistaClasificacion, calendario: vistaCalendario, partidos: vistaLiga, cruzada: vistaCruzada, equipo: vistaEquipoFed };
  // Aviso del grupo: resultados de jornada pendientes de actualizar (al tocarlo se abre la jornada)
  const pend = g.id === LIGA_FED ? [] : partidosPorActualizar(g.partidos), js = jornadasDe(pend);
  const aviso = !pend.length ? "" : `<button class="home-alerta home-alerta--grupo tap" data-action="${modoEdicion ? "actualizar-jornada" : "jornada"}" data-j="${js[0]}" data-g="${g.id}">
      ${ic("warn")}<span><b>Resultados pendientes de actualización</b><small>${textoJornadas(js).replace(/^j/, "J")} · ${textoFaltan(pend.length)}</small></span>${ic("chev-r", "ic--s")}</button>`;
  return aviso + vistas[seccionLiga(g)](L);
}

/* 3.2 Liga: todos los partidos, con filtros */
/** Jornada que se muestra por defecto en Liga: la próxima (o la última jugada si se filtran jugados). */
function jornadaPorDefecto(disponibles, estado, L = ligaPrincipal()) {
  if (!disponibles.length) return null;
  const js = [...L.calc.jornadas.values()];
  if (estado === "jugados") { const jug = js.filter(j => j.estado === "jugada" && disponibles.includes(j.num)).pop(); return jug ? jug.num : disponibles[disponibles.length - 1]; }
  const prox = js.find(j => j.estado !== "jugada" && disponibles.includes(j.num));
  return prox ? prox.num : disponibles[disponibles.length - 1];
}
/** Texto del filtro de equipos de Liga: «Todos», el nombre, dos abreviaturas o «N equipos». */
function textoFiltroEquipos(sel) {
  if (!sel.length) return "Todos";
  if (sel.length === 1) return nombreEq(sel[0]);
  if (sel.length === 2) return sel.map(abrevEq).join(" · ");
  return `${sel.length} equipos`;
}
const filtroLigaPorDefecto = f => !f.e.length && f.estado === "todos" && !f.gay;

function vistaLiga(L = ligaPrincipal()) {
  const calc = L.calc, f = L.filtro, ed = ui.ligaEdicion && modoEdicion;
  const gay = !!(L.propio && f.gay);   // filtro del escudo: los partidos de Gayolas en tarjetas, por meses
  const dest = L.propio ? null : L.destacado;   // en otra liga, el escudo de su equipo destacado: solo sus partidos
  const solo = !!(dest && f.gay);
  const sel = solo ? [dest] : f.e;
  const nDest = dest ? nombreEq(dest) : "";
  // Con número impar de equipos, cada jornada descansa uno
  const descansa = (n, solo) => { const id = L.descansos[n]; return id && (!solo || solo.includes(id)) ? `<p class="descansa">${ic("cafe", "ic--xs")} Descansa: <b>${btnEq(id)}</b></p>` : ""; };
  const cumpleEstado = p => { const pasado = esPasado(situacion(p)); return f.estado === "jugados" ? pasado : f.estado === "pendientes" ? !pasado : true; };
  const fe = f.e, conEscudo = gay || solo;
  const unEquipo = sel.length === 1;   // un solo equipo (escudo o filtro): sus partidos en dos pantallas, primera y segunda vuelta
  const cab = `<div class="liga-filtros ${fe.length && !conEscudo && !unEquipo ? "" : "liga-filtros--fijo"}">
      ${L.propio ? `<button class="liga-gay-btn ${gay ? "on" : ""} tap" data-action="filtro-gay" aria-pressed="${gay}" aria-label="Solo los partidos de Gayolas" title="Solo los partidos de Gayolas">${ic("escudo", "ic--escudo")}</button>`
        : dest ? `<button class="liga-gay-btn liga-gay-btn--img ${solo ? "on" : ""} tap" data-action="filtro-gay" aria-pressed="${solo}" aria-label="Solo los partidos de ${esc(nDest)}" title="Solo los partidos de ${esc(nDest)}">${ic("escudo-" + L.id, "ic--escudo")}</button>` : ""}
      <button class="liga-eq-btn ${fe.length && !conEscudo ? "on" : ""} tap" data-action="filtro-equipos" aria-haspopup="dialog" ${conEscudo ? "disabled" : ""} aria-label="Equipos: ${esc(fe.length ? fe.map(nombreEq).join(", ") : "todos")}. Cambiar">${ic("users", "ic--s")}<span>${esc(textoFiltroEquipos(conEscudo ? [] : fe))}</span>${ic("down", "ic--xs")}</button>
      ${segIconos("filtro-liga-estado", f.estado)}
      <button class="btn-reset tap" data-action="filtro-liga-reset" aria-label="Restablecer filtros" title="Restablecer filtros" ${filtroLigaPorDefecto(f) ? "disabled" : ""}>${ic("restore", "ic--s")}</button></div>`;
  const t = p => { const x = instante(fechaEfectiva(p)); return Number.isFinite(x) ? x : Infinity; };
  if (gay) return cab + vistaVueltas(L, EQUIPO_PROPIO, f.estado, cumpleEstado, ed);
  if (unEquipo) return cab + vistaVueltas(L, sel[0], f.estado, cumpleEstado, ed);

  if (!sel.length) {
    // Todos los equipos: jornadas una debajo de otra (cada una cabe en la pantalla); se abre en la próxima
    const disponibles = [...calc.jornadas.values()].filter(j => j.partidos.some(cumpleEstado)).map(j => j.num);
    if (!disponibles.length) return cab + vacio(f.estado === "jugados" ? "Aún no hay resultados" : "No quedan partidos pendientes", "list");
    const num = jornadaPorDefecto(disponibles, f.estado, L);
    const bloque = n => {
      const j = calc.jornadas.get(n);
      const lista = j.partidos.filter(cumpleEstado).sort((a, b) => t(a) - t(b));
      return `<section class="liga-jor" data-j="${n}" aria-label="Jornada ${n}">
        <div class="liga-jor__cab"><h3>Jornada ${n} <small>${esc(fmtDia(j.fecha))}</small></h3>${botonEdicion("liga-edicion", ed, true)}</div>
        ${ed ? avisoEdicion() : ""}
        <div class="liga-jor__lista">${lista.map(p => filaPartido(p, { textoInc: true, compacto: true, editable: ed })).join("")}</div>${f.estado === "todos" ? descansa(n) : ""}</section>`;
    };
    return cab + `<div class="liga-jornadas" data-inicio="${num}">${disponibles.map(bloque).join("")}</div>`;
  }

  // Uno o varios equipos: sus partidos, agrupados por jornada
  const juega = p => sel.includes(p.local) || sel.includes(p.visitante);
  const lista = L.partidos.filter(p => cumpleEstado(p) && juega(p));
  let datosRes;
  if (sel.length === 1) {
    const r = { V: 0, E: 0, D: 0 };
    lista.forEach(p => { const s = situacion(p); if (tieneResultado(s) && !s.anulado) r[resultadoPara(p, sel[0])]++; });
    datosRes = `${circulo("V")} ${r.V} ${circulo("E")} ${r.E} ${circulo("D")} ${r.D}`;
  } else datosRes = `<b>${plural(lista.length, "partido", "partidos")}</b>`;
  const resumen = `<div class="liga-resumen"><span class="liga-resumen__datos">${datosRes}</span>${botonEdicion("liga-edicion", ed)}</div>${ed ? avisoEdicion() : ""}`;
  if (!lista.length) return cab + vacio(f.estado === "jugados" ? "Aún no hay resultados" : f.estado === "pendientes" ? "No hay partidos pendientes" : "No hay partidos", "list");
  const orden = lista.sort((a, b) => f.estado === "jugados" ? t(b) - t(a) : (a.jornada - b.jornada) || (t(a) - t(b)));
  const grupos = new Map();
  orden.forEach(p => { if (!grupos.has(p.jornada)) grupos.set(p.jornada, []); grupos.get(p.jornada).push(p); });
  // Jornadas en que descansa alguno de los equipos elegidos (solo viendo todos los partidos)
  if (f.estado === "todos" && Object.keys(L.descansos).some(n => sel.includes(L.descansos[n]))) {
    Object.keys(L.descansos).forEach(n => { if (sel.includes(L.descansos[n]) && !grupos.has(Number(n))) grupos.set(Number(n), []); });
    const ordenadas = [...grupos].sort((a, b) => a[0] - b[0]);
    grupos.clear(); ordenadas.forEach(([n, ps]) => grupos.set(n, ps));
  }
  // Resultado coloreado según el equipo elegido que juega (si juegan dos elegidos, sin color)
  const equipoDe = p => { const l = sel.includes(p.local), v = sel.includes(p.visitante); return l && !v ? p.local : v && !l ? p.visitante : null; };
  return cab + resumen + [...grupos].map(([n, ps]) => {
    const jor = calc.jornadas.get(n);
    return `<section class="grupo"><h3 class="grupo__titulo"><span>Jornada ${n}</span><small>${esc(fmtDia(jor ? jor.fecha : ""))}</small></h3>
      ${ps.map(p => filaPartido(p, { textoInc: true, equipo: equipoDe(p), equipos: sel, editable: ed })).join("")}${f.estado === "todos" ? descansa(n, sel) : ""}</section>`;
  }).join("");
}

/* 3.2.1 Partidos de un equipo (escudo o un solo equipo en el filtro): dos pantallas sin scroll, primera y segunda vuelta.
   Se pasa de una a otra con los botones de arriba o deslizando de lado; se abre en la vuelta del próximo partido. */
function vistaVueltas(L, e, estado, cumpleEstado, ed, opc = {}) {
  // opc.clave: dónde recordar la vuelta elegida (la ficha de un equipo lleva la suya); opc.pref: prefijo de los id
  const calc = L.calc, finde = L.diaJornada != null;
  const total = Math.max(0, ...calc.jornadas.keys());
  const mitad = Math.ceil(total / 2);
  const suyos = L.partidos.filter(p => p.local === e || p.visitante === e).sort((a, b) => a.jornada - b.jornada);
  const vistos = suyos.filter(cumpleEstado);
  const prox = proximoGay(suyos);
  const esGayolas = !!L.propio && e === EQUIPO_PROPIO;
  const dest = L.propio || L.destacado || null;   // Gayolas en su liga; Chamberí en la Federación
  const r = { V: 0, E: 0, D: 0 };
  vistos.forEach(p => { const s = situacion(p); if (tieneResultado(s) && !s.anulado) r[resultadoPara(p, e)]++; });
  // Vuelta que se ve: la que se eligió (mientras no cambien equipo ni filtro) o la del próximo partido (o del último jugado)
  const clave = opc.clave || `${L.id}|${e}|${estado}`, pref = opc.pref || "vuelta";
  let n = ui.vueltas[clave] || 0;
  if (!n) {
    const ref = estado === "jugados" ? vistos[vistos.length - 1] : vistos.includes(prox) ? prox : vistos.find(p => !esPasado(situacion(p))) || vistos[vistos.length - 1];
    n = ref && ref.jornada > mitad ? 2 : 1;
  }
  const mes = i => MESES[i].slice(0, 3);   // «sep», para que quepa
  const corto = s => { const f = parseFecha(s); return f ? `${f.d} ${mes(f.mo - 1)}` : ""; };
  // Fecha: en la Federación, el día de la semana (sábado o domingo) o el fin de semana si aún no se sabe;
  // en la liga municipal, día y mes (el día de la semana solo si no es el de la liga)
  const fechaTxt = (p, s) => {
    const fe = fechaEfectiva(p), f = parseFecha(fe);
    if (!f) return "Sin fecha";
    if (finde && !fmtHora(fe) && !esPasado(s) && !p.fechaReprogramada) {
      const sab = new Date(Date.UTC(f.y, f.mo - 1, f.d - 1));
      return sab.getUTCMonth() === f.mo - 1 ? `${sab.getUTCDate()}-${f.d} ${mes(f.mo - 1)}` : `${sab.getUTCDate()} ${mes(sab.getUTCMonth())}-${corto(fe)}`;
    }
    return finde || diaSemana(f) !== L.dia ? `${DIAS[diaSemana(f)]} ${corto(fe)}` : corto(fe);
  };
  const fila = p => {
    const s = situacion(p), local = p.local === e, riv = local ? p.visitante : p.local;
    const res = tieneResultado(s) && !s.anulado ? resultadoPara(p, e) : null;
    const mios = local ? p.golesLocal : p.golesVisitante, suyosG = local ? p.golesVisitante : p.golesLocal;
    const fe = fechaEfectiva(p), hora = fmtHora(fe);
    let der, derTxt, derCls = "";
    if (s.tipo === "jugado") { der = `${mios}-${suyosG}`; derTxt = `${RES_TXT[res] || "resultado"} ${mios}-${suyosG}`; derCls = s.anulado ? "anul" : res; }
    else if (s.tipo === "inc") { der = "INC"; derTxt = textoIncomparecencia(p); derCls = s.anulado ? "anul" : res; }
    else if (s.tipo === "aplazado") { der = "Apl."; derTxt = "aplazado, sin fecha nueva"; derCls = "txt"; }
    else if (s.tipo === "pendiente") { der = "?"; derTxt = "falta el resultado"; derCls = "txt"; }
    else { der = hora || "—"; derTxt = hora ? "a las " + hora : finde ? "día y hora por confirmar" : "hora por confirmar"; derCls = "hora"; }
    const bajas = esGayolas && !esPasado(s) ? nBajas(p) : 0;
    const accion = ed ? "editar" : esGayolas ? (esPasado(s) ? "partido-gay" : "convocatoria") : esGay(p) ? "partido" : finde ? "acta" : "";
    const campo = !finde && p.campo ? abrevCampo(p.campo) : "";
    const etiqueta = `Jornada ${p.jornada}, ${fmtFecha(fe)}, ${local ? "en casa" : "fuera"} contra ${nombreEq(riv)}${p.campo ? ", en " + p.campo : ""}: ${derTxt}` +
      `${p.fechaReprogramada ? ", aplazado" : ""}${bajas ? ", " + plural(bajas, "baja", "bajas") : ""}${ed ? ". Editar el resultado" : ""}`;
    const cls = `vfila ${p === prox && !esPasado(s) ? "vfila--prox" : ""} ${s.anulado ? "vfila--anul" : ""}`;
    const dentro = `<span class="vfila__j">J${p.jornada}</span>
      <span class="vfila__f ${p.fechaReprogramada ? "txt-alerta" : ""}">${esc(fechaTxt(p, s))}</span>
      <span class="vfila__lv" title="${local ? "En casa" : "Fuera"}">${ic(local ? "home" : "bus", "ic--s")}</span>
      <span class="vfila__riv ${riv === dest ? "es-propio" : ""}">${ed ? `<span>${esc(nombreCorto(riv))}</span>` : btnEq(riv, "", nombreCorto(riv))}${bajas ? `<span class="badge-bajas" aria-hidden="true">${bajas}</span>` : ""}</span>
      ${finde ? "" : `<span class="vfila__campo">${esc(campo)}</span>`}
      <span class="vfila__res vfila__res--${derCls}">${esc(der)}</span>`;
    // El nombre del rival lleva a sus partidos; el resto de la fila abre el partido
    return accion
      ? `<div class="${cls}"><button class="vfila__abrir tap" data-action="${accion}" data-id="${p.id}" data-j="${p.jornada}" aria-label="${esc(etiqueta)}"></button>${dentro}</div>`
      : `<div class="${cls}">${dentro}<span class="sr-only">${esc(etiqueta)}</span></div>`;
  };
  const descanso = j => `<div class="vfila vfila--desc"><span class="vfila__j">J${j}</span>
      <span class="vfila__f">${esc(corto((calc.jornadas.get(j) || {}).fecha))}</span><span class="vfila__lv">${ic("cafe", "ic--s")}</span><span class="vfila__riv">Descansa</span></div>`;
  const pagina = (v, desde, hasta) => {
    const filas = [];
    for (let j = desde; j <= hasta; j++) {
      vistos.filter(p => p.jornada === j).forEach(p => filas.push(fila(p)));
      if (estado === "todos" && L.descansos[j] === e && !suyos.some(p => p.jornada === j)) filas.push(descanso(j));
    }
    const nombre = v === 1 ? "Primera vuelta" : "Segunda vuelta";
    return `<section class="vu-pag" id="${pref}-${v}" aria-label="${nombre}: jornadas ${desde} a ${hasta}">
      ${filas.length ? `<div class="vu-lista" data-filas="${filas.length}">${filas.join("")}</div>`
        : vacio(estado === "jugados" ? "Aún no hay partidos jugados en esta vuelta" : estado === "pendientes" ? "No quedan partidos en esta vuelta" : "No hay partidos en esta vuelta", "list")}</section>`;
  };
  // opc.jugadores: una tercera página con los jugadores del equipo (fichas de la Federación)
  if (opc.jugadores && ui.vueltas[clave] === 3) n = 3;
  const boton = v => `<button class="${v === n ? "on" : ""}" data-action="vuelta" data-v="${v}" aria-pressed="${v === n}" aria-controls="${pref}-${v}">${v === 3 ? "Jugadores" : v + "ª vuelta"}</button>`;
  return `<div class="vueltas ${finde ? "vueltas--finde" : ""}" data-k="${esc(clave)}" data-n="${n}">
    <div class="vueltas__cab"><div class="seg seg--vuelta ${opc.jugadores ? "seg--tres" : ""}" role="group" aria-label="${opc.jugadores ? "Partidos por vueltas y jugadores" : "Vuelta"}">${boton(1)}${boton(2)}${opc.jugadores ? boton(3) : ""}</div>
      ${opc.sinResumen ? "" : `<span class="liga-resumen__datos" aria-label="${r.V} ${r.V === 1 ? "victoria" : "victorias"}, ${r.E} ${r.E === 1 ? "empate" : "empates"}, ${r.D} ${r.D === 1 ? "derrota" : "derrotas"}">${circulo("V")} ${r.V} ${circulo("E")} ${r.E} ${circulo("D")} ${r.D}</span>`}${opc.ficha ? "" : botonEdicion("liga-edicion", ed, true)}</div>
    ${ed ? avisoEdicion() : ""}
    <div class="vueltas__pista">${pagina(1, 1, mitad)}${pagina(2, mitad + 1, total)}${opc.jugadores ? `<section class="vu-pag vu-pag--jug" id="${pref}-3" data-e="${esc(e)}" aria-label="Jugadores">${jugadoresFicha(e)}</section>` : ""}</div></div>`;
}
/** Tras pintar (la vista o una ficha de equipo): ajusta el alto de las filas para que cada vuelta quepa en la pantalla,
 *  deja a la vista la vuelta elegida y sigue el deslizamiento lateral. */
function prepararVueltas(raiz) {
  if (raiz.id === "vista") raiz.classList.toggle("vista--vueltas", !!$(".vueltas", raiz));
  $$(".vueltas", raiz).forEach(cont => {
    const pista = cont.querySelector(".vueltas__pista");
    ajustarVueltas(cont);
    let t;
    pista.addEventListener("scroll", () => {
      clearTimeout(t);
      t = setTimeout(() => {   // la página más cercana a donde se ha parado
        const lejos = i => Math.abs(posVuelta(pista, i + 1) - pista.scrollLeft);
        marcarVuelta(cont, [...pista.children].reduce((m, _, i) => (lejos(i) < lejos(m) ? i : m), 0) + 1);
      }, 90);
    }, { passive: true });
  });
}
/** Alto de cada fila: lo que queda hasta abajo (la barra de navegación o el final de la ficha), repartido entre las filas
 *  de la vuelta más larga (entre 24 y 46 px). */
function ajustarVueltas(cont) {
  if (!cont || !cont.isConnected) return;
  const pista = cont.querySelector(".vueltas__pista");
  const filas = Math.max(1, ...$$(".vu-lista", pista).map(x => Number(x.dataset.filas) || 1));
  const caja = cont.closest(".ov__body");
  let libre;
  if (caja) {
    // En una ficha: el alto del cuerpo del panel (en pantallas anchas el panel crece con el contenido: filas de 40 px)
    if (window.matchMedia("(min-width: 640px)").matches) libre = 40 * filas;
    else {
      const cs = getComputedStyle(caja);
      const arriba = pista.getBoundingClientRect().top - caja.getBoundingClientRect().top + caja.scrollTop;
      libre = caja.clientHeight - parseFloat(cs.paddingBottom) - arriba - 6;
    }
  } else {
    const nav = $(".navbar");
    const tope = nav ? nav.getBoundingClientRect().top : window.innerHeight;
    // (el hueco de abajo de la vista, ya ajustado a la barra de abajo, y unos píxeles para los bordes de la lista)
    const pie = parseFloat(getComputedStyle(document.getElementById("vista")).paddingBottom) || 0;
    libre = Math.min(tope, window.innerHeight - pie) - (pista.getBoundingClientRect().top + window.scrollY) - 6;
  }
  pista.style.setProperty("--fila", Math.max(24, Math.min(46, Math.floor(libre / filas))) + "px");
  // Jugadores: todos a la vista si caben (filas de 22 px como mínimo: no se tocan); si no, la lista se desplaza por dentro
  const jt = pista.querySelector(".jt-caja");
  if (jt) {
    const alto = Math.max(200, libre);
    jt.style.maxHeight = alto + "px";
    jt.style.setProperty("--fila-j", Math.max(22, Math.min(40, Math.floor((alto - 40) / (Number(jt.dataset.filas) || 1)))) + "px");
  }
  pista.scrollLeft = posVuelta(pista, Number(cont.dataset.n));
}
/** Desplazamiento lateral en el que empieza una vuelta. */
const posVuelta = (pista, n) => { const v = pista.children[n - 1]; return v ? v.offsetLeft - pista.children[0].offsetLeft : 0; };
window.addEventListener("resize", () => $$(".vueltas").forEach(ajustarVueltas));
/** Marca la vuelta que se ve (botones de arriba) y la recuerda (en la vista, mientras no cambien el equipo o el filtro). */
function marcarVuelta(cont, n) {
  if (!cont || !(n >= 1 && n <= cont.querySelector(".vueltas__pista").children.length)) return;
  cont.dataset.n = n;
  ui.vueltas[cont.dataset.k] = n;
  $$(".seg--vuelta > button", cont).forEach(b => { const on = Number(b.dataset.v) === n; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
/* 3.3 Calendario: todos los días de partido de la liga (domingos o sábados, según el grupo), por meses, en una pantalla */
function vistaCalendario(L = ligaPrincipal()) {
  const calc = L.calc, propio = L.propio || L.destacado || null;
  const nP = L.propio ? "Gayolas" : propio ? nombreEq(propio) : "";   // equipo cuyos resultados colorean el calendario
  const finde = L.diaJornada != null;   // jornadas de fin de semana: el partido de la jornada puede ser otro día
  const esP = p => !!propio && (p.local === propio || p.visitante === propio);   // partido del equipo destacado
  const js = [...calc.jornadas.values()];
  const dia = s => (s || "").slice(0, 10);
  // (Federación: cuentan los días de jornada, no los sábados o días entre semana en que se juega cada partido)
  const fechas = [...js.map(j => j.fecha), ...L.partidos.filter(p => !finde || p.fechaReprogramada).map(p => dia(fechaEfectiva(p)))].filter(Boolean).sort();
  if (!fechas.length) return vacio("No hay fechas en el calendario", "cal");
  const aUTC = s => { const f = parseFecha(s); return Date.UTC(f.y, f.mo - 1, f.d); };
  const aTxt = ms => new Date(ms).toISOString().slice(0, 10);
  // Días de la liga (domingos o sábados) entre la primera y la última fecha, más cualquier otro día de un partido aplazado
  const dias = new Set();
  let d = aUTC(fechas[0]);
  while (new Date(d).getUTCDay() !== L.dia) d -= 86400000;
  for (const fin = aUTC(fechas[fechas.length - 1]); d <= fin; d += 7 * 86400000) dias.add(aTxt(d));
  const aplazados = L.partidos.filter(p => p.fechaReprogramada);
  aplazados.forEach(p => dias.add(dia(p.fechaReprogramada)));
  const proxGay = L.propio ? proximoGay() : propio ? proximoGay(L.partidos.filter(esP).sort((a, b) => a.jornada - b.jornada)) : null;
  const colorGay = p => {   // color de un partido de Gayolas jugado fuera de su jornada (aplazado)
    const s = situacion(p), res = tieneResultado(s) && !s.anulado ? resultadoPara(p, propio) : null;
    return s.anulado ? "anul" : res ? res : s.tipo === "pendiente" ? "pend" : p === proxGay && s.tipo === "futuro" ? "prox" : "fut";
  };
  const hayAplGay = aplazados.some(esP), hayAplOtros = aplazados.some(p => !esP(p));
  const nombreDia = DIAS_LARGOS[L.dia];
  const celda = f => {
    const fp = parseFecha(f);
    const j = js.find(x => x.fecha === f);
    const delDia = L.partidos.filter(p => dia(fechaEfectiva(p)) === f);                    // lo que se juega ese día
    const apl = delDia.filter(p => p.fechaReprogramada && !(j && p.jornada === j.num));    // aplazados de otras jornadas
    const gm = delDia.find(esP) || (finde && j ? j.partidos.find(p => esP(p) && !p.fechaReprogramada) : null);   // partido del destacado ese día (o ese fin de semana)
    const gmApl = gm && apl.includes(gm);
    const gayFuera = j && !gm && j.partidos.find(esP);                                      // Gayolas no juega su jornada ese día
    const num = diaSemana(fp) === L.dia ? `<span class="cal__n">${fp.d}</span>` : `<span class="cal__n cal__n--otro">${DIAS[diaSemana(fp)]} ${fp.d}</span>`;
    const hoy = f === calc.hoy ? " cal--hoy" : "";
    if (!j && !apl.length) return `<span class="cal__d cal--desc${hoy}" aria-label="${esc(fmtDia(f))}: sin jornada">${num}<span class="cal__j">Desc.</span></span>`;
    const pAplRef = gmApl ? gm : apl[0];
    const campo = gm ? gm.campo : !j && pAplRef ? pAplRef.campo : "";
    let c, txt, cls = "";
    if (j && !gmApl && !propio) { const cj = colorJornadaGrupo(j); c = cj.c; txt = cj.txt; }
    else if (j && !gmApl) {
      if (gayFuera) { c = "movido"; txt = nP + " juega este partido el " + fmtFecha(gayFuera.fechaReprogramada); }
      else { const cj = colorJornada(j, propio); c = cj.c; txt = cj.res ? RES_TXT[cj.res] + " " + marcadorTexto(cj.pgj) : { prox: "próxima jornada", pend: "falta el resultado de " + nP, anul: "anulado", fut: "por jugar" }[c]; }
    } else if (gm) {
      c = colorGay(gm); cls = " cal--aplgay";
      const s = situacion(gm);
      txt = "partido aplazado de " + nP + ", jornada " + gm.jornada + (tieneResultado(s) && !s.anulado ? ", " + RES_TXT[resultadoPara(gm, propio)] + " " + marcadorTexto(gm) : "");
    } else {
      c = "aplotro";
      txt = apl.length > 1 ? `${apl.length} partidos aplazados (${[...new Set(apl.map(p => "jornada " + p.jornada))].join(", ")})`
        : `partido aplazado${propio ? " de otros equipos" : ""}, jornada ${pAplRef.jornada} (${nombreEq(pAplRef.local)} contra ${nombreEq(pAplRef.visitante)})`;
    }
    const otrosApl = apl.filter(p => p !== gm);
    const jNum = j && !gmApl ? j.num : pAplRef.jornada;
    const jTxt = `J${jNum}${j && apl.length ? ` <b class="cal__aj">J${apl[0].jornada}</b>` : ""}`;
    // En la Federación, en vez del pabellón: el día y la hora del partido del destacado (si ya se saben)
    const hFed = finde && gm && !gmApl && fmtHora(gm.fecha) ? `${"DLMXJVS"[diaSemana(parseFecha(gm.fecha.slice(0, 10)))]} ${fmtHora(gm.fecha)}` : "";
    const linea3 = c === "movido" ? `<span class="cal__c cal__c--apl">aplaz.</span>`
      : finde ? (hFed ? `<span class="cal__c cal__c--hora">${esc(hFed)}</span>` : "")
      : campo ? `<span class="cal__c">${ic("pin")}${esc(abrevCampo(campo))}</span>`
      : !propio && !j && apl.length > 1 ? `<span class="cal__c cal__c--apl">${apl.length} part.</span>` : "";
    const aria = `${fmtDia(f)}: ${j && !gmApl ? "jornada " + j.num + ", " : ""}${txt}${hFed ? ", " + nP + " juega el " + fmtDia(gm.fecha) + " a las " + fmtHora(gm.fecha) : ""}${campo ? ", en " + campo : ""}` +
      `${j && j.reprogramados ? ", con un partido aplazado" : ""}${j && otrosApl.length ? ", y partido aplazado de la jornada " + otrosApl[0].jornada : ""}`;
    return `<button class="cal__d cal--${c}${cls}${hoy} tap" data-action="jornada" data-j="${jNum}"${L.propio ? "" : ` data-g="${L.id}"`} aria-label="${esc(aria)}">
      ${num}<span class="cal__j">${jTxt}</span>${linea3}${j && j.reprogramados ? `<span class="tira__dot" aria-hidden="true"></span>` : ""}</button>`;
  };
  const meses = porMes([...dias].sort(), x => x);
  const jugadas = js.filter(j => j.estado === "jugada").length;
  const corto = f => fmtDia(f).replace(/^\S+ /, "");
  const aplLey = aplazados.length ? `${hayAplGay ? `<span><i class="dot dot--aplgay"></i>Aplazado de ${esc(nP)}</span>` : ""}${hayAplOtros ? `<span><i class="dot dot--aplotro"></i>Aplazado de otros</span>` : ""}<span><i class="dot dot--apl"></i>Jornada con aplazado</span>` : "";
  const leyenda = propio
    ? (L.propio ? (aplLey ? `<div class="leyenda leyenda--mini">${aplLey}</div>` : "")
      : `<div class="leyenda leyenda--mini"><span>Colores: resultados de <b>${esc(nP)}</b></span>${aplLey}</div>`)
    : `<div class="leyenda leyenda--mini"><span><i class="dot dot--jug"></i>Jugada</span><span><i class="dot dot--pend"></i>Falta algún resultado</span><span><i class="dot dot--prox"></i>Próxima</span>${aplazados.length ? `<span><i class="dot dot--aplotro"></i>Aplazados</span><span><i class="dot dot--apl"></i>Jornada con aplazado</span>` : ""}</div>`;
  return `<div class="cal-cab"><span><b>${jugadas}</b> de ${js.length} jugadas${propio ? "" : ` · los ${nombreDia}s`}</span><span>${esc(corto(fechas[0]))} – ${esc(corto(fechas[fechas.length - 1]))}</span></div>
    <div class="cal">${meses.map(m => `<div class="cal__mes"><span class="cal__mt"${m.items.length > 5 ? ` style="grid-row: span ${Math.ceil(m.items.length / 5)}"` : ""}>${m.titulo.slice(0, 3)}</span>${m.items.map(celda).join("")}</div>`).join("")}</div>
    ${leyenda}`;
}

/** Abreviatura del campo para el calendario (Ajustes › Campos); el nombre completo va en la etiqueta accesible. */
function abrevCampo(nombre) {
  const t = String(nombre || "").trim().toLocaleLowerCase("es");
  const c = datos.campos.find(x => x.nombre.toLocaleLowerCase("es") === t);
  return c ? c.abrev : abrevCampoAuto(nombre);
}

/* 3.4 Vista cruzada */
function vistaCruzada(L = ligaPrincipal()) {
  const calc = L.calc, EQUIPO_PROPIO = L.propio || L.destacado;
  const eqs = [...L.equipos].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  const diaMes = f => { const x = parseFecha(f); return x ? `${x.d}/${x.mo}` : ""; };
  const cab = eqs.map(e => `<th scope="col" class="xh ${e.id === EQUIPO_PROPIO ? "xgay" : ""}" title="${esc(e.nombre)}"><button class="eq-link xh-btn" data-action="equipo-partidos" data-e="${esc(e.id)}" aria-label="Ver los partidos de ${esc(e.nombre)}"><span class="xv">${esc(e.abrev)}</span></button></th>`).join("");
  const filas = eqs.map(l => {
    const celdas = eqs.map(v => {
      if (l.id === v.id) return `<td aria-label="Sin partido"><span class="xdiag"></span></td>`;
      const p = calc.cruce.get(l.id + "|" + v.id);
      const gay = l.id === EQUIPO_PROPIO || v.id === EQUIPO_PROPIO;
      if (!p) return `<td class="${gay ? "xgay" : ""}"><span class="xbtn">—</span></td>`;
      const s = situacion(p);
      const cls = [gay ? "xgay" : ""];
      let l1, l2 = "";
      if (s.tipo === "jugado") l1 = `<span class="xs">${p.golesLocal}-${p.golesVisitante}</span>`;
      else if (s.tipo === "inc") { l1 = `<span class="xs">INC</span>`; l2 = `<span class="xl2">${esc(abrevEq(p.noPresentado))}</span>`; }
      else {
        l1 = `<span class="xj">J${p.jornada}</span>`;
        if (p.fechaReprogramada && s.jornadaPasada) l2 = `<span class="xl2 xrep">${esc(diaMes(p.fechaReprogramada))}</span>`;
        else if (s.tipo === "pendiente") { cls.push("xc--pend"); l2 = `<span class="xl2">Pte.</span>`; }
        else if (s.tipo === "aplazado") l2 = `<span class="xl2">Apl.</span>`;
        cls.push("xc--fut");
      }
      if (s.anulado) { cls.push("xc--anul"); l2 = `<span class="xl2">Anul</span>`; }
      const estado = s.anulado ? ", anulado" : s.tipo === "pendiente" ? ", pendiente de resultado" : p.fechaReprogramada ? ", aplazado al " + fmtFecha(p.fechaReprogramada) : "";
      const etiqueta = `${l.nombre} contra ${v.nombre}, jornada ${p.jornada}${marcadorTexto(p) ? ", " + marcadorTexto(p) : ""}${estado}`;
      return `<td class="${cls.join(" ")}"><button class="xbtn tap" data-action="${gay ? "partido-gay" : "jornada"}" data-id="${p.id}" data-j="${p.jornada}"${p.grupo ? ` data-g="${p.grupo}"` : ""} aria-label="${esc(etiqueta)}" title="${esc(etiqueta)}">${l1}${l2}</button></td>`;
    }).join("");
    return `<tr><th scope="row" class="${l.id === EQUIPO_PROPIO ? "xgay" : ""}" title="${esc(l.nombre)}">${btnEq(l.id, "xr-btn", l.abrev)}</th>${celdas}</tr>`;
  }).join("");
  // Más de 12 equipos: la tabla no cabe a lo ancho y se desliza dentro de su recuadro
  const ancha = eqs.length > 12;
  return `<div class="xwrap ${ancha ? "xwrap--desliza" : ""}"><table class="xtable ${eqs.length > 10 ? "xtable--n" + Math.min(eqs.length, 12) : ""} ${ancha ? "xtable--ancha" : ""}"${ancha ? ` style="min-width:${44 + eqs.length * 36}px"` : ""}>
      <caption class="sr-only">Tabla cruzada: filas equipo local, columnas equipo visitante</caption>
      <colgroup><col class="xcol-eq"><col span="${eqs.length}"></colgroup>
      <thead><tr><th class="xcorner" rowspan="2" scope="col"><span>LOCAL</span><span>↓</span></th><th class="xvis" colspan="${eqs.length}" scope="colgroup">VISITANTE →</th></tr>
        <tr>${cab}</tr></thead>
      <tbody>${filas}</tbody></table></div>
    ${L.partidos.some(p => p.fechaReprogramada) ? `<div class="leyenda"><span><b class="xrep">14/2</b>&nbsp;en rojo = partido aplazado a esa fecha</span></div>` : ""}`;
}

/* ---------- 4. EQUIPO: rankings y jugadores ---------- */
// [clave, nombre, abreviatura de columna, icono, grupo]: «juego» o «dest» (destacados de los partidos)
/* Estadísticas de los jugadores: [clave, nombre, cabecera de la tabla, icono, bloque, es porcentaje].
   Bloques de la tabla de Jugadores: «partidos» (los partidos en que ha jugado) e «indiv» (actuación individual). */
const ESTADISTICAS = [
  ["pj", "Partidos jugados", "PJ", "shirt", "partidos"], ["pg", "Partidos ganados", "PG", "trophy", "partidos"],
  ["pctg", "% partidos ganados", "%G", "trophy", "partidos", true], ["pp", "Partidos perdidos", "PP", "cross", "partidos"],
  ["pctp", "% partidos perdidos", "%P", "cross", "partidos", true], ["canas", "Cañas pagadas", "Cañ", "beer", "partidos"],
  ["goles", "Goles", "Gol", "ball", "indiv"], ["asist", "Asistencias", "Asis", "asist", "indiv"], ["exp", "Expulsiones", "Exp", "tarjeta", "indiv"],
  ["crack", "El crack", "", "estrella", "indiv"], ["dandy", "El dandy", "", "dandy", "indiv"],
  ["vayadia", "Vaya día", "", "vayadia", "indiv"], ["duro", "El duro", "", "duro", "indiv"],
];
const BLOQUES_JUG = [["partidos", "Partidos", "shirt"], ["indiv", "Actuación individual", "estrella"]];
/** Valor para mostrar: los porcentajes con «%» (y «–» si aún no ha jugado). */
const valorEst = (k, v) => (ESTADISTICAS.find(e => e[0] === k) || [])[5] ? (v === null ? "–" : v + "%") : v;
/** Nombre corto (botones de ordenar y ficha del jugador). */
const nombreCortoEst = t => { const c = t.replace(/^% partidos /, "% ").replace(/^Partidos /, "").replace(" pagadas", ""); return c.charAt(0).toUpperCase() + c.slice(1); };
/** Estadísticas por jugador a partir de las fichas (incluye partidos anulados). */
function estadisticasJugadores() {
  const m = new Map(datos.jugadores.map(j => [j.id, { pj: 0, pg: 0, pe: 0, pp: 0, goles: 0, asist: 0, canas: 0, exp: 0, crack: 0, dandy: 0, vayadia: 0, duro: 0, propia: 0, conv: 0 }]));
  datos.partidos.forEach(p => {
    const d = datos.detalleGayolas[p.id];
    if (!d) return;
    const res = resultadoPara(p, EQUIPO_PROPIO);
    (d.participantes || []).forEach(id => {
      const x = m.get(id); if (!x) return;
      x.pj++;
      if (res === "V") x.pg++; else if (res === "E") x.pe++; else if (res === "D") x.pp++;
    });
    (d.goles || []).forEach(g => {
      if (g.equipo === "gay") {
        if (m.has(g.goleador)) m.get(g.goleador).goles++;
        if (m.has(g.asistente)) m.get(g.asistente).asist++;
      } else if (typeof g.goleador === "string" && m.has(g.goleador.slice(3)) && g.goleador.startsWith("pp:")) m.get(g.goleador.slice(3)).propia++;
    });
    (d.canas || []).forEach(id => { if (m.has(id)) m.get(id).canas++; });
    (d.expulsiones || []).forEach(id => { if (m.has(id)) m.get(id).exp++; });
    PREMIOS.forEach(([k]) => { const id = d.premios && d.premios[k]; if (id && m.has(id)) m.get(id)[k]++; });
    Object.keys(d.convocatoria || {}).forEach(id => { if (m.has(id) && d.convocatoria[id] && d.convocatoria[id].estado && d.convocatoria[id].estado !== "sin") m.get(id).conv++; });
  });
  // Porcentaje de partidos ganados y perdidos sobre los jugados (null si aún no ha jugado)
  m.forEach(x => { x.pctg = x.pj ? Math.round(100 * x.pg / x.pj) : null; x.pctp = x.pj ? Math.round(100 * x.pp / x.pj) : null; });
  return m;
}
function vistaEquipo() {
  const tabs = pestañas("sub-equipo", ui.subEquipo, [["rankings", "Destacados", "estrella"], ["jugadores", "Jugadores", "users"]]);
  return tabs + (ui.subEquipo === "jugadores" ? vistaJugadores() : vistaRankings());
}
function vistaRankings() {
  const st = estadisticasJugadores();
  const tarjeta = ([k, titulo, , icono]) => {
    const lista = datos.jugadores.map(j => ({ j, v: st.get(j.id)[k] })).filter(x => x.v > 0)
      .sort((a, b) => (b.v - a.v) || a.j.nombre.localeCompare(b.j.nombre, "es", { sensitivity: "base" }));
    // Posición compartida en empates (1, 2, 2, 4…); se resaltan los que quedan entre los 4 primeros
    let pos = 0;
    lista.forEach((x, i) => { pos = i > 0 && x.v === lista[i - 1].v ? pos : i + 1; x.pos = pos; });
    const top = lista.filter(x => x.pos <= 4), resto = lista.filter(x => x.pos > 4);
    return `<section class="card rk"><h3>${ic(icono, "ic--s")} ${titulo}</h3>
      ${top.length ? `<ol>${top.map(x => `<li><span class="rk-pos rk-pos--${x.pos}">${x.pos}</span><button class="rk-n" data-action="jugador-detalle" data-id="${x.j.id}">${esc(x.j.nombre)}</button><span class="rk-v">${x.v}</span></li>`).join("")}</ol>`
        : `<p class="nota">Sin datos todavía</p>`}
      ${resto.length ? `<p class="rk-resto">${resto.map(x => `${esc(x.j.nombre)} ${x.v}`).join(" · ")}</p>` : ""}</section>`;
  };
  return `<div class="rk-grid">${ESTADISTICAS.filter(e => !e[5]).map(tarjeta).join("")}</div>
    <p class="nota">Salen de los detalles de los partidos de Gayolas (los destacados, de lo que se elige en cada partido jugado).</p>`;
}
function vistaJugadores() {
  const st = estadisticasJugadores();
  const bloque = ui.grupoJug === "indiv" ? "indiv" : "partidos";
  const cols = ESTADISTICAS.filter(e => e[4] === bloque);
  // Orden: se toca la cabecera de una columna (otra vez, al revés). Números de mayor a menor; nombres de la A a la Z.
  const k = cols.some(e => e[0] === ui.ordenJug) || ui.ordenJug === "nombre" ? ui.ordenJug : cols[0][0];
  const inv = !!ui.ordenJugInv;
  const num = v => (v === null ? -1 : v);   // los porcentajes sin partidos jugados van al final
  const lista = [...datos.jugadores].sort((a, b) => {
    if (a.activo !== b.activo) return a.activo ? -1 : 1;
    const nom = a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
    const r = k === "nombre" ? nom : (num(st.get(b.id)[k]) - num(st.get(a.id)[k]));
    return (inv ? -r : r) || nom;
  });
  // Selector de bloque: Partidos | Actuación individual (con su icono)
  const selGrupo = `<div class="seg seg--grupo seg--jug" role="group" aria-label="Estadísticas que se muestran">${BLOQUES_JUG.map(([v, t, icono]) =>
    `<button class="${v === bloque ? "on" : ""}" data-action="grupo-jug" data-v="${v}" aria-pressed="${v === bloque}">${ic(icono, "ic--s")} ${t}</button>`).join("")}</div>`;
  const filas = lista.map(j => {
    const x = st.get(j.id);
    return `<tr class="${j.activo ? "" : "inactivo"}" data-action="jugador-detalle" data-id="${j.id}"><td class="${k === "nombre" ? "col-orden" : ""}"><button class="pj-nombre tap" data-action="jugador-detalle" data-id="${j.id}" aria-label="Ver la ficha de ${esc(j.nombre)}${Number.isInteger(j.dorsal) ? ", dorsal " + j.dorsal : ""}">${dorsalHtml(j)}<span class="pj-nombre__txt">${esc(j.nombre)}</span>${j.activo ? "" : `<span class="chip">Inactivo</span>`}</button></td>
      ${cols.map(([c]) => `<td class="${c === k ? "col-orden" : ""}">${valorEst(c, x[c])}</td>`).join("")}</tr>`;
  }).join("");
  // Cabeceras: cada una es un botón para ordenar; la columna activa lleva una flecha (abajo: de más a menos o A-Z)
  const sentido = c => (c !== k ? "none" : (c === "nombre") !== inv ? "ascending" : "descending");
  const cab = (c, t, contenido, extra = "") => `<th scope="col" class="${c === k ? "col-orden" : ""} ${extra}" aria-sort="${sentido(c)}" title="${esc(t)}">
      <button data-action="ordenar" data-col="${c}" aria-label="Ordenar por ${esc(t.toLowerCase())}${c === k ? " (pulsa otra vez para invertir)" : ""}">${contenido}${c === k ? `<i class="flecha-orden ${inv ? "flecha-orden--arriba" : ""}" aria-hidden="true"></i>` : ""}</button></th>`;
  // Leyenda: qué es cada columna (las de los destacados llevan icono en la cabecera)
  const leyenda = cols.map(([c, t, corto, icono]) => `<span>${corto ? `<b>${esc(corto)}</b>` : ic(icono, "ic--xs")} ${esc(nombreCortoEst(t))}</span>`).join("");
  return `${selGrupo}
    ${datos.jugadores.length ? `<div class="table-wrap"><table class="ptable ptable--jug ptable--${bloque}">
      <caption class="sr-only">Estadísticas de los jugadores de Gayolas. Toca la cabecera de una columna para ordenar.</caption>
      <thead><tr>${cab("nombre", "Jugador", "Jugador", "th-nombre")}${cols.map(([c, t, corto, icono]) => cab(c, t, corto || ic(icono, "ic--s"))).join("")}</tr></thead>
      <tbody>${filas}</tbody></table></div>
      <p class="leyenda-jug">${ic("sort", "ic--xs")} Toca la cabecera de una columna para ordenar; otra vez, al revés.</p>
      <p class="leyenda-jug leyenda-jug--cols">${leyenda}</p>`
    : vacio(modoEdicion ? "Aún no hay jugadores. Añade el primero con el botón +" : "Aún no hay jugadores", "users")}
    ${modoEdicion ? `<button class="fab tap" data-action="jugador-nuevo" aria-label="Añadir jugador">${ic("plus")} Jugador</button>` : ""}`;
}

/* ---------- 1b. INICIO DE LA FEDERACIÓN: próximo partido de FS Chamberí (sobre parqué), clasificación y temporada ---------- */
function vistaInicioFed() {
  const L = ligaFed(), e = L.destacado, cf = L.calc;
  if (!e || !cf) return vacio("No hay datos de la Federación", "users");
  const suyos = L.partidos.filter(p => p.local === e || p.visitante === e).sort((a, b) => a.jornada - b.jornada);
  const pc = proximoGay(suyos);   // el de hoy, el próximo o, si ya no quedan, el último
  let prox = "";
  if (pc) {
    const s = situacion(pc), futuro = !esPasado(s), esHoy = diaPartido(pc) === calc.hoy;
    const local = pc.local === e, rival = local ? pc.visitante : pc.local;
    const h = fmtHora(s.fecha), porConfirmar = futuro && !h;
    // Escudo de Gayolas: si su próximo partido coincide con este (verde, amarillo, rojo o gris, como en la tarjeta de Gayolas)
    const pg = proximoGay();
    const co = (futuro || esHoy) && pg && !esPasado(situacion(pg)) ? coincidencia(pg, pc) : null;
    const hG = pg ? fmtHora(fechaEfectiva(pg)) : "";
    const txtGay = co ? `Gayolas: ${fmtDia(fechaEfectiva(pg))}${hG ? " a las " + hG : ""} (${co.txt.charAt(0).toLocaleLowerCase("es") + co.txt.slice(1)})` : "";
    prox = `<section class="home-prox home-prox--madera" aria-label="${esHoy ? "Partido de hoy" : futuro ? "Próximo partido" : "Último partido"} de ${esc(nombreEq(e))}">
      <svg class="hero__pista" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g fill="none" stroke="#fff" stroke-width="3"><rect x="10" y="10" width="380" height="180" rx="4"/><path d="M200 10v180"/><circle cx="200" cy="100" r="34"/>
        <path d="M10 40a60 60 0 0 1 0 120M390 40a60 60 0 0 0 0 120"/></g></svg>
      <div class="home-prox__top"><span class="hero__overline">${ic("ball", "ic--s")} ${esHoy ? "Hoy" : futuro ? "Próximo" : "Último"} · J${pc.jornada} · ${local ? "Local" : "Visitante"}</span>
        <span class="home-prox__der">${co ? `<span class="esc-dest esc-dest--gay esc-dest--${co.c}" title="${esc(txtGay)}">${ic("escudo", "esc-dest__ic")}</span>` : ""}${ic("chev-r", "home-prox__chev")}</span></div>
      <div class="home-prox__fila"><div class="home-prox__rival"><span class="sr-only">Rival de ${esc(nombreEq(e))}: </span>${esc(nombreEq(rival))}${tieneResultado(s) ? ` <span class="home-prox__res">${esc(marcadorTexto(pc))}</span>` : ""}</div></div>
      <div class="home-prox__meta">${porConfirmar ? `<span>${ic("clock", "ic--s")} Día y hora por confirmar</span>` : `<span>${ic("cal", "ic--s")} ${esc(fmtDia(s.fecha))}</span>${h ? `<span>${ic("clock", "ic--s")} ${esc(h)}</span>` : ""}`}${pc.campo ? linkCampo(pc.campo) : `<span>${ic("pin", "ic--s")} Pabellón por confirmar</span>`}</div>
      <button class="home-prox__abrir tap" data-action="acta" data-id="${pc.id}"
        aria-label="Abrir el partido de la jornada ${pc.jornada}: ${esc(nombreEq(pc.local))} contra ${esc(nombreEq(pc.visitante))}${txtGay ? ". " + esc(txtGay) : ""}"></button>
    </section>`;
  }
  // Clasificación resumida: 2 primeros + FS Chamberí (o los 3 primeros si está entre los 2 primeros); sin resaltar los primeros
  const activos = cf.filas.filter(f => !f.eliminado), fe = cf.porId.get(e);
  const mostrar = fe && !fe.eliminado && fe.pos <= 2 ? activos.slice(0, 3) : [...activos.slice(0, 2), fe].filter(Boolean);
  const filasClas = mostrar.map((f, i) => {
    const salto = i === 2 && f.id === e && (f.eliminado || f.pos > 3);
    return `${salto ? `<tr class="sep" aria-hidden="true"><td colspan="4">···</td></tr>` : ""}
      <tr class="${f.id === e ? "row-gay" : ""}" data-action="equipo-partidos" data-e="${f.id}"><td><span class="pos">${f.eliminado ? "–" : f.pos}</span></td>
      <td class="eq"><button class="eq-btn" data-action="equipo-partidos" data-e="${f.id}" aria-label="Ver los partidos de ${esc(f.nombre)}">${esc(f.nombre)}</button></td><td class="pj">${f.pj} <small>PJ</small></td><td class="pts">${f.pts} <small>pts</small></td></tr>`;
  }).join("");
  const clas = `<section class="card home-clas">
      <div class="home-cab"><h2>${ic("trophy", "ic--s")} Clasificación</h2><button class="btn btn--text tap" data-action="tab" data-tab="clasificacion">Ver toda ${ic("chev-r", "ic--xs")}</button></div>
      <table class="mini-tabla"><thead class="sr-only"><tr><th scope="col">Posición</th><th scope="col">Equipo</th><th scope="col">Partidos jugados</th><th scope="col">Puntos</th></tr></thead>
      <tbody>${filasClas}</tbody></table></section>`;
  // Temporada: tira por vueltas, con los resultados de FS Chamberí
  const js = [...cf.jornadas.values()], mitad = Math.ceil(js.length / 2);
  const v1 = js.slice(0, mitad), v2 = js.slice(mitad), jugadas = js.filter(j => j.estado === "jugada").length;
  const vuelta = (t, lista) => lista.length ? `<div class="vuelta"><div class="vuelta__t"><span>${t}</span><span>J${lista[0].num}–J${lista[lista.length - 1].num}</span></div>
      <div class="tira">${lista.map(j => tramoJornada(j, e, LIGA_FED)).join("")}</div></div>` : "";
  const temp = `<section class="card home-temp">
      <div class="home-cab"><h2>${ic("cal", "ic--s")} Temporada</h2><span class="home-cab__dato"><b>${jugadas}</b> de ${js.length} jugadas</span></div>
      ${vuelta("1.ª vuelta", v1)}${vuelta("2.ª vuelta", v2)}</section>`;
  return `<div class="home home--fed">${prox}${clas}${temp}</div>`;
}
