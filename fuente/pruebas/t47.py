# Textos con código: nombres de equipos, campos, jugadores, grupos, crónicas, árbitros, notas de convocatoria y
# nombres de las actas llevan HTML malicioso. Se recorren las pantallas (consulta y modo edición) y se comprueba
# que en ninguna se cuela como HTML (ni elementos [data-xss] ni código ejecutado), y que un «</script>» en los
# datos no rompe la página. Espera el servidor de pruebas en 127.0.0.1:8765 (ver CLAUDE.md §7).
from playwright.sync_api import sync_playwright
import datetime, json, os, subprocess, sys, tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, '../..')
URL = 'http://127.0.0.1:8765/Gayolas/app.html'
res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

P = '"\'><img src=x data-xss=1 onerror=window.__xss=1><b data-xss=2>x</b>'
FUGA = '</script><script>window.__xss=2</script>'
sys.path.insert(0, os.path.join(RAIZ, 'herramientas'))
import avisos as A

# Datos envenenados (como si vinieran de GitHub) y app montada con ellos por con_datos.py, como en construir.sh
d = A.datos_de(os.path.join(RAIZ, 'app.html'))
campos = {}
for c in d['campos']:
    campos[c['nombre']] = c['nombre'] + P; c['nombre'] += P; c['abrev'] += P
for p in d['partidos']:
    if p.get('campo') in campos: p['campo'] = campos[p['campo']]
for e in d['equipos']: e['nombre'] += P; e['abrev'] += P
for j in d['jugadores']: j['nombre'] += P
for det in d['detalleGayolas'].values():
    det['cronica'] = 'Crónica ' + P + FUGA
    det['arbitro'] = (det.get('arbitro') or 'Árbitro') + P
    for c in (det.get('convocatoria') or {}).values():
        if isinstance(c, dict): c['nota'] = 'Nota ' + P
for g in d['grupos']:
    g['nombre'] += P
    if g.get('subtitulo'): g['subtitulo'] += P
    for e in g['equipos']: e['nombre'] += P; e['abrev'] += P
    for p in g['partidos']:
        if p.get('campo'): p['campo'] += P
remoto = tempfile.NamedTemporaryFile('w', suffix='.html', delete=False, encoding='utf-8')
s = open(os.path.join(RAIZ, 'app.html'), encoding='utf-8').read()
ini, fin = s.index(A.INI) + len(A.INI), s.index(A.FIN)
remoto.write(s[:ini] + "\nconst DATOS_INICIALES = " + json.dumps(d, ensure_ascii=False, indent=2) + ";\n" + s[fin:]); remoto.close()
envenenada = tempfile.NamedTemporaryFile('w', suffix='.html', delete=False).name
subprocess.run([sys.executable, os.path.join(RAIZ, 'fuente/con_datos.py'), os.path.join(RAIZ, 'app.html'), remoto.name, envenenada], check=True, capture_output=True)
HTML = open(envenenada, encoding='utf-8').read()
os.unlink(remoto.name); os.unlink(envenenada)
ACTAS = json.load(open(os.path.join(RAIZ, 'federacion_actas.json'), encoding='utf-8'))
for a in ACTAS.values():
    for k in ('goles', 'tarjetas'):
        for x in a.get(k) or []: x['n'] = (x.get('n') or '') + P
    for lado in (a.get('jug') or {}).values():
        for x in lado: x['n'] = (x.get('n') or '') + P
    a['ent'] = {k: v + P for k, v in (a.get('ent') or {}).items()}
    a['arb'] = [x + P for x in a.get('arb') or []]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, service_workers='block')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    ctx.route('**/Gayolas/app.html*', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=HTML))
    ctx.route('**/Gayolas/federacion_actas.json*', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(ACTAS)))
    ctx.add_init_script("window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + (e.blockedURI || '') + ' ' + (e.sample || '')))")
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-19T12:00:00+01:00'))
    pg.goto(URL); pg.wait_for_timeout(1200)
    ev, W = pg.evaluate, pg.wait_for_timeout
    ok(ev("typeof datos === 'object' && datos.equipos.length > 0") and not errs, f"La página arranca con los datos envenenados {errs[:2]}")
    colados = []
    def mira(donde):
        n = ev("document.querySelectorAll('[data-xss]').length + (window.__xss ? 100 : 0)")
        if n: colados.append((donde, n, ev("[...document.querySelectorAll('[data-xss]')].slice(0,2).map(e => e.parentElement.outerHTML.slice(0, 160))")))
    def vista(js, donde, t=250):
        try: ev(js)
        except Exception as e: colados.append((donde, 'ERROR', str(e)[:120])); return
        W(t); mira(donde)
    def recorrer(fase):
        jugados = ev("datos.partidos.filter(p => esGay(p) && tieneResultado(situacion(p))).map(p => p.id)")
        proximo = ev("(datos.partidos.filter(p => esGay(p) && !tieneResultado(situacion(p)))[0] || {}).id")
        for ctxl in ('mun', 'fed'):
            vista(f"cerrarTodo(); ui.ctx = '{ctxl}'; ui.tab = 'inicio'; render()", f"{fase} {ctxl} Inicio")
            vista("ui.tab = 'clasificacion'; render()", f"{fase} {ctxl} Clasificación")
            for sp in ('calendario', 'liga', 'cruzada'):
                vista(f"ui.tab = 'partidos'; ui.subPartidos = '{sp}'; render()", f"{fase} {ctxl} Partidos {sp}")
            vista("ui.tab = 'partidos'; ui.subPartidos = 'liga'; ui.ligaEdicion = modoEdicion; render()", f"{fase} {ctxl} Liga (edición)")
            vista("ui.ligaEdicion = false; ui.tab = 'equipo'; ui.subEquipo = 'rankings'; render()", f"{fase} {ctxl} Equipo")
            vista("ui.subEquipo = 'jugadores'; render()", f"{fase} {ctxl} Jugadores")
            for e in ev("ligaPrincipal().equipos.map(e => e.id)")[:3] + ev("ligaPrincipal().equipos.map(e => e.id)")[-2:]:
                vista(f"cerrarTodo(); abrirFichaEquipo('{e}')", f"{fase} {ctxl} ficha {e}")
            vista("cerrarTodo(); abrirJornada(1)", f"{fase} {ctxl} jornada 1")
            vista("cerrarTodo(); abrirJornada(13)", f"{fase} {ctxl} jornada 13")
        vista("cerrarTodo(); ui.ctx = 'mun'; ui.tab = 'grupos'; render()", f"{fase} Otros grupos")
        for i in range(ev("document.querySelectorAll('[data-action=\"sub-grupo\"]').length")):
            pg.locator('[data-action="sub-grupo"]').nth(i).click(); W(250); mira(f"{fase} grupo {i}")
        for pid in jugados[:4]:
            vista(f"cerrarTodo(); abrirDetalleGay('{pid}')", f"{fase} detalle {pid}")
        if proximo:
            vista(f"cerrarTodo(); abrirPartidoGay('{proximo}')", f"{fase} próximo partido {proximo}")
            vista(f"cerrarTodo(); abrirConvocatoria('{proximo}')", f"{fase} convocatoria {proximo}")
        for j in ev("datos.jugadores.map(j => j.id)")[:3]:
            vista(f"cerrarTodo(); abrirFichaJugador('{j}')", f"{fase} jugador {j}")
        for pid in [k for k in ACTAS if ACTAS[k].get('goles')][:3]:
            vista(f"cerrarTodo(); ui.ctx = 'fed'; abrirActa('{pid}')", f"{fase} acta {pid}", 600)
        vista("cerrarTodo(); abrirAjustes()", f"{fase} Ajustes")
        vista("cerrarTodo(); abrirManual()", f"{fase} Manual")
        vista("cerrarTodo(); ui.ctx = 'mun'; abrirFiltroEquipos()", f"{fase} filtro de equipos")
        vista("cerrarTodo(); abrirFichaEquipo('gay')", f"{fase} ficha de Gayolas"); vista("abrirPartidosDeEquipo('gay')", f"{fase} partidos de Gayolas", 600)
        if fase == 'edición':
            for pid in jugados[:2] + ([proximo] if proximo else []):
                vista(f"cerrarTodo(); abrirEditar('{pid}')", f"{fase} editar {pid}")
            for j in ev("datos.jugadores.map(j => j.id)")[:2]:
                vista(f"cerrarTodo(); abrirJugador('{j}')", f"{fase} editar jugador {j}")
            vista("cerrarTodo(); abrirEquipos()", f"{fase} equipos")
            vista("cerrarTodo(); abrirCampos()", f"{fase} campos")
            vista("cerrarTodo(); abrirAjustesPuntos()", f"{fase} ajustes de puntos")
            vista("cerrarTodo(); abrirExportar()", f"{fase} exportar")
            if jugados:
                vista(f"cerrarTodo(); abrirDetalleGay('{jugados[0]}')", f"{fase} detalle (edición)")
                if pg.locator('.ov [data-action="det-editar"]').count():
                    pg.locator('.ov [data-action="det-editar"]').first.click(); W(300); mira(f"{fase} detalle › editar")
    recorrer('consulta')
    ev("modoEdicion = true; render()")
    recorrer('edición')
    for c in colados: print("   ", c)
    ok(not colados, f"Ningún texto se cuela como HTML ({len(colados)} pantallas con problemas)")
    ok(not ev("window.__xss"), "No se ha ejecutado código de los datos")
    ok('</script><script>window.__xss' not in HTML, "Un «</script>» en los datos queda escapado en app.html")
    csp = ev("window.__csp")
    ok(not csp, f"La política de seguridad (CSP) no bloquea nada de la app {csp[:3]}")
    # Y sí bloquea lo que no es de la app: un atributo onerror metido a mano no se ejecuta
    ev("document.body.insertAdjacentHTML('beforeend', '<img src=x id=prueba-csp onerror=\"window.__xss2 = 1\">')"); W(400)
    ok(not ev("window.__xss2") and any('script-src' in x for x in ev("window.__csp")), "La CSP bloquea código que no sea el de la app")
    ev("document.getElementById('prueba-csp').remove(); window.__csp = []")
    # Publicar desde el móvil (Ajustes › Publicar en GitHub): el app.html nuevo lleva la misma CSP y el mismo script
    nuevo = ev("generarHtml(new Date().toISOString())")
    meta = lambda h: h.split('Content-Security-Policy" content="')[1].split('"')[0]
    ok(meta(nuevo).replace('&#39;', "'") == meta(HTML), "El app.html que genera el móvil lleva la misma CSP")
    ok(nuevo.count('@@DATOS_INICIALES_INICIO@@') == 1 and '</script><script>window.__xss' not in nuevo, "…y sus datos, con «<» escapado")
    p2 = ctx.new_page(); p2.on('pageerror', lambda e: errs.append('generado: ' + str(e)))
    ctx.unroute('**/Gayolas/app.html*'); ctx.route('**/Gayolas/app.html*', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=nuevo))
    p2.goto(URL); p2.wait_for_timeout(1200)
    ok(p2.evaluate("typeof datos === 'object' && datos.equipos.length > 0 && !window.__xss") and not p2.evaluate("window.__csp"),
       f"El app.html generado arranca sin bloqueos de la CSP {p2.evaluate('window.__csp')[:2]}")
    ok(not errs, f"Sin errores de página {errs[:3]}")
    b.close()
print("RESULTADO", res)
