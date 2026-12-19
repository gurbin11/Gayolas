# Inicio: escudo de FS Chamberí en el próximo partido (verde / amarillo / rojo) y su detalle; Federación en Calendario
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
    g=ev("(()=>{const p=proximoGay(); return [p.id, p.fecha]})()"); c=ev("(()=>{const p=proximoDestacado(); return [p.id, p.fecha]})()"); print('Gayolas', g, 'Chamberí', c)
    clase=lambda: ev("(document.querySelector('.home-prox .esc-dest')||{}).className||''")
    ok('esc-dest--verde' in clase(), 'otro día: borde verde')
    pg.screenshot(path='shots/460_inicio_chamberi.png')
    al=pg.get_attribute('.home-prox__abrir','aria-label'); print(al); ok('FS Chamberí' in al, 'la tarjeta lo dice en su etiqueta')
    # Detalle al abrir la tarjeta: antes de «Ver jornada»
    pg.click('.home-prox__abrir'); W(500)
    t=pg.inner_text('.ov'); print(t[t.find('FS Chamberí'):t.find('FS Chamberí')+160].replace('\n',' | '))
    ok(pg.locator('.ov .dest-prox').count()==1 and 'Escurialense' in t and 'sáb 19 dic · 19:00' in t and 'Zaburdón' in t, 'detalle de Chamberí: fecha, hora, rival y pabellón')
    ok(ev("(()=>{const d=document.querySelector('.ov .dest-prox'), j=document.querySelector('.ov [data-action=jornada]'); return !!(d.compareDocumentPosition(j) & Node.DOCUMENT_POSITION_FOLLOWING)})()"), 'va antes de «Ver jornada»')
    ev("document.querySelector('.ov .dest-prox').scrollIntoView({block:'center'})"); W(200); pg.screenshot(path='shots/461_conv_chamberi.png')
    ev('cerrarTodo()'); W(300)
    # Mismo día y horas: amarillo y rojo
    dG=g[1][:10]; hG=g[1][11:16]; print('Gayolas día', dG, hG)
    def poner(f):
        ev(f"partidoPorId('{c[0]}').fecha = '{f}'; recalcular(); render()"); W(250); return clase()
    def mas(h, m=0):
        x=datetime.datetime.fromisoformat(g[1]) + datetime.timedelta(hours=h, minutes=m); return x.strftime('%Y-%m-%dT%H:%M')
    ok('amarillo' in poner(mas(4)), 'mismo día, 4 h después: amarillo')
    ok('rojo' in poner(mas(2)), 'Chamberí 2 h después: rojo')
    ok('rojo' in poner(mas(1)), 'Chamberí 1 h después: rojo')
    ok('amarillo' in poner(mas(2,15)), 'Chamberí 2 h 15 después: amarillo')
    ok('rojo' in poner(mas(-3)), 'Gayolas 3 h después: rojo')
    ok('amarillo' in poner(mas(-3,-30)), 'Gayolas 3 h 30 después: amarillo')
    pg.screenshot(path='shots/462_inicio_amarillo.png')
    ok('pend' in poner(dG), 'sin hora (por confirmar): gris')
    ok('verde' in poner(c[1]), 'vuelve a otro día: verde')
    # Federación se abre en Calendario
    pg.click('.nav-btn[data-tab="grupos"]'); W(400)
    ok(ev("ui.subGrupo")=='clasificacion' and pg.inner_text('.appbar__liga')=='Sábado Mañana 1', 'Otros grupos: primer grupo, en Clasificación')
    pg.click('[data-action="sub-grupo"][data-v="calendario"]'); W(300)
    (pg.click('.appbar__liga'), pg.wait_for_timeout(400), pg.click('.ov [data-action="elegir"][data-v="sm2"]'), pg.wait_for_timeout(600)); W(300); ok(ev("ui.subGrupo")=='calendario', 'otros grupos mantienen la sección')
    print('ERRS', errs); print('RESULTADO', res); b.close()
