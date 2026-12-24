# Flechas de la pantalla de jornada: anterior y siguiente, en la liga de Gayolas, en Otros grupos y en la Federación.
from playwright.sync_api import sync_playwright

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs = []
    ctx = b.new_context(viewport={'width': 360, 'height': 740}, service_workers="block", has_touch=True, is_mobile=True, timezone_id='Europe/Madrid')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); pg.wait_for_timeout(900)
    ev, W = pg.evaluate, pg.wait_for_timeout
    ant, sig = '.ov [data-action="jor-ir"][data-v="-1"]', '.ov [data-action="jor-ir"][data-v="1"]'
    titulo = lambda: pg.inner_text('.ov .ov__title')
    ids = lambda: pg.eval_on_selector_all('.ov .match__abrir', 'es => es.map(e => e.dataset.id)')
    partidos = lambda: pg.locator('.ov .match').count()

    for g, nombre in ((None, 'Gayolas'), ('sm1', 'Otro grupo'), ('fed', 'Federación')):
        calc = f"calcsGrupos['{g}']" if g else 'calc'
        js = ev(f"[...{calc}.jornadas.keys()].sort((a,b)=>a-b)"); esperados = ev(f"Object.fromEntries([...{calc}.jornadas].map(([k,j])=>[k,j.partidos.length]))")
        ev(f"abrirJornada({js[0]}, {{grupo: {repr(g) if g else 'null'}}})"); W(450)
        ok(pg.is_disabled(ant) and pg.is_enabled(sig), f"{nombre}: en la primera, sin anterior")
        vistas, mal = [titulo()], []
        for j in js[1:]:
            pg.tap(sig); W(40); vistas.append(titulo())
            if partidos() != esperados[str(j)]: mal.append(j)
        ok(vistas == [f'Jornada {j}' for j in js] and not mal and pg.is_disabled(sig), f"{nombre}: pasa por las {len(js)} con sus partidos y se para en la última {mal}")
        pg.tap(ant); W(60); ok(titulo() == f'Jornada {js[-2]}' and pg.is_enabled(sig), f"{nombre}: y vuelve a la anterior")
        pg.go_back(); W(450); ok(ev("overlays.length") == 0, f"{nombre}: atrás la cierra de una vez")

    # --- modo edición
    ev("(()=>{modoEdicion=true; render(); abrirJornada(9, {editar:true});})()"); W(450)
    pg.tap(ant); W(100); ok(titulo() == 'Jornada 8' and pg.locator('.ov .match--editable').count() == 5, "Editando, se sigue editando al cambiar de jornada")
    ev("refrescarOverlays()"); W(100); ok(titulo() == 'Jornada 8', "Si llegan datos nuevos, no salta a otra jornada")
    pg.go_back(); W(400); ev("(()=>{modoEdicion=false; render();})()")

    # --- desde la jornada de un partido, y tamaños
    ev("abrirJornada(13, {grupo: LIGA_FED})"); W(450)
    r = pg.locator('.ov [data-action="jor-ir"]').evaluate_all("es => es.map(e => { const b = e.getBoundingClientRect(); return [b.width, b.height, b.right]; })")
    ok(all(x[0] >= 44 and x[1] >= 44 and x[2] <= 360 for x in r), f"Flechas de 44 px o más y dentro de la pantalla {r}")
    ok(pg.get_attribute(sig, 'aria-label') == 'Jornada siguiente: la 14', "Con su etiqueta para lectores de pantalla")
    ok(ev("(()=>{const c=document.querySelector('.ov .ov__body'); return c.scrollHeight - c.clientHeight})()") <= 0, "La Federación sigue cabiendo sin scroll")
    ok(not errs, f"Sin errores de página {errs[:3]}")
    b.close()
print(res)
