
/* =====================================================================
   9b. PARTIDO DE GAYOLAS: DETALLE, CONVOCATORIA Y FICHA DE JUGADOR
   ===================================================================== */
/** Partido de Gayolas: si ya pasó abre su detalle; si es futuro, su convocatoria. */
function abrirPartidoGay(id) {
  const p = partidoPorId(id);
  if (!p) return;
  if (esPasado(situacion(p))) abrirDetalleGay(id); else abrirConvocatoria(id);
}
function metaPartido(p) {
  const s = situacion(p);
  return `<p class="ov-sub"><span class="nowrap">${ic("cal", "ic--s")} J${p.jornada} · ${esc(fmtDia(s.fecha))}${fmtHora(s.fecha) ? ` · ${esc(fmtHora(s.fecha))}` : ""}</span> ${p.campo ? linkCampo(p.campo) : `<span class="nowrap">${ic("pin", "ic--s")} Sin campo</span>`}</p>
    ${p.fechaReprogramada ? `<p class="txt-alerta" style="font-size:14px">Aplazado (fecha original: ${esc(fmtDia(p.fecha))})</p>` : ""}
    ${esGay(p) ? bloqueTiempo(p, "tiempo--det", "det") : ""}`;
}
/** Marcador del partido de Gayolas: escudos (el rival, con su abreviatura), resultado grande, etiqueta V/E/D y descanso. */
function marcadorGrande(p, d) {
  const s = situacion(p);
  const res = tieneResultado(s) && !s.anulado ? resultadoPara(p, EQUIPO_PROPIO) : null;
  const desc = d ? (descansoCalculado(p, d) || (d.descanso && d.descanso.local != null && d.descanso.visitante != null ? d.descanso : null)) : null;
  const escudo = id => id === EQUIPO_PROPIO ? `<span class="md-esc">${ic("escudo", "ic--escudo")}</span>`
    : `<span class="md-esc md-esc--txt" aria-hidden="true">${esc(abrevEq(id))}</span>`;
  const eq = (id, lado) => `<div class="md-eq md-eq--esc ${id === EQUIPO_PROPIO ? "es-propio" : ""}">${escudo(id)}${btnEq(id, "", nombreCorto(id))}<span class="sr-only">(${lado})</span></div>`;
  let centro;
  if (s.tipo === "jugado") {
    const gl = p.golesLocal, gv = p.golesVisitante;
    centro = `<span class="md-score md-score--res" aria-label="${gl} a ${gv}"><span class="${gl < gv ? "md-menos" : ""}">${gl}</span><span class="md-guion">–</span><span class="${gv < gl ? "md-menos" : ""}">${gv}</span></span>`;
  } else centro = `<span class="md-score md-score--txt">${esc(s.tipo === "inc" ? "INC" : s.tipo === "pendiente" ? "? – ?" : (fmtHora(s.fecha) || "vs"))}</span>`;
  return `<div class="md md--gay ${res ? "md--" + res : ""} ${s.anulado ? "md--anul" : ""}">${eq(p.local, "local")}
    <div class="md-centro">${centro}${res ? `<span class="md-res md-res--${res}">${RES_TXT[res]}</span>` : ""}${s.anulado ? `<span class="chip">Anulado</span>` : ""}${s.tipo === "pendiente" ? `<span class="chip chip--outline">Falta el resultado</span>` : ""}${desc && tieneResultado(s) ? `<small class="md-desc">Descanso ${desc.local}-${desc.visitante}</small>` : ""}</div>
    ${eq(p.visitante, "visitante")}</div>`;
}

/* ----- Detalle de un partido jugado: lectura y, tras pulsar Editar, edición ----- */
function abrirDetalleGay(id) {
  const p = partidoPorId(id);
  if (!p) return;
  const st = { modo: "ver" };
  const o = abrirOverlay({
    tipo: "full", titulo: `Jornada ${p.jornada} · ${esc(abrevEq(p.local))} – ${esc(abrevEq(p.visitante))}`, refrescable: true,
    contenido: () => (st.modo === "editar" && modoEdicion ? detalleEditar(p) : detalleVer(p)),
    acciones: {
      "det-editar": () => { st.modo = "editar"; o.pintar(); o.cuerpo.scrollTop = 0; },
      "det-listo": () => { st.modo = "ver"; guardar(true); o.pintar(); o.cuerpo.scrollTop = 0; },
    },
  });
}
function detalleVer(p) {
  const d = verDetalle(p.id), s = situacion(p);
  const reg = golesRegistrados(p, d);
  let goles = "";
  if (s.tipo === "inc") goles = `<div class="aviso aviso--info">${ic("info")}<span>${esc(textoIncomparecencia(p))}.</span></div>`;
  else if (d.goles.length) {
    goles = lineaGoles(p, d);
    if (s.tipo === "jugado" && (reg.local !== p.golesLocal || reg.visitante !== p.golesVisitante))
      goles += `<div class="aviso">${ic("warn")}<span>Los goles apuntados (${reg.local}-${reg.visitante}) no cuadran con el resultado (${p.golesLocal}-${p.golesVisitante}).</span></div>`;
  } else if (s.tipo === "jugado" && p.golesLocal + p.golesVisitante > 0 && modoEdicion) goles = `<p class="nota">Aún no se han apuntado los goles. Pulsa «Editar» para añadirlos.</p>`;
  const jugaron = (d.participantes || []).map(jugadorPorId).filter(Boolean);
  const canas = (d.canas || []).filter(jugadorPorId).map(nombreJug);
  const expulsados = (d.expulsiones || []).filter(jugadorPorId).map(nombreJug);
  return `${metaPartido(p)}${marcadorGrande(p, d)}${goles}
    <div class="det-info">
      <div>${ic("whistle")}<span><b>Árbitro:</b> ${esc(d.arbitro || "—")}</span></div>
      <div>${ic("beer")}<span><b>Cañas:</b> ${esc(canas.join(", ") || "—")}</span></div>
      <div class="${expulsados.length ? "det-exp" : ""}">${ic("tarjeta")}<span><b>Expulsiones:</b> ${esc(expulsados.join(", ") || "—")}</span></div>
      <div class="det-jug">${ic("shirt")}<span><b>Jugaron${jugaron.length ? ` (${jugaron.length})` : ""}:</b>${jugaron.length ? `<span class="jug-lista">${jugaron.map(j => jugConDorsal(j)).join("")}</span>` : " —"}</span></div>
    </div>
    ${esPasado(s) && s.tipo !== "inc" ? `<section class="det-premios" aria-label="Destacados del partido">${PREMIOS.map(([k, t, icono]) => {
      const j = d.premios && d.premios[k] ? jugadorPorId(d.premios[k]) : null;
      return `<div class="det-premio det-premio--${k} ${j ? "" : "det-premio--sin"}">${ic(icono)}<span><small>${t}</small><b>${j ? esc(j.nombre) : "—"}</b></span></div>`;
    }).join("")}</section>` : ""}
    <div class="botonera">${modoEdicion ? `<button class="btn btn--primary tap" data-action="det-editar">${ic("edit")} Editar</button>` : ""}
      <button class="btn btn--outline tap" data-action="jornada" data-j="${p.jornada}">${ic("list")} Ver jornada</button></div>
    ${(d.cronica || "").trim() ? `<section class="card sec cronica"><h3 class="sec__title">${ic("edit")} Crónica</h3><p class="cronica__texto">${esc(d.cronica.trim())}</p></section>`
      : esPasado(s) && modoEdicion ? `<p class="nota">Aún no hay crónica de este partido. Pulsa «Editar» para escribirla.</p>` : ""}`;
}
function detalleEditar(p) {
  const d = detalle(p.id), s = situacion(p);
  let precargado = false;
  if (d.participantes === null) {
    const conv = Object.keys(d.convocatoria).filter(id => estadoConv(d, id) === "convocado" && jugadorPorId(id));
    if (conv.length) { d.participantes = conv; precargado = true; guardarPronto(true); }
  }
  const desc = descansoCalculado(p, d);
  const resultado = `<section class="card sec"><h3 class="sec__title">${ic("trophy")} Resultado</h3>
    <div class="res-final"><span class="res-final__marcador">${s.tipo === "jugado" ? `Final: <strong>${p.golesLocal}-${p.golesVisitante}</strong>` : s.tipo === "inc" ? esc(textoIncomparecencia(p)) : `<span class="chip chip--outline">Falta el resultado</span>`}</span>
      <button class="btn btn--tonal tap" data-action="editar" data-id="${p.id}">${ic("edit")} Resultado, fecha y campo</button></div>
    ${s.tipo === "inc" ? "" : desc
      ? `<div class="descanso">Descanso: <strong>${desc.local}-${desc.visitante}</strong> <span class="nota">(con los goles)</span></div>`
      : `<div class="descanso"><span>Descanso:</span>
        <input class="input input--num" type="number" inputmode="numeric" min="0" max="99" aria-label="Goles de ${esc(nombreEq(p.local))} al descanso" data-input="descanso" data-p="${p.id}" data-lado="local" value="${d.descanso && d.descanso.local != null ? d.descanso.local : ""}">
        <span>-</span>
        <input class="input input--num" type="number" inputmode="numeric" min="0" max="99" aria-label="Goles de ${esc(nombreEq(p.visitante))} al descanso" data-input="descanso" data-p="${p.id}" data-lado="visitante" value="${d.descanso && d.descanso.visitante != null ? d.descanso.visitante : ""}"></div>`}</section>`;
  const arbitro = `<section class="card sec"><label class="campo"><span class="sec__title">${ic("whistle")} Árbitro</span>
    <input class="input" type="text" data-input="arbitro" data-p="${p.id}" value="${esc(d.arbitro)}" placeholder="Quién pitó (opcional)" autocomplete="off"></label></section>`;
  const selC = new Set(d.canas);
  const canas = `<section class="card sec"><h3 class="sec__title">${ic("beer")} ¿Quién pagó las cañas?</h3>
    <div class="chips-sel">${datos.jugadores.filter(j => j.activo || selC.has(j.id)).map(j =>
      `<button class="chip-btn ${selC.has(j.id) ? "on" : ""}" data-action="cana" data-p="${p.id}" data-j="${j.id}" aria-pressed="${selC.has(j.id)}">${esc(j.nombre)}</button>`).join("") || `<span class="nota">No hay jugadores.</span>`}</div></section>`;
  const selE = new Set(d.expulsiones || []);
  const expulsiones = `<section class="card sec"><h3 class="sec__title">${ic("tarjeta")} Expulsiones</h3>
    <p class="nota">Jugadores de Gayolas expulsados en este partido.</p>
    <div class="chips-sel">${datos.jugadores.filter(j => j.activo || selE.has(j.id)).map(j =>
      `<button class="chip-btn chip-btn--exp ${selE.has(j.id) ? "on" : ""}" data-action="expulsion" data-p="${p.id}" data-j="${j.id}" aria-pressed="${selE.has(j.id)}">${esc(j.nombre)}</button>`).join("") || `<span class="nota">No hay jugadores.</span>`}</div></section>`;
  // Destacados: entre los que jugaron (o todos los activos si aún no se ha marcado quién jugó)
  const candidatos = (d.participantes && d.participantes.length ? d.participantes.map(jugadorPorId).filter(Boolean) : datos.jugadores.filter(j => j.activo));
  const premios = `<section class="card sec"><h3 class="sec__title">${ic("estrella")} Destacados</h3>
    <div class="premios-ed">${PREMIOS.map(([k, t, icono]) => {
      const elegido = (d.premios || {})[k] || "";
      const opciones = [...candidatos];
      if (elegido && !opciones.some(j => j.id === elegido) && jugadorPorId(elegido)) opciones.push(jugadorPorId(elegido));
      return `<label class="premio-ed premio-ed--${k}">${ic(icono)}<span>${t}</span><select class="select" data-change="premio" data-p="${p.id}" data-k="${k}" aria-label="${t}">
        <option value="">Sin elegir</option>${opciones.map(j => `<option value="${j.id}" ${j.id === elegido ? "selected" : ""}>${esc(j.nombre)}</option>`).join("")}</select></label>`;
    }).join("")}</div></section>`;
  const cronica = `<section class="card sec"><label class="campo"><span class="sec__title">${ic("edit")} Crónica</span>
    <textarea class="input cronica__ed" data-input="cronica" data-p="${p.id}" maxlength="5000" placeholder="Cuenta cómo fue el partido…">${esc(d.cronica || "")}</textarea></label>
    <p class="nota">La podrá leer todo el equipo en el detalle del partido.</p></section>`;
  const sel = new Set(d.participantes || []);
  const lista = datos.jugadores.filter(j => j.activo || sel.has(j.id));
  const part = `<section class="card sec"><h3 class="sec__title">${ic("shirt")} Jugaron <small>(${sel.size})</small></h3>
    ${precargado ? `<p class="nota">Precargado con los convocados.</p>` : ""}
    ${lista.length ? `<div class="checks">${lista.map(j => `<label class="check ${j.activo ? "" : "inactivo"}"><input type="checkbox" data-change="participante" data-p="${p.id}" data-j="${j.id}" ${sel.has(j.id) ? "checked" : ""}>${jugConDorsal(j)}</label>`).join("")}</div>`
      : vacio("No hay jugadores activos. Añádelos en Equipo › Jugadores.", "users")}</section>`;
  const listo = `<button class="btn btn--primary btn--block tap" data-action="det-listo">${ic("check")} Listo</button>`;
  return `${metaPartido(p)}<div class="aviso aviso--info">${ic("edit")}<span>Editando: los cambios se guardan solos. Pulsa «Listo» para volver al detalle.</span></div>
    ${listo}${resultado}${s.tipo === "inc" ? "" : seccionGolesEd(p, d)}${arbitro}${canas}${s.tipo === "inc" ? "" : (esPasado(s) ? premios : "") + expulsiones + part}${cronica}${listo}`;
}
function opcionesGoleador(g, gay) {
  const jug = datos.jugadores.filter(j => j.activo || j.id === g.goleador || "pp:" + j.id === g.goleador);
  const op = (v, t) => `<option value="${v}" ${g.goleador === v ? "selected" : ""}>${esc(t)}</option>`;
  if (gay) return op("desconocido", "Desconocido") + op("pp", "En propia (de un rival)") + `<optgroup label="Plantilla">${jug.map(j => op(j.id, j.nombre)).join("")}</optgroup>`;
  return op("desconocido", "Jugador rival") + op("pp", "En propia (no sé quién)") + `<optgroup label="En propia puerta de…">${jug.map(j => op("pp:" + j.id, j.nombre + " (en propia)")).join("")}</optgroup>`;
}
function opcionesAsistente(g) {
  const jug = datos.jugadores.filter(j => j.activo || j.id === g.asistente);
  const op = (v, t) => `<option value="${v}" ${g.asistente === v ? "selected" : ""}>${esc(t)}</option>`;
  return op("desconocido", "Desconocido") + op("sin", "Sin asistencia") + `<optgroup label="Plantilla">${jug.map(j => op(j.id, j.nombre)).join("")}</optgroup>`;
}
function seccionGolesEd(p, d) {
  d.goles = ordenarGoles(d.goles);
  const local = p.local === EQUIPO_PROPIO, s = situacion(p);
  let gl = 0, gv = 0, sep = false;
  const separador = () => `<div class="sep-descanso">Descanso · ${gl}-${gv}</div>`;
  const filas = [];
  d.goles.forEach((g, i) => {
    if (!sep && g.parte === 2 && d.goles.slice(0, i).every(x => x.parte === 1)) { filas.push(separador()); sep = true; }
    if ((g.equipo === "gay") === local) gl++; else gv++;
    const gay = g.equipo === "gay";
    const at = `data-p="${p.id}" data-g="${g.id}"`;
    filas.push(`<div class="gol ${gay ? "gol--gay" : ""}">
      <div class="gol__fila"><span class="gol__num">${i + 1}.</span>
        <div class="seg" role="group" aria-label="Equipo que marca">
          <button class="${gay ? "on" : ""}" data-action="gol-equipo" ${at} data-v="gay" aria-pressed="${gay}">Gayolas</button>
          <button class="${!gay ? "on" : ""}" data-action="gol-equipo" ${at} data-v="rival" aria-pressed="${!gay}">Rival</button></div>
        <span class="gol__marcador" title="Marcador tras el gol">${gl}-${gv}</span>
        <button class="icon-btn tap" data-action="gol-borrar" ${at} aria-label="Borrar gol ${i + 1}">${ic("trash")}</button></div>
      <div class="gol__fila">
        <span class="gol__num">Parte</span><div class="seg" role="group" aria-label="Parte">
          <button class="${g.parte === 1 ? "on" : ""}" data-action="gol-parte" ${at} data-v="1" aria-pressed="${g.parte === 1}" aria-label="Primera parte">1.ª</button>
          <button class="${g.parte === 2 ? "on" : ""}" data-action="gol-parte" ${at} data-v="2" aria-pressed="${g.parte === 2}" aria-label="Segunda parte">2.ª</button></div>
        <label class="gol__min">${ic("clock", "ic--s")}<span class="sr-only">Minuto</span>
          <input class="input" type="number" inputmode="numeric" min="0" max="60" placeholder="Min." data-input="gol-minuto" ${at} value="${g.minuto != null ? g.minuto : ""}"></label></div>
      <div class="gol__sel">
        <label class="campo">${gay ? "Goleador" : "Gol de"}<select class="select" data-change="gol-goleador" ${at}>${opcionesGoleador(g, gay)}</select></label>
        ${gay ? `<label class="campo">Asistencia<select class="select" data-change="gol-asistente" ${at}>${opcionesAsistente(g)}</select></label>` : ""}</div>
    </div>`);
  });
  if (!sep && d.goles.length && d.goles.every(g => g.parte === 1)) filas.push(separador());
  const reg = golesRegistrados(p, d);
  let aviso = "";
  if (d.goles.length && s.tipo === "jugado" && (reg.local !== p.golesLocal || reg.visitante !== p.golesVisitante))
    aviso = `<div class="aviso">${ic("warn")}<span>Los goles apuntados (${reg.local}-${reg.visitante}) no cuadran con el resultado final (${p.golesLocal}-${p.golesVisitante}). Se guarda igualmente.</span></div>`;
  return `<section class="card sec"><h3 class="sec__title">${ic("ball")} Goles <small>(${d.goles.length})</small></h3>
    ${aviso}<div class="goles">${filas.length ? filas.join("") : `<p class="nota">Sin goles apuntados.</p>`}</div>
    <div class="botonera"><button class="btn btn--tonal tap" data-action="gol-nuevo" data-p="${p.id}" data-v="gay">${ic("plus")} Gol de Gayolas</button>
      <button class="btn btn--outline tap" data-action="gol-nuevo" data-p="${p.id}" data-v="rival">${ic("plus")} Gol del rival</button></div></section>`;
}

/* ----- Convocatoria: dos columnas (convocados y bajas); se edita tras pulsar Editar ----- */
function abrirConvocatoria(id, opc = {}) {
  const p = partidoPorId(id);
  if (!p) return;
  const st = { modo: "ver" };
  const o = abrirOverlay({
    tipo: "full", titulo: opc.titulo || `Convocatoria · J${p.jornada}`, refrescable: true,
    contenido: () => (st.modo === "editar" && modoEdicion ? convEditar(p) : convVer(p, opc)),
    acciones: {
      "conv-editar": () => { st.modo = "editar"; o.pintar(); o.cuerpo.scrollTop = 0; },
      // Editar desde la propia convocatoria: si no está el modo edición, pide la contraseña y sigue aquí mismo
      "conv-pedir-edicion": () => pedirModoEdicion(() => { st.modo = "editar"; o.pintar(); o.cuerpo.scrollTop = 0; }),
      "conv-listo": () => { st.modo = "ver"; guardar(true); o.pintar(); o.cuerpo.scrollTop = 0; },
    },
  });
}
/** Partido del destacado (FS Chamberí) del mismo fin de semana que uno de Gayolas, en pequeño: día y hora, rival y pabellón;
 *  el borde, verde, amarillo, rojo o gris, según coincida con el de Gayolas. */
function bloqueDestacado(pg) {
  const gD = grupoPorId(LIGA_FED);
  if (!gD || !gD.destacado) return "";
  const pc = destacadoDelFinde(pg);
  if (!pc) return `<section class="dest-prox dest-prox--verde dest-prox--nada" aria-label="${esc(nombreEq(gD.destacado))} no juega ese fin de semana">
    <span class="esc-dest esc-dest--verde">${ic("escudo-" + gD.id, "esc-dest__ic")}</span>
    <div class="dest-prox__txt"><b>${btnEq(gD.destacado)}<small>${esc(gD.nombre)}</small></b><span class="dest-prox__estado">No juega ese fin de semana</span></div></section>`;
  const g = grupoPorId(pc.grupo), e = g.destacado, co = coincidencia(pg, pc);
  const f = fechaEfectiva(pc), h = fmtHora(f), local = pc.local === e;
  const cuando = co.c === "pend" ? "Día y hora por confirmar" : fmtDia(f) + (h ? " · " + h : "");
  return `<section class="dest-prox dest-prox--${co.c}" aria-label="Partido de ${esc(nombreEq(e))} ese fin de semana: ${esc(co.txt)}">
    <span class="esc-dest esc-dest--${co.c}" title="${esc(co.txt)}">${ic("escudo-" + g.id, "esc-dest__ic")}</span>
    <div class="dest-prox__txt"><b>${btnEq(e)}<small>${esc(g.nombre)} · J${pc.jornada}</small></b>
      <span>${ic("cal", "ic--xs")} ${esc(cuando)}</span>
      <span>${ic("ball", "ic--xs")} ${local ? "Local" : "Visitante"} contra <b>${btnEq(local ? pc.visitante : pc.local)}</b></span>
      ${pc.campo ? linkCampo(pc.campo, "ic--xs") : `<span>${ic("pin", "ic--xs")} Pabellón por confirmar</span>`}
      <span class="dest-prox__estado">${esc(co.c === "pend" ? "Aún no se sabe si coincide con Gayolas" : co.txt)}</span></div>
  </section>`;
}
function convVer(p, opc = {}) {
  const d = verDetalle(p.id), activos = datos.jugadores.filter(j => j.activo);
  const de = e => activos.filter(j => estadoConv(d, j.id) === e);
  const conv = de("convocado"), bajas = de("baja"), sin = de("sin");
  return `${metaPartido(p)}${marcadorGrande(p, null)}
    <div class="conv-cols">
      <section class="conv-col conv-col--si"><h3>${ic("check", "ic--s")} Convocados <span>${conv.length}</span></h3>
        ${conv.length ? `<ul>${conv.map(j => `<li>${jugConDorsal(j)}</li>`).join("")}</ul>` : `<p class="nota">Nadie todavía</p>`}</section>
      <section class="conv-col conv-col--no"><h3>${ic("cross", "ic--s")} Bajas <span>${bajas.length}</span></h3>
        ${bajas.length ? `<ul>${bajas.map(j => { const c = d.convocatoria[j.id] || {}; const extra = [c.motivo, c.nota].filter(Boolean).join(": ");
          return `<li>${jugConDorsal(j)}${extra ? `<small>${esc(extra)}</small>` : ""}</li>`; }).join("")}</ul>` : `<p class="nota">Ninguna</p>`}</section>
    </div>
    ${sin.length ? `<div class="nota sin-resp"><b>Sin respuesta (${sin.length}):</b><span class="jug-lista">${sin.map(j => jugConDorsal(j)).join("")}</span></div>` : ""}
    ${esPasado(situacion(p)) ? "" : bloqueDestacado(p)}
    <div class="botonera"><button class="btn btn--primary tap" data-action="conv-pedir-edicion" aria-label="${modoEdicion ? "Editar la convocatoria" : "Editar la convocatoria (pide la contraseña de edición)"}">${ic(modoEdicion ? "edit" : "lock")} Editar</button>
      <button class="btn btn--tonal tap" data-action="copiar-conv" data-id="${p.id}">${ic("copy")} Copiar</button>
      <button class="btn btn--outline tap" data-action="jornada" data-j="${p.jornada}">${ic("list")} Ver jornada</button>
      ${!esPasado(situacion(p)) && fmtHora(fechaEfectiva(p)) ? `<button class="btn btn--outline tap" data-action="ics-partido" data-id="${p.id}" aria-label="Añadir el partido al calendario del móvil">${ic("cal")} Calendario</button>` : ""}</div>`;
}
/** Evento de calendario (.ics, el formato estándar) de un partido: título, hora (1 h), pabellón con su dirección, aviso 2 h antes.
 *  Lleva siempre el mismo identificador, así que volver a añadirlo actualiza el evento en vez de duplicarlo (en la mayoría de calendarios). */
function icsPartido(p) {
  const fe = fechaEfectiva(p), ini = instante(fe), fin = ini + 60 * 60000;
  const utc = t => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const txt = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const L = ligaPropia(), local = p.local === EQUIPO_PROPIO;
  const web = /^https?:/.test(location.protocol) ? location.origin + location.pathname : "https://gurbin11.github.io/Gayolas/app.html";
  const lugar = p.campo ? `${p.campo} (${direccionCampo(p.campo)})` : "";
  const lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Gayolas//Liga Municipal Chamartin//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:gayolas-${p.id}@gurbin11.github.io`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(ini)}`, `DTEND:${utc(fin)}`,
    `SUMMARY:${txt(`${nombreEq(p.local)} - ${nombreEq(p.visitante)} (J${p.jornada})`)}`,
    lugar ? `LOCATION:${txt(lugar)}` : "",
    `DESCRIPTION:${txt(`Liga Municipal Chamartín · Jornada ${p.jornada} · ${local ? "Local" : "Visitante"}${p.campo ? "\nCómo llegar: " + urlMapa(p.campo) : ""}\nApp: ${web}`)}`,
    `URL:${web}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT2H", `DESCRIPTION:${txt(`Partido a las ${fmtHora(fe)}${p.campo ? " en " + p.campo : ""}`)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].filter(Boolean);
  // Líneas de 75 bytes como máximo (las largas siguen en la siguiente, empezando por un espacio)
  const enc = new TextEncoder();
  const doblar = l => { let out = "", cur = "", n = 0;
    for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 73) { out += cur + "\r\n "; cur = ""; n = 1; } cur += ch; n += b; }
    return out + cur; };
  return lineas.map(doblar).join("\r\n") + "\r\n";
}
/** Descarga el evento: en el iPhone se abre para añadirlo al Calendario; en Android, al abrir el archivo se elige el calendario. */
function descargarIcs(id) {
  const p = partidoPorId(id);
  if (!p) return;
  const nombre = `Gayolas J${p.jornada} ${nombreEq(p.local === EQUIPO_PROPIO ? p.visitante : p.local)}.ics`.replace(/[^\p{L}\p{N} ._-]/gu, "");
  const url = URL.createObjectURL(new Blob([icsPartido(p)], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = nombre; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  avisar("Evento del partido listo: ábrelo para añadirlo al calendario");
}
function filaConvEditar(p, d, j, conNombre = true) {
  const c = d.convocatoria[j.id] || {}, e = estadoConv(d, j.id), at = `data-p="${p.id}" data-j="${j.id}"`;
  return `<div class="conv-fila">${conNombre ? `<div class="conv-nombre">${dorsalHtml(j)}${esc(j.nombre)}</div>` : ""}
    <div class="seg seg--full" role="group" aria-label="Convocatoria de ${esc(j.nombre)}">
      <button class="${e === "convocado" ? "on-V" : ""} min48" data-action="conv" ${at} data-v="convocado" aria-pressed="${e === "convocado"}">Convocado</button>
      <button class="${e === "baja" ? "on-B" : ""} min48" data-action="conv" ${at} data-v="baja" aria-pressed="${e === "baja"}">Baja</button>
      <button class="${e === "sin" ? "on-S" : ""} min48" data-action="conv" ${at} data-v="sin" aria-pressed="${e === "sin"}">Sin respuesta</button></div>
    ${e === "baja" ? `<div class="seg seg--full" role="group" aria-label="Motivo de la baja">${MOTIVOS_BAJA.map(m => `<button class="${c.motivo === m ? "on" : ""}" data-action="conv-motivo" ${at} data-v="${m}" aria-pressed="${c.motivo === m}">${m}</button>`).join("")}</div>
      <input class="input" type="text" data-input="conv-nota" ${at} value="${esc(c.nota || "")}" placeholder="Nota (opcional)" aria-label="Nota de la baja de ${esc(j.nombre)}">` : ""}</div>`;
}
function convEditar(p) {
  const d = detalle(p.id), activos = datos.jugadores.filter(j => j.activo);
  const n = { convocado: 0, baja: 0, sin: 0 };
  activos.forEach(j => { n[estadoConv(d, j.id)]++; });
  const listo = `<button class="btn btn--primary btn--block tap" data-action="conv-listo">${ic("check")} Listo</button>`;
  return `${metaPartido(p)}
    <div class="conv-cont"><span class="chip chip--V">${n.convocado} convocados</span><span class="chip chip--D">${n.baja} bajas</span><span class="chip">${n.sin} sin respuesta</span></div>
    ${activos.length ? `<div class="conv-lista card sec">${activos.map(j => filaConvEditar(p, d, j)).join("")}</div>` : vacio("No hay jugadores activos. Añádelos en Equipo › Jugadores.", "users")}
    ${listo}`;
}
/** Mensaje para WhatsApp: jornada y partido; fecha, hora y campo; y solo los convocados (sin bajas ni sin respuesta). */
function textoConvocatoria(p) {
  const d = verDetalle(p.id);
  const conv = datos.jugadores.filter(j => j.activo && estadoConv(d, j.id) === "convocado").map(j => j.nombre);
  const f = parseFecha(fechaEfectiva(p));
  const DIAS_LARGOS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const fecha = f ? `${DIAS_LARGOS[diaSemana(f)]} ${f.d} de ${MESES_LARGOS[f.mo - 1].toLowerCase()}` : "Fecha por confirmar";
  const hora = fmtHora(fechaEfectiva(p));
  return [
    `*Jornada ${p.jornada} · ${nombreEq(p.local)} – ${nombreEq(p.visitante)}*`,
    `📅 ${fecha}${hora ? ` · 🕙 ${hora}` : ""}`,
    `📍 ${p.campo || "Campo por confirmar"}`,
    "",
    conv.length ? `*Convocados (${conv.length}):*` : "*Convocados:* todavía nadie",
    ...conv.map(n => `- ${n}`),
  ].join("\n");
}

/* ----- Ficha de jugador: estadísticas y todos los partidos (con bajas futuras) ----- */
function abrirFichaJugador(id) {
  if (!jugadorPorId(id)) return;
  abrirOverlay({ tipo: "full", titulo: "Jugador", refrescable: true, contenido: () => contenidoJugador(id) });
}
function contenidoJugador(id) {
  const j = jugadorPorId(id);
  if (!j) return vacio("Este jugador ya no existe", "users");
  const x = estadisticasJugadores().get(id);
  // Estadísticas en los dos bloques de la tabla de Jugadores
  const stats = BLOQUES_JUG.map(([b, titulo]) => `<h4 class="jp-bloque">${titulo}</h4><div class="jp-stats">${ESTADISTICAS.filter(e => e[4] === b)
    .map(([k, t, , icono]) => `<div class="jp-stat">${ic(icono, "ic--s")}<b>${valorEst(k, x[k])}</b><small>${nombreCortoEst(t)}</small></div>`).join("")}</div>`).join("");
  const filas = partidosGay().map(p => {
    const s = situacion(p), d = verDetalle(p.id), local = p.local === EQUIPO_PROPIO;
    const info = `<span class="jp-j">J${p.jornada}</span><span class="jp-info"><b>${esc(abrevEq(rivalDe(p)))}</b> <small>${local ? "Local" : "Visit."} · ${esc(fmtDia(s.fecha))}</small></span>`;
    if (esPasado(s)) {
      const jugo = (d.participantes || []).includes(id);
      const g = d.goles.filter(x => x.equipo === "gay" && x.goleador === id).length;
      const a = d.goles.filter(x => x.equipo === "gay" && x.asistente === id).length;
      const pp = d.goles.filter(x => x.equipo === "rival" && x.goleador === "pp:" + id).length;
      const cana = (d.canas || []).includes(id);
      const expulsado = (d.expulsiones || []).includes(id);
      const premiosJ = PREMIOS.filter(([k]) => d.premios && d.premios[k] === id);
      const res = tieneResultado(s) && !s.anulado ? resultadoPara(p, EQUIPO_PROPIO) : null;
      const marcas = [jugo ? `<span class="jp-tag jp-tag--si">${ic("check", "ic--xs")} Jugó</span>` : `<span class="jp-tag">No jugó</span>`,
        g ? `<span class="jp-ic" title="Goles">${ic("ball", "ic--xs")}${g}</span>` : "", a ? `<span class="jp-ic" title="Asistencias">${ic("asist", "ic--xs")}${a}</span>` : "",
        pp ? `<span class="jp-ic jp-ic--pp" title="Goles en propia">${ic("ball", "ic--xs")}${pp} p.p.</span>` : "", cana ? `<span class="jp-ic jp-ic--cana" title="Pagó las cañas">${ic("beer", "ic--xs")}</span>` : "",
        expulsado ? `<span class="jp-ic jp-ic--exp" title="Expulsado">${ic("tarjeta", "ic--xs")}</span>` : "",
        ...premiosJ.map(([k, t, icono]) => `<span class="jp-ic jp-ic--premio" title="${t}">${ic(icono, "ic--xs")}</span>`)].join("");
      return `<button class="jp-fila ${jugo ? "" : "jp-fila--no"} tap" data-action="partido-gay" data-id="${p.id}" aria-label="Jornada ${p.jornada} contra ${esc(nombreEq(rivalDe(p)))}: ${jugo ? "jugó" : "no jugó"}${g ? ", " + plural(g, "gol", "goles") : ""}${a ? ", " + plural(a, "asistencia", "asistencias") : ""}${cana ? ", pagó las cañas" : ""}${expulsado ? ", expulsado" : ""}${premiosJ.map(([, t]) => ", " + t.toLowerCase()).join("")}">
        ${info}<span class="jp-marcas">${marcas}</span>${res ? circulo(res) : s.anulado ? `<span class="chip">Anul.</span>` : `<span class="rc rc--N">?</span>`}</button>`;
    }
    if (!j.activo) return `<div class="jp-fila jp-fila--fut">${info}<span class="nota">Inactivo</span></div>`;
    if (!modoEdicion) {   // solo consulta: estado de la convocatoria sin poder cambiarlo
      const e = estadoConv(d, j.id), c = d.convocatoria[j.id] || {};
      const txt = e === "convocado" ? "Convocado" : e === "baja" ? "Baja" + ([c.motivo, c.nota].filter(Boolean).length ? " · " + [c.motivo, c.nota].filter(Boolean).join(": ") : "") : "Sin respuesta";
      return `<div class="jp-fila jp-fila--fut"><div class="jp-fut-cab">${info}</div><span class="chip ${e === "convocado" ? "chip--V" : e === "baja" ? "chip--D" : "chip--outline"}">${esc(txt)}</span></div>`;
    }
    return `<div class="jp-fila jp-fila--fut"><div class="jp-fut-cab">${info}</div>${filaConvEditar(p, d, j, false)}</div>`;
  }).join("");
  return `<div class="jp-cab">${dorsalHtml(j, "dorsal--g")}<h2>${esc(j.nombre)}</h2>${j.activo ? "" : `<span class="chip">Inactivo</span>`}
      ${modoEdicion ? `<button class="btn btn--tonal tap" data-action="jugador-editar" data-id="${id}">${ic("edit")} Editar</button>` : ""}</div>
    ${stats}
    <h3 class="mes__titulo">Partidos de Gayolas</h3>
    <div class="jp-lista">${filas}</div>`;
}

/** Liga › filtro de equipos: uno o varios (se aplica al momento; sin ninguno se ven todos). */
/** Filtro de equipos de Partidos (Liga de Gayolas u Otros grupos › Partidos): selección múltiple. */
function abrirFiltroEquipos() {
  const L = ligaVisible();
  const f = L.filtro;
  const dst = L.propio || L.destacado;
  const eqs = [...L.equipos].sort((a, b) => (b.id === dst) - (a.id === dst) || a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  const aplicar = lista => {
    if (lista.join() === f.e.join()) return;
    f.e = lista; ui.ligaIrAJornada = true;
    window.scrollTo(0, 0); render();
  };
  const o = abrirOverlay({
    tipo: "sheet", titulo: "Filtrar por equipos",
    contenido: () => `<p class="nota">${L.propio ? "" : esc(L.nombre) + ". "}Elige uno o varios equipos. Sin ninguno se ven todos los partidos.</p>
      <div class="checks checks--equipos">${eqs.map(e => `<label class="check ${e.id === dst ? "es-gay" : ""}"><input type="checkbox" data-eq="${e.id}" ${f.e.includes(e.id) ? "checked" : ""}><span>${esc(e.nombre)}</span></label>`).join("")}</div>`,
    pie: `<button class="btn btn--text tap" data-action="ver-todos">Ver todos</button><button class="btn btn--primary tap" data-action="ov-cerrar">${ic("check")} Listo</button>`,
    acciones: { "ver-todos": () => { aplicar([]); o.pintar(); } },
    alEntrada: el => {
      if (!el.dataset.eq) return;
      const set = new Set(f.e);
      if (el.checked) set.add(el.dataset.eq); else set.delete(el.dataset.eq);
      aplicar(eqs.map(e => e.id).filter(id => set.has(id)));
    },
  });
}

/** Liga de un equipo: la municipal de Gayolas, la Federación u otro grupo (Otros grupos). */
function ligaDeEquipo(id) {
  if (datos.equipos.some(e => e.id === id)) return { ctx: "mun", grupo: null, L: ligaPropia() };
  const g = datos.grupos.find(x => x.equipos.some(e => e.id === id));
  if (!g) return null;
  return g.id === LIGA_FED ? { ctx: LIGA_FED, grupo: null, L: ligaFed() } : { ctx: "mun", grupo: g.id, L: ligaGrupo(g) };
}
/** Un equipo, desde cualquier sitio donde aparezca (clasificación, jornada, partidos, actas…): sus partidos en
 *  Partidos › Liga (u Otros grupos › Partidos), filtrados por él. Cierra lo que haya abierto y cambia de liga si hace falta;
 *  atrás vuelve a donde se estaba. Gayolas y FS Chamberí se ven con su escudo. */
function abrirPartidosDeEquipo(id) {
  if (overlays.length) { cerrarTodo(() => abrirPartidosDeEquipo(id)); return; }
  const d = ligaDeEquipo(id);
  if (!d) return;
  const conEscudo = id === (d.L.propio ? EQUIPO_PROPIO : d.L.destacado);
  const k = d.grupo ? "filtroGrupo" : d.ctx === LIGA_FED ? "filtroFed" : "filtroLiga";
  const filtro = conEscudo ? { ...filtroVacio(), gay: true } : { ...filtroVacio(), e: [id] };
  const enDestino = () => (d.grupo ? ui.tab === "grupos" && grupoVisible() && grupoVisible().id === d.grupo && ui.subGrupo === "partidos"
    : ui.ctx === d.ctx && ui.tab === "partidos" && ui.subPartidos === "liga");
  const f = ui[k];
  if (enDestino() && !!f.gay === !!filtro.gay && f.e.join() === filtro.e.join() && f.estado === "todos") { window.scrollTo(0, 0); return; }
  const copia = x => ({ ...x, e: [...x.e] });
  const prev = { ctx: ui.ctx, tab: ui.tab, sub: ui.subPartidos, subGrupo: ui.subGrupo, grupo: ui.grupo,
    filtroLiga: copia(ui.filtroLiga), filtroFed: copia(ui.filtroFed), filtroGrupo: copia(ui.filtroGrupo), y: window.scrollY };
  const volver = () => {
    if (!enDestino()) return;
    const cambia = ui.ctx !== prev.ctx;
    Object.assign(ui, { ctx: prev.ctx, tab: prev.tab, subPartidos: prev.sub, subGrupo: prev.subGrupo, grupo: prev.grupo,
      filtroLiga: prev.filtroLiga, filtroFed: prev.filtroFed, filtroGrupo: prev.filtroGrupo, ligaEdicion: false });
    render(); window.scrollTo(0, prev.y);
    if (cambia) avisar(ui.ctx === LIGA_FED ? "Federación" : "Liga Municipal Chamartín");
  };
  volver.visible = enDestino;
  empujar(volver);
  const cambia = ui.ctx !== d.ctx;
  ui.ctx = d.ctx; ui.ligaEdicion = false;
  if (d.grupo) { ui.tab = "grupos"; ui.grupo = d.grupo; ui.subGrupo = "partidos"; }
  else { ui.tab = "partidos"; ui.subPartidos = "liga"; }
  ui[k] = filtro;
  render(); window.scrollTo(0, 0);
  if (cambia) avisar(d.ctx === LIGA_FED ? "Federación" : "Liga Municipal Chamartín");
}

/* =====================================================================
   10. EVENTOS
   ===================================================================== */
/** Tras editar datos de un partido de Gayolas: guarda y repinta lo abierto. */
function trasEditar() { guardar(); refrescarOverlays(); render(); }
const golDe = el => detalle(el.dataset.p).goles.find(g => g.id === el.dataset.g);

/** Acciones que cambian datos o abren pantallas de edición: solo en modo edición. */
const ACCIONES_EDICION = new Set(["jugador-nuevo", "jugador-editar", "det-editar", "conv-editar", "jor-editar", "liga-edicion", "editar",
  "equipos", "campos", "ajustes-puntos", "actualizar-web", "web-archivo", "importar", "importar-archivo", "importar-texto", "restablecer",
  "exportar", "publicar-github", "actualizar-jornada", "conv", "conv-motivo", "cana", "expulsion"]);

const ACCIONES = {
  tab: el => {
    const t = el.dataset.tab;
    // Partidos se abre siempre en el Calendario (también si ya estabas en Partidos)
    if (t === "partidos") { ui.subPartidos = "calendario"; ui.ligaEdicion = false; ui.tab = t; render(); window.scrollTo(0, 0); return; }
    if (t === "grupos" && t !== ui.tab) {
      ui.ligaEdicion = false; ui.filtroGrupo = { j: "", e: [], estado: "todos", gay: false };
      if (SUB_INICIAL[grupoVisible().id]) ui.subGrupo = SUB_INICIAL[grupoVisible().id];
      if (ui.subGrupo === "partidos") ui.ligaIrAJornada = true;
      // Otras ligas es un apartado aparte: abajo van las secciones de la liga, y ← (o el botón atrás del móvil) sale
      // de Otras ligas y vuelve a donde se estaba
      const previo = ui.tab;
      const salir = () => { if (ui.tab === "grupos") { ui.tab = previo; render(); window.scrollTo(0, 0); } };
      salir.visible = () => ui.tab === "grupos";
      salir.etiqueta = "Salir de Otros grupos";
      ui.tab = t; empujar(salir); render(); window.scrollTo(0, 0);
      return;
    }
    if (t === ui.tab) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    ui.tab = t; render(); window.scrollTo(0, 0);
  },
  "sub-partidos": el => {
    ui.subPartidos = el.dataset.v;
    if (el.dataset.v === "liga") { ui[filtroClave()] = filtroVacio(); ui.ligaEdicion = false; ui.ligaIrAJornada = true; }   // cada vez que se pulsa Liga se restauran los filtros
    window.scrollTo(0, 0); render();
  },
  "liga-edicion": () => { ui.ligaEdicion = !ui.ligaEdicion; render(); },
  // Otros grupos: cambiar de grupo (se mantiene la sección) y de sección
  grupo: el => {
    if (el.dataset.v === grupoVisible().id) return;
    ui.grupo = el.dataset.v; ui.clasifGrupo = ""; ui.ligaEdicion = false; ui.filtroGrupo = { j: "", e: [], estado: "todos", gay: false };
    if (SUB_INICIAL[ui.grupo]) ui.subGrupo = SUB_INICIAL[ui.grupo];
    else if (ui.subGrupo === "equipo" && !grupoVisible().destacado) ui.subGrupo = "clasificacion";   // Equipo solo existe en la Federación
    // En Partidos se va a la próxima jornada de la liga elegida; en el resto de secciones, arriba del todo
    const irJornada = ui.subGrupo === "partidos";
    if (irJornada) ui.ligaIrAJornada = true;
    render(); if (!irJornada) window.scrollTo(0, 0);
  },
  "sub-grupo": el => {
    ui.subGrupo = el.dataset.v;
    if (el.dataset.v === "partidos") { ui.filtroGrupo = { j: "", e: [], estado: "todos" }; ui.ligaEdicion = false; ui.ligaIrAJornada = true; }
    window.scrollTo(0, 0); render();
  },
  equipos: () => abrirEquipos(),
  campos: () => abrirCampos(),
  "modo-edicion": () => {
    if (entrarConClaveRecordada()) { cerrarTodo(() => { render(); avisar("Modo edición activado"); }); return; }
    abrirModoEdicion();
  },
  /** Lápiz de la barra de arriba */
  "alternar-edicion": () => {
    if (!modoEdicion) { ACCIONES["modo-edicion"](); return; }
    salirModoEdicion(); refrescarOverlays(); render();
    avisar(almacen.cambios ? "Modo edición desactivado. Tienes cambios sin publicar"
      : claveRecordada() ? "Modo edición desactivado" : "Modo edición desactivado. Para volver: Ajustes › Modo edición");
  },
  "olvidar-clave": () => { olvidarClave(); render(); refrescarOverlays(); const o = overlays[overlays.length - 1]; if (o) o.pintar(); avisar("Contraseña olvidada en este móvil"); },
  "actualizar-web": () => abrirActualizarWeb(),
  "web-archivo": () => { const i = $("#input-web"); i.value = ""; i.click(); },
  "ajustes-puntos": () => abrirAjustesPuntos(),
  "sub-equipo": el => { ui.subEquipo = el.dataset.v; render(); window.scrollTo(0, 0); },
  // Liga › escudo: solo los partidos de Gayolas (al quitarlo, vuelve a la vista de la liga con sus filtros)
  // Escudo: solo los partidos de Gayolas (en su liga) o del equipo destacado de la liga que se ve
  "filtro-gay": () => { const f = ligaVisible().filtro; f.gay = !f.gay; ui.ligaEdicion = false; ui.ligaIrAJornada = !f.gay; window.scrollTo(0, 0); render(); },
  "filtro-liga-estado": el => { ligaVisible().filtro.estado = el.dataset.v; ui.ligaIrAJornada = true; window.scrollTo(0, 0); render(); },
  "filtro-liga-reset": () => {
    ui[filtroClave()] = filtroVacio();
    ui.ligaIrAJornada = true; window.scrollTo(0, 0); render();
  },
  "filtro-equipos": () => abrirFiltroEquipos(),
  // Partidos de un equipo: primera o segunda vuelta (también se pasa deslizando de lado)
  vuelta: el => {
    const cont = el.closest(".vueltas"), n = Number(el.dataset.v);
    if (!cont) return;
    const pista = cont.querySelector(".vueltas__pista");
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pista.scrollTo({ left: posVuelta(pista, n), behavior: suave ? "smooth" : "auto" });
    marcarVuelta(cont, n);
  },
  atras: () => atras(),
  "ov-cerrar": () => atras(),
  ajustes: () => abrirAjustes(),
  exportar: () => abrirExportar(),
  "publicar-github": () => abrirPublicarGithub(),
  importar: () => abrirImportar(),
  "importar-archivo": () => { const i = $("#input-importar"); i.value = ""; i.click(); },
  restablecer: () => restablecer(),
  jornada: el => abrirJornada(Number(el.dataset.j), { grupo: el.dataset.g || (overlayDe(el) ? null : ui.tab === "grupos" ? grupoVisible().id : ui.ctx === LIGA_FED ? LIGA_FED : null) }),
  partido: el => { const p = partidoPorId(el.dataset.id); if (p) (esGay(p) ? abrirPartidoGay(p.id) : abrirEditar(p.id)); },
  "partido-gay": el => abrirPartidoGay(el.dataset.id),
  acta: el => abrirActa(el.dataset.id),
  "orden-fed": el => { const c = el.dataset.col; if (ui.ordenFed === c) ui.ordenFedInv = !ui.ordenFedInv; else { ui.ordenFed = c; ui.ordenFedInv = false; } render(); },
  "reintentar-actas": () => { estadoActasEquipo = ""; render(); },
  convocatoria: el => abrirConvocatoria(el.dataset.id),
  // Inicio: tocar la tarjeta del próximo partido abre el partido (si está por jugar, su convocatoria, con «Ver jornada»; si no, su detalle)
  "instalar-app": () => instalarApp(),
  "avisos": () => abrirAvisos(),
  "cambiar-clave": () => abrirCambiarClave(),
  "elegir-liga": () => abrirElegirLiga(),
  "elegir-contexto": () => abrirElegirContexto(),
  // Barra de arriba: Chamartín | Federación, un toque cambia de liga
  "cambiar-ctx": el => cambiarContexto(el.dataset.v),
  "ics-partido": el => descargarIcs(el.dataset.id),
  // Ficha de un equipo › casa: cierra todo lo encadenado y va a Inicio
  "ir-inicio": () => cerrarTodo(() => { ui.tab = "inicio"; ui.ligaEdicion = false; render(); window.scrollTo(0, 0); }),
  manual: () => abrirManual(),
  "abrir-prox": el => {
    const p = partidoPorId(el.dataset.id);
    if (!p) return;
    if (esPasado(situacion(p))) abrirDetalleGay(p.id);
    else abrirConvocatoria(p.id, { titulo: `Jornada ${p.jornada} · ${abrevEq(p.local)} – ${abrevEq(p.visitante)}` });
  },
  editar: el => abrirEditar(el.dataset.id),
  "equipo-partidos": el => abrirFichaEquipo(el.dataset.e),
  "gol-nuevo": el => {
    const d = detalle(el.dataset.p), prev = d.goles[d.goles.length - 1];
    d.goles.push({ id: nuevoId("g"), equipo: el.dataset.v, parte: prev ? prev.parte : null, minuto: null, goleador: "desconocido", asistente: "desconocido" });
    trasEditar();
  },
  "gol-equipo": el => {
    const g = golDe(el); if (!g || g.equipo === el.dataset.v) return;
    g.equipo = el.dataset.v; g.goleador = "desconocido"; g.asistente = "desconocido";
    trasEditar();
  },
  "gol-parte": el => { const g = golDe(el); if (!g) return; const v = Number(el.dataset.v); g.parte = g.parte === v ? null : v; trasEditar(); },
  "gol-borrar": el => { const d = detalle(el.dataset.p); d.goles = d.goles.filter(x => x.id !== el.dataset.g); trasEditar(); avisar("Gol borrado"); },
  cana: el => {
    const d = detalle(el.dataset.p), id = el.dataset.j;
    d.canas = d.canas.includes(id) ? d.canas.filter(x => x !== id) : [...d.canas, id];
    trasEditar();
  },
  expulsion: el => {
    const d = detalle(el.dataset.p), id = el.dataset.j;
    d.expulsiones = d.expulsiones.includes(id) ? d.expulsiones.filter(x => x !== id) : [...d.expulsiones, id];
    trasEditar();
  },
  "actualizar-jornada": el => abrirJornada(Number(el.dataset.j), { editar: true, grupo: el.dataset.g || null }),
  conv: el => {
    const d = detalle(el.dataset.p), id = el.dataset.j;
    const c = d.convocatoria[id] || { estado: "sin", motivo: null, nota: "" };
    c.estado = el.dataset.v;
    if (c.estado !== "baja") { c.motivo = null; c.nota = ""; }
    d.convocatoria[id] = c;
    trasEditar();
  },
  "conv-motivo": el => {
    const c = detalle(el.dataset.p).convocatoria[el.dataset.j]; if (!c) return;
    c.motivo = c.motivo === el.dataset.v ? null : el.dataset.v;
    trasEditar();
  },
  "copiar-conv": async el => {
    const p = partidoPorId(el.dataset.id); if (!p) return;
    const texto = textoConvocatoria(p);
    if (await copiarTexto(texto)) { avisar("Convocatoria copiada: pégala en WhatsApp"); return; }
    abrirOverlay({ tipo: "sheet", titulo: "Copiar convocatoria",
      contenido: () => `<p class="nota">No se ha podido copiar automáticamente. Mantén pulsado el texto para copiarlo.</p><textarea class="input" readonly>${esc(texto)}</textarea>` });
  },
  // Jugadores: tocar una cabecera ordena por esa columna; tocar la misma otra vez invierte el orden
  ordenar: el => {
    const actual = ui.ordenJug === el.dataset.col && (el.dataset.col === "nombre" || ESTADISTICAS.some(x => x[0] === el.dataset.col && x[4] === (ui.grupoJug === "indiv" ? "indiv" : "partidos")));
    ui.ordenJugInv = actual ? !ui.ordenJugInv : false;
    ui.ordenJug = el.dataset.col; render();
  },
  "grupo-jug": el => {
    ui.grupoJug = el.dataset.v;
    if (ui.ordenJug !== "nombre") { ui.ordenJug = ui.grupoJug === "indiv" ? "goles" : "pj"; ui.ordenJugInv = false; }   // cada bloque empieza por su columna principal
    render();
  },
  "jugador-nuevo": () => abrirJugador(null),
  "jugador-detalle": el => abrirFichaJugador(el.dataset.id),
  "jugador-editar": el => abrirJugador(el.dataset.id),
  "ajuste-nuevo": () => abrirAjusteNuevo(),
  "ajuste-borrar": async el => {
    const a = datos.ajustesPuntos.find(x => x.id === el.dataset.id); if (!a) return;
    const ok = await confirmar({ titulo: "Borrar ajuste", texto: `¿Quitar el ajuste de ${a.puntos > 0 ? "+" : ""}${a.puntos} puntos a ${nombreEq(a.equipo)}?`, ok: "Borrar", peligro: true });
    if (!ok) return;
    datos.ajustesPuntos = datos.ajustesPuntos.filter(x => x !== a);
    aplicarCambios("Clasificación actualizada").forEach(avisar);
  },
};

/* Cambios (eventos change) */
const CAMBIOS = {
  premio: el => { const d = detalle(el.dataset.p); d.premios[el.dataset.k] = el.value || null; trasEditar(); },
  "clasif-jornada": el => { ui[clasifClave()] = el.value; render(); },
  participante: el => {
    const d = detalle(el.dataset.p), set = new Set(d.participantes || []);
    if (el.checked) set.add(el.dataset.j); else set.delete(el.dataset.j);
    d.participantes = datos.jugadores.map(j => j.id).filter(id => set.has(id));
    trasEditar();
  },
  "gol-goleador": el => { const g = golDe(el); if (g) { g.goleador = el.value; trasEditar(); } },
  "gol-asistente": el => { const g = golDe(el); if (g) { g.asistente = el.value; trasEditar(); } },
};
/* Escritura (eventos input): se guarda sin repintar para no perder el foco */
const ENTRADAS = {
  cronica: el => { detalle(el.dataset.p).cronica = el.value; guardarPronto(); },
  arbitro: el => { detalle(el.dataset.p).arbitro = el.value; guardarPronto(); },
  "conv-nota": el => { const c = detalle(el.dataset.p).convocatoria[el.dataset.j]; if (c) { c.nota = el.value; guardarPronto(); } },
  "gol-minuto": el => { const g = golDe(el); if (g) { const n = entero(el.value); g.minuto = n !== null && n >= 0 ? n : null; guardarPronto(); } },
  descanso: el => {
    const d = detalle(el.dataset.p);
    d.descanso = d.descanso || { local: null, visitante: null };
    d.descanso[el.dataset.lado] = entero(el.value);
    if (d.descanso.local === null && d.descanso.visitante === null) d.descanso = null;
    guardarPronto();
  },
};

function overlayDe(el) { const ov = el.closest(".ov"); return ov ? overlays.find(o => o.el === ov) : null; }

document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const o = overlayDe(el);
  const a = el.dataset.action;
  // Red de seguridad: sin modo edición no se puede abrir nada que cambie datos (aunque quedara algún botón a la vista)
  if (!modoEdicion && ACCIONES_EDICION.has(a)) { avisar("Para editar, activa el modo edición en Ajustes"); return; }
  if (o && o.acciones[a]) { o.acciones[a](el, ev); return; }
  if (ACCIONES[a]) ACCIONES[a](el, ev);
});
document.addEventListener("input", ev => {
  const el = ev.target, o = overlayDe(el);
  if (o && o.alEntrada) { o.alEntrada(el, ev); return; }
  if (el.dataset.input && ENTRADAS[el.dataset.input]) ENTRADAS[el.dataset.input](el, ev);
});
document.addEventListener("change", ev => {
  const el = ev.target, o = overlayDe(el);
  if (o && o.alEntrada) { if (el.type === "radio" || el.type === "checkbox" || el.tagName === "SELECT") o.alEntrada(el, ev); return; }
  if (el.dataset.change && CAMBIOS[el.dataset.change]) CAMBIOS[el.dataset.change](el, ev);
  else if (el.dataset.input === "gol-minuto") { guardar(); refrescarOverlays(); }
  else if (el.dataset.input) guardar();
});
document.addEventListener("keydown", ev => {
  if (ev.key === "Escape" && overlays.length) { ev.preventDefault(); atras(); }
});

$("#input-importar").addEventListener("change", ev => { const f = ev.target.files && ev.target.files[0]; if (f) importarArchivo(f); });
$("#input-web").addEventListener("change", ev => { const f = ev.target.files && ev.target.files[0]; if (f) leerArchivoWeb(f); });

/* Refresco: al volver a la app o con el paso del tiempo (un partido pasa de próximo a «Pendiente de resultado») */
function firmaTiempo() { return calc.hoy + "|" + todosLosPartidos().map(p => situacion(p).tipo[0]).join(""); }
function refrescarSiCambia() {
  const antes = firmaTiempo();
  calc.ahora = Date.now(); calc.hoy = hoyMadrid();
  if (firmaTiempo() === antes) return;
  const enfocado = document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  recalcular();
  if (!enfocado) { render(); refrescarOverlays(); }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (temporizadorGuardado) guardar(true); }
  else refrescarSiCambia();
});
window.addEventListener("pagehide", () => { if (temporizadorGuardado) guardar(true); });

/* =====================================================================
   11. ARRANQUE
   ===================================================================== */
(function iniciar() {
  // Abierta desde un aviso (?ctx=fed o ?ctx=mun): en Inicio de esa liga; y se quita de la dirección
  let deAviso = null;
  try { deAviso = new URLSearchParams(location.search).get("ctx"); } catch (e) { /* sin parámetros */ }
  if (deAviso === LIGA_FED || deAviso === "mun") { ui.ctx = deAviso === LIGA_FED && grupoPorId(LIGA_FED) ? LIGA_FED : "mun"; ui.tab = "inicio"; }
  try { history.replaceState({ n: 0 }, "", deAviso ? location.pathname + location.hash : undefined); } catch (e) { historialOk = false; }
  // El desplazamiento lo controla la app: al cerrar una hoja con «atrás» el navegador no debe devolver la vista a donde estaba
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) { /* sin efecto */ }
  try {
    recalcular();
    render();
    setInterval(refrescarSiCambia, 60000);
    if (avisoInicial) avisar(avisoInicial);
  } catch (e) {
    // Si algo falla al arrancar, se explica en pantalla en lugar de dejarla en blanco.
    $("#vista").innerHTML = `<section class="card sec sin-js"><h2 class="sec__title">${ic("warn")} La app no ha podido arrancar en este visor</h2>
      <p>Ábrela con <b>Chrome</b> (Archivos › mantén pulsado app.html › Abrir con › Chrome) o con el enlace de la app.</p>
      <p class="nota">Detalle técnico: ${esc(e && e.message ? e.message : e)}</p></section>`;
  }
})();
</script>
</body>
</html>
