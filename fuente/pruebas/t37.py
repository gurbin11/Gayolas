# Actas: quién jugó (participación de la RFFM incompleta) y gol en propia en rojo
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
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-19T08:40:00+01:00'))
    ev=pg.evaluate; W=lambda t=400: pg.wait_for_timeout(t)
    pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); W(900)
    pg.click('.ctx-seg__btn[data-v="fed"]'); W(500)
    ev("abrirActa('fed_j07p6')"); W(1500)
    ok(pg.locator('.ov .acta-col').nth(1).locator('.acta-jug--no').count()==0, 'Chamberí-Lope: los suplentes del Lope ya no salen como «no jugaron»')
    ok(pg.locator('.ov .acta-col').nth(1).locator('.acta-nota').count()==1 and pg.locator('.ov .acta-col').nth(0).locator('.acta-nota').count()==0, 'aviso solo en el equipo cuyo banquillo no marcó el acta')
    cols=ev("[...document.querySelectorAll('.ov .ic--pp')].map(i=>getComputedStyle(i).color)")
    ok(len(cols)==2 and all(c=='rgb(198, 40, 40)' for c in cols), 'gol en propia: balón rojo en la lista de goles y junto al jugador')
    ev("cerrarTodo()"); W()
    # Un acta donde sí se marcó quién salió: se respeta (J12, Chamberí: 5 de 8 suplentes)
    ev("abrirActa('fed_j12p7')"); W(1500)
    ok(pg.locator('.ov .acta-col').nth(0).locator('.acta-jug--no').count()==3 and pg.locator('.ov .acta-nota').count()==0, 'acta con participación marcada: 3 suplentes que no salieron')
    ev("cerrarTodo()"); W()
    # Quien marca o ve tarjeta, jugó (aunque el acta diga lo contrario)
    n=ev("(()=>{let n=0;for(const a of Object.values(actasCache)){if(a.sin||!a.jug)continue;for(const e of ['l','v']){const o=e==='l'?'v':'l';const js=a.jug[e]||[];for(const x of a.goles||[]){const ed=x.t==='pp'?o:x.e;if(ed===e){const j=js.find(j=>j.n===x.n);if(j&&!j.jug)n++}}for(const x of a.tarjetas||[]){if(x.e===e){const j=js.find(j=>j.n===x.n);if(j&&!j.jug)n++}}}}return n})()")
    ok(n==0, 'nadie que marcó o vio tarjeta sale como que no jugó')
    # Estadísticas de Chamberí: J4 y J5 (banquillo sin marcar) cuentan
    pg.click('.nav-btn[data-tab="equipo"]'); W(1500)
    pj=ev("(()=>{const r=[...document.querySelectorAll('.ptable--fed tbody tr')].find(t=>t.innerText.includes('Talavera'));return r?r.innerText.replace(/\\s+/g,' '):''})()"); print(pj)
    ok(pj!='', 'tabla de Chamberí con sus jugadores')
    print(errs); ok(not errs, 'sin errores')
    print(res)
