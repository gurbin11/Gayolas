# Jugadores en la ficha de un equipo de la Federación: tercera página de la ficha, con los datos de las actas.
from playwright.sync_api import sync_playwright

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs = []
    def abre(w, h, sin_actas=False):
        ctx = b.new_context(viewport={'width': w, 'height': h}, service_workers="block", has_touch=True, is_mobile=True, timezone_id='Europe/Madrid')
        ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        if sin_actas: pg.route('**/federacion_actas.json', lambda r: r.abort())
        pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); pg.wait_for_timeout(900)
        return pg
    pg = abre(360, 740); ev, W = pg.evaluate, pg.wait_for_timeout
    botones = lambda: pg.locator('.ov:last-child .seg--vuelta > button').all_inner_texts()
    activo = lambda: pg.locator('.ov:last-child .seg--vuelta > button.on').inner_text()
    ev("abrirFichaEquipo('gay')"); W(500); ok(botones() == ['1ª vuelta', '2ª vuelta'], f"Gayolas: sin Jugadores {botones()}"); ev("history.back()"); W(400)
    ev("abrirFichaEquipo('basi')"); W(500); ok(botones() == ['1ª vuelta', '2ª vuelta'], "Un rival de Gayolas: tampoco"); ev("history.back()"); W(400)

    ev("abrirFichaEquipo('fed06')"); W(600)
    ok(botones() == ['1ª vuelta', '2ª vuelta', 'Jugadores'] and activo().endswith('vuelta'), "Federación: tercer botón, y se abre en sus partidos")
    pg.tap('.ov:last-child [data-action="vuelta"][data-v="3"]'); W(800)
    ok(activo() == 'Jugadores' and ev("(()=>{const r=document.querySelector('.jt-caja').getBoundingClientRect(); return r.left>=0 && r.right<=innerWidth})()"), "Al tocarlo se ven los jugadores")
    # los números, contra las actas contadas aquí aparte
    malos = ev("""() => { const mal = [], fed = grupoPorId('fed');
      fed.equipos.forEach(q => { const c = {};
        fed.partidos.filter(p => p.local === q.id || p.visitante === q.id).forEach(p => { const a = actasCache[p.id]; if (!a || !a.jug) return; const l = p.local === q.id ? 'l' : 'v';
          a.jug[l].forEach(j => { const x = c[j.n] = c[j.n] || [0, 0, 0]; x[0] += j.jug ? 1 : 0; x[1] += j.tit ? 1 : 0; });
          a.goles.forEach(g => { if (g.e === l && g.t !== 'pp' && c[g.n]) c[g.n][2]++; }); });
        const d = document.createElement('div'); d.innerHTML = jugadoresFicha(q.id);
        const f = [...d.querySelectorAll('tbody tr')].map(t => [...t.children].map(x => x.textContent));
        if (f.length !== Object.keys(c).length || f.some(x => String(c[x[1]]) !== [x[2], x[3], x[4]].join())) mal.push(q.nombre); });
      return mal; }""")
    ok(malos == [], f"Los 16 equipos: partidos, titularidades y goles cuadran con las actas {malos}")
    col = lambda i: [int(x) for x in pg.locator(f'.ov:last-child .jt tbody td:nth-child({i})').all_inner_texts()]
    ok(col(5) == sorted(col(5), reverse=True), "Ordenados por goles")
    pg.tap('.jt [data-col="ama"]'); W(150); ok(col(6) == sorted(col(6), reverse=True) and activo() == 'Jugadores', "Tocar la cabecera de amarillas ordena por ellas, sin moverse de página")
    pg.tap('.jt [data-col="ama"]'); W(150); ok(col(6) == sorted(col(6)), "Otra vez, al revés")
    pg.tap('.ov:last-child [data-action="vuelta"][data-v="1"]'); W(800); ok(activo() == '1ª vuelta', "Y se vuelve a la 1ª vuelta")
    ev("(()=>{const x=document.querySelector('.ov:last-child .vueltas__pista'); x.scrollTo({left: posVuelta(x,3)});})()"); W(500); ok(activo() == 'Jugadores', "Deslizando de lado también se marca")
    ev("refrescarOverlays()"); W(300); ok(activo() == 'Jugadores' and ev("(()=>{const x=document.querySelector('.ov:last-child .vueltas__pista'); return Math.abs(x.scrollLeft - posVuelta(x,3)) < 3})()"), "Si se repinta, sigue en Jugadores")
    pg.tap('.jt [data-col="goles"]'); W(100)

    # --- cabe
    for w, h, todos in ((360, 740, False), (412, 915, True)):
        pg = abre(w, h); mal, conScroll = [], []
        for q in pg.evaluate("grupoPorId('fed').equipos.map(e => e.id)"):
            pg.evaluate(f"(()=>{{abrirFichaEquipo('{q}'); }})()"); pg.wait_for_timeout(420); pg.tap('.ov:last-child [data-action="vuelta"][data-v="3"]'); pg.wait_for_timeout(500)
            r = pg.evaluate("""() => { const c = document.querySelector('.ov:last-child .jt-caja'), o = c.closest('.ov__body'), pie = o.parentElement.querySelector('.ov__foot').getBoundingClientRect().top;
              const s = c.scrollHeight - c.clientHeight; c.scrollTop = 9999; const u = c.querySelector('tbody tr:last-child').getBoundingClientRect();
              return { filas: Number(c.dataset.filas), dentro: s, cuerpo: o.scrollHeight - o.clientHeight, ancho: c.scrollWidth - c.clientWidth, ultimo: u.bottom <= pie, alto: u.height }; }""")
            if r['cuerpo'] > 0 or r['ancho'] > 0 or not r['ultimo'] or r['alto'] < 21.5: mal.append((q, r))
            if r['dentro'] > 0: conScroll.append(r['filas'])
            pg.evaluate("history.back()"); pg.wait_for_timeout(330)
        ok(not mal and (not todos or not conScroll), f"{w}×{h}: caben los 16 equipos; con scroll dentro de la lista, plantillas de {sorted(conScroll)} {mal[:2]}")

    # --- sin conexión y sin actas guardadas
    pg = abre(360, 740, True); pg.evaluate("abrirFichaEquipo('fed11')"); pg.wait_for_timeout(700); pg.tap('.ov:last-child [data-action="vuelta"][data-v="3"]'); pg.wait_for_timeout(600)
    ok('No se han podido cargar' in pg.inner_text('.vu-pag--jug'), "Sin las actas, se avisa")
    pg.unroute('**/federacion_actas.json'); pg.tap('[data-action="reintentar-jugadores"]'); pg.wait_for_timeout(800)
    ok(pg.locator('.jt tbody tr').count() > 10 and pg.locator('.ov:last-child .seg--vuelta > button.on').inner_text() == 'Jugadores', "Reintentar las carga")
    ok(not errs, f"Sin errores de página {errs[:3]}")
    b.close()
print(res)
