
/* =====================================================================
   7. ACTUALIZAR DESDE LA WEB DEL AYUNTAMIENTO
   Lee la página «Consultar encuentros» de deportesweb.madrid.es guardada desde el navegador
   (.mht / .mhtml o .html) y pone al día resultados, fechas, horas, aplazamientos y campos.
   No toca nada propio de Gayolas: goles, asistencias, convocatoria, cañas, expulsiones…
   Los nombres de equipos y campos pueden ser distintos en la app: se reconocen por sus
   «nombres en la web» (aliasWeb) y, si alguno no se reconoce, se pregunta una vez y se recuerda.
   ===================================================================== */

/** Clave para comparar nombres: sin acentos, en minúsculas y solo letras y números. */
const claveNombre = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const CAMPO_NUEVO = "__nuevo__";

function decodificarBytes(bytes, charset) {
  try { return new TextDecoder(charset || "utf-8").decode(bytes); } catch (e) { return new TextDecoder("utf-8").decode(bytes); }
}

/** HTML de una página guardada: .mht/.mhtml (MIME, binario, quoted-printable o base64) o .html normal. */
function htmlDePaginaGuardada(buf) {
  const texto = decodificarBytes(new Uint8Array(buf), "utf-8");
  const cab = texto.slice(0, 5000);
  const mb = /boundary="?([^";\r\n]+)"?/i.exec(cab);
  if (!/multipart\//i.test(cab) || !mb) return texto;
  for (const parte of texto.split("--" + mb[1])) {
    const corte = parte.search(/\r?\n\r?\n/);
    if (corte < 0) continue;
    const cabeceras = parte.slice(0, corte);
    if (!/content-type:\s*text\/html/i.test(cabeceras)) continue;
    const cuerpo = parte.slice(corte).replace(/^\r?\n\r?\n/, "");
    const cod = ((/content-transfer-encoding:\s*([\w-]+)/i.exec(cabeceras) || [])[1] || "").toLowerCase();
    const charset = (/charset="?([\w-]+)/i.exec(cabeceras) || [])[1] || "utf-8";
    if (cod === "quoted-printable") {
      const s = cuerpo.replace(/=\r?\n/g, ""), bytes = [];
      for (let i = 0; i < s.length; i++) {
        const hex = s.substr(i + 1, 2);
        if (s[i] === "=" && /^[0-9A-F]{2}$/i.test(hex)) { bytes.push(parseInt(hex, 16)); i += 2; }
        else bytes.push(s.charCodeAt(i) & 0xff);
      }
      return decodificarBytes(new Uint8Array(bytes), charset);
    }
    if (cod === "base64") {
      const bin = atob(cuerpo.replace(/[^A-Za-z0-9+/=]/g, ""));
      return decodificarBytes(Uint8Array.from(bin, c => c.charCodeAt(0)), charset);
    }
    return cuerpo;   // binary / 8bit: ya viene en el texto
  }
  return texto;
}

/** Encuentros de la página: una tabla por jornada («Jornada N») y una fila por partido.
 *  Columnas: nº · local · visitante · goles local · «-» · goles visitante · fecha · hora · campo · observaciones… */
function encuentrosDeHtml(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const lista = [];
  doc.querySelectorAll("table").forEach(tabla => {
    const th = tabla.querySelector("th");
    const mj = th && /jornada\s+(\d+)/i.exec(th.textContent);
    if (!mj) return;
    tabla.querySelectorAll("tbody tr").forEach(tr => {
      const c = [...tr.children].map(td => td.textContent.replace(/\s+/g, " ").trim());
      const fm = c.length >= 9 && /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(c[6]);
      if (!fm || !c[1] || !c[2]) return;
      const hm = /^(\d{1,2}):(\d{2})$/.exec(c[7]);
      const num = s => /^\d+$/.test(s) ? Number(s) : null;
      lista.push({
        jornada: Number(mj[1]), local: c[1], visitante: c[2], gl: num(c[3]), gv: num(c[5]),
        descansa: /descansa/i.test(c[1]) || /descansa/i.test(c[2]),   // fila «** DESCANSA **» (grupos con equipos impares)
        fecha: `${fm[3]}-${fm[2].padStart(2, "0")}-${fm[1].padStart(2, "0")}` + (hm ? `T${hm[1].padStart(2, "0")}:${hm[2]}` : ""),
        campo: c[8], nota: c.slice(9).filter(Boolean).join(" · "),
      });
    });
  });
  return lista;
}

/** Calendario de la Federación (rffm.es): «JORNADA N», «N (dd-mm-aaaa)» y, por partido, local, resultado («3 - 1» o «-»), «VER ACTA» y visitante.
 *  No trae hora ni campo: la fecha es la de la jornada. */
function encuentrosRffm(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style, noscript").forEach(n => n.remove());
  const lineas = [];
  const recorrer = n => n.nodeType === 3 ? (n.textContent.trim() && lineas.push(n.textContent.replace(/\s+/g, " ").trim())) : n.childNodes.forEach(recorrer);
  if (doc.body) recorrer(doc.body);
  const lista = [];
  let j = null, fecha = null;
  for (let i = 0; i < lineas.length; i++) {
    const mj = /^JORNADA (\d+)$/i.exec(lineas[i]);
    if (mj) {
      const mf = /^\d+ \((\d{2})-(\d{2})-(\d{4})\)$/.exec(lineas[i + 1] || "");
      j = Number(mj[1]); fecha = mf ? `${mf[3]}-${mf[2]}-${mf[1]}` : null; if (mf) i++;
      continue;
    }
    const mr = /^(?:(\d+) - (\d+)|-)$/.exec(lineas[i + 1] || "");
    if (j && fecha && mr && /^ver acta$/i.test(lineas[i + 2] || "") && lineas[i + 3]) {
      lista.push({ jornada: j, local: lineas[i], visitante: lineas[i + 3], gl: mr[1] !== undefined ? Number(mr[1]) : null, gv: mr[2] !== undefined ? Number(mr[2]) : null,
        descansa: false, fecha, campo: "", nota: "" });
      i += 3;
    }
  }
  return lista;
}

/** Equipo o campo de la app que corresponde a un nombre de la web (por sus nombres en la web, nombre o abreviatura). */
function equipoDeNombreWeb(nombre, equipos = datos.equipos) {
  const k = claveNombre(nombre);
  return equipos.find(e => (e.aliasWeb || []).some(a => claveNombre(a) === k))
    || equipos.find(e => claveNombre(e.nombre) === k) || equipos.find(e => claveNombre(e.abrev) === k) || null;
}
/** Ligas que se pueden actualizar: la de Gayolas y los otros grupos. */
const ligasWeb = () => [ligaPropia(), ...datos.grupos.map(ligaGrupo)];
/** Grupo de la página: el que tiene más equipos que coinciden con los de la web. */
function ligaDeWeb(web) {
  const nombres = [...new Set(web.filter(w => !w.descansa).flatMap(w => [w.local, w.visitante]))];
  let mejor = ligasWeb()[0], max = -1;
  ligasWeb().forEach(L => { const n = nombres.filter(x => equipoDeNombreWeb(x, L.equipos)).length; if (n > max) { max = n; mejor = L; } });
  return mejor;
}
function campoDeNombreWeb(nombre) {
  const k = claveNombre(nombre);
  return datos.campos.find(c => (c.aliasWeb || []).some(a => claveNombre(a) === k))
    || datos.campos.find(c => claveNombre(c.nombre) === k) || datos.campos.find(c => claveNombre(c.abrev) === k) || null;
}
/** Nombre propuesto para un campo nuevo: lo que va antes de los «:» del nombre de la web. */
function nombreCampoNuevo(web) {
  const base = String(web).split(":")[0].trim() || String(web).trim();
  let n = base, i = 2;
  while (datos.campos.some(c => claveNombre(c.nombre) === claveNombre(n))) n = `${base} ${i++}`;
  return n;
}

/** Compara la web con la app. mapaEq: clave → id de equipo; mapaCampo: clave → nombre de campo o CAMPO_NUEVO.
 *  L: liga (grupo) de la página. Las filas «DESCANSA» dan los descansos de cada jornada. */
function compararConWeb(web, mapaEq, mapaCampo, L = ligaPropia()) {
  const r = { cambios: [], noEncontrados: [], avisos: [], iguales: 0, descansos: {} };
  web.forEach(w => {
    if (w.descansa) {
      const id = mapaEq[claveNombre(/descansa/i.test(w.local) ? w.visitante : w.local)];
      if (id) r.descansos[w.jornada] = id;
      return;
    }
    const l = mapaEq[claveNombre(w.local)], v = mapaEq[claveNombre(w.visitante)];
    const p = L.partidos.find(x => x.jornada === w.jornada && x.local === l && x.visitante === v);
    if (!p) { r.noEncontrados.push(w); return; }
    const titulo = `J${p.jornada} · ${nombreEq(p.local)} – ${nombreEq(p.visitante)}`;
    const nuevo = {}, lineas = [];
    // Fecha y hora (y aplazamientos). «Solicitado aplazamiento» sin «Reprogramado»: aplazado sin fecha nueva.
    const reprog = /reprogram|aplaz/i.test(w.nota);
    const sinFecha = /aplaz/i.test(w.nota) && !/reprogram/i.test(w.nota) && w.gl === null && w.gv === null;
    if (sinFecha) {
      if (p.estado !== "aplazado" || p.fechaReprogramada) { nuevo.estado = "aplazado"; nuevo.fechaReprogramada = null; lineas.push({ t: "fecha", txt: "Aplazado, aún sin fecha nueva" }); }
    } else if (L.diaJornada != null && !w.fecha.includes("T")) { /* Federación: la web solo da el día de la jornada; el día y la hora de cada partido se ponen aparte */ }
    else if (reprog && !p.fechaReprogramada && p.fecha === w.fecha) { /* ya estaba en la nueva fecha */ }
    else if (reprog || p.fechaReprogramada) {
      if (p.fechaReprogramada !== w.fecha) { nuevo.fechaReprogramada = w.fecha; lineas.push({ t: "fecha", txt: `${reprog && !p.fechaReprogramada ? "Aplazado" : "Nueva fecha"}: ${fmtFecha(w.fecha)}${p.fechaReprogramada ? ` (antes ${fmtFecha(p.fechaReprogramada)})` : ""}` }); }
    } else if (p.fecha !== w.fecha) { nuevo.fecha = w.fecha; lineas.push({ t: "fecha", txt: `Fecha: ${fmtFecha(w.fecha)} (antes ${fmtFecha(p.fecha)})` }); }
    // Campo
    const mc = w.campo ? mapaCampo[claveNombre(w.campo)] : "";
    const campo = mc === CAMPO_NUEVO ? nombreCampoNuevo(w.campo) : mc;
    if (campo && campo !== p.campo) { nuevo.campo = campo; lineas.push({ t: "campo", txt: `Campo: ${campo}${p.campo ? ` (antes ${p.campo})` : ""}` }); }
    // Resultado
    const tieneRes = p.golesLocal !== null && p.golesVisitante !== null;
    if (/present|incompar/i.test(w.nota)) {
      // Incomparecencia: no se presentó el equipo con 0 goles (si la web no deja claro cuál, se avisa)
      const noP = w.gl === 0 && w.gv > 0 ? p.local : w.gv === 0 && w.gl > 0 ? p.visitante : null;
      if (!noP) r.avisos.push(`${titulo}: la web indica «${w.nota}». Revísalo a mano.`);
      else if (p.estado !== "incomparecencia" || p.noPresentado !== noP) {
        Object.assign(nuevo, { estado: "incomparecencia", noPresentado: noP, golesLocal: null, golesVisitante: null });
        lineas.push({ t: tieneRes || p.estado === "incomparecencia" ? "corregido" : "resultado", txt: `Incomparecencia de ${nombreEq(noP)}` });
      }
    }
    else if (w.gl !== null && w.gv !== null) {
      if (p.estado === "incomparecencia") r.avisos.push(`${titulo}: en la app es una incomparecencia y la web da ${w.gl}-${w.gv}; no se cambia.`);
      else if (p.golesLocal !== w.gl || p.golesVisitante !== w.gv || p.estado !== "jugado") {
        Object.assign(nuevo, { golesLocal: w.gl, golesVisitante: w.gv, estado: "jugado" });
        lineas.push({ t: tieneRes ? "corregido" : "resultado", txt: `${tieneRes ? "Resultado corregido" : "Resultado"}: ${w.gl}-${w.gv}${tieneRes ? ` (antes ${p.golesLocal}-${p.golesVisitante})` : ""}` });
      }
    } else {
      if (tieneRes && p.estado === "jugado") r.avisos.push(`${titulo}: la web aún no tiene resultado; se mantiene el ${p.golesLocal}-${p.golesVisitante} de la app.`);
      if (reprog && !sinFecha && p.estado === "programado") nuevo.estado = "aplazado";
      if (!reprog && !p.fechaReprogramada && p.estado === "aplazado") { nuevo.estado = "programado"; if (!lineas.length) lineas.push({ t: "fecha", txt: "Ya no figura como aplazado" }); }
    }
    if (lineas.length) r.cambios.push({ p, titulo, nuevo, lineas });
    else r.iguales++;
  });
  return r;
}

/** Ajustes › Avanzado › Actualizar desde la web: instrucciones y elegir el archivo. */
function abrirActualizarWeb() {
  abrirOverlay({
    tipo: "sheet", titulo: "Actualizar desde la web",
    contenido: () => `<p>Pone al día <b>resultados, fechas, horas, aplazados y campos</b> con la página «Consultar encuentros» de la web de Deportes del Ayuntamiento.</p>
      <ol class="pasos">
        <li>Abre en el navegador la página de los encuentros del grupo (el de Gayolas o cualquiera de los otros), con todas las jornadas. Para Federación, el calendario de rffm.es.</li>
        <li>Guárdala: en Chrome del móvil, menú ⋮ › <b>Descargar</b> (⬇); en el ordenador, «Guardar como» › <b>Página web, un solo archivo</b>.</li>
        <li>Elige aquí ese archivo (.mht, .mhtml o .html).</li></ol>
      <div class="lista-acc"><button class="tap" data-action="web-archivo">${ic("upload")}<span><strong>Elegir página guardada</strong><small>El grupo se reconoce por sus equipos. Antes de cambiar nada verás qué se va a actualizar</small></span></button></div>
      <p class="nota">No se tocan los goles, asistencias, convocatorias, cañas ni expulsiones de Gayolas.</p>`,
  });
}

async function leerArchivoWeb(file) {
  let web;
  try {
    const html = htmlDePaginaGuardada(await file.arrayBuffer());
    web = encuentrosDeHtml(html);
    if (!web.length) web = encuentrosRffm(html);   // página del calendario de la Federación
  }
  catch (e) { avisar("No se ha podido leer el archivo"); return; }
  if (!web.length) { avisar("No hay encuentros en ese archivo: guarda la página «Consultar encuentros» o el calendario de la Federación"); return; }
  abrirRevisionWeb(web);
}

/** Revisión: equivalencias de nombres (si hace falta) y lista de cambios antes de aplicarlos. */
function abrirRevisionWeb(web) {
  const nombresEq = new Map(), nombresCampo = new Map();   // clave → nombre tal cual en la web
  const nombreDescansa = w => (/descansa/i.test(w.local) ? w.visitante : w.local);
  web.forEach(w => {
    if (w.descansa) { const n = nombreDescansa(w); nombresEq.set(claveNombre(n), n); return; }
    nombresEq.set(claveNombre(w.local), w.local); nombresEq.set(claveNombre(w.visitante), w.visitante); if (w.campo) nombresCampo.set(claveNombre(w.campo), w.campo);
  });
  const partidosWeb = web.filter(w => !w.descansa);
  let L = ligaDeWeb(web);   // grupo de la página (se puede cambiar)
  let mapaEq = {}, autoEq = new Set(), eqs = [];
  const mapaCampo = {}, autoCampo = new Set();
  const prepararEquipos = () => {
    mapaEq = {}; autoEq = new Set();
    nombresEq.forEach((n, k) => { const e = equipoDeNombreWeb(n, L.equipos); mapaEq[k] = e ? e.id : ""; if (e) autoEq.add(k); });
    eqs = [...L.equipos].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  };
  prepararEquipos();
  nombresCampo.forEach((n, k) => { const c = campoDeNombreWeb(n); mapaCampo[k] = c ? c.nombre : ""; if (c) autoCampo.add(k); });
  let tocado = false;   // equivalencias cambiadas a mano
  const jornadas = [...new Set(web.map(w => w.jornada))].sort((a, b) => a - b);

  const filaEq = k => `<label class="web-map__fila ${mapaEq[k] ? "" : "falta"}"><span>${esc(nombresEq.get(k))}</span>
    <select class="select" data-k="eq" data-w="${esc(k)}" aria-label="Equipo de la app para ${esc(nombresEq.get(k))}">
      <option value="">Elegir equipo…</option>${eqs.map(e => `<option value="${e.id}" ${mapaEq[k] === e.id ? "selected" : ""}>${esc(e.nombre)}</option>`).join("")}</select></label>`;
  const filaCampo = k => `<label class="web-map__fila ${mapaCampo[k] ? "" : "falta"}"><span>${esc(nombresCampo.get(k))}</span>
    <select class="select" data-k="campo" data-w="${esc(k)}" aria-label="Campo de la app para ${esc(nombresCampo.get(k))}">
      <option value="">Elegir campo…</option>${datos.campos.map(c => `<option value="${esc(c.nombre)}" ${mapaCampo[k] === c.nombre ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}
      <option value="${CAMPO_NUEVO}" ${mapaCampo[k] === CAMPO_NUEVO ? "selected" : ""}>Añadir como campo nuevo</option></select></label>`;

  let res = null;
  const pendientes = () => [...nombresEq.keys()].filter(k => !mapaEq[k]).length + [...nombresCampo.keys()].filter(k => !mapaCampo[k]).length;
  const actualizarPie = () => {
    const b = o && $('[data-action="web-aplicar"]', o.el);
    if (!b) return;
    const n = res ? res.cambios.length : 0;
    b.disabled = !!pendientes() || (!n && !tocado);
    b.innerHTML = `${ic("check")} ${n ? `Aplicar ${plural(n, "cambio", "cambios")}` : tocado && !pendientes() ? "Guardar equivalencias" : "Aplicar"}`;
  };
  const o = abrirOverlay({
    tipo: "sheet", titulo: "Actualizar desde la web",
    contenido: () => {
      const faltan = pendientes();
      const desconocidos = [...nombresEq.keys()].filter(k => !autoEq.has(k)).length;
      res = faltan ? null : compararConWeb(web, mapaEq, mapaCampo, L);
      const cuenta = t => res ? res.cambios.reduce((s, c) => s + c.lineas.filter(l => l.t === t).length, 0) : 0;
      const chips = res ? [["resultado", "resultado nuevo", "resultados nuevos"], ["corregido", "resultado corregido", "resultados corregidos"], ["fecha", "cambio de fecha", "cambios de fecha"], ["campo", "cambio de campo", "cambios de campo"]]
        .map(([t, uno, varios]) => cuenta(t) ? `<span class="chip chip--brand">${plural(cuenta(t), uno, varios)}</span>` : "").join("") : "";
      const sinReconocerEq = [...nombresEq.keys()].filter(k => !autoEq.has(k)), sinReconocerCampo = [...nombresCampo.keys()].filter(k => !autoCampo.has(k));
      const reconocidos = [...autoEq].map(filaEq).join("") + [...autoCampo].map(filaCampo).join("");
      setTimeout(actualizarPie);
      return `<label class="campo">Grupo de la página<select class="select" data-k="liga">${ligasWeb().map(x => `<option value="${x.id}" ${x.id === L.id ? "selected" : ""}>${esc(x.nombre)}${x.propio ? " (Gayolas)" : ""}</option>`).join("")}</select></label>
        <p class="nota">La página tiene ${plural(partidosWeb.length, "partido", "partidos")} (jornadas ${jornadas[0]} a ${jornadas[jornadas.length - 1]}).</p>
        ${desconocidos > nombresEq.size / 2 ? `<div class="aviso">${ic("warn")}<span>Casi ningún equipo coincide con los de este grupo: ¿es la página correcta o el grupo elegido?</span></div>` : ""}
        ${sinReconocerEq.length || sinReconocerCampo.length ? `<section class="web-map"><h3 class="sec__title">${ic("question")} Nombres que no reconozco</h3>
          <p class="nota">Indica a qué corresponde cada nombre de la web. Se recordará para la próxima vez.</p>
          ${sinReconocerEq.map(filaEq).join("")}${sinReconocerCampo.map(filaCampo).join("")}</section>` : ""}
        ${faltan ? `<p class="aviso aviso--info">${ic("info")}<span>Elige ${faltan === 1 ? "el que falta" : `los ${faltan} que faltan`} para ver qué se va a actualizar.</span></p>` : `
          <section class="web-res">
            ${res.cambios.length ? `<div class="web-res__chips">${chips}</div>
              <ul class="web-cambios">${res.cambios.map(c => `<li><b>${esc(c.titulo)}</b>${c.lineas.map(l => `<span class="web-cambios__l web-cambios__l--${l.t}">${ic(l.t === "campo" ? "pin" : l.t === "fecha" ? "clock" : "ball", "ic--xs")} ${esc(l.txt)}</span>`).join("")}</li>`).join("")}</ul>`
              : `<p class="aviso aviso--info">${ic("check")}<span>Todo coincide con la web: no hay nada que actualizar.</span></p>`}
            ${res.iguales && res.cambios.length ? `<p class="nota">${plural(res.iguales, "partido ya estaba al día", "partidos ya estaban al día")}.</p>` : ""}
            ${res.avisos.length ? `<div class="aviso">${ic("warn")}<span>${res.avisos.map(esc).join("<br>")}</span></div>` : ""}
            ${res.noEncontrados.length ? `<div class="aviso">${ic("warn")}<span>No encuentro en la app ${plural(res.noEncontrados.length, "partido", "partidos")}: ${res.noEncontrados.slice(0, 6).map(w => esc(`J${w.jornada} ${w.local} – ${w.visitante}`)).join(", ")}${res.noEncontrados.length > 6 ? "…" : ""}</span></div>` : ""}
          </section>`}
        ${reconocidos ? `<details class="web-eq"><summary>Equivalencias de nombres (${autoEq.size + autoCampo.size})</summary><div class="web-map">${reconocidos}</div></details>` : ""}
        <p class="nota">No se tocan los goles, asistencias, convocatorias, cañas ni expulsiones de Gayolas.</p>`;
    },
    pie: `<button class="btn btn--text tap" data-action="ov-cerrar">Cancelar</button><button class="btn btn--primary tap" data-action="web-aplicar" disabled>${ic("check")} Aplicar</button>`,
    acciones: {
      "web-aplicar": () => {
        if (pendientes()) return;
        const r = res || compararConWeb(web, mapaEq, mapaCampo, L);
        // 1. Equivalencias: cada nombre de la web queda asociado a su equipo o campo (y solo a ese) dentro del grupo
        nombresEq.forEach((n, k) => {
          L.equipos.forEach(e => { e.aliasWeb = (e.aliasWeb || []).filter(a => claveNombre(a) !== k); });
          const e = L.equipos.find(x => x.id === mapaEq[k]);
          if (e) e.aliasWeb.push(n);
        });
        nombresCampo.forEach((n, k) => {
          datos.campos.forEach(c => { c.aliasWeb = (c.aliasWeb || []).filter(a => claveNombre(a) !== k); });
          if (mapaCampo[k] === CAMPO_NUEVO) {
            const nombre = nombreCampoNuevo(n);
            let abrev = abrevCampoAuto(nombre), i = 2;
            while (datos.campos.some(c => c.abrev === abrev)) abrev = (abrevCampoAuto(nombre).slice(0, 3) + i++).slice(0, 4);
            datos.campos.push({ nombre, abrev, aliasWeb: [n] });
          } else {
            const c = datos.campos.find(x => x.nombre === mapaCampo[k]);
            if (c) c.aliasWeb.push(n);
          }
        });
        // 2. Partidos (y descansos de los grupos con un número impar de equipos)
        r.cambios.forEach(c => Object.assign(c.p, c.nuevo));
        const g = grupoPorId(L.id);
        if (g && Object.keys(r.descansos).length) g.descansos = { ...g.descansos, ...r.descansos };
        const n = r.cambios.length;
        const mensajes = aplicarCambios(n ? `${plural(n, "partido actualizado", "partidos actualizados")} desde la web` : "Equivalencias guardadas");
        cerrarTodo(() => mensajes.forEach(avisar));
      },
    },
    alEntrada: el => {
      if (el.dataset.k === "liga" && el.tagName === "SELECT") {
        if (el.value === L.id) return;
        L = ligasWeb().find(x => x.id === el.value) || L; prepararEquipos(); tocado = false; o.pintar(); return;
      }
      const k = el.dataset.w;
      if (!k || el.tagName !== "SELECT") return;
      if (el.dataset.k === "eq") mapaEq[k] = el.value; else mapaCampo[k] = el.value;
      tocado = true;
      o.pintar();
    },
  });
  actualizarPie();
}
