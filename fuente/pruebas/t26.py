# Otras ligas: Federación por defecto, FS Chamberí destacado y filtro con su escudo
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
    pg.click('.ctx-seg__btn[data-v="fed"]'); W(700)
    ok(pg.get_attribute('.ctx-seg__btn[data-v="fed"]','aria-pressed')=='true' and ev("[...document.querySelectorAll('#app-nav .nav-btn')].map(b=>b.dataset.tab).join()")=='inicio,clasificacion,partidos,equipo', 'Federación: Inicio, Clasificación, Partidos y Equipo')
    pg.click('.nav-btn[data-tab="clasificacion"]'); W(300)
    ok(ev("grupoPorId('fed').destacado")=='fed09', 'FS Chamberí destacado')
    fila=pg.locator('.standings tbody tr.row-gay')
    ok(fila.count()==1 and 'FS Chamberí' in fila.inner_text(), 'clasificación: FS Chamberí resaltado')
    pg.screenshot(path='shots/450_otras_clasif.png')
    # Calendario coloreado con sus resultados
    pg.click('.nav-btn[data-tab="partidos"]'); W(400)
    cls=ev("[...document.querySelectorAll('.cal__d')].map(x=>x.className.match(/cal--(\\w+)/)[1])"); print(cls)
    ok(sum(c in ('V','E','D') for c in cls)>=10, 'calendario con victorias/empates/derrotas de Chamberí')
    t=ev("[...document.querySelectorAll('.cal__d')].find(x=>x.querySelector('.cal__n').textContent==='20' && x.closest('.cal__mes').querySelector('.cal__mt').textContent==='Dic').innerText.replace(/\\n/g,' ')"); print('20 dic:', t)
    ok('J13' in t and 'S 19:00' in t, 'J13: día y hora de Chamberí')
    pg.screenshot(path='shots/451_otras_cal.png', full_page=True)
    # Partidos: filas resaltadas y filtro con el escudo
    (pg.click('.nav-btn[data-tab="partidos"]'), pg.wait_for_timeout(300), pg.click('[data-action="sub-partidos"][data-v="liga"]')); W(500)
    ok(pg.locator('.liga-jor[data-j="13"] .match.es-gay').count()==1 and pg.locator('.liga-jor[data-j="13"] .match.es-gay .es-propio').inner_text()=='FS Chamberí', 'partido de Chamberí resaltado en su jornada')
    btn=pg.locator('.liga-gay-btn'); ok(btn.count()==1 and btn.get_attribute('aria-label')=='Solo los partidos de FS Chamberí', 'botón del escudo')
    pg.screenshot(path='shots/452_otras_partidos.png')
    btn.click(); W(500)
    ms=pg.locator('.vfila'); n=ms.count()
    ok(n==30 and pg.locator('.vfila .es-propio').count()==0 and pg.locator('.vueltas--finde').count()==1, f'solo sus partidos ({n})')
    ok(pg.locator('.liga-eq-btn').is_disabled() and pg.get_attribute('.liga-gay-btn','aria-pressed')=='true', 'filtro de equipos desactivado mientras')
    print(pg.inner_text('.vueltas__cab').replace('\n',' '))
    pg.screenshot(path='shots/453_otras_chamberi.png')
    ev("window.scrollTo(0, 99999)"); W(200); pg.screenshot(path='shots/454_otras_chamberi_fin.png')
    btn=pg.locator('.liga-gay-btn'); btn.click(); W(400)
    ok(pg.locator('.match').count()>30, 'quitar el filtro: todos')
    # Vista cruzada
    (pg.click('.nav-btn[data-tab="partidos"]'), pg.wait_for_timeout(300), pg.click('[data-action="sub-partidos"][data-v="cruzada"]')); W(400)
    ok(pg.locator('.xgay').count()>=30, 'vista cruzada: Chamberí resaltado')
    # Otro grupo: sin escudo ni resaltado
    ev("cambiarContexto('mun')"); W(400); pg.click('.nav-btn[data-tab="grupos"]'); W(400); pg.click('[data-action="sub-grupo"][data-v="partidos"]'); W(300)
    ok(pg.locator('.liga-gay-btn').count()==0 and pg.locator('.match.es-gay').count()==0, 'Sábado Mañana 1: sin destacado')
    # Liga de Gayolas: su escudo sigue igual
    pg.click('#btn-atras'); W(600)   # salir de Otros grupos
    ok(pg.locator('#app-nav .nav-btn[data-tab="partidos"]').count()==1, 'al salir vuelve el menú principal')
    pg.click('.nav-btn[data-tab="partidos"]'); W(300); ev("ui.subPartidos='liga'; render()"); W(300)
    pg.click('.liga-gay-btn'); W(400)
    ok(ev("ui.filtroLiga.gay") and pg.locator('.vfila').count()==18, 'Gayolas: filtro de su escudo')
    print('ERRS', errs); print('RESULTADO', res); b.close()
