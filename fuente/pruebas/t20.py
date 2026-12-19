# Publicar en GitHub (API simulada)
from playwright.sync_api import sync_playwright
import json, base64, re
URL='file:///home/claude/work/gayolas.html'
res={'ok':0,'fail':0}
def ok(c,m):
    res['ok' if c else 'fail']+=1; print(('OK  ' if c else 'FAIL'), m)
TOKEN='github_pat_PRUEBA123'
estado={'meta':200,'remoto_act':'2026-01-01T00:00:00.000Z','remoto_ver':'2026-01-01T00:00Z','put':None,'put_status':201,'llamadas':[]}
CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,PUT,OPTIONS'}
def manejar(route):
    req=route.request; estado['llamadas'].append((req.method, req.headers.get('accept',''), req.headers.get('authorization','')))
    if req.method=='OPTIONS': return route.fulfill(status=204, headers=CORS)
    if req.method=='GET':
        if estado['meta']!=200: return route.fulfill(status=estado['meta'], headers=CORS, content_type='application/json', body=json.dumps({'message':'x'}))
        if 'raw' in req.headers.get('accept',''):
            body=f'<script>const VERSION_APP = "{estado["remoto_ver"]}";\n/* @@DATOS_INICIALES_INICIO@@ */\nconst DATOS_INICIALES = {{\n  "version": 1,\n  "actualizado": "{estado["remoto_act"]}"}};</script>'
            return route.fulfill(status=200, headers=CORS, content_type='text/plain', body=body)
        return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'sha':'abc123','size':1000}))
    if req.method=='PUT':
        estado['put']=json.loads(req.post_data)
        return route.fulfill(status=estado['put_status'], headers=CORS, content_type='application/json', body=json.dumps({'content':{'sha':'def'}} if estado['put_status']<300 else {'message':'Bad credentials'}))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':740}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id='Europe/Madrid')
    ctx.route('https://api.github.com/**', manejar)
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'net::' not in m.text and '401' not in m.text else None)
    pg.goto(URL); pg.wait_for_timeout(500); ev=pg.evaluate; W=lambda t=300: pg.wait_for_timeout(t)
    sh=lambda n: pg.screenshot(path=f'shots/{n}.png')
    ok(len(ev("VERSION_APP"))==17, 'versión de la app: '+ev("VERSION_APP"))
    pg.click('.icon-btn[data-action="ajustes"]'); W(400)
    ok(pg.locator('.ov [data-action="publicar-github"]').count()==0, 'sin modo edición no aparece')
    ev('cerrarTodo()'); W(300)
    ev("modoEdicion = true, localStorage.setItem(CLAVE_EDICION, HUELLA_EDICION); render()"); W(200)
    pg.click('.icon-btn[data-action="ajustes"]'); W(400)
    ok(pg.locator('.ov [data-action="publicar-github"]').count()==1, 'en modo edición aparece Publicar en GitHub')
    pg.click('.ov [data-action="publicar-github"]'); W(400); sh('350_gh_config')
    ok(ev("document.querySelector('.ov:last-child input[data-k=repo]').value")=='gurbin11/Gayolas' and ev("document.querySelector('.ov:last-child input[data-k=ruta]').value")=='app.html', 'repositorio y archivo por defecto')
    pg.click('.ov:last-child [data-action="gh-guardar"]'); W(200)
    ok('Pega el token' in pg.inner_text('.ov:last-child .error'), 'pide el token')
    pg.fill('.ov:last-child input[data-k="token"]', TOKEN); pg.click('.ov:last-child [data-action="gh-guardar"]'); W(300)
    ok(json.loads(ev("localStorage.getItem('ligaChamartin.gayolas.github')"))['token']==TOKEN, 'token guardado en el móvil')
    ok(pg.locator('.ov:last-child [data-action="gh-publicar"]').count()==1, 'pantalla de publicar'); sh('351_gh_publicar')
    ok(TOKEN not in ev("generarHtml(new Date().toISOString())"), 'el token no va dentro del app.html')
    ok(TOKEN not in ev("JSON.stringify(datos)"), 'el token no va en los datos')
    # cambio propio y publicar
    ev("datos.equipos[1].nombre='All Blacks FC'; guardar()")
    ok(ev("almacen.cambios"), 'hay cambios propios')
    # remoto con datos más nuevos que la base → aviso
    estado['remoto_act']='2099-01-01T00:00:00.000Z'
    pg.click('.ov:last-child [data-action="gh-publicar"]'); W(800); sh('352_gh_aviso')
    ok(pg.locator('.ov:last-child .aviso-gh').count()==1 and estado['put'] is None, 'datos más nuevos en GitHub: avisa sin subir')
    pg.click('.ov:last-child [data-action="gh-cancelar"]'); W(200)
    ok(pg.locator('.ov:last-child .aviso-gh').count()==0, 'cancelar quita el aviso')
    pg.click('.ov:last-child [data-action="gh-publicar"]'); W(800)
    pg.click('.ov:last-child [data-action="gh-forzar"]'); W(1200)
    put=estado['put']; ok(put is not None and put.get('sha')=='abc123', 'publicar igualmente: sube con el sha')
    html=base64.b64decode(put['content']).decode('utf-8')
    ok('All Blacks FC' in html and html.startswith('<!DOCTYPE html>') and TOKEN not in html, 'el archivo subido lleva los datos del móvil')
    ok(re.search(r'const VERSION_APP = "\d{4}-', html) is not None, 'el archivo subido lleva la versión')
    ok('Datos actualizados desde la app' in put['message'], 'mensaje del cambio: '+put['message'])
    ok(not ev("almacen.cambios") and pg.locator('.ov').count()==0, 'tras publicar: sin cambios pendientes y diálogo cerrado')
    ok('Publicado en GitHub' in pg.inner_text('#snackbar'), 'aviso de publicado')
    ok(all(a=='Bearer '+TOKEN for (m,acc,a) in estado['llamadas'] if m!='OPTIONS'), 'usa el token en todas las llamadas')
    # versión más nueva en GitHub → bloquea
    estado['put']=None; estado['remoto_act']='2000-01-01T00:00:00.000Z'; estado['remoto_ver']='2099-01-01T00:00Z'
    ev("abrirPublicarGithub()"); W(400); pg.click('.ov:last-child [data-action="gh-publicar"]'); W(800); sh('353_gh_version')
    ok(pg.locator('.ov:last-child .aviso-gh--error').count()==1 and estado['put'] is None and ev("document.querySelector('.ov:last-child [data-action=gh-publicar]').disabled"), 'versión más nueva en GitHub: no deja publicar')
    ev('cerrarTodo()'); W(300)
    # token inválido
    estado['remoto_ver']='2000-01-01T00:00Z'; estado['meta']=401
    ev("abrirPublicarGithub()"); W(400); pg.click('.ov:last-child [data-action="gh-publicar"]'); W(800)
    ok('no acepta el token' in pg.inner_text('.ov:last-child .error'), 'token no válido: mensaje claro')
    # archivo que no existe → se crea (sin sha)
    estado['meta']=404; estado['put']=None
    pg.click('.ov:last-child [data-action="gh-publicar"]'); W(1200)
    ok(estado['put'] is not None and 'sha' not in estado['put'], 'archivo nuevo: se crea sin sha')
    # olvidar el token
    ev("abrirPublicarGithub()"); W(400); pg.click('.ov:last-child [data-action="gh-olvidar"]'); W(300)
    ok(ev("localStorage.getItem('ligaChamartin.gayolas.github')") is None and pg.locator('.ov:last-child input[data-k=token]').count()==1, 'olvidar el token')
    print('ERRS', errs); print('RESULTADO', res); b.close()
