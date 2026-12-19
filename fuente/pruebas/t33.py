# Dos ligas: Liga Municipal Chamartín y Federación (Inicio en parqué, Clasificación, Partidos y Equipo)
from playwright.sync_api import sync_playwright
import datetime
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':740}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-16T19:20:00+01:00'))
    ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); W(900)
    ok(pg.get_attribute('.ctx-seg__btn[data-v="mun"]','aria-pressed')=='true' and pg.locator('.home-prox .esc-dest').count()==1, 'liga municipal: Inicio de Gayolas con el escudo de Chamberí')
    ok(pg.locator('.ctx-seg__btn').count()==2 and pg.inner_text('.ctx-seg').replace('\n',' ')=='Chamartín Federación', 'arriba: Chamartín | Federación')
    pg.click('.ctx-seg__btn[data-v="fed"]'); W(800)
    ok(ev("ui.ctx")=='fed' and ev("overlays.length")==0 and pg.get_attribute('.ctx-seg__btn[data-v="fed"]','aria-pressed')=='true', 'un toque: Federación')
    # Inicio de la Federación
    card=pg.locator('.home-prox--madera')
    ok(card.count()==1, 'tarjeta del próximo partido en parqué')
    t=card.inner_text(); print(t.replace('\n',' | '))
    ok('J13' in t and 'Escurialense' in t and 'sáb 19 dic' in t and '19:00' in t and 'Zaburdón' in t, 'próximo partido de Chamberí: rival, día, hora y pabellón')
    ok(pg.locator('.home-prox--madera .esc-dest--gay.esc-dest--verde').count()==1, 'escudo de Gayolas con borde verde (otro día)')
    filas=[x.split('\n')[0] for x in ev("[...document.querySelectorAll('.home-clas tbody tr:not(.sep)')].map(r=>r.innerText)")]
    nombres=ev("[...document.querySelectorAll('.home-clas tbody tr:not(.sep) .eq-btn')].map(b=>b.textContent)")
    ok(nombres==['Futsal Sanse','Pilaristas','FS Chamberí'] and pg.locator('.home-clas .row-gay').count()==1 and pg.locator('.home-clas .pos--top').count()==0, 'clasificación resumida: 2 primeros + Chamberí, sin resaltar los primeros')
    tira=ev("[...document.querySelectorAll('.home-temp .tira__j')].map(b=>b.className.match(/tira--(\\w+)/)[1])")
    ok(len(tira)==30 and tira[:12]==['D','E','V','D','E','D','V','V','E','D','E','V'] and tira[12]=='prox', 'temporada: 30 jornadas con los resultados de Chamberí')
    ok(ev("[...document.querySelectorAll('.tira')].every(t=>t.scrollWidth<=t.clientWidth)"), 'la tira cabe (dos filas por vuelta)')
    pg.screenshot(path='shots/550_fed_inicio.png')
    pg.click('.home-temp .tira__j >> nth=11'); W(500)
    ok('Jornada 12' in pg.inner_text('.ov') and 'FS Chamberí' in pg.inner_text('.ov'), 'tocar una jornada: la jornada de la Federación'); ev('cerrarTodo()'); W(400)
    pg.click('.home-prox__abrir'); W(900)
    ok('Escurialense' in pg.inner_text('.ov') and 'cuando se juegue' in pg.inner_text('.ov'), 'tocar la tarjeta: el partido (acta cuando se juegue)'); ev('cerrarTodo()'); W(400)
    # Clasificación › equipo → Partidos › Liga de la Federación filtrado
    pg.click('.nav-btn[data-tab="clasificacion"]'); W(400)
    ok(pg.locator('.standings .row-gay').count()==1 and pg.locator('h2.titulo-seccion').count()==1, 'Clasificación de la Federación')
    pg.click('.standings tbody tr:has-text("Pilaristas") .eq-btn'); W(600)
    ok(pg.locator('.ov--ficha .vueltas--finde').count()==1 and 'Federación' in pg.inner_text('.ov--ficha .ficha__liga'), 'tocar un equipo: su ficha de la Federación')
    pg.click('.ov--ficha [data-action="ficha-partidos"]'); W(900)
    ok(ev("ui.tab")=='partidos' and ev("ui.subPartidos")=='liga' and ev("ui.filtroFed.e.length")==1 and 'Pilaristas' in pg.inner_text('.liga-eq-btn'), 'tocar un equipo: sus partidos en la Federación')
    ok(ev("ui.filtroLiga.e.length")==0, 'sin tocar los filtros de la liga municipal')
    pg.click('#btn-atras'); W(500); ok(ev("ui.tab")=='clasificacion', 'atrás vuelve a la clasificación')
    # Partidos: Calendario | Liga | Vista cruzada
    pg.click('.nav-btn[data-tab="partidos"]'); W(400)
    ok(pg.inner_text('.tabs').split('\n')==['Calendario','Liga','Vista cruzada'], 'Partidos: Calendario, Liga y Vista cruzada')
    pg.click('.cal__d.cal--prox'); W(500); ok('Jornada 13' in pg.inner_text('.ov') and 'Escurialense' in pg.inner_text('.ov'), 'calendario: abre la jornada de la Federación'); ev('cerrarTodo()'); W(400)
    pg.click('[data-action="sub-partidos"][data-v="liga"]'); W(600)
    pg.click('.liga-gay-btn'); W(500)
    ok(pg.locator('.vfila').count()==30 and ev("ui.filtroFed.gay"), 'Liga: escudo de Chamberí, solo sus partidos')
    pg.click('[data-action="sub-partidos"][data-v="cruzada"]'); W(400); ok(pg.locator('.xgay').count()>=30, 'Vista cruzada con Chamberí resaltado')
    # Equipo con el escudo
    ok(pg.locator('#app-nav [data-tab="equipo"] use[href="#i-escudo-fed"]').count()==1, 'Equipo con el escudo de Chamberí')
    # Volver a la municipal: misma sección
    pg.click('.ctx-seg__btn[data-v="mun"]'); W(600)
    ok(ev("ui.tab")=='partidos' and pg.get_attribute('.ctx-seg__btn[data-v="mun"]','aria-pressed')=='true' and pg.locator('#app-nav [data-tab="grupos"]').count()==1, 'vuelta a la municipal en Partidos, con Otros grupos')
    print('ERRS', errs); print('RESULTADO', res); b.close()
