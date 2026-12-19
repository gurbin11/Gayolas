# Federación › Equipo: estadísticas de los jugadores de FS Chamberí sacadas de las actas
from playwright.sync_api import sync_playwright
import datetime, json
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
actas=json.load(open('/tmp/site/Gayolas/federacion_actas.json'))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':740}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-16T18:40:00+01:00'))
    ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); W(1000)
    ev("cambiarContexto('fed')"); W(500)
    tabs=[x.replace('\n',' ') for x in ev("[...document.querySelectorAll('#app-nav .nav-btn')].map(b=>b.innerText)")]; print(tabs)
    ok(tabs==['Inicio','Clasificación','Partidos','Equipo'], 'Federación: Inicio, Clasificación, Partidos y Equipo')
    ok(pg.locator('#app-nav [data-tab="equipo"] use[href="#i-escudo-fed"]').count()==1, 'Equipo lleva el escudo de Chamberí')
    pg.click('#app-nav [data-tab="equipo"]'); W(1000)
    t=pg.inner_text('#vista'); print(t[:300].replace('\n',' | '))
    ok('FS Chamberí' in t and '12 partidos con acta' in t, 'cabecera: 12 partidos con acta')
    filas=pg.locator('.ptable--fed tbody tr'); n=filas.count(); print('jugadores', n)
    # Comprobación con las actas
    P=ev("grupoPorId('fed').partidos.filter(p=>p.local==='fed09'||p.visitante==='fed09').map(p=>[p.id,p.local==='fed09'?'l':'v'])")
    goles={}; pj={}; ama={}; exp={}; tit={}
    for pid,lado in P:
        a=actas.get(pid)
        if not a or a.get('sin'): continue
        for j in a['jug'][lado]:
            pj[j['n']]=pj.get(j['n'],0)+j['jug']; tit[j['n']]=tit.get(j['n'],0)+j['tit']
        for g in a['goles']:
            if g['t']!='pp' and g['e']==lado: goles[g['n']]=goles.get(g['n'],0)+1
        for c in a['tarjetas']:
            if c['e']==lado:
                if c['t'] in ('A','2A'): ama[c['n']]=ama.get(c['n'],0)+1
                if c['t'] in ('2A','R'): exp[c['n']]=exp.get(c['n'],0)+1
    ok(n==len(pj), f'todos los convocados ({n})')
    tabla=ev("[...document.querySelectorAll('.ptable--fed tbody tr')].map(r=>[r.querySelector('.pj-nombre__txt').textContent, ...[...r.querySelectorAll('td')].slice(1).map(td=>Number(td.textContent))])")
    bien=all(row[1]==pj.get(row[0],0) and row[4]==goles.get(row[0],0) and row[5]==tit.get(row[0],0) and row[6]==exp.get(row[0],0) and row[7]==ama.get(row[0],0) for row in tabla)
    ok(bien, 'PJ, goles, titularidades, expulsiones y amarillas cuadran con las actas')
    ok(all(r[2]+r[3]<=r[1] for r in tabla), 'ganados + perdidos ≤ jugados')
    ok(sum(r[4] for r in tabla)==sum(goles.values()), f'goles del equipo: {sum(goles.values())}')
    ok([r[1] for r in tabla]==sorted([r[1] for r in tabla], reverse=True), 'ordenado por partidos jugados')
    pg.click('.ptable--fed thead [data-col="goles"]'); W(300)
    g=[int(x) for x in ev("[...document.querySelectorAll('.ptable--fed tbody tr')].map(r=>r.querySelectorAll('td')[4].textContent)")]
    ok(g==sorted(g, reverse=True), 'tocar goles ordena por goles')
    ok(ev("document.querySelector('.table-wrap').scrollWidth<=document.querySelector('.table-wrap').clientWidth"), 'la tabla cabe sin desplazarse')
    pg.screenshot(path='shots/520_fed_equipo.png', full_page=True)
    # Otra liga: sin Equipo, y se vuelve a Clasificación
    pg.click('.ctx-seg__btn[data-v="mun"]'); W(600)
    ok(ev("ui.tab")=='equipo' and pg.locator('.ptable--fed').count()==0 and pg.locator('#app-nav .nav-btn[data-tab="grupos"] use[href="#i-grupos"]').count()==1, 'vuelta a la liga municipal: su Equipo; Otros grupos con su icono')
    pg.click('.nav-btn[data-tab="grupos"]'); W(400)
    ok(pg.locator('#app-nav [data-v="equipo"]').count()==0 and pg.inner_text('.appbar__liga')=='Sábado Mañana 1', 'Otros grupos: sin Equipo ni Federación')
    pg.click('#btn-atras'); W(600)
    ok(ev("ui.tab")=='equipo', '← sale de Otros grupos')
    print('ERRS', errs); print('RESULTADO', res); b.close()
