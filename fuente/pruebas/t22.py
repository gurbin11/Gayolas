# Jugadores: ordenar tocando la cabecera
from playwright.sync_api import sync_playwright
import sys
URL='file:///home/claude/out/app.html'
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for W0 in (360,412):
        ctx=b.new_context(viewport={'width':W0,'height':740}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id='Europe/Madrid')
        pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(500); ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
        pg.click('.nav-btn[data-tab="equipo"]'); W(); pg.click('[data-action="sub-equipo"][data-v="jugadores"]'); W()
        ok(pg.locator('.chips-orden').count()==0, f'{W0}: sin botones de ordenar')
        nombres=lambda: [x.split('\n')[0].strip() for x in pg.locator('.ptable tbody tr').all_inner_texts()]
        col=lambda c: ev(f"(()=>{{const i=[...document.querySelectorAll('.ptable thead th')].findIndex(th=>th.querySelector('[data-col={c}]'));return [...document.querySelectorAll('.ptable tbody tr')].filter(r=>!r.classList.contains('inactivo')).map(r=>r.children[i].innerText)}})()")
        ok(ev("document.querySelector('.ptable thead th[aria-sort=descending] [data-col]').dataset.col")=='pj', 'por defecto: PJ de más a menos')
        pg.click('.ptable thead [data-col="pg"]'); W()
        v=[int(x) for x in col('pg')]; ok(v==sorted(v, reverse=True) and pg.locator('.ptable thead th.col-orden .flecha-orden').count()==1, 'tocar PG ordena de más a menos')
        pg.click('.ptable thead [data-col="pg"]'); W()
        v=[int(x) for x in col('pg')]; ok(v==sorted(v) and ev("document.querySelector('.ptable thead th.col-orden').getAttribute('aria-sort')")=='ascending', 'otra vez: al revés')
        pg.click('.ptable thead [data-col="nombre"]'); W()
        act=[n for n in nombres() if 'Inactivo' not in n]
        ok(ev("ui.ordenJug")=='nombre' and not ev("ui.ordenJugInv") and ev("document.querySelector('.th-nombre').getAttribute('aria-sort')")=='ascending', 'Jugador: A-Z')
        pg.click('.ptable thead [data-col="nombre"]'); W()
        ok(ev("ui.ordenJugInv") and ev("document.querySelector('.th-nombre').getAttribute('aria-sort')")=='descending', 'Jugador otra vez: Z-A')
        pg.click('[data-action="grupo-jug"][data-v="indiv"]'); W()
        pg.click('.ptable thead [data-col="crack"]'); W()
        v=[int(x) for x in col('crack')]; ok(v==sorted(v, reverse=True), 'icono del crack ordena')
        ok('El crack' in pg.inner_text('.leyenda-jug--cols') and 'Toca la cabecera' in pg.inner_text('.leyenda-jug'), 'leyenda de columnas')
        tw=ev("(()=>{const t=document.querySelector('.table-wrap');return t.scrollWidth<=t.clientWidth})()")
        ok(tw and ev("document.documentElement.scrollWidth")<=W0, 'la tabla cabe')
        pg.screenshot(path=f'shots/380_jug_orden_{W0}.png')
        pg.click('[data-action="grupo-jug"][data-v="partidos"]'); W()
        ok(pg.locator('.ptable thead th[aria-sort="descending"] [data-col="pj"]').count()==1 or ev("ui.ordenJug")=='nombre', 'al cambiar de bloque vuelve a su orden principal')
        tw=ev("(()=>{const t=document.querySelector('.table-wrap');return t.scrollWidth<=t.clientWidth})()"); ok(tw, 'tabla de partidos cabe')
        pg.screenshot(path=f'shots/381_jug_partidos_{W0}.png')
        print('ERRS', errs)
    print('RESULTADO', res); b.close()
