
/* =====================================================================
   10b. APP INSTALABLE (Android): en la web publicada (GitHub Pages) se enlazan el manifiesto
   (manifest.webmanifest, con el nombre y los iconos) y el trabajador que deja abrirla sin conexión (sw.js).
   Así Chrome ofrece «Instalar aplicación». En otros visores (archivo suelto, vista previa) no se hace nada.
   ===================================================================== */
const ES_WEB_PUBLICADA = location.protocol !== "file:" && /(\.github\.io|^localhost|^127\.0\.0\.1)$/.test(location.hostname);
var eventoInstalar = null;   // ofrecimiento de Chrome para instalar la app (si este móvil puede)
if (ES_WEB_PUBLICADA) {
  try {
    [["manifest", "manifest.webmanifest"], ["icon", "iconos/gayolas-192.png"], ["apple-touch-icon", "iconos/gayolas-180.png"]].forEach(([rel, href]) => {
      if (document.querySelector(`link[rel="${rel}"]`)) return;
      const l = document.createElement("link"); l.rel = rel; l.href = href; document.head.appendChild(l);
    });
    if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { /* sin modo sin conexión */ }));
  } catch (e) { /* sin app instalable: la web sigue funcionando igual */ }
}
window.addEventListener("beforeinstallprompt", e => { eventoInstalar = e; refrescarOverlays(); });
window.addEventListener("appinstalled", () => { eventoInstalar = null; avisar("App instalada en el móvil"); refrescarOverlays(); });
/** ¿Se está usando ya como app instalada (sin la barra del navegador)? */
const enModoApp = () => { try { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { return false; } };
/** Ajustes › Instalar la app: el aviso de instalación de Chrome. */
async function instalarApp() {
  const e = eventoInstalar;
  if (!e) return;
  eventoInstalar = null;
  try { e.prompt(); await e.userChoice; } catch (x) { /* el usuario lo cerró */ }
  refrescarOverlays();
}
