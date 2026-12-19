# Aviso de resultados de jornada pendientes de actualización: en Inicio, una fila por liga municipal (Gayolas y
# Otros grupos) desde que acaba el último partido de su jornada hasta que llegan los resultados; arriba de cada
# Otro grupo, el suyo. Depende de los datos de diciembre de 2026 (J8: sábado 19 los grupos de sábado, domingo 20
# Gayolas y Domingo Mañana 2; sin resultado aún el aplazado de Sábado Mañana 1 del 11/12 ni el de Sábado Mañana 2 del 12/12).
from playwright.sync_api import sync_playwright
import datetime

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs = []
    def abrir(t):
        ctx = b.new_context(viewport={'width': 360, 'height': 740}, service_workers="block")
        ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.clock.install(time=datetime.datetime.fromisoformat(t))
        pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); pg.wait_for_timeout(900)
        return pg
    filas = lambda pg: [x.strip() for x in pg.eval_on_selector_all('.home-alerta__l', "es => es.map(e => e.textContent.replace(/\\s+/g, ' '))")]
    fila = lambda fs, liga: next((f for f in fs if f.startswith(liga + " ·")), "")

    # Sábado a mediodía: Sábado Mañana 1 aún juega su J8; solo los aplazados ya jugados sin resultado
    pg = abrir('2026-12-19T12:00:00+01:00'); fs = filas(pg); print("  ", fs)
    ok(pg.locator('.home-alerta--lista b').first.inner_text().strip() == "Resultados de jornada pendientes de actualización", "título del aviso")
    ok(pg.locator('.home-alerta__l').first.get_attribute('aria-label').startswith("Sábado Mañana 1: jornada 4, falta 1 resultado"), "lectores de pantalla: texto completo")
    ok(fila(fs, "Sábado Mañana 1").startswith("Sábado Mañana 1 · J4 ·"), "Sábado Mañana 1: su J8 aún se juega; solo el aplazado de la J4")
    ok(fila(fs, "Sábado Mañana 2") == "Sábado Mañana 2 · J5 · falta 1", "Sábado Mañana 2: el aplazado de la J5")
    ok(not fila(fs, "Gayolas") and not fila(fs, "Sábado Tarde") and not fila(fs, "Domingo Mañana 2"), "las ligas que aún no han jugado no salen")
    # Al tocar una liga se abre su jornada
    pg.locator('.home-alerta__l', has_text="Sábado Mañana 1").click(); pg.wait_for_timeout(600)
    t = pg.locator('.ov').last.inner_text()
    ok("Jornada 4" in t and ("Euskolegas" in t or "ALBATROS" in t or "JP FC" in t or "SANRA" in t), "abre la J4 de Sábado Mañana 1")
    pg.context.close()

    # Sábado por la tarde: acabada la J8 de los grupos de mañana; Sábado Tarde está jugando
    pg = abrir('2026-12-19T15:30:00+01:00'); fs = filas(pg); print("  ", fs)
    ok(fila(fs, "Sábado Mañana 1").startswith("Sábado Mañana 1 · J4 y J8 ·"), "Sábado Mañana 1: J4 y J8")
    ok(fila(fs, "Sábado Mañana 2").startswith("Sábado Mañana 2 · J5 y J8 ·"), "Sábado Mañana 2: J5 y J8")
    ok(not fila(fs, "Sábado Tarde"), "Sábado Tarde aún juega: sin aviso")
    # Arriba del Otro grupo, su aviso; en la Federación, ninguno
    pg.evaluate("ui.tab = 'grupos'; ui.grupo = 'sm1'; render()"); pg.wait_for_timeout(400)
    av = pg.locator('#vista .home-alerta--grupo')
    ok(av.count() == 1 and "Jornadas 4 y 8" in av.inner_text(), "Sábado Mañana 1 › aviso arriba con sus jornadas")
    pg.evaluate("ui.grupo = 'st'; render()"); pg.wait_for_timeout(300)
    ok(pg.locator('#vista .home-alerta--grupo').count() == 0, "Sábado Tarde › sin aviso")
    pg.context.close()

    # Domingo: Gayolas sale cuando acaba su último partido (13:00 → 14:00)
    pg = abrir('2026-12-20T13:30:00+01:00'); fs = filas(pg); print("  ", fs)
    ok(not fila(fs, "Gayolas"), "13:30: Gayolas aún juega su J8")
    ok(fila(fs, "Domingo Mañana 2").startswith("Domingo Mañana 2 · J8 ·") and fila(fs, "Sábado Tarde").startswith("Sábado Tarde · J8 ·"),
       "Domingo Mañana 2 (acabó a las 13:00) y Sábado Tarde (ayer) sí")
    pg.context.close()
    pg = abrir('2026-12-20T14:30:00+01:00'); fs = filas(pg)
    ok(fila(fs, "Gayolas") == "Gayolas · J8 · faltan 5", f"14:30: Gayolas, J8 sin resultados ({fila(fs, 'Gayolas')})")
    # Con los resultados puestos, desaparece
    pg.evaluate("""() => { datos.partidos.filter(p => p.jornada === 8).forEach(p => Object.assign(p, { estado: 'jugado', golesLocal: 2, golesVisitante: 1 }));
                          recalcular(); render(); }"""); pg.wait_for_timeout(300)
    ok(not fila(filas(pg), "Gayolas"), "con los resultados de la J8, Gayolas deja de salir")
    pg.context.close()

    print(errs); ok(not errs, 'sin errores de página')
    print(res)
