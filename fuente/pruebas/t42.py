# Ficha de un partido jugado de Gayolas: marcador con escudos, etiqueta V/E/D y descanso, y goles en una lista por partes.
# Depende de los datos de diciembre de 2026: J7 Gayolas 7-2 Cebollitas (descanso 5-1, 9 goles apuntados) y
# J6 Catacrokers 1-6 Gayolas (descanso 1-3).
from playwright.sync_api import sync_playwright
import datetime

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs = []
    ctx = b.new_context(viewport={'width': 360, 'height': 740}, service_workers="block")
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-19T12:00:00+01:00'))
    pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); pg.wait_for_timeout(900)

    pg.evaluate("abrirDetalleGay('j07p2')"); pg.wait_for_timeout(400)
    md = pg.locator('.ov .md--gay').last
    ok(md.locator('.md-esc .ic--escudo').count() == 1 and md.locator('.md-esc--txt').inner_text() == "CEB", "Marcador: escudo de Gayolas y círculo CEB")
    ok(md.locator('.md-res--V').inner_text() == "Victoria", "Marcador: etiqueta Victoria")
    ok(md.locator('.md-desc').inner_text() == "Descanso 5-1", "Marcador: descanso")
    ok(md.locator('.md-menos').inner_text() == "2", "Marcador: el número del que pierde, en gris")
    ok(pg.locator('.ov .md-chips').count() == 0 and pg.locator('.ov .tl').count() == 0, "Sin la fila aparte de Victoria ni la línea central")
    filas = pg.locator('.ov .gl-fila')
    ok(filas.count() == 9, f"Goles: 9 filas ({filas.count()})")
    partes = pg.eval_on_selector_all('.ov .gl-parte', "es => es.map(e => e.textContent)")
    ok(partes == ["1ª parte", "2ª parte"], f"Goles: cabeceras de las partes {partes}")
    f0 = filas.nth(0)
    ok(f0.locator('.gl-marc').inner_text() == "1-0" and f0.locator('.gl-marc b').inner_text() == "1", "Primer gol: 1-0, con el 1 en negrita")
    ok(f0.locator('.gl-q').inner_text() == "Pepe" and "Asistencia de" in f0.locator('small').inner_text(), "Primer gol: goleador y, debajo, la asistencia")
    riv = pg.locator('.ov .gl--riv')
    ok(riv.count() == 2 and riv.nth(0).locator('.gl-q').inner_text() == "Gol de Cebollitas", "Goles del rival: en gris, «Gol de Cebollitas»")
    ok(riv.nth(0).locator('.gl-marc b').inner_text() == "1", "Gol del rival: 3-1, con el 1 en negrita")
    ok(pg.evaluate("[...document.querySelectorAll('.ov .md--gay, .ov .gl')].every(e => e.scrollWidth <= e.clientWidth + 1)"), "Nada se sale a 360 px")
    pg.evaluate("cerrarTodo()"); pg.wait_for_timeout(300)

    pg.evaluate("abrirDetalleGay('j06p5')"); pg.wait_for_timeout(400)
    md = pg.locator('.ov .md--gay').last
    ok(md.locator('.md-esc--txt').inner_text() == "CAT" and md.locator('.md-menos').inner_text() == "1", "J6: Catacrokers a la izquierda (local), su 1 en gris")
    ok(pg.locator('.ov .gl--riv .gl-q').first.inner_text() == "Gol de Catacrokers", "J6: nombre corto del rival")
    pg.evaluate("cerrarTodo()"); pg.wait_for_timeout(300)

    # Gol en propia puerta: balón rojo
    pg.evaluate("""() => { const d = detalle('j07p2'); d.goles = d.goles.map(g => ({...g}));
      const r = d.goles.find(g => g.equipo !== 'gay'); r.goleador = 'pp:' + datos.jugadores[0].id; abrirDetalleGay('j07p2'); }""")
    pg.wait_for_timeout(400)
    pp = pg.locator('.ov .gl--riv').first
    ok(pp.locator('.gl-ic.ic--pp').count() == 1 and pp.locator('small').inner_text() == "En propia puerta", "Gol en propia puerta: balón rojo y la nota")
    col = pg.evaluate("getComputedStyle(document.querySelector('.ov .gl-ic.ic--pp')).color")
    ok(col == "rgb(198, 40, 40)", f"Balón rojo ({col})")
    ok(not errs, f"Sin errores de página {errs}")
    b.close()
print("RESULTADO", res)
