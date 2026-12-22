# Modo edición: por defecto solo consulta; se activa en Ajustes con la contraseña
from playwright.sync_api import sync_playwright
import datetime
import json, os
def app_sin_clave():
    """app.html sin la contraseña que haya puesto Eduardo (datos.edicion): estas pruebas usan una suya."""
    ini, fin = "/* @@DATOS_INICIALES_INICIO@@ */", "/* @@DATOS_INICIALES_FIN@@ */"
    s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../app.html"), encoding="utf-8").read()
    a, b = s.index(ini) + len(ini), s.index(fin)
    d = json.loads(s[a:b]); d.pop("edicion", None)
    return s[:a] + "\n" + json.dumps(d, ensure_ascii=False, indent=2).replace("<", "\\u003c") + "\n" + s[b:]
APP = app_sin_clave()
URL='http://127.0.0.1:8765/Gayolas/app.html'
HUELLA_PRUEBA='9b9a477dc2991a0c756e3500dfa86721416819674dd8118e797a0d8f8cf5c7b6'   # huella de «clave de prueba» (la contraseña de verdad no va en el repositorio)
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':700}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id='Europe/Madrid')
    ctx.add_init_script(f"window.__HUELLA_PRUEBAS = '{HUELLA_PRUEBA}'")
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    ctx.route('**/Gayolas/app.html*', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=APP))
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'net::' not in m.text else None)
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-08T12:00:00+01:00'))
    pg.goto(URL); pg.wait_for_timeout(400)
    ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    ok(ev('modoEdicion')==False and not pg.locator('.appbar__edicion').is_visible(), 'por defecto: solo consulta, sin lápiz')
    # Inicio: sin aviso de actualizar aunque falten resultados
    ev("(()=>{const p=partidoPorId('j06p2'); p.estado='programado'; p.golesLocal=null; p.golesVisitante=null; recalcular(); render();})()"); W()
    ok(pg.locator('div.home-alerta').count()==1 and 'J6' in pg.inner_text('.home-alerta') and pg.locator('[data-action="actualizar-jornada"]').count()==0 and ev("document.querySelector('.home-alerta').getBoundingClientRect().bottom <= innerHeight"), 'Inicio: aviso de jornada sin actualizar para todos (sin botón de actualizar), visible sin bajar')
    pg.screenshot(path='shots/280_aviso_consulta.png')
    # Jornada, Liga, detalle, convocatoria, jugadores
    pg.click('.tira__j[data-j="5"]'); W(400); ok(pg.locator('.ov [data-action="jor-editar"]').count()==0, 'jornada: sin botón de editar'); ev('cerrarTodo()'); W(400)
    pg.click('.nav-btn[data-tab="partidos"]'); pg.click('.tab[data-v="liga"]'); W(400)
    ok(pg.locator('[data-action="liga-edicion"]').count()==0, 'Liga: sin editar resultados')
    g5=ev("datos.partidos.find(p=>p.jornada===5&&esGay(p)).id"); g8=ev("datos.partidos.find(p=>p.jornada===8&&esGay(p)).id")
    ev(f"abrirDetalleGay('{g5}')"); W(400); ok(pg.locator('.ov [data-action="det-editar"]').count()==0 and pg.locator('.ov [data-action="jornada"]').count()==1, 'detalle: sin Editar (sí «Ver jornada»)'); ev('cerrarTodo()'); W(400)
    ev(f"abrirConvocatoria('{g8}')"); W(400); ok(pg.locator('.ov [data-action="conv-editar"]').count()==0 and pg.locator('.ov [data-action="conv-pedir-edicion"] use').get_attribute('href')=='#i-lock' and pg.locator('.ov [data-action="conv"]').count()==0 and pg.locator('.ov [data-action="copiar-conv"]').count()==1, 'convocatoria: Editar con candado (pide contraseña), sin edición directa'); ev('cerrarTodo()'); W(400)
    pg.click('.nav-btn[data-tab="equipo"]'); pg.click('.tab[data-v="jugadores"]'); W(300)
    ok(pg.locator('[data-action="jugador-nuevo"]').count()==0, 'jugadores: sin botón de añadir')
    pg.click('.ptable tbody tr >> nth=0 >> .pj-nombre'); W(400)
    ok(pg.locator('.ov [data-action="jugador-editar"]').count()==0 and pg.locator('.ov [data-action="conv"]').count()==0 and pg.locator('.ov .jp-fila--fut .chip').count()>0, 'ficha de jugador: sin editar y convocatoria solo de lectura')
    ev('cerrarTodo()'); W(400)
    # Red de seguridad
    ev("document.body.insertAdjacentHTML('beforeend','<button id=\"falso\" data-action=\"equipos\">x</button>')"); ev("document.getElementById('falso').click()"); W(300)
    ok(pg.locator('.ov').count()==0 and 'modo edición' in pg.inner_text('#snackbar'), 'acción de edición bloqueada sin modo edición')
    # Ajustes
    pg.click('.appbar [data-action="ajustes"] >> nth=-1'); W(400)
    acc=[x.get_attribute('data-action') for x in pg.locator('.ov .lista-acc > button').all()]
    ok(acc==['manual','modo-edicion'], f'Ajustes solo consulta: {acc}')
    pg.screenshot(path='shots/260_ajustes_consulta.png')
    pg.click('.ov [data-action="modo-edicion"]'); W(400)
    ok(ev("document.activeElement && document.activeElement.dataset.k")=='clave', 'contraseña enfocada')
    pg.keyboard.type('capi'); pg.keyboard.press('Enter'); W(300)
    ok('incorrecta' in pg.inner_text('.ov >> nth=-1') and not ev('modoEdicion'), 'contraseña incorrecta')
    pg.screenshot(path='shots/261_clave_mal.png')
    pg.fill('.ov >> nth=-1 >> input[data-k="clave"]', ' Clave de Prueba '); pg.click('.ov >> nth=-1 >> [data-action="entrar"]'); W(500)
    ok(ev('modoEdicion') and pg.locator('.ov').count()==0 and pg.locator('.appbar__edicion').is_visible(), 'contraseña correcta (sin distinguir mayúsculas): modo edición con indicador')
    pg.screenshot(path='shots/262_edicion_on.png')
    pg.click('.nav-btn[data-tab="inicio"]'); W(300); ok(pg.locator('.home-alerta [data-action="actualizar-jornada"]').count()==1, 'Inicio: en modo edición el aviso lleva a actualizar')
    pg.reload(); W(500); ok(ev('modoEdicion'), 'se mantiene al recargar')
    ev(f"abrirDetalleGay('{g5}')"); W(400); ok(pg.locator('.ov [data-action="det-editar"]').count()==1, 'detalle: Editar visible'); ev('cerrarTodo()'); W(400)
    pg.click('.appbar [data-action="ajustes"] >> nth=-1'); W(400)
    acc=[x.get_attribute('data-action') for x in pg.locator('.ov .lista-acc > button').all()]
    ok(acc[0]=='publicar-github' and 'equipos' in acc and 'salir-edicion' not in acc and acc[-1]=='aj-avanzado', f'Ajustes en modo edición: Publicar arriba y Avanzado al final {acc}')
    pg.screenshot(path='shots/263_ajustes_edicion.png')
    ev('cerrarTodo()'); W(400)
    lapiz=pg.locator('.appbar__edicion'); caja=lapiz.bounding_box()
    ok(lapiz.get_attribute('aria-pressed')=='true' and caja['width']>=44 and caja['height']>=44, f"lápiz activado, con zona de toque amplia {caja['width']:.0f}x{caja['height']:.0f}")
    ok(ev('document.documentElement.scrollWidth')<=360 and ev("[...document.querySelectorAll('.appbar button')].filter(e=>e.offsetParent).every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"), 'la barra cabe a 360 px con el lápiz')
    lapiz.click(); W(500)
    ok(pg.locator('.ov').count()==0 and lapiz.is_visible() and lapiz.get_attribute('aria-pressed')=='false', 'un toque en el lápiz: sale sin abrir nada y el lápiz sigue ahí')
    ok(not ev('modoEdicion') and pg.locator('[data-action="actualizar-jornada"]').count()==0, 'salir del modo edición')
    pg.reload(); W(500); ok(not ev('modoEdicion'), 'sigue en consulta al recargar')
    # Contraseña recordada (casilla marcada por defecto): volver a entrar con un toque
    pg.click('.appbar [data-action="ajustes"] >> nth=-1'); W(400)
    ok(pg.locator('.ov [data-action="modo-edicion"]').count()==0 and pg.locator('.ov [data-action="olvidar-clave"]').count()==1, 'Ajustes con la contraseña recordada: solo la opción de olvidarla')
    pg.screenshot(path='shots/264_recordada.png')
    ev('cerrarTodo()'); W(400); lapiz.click(); W(500)
    ok(ev('modoEdicion') and pg.locator('.ov').count()==0 and lapiz.get_attribute('aria-pressed')=='true', 'un toque en el lápiz: entra sin pedir la contraseña')
    pg.click('.ctx-seg__btn[data-v="fed"]'); W(400); lapiz.click(); W(300); fuera=not ev('modoEdicion'); lapiz.click(); W(300)
    ok(fuera and ev('modoEdicion') and ev('ui.ctx')=='fed', 'también en la Federación, sin cambiar de pantalla')
    pg.click('.ctx-seg__btn[data-v="mun"]'); W(400)
    pg.click('.appbar [data-action="ajustes"] >> nth=-1'); W(400); pg.click('.ov [data-action="olvidar-clave"]'); W(400)
    ok(pg.locator('.ov [data-action="olvidar-clave"]').count()==0 and not ev('claveRecordada()'), 'olvidar la contraseña')
    ev('cerrarTodo()'); W(400); lapiz.click(); W(500)
    ok(not ev('modoEdicion') and not lapiz.is_visible(), 'sin contraseña recordada, al salir desaparece el lápiz')
    pg.click('.appbar [data-action="ajustes"] >> nth=-1'); W(400); pg.click('.ov [data-action="modo-edicion"]'); W(400)
    ok(pg.locator('.ov input[data-k="clave"]').count()==1, 'tras olvidarla vuelve a pedirla')
    pg.screenshot(path='shots/265_clave_dialogo.png')
    pg.click('.ov >> nth=-1 >> input[data-k="recordar"]'); W(200)
    pg.fill('.ov >> nth=-1 >> input[data-k="clave"]', 'clave de prueba'); pg.click('.ov >> nth=-1 >> [data-action="entrar"]'); W(500)
    ok(ev('modoEdicion') and not ev('claveRecordada()'), 'sin marcar «Recordar»: entra pero no la recuerda')
    print('ERRS', errs); print('RESULTADO', res); b.close()
