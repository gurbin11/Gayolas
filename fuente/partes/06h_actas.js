
/* =====================================================================
   10d. ACTAS DE LA FEDERACIÓN: el detalle de cada partido jugado (goles con minuto y jugador,
   tarjetas, alineaciones, entrenadores y árbitros). GitHub lo baja de la RFFM a federacion_actas.json;
   la app lo lee al abrir un partido (y el móvil lo guarda para verlo sin conexión).
   ===================================================================== */
let actasFed = null;   // promesa con el contenido de federacion_actas.json (se pide una vez por sesión)
function cargarActas() {
  if (!actasFed) actasFed = fetch("federacion_actas.json", { cache: "no-cache" })
    .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(j => { Object.values(j || {}).forEach(ajustarParticipacion); actasCache = j; return j; })
    .catch(e => { actasFed = null; throw e; });
  return actasFed;
}
/** Quién jugó. La RFFM trae «participacion» por jugador, pero muchas veces no se rellena: en bastantes actas todo el
 *  banquillo de un equipo (y alguna vez hasta titulares) sale a 0, aunque marquen o vean tarjeta. Así que:
 *  los titulares jugaron; quien marcó (también en propia) o vio tarjeta, jugó; y si a ningún suplente de un equipo
 *  se le marcó, el acta no lo dice: se dan por jugados todos (y en el acta se avisa, sinPart). */
function ajustarParticipacion(a) {
  if (!a || a.sin || !a.jug || a.sinPart) return a;
  a.sinPart = {};
  ["l", "v"].forEach(e => {
    const otro = e === "l" ? "v" : "l", js = a.jug[e] || [];
    const hizo = new Set([...(a.goles || []).filter(x => (x.t === "pp" ? x.e === otro : x.e === e)).map(x => x.n),
      ...(a.tarjetas || []).filter(x => x.e === e).map(x => x.n)]);
    const sup = js.filter(j => !j.tit);
    const sinDato = sup.length > 0 && !sup.some(j => j.jug);
    a.sinPart[e] = sinDato;
    js.forEach(j => { j.jug = j.tit || j.jug || sinDato || hizo.has(j.n) ? 1 : 0; });
  });
  return a;
}
const urlActaRffm = n => `https://www.rffm.es/acta-partido/${encodeURIComponent(n)}?temporada=22&competicion=26738221&grupo=26771029`;

/** Federación › un partido: su acta. */
function abrirActa(id) {
  const p = partidoPorId(id);
  if (!p) return;
  const st = { estado: "cargando", acta: null };
  const o = abrirOverlay({
    tipo: "full", titulo: `Jornada ${p.jornada} · ${esc(abrevEq(p.local))} – ${esc(abrevEq(p.visitante))}`,
    contenido: () => contenidoActa(p, st),
  });
  cargarActas().then(todas => { st.acta = todas[p.id] || null; st.estado = st.acta && !st.acta.sin ? "ok" : "sin"; o.pintar(); })
    .catch(() => { st.estado = "error"; o.pintar(); });
}

function contenidoActa(p, st) {
  const s = situacion(p), g = p.grupo ? grupoPorId(p.grupo) : null, dest = g && g.destacado;
  const h = fmtHora(s.fecha);
  const cuando = !h && g && g.diaJornada != null && !esPasado(s) ? "Día y hora por confirmar" : fmtDia(s.fecha) + (h ? " · " + h : "");
  const meta = `<p class="ov-sub"><span class="nowrap">${ic("cal", "ic--s")} J${p.jornada} · ${esc(cuando)}</span> ${p.campo ? linkCampo(p.campo) : `<span class="nowrap">${ic("pin", "ic--s")} Pabellón por confirmar</span>`}</p>`
    + (p.fechaReprogramada ? `<p class="txt-alerta" style="font-size:14px">Aplazado (su jornada era el fin de semana del ${esc(fmtDia(p.fecha))})</p>` : "");
  const centro = s.tipo === "jugado" ? `${p.golesLocal} - ${p.golesVisitante}` : s.tipo === "pendiente" ? "? - ?" : (h || "vs");
  const eq = id => `<div class="md-eq ${id === dest ? "es-propio" : ""}">${btnEq(id)}<small>${id === p.local ? "Local" : "Visitante"}</small></div>`;
  const res = dest && tieneResultado(s) && !s.anulado && (p.local === dest || p.visitante === dest) ? resultadoPara(p, dest) : null;
  const marcador = `<div class="md ${res ? "md--" + res : ""}">${eq(p.local)}<div class="md-score">${esc(centro)}</div>${eq(p.visitante)}</div>`;
  const botones = `<div class="botonera">${p.acta ? `<a class="btn btn--outline tap" href="${urlActaRffm(p.acta)}" target="_blank" rel="noopener">${ic("chev-r")} Ver el acta en la RFFM</a>` : ""}
    <button class="btn btn--outline tap" data-action="jornada" data-j="${p.jornada}" data-g="${esc(p.grupo || "")}">${ic("list")} Ver jornada</button></div>`;
  const aviso = (icono, texto) => `<div class="aviso aviso--info">${ic(icono)}<span>${texto}</span></div>`;
  let cuerpo;
  if (!esPasado(s)) cuerpo = aviso("info", "El acta estará aquí cuando se juegue el partido.");
  else if (st.estado === "cargando") cuerpo = `<p class="nota">Cargando el acta…</p>`;
  else if (st.estado === "error") cuerpo = aviso("warn", "No se ha podido cargar el acta. La primera vez hace falta conexión; después se puede ver también sin ella.");
  else if (st.estado === "sin") cuerpo = aviso("info", st.acta && st.acta.sin ? "La RFFM no tiene el detalle de este partido." : "El acta de este partido aún no se ha descargado: se actualiza sola en unos minutos.");
  else cuerpo = detalleActa(p, st.acta, dest);
  return meta + marcador + cuerpo + botones;
}

/** Minuto de un gol o una tarjeta: la RFFM pone 999 cuando no lo anota (p. ej., tarjetas al acabar el partido). */
const minutoActa = m => Number.isInteger(m) && m < 200 ? m + "'" : "";
function detalleActa(p, a, dest) {
  const ab = e => abrevEq(e === "l" ? p.local : p.visitante);
  const esDest = e => !!dest && (e === "l" ? p.local : p.visitante) === dest;
  const quien = x => `<b>${esc(x.n)}</b>${Number.isInteger(x.d) ? ` <small>(${x.d})</small>` : ""}`;
  const equipo = e => `<span class="acta-eq ${esDest(e) ? "es-propio" : ""}">${esc(ab(e))}</span>`;
  // Goles, con el marcador de cada momento
  let l = 0, v = 0;
  const TIPO_GOL = { p: " · penalti", pp: " · en propia puerta" };
  const goles = (a.goles || []).map(x => {
    if (x.e === "l") l++; else v++;
    return `<li class="acta-fila"><span class="acta-min">${minutoActa(x.m)}</span><span class="acta-marc">${l}-${v}</span>
      <span class="acta-txt">${ic("ball", "ic--xs" + (x.t === "pp" ? " ic--pp" : ""))} ${quien(x)}<small>${TIPO_GOL[x.t] || ""}</small></span>${equipo(x.e)}</li>`;
  }).join("");
  const TARJ = { A: "Amarilla", "2A": "Segunda amarilla (expulsión)", R: "Roja directa" };
  const tarjetas = (a.tarjetas || []).map(x => `<li class="acta-fila"><span class="acta-min">${minutoActa(x.m)}</span>
      <span class="tarj tarj--${x.t}" role="img" aria-label="${TARJ[x.t] || "Tarjeta"}"></span><span class="acta-txt">${quien(x)}<small>${a.ent && a.ent[x.e] === x.n ? " · entrenador" : ""}${x.t === "A" ? "" : " · " + (x.t === "R" ? "roja directa" : "segunda amarilla")}</small></span>${equipo(x.e)}</li>`).join("");
  // Alineaciones: titulares y suplentes, con lo que hizo cada uno
  const marcas = (e, j) => {
    const gs = (a.goles || []).filter(x => x.n === j.n && (x.t === "pp" ? x.e !== e : x.e === e));
    const ts = (a.tarjetas || []).filter(x => x.n === j.n && x.e === e);
    const n = gs.filter(x => x.t !== "pp").length, pp = gs.length - n;
    return [n ? `<span class="acta-ic" title="Goles">${ic("ball", "ic--xs")}${n > 1 ? n : ""}</span>` : "",
      pp ? `<span class="acta-ic acta-ic--pp" title="En propia puerta">${ic("ball", "ic--xs ic--pp")}${pp > 1 ? pp : ""}</span>` : "",
      ...ts.map(x => `<span class="tarj tarj--${x.t} tarj--mini" role="img" aria-label="${TARJ[x.t] || "Tarjeta"}"></span>`)].join("");
  };
  // Los de FS Chamberí (equipo destacado), con su camiseta amarilla
  const jugador = (e, j) => `<li class="acta-jug ${j.jug ? "" : "acta-jug--no"}">${dorsalHtml({ dorsal: j.d }, esDest(e) ? "dorsal--amarilla" : "")}<span class="acta-jug__n">${esc(j.n)}${j.cap ? ` <span class="acta-tag" title="Capitán">C</span>` : ""}${j.por ? ` <span class="acta-tag" title="Portero">P</span>` : ""}</span>${marcas(e, j)}${j.jug ? "" : `<small>no jugó</small>`}</li>`;
  const plantilla = e => {
    const js = (a.jug && a.jug[e]) || [];
    const tit = js.filter(j => j.tit), sup = js.filter(j => !j.tit);
    return `<section class="acta-col"><h4 class="${esDest(e) ? "es-propio" : ""}">${btnEq(e === "l" ? p.local : p.visitante)}</h4>
      ${js.length ? `<ul class="acta-lista">${tit.map(j => jugador(e, j)).join("")}</ul>${sup.length ? `<p class="acta-sub">Suplentes</p><ul class="acta-lista">${sup.map(j => jugador(e, j)).join("")}</ul>` : ""}` : `<p class="nota">Sin alineación</p>`}
      ${a.sinPart && a.sinPart[e] ? `<p class="acta-nota">El acta no marca qué suplentes salieron: se cuentan todos como jugados.</p>` : ""}
      ${a.ent && a.ent[e] ? `<p class="acta-ent">Entrenador: <b>${esc(a.ent[e])}</b></p>` : ""}</section>`;
  };
  return `<section class="card sec acta-sec"><h3 class="sec__title">${ic("ball")} Goles</h3>${goles ? `<ol class="acta-lista">${goles}</ol>` : `<p class="nota">Sin goles</p>`}</section>
    <section class="card sec acta-sec"><h3 class="sec__title">${ic("tarjeta")} Tarjetas</h3>${tarjetas ? `<ol class="acta-lista">${tarjetas}</ol>` : `<p class="nota">Sin tarjetas</p>`}</section>
    <section class="card sec acta-sec"><h3 class="sec__title">${ic("users")} Alineaciones</h3><div class="acta-cols">${plantilla("l")}${plantilla("v")}</div>
      <p class="nota">C: capitán · P: portero · en gris, convocados que no jugaron · balón rojo, gol en propia puerta.</p></section>
    ${a.arb && a.arb.length ? `<p class="acta-arb">${ic("whistle", "ic--s")} <span><b>Árbitros:</b> ${esc(a.arb.join(", "))}</span></p>` : ""}`;
}

/* ----- Federación › Equipo: estadísticas de los jugadores del equipo destacado (FS Chamberí), sacadas de las actas ----- */
let actasCache = null;          // federacion_actas.json, cuando ya se ha leído
let estadoActasEquipo = "";     // "" | cargando | error
const COLS_FED = [
  ["pj", "Partidos jugados", "PJ"], ["pg", "Partidos ganados", "PG"], ["pp", "Partidos perdidos", "PP"],
  ["goles", "Goles", "", "ball"], ["tit", "Titularidades", "Tit"], ["exp", "Expulsiones", "", "tarj-R"], ["ama", "Amarillas", "", "tarj-A"],
];
/** Estadísticas por jugador del equipo destacado de una liga, a partir de sus actas. */
function estadisticasFed(L, actas) {
  const e = L.destacado, m = new Map(), r = { V: 0, E: 0, D: 0 };
  let n = 0;
  [...L.partidos].filter(p => p.local === e || p.visitante === e).sort((a, b) => a.jornada - b.jornada).forEach(p => {
    const a = actas[p.id];
    if (!a || a.sin || !a.jug) return;
    n++;
    const lado = p.local === e ? "l" : "v";
    const mios = lado === "l" ? a.gl : a.gv, suyos = lado === "l" ? a.gv : a.gl;
    const res = mios > suyos ? "V" : mios < suyos ? "D" : "E";
    r[res]++;
    (a.jug[lado] || []).forEach(j => {
      if (!m.has(j.n)) m.set(j.n, { n: j.n, d: null, conv: 0, pj: 0, pg: 0, pe: 0, pp: 0, goles: 0, tit: 0, exp: 0, ama: 0 });
      const x = m.get(j.n);
      x.conv++;
      if (Number.isInteger(j.d)) x.d = j.d;   // el dorsal del último partido
      if (j.jug) { x.pj++; if (res === "V") x.pg++; else if (res === "D") x.pp++; else x.pe++; }
      if (j.tit) x.tit++;
    });
    (a.goles || []).forEach(g => { if (g.t !== "pp" && g.e === lado && m.has(g.n)) m.get(g.n).goles++; });
    (a.tarjetas || []).forEach(c => {
      if (c.e !== lado || !m.has(c.n)) return;   // (las del entrenador no cuentan)
      const x = m.get(c.n);
      if (c.t === "A" || c.t === "2A") x.ama++;
      if (c.t === "2A" || c.t === "R") x.exp++;
    });
  });
  return { n, r, jugadores: [...m.values()] };
}
/* Jugadores de cualquier equipo de la Federación, en su ficha: una línea por jugador, con lo de sus actas. */
const COLS_FICHA = COLS_FED.filter(c => ["pj", "tit", "goles", "ama", "exp"].includes(c[0])).sort((a, b) => "pj tit goles ama exp".indexOf(a[0]) - "pj tit goles ama exp".indexOf(b[0]));
let errorActasFicha = false;
function jugadoresFicha(e) {
  if (!actasCache) return errorActasFicha
    ? `<div class="aviso aviso--info">${ic("warn")}<span>No se han podido cargar las actas. La primera vez hace falta conexión.</span></div>
       <div class="botonera"><button class="btn btn--tonal tap" data-action="reintentar-jugadores">${ic("restore")} Reintentar</button></div>`
    : `<p class="nota">Cargando las actas…</p>`;
  const L = ligaFed(), { jugadores } = estadisticasFed({ destacado: e, partidos: L.partidos }, actasCache);
  if (!jugadores.length) return vacio("Aún no hay actas de sus partidos", "users");
  const k = ui.ordenFicha, inv = ui.ordenFichaInv;
  const lista = jugadores.sort((a, b) => {
    const nom = a.n.localeCompare(b.n, "es", { sensitivity: "base" });
    const x = k === "nombre" ? nom : (b[k] - a[k]) || (b.pj - a.pj) || (b.goles - a.goles);
    return (inv ? -x : x) || nom;
  });
  const icono = i => i.startsWith("tarj-") ? `<span class="tarj tarj--${i.slice(5)}" aria-hidden="true"></span>` : ic(i);
  const cab = (c, t, dentro) => `<th scope="col" class="${c === k ? "col-orden" : ""} ${c === "nombre" ? "jt__n" : ""}" aria-sort="${c !== k ? "none" : (c === "nombre") !== inv ? "ascending" : "descending"}">
      <button data-action="orden-ficha" data-col="${c}" aria-label="Ordenar por ${esc(t.toLowerCase())}">${dentro}${c === k ? `<i class="flecha-orden ${inv ? "flecha-orden--arriba" : ""}" aria-hidden="true"></i>` : ""}</button></th>`;
  const num = (x, c) => `<td class="${c === k ? "col-orden" : ""} ${x[c] ? "" : "jt__cero"}">${x[c]}</td>`;
  return `<div class="jt-caja" data-filas="${lista.length}" tabindex="-1"><table class="jt">
      <caption class="sr-only">Jugadores de ${esc(nombreEq(e))}, con los datos de sus actas. Toca la cabecera de una columna para ordenar.</caption>
      <thead><tr><th scope="col" class="jt__d"><span class="sr-only">Dorsal</span></th>${cab("nombre", "Nombre", "Jugador")}${COLS_FICHA.map(([c, t, corto, i]) => cab(c, t, corto || icono(i))).join("")}</tr></thead>
      <tbody>${lista.map(x => `<tr class="${x.pj ? "" : "jt__sinjugar"}"><td class="jt__d">${x.d != null ? x.d : ""}</td><td class="jt__n ${k === "nombre" ? "col-orden" : ""}">${esc(x.n)}</td>${COLS_FICHA.map(c => num(x, c[0])).join("")}</tr>`).join("")}</tbody></table></div>`;
}
/** Vuelve a pintar solo la página de jugadores de las fichas abiertas (al llegar las actas o al cambiar el orden). */
function repintarJugadoresFicha() {
  $$(".vu-pag--jug").forEach(pag => { pag.innerHTML = jugadoresFicha(pag.dataset.e); ajustarVueltas(pag.closest(".vueltas")); });
}
function cargarJugadoresFicha() {
  if (actasCache) return;
  errorActasFicha = false;
  cargarActas().catch(() => { errorActasFicha = true; }).then(repintarJugadoresFicha);
}
function vistaEquipoFed(L) {
  if (!actasCache) {
    if (estadoActasEquipo !== "cargando" && estadoActasEquipo !== "error") {
      estadoActasEquipo = "cargando";
      const volver = () => { if (ui.ctx === LIGA_FED && ui.tab === "equipo") render(); };
      cargarActas().then(() => { estadoActasEquipo = ""; volver(); }).catch(() => { estadoActasEquipo = "error"; volver(); });
    }
    return estadoActasEquipo === "error"
      ? `<div class="aviso aviso--info">${ic("warn")}<span>No se han podido cargar las actas. La primera vez hace falta conexión.</span></div>
         <div class="botonera"><button class="btn btn--tonal tap" data-action="reintentar-actas">${ic("restore")} Reintentar</button></div>`
      : `<p class="nota">Cargando las actas…</p>`;
  }
  const { n, r, jugadores } = estadisticasFed(L, actasCache);
  const k = COLS_FED.some(c => c[0] === ui.ordenFed) || ui.ordenFed === "nombre" ? ui.ordenFed : "pj";
  const inv = !!ui.ordenFedInv;
  const lista = [...jugadores].sort((a, b) => {
    const nom = a.n.localeCompare(b.n, "es", { sensitivity: "base" });
    const x = k === "nombre" ? nom : (b[k] - a[k]) || (b.pj - a.pj) || (b.goles - a.goles);
    return (inv ? -x : x) || nom;
  });
  const icono = i => i.startsWith("tarj-") ? `<span class="tarj tarj--${i.slice(5)}" aria-hidden="true"></span>` : ic(i, "ic--s");
  const sentido = c => (c !== k ? "none" : (c === "nombre") !== inv ? "ascending" : "descending");
  const cab = (c, t, contenido, extra = "") => `<th scope="col" class="${c === k ? "col-orden" : ""} ${extra}" aria-sort="${sentido(c)}" title="${esc(t)}">
      <button data-action="orden-fed" data-col="${c}" aria-label="Ordenar por ${esc(t.toLowerCase())}${c === k ? " (pulsa otra vez para invertir)" : ""}">${contenido}${c === k ? `<i class="flecha-orden ${inv ? "flecha-orden--arriba" : ""}" aria-hidden="true"></i>` : ""}</button></th>`;
  const filas = lista.map(x => `<tr class="${x.pj ? "" : "inactivo"}"><td class="${k === "nombre" ? "col-orden" : ""}"><span class="pj-nombre">${dorsalHtml({ dorsal: x.d }, "dorsal--amarilla")}<span class="pj-nombre__txt">${esc(x.n)}</span></span></td>
      ${COLS_FED.map(([c]) => `<td class="${c === k ? "col-orden" : ""}">${x[c]}</td>`).join("")}</tr>`).join("");
  const leyenda = COLS_FED.map(([c, t, corto, i]) => `<span>${corto ? `<b>${corto}</b>` : icono(i)} ${t}</span>`).join("");
  return `<div class="fed-eq-cab">${ic("escudo-" + L.id, "fed-eq-escudo")}<div><b>${esc(nombreEq(L.destacado))}</b>
      <small>${plural(n, "partido con acta", "partidos con acta")} · ${circulo("V")} ${r.V} ${circulo("E")} ${r.E} ${circulo("D")} ${r.D}</small></div></div>
    ${lista.length ? `<div class="table-wrap"><table class="ptable ptable--jug ptable--fed">
      <caption class="sr-only">Estadísticas de los jugadores de ${esc(nombreEq(L.destacado))}, sacadas de las actas de la RFFM. Toca la cabecera de una columna para ordenar.</caption>
      <thead><tr>${cab("nombre", "Jugador", "Jugador", "th-nombre")}${COLS_FED.map(([c, t, corto, i]) => cab(c, t, corto || icono(i))).join("")}</tr></thead>
      <tbody>${filas}</tbody></table></div>
      <p class="leyenda-jug">${ic("sort", "ic--xs")} Toca la cabecera de una columna para ordenar; otra vez, al revés.</p>
      <p class="leyenda-jug leyenda-jug--cols">${leyenda}</p>
      <p class="nota">Ganados y perdidos: de los partidos que jugó. Las amarillas incluyen la segunda amarilla; las expulsiones son por segunda amarilla o roja directa. En gris, convocados que aún no han jugado.</p>`
    : vacio("Aún no hay actas de sus partidos", "users")}`;
}
