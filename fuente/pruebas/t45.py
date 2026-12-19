# Ajustes › Avisos (fuente/partes/06i_avisos.js) y los avisos en sw.js. El buzón (Cloudflare) y el servicio de avisos
# del navegador se imitan: las peticiones al buzón se interceptan y PushManager se sustituye por uno de prueba.
#  - Sin avisos.json no sale «Avisos» en Ajustes; con él, sí.
#  - Tipos por defecto, cambiarlos antes de activar (sin ir al buzón), activar (permiso + suscribir con los tipos),
#    cambiar un tipo ya activados (se guarda en el buzón), aviso de prueba, recordatorio semanal y desactivar.
#  - ?ctx=fed (al tocar un aviso) abre Inicio de la Federación y se quita de la dirección.
#  - sw.js enseña el aviso que llega (título, texto, etiqueta) y la caché de los tipos sobrevive a una versión nueva.
# Espera el servidor de pruebas en 127.0.0.1:8765 (ver CLAUDE.md §7); pone y quita /tmp/site/Gayolas/avisos.json.
from playwright.sync_api import sync_playwright
import base64, datetime, json, os, shutil

SITIO = '/tmp/site/Gayolas'
URL = 'http://127.0.0.1:8765/Gayolas/app.html'
BUZON = 'https://gayolas-avisos.egurbindo92.workers.dev'   # el de verdad (la CSP solo deja conectar con él); las peticiones se interceptan
res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)
clave = base64.urlsafe_b64encode(b'\x04' + bytes(range(64))).rstrip(b'=').decode()
for x in ('sw.js', 'manifest.webmanifest'): shutil.copy(os.path.join(os.path.dirname(__file__), '../..', x), SITIO)
shutil.copytree(os.path.join(os.path.dirname(__file__), '../../iconos'), SITIO + '/iconos', dirs_exist_ok=True)
def con_avisos(si):
    p = SITIO + '/avisos.json'
    if si: json.dump({"url": BUZON, "clave": clave}, open(p, 'w'))
    elif os.path.exists(p): os.remove(p)

FALSO_PUSH = """
(() => {
  const crear = () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/prueba123', options: {},
    toJSON() { return { endpoint: this.endpoint, expirationTime: null, keys: { p256dh: 'BP' + 'A'.repeat(85), auth: 'B'.repeat(22) } }; },
    unsubscribe() { localStorage.removeItem('_falso_sub'); return Promise.resolve(true); } });
  PushManager.prototype.subscribe = function (o) { window._claveUsada = o && o.applicationServerKey && o.applicationServerKey.length; localStorage.setItem('_falso_sub', '1'); return Promise.resolve(crear()); };
  PushManager.prototype.getSubscription = function () { return Promise.resolve(localStorage.getItem('_falso_sub') ? crear() : null); };
})();
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs, peticiones = [], []
    ctx = b.new_context(viewport={'width': 390, 'height': 800})
    ctx.grant_permissions(['notifications'], origin='http://127.0.0.1:8765')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    CORS = {'Access-Control-Allow-Origin': 'http://127.0.0.1:8765', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'}
    def buzon(r):
        if r.request.method == 'OPTIONS': return r.fulfill(status=204, headers=CORS)
        peticiones.append((r.request.url.replace(BUZON, ''), json.loads(r.request.post_data or '{}')))
        r.fulfill(status=200, headers={**CORS, 'Content-Type': 'application/json'}, body='{"ok": true}')
    ctx.route(BUZON + '/**', buzon)
    ctx.add_init_script(FALSO_PUSH)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    W = pg.wait_for_timeout
    ajustes = lambda: (pg.evaluate("cerrarTodo(() => abrirAjustes())"), W(600))
    entrada = lambda: pg.locator('.ov [data-action="avisos"]')

    # Sin avisos.json: no hay «Avisos»
    con_avisos(False)
    pg.goto(URL); W(1500)
    ajustes(); ok(entrada().count() == 0, "Sin avisos.json, Ajustes no enseña «Avisos»")

    # Con avisos.json
    con_avisos(True)
    pg.reload(); W(1500)
    pg.evaluate("navigator.serviceWorker.ready.then(() => 1)"); W(300)
    ajustes()
    ok(entrada().count() == 1 and "aunque la app esté cerrada" in entrada().inner_text(), "Ajustes › Avisos (sin activar)")
    entrada().click(); W(400)
    cajas = pg.locator('.ov--full .av-tipo input')
    marcadas = pg.eval_on_selector_all('.ov--full .av-tipo input', "es => es.filter(e => e.checked).map(e => e.dataset.tipo)")
    ok(cajas.count() == 5 and marcadas == ["res_gay", "cambio_gay", "res_cha", "horario_cha"], f"5 tipos; por defecto, todos menos «Todos los resultados» {marcadas}")
    ok(pg.locator('.ov--full [data-action="av-activar"]').count() == 1, "Botón «Activar avisos»")
    pg.locator('.ov--full .av-tipo:has([data-tipo="horario_cha"])').click(); W(300)
    ok(not peticiones and json.loads(pg.evaluate("localStorage.getItem('gayolas-avisos')"))['tipos'] == ["res_gay", "cambio_gay", "res_cha"], "Quitar uno antes de activar: se guarda en el móvil, sin ir al buzón")
    alto = pg.evaluate("Math.min(...[...document.querySelectorAll('.ov--full .av-tipo')].map(e => e.getBoundingClientRect().height))")
    ok(alto >= 48, f"Zonas de toque de 48 px o más ({alto:.0f})")

    pg.locator('.ov--full [data-action="av-activar"]').click(); W(800)
    print("  ", peticiones)
    ok(len(peticiones) == 1 and peticiones[0][0] == '/suscribir' and peticiones[0][1]['tipos'] == ["res_gay", "cambio_gay", "res_cha"]
       and peticiones[0][1]['sub']['endpoint'].endswith('prueba123'), "Activar: se apunta en el buzón con sus tipos")
    ok(pg.evaluate("window._claveUsada") == 65, "Con la clave pública del buzón (65 bytes)")
    ok("Avisos activados en este móvil" in pg.locator('.ov--full .ov__body').inner_text() and pg.locator('.ov--full [data-action="av-desactivar"]').count() == 1, "Pantalla de activados")
    altos = pg.evaluate("[...document.querySelectorAll('.ov--full .av-botones .btn')].map(e => Math.round(e.getBoundingClientRect().height))")
    ok(len(altos) == 2 and all(48 <= a <= 56 for a in altos), f"Botones de 48 px, no más grandes {altos}")
    peticiones.clear()
    pg.locator('.ov--full .av-tipo:has([data-tipo="res_fed"])').click(); W(500)
    ok(len(peticiones) == 1 and peticiones[0][1]['tipos'] == ["res_gay", "cambio_gay", "res_cha", "res_fed"], "Ya activados: añadir uno se guarda en el buzón")
    peticiones.clear()
    pg.locator('.ov--full [data-action="av-prueba"]').click(); W(500)
    ok(peticiones and peticiones[0][0] == '/prueba' and peticiones[0][1]['endpoint'].endswith('prueba123'), "Aviso de prueba")
    ajustes(); ok("Activados: 4 tipos" in entrada().inner_text(), "Ajustes: «Activados: 4 tipos»")

    # Al volver a abrir: no se repite hasta pasada una semana
    peticiones.clear(); pg.reload(); W(1500)
    ok(not peticiones, "Al abrir la app, sin recordatorio (ya está al día)")
    pg.evaluate("const l = JSON.parse(localStorage.getItem('gayolas-avisos')); l.ultimo = Date.now() - 8 * 864e5; localStorage.setItem('gayolas-avisos', JSON.stringify(l))")
    pg.reload(); W(1500)
    ok(len(peticiones) == 1 and peticiones[0][0] == '/suscribir' and len(peticiones[0][1]['tipos']) == 4, "Pasada una semana, se le recuerda al buzón")

    # Copia de los tipos para sw.js (sobrevive a una versión nueva de la app)
    tipos_sw = pg.evaluate("caches.open('gayolas-avisos').then(c => c.match('./_avisos_tipos')).then(r => r && r.json())")
    ok(tipos_sw == ["res_gay", "cambio_gay", "res_cha", "res_fed"], "Copia de los tipos para sw.js")

    # Desactivar
    peticiones.clear(); ajustes(); entrada().click(); W(400)
    pg.locator('.ov--full [data-action="av-desactivar"]').click(); W(600)
    ok(peticiones and peticiones[-1][0] == '/baja', "Desactivar: baja en el buzón")
    ok(pg.locator('.ov--full [data-action="av-activar"]').count() == 1 and pg.evaluate("localStorage.getItem('_falso_sub')") is None, "Vuelve «Activar avisos»")

    # Aviso que llega al trabajador (sw.js): se enseña con su título, texto y etiqueta
    cdp = ctx.new_cdp_session(pg)
    regs = []
    cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: regs.extend(e['registrations']))
    cdp.send('ServiceWorker.enable'); W(500)
    reg = next((r for r in regs if r['scopeURL'].startswith('http://127.0.0.1:8765/Gayolas/')), None)
    ok(reg is not None, "Trabajador registrado")
    if reg:
        datos = json.dumps({"t": "FS Chamberí · Jornada 13", "b": "Escurialense 2-4 FS Chamberí", "tag": "fed-fed_j13p4", "url": "./app.html?ctx=fed"})
        cdp.send('ServiceWorker.deliverPushMessage', {'origin': 'http://127.0.0.1:8765', 'registrationId': reg['registrationId'], 'data': datos}); W(1200)
        datos = json.dumps({"t": "Liga Chamartín · Jornada 8: resultados", "b": "Gayolas 6-3 Q-107", "tag": "res-gay-j8", "url": "./app.html?ctx=mun"})
        cdp.send('ServiceWorker.deliverPushMessage', {'origin': 'http://127.0.0.1:8765', 'registrationId': reg['registrationId'], 'data': datos}); W(1200)
        ns = pg.evaluate("navigator.serviceWorker.ready.then(r => r.getNotifications()).then(ns => ns.map(n => [n.title, n.body, n.tag, n.data && n.data.url, n.icon]))")
        print("  ", ns)
        fed = next((n for n in ns if n[2] == "fed-fed_j13p4"), None); mun = next((n for n in ns if n[2] == "res-gay-j8"), None)
        ok(fed and fed[:4] == ["FS Chamberí · Jornada 13", "Escurialense 2-4 FS Chamberí", "fed-fed_j13p4", "./app.html?ctx=fed"], "sw.js enseña el aviso")
        ok(fed and fed[4].endswith('iconos/chamberi-192.png') and mun and mun[4] == '', "Federación con el escudo del Chamberí; liga de Gayolas sin escudo grande")

    # Abierta desde un aviso
    pg.goto(URL + '?ctx=fed'); W(1500)
    ok(pg.evaluate("ui.ctx") == 'fed' and pg.evaluate("ui.tab") == 'inicio' and pg.evaluate("location.search") == '', "?ctx=fed: Inicio de la Federación y la dirección queda limpia")
    pg.goto(URL + '?ctx=mun'); W(1200)
    ok(pg.evaluate("ui.ctx") == 'mun', "?ctx=mun: liga municipal")
    ok(not errs, f"Sin errores de página {errs}")
    con_avisos(False)
    b.close()
print("RESULTADO", res)
