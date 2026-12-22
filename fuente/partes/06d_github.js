
/* =====================================================================
   9 ter. PUBLICAR EN GITHUB — sube el app.html con los datos de este móvil
   al repositorio de la web (GitHub Pages), sin descargar ni subir a mano.
   Usa un token de GitHub que se guarda SOLO en este dispositivo: nunca va
   dentro del app.html que se genera ni en los datos exportados.
   ===================================================================== */
const CLAVE_GITHUB = "ligaChamartin.gayolas.github";   // { repo: "usuario/repositorio", ruta: "app.html", token }
const API_GITHUB = "https://api.github.com";

/** Repositorio y archivo por defecto: los de la propia web si se abre desde GitHub Pages (usuario.github.io/Repo/archivo.html). */
function githubPorDefecto() {
  let repo = "gurbin11/Gayolas", ruta = NOMBRE_ARCHIVO_APP;
  try {
    const h = location.hostname.toLowerCase(), partes = location.pathname.split("/").filter(Boolean);
    if (h.endsWith(".github.io") && partes.length >= 1) {
      repo = h.slice(0, -".github.io".length) + "/" + decodeURIComponent(partes[0]);
      ruta = partes.length > 1 ? partes.slice(1).map(decodeURIComponent).join("/") : "index.html";
    }
  } catch (e) { /* sin dirección: se quedan los de siempre */ }
  return { repo, ruta, token: "" };
}
function leerGithub() {
  try { const g = JSON.parse(localStorage.getItem(CLAVE_GITHUB) || "null"); if (g && g.token) return g; } catch (e) { /* nada guardado */ }
  return null;
}
function guardarGithub(g) { try { localStorage.setItem(CLAVE_GITHUB, JSON.stringify(g)); return true; } catch (e) { return false; } }
function olvidarGithub() { try { localStorage.removeItem(CLAVE_GITHUB); } catch (e) { /* nada */ } }

/** Texto (UTF-8) a base64, por trozos para no desbordar la pila con archivos grandes. */
function aBase64(texto) {
  const bytes = new TextEncoder().encode(texto);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const rutaApi = g => `${API_GITHUB}/repos/${g.repo.split("/").map(encodeURIComponent).join("/")}/contents/${g.ruta.split("/").map(encodeURIComponent).join("/")}`;

/** Llamada a la API de GitHub. Devuelve la respuesta; los errores de red se convierten en un mensaje claro. */
async function pedirGithub(g, opciones = {}, aceptar = "application/vnd.github+json") {
  let r;
  try {
    r = await fetch(rutaApi(g), {
      ...opciones, cache: "no-store",
      headers: { Accept: aceptar, Authorization: "Bearer " + g.token, "X-GitHub-Api-Version": "2022-11-28", ...(opciones.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch (e) { throw new Error("No hay conexión con GitHub. Comprueba internet y vuelve a intentarlo."); }
  return r;
}
async function errorGithub(r) {
  let m = "";
  try { m = (await r.json()).message || ""; } catch (e) { /* sin cuerpo */ }
  if (r.status === 401) return "GitHub no acepta el token: puede estar mal copiado o haber caducado. Pon uno nuevo.";
  if (r.status === 403 || r.status === 404) return "El token no tiene permiso para escribir en ese repositorio (o el repositorio no existe). Revisa que tenga «Contents: Read and write» sobre él.";
  if (r.status === 409) return "Alguien ha subido otra versión justo ahora. Vuelve a intentarlo.";
  if (r.status === 422) return "GitHub no ha aceptado el archivo" + (m ? `: ${m}` : ".");
  return `GitHub ha respondido con un error (${r.status})${m ? `: ${m}` : ""}.`;
}

/** Datos de un app.html (su bloque DATOS_INICIALES), ya normalizados; null si no se pueden leer. */
function datosDeHtml(texto) {
  try {
    const ini = "/* @@DATOS_INICIALES_" + "INICIO@@ */", fin = "/* @@DATOS_INICIALES_" + "FIN@@ */";
    const a = texto.indexOf(ini), b = a < 0 ? -1 : texto.indexOf(fin, a);
    if (b < 0) return null;
    const bloque = texto.slice(a + ini.length, b);
    return normalizarDatos(JSON.parse(bloque.slice(bloque.indexOf("{"), bloque.lastIndexOf("}") + 1)));
  } catch (e) { return null; }
}

/** Fecha de los datos y versión de la app que hay ahora en GitHub (para no pisar nada más nuevo). */
function infoDeHtml(texto) {
  const i = texto.indexOf("/* @@DATOS_INICIALES_" + "INICIO@@ */");
  const act = i >= 0 ? /actualizado"?\s*:\s*"([^"]+)"/.exec(texto.slice(i, i + 4000)) : null;
  const ver = /const VERSION_APP = "([^"]*)"/.exec(texto);
  return { actualizado: act ? act[1] : null, version: ver && !ver[1].startsWith("@@") ? ver[1] : "" };
}

/** Lo último que se ha publicado desde que se abrió la app (para «Descartar mis cambios»). */
let ultimoPublicado = null;
/** Ajustes › Publicar en GitHub. */
function abrirPublicarGithub() {
  const def = githubPorDefecto();
  let g = leerGithub();
  const st = { editar: !g, borrador: { ...(g || def), token: "" }, error: "", ocupado: false, aviso: null };
  const marcarPublicado = fecha => {
    datos.actualizado = fecha;
    almacen = { base: fecha, cambios: false, baseWeb: webDePartidos(datos.partidos) };   // este móvil queda igual que lo publicado
    ultimoPublicado = clonar(datos);
    guardar(true);
  };
  const publicar = async (forzar) => {
    if (st.ocupado) return;
    st.ocupado = true; st.error = ""; st.aviso = null; o.pintar();
    try {
      // 1. Lo que hay ahora en GitHub: su identificador (sha) y su contenido
      const meta = await pedirGithub(g);
      let sha = null, remoto = null, texto = "";
      if (meta.status === 200) {
        sha = (await meta.json()).sha;
        const raw = await pedirGithub(g, {}, "application/vnd.github.raw+json");
        if (raw.ok) { texto = await raw.text(); remoto = infoDeHtml(texto); }
      } else if (meta.status !== 404) throw new Error(await errorGithub(meta));
      // 2. No pisar una app más nueva (cambios de diseño) ni datos publicados después de los de este móvil
      if (remoto && remoto.version && VERSION_APP && remoto.version > VERSION_APP) {
        st.aviso = { tipo: "version" }; return;
      }
      const base = Date.parse(almacen.base || ""), remota = Date.parse((remoto && remoto.actualizado) || "");
      if (!forzar && Number.isFinite(remota) && (!Number.isFinite(base) || remota > base + 1000)) {
        // En GitHub hay datos más nuevos (p. ej. de la actualización automática): se juntan con los de este móvil
        // (resultados, horarios y campos de GitHub; lo de Gayolas, de aquí) y se publica todo junto
        const nuevos = datosDeHtml(texto);
        if (!nuevos) { st.aviso = { tipo: "datos", fecha: remoto.actualizado }; return; }
        const j = juntarConNuevos(datos, nuevos, almacen.baseWeb);
        datos = j.datos;
        almacen = { base: remoto.actualizado, cambios: true, baseWeb: webDePartidos(nuevos.partidos) };
        aplicarCambios("", true);
      }
      // 3. Subir el app.html nuevo
      const fecha = new Date().toISOString();
      const html = generarHtml(fecha);
      const r = await pedirGithub(g, { method: "PUT", body: JSON.stringify({
        message: `Datos actualizados desde la app (${fmtInstante(fecha)})`, content: aBase64(html), ...(sha ? { sha } : {}),
      }) });
      if (!r.ok) throw new Error(await errorGithub(r));
      marcarPublicado(fecha);
      st.cerrado = true;
      cerrarTodo(() => avisar("Publicado en GitHub. La web se actualiza en 1 o 2 minutos"));
    } catch (e) {
      st.error = e && e.message ? e.message : "No se ha podido publicar.";
    } finally {
      st.ocupado = false;
      if (!st.cerrado) o.pintar();
    }
  };
  const ayuda = `<details class="gh-ayuda"><summary>Cómo conseguir el token (una sola vez)</summary>
      <ol>
        <li>Abre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com › Settings › Developer settings › Fine-grained tokens › Generate new token</a> con tu cuenta.</li>
        <li>Ponle un nombre («App Gayolas») y la caducidad que quieras.</li>
        <li><b>Repository access</b>: <i>Only select repositories</i> y elige solo el repositorio de la app.</li>
        <li><b>Permissions › Repository permissions › Contents</b>: <i>Read and write</i>.</li>
        <li>Pulsa <b>Generate token</b>, cópialo (empieza por <code>github_pat_</code>) y pégalo aquí.</li>
      </ol></details>`;
  const pie = () => st.editar
    ? `<button class="btn btn--text tap" data-action="${g ? "gh-volver" : "ov-cerrar"}">Cancelar</button><button class="btn btn--primary tap" data-action="gh-guardar">${ic("check")} Guardar en este móvil</button>`
    : `<button class="btn btn--text tap" data-action="ov-cerrar">Cerrar</button><button class="btn btn--primary tap" data-action="gh-publicar" ${st.ocupado || (st.aviso && st.aviso.tipo === "version") ? "disabled" : ""}>${ic("upload")} ${st.ocupado ? "Publicando…" : "Publicar ahora"}</button>`;
  const contenido = () => {
    if (st.editar) {
      const b = st.borrador;
      return `<p>Sube la app con los datos de este móvil directamente al repositorio de la web: todos verán los cambios al abrir el enlace.</p>
        <label class="campo">Repositorio (usuario/repositorio)<input class="input" type="text" data-k="repo" value="${esc(b.repo)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <label class="campo">Archivo<input class="input" type="text" data-k="ruta" value="${esc(b.ruta)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <label class="campo">Token de GitHub<input class="input" type="password" data-k="token" value="" placeholder="${g ? "Vacío: se sigue usando el actual" : "github_pat_…"}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        ${ayuda}
        <p class="nota gh-nota">${ic("lock", "ic--xs")} El token se guarda solo en este móvil: no va dentro de la app que se publica ni en los datos exportados. Quien lo tenga puede cambiar ese repositorio, así que no lo compartas.</p>
        <p class="error" role="alert">${esc(st.error)}</p>`;
    }
    const av = st.aviso;
    const avisoHtml = !av ? "" : av.tipo === "version"
      ? `<div class="aviso-gh aviso-gh--error" role="alert">${ic("warn")}<div><b>En GitHub hay una versión más nueva de la app.</b> Cierra y vuelve a abrir el enlace para cargarla (tus datos se conservan) y publica después. Así no se pierden los cambios de diseño.</div></div>`
      : `<div class="aviso-gh" role="alert">${ic("warn")}<div><b>En GitHub hay datos publicados el ${esc(fmtInstante(av.fecha))}</b>, más nuevos que los que cargó este móvil. Si publicas, se sustituirán por los de este móvil.
          <div class="aviso-gh__acc"><button class="btn btn--text tap" data-action="gh-cancelar">Cancelar</button><button class="btn btn--tonal tap" data-action="gh-forzar">Publicar igualmente</button></div></div></div>`;
    return `<p>Se sube un <b>${esc(g.ruta)}</b> nuevo con todos los datos de este móvil (resultados, fichas, convocatorias, jugadores y otras ligas) a <b>${esc(g.repo)}</b>. La web se actualiza para todos en 1 o 2 minutos.</p>
      <p class="nota">Datos de este móvil: los del ${esc(fmtInstante(almacen.base))}${almacen.cambios ? ", con cambios propios sin publicar" : ", sin cambios propios"}.</p>
      ${avisoHtml}
      <p class="error" role="alert">${esc(st.error)}</p>
      <div class="lista-acc">
        <button class="tap" data-action="gh-config">${ic("edit")}<span><strong>Cambiar repositorio o token</strong><small>${esc(g.repo)} · ${esc(g.ruta)}</small></span></button>
        <button class="tap" data-action="gh-olvidar">${ic("close")}<span><strong>Olvidar el token</strong><small>Se borra de este móvil</small></span></button></div>`;
  };
  const o = abrirOverlay({
    tipo: "sheet", titulo: "Publicar en GitHub", contenido, pie: pie(),
    acciones: {
      "gh-guardar": () => {
        const b = st.borrador, repo = b.repo.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, ""), ruta = b.ruta.trim().replace(/^\/+/, "");
        const token = (b.token || "").trim() || (g ? g.token : "");
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) st.error = "Escribe el repositorio como usuario/repositorio (por ejemplo, gurbin11/Gayolas).";
        else if (!ruta) st.error = "Escribe el nombre del archivo (por ejemplo, app.html).";
        else if (!token) st.error = "Pega el token de GitHub.";
        else if (/\s/.test(token)) st.error = "El token no puede tener espacios: cópialo de nuevo.";
        else {
          const nuevo = { repo, ruta, token };
          if (!guardarGithub(nuevo)) st.error = "No se ha podido guardar en este móvil.";
          else { g = nuevo; st.editar = false; st.error = ""; st.aviso = null; }
        }
        o.pintar();
      },
      "gh-volver": () => { st.editar = false; st.error = ""; o.pintar(); },
      "gh-config": () => { st.editar = true; st.error = ""; st.borrador = { ...g, token: "" }; o.pintar(); },
      "gh-olvidar": () => { olvidarGithub(); g = null; st.editar = true; st.borrador = { ...def, token: "" }; st.error = ""; st.aviso = null; o.pintar(); avisar("Token olvidado en este móvil"); },
      "gh-publicar": () => publicar(false),
      "gh-forzar": () => publicar(true),
      "gh-cancelar": () => { st.aviso = null; o.pintar(); },
    },
    alEntrada: el => { if (el.dataset.k && st.editar) st.borrador[el.dataset.k] = el.value; },
  });
  // El pie (botones) cambia según el paso: se vuelve a pintar con el contenido
  const pintarBase = o.pintar;
  o.pintar = () => { pintarBase(); const f = $(".ov__foot", o.el); if (f) f.innerHTML = pie(); };
  return o;
}
