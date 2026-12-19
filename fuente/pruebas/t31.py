# Federación: acta de cada partido (goles, tarjetas, alineaciones) desde federacion_actas.json
from playwright.sync_api import sync_playwright
import datetime
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':740}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='allow')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-16T18:30:00+01:00'))
    ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); W(1200)
    ev("cambiarContexto('fed')"); W(400); pg.click('.nav-btn[data-tab="partidos"]'); W(400); pg.click('[data-action="sub-partidos"][data-v="liga"]'); W(600)
    # J12 jugada: Chamberí 4-1 Parque Norte
    ev("document.querySelector('.liga-jor[data-j=\"12\"]').scrollIntoView()"); W(300)
    fila=pg.locator('.liga-jor[data-j="12"] .match:has-text("FS Chamberí") .match__abrir')
    ok(fila.get_attribute('data-action')=='acta', 'el partido abre su acta')
    fila.click(); W(1200)
    t=pg.inner_text('.ov'); print(t[:500].replace('\n',' | '))
    ok('4 - 1' in t and 'Goles' in t and 'Jose Milla Lopez-Asiain' in t, 'goles con jugador')
    ok("4'" in t and '1-0' in t and 'en propia puerta' in t, 'minuto, marcador y gol en propia puerta')
    ok(pg.locator('.ov .tarj').count()>=9 and 'Tarjetas' in t, 'tarjetas')
    ok(pg.locator('.ov .acta-col').count()==2 and pg.locator('.ov .acta-jug').count()>=20 and 'suplentes' in t.lower(), 'alineaciones de los dos equipos')
    ok('no jugó' in t and 'Entrenador' in t and 'Árbitros' in t, 'no jugó, entrenador y árbitros')
    ok(pg.locator('.ov a[href*="acta-partido/5575369"]').count()==1, 'enlace al acta de la RFFM')
    ok(ev("[document.querySelector('.ov:last-child .ov__body').scrollWidth, document.querySelector('.ov:last-child .ov__body').clientWidth]")[0]<=360, 'cabe en 360')
    pg.screenshot(path='shots/510_acta_arriba.png')
    ev("document.querySelector('.ov .acta-cols').scrollIntoView()"); W(200); pg.screenshot(path='shots/511_acta_alineaciones.png')
    ev('cerrarTodo()'); W(400)
    # Partido por jugar
    ev("abrirActa('fed_j14p1')"); W(800)
    ok('cuando se juegue' in pg.inner_text('.ov'), 'por jugar: el acta estará cuando se juegue'); ev('cerrarTodo()'); W(300)
    # Partido sin datos en la RFFM
    ev("abrirActa('fed_j02p7')"); W(800)
    ok('no tiene el detalle' in pg.inner_text('.ov'), 'sin datos en la RFFM'); ev('cerrarTodo()'); W(300)
    # Sin conexión: sigue viéndose (lo guardó el trabajador)
    pg.reload(); W(1200); ctx.set_offline(True); pg.reload(); W(1500)
    ev("abrirActa('fed_j12p7')"); W(1200)
    ok('Jose Milla' in pg.inner_text('.ov'), 'sin conexión: el acta sigue disponible')
    ctx.set_offline(False)
    print('ERRS', errs); print('RESULTADO', res); b.close()
