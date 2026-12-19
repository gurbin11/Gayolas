# Otros grupos: navegación, vistas y datos
from playwright.sync_api import sync_playwright
import sys
URL='file:///home/claude/work/gayolas.html'
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
W0=int(sys.argv[1]) if len(sys.argv)>1 else 360
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':W0,'height':740}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id='Europe/Madrid')
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'net::' not in m.text else None)
    pg.goto(URL); pg.wait_for_timeout(500)
    ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    sh=lambda n: pg.screenshot(path=f'shots/{n}_{W0}.png')
    # Barra inferior: 5 pestañas, textos enteros
    nav=ev("""[...document.querySelectorAll('.nav-btn')].map(b=>{const l=b.querySelector('.nav-lbl');return [l.innerText.replace('\\n',' '), l.scrollWidth<=l.clientWidth+1, Math.round(b.getBoundingClientRect().width)]})""")
    print(nav)
    ok(len(nav)==5 and all(x[1] for x in nav), 'barra inferior con 5 pestañas sin cortar el texto')
    pg.click('.nav-btn[data-tab="grupos"]'); W(400)
    ok(pg.inner_text('.appbar__title')=='Sábado Mañana 1', 'Otros grupos se abre en el primero (sin la Federación)')
    (pg.click('.appbar__liga'), pg.wait_for_timeout(400), pg.click('.ov [data-action="elegir"][data-v="sm1"]'), pg.wait_for_timeout(600)); W(400); pg.click('[data-action="sub-grupo"][data-v="clasificacion"]'); W(300); sh('300_grupos_clasif')
    ok(pg.inner_text('.appbar__title')=='Sábado Mañana 1', 'título con el grupo')
    pg.click('.appbar__liga'); W(400)
    ok(pg.locator('.ov [data-action="elegir"]').count()==4 and pg.locator('.ov [data-action="elegir"][data-v="fed"]').count()==0, '4 grupos para elegir, sin la Federación')
    ev('cerrarTodo()'); W(400)
    filas=pg.locator('.standings tbody tr').count(); ok(filas==12, f'clasificación con 12 equipos ({filas})')
    ok(pg.locator('.standings tbody tr.row-top').count()==2 and pg.locator('.pos--top').count()==2, 'dos primeros resaltados')
    ok(ev("document.documentElement.scrollWidth")<=W0, 'sin desplazamiento horizontal')
    for gid,n in [('sm2',11),('st',12),('dm2',9)]:
        pg.click('.appbar__liga'); W(400); pg.click(f'.ov [data-action="elegir"][data-v="{gid}"]'); W(600)
        ok(pg.locator('.standings tbody tr').count()==n, f'{gid}: {n} equipos'); sh(f'301_clasif_{gid}')
    (pg.click('.appbar__liga'), pg.wait_for_timeout(400), pg.click('.ov [data-action="elegir"][data-v="sm1"]'), pg.wait_for_timeout(600)); W(300)
    pg.click('[data-action="sub-grupo"][data-v="calendario"]'); W(300); sh('302_cal_sm1')
    nums=ev("[...document.querySelectorAll('.cal__d')].map(d=>d.querySelector('.cal__n').innerText)")
    print(nums[:20])
    ok(ev("document.documentElement.scrollWidth")<=W0, 'calendario sin desplazamiento horizontal')
    pg.click('[data-action="sub-grupo"][data-v="partidos"]'); W(400); sh('303_partidos_sm1')
    pg.click('[data-action="sub-grupo"][data-v="cruzada"]'); W(300); sh('304_cruzada_sm1')
    ok(ev("document.documentElement.scrollWidth")<=W0, 'cruzada sin desplazamiento horizontal de la página')
    print('xwrap', ev("(()=>{const x=document.querySelector('.xwrap');return [x.scrollWidth,x.clientWidth]})()"))
    (pg.click('.appbar__liga'), pg.wait_for_timeout(400), pg.click('.ov [data-action="elegir"][data-v="sm2"]'), pg.wait_for_timeout(600)); W(300); pg.click('[data-action="sub-grupo"][data-v="partidos"]'); W(400); sh('305_partidos_sm2')
    ok(pg.locator('.descansa').count()>0, 'descansos en Partidos')
    ev("window.scrollTo(0,0)"); W(200); (pg.click('.appbar__liga'), pg.wait_for_timeout(400), pg.click('.ov [data-action="elegir"][data-v="dm2"]'), pg.wait_for_timeout(600)); W(300); pg.click('[data-action="sub-grupo"][data-v="calendario"]'); W(300); sh('306_cal_dm2')
    print('ERRS', errs); print('RESULTADO', res); b.close()
