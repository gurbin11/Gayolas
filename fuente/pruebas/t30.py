# App instalable: manifiesto, iconos, trabajador sin conexión (servidor local como GitHub Pages)
from playwright.sync_api import sync_playwright
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
URL='http://127.0.0.1:8765/Gayolas/app.html'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':800}, is_mobile=True, has_touch=True, service_workers='allow')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); cons=[]; pg.on('console', lambda m: cons.append(m.text) if m.type=='error' else None)
    ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    pg.goto(URL); W(1500)
    ok(ev("!!document.querySelector('link[rel=manifest]')") and ev("!!document.querySelector('link[rel=apple-touch-icon]')"), 'manifiesto e icono enlazados')
    man=ev("fetch('manifest.webmanifest').then(r=>r.json())"); ok(man['short_name']=='Gayolas' and man['start_url']=='./app.html', 'manifiesto: '+man['name'])
    for ic in man['icons']:
        st=ev(f"fetch('{ic['src']}').then(r=>r.status)"); ok(st==200, f"icono {ic['src']}")
    ok(ev("navigator.serviceWorker.ready.then(r=>!!r.active)"), 'trabajador activo')
    cdp=ctx.new_cdp_session(pg)
    inst=cdp.send('Page.getInstallabilityErrors'); print('installability', inst); ok([x['errorId'] for x in inst.get('installabilityErrors',[])] in ([], ['in-incognito']), 'Chrome la da por instalable (salvo por ser incógnito)')
    try:
        am=cdp.send('Page.getAppManifest'); print('manifest errors', am.get('errors'))
    except Exception as e: print('getAppManifest', e)
    pg.reload(); W(1200)
    ok(ev("!!navigator.serviceWorker.controller"), 'tras recargar, la controla el trabajador')
    ev("datos.jugadores[0].nombre += ' (sin red)'; guardar()"); W(200)
    # Sin conexión: se abre igual
    ctx.set_offline(True); pg.reload(); W(1500)
    ok(pg.locator('.navbar').count()==1 and 'Gayolas' in pg.inner_text('#vista'), 'sin conexión: la app abre')
    ok(ev("datos.jugadores[0].nombre").endswith('(sin red)'), 'sin conexión: con los datos del móvil')
    pg.screenshot(path='shots/480_sin_conexion.png')
    ctx.set_offline(False)
    # Ajustes: botón de instalar si Chrome lo ofrece (simulado)
    ev("eventoInstalar = { prompt(){ window.__prompt=1 }, userChoice: Promise.resolve({outcome:'accepted'}) }; abrirAjustes()"); W(300)
    ok(pg.locator('.ov [data-action=instalar-app]').count()==1, 'Ajustes: «Instalar la app»'); pg.screenshot(path='shots/481_ajustes_instalar.png')
    pg.click('.ov [data-action=instalar-app]'); W(300); ok(ev("window.__prompt===1"), 'abre el aviso de instalación de Chrome')
    print('ERRS', errs, [c for c in cons if 'open-meteo' not in c and 'ERR_' not in c][:5]); print('RESULTADO', res); b.close()
