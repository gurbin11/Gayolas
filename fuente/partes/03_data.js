/* =====================================================================
   1. DATOS INICIALES. Van aparte, en <script type="application/json" id="app-datos"> (justo antes de este
   script), entre las marcas @@DATOS_INICIALES_…@@: así este script no cambia cuando cambian los datos y la
   política de seguridad (CSP) puede llevar su huella. Los escriben construir.sh (con los de app.html),
   las actualizaciones automáticas y Ajustes › Compartir app / Publicar en GitHub. Siempre con «<» escrito
   como \u003c, para que ningún texto pueda cerrar el script.
   - actualizado: fecha de estos datos. Si un móvil abre un archivo con datos más nuevos que los suyos, los carga.
   - equipos, campos, partidos, jugadores, detalleGayolas, grupos, ajustesPuntos: ver CLAUDE.md §3.
   (Los datos con los que empezó la temporada, comentados, están en fuente/datos_de_partida.js.)
   ===================================================================== */
const DATOS_INICIALES = (() => {
  const el = document.getElementById("app-datos"), t = el ? el.textContent : "";
  return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
})();
