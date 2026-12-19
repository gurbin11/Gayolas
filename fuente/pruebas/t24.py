# Dorsales de los jugadores
from playwright.sync_api import sync_playwright
import json
URL='file:///home/claude/out/app.html'
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':740}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id='Europe/Madrid')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(600); ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    sh=lambda n: pg.screenshot(path=f'shots/{n}.png')
    ev("datos.jugadores.forEach(j=>j.dorsal=null); render()")   # (los datos reales ya traen dorsales: se parte de cero)
    ok(all(j['dorsal'] is None for j in ev("datos.jugadores")), 'datos sin dorsal: null')
    ev("modoEdicion = true, localStorage.setItem(CLAVE_EDICION, HUELLA_EDICION); render()")
    pg.click('.nav-btn[data-tab="equipo"]'); W(); pg.click('[data-action="sub-equipo"][data-v="jugadores"]'); W()
    ok(pg.locator('.ptable tbody .dorsal--sin').count()==ev("datos.jugadores.length"), 'sin dorsal: camiseta vacía')
    # Poner dorsales
    ids=ev("datos.jugadores.filter(j=>j.activo).map(j=>j.id)")
    def poner(pid, valor):
        ev(f"abrirJugador('{pid}')"); W(300)
        pg.fill('.ov:last-child input[data-k="dorsal"]', valor); pg.click('.ov:last-child [data-action="guardar"]'); W(400)
    for i,pid in enumerate(ids): poner(pid, str([7,10,1,23,99,4,5,8,9,11,12,13,14,15,16,17,18][i % 17]))
    ok(ev(f"jugadorPorId('{ids[0]}').dorsal")==7 and ev(f"jugadorPorId('{ids[4]}').dorsal")==99, 'dorsales guardados')
    ev(f"abrirJugador('{ids[1]}')"); W(300); pg.fill('.ov:last-child input[data-k="dorsal"]', '7'); pg.click('.ov:last-child [data-action="guardar"]'); W(300)
    ok('ya lo tiene' in pg.inner_text('.ov:last-child .error'), 'dorsal repetido: error')
    pg.fill('.ov:last-child input[data-k="dorsal"]', 'x1'); pg.click('.ov:last-child [data-action="guardar"]'); W(300)
    ok('de 0 a 99' in pg.inner_text('.ov:last-child .error'), 'dorsal no numérico: error')
    pg.fill('.ov:last-child input[data-k="dorsal"]', ''); pg.click('.ov:last-child [data-action="guardar"]'); W(400)
    ok(ev(f"jugadorPorId('{ids[1]}').dorsal") is None, 'dorsal vacío: se quita')
    sh('420_editar_dorsal') if False else None
    poner(ids[1], '10')
    t=ev("[...document.querySelectorAll('.ptable tbody tr')].map(r=>r.querySelector('.dorsal b')?.textContent||'').join(',')"); print('tabla:', t)
    ok('99' in t.split(',') and '7' in t.split(','), 'tabla de Jugadores con dorsales')
    for bl in ('partidos','indiv'):
        pg.click(f'[data-action="grupo-jug"][data-v="{bl}"]'); W()
        ok(ev("(()=>{const t=document.querySelector('.table-wrap');return t.scrollWidth<=t.clientWidth})()"), f'la tabla cabe ({bl})')
    sh('421_jugadores_dorsal')
    # Ficha
    pg.locator('.ptable tbody .pj-nombre').first.click(); W(400)
    ok(pg.locator('.ov .jp-cab .dorsal--g b').count()==1, 'ficha: dorsal grande'); sh('422_ficha_dorsal'); ev('cerrarTodo()'); W(300)
    # Convocatoria (próximo partido)
    pid=ev("proximoGay().id")
    ev(f"verDetalle('{pid}'); const d=detalle('{pid}'); d.convocatoria['{ids[0]}']={{estado:'convocado'}}; d.convocatoria['{ids[2]}']={{estado:'baja',motivo:'Lesión'}}; guardar(true)")
    pg.click('.nav-btn[data-tab="inicio"]'); W(); pg.click('.home-prox__abrir'); W(500)
    ok(pg.locator('.ov .conv-col--si .dorsal b').first.inner_text()=='7' and pg.locator('.ov .conv-col--no .dorsal b').first.inner_text()=='1' and pg.locator('.ov .sin-resp .dorsal').count()>=5, 'convocatoria: convocados, bajas y sin respuesta con dorsal')
    sh('423_conv_dorsal')
    pg.click('.ov [data-action="conv-pedir-edicion"]'); W(400)
    ok(pg.locator('.ov .conv-nombre .dorsal').count()==len(ids), 'convocatoria (editar): con dorsal'); ev('cerrarTodo()'); W(300)
    # Partido jugado: asistentes
    jug=ev("partidosGay().find(p=>esPasado(situacion(p)) && (verDetalle(p.id).participantes||[]).length)?.id"); print('jugado', jug)
    ev(f"abrirDetalleGay('{jug}')"); W(500)
    n=ev(f"verDetalle('{jug}').participantes.length")
    ok(pg.locator('.ov .det-jug .dorsal').count()==n, f'partido jugado: {n} asistentes con dorsal'); sh('424_jugaron_dorsal')
    pg.click('.ov [data-action="det-editar"]'); W(400)
    ok(pg.locator('.ov .check .dorsal').count()>=n, 'editar asistentes: con dorsal'); ev('cerrarTodo()'); W(300)
    # Persistencia y exportación
    pg.reload(); W(600)
    ok(ev(f"jugadorPorId('{ids[0]}').dorsal")==7, 'persiste al recargar')
    ok('"dorsal":7' in ev("generarHtml(new Date().toISOString())").replace(' ',''), 'va en la app compartida/publicada')
    print('ERRS', errs); print('RESULTADO', res); b.close()
