# Punto de la rueda (cambios sin publicar) y jornadas de la Federación enteras en la pantalla, sin scroll.
from playwright.sync_api import sync_playwright

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs = []
    def abre(w, h):
        ctx = b.new_context(viewport={'width': w, 'height': h}, service_workers="block", has_touch=True, is_mobile=True, timezone_id='Europe/Madrid')
        ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); pg.wait_for_timeout(900)
        return pg
    pg = abre(360, 740); ev, W = pg.evaluate, pg.wait_for_timeout
    # visible de verdad: pintado y sin transparencia
    punto = lambda: ev("(()=>{const c=getComputedStyle(document.querySelector('#btn-ajustes'),'::before'); return c.content !== 'none' && c.opacity === '1' && parseFloat(c.width) >= 8})()")

    # --- punto de la rueda
    ok(not punto(), "Sin cambios: sin punto")
    ev("guardar()"); ok(not punto(), "Un jugador sin contraseña no lo ve, aunque su móvil tenga cambios")
    ev("(()=>{almacen.cambios=false; modoEdicion=true; guardar(true); render();})()"); ok(not punto(), "En modo edición y todo publicado: sin punto")
    ev("(()=>{detalle('j07p2').arbitro='Prueba'; guardarPronto();})()")
    ok(punto() and 'sin publicar' in pg.get_attribute('#btn-ajustes', 'aria-label'), "Al cambiar algo sale al momento")
    ev("(()=>{ui.ctx=LIGA_FED; render();})()"); ok(punto(), "También en la Federación")
    ev("(()=>{ui.ctx='mun'; modoEdicion=false; localStorage.setItem(CLAVE_RECORDAR, huellaVigente()); render();})()")
    ok(punto(), "Fuera del modo edición, con la contraseña recordada, sigue")
    pg.reload(); W(900); ok(punto(), "Y al volver a abrir la app")
    pg.tap('#btn-ajustes'); W(450)
    ok(pg.locator('.ov .lista-acc > button').first.get_attribute('data-action') == 'publicar-pendiente', "Ajustes: «Publicar en GitHub», lo primero")
    pg.tap('.ov [data-action="publicar-pendiente"]'); W(500)
    ok(ev("modoEdicion && overlays.length === 2") and 'GitHub' in pg.inner_text('.ov:last-child .ov__title'), "Entra en modo edición y abre la publicación")
    ev("(()=>{almacen.cambios=false; guardar(true);})()"); ok(not punto(), "Al quedar publicado, desaparece")

    # --- jornadas de la Federación
    for w, h in ((360, 640), (360, 740), (412, 915)):
        pg = abre(w, h); mal = []
        for j in range(1, 31):
            pg.evaluate(f"abrirJornada({j}, {{grupo: LIGA_FED}})"); pg.wait_for_timeout(380)   # hasta que acaba de subir
            r = pg.evaluate("""() => { const c = document.querySelector('.ov:last-child .ov__body'), f = [...c.querySelectorAll('.match')], ult = f[f.length - 1].getBoundingClientRect();
              return { n: f.length, scroll: c.scrollHeight - c.clientHeight, ancho: c.scrollWidth - c.clientWidth, dentro: ult.bottom <= innerHeight,
                letra: Math.min(...[...c.querySelectorAll('.match__team, .match__meta')].map(e => parseFloat(getComputedStyle(e).fontSize))),
                cortados: [...c.querySelectorAll('.match__team')].filter(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().width > e.clientWidth - 7; }).map(e => e.textContent) }; }""")
            if r['n'] != 8 or r['scroll'] > 0 or r['ancho'] > 0 or not r['dentro'] or r['letra'] < 14 or r['cortados']: mal.append((j, r))
            pg.evaluate("history.back()"); pg.wait_for_timeout(330)
        ok(not mal, f"{w}×{h}: las 30 jornadas, con sus 8 partidos sin scroll, letra de 14 px y nombres enteros {mal[:2]}")
    pg.evaluate("abrirJornada(8, {grupo: LIGA_FED})"); pg.wait_for_timeout(400)
    pg.locator('.ov .match__abrir').first.tap(position={'x': 8, 'y': 8}); pg.wait_for_timeout(500)
    ok(pg.evaluate("overlays.length") == 2, "Al tocar un partido se abre su acta")
    ok(not errs, f"Sin errores de página {errs[:3]}")
    b.close()
print(res)
