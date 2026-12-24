/* =====================================================================
   9 ter. GOLES DE UN PARTIDO DE GAYOLAS (edición)
   Los goles salen solos del resultado: tantas filas como goles diga el marcador, con lo que ya estuviera apuntado.
   No se guarda nada hasta que se toca algo. El orden se cambia arrastrando; el descanso es una fila más.
   ===================================================================== */
const golVacio = g => g.goleador === "desconocido" && (g.equipo !== "gay" || g.asistente === "desconocido") && !Number.isInteger(g.minuto);
const conDescanso = goles => goles.length > 0 && goles.every(g => g.parte === 1 || g.parte === 2);
/** Goles de cada equipo según el marcador (null si aún no hay resultado). */
function golesDelResultado(p) {
  if (situacion(p).tipo !== "jugado") return null;
  const local = p.local === EQUIPO_PROPIO;
  return { gay: local ? p.golesLocal : p.golesVisitante, rival: local ? p.golesVisitante : p.golesLocal };
}
/** Goles para editar: los apuntados y, vacíos, los que falten para llegar al resultado. De los que sobren solo quita los vacíos. */
function golesDeEdicion(p, d) {
  const goles = ordenarGoles(d.goles), r = golesDelResultado(p);
  if (!r) return goles;
  const parte = conDescanso(goles) ? 2 : null, ids = new Set(goles.map(g => g.id));
  ["gay", "rival"].forEach(eq => {
    let n = goles.filter(g => g.equipo === eq).length;
    for (let i = goles.length - 1; i >= 0 && n > r[eq]; i--) if (goles[i].equipo === eq && golVacio(goles[i])) { goles.splice(i, 1); n--; }
    // El id no puede cambiar de un repintado a otro: el gol aún no está guardado
    for (let k = 1; n < r[eq]; k++) if (!ids.has(eq + k)) { goles.push({ id: eq + k, equipo: eq, parte, minuto: null, goleador: "desconocido", asistente: "desconocido" }); n++; }
  });
  return (!d.goles.length && repartirDescanso(p, goles, d.descanso)) || goles;
}
/** Reparte los goles en partes según el marcador al descanso, sin cambiar el orden dentro de cada una (null si no cuadra). */
function repartirDescanso(p, goles, desc) {
  if (!goles.length || !desc || !Number.isInteger(desc.local) || !Number.isInteger(desc.visitante)) return null;
  const local = p.local === EQUIPO_PROPIO, q = { gay: local ? desc.local : desc.visitante, rival: local ? desc.visitante : desc.local };
  if (["gay", "rival"].some(eq => q[eq] < 0 || goles.filter(g => g.equipo === eq).length < q[eq])) return null;
  const con = goles.map(g => ({ ...g, parte: q[g.equipo]-- > 0 ? 1 : 2 }));
  return [...con.filter(g => g.parte === 1), ...con.filter(g => g.parte === 2)];
}
/** Pasa a los datos los goles que se ven al editar (desde aquí ya son del partido) y devuelve su detalle. */
function fijarGoles(p) { const d = detalle(p.id); d.goles = golesDeEdicion(p, d); return d; }
/** Filas de la lista, por orden: los id de los goles y «descanso» en su sitio, si está puesto. */
function filasDeGoles(goles) {
  const l = goles.map(g => g.id);
  if (conDescanso(goles)) l.splice(goles.filter(g => g.parte === 1).length, 0, "descanso");
  return l;
}
/** Guarda un orden nuevo. Lo que queda antes del descanso es de la 1ª parte y lo de después, de la 2ª. */
function guardarOrdenGoles(p, filas) {
  const d = fijarGoles(p), corte = filas.indexOf("descanso"), porId = new Map(d.goles.map(g => [g.id, g]));
  const orden = filas.map((id, i) => { const g = porId.get(id); if (g && corte >= 0) g.parte = i < corte ? 1 : 2; return g; }).filter(Boolean);
  if (orden.length !== d.goles.length) return refrescarOverlays();
  d.goles = orden;
  const queda = ordenarGoles(orden);
  if (queda.some((g, i) => g !== orden[i])) avisar("Esos goles van por su minuto: cámbialo para moverlos");
  d.goles = queda;
  trasEditar();
}
/** Mueve una fila (un gol o el descanso) un puesto arriba (-1) o abajo (1). */
function moverFilaGol(p, id, paso) {
  const filas = filasDeGoles(golesDeEdicion(p, verDetalle(p.id))), i = filas.indexOf(id), j = i + paso;
  if (i < 0 || j < 0 || j >= filas.length) return;
  [filas[i], filas[j]] = [filas[j], filas[i]];
  guardarOrdenGoles(p, filas);
}
/** Tras escribir el marcador al descanso: coloca los goles en su parte, si aún no la tienen. */
function descansoEscrito(p) {
  const d = detalle(p.id);
  if (d.goles.length && !conDescanso(d.goles)) {
    const con = repartirDescanso(p, golesDeEdicion(p, d), d.descanso);
    if (con) { d.goles = con; trasEditar(); return; }
  }
  refrescarOverlays();
}

/** Apartado «Goles» al editar el partido. */
function seccionGolesEd(p, d) {
  const goles = golesDeEdicion(p, d), r = golesDelResultado(p), local = p.local === EQUIPO_PROPIO, rival = rivalDe(p), at = `data-p="${p.id}"`;
  const asa = (id, txt) => `<button class="ge__asa" ${at} data-g="${id}" aria-label="Mover ${txt}: mantener pulsado y arrastrar, o flechas arriba y abajo">${ic("mover")}</button>`;
  let gl = 0, gv = 0, n = 0;
  const filas = filasDeGoles(goles).map(id => {
    if (id === "descanso") return `<li class="ge ge--desc" data-fila="descanso">${asa(id, "el descanso")}<span class="ge__desc">Descanso <b class="ge__marc">${gl}-${gv}</b></span>
      <button class="icon-btn tap" data-action="gol-sin-descanso" ${at} aria-label="Quitar el descanso">${ic("close")}</button></li>`;
    const g = goles.find(x => x.id === id), gay = g.equipo === "gay", q = quienGol(g, rival), falta = gay && g.goleador === "desconocido";
    if (gay === local) gl++; else gv++;
    n++;
    return `<li class="ge ${gay ? "ge--gay" : ""}" data-fila="${esc(id)}" data-lado="${gay === local ? "l" : "v"}">${asa(esc(id), "el gol " + n)}
      <button class="ge__abrir tap" data-action="gol-abrir" ${at} data-g="${esc(id)}"><span class="ge__marc">${gl}-${gv}</span>${ic("ball", "gl-ic" + (q.pp ? " ic--pp" : ""))}
        <span class="ge__txt"><span class="${falta ? "ge__falta" : "ge__q"}">${falta ? "¿Quién marcó?" : esc(q.quien)}</span>${q.extra ? `<small>${esc(q.extra.replace("Asistencia de ", "Asist. "))}</small>` : ""}</span>
        ${Number.isInteger(g.minuto) ? `<span class="gl-min">${g.minuto}'</span>` : ""}${ic("chev-r", "ge__chev")}</button></li>`;
  });
  const nGay = goles.filter(g => g.equipo === "gay").length, sobran = r && (nGay > r.gay || goles.length - nGay > r.rival);
  const nuevo = (v, t, c) => `<button class="btn ${c} tap" data-action="gol-nuevo" ${at} data-v="${v}">${ic("plus")} ${t}</button>`;
  const pie = [];
  if (goles.length > 1 && !conDescanso(goles)) pie.push(`<button class="btn btn--outline tap" data-action="gol-descanso" ${at}>${ic("clock")} Poner el descanso</button>`);
  if (!r) pie.push(nuevo("gay", "Gol de Gayolas", "btn--tonal"), nuevo("rival", "Gol del rival", "btn--outline"));
  return `<section class="card sec"><h3 class="sec__title">${ic("ball")} Goles <small>(${goles.length})</small></h3>
    ${sobran ? `<div class="aviso">${ic("warn")}<span>Hay más goles apuntados que en el resultado (${p.golesLocal}-${p.golesVisitante}). Toca el que sobre y pulsa «Quitar gol».</span></div>` : ""}
    <p class="nota">${goles.length ? `${r ? "Salen solos del resultado. " : ""}Toca un gol para decir quién marcó. Para cambiar el orden, mantén pulsado ${ic("mover", "ic--s")} y arrastra.`
      : r ? "Partido sin goles." : "Al poner el resultado, los goles salen aquí solos."}</p>
    ${goles.length ? `<ol class="ge-lista" ${at}>${filas.join("")}</ol>` : ""}
    ${pie.length ? `<div class="botonera">${pie.join("")}</div>` : ""}</section>`;
}

/** Hoja de un gol: quién marcó, quién asistió, el minuto y su sitio en el orden. «Siguiente» pasa al siguiente gol de Gayolas. */
function abrirGol(pid, gid) {
  const p = partidoPorId(pid);
  if (!p) return;
  const st = { g: gid, todos: false }, rival = rivalDe(p), local = p.local === EQUIPO_PROPIO;
  const lista = () => golesDeEdicion(p, verDetalle(p.id));
  const siguiente = () => { const l = lista(); return l.slice(l.findIndex(g => g.id === st.g) + 1).find(g => g.equipo === "gay"); };
  const sobra = g => { const r = golesDelResultado(p); return !r || lista().filter(x => x.equipo === g.equipo).length > r[g.equipo]; };
  const cambiar = f => { const g = fijarGoles(p).goles.find(x => x.id === st.g); if (g) { f(g); trasEditar(); } };
  const o = abrirOverlay({
    tipo: "sheet", titulo: "Gol", refrescable: true,
    contenido: () => {
      const l = lista(), i = l.findIndex(g => g.id === st.g), g = l[i];
      if (!g) return `<p class="nota">Este gol ya no está.</p>`;
      const gay = g.equipo === "gay", hasta = l.slice(0, i + 1), nGay = hasta.filter(x => x.equipo === "gay").length, nRiv = i + 1 - nGay;
      const elegidos = [g.goleador, g.asistente, String(g.goleador).replace(/^pp:/, "")], jugaron = verDetalle(p.id).participantes || [];
      const activos = datos.jugadores.filter(j => j.activo || jugaron.includes(j.id) || elegidos.includes(j.id));
      // Primero, solo los que jugaron; el resto de la plantilla, al pedirlo
      const cortos = jugaron.length ? activos.filter(j => jugaron.includes(j.id) || elegidos.includes(j.id)) : activos;
      const jug = st.todos ? activos : cortos;
      const chip = (accion, v, t, on) => `<button class="chip-btn ${on ? "on" : ""}" data-action="${accion}" data-v="${esc(v)}" aria-pressed="${on}" ${accion === "gol-asis" && v === g.goleador ? "disabled" : ""}>${esc(t)}</button>`;
      const goleador = (v, t) => chip("gol-de", v, t, g.goleador === v), asiste = (v, t) => chip("gol-asis", v, t, g.asistente === v);
      const filas = filasDeGoles(l), k = filas.indexOf(g.id);
      return `<p class="ov-sub"><span class="ge__marc">${local ? nGay : nRiv}-${local ? nRiv : nGay}</span> Gol ${i + 1} de ${l.length} · ${esc(gay ? nombreEq(EQUIPO_PROPIO) : nombreCorto(rival))}${g.parte ? ` · ${g.parte}ª parte` : ""}</p>
        ${gay ? `<section><h3 class="gol-h">¿Quién marcó?</h3><div class="chips-sel chips-gol">${jug.map(j => goleador(j.id, j.nombre)).join("")}${goleador("pp", "En propia del rival")}</div></section>
          <section><h3 class="gol-h">¿Quién dio la asistencia?</h3><div class="chips-sel chips-gol">${jug.map(j => asiste(j.id, j.nombre)).join("")}${asiste("sin", "Sin asistencia")}</div></section>`
          : `<section><h3 class="gol-h">Gol de</h3><div class="chips-sel chips-gol">${goleador("desconocido", "Un jugador rival")}</div></section>
          <section><h3 class="gol-h">En propia puerta de</h3><div class="chips-sel chips-gol">${jug.map(j => goleador("pp:" + j.id, j.nombre)).join("")}${goleador("pp", "No se sabe")}</div></section>`}
        ${cortos.length < activos.length ? `<button class="btn btn--text tap" data-action="gol-todos">${st.todos ? "Ver solo los que jugaron" : "Ver toda la plantilla"}</button>` : ""}
        <div class="gol-mas"><label class="gol-min">Minuto <input class="input input--num" type="number" inputmode="numeric" min="0" max="60" placeholder="–" data-k="minuto" value="${g.minuto != null ? g.minuto : ""}"></label>
          <span class="gol-orden">Orden
            <button class="icon-btn tap" data-action="gol-subir" aria-label="Antes" ${k <= 0 ? "disabled" : ""}>${ic("up")}</button>
            <button class="icon-btn tap" data-action="gol-bajar" aria-label="Después" ${k >= filas.length - 1 ? "disabled" : ""}>${ic("down")}</button></span></div>`;
    },
    pie: () => {
      const g = lista().find(x => x.id === st.g);
      const quitar = !g ? "" : sobra(g) ? `<button class="btn btn--text tap" data-action="gol-quitar">${ic("trash")} Quitar gol</button>`
        : !golVacio(g) ? `<button class="btn btn--text tap" data-action="gol-vaciar">Vaciar</button>` : "";
      return `${quitar}${g && siguiente() ? `<button class="btn btn--outline tap" data-action="ov-cerrar">Listo</button><button class="btn btn--primary tap" data-action="gol-siguiente">Siguiente ${ic("chev-r")}</button>`
        : `<button class="btn btn--primary tap" data-action="ov-cerrar">${ic("check")} Listo</button>`}`;
    },
    acciones: {
      // Tocar otra vez lo elegido lo quita (vuelve a «no se sabe»)
      "gol-de": el => cambiar(g => { g.goleador = g.goleador === el.dataset.v ? "desconocido" : el.dataset.v; if (g.asistente === g.goleador) g.asistente = "desconocido"; }),
      "gol-asis": el => cambiar(g => { g.asistente = g.asistente === el.dataset.v ? "desconocido" : el.dataset.v; }),
      "gol-todos": () => { st.todos = !st.todos; o.pintar(); },
      "gol-subir": () => moverFilaGol(p, st.g, -1),
      "gol-bajar": () => moverFilaGol(p, st.g, 1),
      "gol-vaciar": () => cambiar(g => { g.goleador = "desconocido"; g.asistente = "desconocido"; g.minuto = null; }),
      "gol-quitar": () => { const d = fijarGoles(p); d.goles = d.goles.filter(x => x.id !== st.g); atras(() => { trasEditar(); avisar("Gol quitado"); }); },
      "gol-siguiente": () => { const s = siguiente(); if (s) { st.g = s.id; refrescarOverlays(); o.cuerpo.scrollTop = 0; } },
    },
    alEntrada: el => {
      if (el.dataset.k !== "minuto") return;
      const g = fijarGoles(p).goles.find(x => x.id === st.g), n = entero(el.value);
      if (g) { g.minuto = n !== null && n >= 0 ? n : null; guardarPronto(); }
    },
    alCerrar: () => refrescarOverlays(),   // por si el minuto ha cambiado el orden
  });
}

/* ----- Arrastrar para ordenar: la fila sigue al dedo y son las demás las que se apartan (la que se arrastra no sale de la
   página, o el móvil soltaría el dedo). Los marcadores se van recalculando. ----- */
let arrastreGol = null;
function marcadoresGoles(lista) {
  let l = 0, v = 0;
  [...lista.children].forEach(f => { if (f.dataset.lado === "l") l++; else if (f.dataset.lado === "v") v++; $(".ge__marc", f).textContent = `${l}-${v}`; });
}
function seguirArrastreGol() {
  const a = arrastreGol;
  if (!a) return;
  if (!a.fila.isConnected) { arrastreGol = null; return; }
  // Cerca del borde de arriba o de abajo, la pantalla se desplaza sola
  const c = a.cuerpo.getBoundingClientRect(), zona = 72;
  const v = a.y < c.top + zona ? (a.y - c.top - zona) / 6 : a.y > c.bottom - zona ? (a.y - c.bottom + zona) / 6 : 0;
  if (v && a.movido) a.cuerpo.scrollTop += Math.max(-14, Math.min(14, v));
  const colocar = () => {
    const base = a.fila.offsetTop, min = -base, max = a.lista.scrollHeight - base - a.fila.offsetHeight;
    a.dy = Math.max(min, Math.min(max, a.y + a.cuerpo.scrollTop - a.agarre - base));
  };
  colocar();
  for (let k = a.lista.children.length; k > 0; k--) {
    const arriba = a.fila.offsetTop + a.dy, ant = a.fila.previousElementSibling, sig = a.fila.nextElementSibling;
    if (sig && arriba + a.fila.offsetHeight > sig.offsetTop + sig.offsetHeight / 2) a.lista.insertBefore(sig, a.fila);
    else if (ant && arriba < ant.offsetTop + ant.offsetHeight / 2) a.lista.insertBefore(ant, a.fila.nextElementSibling);
    else break;
    marcadoresGoles(a.lista); colocar();
  }
  a.fila.style.transform = `translateY(${a.dy}px)`;
  a.raf = requestAnimationFrame(seguirArrastreGol);
}
function soltarArrastreGol(cancelado) {
  const a = arrastreGol;
  if (!a) return;
  arrastreGol = null; cancelAnimationFrame(a.raf);
  const filas = [...a.lista.children].map(f => f.dataset.fila), p = partidoPorId(a.lista.dataset.p);
  if (cancelado || !p || filas.join() === a.antes) refrescarOverlays();
  else guardarOrdenGoles(p, filas);
}
/* Con el dedo hay que mantener pulsada el asa un instante: si se desliza antes, es que se quiere mover la pantalla (y la mueve
   el navegador). Con ratón se coge al momento. */
const ESPERA_ASA = 300, MARGEN_ASA = 8;
let esperaGol = null;
function olvidarEsperaGol() { if (esperaGol) { clearTimeout(esperaGol.reloj); esperaGol = null; } }
function cogerGol(asa, id, y) {
  const fila = asa.closest(".ge"), cuerpo = asa.closest(".ov__body");
  if (!fila || !cuerpo || !asa.isConnected) return;
  const lista = fila.parentElement;
  try { asa.setPointerCapture(id); } catch (e) { /* sin captura, se sigue igual con los eventos de la página */ }
  arrastreGol = { id, fila, lista, cuerpo, y, dy: 0, agarre: y + cuerpo.scrollTop - fila.offsetTop, movido: false,
    antes: [...lista.children].map(f => f.dataset.fila).join(), raf: 0 };
  fila.classList.add("ge--mueve");
  seguirArrastreGol();
}
/** Con el gol ya cogido, el dedo mueve el gol y no la pantalla. Va en cada asa (no en la página) para no frenar el resto. */
function prepararAsas(cuerpo) {
  cuerpo.querySelectorAll(".ge__asa").forEach(asa => {
    asa.addEventListener("touchmove", ev => { if (arrastreGol && ev.cancelable) ev.preventDefault(); }, { passive: false });
    asa.addEventListener("contextmenu", ev => ev.preventDefault());
  });
}
document.addEventListener("pointerdown", ev => {
  const asa = ev.target.closest && ev.target.closest(".ge__asa");
  olvidarEsperaGol();
  if (!asa || arrastreGol || ev.button > 0) return;
  if (ev.pointerType === "mouse") return cogerGol(asa, ev.pointerId, ev.clientY);
  const e = esperaGol = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, reloj: 0 };
  e.reloj = setTimeout(() => {
    esperaGol = null;
    cogerGol(asa, e.id, e.y);
    if (arrastreGol && navigator.vibrate) navigator.vibrate(15);
  }, ESPERA_ASA);
});
document.addEventListener("pointermove", ev => {
  if (esperaGol && ev.pointerId === esperaGol.id && Math.hypot(ev.clientX - esperaGol.x, ev.clientY - esperaGol.y) > MARGEN_ASA) olvidarEsperaGol();
  if (arrastreGol && ev.pointerId === arrastreGol.id) { arrastreGol.y = ev.clientY; arrastreGol.movido = true; }
});
document.addEventListener("pointerup", ev => {
  if (esperaGol && ev.pointerId === esperaGol.id) { olvidarEsperaGol(); avisar("Mantén pulsadas las rayas y arrastra"); }
  if (arrastreGol && ev.pointerId === arrastreGol.id) { seguirArrastreGol(); soltarArrastreGol(false); }
});
document.addEventListener("pointercancel", ev => {
  if (esperaGol && ev.pointerId === esperaGol.id) olvidarEsperaGol();
  if (arrastreGol && ev.pointerId === arrastreGol.id) soltarArrastreGol(true);
});
document.addEventListener("keydown", ev => {
  const asa = ev.target.closest && ev.target.closest(".ge__asa"), paso = ev.key === "ArrowUp" ? -1 : ev.key === "ArrowDown" ? 1 : 0;
  if (!asa || !paso) return;
  ev.preventDefault();
  const { p, g } = asa.dataset;
  moverFilaGol(partidoPorId(p), g, paso);
  const nueva = [...document.querySelectorAll(".ge__asa")].find(x => x.dataset.g === g && x.dataset.p === p);
  if (nueva) nueva.focus();
});
