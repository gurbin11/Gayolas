
/* =====================================================================
   9. DIÁLOGOS Y HOJAS
   ===================================================================== */
function abrirJornada(num, opc = {}) {
  // opc.grupo: id de uno de los otros grupos (sin él, la liga de Gayolas)
  const grupo = opc.grupo && grupoPorId(opc.grupo) ? opc.grupo : null;
  const C = () => (grupo ? calcsGrupos[grupo] : calc);
  if (!C() || !C().jornadas.get(num)) return;
  const st = { editar: !!opc.editar && modoEdicion };
  const o = abrirOverlay({
    tipo: "full", titulo: `Jornada ${num}`, refrescable: true,
    contenido: () => {
      const j = C().jornadas.get(num);
      if (!j) return vacio("Esta jornada ya no existe", "cal");
      const g = grupo && grupoPorId(grupo);
      const txt = { jugada: "Jugada", proxima: "Próxima jornada", pendiente: "Pendiente" }[j.estado];
      const desc = g && g.descansos[num];
      return `<div class="ov-cab"><p class="ov-sub">${ic("cal", "ic--s")} ${g ? esc(g.nombre) + " · " : ""}${esc(fmtDia(j.fecha))} · ${txt}</p>${botonEdicion("jor-editar", st.editar)}</div>
        ${st.editar ? avisoEdicion() : ""}` +
        `<div class="jor-lista">${j.partidos.map(p => filaPartido(p, { compacto: true, conFecha: true, textoInc: true, editable: st.editar })).join("")}</div>
        ${desc ? `<p class="descansa">${ic("cafe", "ic--xs")} Descansa: <b>${btnEq(desc)}</b></p>` : ""}`;
    },
    acciones: { "jor-editar": () => { st.editar = !st.editar; o.pintar(); } },
  });
}

/** Ficha de un equipo (al tocar su nombre en cualquier sitio): su puesto y sus números, y sus partidos en dos pantallas,
 *  primera y segunda vuelta, como en Partidos. Arriba, «Partidos» lleva a Partidos › Liga filtrada por él (con todos los filtros).
 *  Si su ficha ya está abierta debajo, se vuelve a ella en vez de abrir otra. */
function abrirFichaEquipo(id) {
  const d = ligaDeEquipo(id);
  if (!d) return;
  const i = overlays.findIndex(x => x.fichaDe === id);
  if (i >= 0) { if (i < overlays.length - 1) cerrarTodo(null, i + 1); return; }
  const clave = nuevoId("ficha"), pref = nuevoId("fv");
  const o = abrirOverlay({
    tipo: "full", titulo: esc(nombreEq(id)), refrescable: true,
    cabDer: `<button class="btn btn--tonal ficha__partidos tap" data-action="ficha-partidos" aria-label="Abrir en Partidos, con los filtros">${ic("filter", "ic--s")}<span>Partidos</span></button>`,
    contenido: () => {
      const L = (ligaDeEquipo(id) || d).L;
      return resumenEquipo(L, id) + vistaVueltas(L, id, "todos", () => true, false, { clave, pref, ficha: true, sinResumen: true });
    },
    // Abajo, la casa: cierra todas las fichas y pantallas que se hayan ido encadenando y vuelve a Inicio
    pie: `<button class="ficha__casa tap" data-action="ir-inicio" aria-label="Cerrar todo e ir a Inicio">${ic("home")}<span>Inicio</span></button>`,
    trasPintar: cuerpo => prepararVueltas(cuerpo),
    acciones: { "ficha-partidos": () => abrirPartidosDeEquipo(id) },
  });
  o.fichaDe = id;
  o.el.classList.add("ov--ficha");
}
/** Cabecera de la ficha de un equipo: escudo (Gayolas y Chamberí), liga, puesto y números de la clasificación. */
function resumenEquipo(L, id) {
  const f = L.calc.porId.get(id);
  const escudo = L.propio && id === EQUIPO_PROPIO ? ic("escudo", "ficha__esc") : L.destacado && id === L.destacado ? ic("escudo-" + L.id, "ficha__esc") : "";
  const nombreLiga = L.propio ? "Liga Municipal Chamartín" : L.nombre || "";
  if (!f) return `<div class="ficha__cab">${escudo}<p class="ov-sub">${esc(nombreLiga)}</p></div>`;
  const dato = (v, t, cls = "") => `<span class="ficha__dato ${cls}"><b>${v}</b><small>${t}</small></span>`;
  return `<div class="ficha__cab">${escudo}<div class="ficha__info">
      <p class="ficha__liga">${esc(nombreLiga)}${f.eliminado ? " · Eliminado" : f.pos ? ` · <b>${f.pos}º</b> de ${L.calc.filas.filter(x => !x.eliminado).length}` : ""}</p>
      <div class="ficha__datos">${dato(f.pts, "Pts", "ficha__dato--pts")}${dato(f.pj, "PJ")}${dato(f.pg, "V", "ficha__dato--V")}${dato(f.pe, "E", "ficha__dato--E")}${dato(f.pp, "D", "ficha__dato--D")}${dato(`${f.gf}-${f.gc}`, "Goles")}</div>
    </div></div>`;
}

/** Diálogo de edición de un partido: estado, goles, incomparecencia, reprogramación y campo. */
function abrirEditar(id) {
  const p = partidoPorId(id);
  if (!p) return;
  const g = p.grupo ? grupoPorId(p.grupo) : null, finde = !!g && g.diaJornada != null;   // Federación: día y hora de cada partido
  const b = { estado: p.estado, gl: p.golesLocal, gv: p.golesVisitante, noP: p.noPresentado, rep: p.fechaReprogramada || "", campo: p.campo || "", error: "",
    fh: finde && fmtHora(p.fecha) ? p.fecha.slice(0, 16) : "" };
  const contenido = () => {
    const inc = b.estado === "incomparecencia";
    return `<p class="ov-sub">${ic("cal", "ic--s")} Jornada ${p.jornada} · ${esc(fmtFecha(p.fecha))}${p.fechaReprogramada ? ` · <span class="txt-alerta">reprogramado</span>` : ""}</p>
      <p style="font-weight:800;font-size:17px">${esc(nombreEq(p.local))} <span class="nota">vs</span> ${esc(nombreEq(p.visitante))}</p>
      <fieldset class="campo" style="border:0;margin:0;padding:0"><legend style="margin-bottom:6px">Estado</legend>
        <div class="radio-lista">${Object.keys(ESTADOS).map(k => `<label class="radio"><input type="radio" name="ed-estado" value="${k}" data-k="estado" ${b.estado === k ? "checked" : ""}>${ESTADOS[k]}</label>`).join("")}</div></fieldset>
      ${inc ? `<fieldset class="campo" style="border:0;margin:0;padding:0"><legend style="margin-bottom:6px">¿Qué equipo no se presentó?</legend>
          <div class="radio-lista">${[p.local, p.visitante].map(e => `<label class="radio"><input type="radio" name="ed-nop" value="${e}" data-k="noP" ${b.noP === e ? "checked" : ""}>${esc(nombreEq(e))}</label>`).join("")}</div>
          <p class="nota" style="margin-top:6px">Sin marcador: gana el otro equipo y al que no se presentó se le restan 2 puntos.</p></fieldset>`
        : `<div class="campo"><span>Goles</span><div class="goles-edit">
            <span class="eq">${esc(nombreEq(p.local))}</span>
            <input class="input input--num" type="number" inputmode="numeric" min="0" max="99" data-k="gl" value="${b.gl != null ? b.gl : ""}" aria-label="Goles de ${esc(nombreEq(p.local))}">
            <span aria-hidden="true">-</span>
            <input class="input input--num" type="number" inputmode="numeric" min="0" max="99" data-k="gv" value="${b.gv != null ? b.gv : ""}" aria-label="Goles de ${esc(nombreEq(p.visitante))}">
            <span class="eq">${esc(nombreEq(p.visitante))}</span></div></div>`}
      ${finde ? `<div class="campo"><label for="ed-fh">Día y hora del partido</label>
        <div class="fila-campos"><input id="ed-fh" class="input" type="datetime-local" data-k="fh" value="${esc(b.fh)}">
        ${b.fh ? `<button class="btn btn--text tap" data-action="quitar-fh">Quitar</button>` : ""}</div>
        <p class="nota" style="margin-top:4px">El de la web de la Federación (Ver acta): sábado o domingo de la jornada. Vacío: «por confirmar».</p></div>` : ""}
      <div class="campo"><label for="ed-rep">Nueva fecha y hora (reprogramación)</label>
        <div class="fila-campos"><input id="ed-rep" class="input" type="datetime-local" data-k="rep" value="${esc(b.rep)}">
        ${b.rep ? `<button class="btn btn--text tap" data-action="quitar-rep">Quitar</button>` : ""}</div></div>
      <label class="campo">Campo<select class="select" data-k="campo">
        <option value="" ${b.campo ? "" : "selected"}>Sin campo</option>
        ${[...datos.campos.map(c => c.nombre), ...(b.campo && !datos.campos.some(c => c.nombre === b.campo) ? [b.campo] : [])]
          .map(n => `<option value="${esc(n)}" ${n === b.campo ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      <p class="nota" style="margin-top:2px">Los campos se añaden o editan en Ajustes › Campos.</p>
      <p class="error" role="alert">${esc(b.error)}</p>`;
  };
  const o = abrirOverlay({
    tipo: "sheet", titulo: "Editar partido", contenido,
    pie: `<button class="btn btn--text tap" data-action="ov-cerrar">Cancelar</button><button class="btn btn--primary tap" data-action="guardar">${ic("check")} Guardar</button>`,
    acciones: {
      "quitar-rep": () => { b.rep = ""; o.pintar(); },
      "quitar-fh": () => { b.fh = ""; o.pintar(); },
      guardar: () => {
        const gl = entero(b.gl), gv = entero(b.gv);
        if (b.estado === "jugado" && (gl === null || gv === null || gl < 0 || gv < 0)) { b.error = "Introduce los goles de los dos equipos."; return o.pintar(); }
        if (b.estado === "incomparecencia" && !b.noP) { b.error = "Elige qué equipo no se presentó."; return o.pintar(); }
        p.estado = b.estado;
        p.golesLocal = b.estado === "jugado" ? gl : null;
        p.golesVisitante = b.estado === "jugado" ? gv : null;
        p.noPresentado = b.estado === "incomparecencia" ? b.noP : null;
        p.fechaReprogramada = b.rep || null;
        if (finde) {
          // Sin día y hora: la fecha de la jornada (su domingo), solo el día
          const jf = ((calcDe(p).jornadas.get(p.jornada)) || {}).fecha || (p.fecha || "").slice(0, 10);
          p.fecha = b.fh ? b.fh : jf;
        }
        p.campo = b.campo.trim();
        const mensajes = aplicarCambios("Clasificación actualizada");
        atras(() => mensajes.forEach(avisar));
      },
    },
    alEntrada: el => {
      const k = el.dataset.k;
      if (!k) return;
      if (el.type === "radio") { if (el.checked) { b[k] = el.value; if (k === "estado") o.pintar(); } return; }
      b[k] = el.value;
      if ((k === "gl" || k === "gv") && el.value !== "" && (b.estado === "programado" || b.estado === "aplazado")) {
        b.estado = "jugado";
        const r = $(`input[name="ed-estado"][value="jugado"]`, o.el); if (r) r.checked = true;
      }
    },
  });
}

function abrirAjustes() {
  abrirOverlay({
    tipo: "sheet", titulo: "Ajustes", refrescable: true,
    contenido: () => `<div class="lista-acc">
      ${eventoInstalar && !enModoApp() ? `<button class="tap" data-action="instalar-app">${ic("download")}<span><strong>Instalar la app</strong><small>En este móvil, con el escudo como icono, a pantalla completa y también sin conexión</small></span></button>` : ""}
      ${avisosEst.cfg ? `<button class="tap" data-action="avisos">${ic("bell")}<span><strong>Avisos</strong><small>${esc(textoEstadoAvisos())}</small></span></button>` : ""}
      <button class="tap" data-action="manual">${ic("info")}<span><strong>Manual de usuario</strong><small>Cómo funciona cada sección: convocatorias, estadísticas, otras ligas, modo edición…</small></span></button>
      ${modoEdicion
        ? `<button class="tap edicion-on" data-action="salir-edicion">${ic("check")}<span><strong>Modo edición activado</strong><small>Pulsa para salir y dejar la app solo para consultar</small></span></button>`
        : `<button class="tap" data-action="modo-edicion">${ic("edit")}<span><strong>Modo edición</strong><small>${claveRecordada() ? "Contraseña recordada en este móvil: entra con un toque" : "Para cambiar resultados, partidos, convocatorias y ajustes (pide contraseña)"}</small></span></button>`}
      ${claveRecordada() ? `<button class="tap" data-action="olvidar-clave">${ic("close")}<span><strong>Olvidar la contraseña</strong><small>La próxima vez que entres en modo edición se volverá a pedir</small></span></button>` : ""}
      ${modoEdicion ? `<button class="tap" data-action="cambiar-clave">${ic("edit")}<span><strong>Cambiar contraseña</strong><small>La del modo edición. Vale en todos los móviles al publicar en GitHub</small></span></button>` : ""}
      ${modoEdicion ? `<button class="tap" data-action="actualizar-web">${ic("download")}<span><strong>Actualizar desde la web</strong><small>Resultados, fechas, aplazados y campos desde la página de encuentros del Ayuntamiento</small></span></button>
      <button class="tap" data-action="equipos">${ic("edit")}<span><strong>Equipos</strong><small>Editar el nombre y la abreviatura de cada equipo, por grupos</small></span></button>
      <button class="tap" data-action="campos">${ic("pin")}<span><strong>Campos</strong><small>Añadir o editar los campos y su abreviatura</small></span></button>
      <button class="tap" data-action="ajustes-puntos">${ic("warn")}<span><strong>Ajustes de puntos</strong><small>Sanciones o puntos extra de un equipo${datos.ajustesPuntos.length ? ` (${datos.ajustesPuntos.length})` : ""}</small></span></button>
      <button class="tap" data-action="publicar-github">${ic("upload")}<span><strong>Publicar en GitHub</strong><small>${leerGithub() ? `Sube la app con los datos de este móvil a ${esc(leerGithub().repo)}` : "Sube la app con los datos de este móvil directamente a la web (la primera vez pide un token)"}</small></span></button>
      <button class="tap" data-action="compartir-app">${ic("shirt")}<span><strong>Compartir app actualizada</strong><small>Crea un app.html nuevo con todos los datos de este móvil, para enviarlo al equipo</small></span></button>
      ` : ""}<button class="tap" data-action="exportar">${ic("download")}<span><strong>Exportar datos</strong><small>Compartir, descargar o copiar todos los datos</small></span></button>
      ${modoEdicion ? `<button class="tap" data-action="importar">${ic("upload")}<span><strong>Importar datos</strong><small>Desde un archivo .json o pegando los datos copiados</small></span></button>
      <button class="tap peligro" data-action="restablecer">${ic("restore")}<span><strong>Restablecer datos originales</strong><small>Vuelve a los datos que trae este archivo y borra lo guardado en este móvil</small></span></button>` : ""}</div>
      <p class="nota">Todo se guarda automáticamente, pero solo en este dispositivo. Datos de este móvil: los del archivo del ${esc(fmtInstante(almacen.base))}${almacen.cambios ? ", con cambios propios" : ", sin cambios propios"}.</p>`,
  });
}

/** Liga que se ve (desde el título de la barra de arriba): la Liga Municipal Chamartín o la Federación. */
function abrirElegirContexto() {
  const fed = grupoPorId(LIGA_FED);
  const ops = [["mun", "Liga Municipal Chamartín", "Gayolas · " + GRUPO_PROPIO.nombre, ic("escudo", "ic--escudo")],
    ...(fed ? [[LIGA_FED, "Federación", nombreEq(fed.destacado) + " · " + (fed.subtitulo || fed.nombre), ic("escudo-" + LIGA_FED, "ic--escudo-img")]] : [])];
  abrirOverlay({
    tipo: "sheet", titulo: "Liga",
    contenido: () => `<div class="lista-acc lista-ligas lista-ctx">${ops.map(([v, t, sub, icono]) => {
      const on = ui.ctx === v;
      return `<button class="tap ${on ? "liga-actual" : ""}" data-action="elegir-ctx" data-v="${v}" ${on ? `aria-current="true"` : ""}>${icono}<span><strong>${esc(t)}</strong><small>${esc(sub)}</small></span>${on ? ic("check") : ""}</button>`;
    }).join("")}</div>`,
    acciones: { "elegir-ctx": el => { const v = el.dataset.v; atras(() => cambiarContexto(v)); } },
  });
}
/** Cambia de liga (se queda en la misma sección: Inicio, Clasificación, Partidos o Equipo). */
function cambiarContexto(v) {
  if (v === ui.ctx || (v === LIGA_FED && !grupoPorId(LIGA_FED))) return;
  ui.ctx = v;
  if (ui.tab === "grupos") ui.tab = "inicio";
  ui.subPartidos = "calendario"; ui.ligaEdicion = false;
  render(); window.scrollTo(0, 0);
}

/** Otros grupos: elegir el grupo que se ve (desde su nombre en la barra de arriba). */
function abrirElegirLiga() {
  const actual = grupoVisible();
  const ligas = gruposMunicipales();
  abrirOverlay({
    tipo: "sheet", titulo: "Otros grupos",
    contenido: () => `<div class="lista-acc lista-ligas">${ligas.map(x => {
      const on = actual && x.id === actual.id;
      const sub = x.subtitulo || `Liga Municipal Chamartín · los ${DIAS_LARGOS[x.dia]}${x.dia === 0 || x.dia === 6 ? "s" : ""}`;
      return `<button class="tap ${on ? "liga-actual" : ""}" data-action="elegir" data-v="${x.id}" ${on ? `aria-current="true"` : ""}>${ic(on ? "check" : "grupos")}<span><strong>${esc(x.nombre)}</strong><small>${esc(sub)}</small></span></button>`;
    }).join("")}</div>`,
    // Se cierra la hoja y se abre la liga elegida (arriba del todo)
    acciones: { elegir: el => { const v = el.dataset.v; atras(() => ACCIONES.grupo({ dataset: { v } })); } },
  });
}

/** Ajustes › Modo edición: pide la contraseña. */
/** Entra en modo edición sin salir de la pantalla en la que se está (p. ej. una convocatoria) y después hace «luego».
 *  Con la contraseña recordada entra directamente; si no, la pide. Sin contraseña válida no se edita nada. */
function pedirModoEdicion(luego) {
  if (modoEdicion) { luego(); return; }
  if (entrarConClaveRecordada()) { render(); refrescarOverlays(); luego(); avisar("Modo edición activado"); return; }
  abrirModoEdicion({ luego });
}
/** Ajustes › Cambiar contraseña (en modo edición): la nueva se guarda solo como huella (PBKDF2 con sal). */
function abrirCambiarClave() {
  const st = { actual: "", nueva: "", repetida: "", error: "", ocupado: false, hecho: false };
  const campo = (k, txt, auto) => `<label class="campo">${txt}<input class="input" type="password" data-k="${k}" value="${esc(st[k])}" autocomplete="${auto}" autocapitalize="off" spellcheck="false"></label>`;
  const o = abrirOverlay({
    tipo: "dialog", titulo: "Cambiar contraseña",
    contenido: () => st.hecho
      ? `<p>Contraseña cambiada en este móvil.</p><p><b>Para que valga en todos</b> (y la de antes deje de servir), publica los datos en GitHub. Los demás móviles la cogerán al abrir la app.</p>`
      : `<p>Usa una de 10 caracteres o más; mejor una frase de varias palabras. No distingue mayúsculas. No se guarda la contraseña, solo su huella.</p>
        ${campo("actual", "Contraseña actual", "current-password")}${campo("nueva", "Nueva contraseña", "new-password")}${campo("repetida", "Repite la nueva", "new-password")}
        <p class="error" role="alert">${esc(st.error)}</p>`,
    pie: () => st.hecho
      ? `<button class="btn btn--text tap" data-action="ov-cerrar">Más tarde</button><button class="btn btn--primary tap" data-action="clave-publicar">${ic("upload")} Publicar en GitHub</button>`
      : `<button class="btn btn--text tap" data-action="ov-cerrar">Cancelar</button><button class="btn btn--primary tap" data-action="clave-cambiar" ${st.ocupado ? "disabled" : ""}>${ic("check")} ${st.ocupado ? "Cambiando…" : "Cambiar"}</button>`,
    acciones: {
      "clave-cambiar": async () => {
        if (st.ocupado) return;
        st.ocupado = true; st.error = ""; o.pintar();
        let motivo;
        try { motivo = await cambiarClave(st.actual, st.nueva, st.repetida); } catch (e) { motivo = e.message; }
        st.ocupado = false;
        if (motivo) { st.error = motivo; o.pintar(); return; }
        st.hecho = true; st.actual = st.nueva = st.repetida = "";
        o.pintar(); render(); refrescarOverlays(); avisar("Contraseña cambiada en este móvil");
      },
      "clave-publicar": () => cerrarTodo(() => abrirPublicarGithub()),
    },
    alEntrada: el => { if (el.dataset.k) st[el.dataset.k] = el.value; },
  });
  o.cuerpo.addEventListener("keydown", ev => { if (ev.key === "Enter" && !st.hecho) { ev.preventDefault(); o.acciones["clave-cambiar"](); } });
  setTimeout(() => { const i = $("input", o.cuerpo); if (i) i.focus({ preventScroll: true }); }, 120);
}

function abrirModoEdicion(opc = {}) {
  const st = { clave: "", error: "", recordar: true };
  const o = abrirOverlay({
    tipo: "dialog", titulo: "Modo edición",
    contenido: () => `<p>Escribe la contraseña para poder editar en este dispositivo.</p>
      <label class="campo">Contraseña<input class="input" type="password" data-k="clave" value="${esc(st.clave)}" autocomplete="off" autocapitalize="off"></label>
      <label class="check"><input type="checkbox" data-k="recordar" ${st.recordar ? "checked" : ""}><span>Recordar en este móvil (no volver a pedirla)</span></label>
      <p class="error" role="alert">${esc(st.error)}</p>`,
    pie: `<button class="btn btn--text tap" data-action="ov-cerrar">Cancelar</button><button class="btn btn--primary tap" data-action="entrar">${ic("check")} Entrar</button>`,
    acciones: {
      entrar: async () => {
        if (st.ocupado) return;
        st.ocupado = true;
        let bien = false;
        try { bien = await activarModoEdicion(st.clave, st.recordar); } catch (e) { st.error = e.message; }
        st.ocupado = false;
        if (!bien) { st.error = st.error || "Contraseña incorrecta"; st.clave = ""; o.pintar(); const i = $("input", o.cuerpo); if (i) i.focus(); st.error = ""; return; }
        // Desde otra pantalla (opc.luego): se cierra solo este diálogo y se sigue donde se estaba
        if (opc.luego) { atras(() => { render(); refrescarOverlays(); opc.luego(); avisar("Modo edición activado"); }); return; }
        cerrarTodo(() => { render(); avisar("Modo edición activado"); });
      },
    },
    alEntrada: el => { if (el.dataset.k === "recordar") st.recordar = el.checked; else if (el.dataset.k) st.clave = el.value; },
  });
  // Intro en el teclado = Entrar; el cursor va directo a la contraseña
  o.cuerpo.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); o.acciones.entrar(); } });
  setTimeout(() => { const i = $("input", o.cuerpo); if (i) i.focus({ preventScroll: true }); }, 120);
}

/** "dom 4 dic · 20:00" a partir de una fecha ISO (en hora de Madrid). */
function fmtInstante(iso) {
  const ms = Date.parse(iso || "");
  if (!Number.isFinite(ms)) return "calendario inicial";
  const p = partesMadrid(ms), dos = n => String(n).padStart(2, "0");
  return fmtFecha(`${p.y}-${dos(p.mo)}-${dos(p.d)}T${dos(p.h)}:${dos(p.mi)}`);
}

/** Genera un app.html completo con los datos actuales escritos en DATOS_INICIALES. */
function generarHtml(fecha) {
  if (!PLANTILLA || !PLANTILLA.script || !PLANTILLA.estilos) throw new Error("no se ha podido leer la página");
  const ini = "/* @@DATOS_INICIALES_" + "INICIO@@ */", fin = "/* @@DATOS_INICIALES_" + "FIN@@ */";
  // «<» como \u003c: ningún texto de los datos puede cerrar su <script>
  const json = JSON.stringify({ ...datos, actualizado: fecha }, null, 2)
    .replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
${PLANTILLA.csp ? `<meta http-equiv="Content-Security${"-"}Policy" content="${esc(PLANTILLA.csp)}">\n` : ""}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1f2226">
<meta name="color-scheme" content="light">
<title>Liga Municipal Chamartín</title>
<style id="app-estilos">${PLANTILLA.estilos}</style>
</head>
<body>
${PLANTILLA.cuerpo.join("\n\n")}

<script type="application/json" id="app-datos">
${ini}
${json}
${fin}
<\/script>
<script id="app-script">${PLANTILLA.script}<\/script>
</body>
</html>
`;
}

/** Nombre del archivo que se genera al compartir la app (el mismo que se sube a GitHub, para sustituir al anterior). */
const NOMBRE_ARCHIVO_APP = "app.html";

/** Ajustes › Compartir app actualizada: un app.html nuevo que ya lleva los datos de este móvil. */
function abrirCompartirApp() {
  const compartir = puedeCompartirArchivo(NOMBRE_ARCHIVO_APP, "text/html");
  const hecho = (fecha, msg) => {
    datos.actualizado = fecha;
    almacen = { base: fecha, cambios: false, baseWeb: webDePartidos(datos.partidos) };   // este móvil queda igual que el archivo generado
    guardar(true);
    cerrarTodo(() => avisar(msg));
  };
  const generar = () => { const fecha = new Date().toISOString(); return { fecha, html: generarHtml(fecha) }; };
  abrirOverlay({
    tipo: "sheet", titulo: "Compartir app actualizada",
    contenido: () => `<p>Se crea un <b>${NOMBRE_ARCHIVO_APP}</b> nuevo que ya lleva dentro todos los datos de este móvil: resultados, fichas de Gayolas, convocatorias, jugadores y ajustes de puntos.</p>
      <ul class="nota" style="padding-left:20px;margin:0">
        <li>Quien no tenía la app la abre y ve todo, sin importar nada.</li>
        <li>Quien ya la tenía recibe los datos nuevos al abrirlo; si había cambiado algo en su móvil, se le pregunta antes.</li></ul>
      <div class="lista-acc" style="margin-top:8px">
        ${compartir ? `<button class="tap" data-action="app-compartir">${ic("upload")}<span><strong>Enviar por WhatsApp u otra app</strong><small>Abre el menú de compartir del móvil</small></span></button>` : ""}
        <button class="tap" data-action="app-descargar">${ic("download")}<span><strong>Guardar ${NOMBRE_ARCHIVO_APP}</strong><small>Después envíalo desde Descargas o Archivos</small></span></button></div>
      <p class="nota">Pide que lo abran con Chrome (Archivos › mantener pulsado › Abrir con › Chrome).</p>`,
    acciones: {
      "app-compartir": async () => {
        let g;
        try { g = generar(); } catch (e) { avisar("No se ha podido crear el archivo: " + e.message); return; }
        try {
          await navigator.share({ files: [new File([g.html], NOMBRE_ARCHIVO_APP, { type: "text/html" })], title: "Liga Municipal Chamartín" });
          hecho(g.fecha, "App actualizada compartida");
        } catch (e) { if (!e || e.name !== "AbortError") avisar(`No se ha podido compartir: usa «Guardar ${NOMBRE_ARCHIVO_APP}»`); }
      },
      "app-descargar": async () => {
        let g;
        try { g = generar(); } catch (e) { avisar("No se ha podido crear el archivo: " + e.message); return; }
        if (descargasClaude) {
          try {
            const r = await descargasClaude.save({ filename: NOMBRE_ARCHIVO_APP, data: g.html });
            if (r && r.status === "saved") hecho(g.fecha, `${NOMBRE_ARCHIVO_APP} guardado`);
          } catch (e) {
            const c = e && e.code;
            if (c === "declined") return;
            avisar(c === "rate_limited" ? "Espera un momento y vuelve a intentarlo" : "Este visor no puede guardar archivos: ábrelo en un navegador");
          }
          return;
        }
        try {
          const url = URL.createObjectURL(new Blob([g.html], { type: "text/html" }));
          const el = document.createElement("a");
          el.href = url; el.download = NOMBRE_ARCHIVO_APP;
          document.body.appendChild(el); el.click(); el.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          hecho(g.fecha, `Descarga iniciada: ${NOMBRE_ARCHIVO_APP} está en Descargas`);
        } catch (e) { avisar("No se ha podido guardar el archivo"); }
      },
    },
  });
}

function confirmar({ titulo, texto, ok = "Aceptar", cancelar = "Cancelar", peligro = false }) {
  return new Promise(resolve => {
    let resuelto = false;
    abrirOverlay({
      tipo: "dialog",
      contenido: () => `<h2>${esc(titulo)}</h2><p style="color:var(--grey-ink)">${esc(texto)}</p>`,
      pie: `<button class="btn btn--text tap" data-action="ov-cerrar">${esc(cancelar)}</button><button class="btn ${peligro ? "btn--danger" : "btn--primary"} tap" data-action="ok" autofocus>${esc(ok)}</button>`,
      acciones: { ok: () => { resuelto = true; atras(() => resolve(true)); } },
      alCerrar: () => { if (!resuelto) resolve(false); },
    });
  });
}

/* Si la app se abre como artefacto publicado en Claude, las descargas pasan por el visor
   (capacidad "downloads"). Fuera de Claude window.claude no existe y se usa un enlace normal. */
let descargasClaude = null;
try {
  if (window.claude && typeof window.claude.use === "function") {
    window.claude.use("downloads").then(d => { descargasClaude = d || null; }).catch(() => { descargasClaude = null; });
  }
} catch (e) { descargasClaude = null; }
const NOMBRE_EXPORT = () => `gayolas-datos-${hoyMadrid()}.json`;
const textoExport = () => JSON.stringify({ app: "liga-municipal-chamartin-gayolas", version: 1, exportado: new Date().toISOString(), datos });
function puedeCompartirArchivo(nombre = "prueba.json", tipo = "application/json") {
  try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [new File(["{}"], nombre, { type: tipo })] })); }
  catch (e) { return false; }
}

/** Exportar: compartir el archivo (WhatsApp…), descargarlo o copiar el texto.
 *  Copiar funciona incluso en visores que bloquean descargas y el menú de compartir. */
function abrirExportar() {
  const compartir = puedeCompartirArchivo();
  abrirOverlay({
    tipo: "sheet", titulo: "Exportar datos",
    contenido: () => `<p class="nota">Elige cómo sacar los datos de este móvil. En el otro, usa Ajustes › Importar datos.</p>
      <div class="lista-acc">
        ${compartir ? `<button class="tap" data-action="exp-compartir">${ic("upload")}<span><strong>Compartir archivo</strong><small>Envía el .json por WhatsApp, correo…</small></span></button>` : ""}
        <button class="tap" data-action="exp-copiar">${ic("copy")}<span><strong>Copiar datos</strong><small>Copia el texto para pegarlo en WhatsApp; funciona en cualquier visor</small></span></button>
        <button class="tap" data-action="exp-descargar">${ic("download")}<span><strong>Descargar archivo .json</strong><small>Algunos visores no permiten descargas; si no aparece, usa «Copiar datos»</small></span></button></div>`,
    acciones: {
      "exp-compartir": async () => {
        try {
          const f = new File([textoExport()], NOMBRE_EXPORT(), { type: "application/json" });
          await navigator.share({ files: [f], title: "Datos Gayolas" });
          cerrarTodo(() => avisar("Datos compartidos"));
        } catch (e) { if (!e || e.name !== "AbortError") avisar("No se ha podido compartir: usa «Copiar datos»"); }
      },
      "exp-copiar": async () => {
        const t = textoExport();
        if (await copiarTexto(t)) { cerrarTodo(() => avisar("Datos copiados: pégalos en WhatsApp para pasarlos al otro móvil")); return; }
        abrirOverlay({ tipo: "sheet", titulo: "Copiar datos",
          contenido: () => `<p class="nota">No se ha podido copiar automáticamente. Mantén pulsado el texto › Seleccionar todo › Copiar.</p><textarea class="input" readonly>${esc(t)}</textarea>` });
      },
      "exp-descargar": async () => {
        const json = JSON.stringify(JSON.parse(textoExport()), null, 2);
        if (descargasClaude) {   // publicada como artefacto de Claude: el visor gestiona la descarga
          try {
            const r = await descargasClaude.save({ filename: NOMBRE_EXPORT(), data: json });
            if (r && r.status === "saved") cerrarTodo(() => avisar("Archivo guardado"));
          } catch (e) {
            const c = e && e.code;
            if (c === "declined") return;
            if (c === "rate_limited") { avisar("Espera un momento y vuelve a intentarlo"); return; }
            avisar("Este visor no puede guardar archivos: usa «Copiar datos»");
          }
          return;
        }
        try {
          const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
          const a = document.createElement("a");
          a.href = url; a.download = NOMBRE_EXPORT();
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          cerrarTodo(() => avisar("Descarga iniciada. Si no aparece, usa «Copiar datos»"));
        } catch (e) { avisar("No se ha podido descargar: usa «Copiar datos»"); }
      },
    },
  });
}

/** Importar: elegir un archivo .json o pegar el texto copiado desde otro móvil. */
function abrirImportar() {
  const b = { texto: "" };
  abrirOverlay({
    tipo: "sheet", titulo: "Importar datos",
    contenido: () => `<div class="lista-acc"><button class="tap" data-action="importar-archivo">${ic("upload")}<span><strong>Elegir archivo .json</strong><small>El que exportaste o te enviaron</small></span></button></div>
      <label class="campo">O pega aquí los datos copiados<textarea class="input" data-k="texto" placeholder="Pega el texto que empieza por {&quot;app&quot;:&quot;liga-municipal-chamartin-gayolas&quot;…" autocomplete="off">${esc(b.texto)}</textarea></label>
      <button class="btn btn--primary btn--block tap" data-action="importar-texto">${ic("check")} Importar datos pegados</button>`,
    acciones: { "importar-texto": () => { if (!b.texto.trim()) { avisar("Pega primero los datos copiados"); return; } importarTexto(b.texto); } },
    alEntrada: el => { if (el.dataset.k) b[el.dataset.k] = el.value; },
  });
}

async function importarArchivo(file) {
  let texto;
  try { texto = await file.text(); } catch (e) { avisar("No se puede leer el archivo"); return; }
  importarTexto(texto);
}
async function importarTexto(texto) {
  let nuevos;
  try { nuevos = normalizarDatos(JSON.parse(texto)); }
  catch (e) { avisar("Datos no válidos: " + (e && e.message && !/JSON|token|position/i.test(e.message) ? e.message : "el texto no es una exportación de la app")); return; }
  const ok = await confirmar({ titulo: "Importar datos", texto: `Se sustituirán los datos de este móvil por los importados (${nuevos.partidos.length} partidos, ${nuevos.jugadores.length} jugadores).`, ok: "Importar" });
  if (!ok) return;
  datos = nuevos;
  // Lo importado pasa a ser la base de este móvil: un archivo posterior lo sustituirá sin preguntar.
  almacen = { base: [FECHA_ARCHIVO, nuevos.actualizado].filter(Boolean).sort().pop() || null, cambios: false, baseWeb: webDePartidos(nuevos.partidos) };
  ui.fichaId = null;
  const mensajes = aplicarCambios("Datos importados", true);
  cerrarTodo(() => mensajes.forEach(avisar));
}

async function restablecer() {
  const ok = await confirmar({ titulo: "Restablecer datos originales", texto: "Se borrarán los resultados, fichas, jugadores y ajustes guardados en este móvil y se volverá a los datos que trae este archivo. No se puede deshacer.", ok: "Restablecer", peligro: true });
  if (!ok) return;
  datos = datosDelArchivo();
  almacen = { base: FECHA_ARCHIVO, cambios: false, baseWeb: webDePartidos(datos.partidos) };
  ui.fichaId = null;
  const mensajes = aplicarCambios("Datos originales restablecidos", true);
  cerrarTodo(() => mensajes.forEach(avisar));
}

/** Ajustes › Equipos: editar nombre y abreviatura de cada equipo. */
function abrirEquipos() {
  // Todos los grupos: el de Gayolas primero y luego los otros, cada uno con su título
  const ligas = [{ ...GRUPO_PROPIO, nombre: GRUPO_PROPIO.nombre + " (Gayolas)", equipos: datos.equipos }, ...datos.grupos];
  const b = ligas.flatMap(g => g.equipos.map(e => ({ id: e.id, g: g.id, nombre: e.nombre, abrev: e.abrev, aliasWeb: e.aliasWeb || [] })));
  let error = "", ver = "";   // ver: id del grupo que se muestra ("" = todos)
  const o = abrirOverlay({
    tipo: "sheet", titulo: "Equipos",
    contenido: () => `<p class="nota">El nombre se usa en toda la app; la abreviatura (2 a 4 letras) en la vista cruzada y los resúmenes. Cada equipo aparece bajo su grupo.</p>
      <label class="campo">Grupo<select class="select" data-k="ver">
        <option value="">Todos los grupos</option>${ligas.map(g => `<option value="${g.id}" ${ver === g.id ? "selected" : ""}>${esc(g.nombre)}</option>`).join("")}</select></label>
      ${ligas.filter(g => !ver || g.id === ver).map(g => `<section class="eq-grupo" aria-label="${esc(g.nombre)}">
        <h3 class="eq-grupo__t">${ic("users", "ic--s")} ${esc(g.nombre)} <small>${plural(g.equipos.length, "equipo", "equipos")}</small></h3>
        <div class="eq-edit">${b.map((e, i) => e.g !== g.id ? "" : `<div class="eq-edit__fila ${e.id === EQUIPO_PROPIO ? "es-gay" : ""}">
          <label class="campo">Nombre<input class="input" type="text" data-k="nombre" data-i="${i}" value="${esc(e.nombre)}" maxlength="40" autocomplete="off"></label>
          <label class="campo eq-edit__abrev">Abrev.<input class="input" type="text" data-k="abrev" data-i="${i}" value="${esc(e.abrev)}" maxlength="4" autocomplete="off" autocapitalize="characters"></label>
          ${e.aliasWeb.length ? `<small class="eq-edit__web">En la web: ${esc(e.aliasWeb.join(" · "))}</small>` : ""}</div>`).join("")}</div></section>`).join("")}
      <p class="error" role="alert">${esc(error)}</p>`,
    pie: `<button class="btn btn--text tap" data-action="ov-cerrar">Cancelar</button><button class="btn btn--primary tap" data-action="guardar">${ic("check")} Guardar</button>`,
    acciones: {
      guardar: () => {
        const limpio = b.map(e => ({ ...e, nombre: e.nombre.trim().replace(/\s+/g, " "), abrev: e.abrev.trim().toUpperCase() }));
        // Nombres y abreviaturas: sin repetir dentro de cada grupo
        const repetido = k => limpio.find((e, i) => limpio.findIndex(x => x.g === e.g && x[k].toLocaleLowerCase("es") === e[k].toLocaleLowerCase("es")) !== i);
        const nombreGrupo = e => ligas.find(g => g.id === e.g).nombre;
        if (limpio.some(e => !e.nombre)) error = "Ningún equipo puede quedar sin nombre.";
        else if (limpio.some(e => !/^[A-Z0-9ÁÉÍÓÚÑÜ-]{2,4}$/.test(e.abrev))) error = "Las abreviaturas deben tener de 2 a 4 letras o números.";
        else if (repetido("nombre")) error = `Hay dos equipos llamados «${repetido("nombre").nombre}» en ${nombreGrupo(repetido("nombre"))}.`;
        else if (repetido("abrev")) error = `La abreviatura ${repetido("abrev").abrev} está repetida en ${nombreGrupo(repetido("abrev"))}.`;
        else error = "";
        if (error) {
          const malo = limpio.find(e => !e.nombre || !/^[A-Z0-9ÁÉÍÓÚÑÜ-]{2,4}$/.test(e.abrev)) || repetido("nombre") || repetido("abrev");
          if (malo && ver && malo.g !== ver) ver = "";   // que se vea el equipo con el problema
          o.pintar(); return;
        }
        limpio.forEach(e => { const eq = equipoPorId(e.id); if (eq) { eq.nombre = e.nombre; eq.abrev = e.abrev; } });
        const mensajes = aplicarCambios("Equipos actualizados");
        atras(() => mensajes.forEach(avisar));
      },
    },
    alEntrada: el => {
      if (el.dataset.k === "ver") { if (el.tagName === "SELECT") { ver = el.value; o.pintar(); o.cuerpo.scrollTop = 0; } return; }
      if (el.dataset.k) b[Number(el.dataset.i)][el.dataset.k] = el.value;
    },
  });
}

/** Ajustes › Campos: nombre (el que usan los partidos) y abreviatura (calendario). */
function abrirCampos() {
  const usos = nombre => todosLosPartidos().filter(p => p.campo === nombre).length;
  const b = datos.campos.map(c => ({ orig: c.nombre, nombre: c.nombre, abrev: c.abrev, aliasWeb: c.aliasWeb || [], usos: usos(c.nombre) }));
  let error = "";
  const o = abrirOverlay({
    tipo: "sheet", titulo: "Campos",
    contenido: () => `<p class="nota">El nombre se usa en los partidos; la abreviatura (2 a 4 letras) en el calendario. Si cambias un nombre, se cambia en todos sus partidos.</p>
      <div class="eq-edit">${b.map((c, i) => `<div class="eq-edit__fila campo-edit__fila">
        <label class="campo">Nombre<input class="input" type="text" data-k="nombre" data-i="${i}" value="${esc(c.nombre)}" maxlength="40" autocomplete="off" placeholder="Nombre del campo"></label>
        <label class="campo eq-edit__abrev">Abrev.<input class="input" type="text" data-k="abrev" data-i="${i}" value="${esc(c.abrev)}" maxlength="4" autocomplete="off" autocapitalize="characters"></label>
        ${c.usos ? `<span class="campo-edit__usos">${plural(c.usos, "partido", "partidos")}</span>`
          : `<button class="icon-btn tap campo-edit__borrar" data-action="campo-borrar" data-i="${i}" aria-label="Borrar ${esc(c.nombre || "campo nuevo")}">${ic("trash")}</button>`}
        ${c.aliasWeb.length ? `<small class="eq-edit__web">En la web: ${esc(c.aliasWeb.join(" · "))}</small>` : ""}</div>`).join("")}</div>
      <button class="btn btn--tonal btn--block tap" data-action="campo-nuevo" style="margin-top:10px">${ic("plus")} Añadir campo</button>
      <p class="nota">Solo se puede borrar un campo que no tenga partidos.</p>
      <p class="error" role="alert">${esc(error)}</p>`,
    pie: `<button class="btn btn--text tap" data-action="ov-cerrar">Cancelar</button><button class="btn btn--primary tap" data-action="guardar">${ic("check")} Guardar</button>`,
    acciones: {
      "campo-nuevo": () => {
        b.push({ orig: null, nombre: "", abrev: "", aliasWeb: [], usos: 0 }); error = ""; o.pintar();
        const ins = o.el.querySelectorAll('input[data-k="nombre"]');
        if (ins.length) { ins[ins.length - 1].focus(); ins[ins.length - 1].scrollIntoView({ block: "center" }); }
      },
      "campo-borrar": el => { b.splice(Number(el.dataset.i), 1); error = ""; o.pintar(); },
      guardar: () => {
        const limpio = b.map(c => ({ ...c, nombre: c.nombre.trim().replace(/\s+/g, " "), abrev: c.abrev.trim().toUpperCase() }));
        const repetido = k => limpio.find((c, i) => limpio.findIndex(x => x[k].toLocaleLowerCase("es") === c[k].toLocaleLowerCase("es")) !== i);
        if (limpio.some(c => !c.nombre)) error = "Ningún campo puede quedar sin nombre.";
        else if (limpio.some(c => !/^[A-Z0-9ÁÉÍÓÚÑÜ]{2,4}$/.test(c.abrev))) error = "Las abreviaturas deben tener de 2 a 4 letras o números.";
        else if (repetido("nombre")) error = `Hay dos campos llamados «${repetido("nombre").nombre}».`;
        else if (repetido("abrev")) error = `La abreviatura ${repetido("abrev").abrev} está repetida.`;
        else error = "";
        if (error) { o.pintar(); return; }
        const renombres = new Map(limpio.filter(c => c.orig && c.orig !== c.nombre).map(c => [c.orig, c.nombre]));
        todosLosPartidos().forEach(p => { if (renombres.has(p.campo)) p.campo = renombres.get(p.campo); });
        datos.campos = limpio.map(c => ({ nombre: c.nombre, abrev: c.abrev, aliasWeb: c.aliasWeb || [] }));
        const mensajes = aplicarCambios("Campos actualizados");
        atras(() => mensajes.forEach(avisar));
      },
    },
    alEntrada: el => { if (el.dataset.k) b[Number(el.dataset.i)][el.dataset.k] = el.value; },
  });
}

/** Ajustes › Ajustes de puntos (sanciones). */
function abrirAjustesPuntos() {
  abrirOverlay({
    tipo: "sheet", titulo: "Ajustes de puntos", refrescable: true,
    contenido: () => `${datos.ajustesPuntos.length
      ? `<ul class="ajustes-lista">${datos.ajustesPuntos.map(a => `<li><span class="pts ${a.puntos < 0 ? "txt-alerta" : ""}">${a.puntos > 0 ? "+" : ""}${a.puntos}</span>
        <span class="txt"><b>${esc(nombreEq(a.equipo))}</b><small>${esc(a.motivo || "Sin motivo")}</small></span>
        <button class="icon-btn tap" data-action="ajuste-borrar" data-id="${a.id}" aria-label="Borrar ajuste de ${esc(nombreEq(a.equipo))}">${ic("trash")}</button></li>`).join("")}</ul>`
      : `<p class="nota">No hay ajustes de puntos. Sirven para sanciones del comité o puntos que haya que sumar o restar a un equipo.</p>`}
      <button class="btn btn--tonal btn--block tap" data-action="ajuste-nuevo">${ic("plus")} Añadir ajuste</button>`,
  });
}

function abrirAjusteNuevo() {
  const b = { equipo: "", signo: -1, puntos: "", motivo: "", error: "" };
  const eqs = [...datos.equipos].sort((x, y) => x.nombre.localeCompare(y.nombre, "es", { sensitivity: "base" }));
  const o = abrirOverlay({
    tipo: "sheet", titulo: "Nuevo ajuste de puntos",
    contenido: () => `<label class="campo">Equipo<select class="select" data-k="equipo"><option value="">Elige un equipo</option>${eqs.map(e => `<option value="${e.id}" ${b.equipo === e.id ? "selected" : ""}>${esc(e.nombre)}</option>`).join("")}</select></label>
      <div class="campo">Tipo<div class="seg seg--full" role="group"><button class="${b.signo < 0 ? "on" : ""} min48" data-action="signo" data-v="-1" aria-pressed="${b.signo < 0}">Restar puntos</button><button class="${b.signo > 0 ? "on" : ""} min48" data-action="signo" data-v="1" aria-pressed="${b.signo > 0}">Sumar puntos</button></div></div>
      <label class="campo">Puntos<input class="input" type="number" inputmode="numeric" min="1" max="99" data-k="puntos" value="${esc(b.puntos)}"></label>
      <label class="campo">Motivo<input class="input" type="text" data-k="motivo" value="${esc(b.motivo)}" placeholder="Ej.: sanción del comité"></label>
      <p class="error" role="alert">${esc(b.error)}</p>`,
    pie: `<button class="btn btn--text tap" data-action="ov-cerrar">Cancelar</button><button class="btn btn--primary tap" data-action="guardar">${ic("check")} Guardar</button>`,
    acciones: {
      signo: el => { b.signo = Number(el.dataset.v); o.pintar(); },
      guardar: () => {
        const n = entero(b.puntos);
        if (!b.equipo) { b.error = "Elige un equipo."; return o.pintar(); }
        if (n === null || n <= 0) { b.error = "Indica cuántos puntos (número entero mayor que 0)."; return o.pintar(); }
        datos.ajustesPuntos.push({ id: nuevoId("a"), equipo: b.equipo, puntos: n * b.signo, motivo: b.motivo.trim() });
        const mensajes = aplicarCambios("Clasificación actualizada");
        atras(() => mensajes.forEach(avisar));
      },
    },
    alEntrada: el => { if (el.dataset.k) b[el.dataset.k] = el.value; },
  });
}

function abrirJugador(id) {
  const j = id ? jugadorPorId(id) : null;
  const st = (j && estadisticasJugadores().get(j.id)) || { pj: 0, goles: 0, asist: 0, conv: 0, canas: 0, exp: 0, propia: 0 };
  const nPremios = PREMIOS.reduce((n, [k]) => n + (st[k] || 0), 0);
  const tieneDatos = !!(st.pj || st.goles || st.asist || st.conv || st.canas || st.exp || st.propia || nPremios);
  const b = { nombre: j ? j.nombre : "", dorsal: j && Number.isInteger(j.dorsal) ? String(j.dorsal) : "", activo: j ? j.activo : true, error: "" };
  const o = abrirOverlay({
    tipo: "sheet", titulo: j ? "Editar jugador" : "Nuevo jugador",
    contenido: () => `<div class="jug-ed"><label class="campo">Nombre<input class="input" type="text" data-k="nombre" value="${esc(b.nombre)}" maxlength="40" autocomplete="off" autofocus></label>
      <label class="campo jug-ed__dorsal">Dorsal<input class="input" type="text" inputmode="numeric" pattern="[0-9]*" data-k="dorsal" value="${esc(b.dorsal)}" maxlength="2" autocomplete="off" placeholder="–"></label></div>
      <p class="nota">El dorsal (de 0 a 99) sale en una camiseta junto al nombre en Jugadores, la convocatoria y los partidos. Puede quedar vacío.</p>
      ${j ? `<label class="switch"><span>Activo<small class="nota" style="display:block;font-weight:400">Los inactivos no aparecen en convocatorias ni participantes</small></span><input type="checkbox" data-k="activo" ${b.activo ? "checked" : ""}></label>
        <div class="sec" style="padding:0">${tieneDatos
          ? `<p class="nota">No se puede borrar: tiene datos (${st.pj} PJ, ${st.goles} goles, ${st.asist} asistencias${st.canas ? ", " + st.canas + " cañas" : ""}${st.exp ? ", " + plural(st.exp, "expulsión", "expulsiones") : ""}${nPremios ? ", " + plural(nPremios, "destacado", "destacados") : ""}${st.conv ? ", convocatorias" : ""}). Desactívalo para ocultarlo y conservar el histórico.</p>`
          : `<button class="btn btn--outline tap" data-action="borrar" style="color:var(--alert)">${ic("trash")} Borrar jugador</button>`}</div>` : ""}
      <p class="error" role="alert">${esc(b.error)}</p>`,
    pie: `<button class="btn btn--text tap" data-action="ov-cerrar">Cancelar</button><button class="btn btn--primary tap" data-action="guardar">${ic("check")} Guardar</button>`,
    acciones: {
      guardar: () => {
        const nombre = b.nombre.trim().replace(/\s+/g, " ");
        if (!nombre) { b.error = "Escribe un nombre."; return o.pintar(); }
        if (datos.jugadores.some(x => x !== j && x.nombre.toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es"))) { b.error = "Ya hay un jugador con ese nombre."; return o.pintar(); }
        // Dorsal: vacío o un número de 0 a 99, sin repetir entre los jugadores activos
        const txt = String(b.dorsal).trim();
        if (txt && !/^\d{1,2}$/.test(txt)) { b.error = "El dorsal tiene que ser un número de 0 a 99."; return o.pintar(); }
        const dorsal = txt ? Number(txt) : null;
        const otro = dorsal === null ? null : datos.jugadores.find(x => x !== j && x.activo && x.dorsal === dorsal);
        if (otro && (j ? b.activo : true)) { b.error = `El dorsal ${dorsal} ya lo tiene ${otro.nombre}.`; return o.pintar(); }
        if (j) { j.nombre = nombre; j.activo = b.activo; j.dorsal = dorsal; }
        else datos.jugadores.push({ id: nuevoId("p"), nombre, activo: true, dorsal });
        guardar(); render(); refrescarOverlays();
        atras(() => avisar(j ? "Jugador actualizado" : `${nombre} añadido a la plantilla`));
      },
      borrar: async () => {
        const ok = await confirmar({ titulo: "Borrar jugador", texto: `¿Borrar a ${j.nombre}? No tiene datos, así que no se pierde ningún histórico.`, ok: "Borrar", peligro: true });
        if (!ok) return;
        datos.jugadores = datos.jugadores.filter(x => x !== j);
        Object.values(datos.detalleGayolas).forEach(d => { if (d.convocatoria) delete d.convocatoria[j.id]; });
        guardar(); render();
        cerrarTodo(() => avisar("Jugador borrado"));
      },
    },
    alEntrada: el => { const k = el.dataset.k; if (!k) return; b[k] = el.type === "checkbox" ? el.checked : el.value; },
  });
}

async function copiarTexto(t) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(t); return true; } } catch (e) { /* se prueba el método alternativo */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.top = "0"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

