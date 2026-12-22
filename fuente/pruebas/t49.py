# Ajustes por apartados y qué pasa con los cambios sin publicar.
#  - Consulta: solo Avisos, Manual y Modo edición. Edición: Publicar arriba, Liga, App y Avanzado (plegado).
#  - Publicar sale resaltado solo si hay cambios sin publicar. Ya no existe «Compartir app actualizada».
#  - Importar una copia: cuenta como cambios sin publicar y no se pierde con la siguiente actualización; de una copia
#    antigua, los resultados y horarios se cogen de lo publicado.
#  - Descartar mis cambios: vuelve a lo publicado, también a lo publicado desde aquí sin reabrir la app.
# GitHub se imita. Espera el servidor de pruebas en 127.0.0.1:8765 (ver CLAUDE.md §7).
from playwright.sync_api import sync_playwright
import datetime, json, os

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
URL = 'http://127.0.0.1:8765/Gayolas/app.html'
INI, FIN = "/* @@DATOS_INICIALES_INICIO@@ */", "/* @@DATOS_INICIALES_FIN@@ */"
res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

O = open(os.path.join(RAIZ, 'app.html'), encoding='utf-8').read()
a, b_ = O.index(INI) + len(INI), O.index(FIN)
D0 = json.loads(O[a:b_])
AHORA = datetime.datetime.fromisoformat(D0['actualizado'].replace('Z', '+00:00')) + datetime.timedelta(hours=1)
def con(d, horas):
    d = json.loads(json.dumps(d))
    d['actualizado'] = (AHORA + datetime.timedelta(hours=horas)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    return O[:a] + '\n' + json.dumps(d, ensure_ascii=False, indent=2).replace('<', '\\u003c') + '\n' + O[b_:]
jugado = next(p for p in D0['partidos'] if 'gay' in (p['local'], p['visitante']) and p['estado'] == 'jugado' and p['id'] in D0['detalleGayolas'])['id']
otro = next(p for p in D0['partidos'] if 'gay' not in (p['local'], p['visitante']) and p['estado'] == 'jugado')['id']
goles = next(p for p in D0['partidos'] if p['id'] == otro)['golesLocal']

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    servir = {'h': O}; subidas = []
    ctx = br.new_context(viewport={'width': 360, 'height': 740}, service_workers='block')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    ctx.route('**/Gayolas/app.html*', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=servir['h']))
    def github(r):
        h = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'}
        if r.request.method == 'OPTIONS': return r.fulfill(status=204, headers=h)
        if r.request.method == 'PUT':
            subidas.append(1); return r.fulfill(status=200, headers=h, content_type='application/json', body='{"content":{"sha":"2"}}')
        if 'raw' in (r.request.headers.get('accept') or ''): return r.fulfill(status=200, headers=h, content_type='text/plain; charset=utf-8', body=servir['h'])
        r.fulfill(status=200, headers=h, content_type='application/json', body='{"sha":"1"}')
    ctx.route('https://api.github.com/**', github)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=AHORA)
    ev, W = pg.evaluate, pg.wait_for_timeout
    def abrir(html=None):
        if html: servir['h'] = html
        pg.goto(URL); W(900)
    def editar(): ev("modoEdicion = true; localStorage.setItem(CLAVE_EDICION, huellaVigente()); render()")
    def ajustes(): ev("cerrarTodo(() => abrirAjustes())"); W(500)
    acciones = lambda: pg.eval_on_selector_all('.ov .lista-acc [data-action]', "es => es.map(e => e.dataset.action)")
    def confirmar(): pg.locator('.ov').last.locator('[data-action="ok"]').click(); W(700)
    cronica = lambda: ev(f"(datos.detalleGayolas['{jugado}'] || {{}}).cronica || ''")

    # --- El menú
    abrir(); ev("avisosEst.cfg = { url: 'https://x', clave: 'x' }")
    ajustes()
    ok(acciones() == ['avisos', 'manual', 'modo-edicion'], f"Consulta: Avisos, Manual y Modo edición {acciones()}")
    editar(); ajustes()
    ok(acciones() == ['publicar-github', 'equipos', 'campos', 'ajustes-puntos', 'avisos', 'manual', 'cambiar-clave', 'salir-edicion', 'aj-avanzado'], f"Edición, por orden {acciones()}")
    ok(pg.eval_on_selector_all('.ov .aj-grupo', "es => es.map(e => e.textContent)") == ['Liga', 'App'], "Apartados Liga y App")
    ok(pg.locator('.ov .aj-pendiente').count() == 0 and 'No tienes cambios sin publicar' in pg.inner_text('.ov [data-action="publicar-github"]'), "Sin cambios: Publicar no se resalta")
    pg.click('.ov [data-action="aj-avanzado"]'); W(300)
    ok(acciones()[-4:] == ['actualizar-web', 'exportar', 'importar', 'restablecer'] and pg.get_attribute('.ov [data-action="aj-avanzado"]', 'aria-expanded') == 'true', "Avanzado se despliega con sus cuatro opciones")
    ok(pg.locator('.ov [data-action="restablecer"]').is_visible() and ev("(() => { const r = document.querySelector('.ov [data-action=\"actualizar-web\"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()"), "…y quedan a la vista")
    ok(ev("[...document.querySelectorAll('.ov .lista-acc button')].every(e => e.getBoundingClientRect().height >= 48 && e.scrollWidth <= e.clientWidth + 1)"), "Zonas de toque de 48 px o más y nada se corta a 360 px")
    pg.click('.ov [data-action="aj-avanzado"]'); W(300)
    ok('exportar' not in acciones(), "Se vuelve a plegar")
    ok(ev("typeof abrirCompartirApp") == 'undefined', "Ya no existe «Compartir app actualizada»")

    # --- Cambios sin publicar: se avisan y no se pierden
    ev(f"detalle('{jugado}').cronica = 'SIN PUBLICAR'; guardar()"); ajustes()
    ok(pg.locator('.ov .aj-pendiente').count() == 1 and 'Tienes cambios sin publicar' in pg.inner_text('.ov .aj-pendiente'), "Con cambios: Publicar sale resaltado")
    copia = ev("textoExport()")

    # --- Descartar mis cambios
    ajustes(); pg.click('.ov [data-action="aj-avanzado"]'); W(200); pg.click('.ov [data-action="restablecer"]'); W(400); confirmar()
    ok(cronica() == (D0['detalleGayolas'][jugado].get('cronica') or '') and not ev("almacen.cambios"), "Descartar: vuelve a lo publicado")

    # --- Importar: cuenta como cambios y aguanta la siguiente actualización
    ev("t => { importarTexto(t); }", copia); W(400); confirmar()
    ok(cronica() == 'SIN PUBLICAR' and ev("almacen.cambios"), "Importar una copia: queda como cambios sin publicar")
    abrir(con(D0, 1))
    ok(cronica() == 'SIN PUBLICAR' and ev("almacen.cambios"), "…y la siguiente actualización no la borra")

    # --- Copia antigua: lo de la web, de lo publicado; lo de Gayolas, de la copia
    vieja = json.loads(copia); vd = vieja['datos']
    vd['actualizado'] = '2026-10-01T10:00:00.000Z'; vd['detalleGayolas'][jugado]['cronica'] = 'DE LA COPIA'
    next(x for x in vd['partidos'] if x['id'] == otro)['golesLocal'] = goles + 5
    ev("localStorage.clear()"); abrir(O); editar()
    ev("t => { importarTexto(t); }", json.dumps(vieja)); W(400); confirmar()
    ok(cronica() == 'DE LA COPIA' and ev(f"partidoPorId('{otro}').golesLocal") == goles, "Copia antigua: la crónica de la copia y el resultado publicado")
    ok(ev("almacen.base") == D0['actualizado'] and ev("almacen.cambios"), "…partiendo de los datos publicados, con cambios sin publicar")

    # --- Publicar y luego descartar sin reabrir la app: se queda lo publicado, no lo de antes
    ev("localStorage.clear()"); abrir(O); editar()
    ev(f"detalle('{jugado}').cronica = 'YA PUBLICADA'; guardar(); guardarGithub({{ repo: 'gurbin11/Gayolas', ruta: 'app.html', token: 'prueba' }}); cerrarTodo(() => abrirPublicarGithub())"); W(500)
    pg.click('.ov [data-action="gh-publicar"]'); W(1500)
    ok(subidas and not ev("almacen.cambios"), "Publicado (GitHub imitado): sin cambios pendientes")
    ev(f"detalle('{jugado}').cronica = 'OTRA COSA'; guardar(); void restablecer()"); W(400); confirmar()
    ok(cronica() == 'YA PUBLICADA' and not ev("almacen.cambios"), "Descartar tras publicar: queda lo que se publicó")
    # …y si se reabre antes de que la web tenga lo publicado, no vuelve atrás: avisa
    abrir(); ev("void restablecer()"); W(500)
    ok(pg.locator('.ov [data-action="ok"]').count() == 0 and cronica() == 'YA PUBLICADA', "Con la web aún sin lo último, no descarta nada")

    ok(not errs, f"Sin errores de página {errs[:3]}")
    br.close()
print("RESULTADO", res)
