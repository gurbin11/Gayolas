# Goles al editar un partido de Gayolas: salen solos del resultado, se elige goleador y asistencia en una hoja y se ordenan
# arrastrando (con el dedo). El partido y sus goles los pone la prueba, así que no depende de los datos publicados.
from playwright.sync_api import sync_playwright
import datetime

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs = []
    ctx = b.new_context(viewport={'width': 360, 'height': 740}, service_workers="block", has_touch=True, is_mobile=True)
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); pg.wait_for_timeout(900)
    ev, W = pg.evaluate, pg.wait_for_timeout
    cdp = ctx.new_cdp_session(pg)
    def dedo(t, x=None, y=None): cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if x is None else [{'x': x, 'y': y}]})
    def arrastrar(fila, destino_y, soltar='touchEnd'):
        c = pg.locator(f'.ge[data-fila="{fila}"] .ge__asa').bounding_box(); x, y = c['x'] + 20, c['y'] + c['height'] / 2
        dedo('touchStart', x, y); W(380)   # hay que mantener pulsado
        for k in range(1, 11): dedo('touchMove', x, y + (destino_y - y) * k / 10); W(16)
        W(80); dedo(soltar); W(200)
    filas = lambda: pg.eval_on_selector_all('.ge', 'es => es.map(e => e.dataset.fila)')
    marc = lambda: pg.eval_on_selector_all('.ge .ge__marc', 'es => es.map(e => e.textContent)')
    goles = lambda: ev("datos.detalleGayolas.j05p2 ? datos.detalleGayolas.j05p2.goles : []")
    hoja = '.ov:last-child '
    def abre():
        ev("abrirDetalleGay('j05p2')"); W(400); pg.tap(hoja + '[data-action="det-editar"]'); W(300)
        ev("document.querySelector('.ge-lista') && document.querySelector('.ge-lista').closest('.sec').scrollIntoView({block:'start'})"); W(100)
    def resultado(l, v): ev(f"(()=>{{const p=partidoPorId('j05p2'); p.estado='jugado'; p.golesLocal={l}; p.golesVisitante={v}; recalcular(); refrescarOverlays();}})()"); W(150)
    ev("(()=>{delete datos.detalleGayolas.j05p2; almacen.cambios=false; modoEdicion=true; render();})()")
    resultado(3, 1)

    # --- salen solos
    abre()
    ok(filas() == ['gay1', 'gay2', 'gay3', 'rival1'] and marc() == ['1-0', '2-0', '3-0', '3-1'], f"Salen los 4 goles del 3-1 {filas()} {marc()}")
    ok(pg.locator('.ge__falta').count() == 3 and pg.locator('[data-action="gol-nuevo"]').count() == 0, "Los de Gayolas preguntan quién marcó; no hay que añadirlos")
    ok(goles() == [] and not ev("almacen.cambios"), "Solo mirar no guarda nada")
    pg.tap(hoja + '[data-action="det-listo"] >> nth=0'); W(200)
    ok(goles() == [] and pg.locator('.ov .gl-fila').count() == 0, "«Listo» sin tocar nada tampoco")
    pg.tap(hoja + '[data-action="det-editar"]'); W(300)

    # --- hoja del gol
    pg.locator('.ge__abrir[data-g="gay1"]').scroll_into_view_if_needed(); pg.tap('.ge__abrir[data-g="gay1"]'); W(450)
    pg.tap(hoja + '[data-action="gol-de"][data-v="p05"]'); W(100)
    ok(pg.locator(hoja + '[data-action="gol-asis"][data-v="p05"]').is_disabled(), "Quien marca no puede darse la asistencia")
    pg.tap(hoja + '[data-action="gol-asis"][data-v="p02"]'); W(100)
    g = goles(); ok(len(g) == 4 and g[0]['goleador'] == 'p05' and g[0]['asistente'] == 'p02' and ev("almacen.cambios"), "Goleador y asistencia guardados con un toque")
    pg.tap(hoja + '[data-action="gol-siguiente"]'); W(150)
    ok('Gol 2 de 4' in pg.inner_text(hoja + '.ov-sub'), "Siguiente pasa al gol 2")
    pg.tap(hoja + '[data-action="gol-de"][data-v="p03"]'); W(100); pg.tap(hoja + '[data-action="gol-de"][data-v="p03"]'); W(100)
    ok(goles()[1]['goleador'] == 'desconocido', "Tocar otra vez el nombre lo quita")
    pg.tap(hoja + '[data-action="gol-siguiente"]'); W(100); pg.tap(hoja + '[data-action="gol-de"][data-v="pp"]'); W(100)
    ok(pg.locator(hoja + '[data-action="gol-siguiente"]').count() == 0, "En el último de Gayolas, solo «Listo»")
    pg.tap(hoja + '.ov__foot .btn--primary'); W(450)
    ok(pg.locator('.ge[data-fila="gay3"] .ic--pp').count() == 1, "En propia del rival: balón rojo")

    # --- ordenar con el dedo
    ev("document.querySelector('.ge-lista').closest('.sec').scrollIntoView({block:'start'})"); W(100)
    arrastrar('rival1', pg.locator('.ge[data-fila="gay1"]').bounding_box()['y'] + 4)
    ok(filas() == ['rival1', 'gay1', 'gay2', 'gay3'] and marc() == ['0-1', '1-1', '2-1', '3-1'], f"Arrastrar el del rival arriba del todo {filas()} {marc()}")
    ok([x['id'] for x in goles()] == ['rival1', 'gay1', 'gay2', 'gay3'] and goles()[1]['goleador'] == 'p05', "El orden se guarda y cada gol conserva su goleador")
    arrastrar('gay1', pg.locator('.ge[data-fila="gay3"]').bounding_box()['y'] + 40, 'touchCancel')
    ok(filas() == ['rival1', 'gay1', 'gay2', 'gay3'] and pg.locator('.ge--mueve').count() == 0, "Si el móvil corta el gesto, se queda como estaba")

    # --- deslizar la pantalla empezando en las rayas: no mueve ningún gol
    antes, y0 = filas(), ev("document.querySelector('.ge-lista').closest('.ov__body').scrollTop")
    c = pg.locator('.ge[data-fila="gay3"] .ge__asa').bounding_box(); x, y = c['x'] + 20, c['y'] + 26
    dedo('touchStart', x, y); W(40)
    for k in range(1, 16): dedo('touchMove', x, y - 10 * k); W(16)
    W(400); cogido = pg.locator('.ge--mueve').count(); dedo('touchEnd'); W(300)
    y1 = ev("document.querySelector('.ge-lista').closest('.ov__body').scrollTop")
    ok(filas() == antes and cogido == 0 and y1 - y0 > 80, f"Deslizar desde las rayas mueve la pantalla ({y1 - y0:.0f} px) y no los goles")
    ev("document.querySelector('.ge-lista').closest('.sec').scrollIntoView({block:'start'})"); W(100)
    y0 = ev("document.querySelector('.ge-lista').closest('.ov__body').scrollTop")
    c = pg.locator('.ge[data-fila="gay1"] .ge__asa').bounding_box(); dedo('touchStart', c['x'] + 20, c['y'] + 26); W(380)
    ok(pg.locator('.ge--mueve').count() == 1, "Al mantener pulsado, la línea se levanta")
    dedo('touchMove', c['x'] + 20, c['y'] + 36); W(50); dedo('touchMove', c['x'] + 20, c['y'] + 60); W(50); dedo('touchMove', c['x'] + 20, c['y'] + 26); W(50)
    ok(ev("document.querySelector('.ge-lista').closest('.ov__body').scrollTop") == y0, "Con el gol cogido, la pantalla no se mueve"); dedo('touchEnd'); W(200)
    ok(filas() == antes, "Dejarlo donde estaba no cambia nada")

    # --- descanso
    pg.tap('[data-action="gol-descanso"]'); W(200)
    ok(filas() == ['rival1', 'gay1', 'descanso', 'gay2', 'gay3'] and [x['parte'] for x in goles()] == [1, 1, 2, 2], "Poner el descanso reparte las partes")
    arrastrar('descanso', pg.locator('.ge[data-fila="gay2"]').bounding_box()['y'] + 50)
    ok(filas()[3] == 'descanso' and [x['parte'] for x in goles()] == [1, 1, 1, 2] and '2-1' in pg.inner_text('.descanso'), "Arrastrar el descanso cambia la parte y el marcador al descanso")
    pg.locator('.ge[data-fila="gay2"] .ge__asa').focus(); pg.keyboard.press('ArrowDown'); W(150)
    ok(filas() == ['rival1', 'gay1', 'descanso', 'gay2', 'gay3'] and ev("document.activeElement.dataset.g") == 'gay2', "También con las flechas del teclado, sin perder el foco")

    # --- el resultado cambia
    resultado(4, 0)
    ok(filas() == ['gay1', 'descanso', 'gay2', 'gay3', 'gay4'], f"4-0: se añade uno y se quita el vacío del rival {filas()}")
    pg.tap(hoja + '[data-action="det-listo"] >> nth=0'); W(200)
    ok(len(goles()) == 4 and pg.locator('.ov .gl-fila').count() == 4 and 'no cuadran' not in pg.inner_text('.ov .ov__body'), "Al dar a «Listo» quedan guardados y cuadran")
    pg.tap(hoja + '[data-action="det-editar"]'); W(200); resultado(1, 0)
    ok(filas() == ['gay1', 'descanso', 'gay3'] and pg.locator('.ov .aviso:has-text("más goles apuntados")').count() == 1, f"1-0: los que tienen goleador no se borran solos, se avisa {filas()}")
    pg.locator('.ge__abrir[data-g="gay3"]').scroll_into_view_if_needed(); pg.tap('.ge__abrir[data-g="gay3"]'); W(450)
    pg.tap(hoja + '[data-action="gol-quitar"]'); W(500)
    ok(filas() == ['gay1', 'descanso'] and pg.locator('.ov .aviso:has-text("más goles")').count() == 0, "Quitar el que sobra")

    # --- descanso escrito a mano: coloca los goles en su parte
    pg.evaluate("history.back()"); W(400)
    ev("(()=>{datos.detalleGayolas.j05p2 = null; delete datos.detalleGayolas.j05p2;})()"); resultado(3, 1); abre()
    pg.fill('input[data-input="descanso"][data-lado="local"]', '1'); pg.fill('input[data-input="descanso"][data-lado="visitante"]', '1')
    pg.locator('input[data-input="descanso"][data-lado="visitante"]').blur(); W(300)
    ok(filas() == ['gay1', 'rival1', 'descanso', 'gay2', 'gay3'] and marc()[2] == '1-1', f"Descanso 1-1 escrito: goles en su parte {filas()}")

    # --- minutos y sin resultado
    ev("(()=>{const d=fijarGoles(partidoPorId('j05p2')); d.goles.forEach((g,i)=>g.minuto=[5,9,25,30][i]); refrescarOverlays();})()"); W(100)
    ev("guardarOrdenGoles(partidoPorId('j05p2'), ['rival1','gay1','descanso','gay2','gay3'])"); W(100)
    aviso = False
    for _ in range(60):   # sale detrás de los avisos anteriores
        aviso = aviso or 'por su minuto' in ev("document.querySelector('#snackbar').textContent")
        if aviso: break
        W(250)
    ok(aviso and filas()[:2] == ['gay1', 'rival1'], "Con minutos mandan los minutos, y se avisa")
    ev("(()=>{const p=partidoPorId('j05p2'); delete datos.detalleGayolas.j05p2; p.estado='programado'; p.golesLocal=p.golesVisitante=null; recalcular(); refrescarOverlays();})()"); W(150)
    ok(pg.locator('.ge').count() == 0 and pg.locator('[data-action="gol-nuevo"]').count() == 2, "Sin resultado, se pueden añadir a mano")
    pg.locator('[data-action="gol-nuevo"][data-v="rival"]').tap(); W(100); pg.locator('[data-action="gol-nuevo"][data-v="gay"]').tap(); W(100)
    resultado(2, 1)
    ok(len(filas()) == 3 and marc() == ['0-1', '1-1', '2-1'], f"Al llegar el resultado se completan {marc()}")
    ok(ev("document.documentElement.scrollWidth") <= 360 and pg.evaluate("Math.min(...[...document.querySelectorAll('.ge__asa')].map(e => Math.min(e.offsetWidth, e.offsetHeight)))") >= 44, "Sin desbordar y el asa, de 44 px o más")
    ok(not errs, f"Sin errores de página {errs[:3]}")
    b.close()
print(res)
