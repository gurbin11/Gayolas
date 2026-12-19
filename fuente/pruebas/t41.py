# Aviso de resultados de jornada pendientes de actualización. En Inicio de la liga municipal, solo el de Gayolas, desde
# que acaba el último partido de su jornada hasta que llegan los resultados. Cada Otro grupo lleva el suyo arriba, al
# entrar en él. Depende de los datos de diciembre de 2026 (19/12, 10:41): J8 el sábado 19 los grupos de sábado
# (Sábado Mañana 1 hasta las 14:00, Sábado Tarde de 15:00 a 20:00) y el domingo 20 Gayolas (último a las 13:00) y
# Domingo Mañana 2 (último a las 12:00); el aplazado de la J5 de Sábado Mañana 2 (12/12) sigue sin resultado.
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
    filas = lambda pg: [x.strip() for x in pg.eval_on_selector_all('#vista .home-alerta__l', "es => es.map(e => e.textContent.replace(/\\s+/g, ' '))")]
    def aviso_grupo(pg, g):
        pg.evaluate(f"ui.tab = 'grupos'; ui.grupo = '{g}'; render()"); pg.wait_for_timeout(300)
        av = pg.locator('#vista .home-alerta--grupo')
        return av.inner_text().replace('\n', ' ') if av.count() else ""
    def inicio(pg):
        pg.evaluate("ui.tab = 'inicio'; render()"); pg.wait_for_timeout(300)

    # Sábado a mediodía: hay pendientes en otros grupos (el aplazado de Sábado Mañana 2), pero Inicio no los enseña
    pg = abrir('2026-12-19T12:00:00+01:00'); fs = filas(pg); print("  ", fs)
    ok(fs == [] and pg.locator('#vista .home-alerta--lista').count() == 0, "Inicio: sin avisos de otros grupos")
    t = aviso_grupo(pg, 'sm2'); print("   sm2:", t)
    ok("5" in t, "Sábado Mañana 2 › su aviso arriba (el aplazado de la J5)")
    pg.context.close()

    # Sábado por la tarde: acabada la J8 de Sábado Mañana 1; Sábado Tarde aún juega
    pg = abrir('2026-12-19T15:30:00+01:00'); fs = filas(pg); print("  ", fs)
    ok(fs == [], "Inicio: tampoco ahora (Gayolas no ha jugado)")
    t = aviso_grupo(pg, 'sm1'); print("   sm1:", t)
    ok("8" in t, "Sábado Mañana 1 › aviso arriba con la J8")
    ok(aviso_grupo(pg, 'st') == "", "Sábado Tarde aún juega › sin aviso")
    inicio(pg); ok(filas(pg) == [], "al volver a Inicio, sigue sin avisos de otros grupos")
    pg.context.close()

    # Domingo: Domingo Mañana 2 ya acabó (último a las 12:00) y Gayolas aún juega
    pg = abrir('2026-12-20T13:30:00+01:00'); fs = filas(pg); print("  ", fs)
    ok(fs == [], "13:30: Gayolas aún juega su J8 y Domingo Mañana 2 no sale en Inicio")
    ok("8" in aviso_grupo(pg, 'dm2'), "Domingo Mañana 2 › su aviso arriba con la J8")
    pg.context.close()

    # Domingo 14:30: Gayolas acabó; solo su fila en Inicio
    pg = abrir('2026-12-20T14:30:00+01:00'); fs = filas(pg); print("  ", fs)
    ok(pg.locator('#vista .home-alerta--lista b').first.inner_text().strip() == "Resultados de jornada pendientes de actualización", "título del aviso")
    ok(fs == ["Gayolas · J8 · faltan 5"], f"14:30: solo Gayolas, J8 sin resultados ({fs})")
    ok(pg.locator('#vista .home-alerta__l').first.get_attribute('aria-label').startswith("Gayolas: jornada 8, faltan 5 resultados"), "lectores de pantalla: texto completo")
    pg.locator('#vista .home-alerta__l').first.click(); pg.wait_for_timeout(600)
    ok("Jornada 8" in pg.locator('.ov').last.inner_text(), "al tocarlo se abre la J8")
    pg.evaluate("cerrarTodo()"); pg.wait_for_timeout(500)
    # Con los resultados puestos, desaparece
    pg.evaluate("""() => { datos.partidos.filter(p => p.jornada === 8).forEach(p => Object.assign(p, { estado: 'jugado', golesLocal: 2, golesVisitante: 1 }));
                          recalcular(); render(); }"""); pg.wait_for_timeout(300)
    ok(filas(pg) == [], "con los resultados de la J8, el aviso desaparece")
    pg.context.close()

    print(errs); ok(not errs, 'sin errores de página')
    print(res)
