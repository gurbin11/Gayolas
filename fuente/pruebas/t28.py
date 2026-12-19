# Convocatorias de los próximos partidos: el de FS Chamberí de ese fin de semana; Federación sin los dos primeros resaltados
from playwright.sync_api import sync_playwright
import datetime
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':740}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id='Europe/Madrid')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-16T15:30:00+01:00'))
    ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    pg.goto('file:///home/claude/out/app.html'); W(700)
    def conv(pid):
        ev(f"abrirConvocatoria('{pid}')"); W(400)
        d=pg.locator('.ov .dest-prox'); t=d.inner_text().replace('\n',' | ') if d.count() else ''
        c=d.get_attribute('class') if d.count() else ''
        return t, c
    t,c=conv('j09p2'); print(t); ok('dest-prox--verde' in c and 'sáb 9 ene · 19:45' in t, 'J9 (10 ene): Chamberí el sábado 9, verde')
    pg.screenshot(path='shots/470_conv_j9.png'); ev('cerrarTodo()'); W(300)
    t,c=conv('j10p4'); print(t); ok('dest-prox--pend' in c and 'por confirmar' in t, 'J10 (17 ene): por confirmar, gris')
    ev('cerrarTodo()'); W(300)
    t,c=conv('j17p5'); print(t); ok('No juega ese fin de semana' in t, 'J17 (14 mar): la Federación no tiene jornada')
    ev('cerrarTodo()'); W(300)
    # Mismo día: amarillo y rojo en una convocatoria que no es la siguiente
    ev("partidoPorId('fed_j14p8').fecha='2027-01-10T16:00'; recalcular()"); t,c=conv('j09p2'); ok('dest-prox--amarillo' in c, 'mismo día, 6 h después: amarillo'); ev('cerrarTodo()'); W(200)
    ev("partidoPorId('fed_j14p8').fecha='2027-01-10T11:30'; recalcular()"); t,c=conv('j09p2'); ok('dest-prox--rojo' in c, '1 h 30 después: rojo')
    pg.screenshot(path='shots/471_conv_rojo.png'); ev('cerrarTodo()'); W(200)
    ev("partidoPorId('fed_j14p8').fecha='2027-01-09T19:45'; recalcular()")
    # Desde Partidos › Liga (escudo de Gayolas): la convocatoria de una tarjeta
    pg.click('.nav-btn[data-tab="partidos"]'); W(300); ev("ui.subPartidos='liga'; render()"); W(300); pg.click('.liga-gay-btn'); W(400)
    pg.click('.vfila__abrir[data-action="convocatoria"][data-id="j12p3"]', position={'x':14,'y':10}); W(400)
    ok(pg.locator('.ov .dest-prox--verde').count()==1 and 'sáb 30 ene' in pg.inner_text('.ov .dest-prox'), 'desde las tarjetas de Gayolas')
    ev('cerrarTodo()'); W(300)
    # Partido ya jugado: sin el bloque
    past=ev("partidosGay().find(p=>esPasado(situacion(p))).id"); ev(f"abrirPartidoGay('{past}')"); W(400)
    ok(pg.locator('.ov .dest-prox').count()==0, 'partido jugado: sin Chamberí'); ev('cerrarTodo()'); W(300)
    # Clasificación de la Federación: sin los dos primeros resaltados; los grupos municipales, sí
    ev("cambiarContexto('fed')"); W(400); pg.click('.nav-btn[data-tab="clasificacion"]'); W(300)
    ok(pg.locator('.standings .row-top, .standings .pos--top, .standings .fila-corte').count()==0, 'Federación: sin los dos primeros resaltados')
    ok(pg.locator('.standings .row-gay').count()==1, 'Chamberí sigue resaltado')
    pg.screenshot(path='shots/472_fed_clasif.png')
    ev("cambiarContexto('mun')"); W(300); pg.click('.nav-btn[data-tab="grupos"]'); W(400); pg.click('[data-action="sub-grupo"][data-v="clasificacion"]'); W(300)
    ok(pg.locator('.standings .row-top').count()==2 and pg.locator('.standings .fila-corte').count()==1, 'Sábado Mañana 1: los dos primeros, como antes')
    print('ERRS', errs); print('RESULTADO', res); b.close()
