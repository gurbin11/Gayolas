# Ajustes › Cambiar contraseña (modo edición). Con una contraseña de prueba («clave de prueba», por
# window.__HUELLA_PRUEBAS): la de verdad no va en el repositorio.
#  - Solo en modo edición; errores (actual mal, nueva corta, no coinciden, igual); se guarda solo su huella PBKDF2.
#  - Tras cambiarla: la de antes no entra y la nueva sí (sin distinguir mayúsculas ni espacios).
#  - Viaja con los datos: el app.html que publica el móvil la lleva; otro móvil con la de antes recordada deja de
#    tenerla recordada; al juntar datos gana la cambiada más tarde.
# Espera el servidor de pruebas en 127.0.0.1:8765 (ver CLAUDE.md §7).
from playwright.sync_api import sync_playwright
import datetime, hashlib
import json, os
def app_sin_clave():
    """app.html sin la contraseña que haya puesto Eduardo (datos.edicion): estas pruebas usan una suya."""
    ini, fin = "/* @@DATOS_INICIALES_INICIO@@ */", "/* @@DATOS_INICIALES_FIN@@ */"
    s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../app.html"), encoding="utf-8").read()
    a, b = s.index(ini) + len(ini), s.index(fin)
    d = json.loads(s[a:b]); d.pop("edicion", None)
    return s[:a] + "\n" + json.dumps(d, ensure_ascii=False, indent=2).replace("<", "\\u003c") + "\n" + s[b:]
APP = app_sin_clave()

URL = 'http://127.0.0.1:8765/Gayolas/app.html'
HUELLA = hashlib.sha256('clave de prueba'.encode()).hexdigest()
NUEVA = 'Una frase larga de prueba'
res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def contexto(html=None, recordada=None):
        ctx = b.new_context(viewport={'width': 390, 'height': 800}, service_workers='block')
        ctx.add_init_script(f"window.__HUELLA_PRUEBAS = '{HUELLA}'; window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective))")
        if recordada:
            ctx.add_init_script(f"localStorage.setItem('ligaChamartin.gayolas.edicion.recordar', '{recordada}'); localStorage.setItem('ligaChamartin.gayolas.edicion', '{recordada}')")
        ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
        ctx.route('**/Gayolas/app.html*', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=html or APP))
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-22T12:00:00+01:00'))
        pg.goto(URL); pg.wait_for_timeout(900)
        return ctx, pg
    def entrar(pg, clave):
        pg.evaluate("cerrarTodo(() => abrirModoEdicion())"); pg.wait_for_timeout(400)
        pg.fill('.ov input[data-k="clave"]', clave); pg.click('.ov [data-action="entrar"]'); pg.wait_for_timeout(900)
        r = pg.evaluate("modoEdicion"); err = pg.locator('.ov .error').inner_text() if pg.locator('.ov .error').count() else ''
        pg.evaluate("cerrarTodo()"); pg.wait_for_timeout(300)
        return r, err
    def cambiar(pg, actual, nueva, repetida):
        pg.evaluate("cerrarTodo(() => abrirCambiarClave())"); pg.wait_for_timeout(400)
        pg.fill('.ov input[data-k="actual"]', actual); pg.fill('.ov input[data-k="nueva"]', nueva); pg.fill('.ov input[data-k="repetida"]', repetida)
        pg.click('.ov [data-action="clave-cambiar"]'); pg.wait_for_timeout(1500)
        return pg.locator('.ov .error').inner_text() if pg.locator('.ov .error').count() else ''

    ctx, pg = contexto()
    pg.evaluate("abrirAjustes()"); pg.wait_for_timeout(400)
    ok(pg.locator('.ov [data-action="cambiar-clave"]').count() == 0, "Fuera del modo edición no sale «Cambiar contraseña»")
    ok(entrar(pg, 'otra')[0] is False, "Contraseña mala: no entra")
    ok(entrar(pg, ' Clave de Prueba ')[0] is True, "La de prueba entra (sin distinguir mayúsculas ni espacios)")
    pg.evaluate("cerrarTodo(() => abrirAjustes())"); pg.wait_for_timeout(400)
    ok(pg.locator('.ov [data-action="cambiar-clave"]').count() == 1, "En modo edición sale «Cambiar contraseña»")
    ok('no es correcta' in cambiar(pg, 'mala', NUEVA, NUEVA), "Actual mal: no se cambia")
    ok('10 caracteres' in cambiar(pg, 'clave de prueba', 'corta', 'corta'), "Nueva corta: no")
    ok('no coinciden' in cambiar(pg, 'clave de prueba', NUEVA, NUEVA + ' x'), "No coinciden: no")
    ok('igual' in cambiar(pg, 'clave de prueba', 'clave de prueba', 'clave de prueba'), "Igual que la actual: no")
    ok(pg.evaluate("!datos.edicion"), "Con errores no se toca nada")
    ok(cambiar(pg, 'clave de prueba', NUEVA, NUEVA) == '' and pg.locator('.ov [data-action="clave-publicar"]').count() == 1, "Cambiada; ofrece publicar en GitHub")
    ed = pg.evaluate("datos.edicion")
    ok(ed and ed['alg'] == 'pbkdf2-sha256' and ed['iter'] == 400000 and len(ed['huella']) == 64 and ed['sal'] and ed['fecha'], f"Se guarda su huella PBKDF2 con sal ({ed and ed['alg']})")
    todo = pg.evaluate("JSON.stringify(Object.assign({}, localStorage))") + pg.evaluate("generarHtml(new Date().toISOString())")
    ok('frase larga' not in todo.lower(), "La contraseña no está ni en el móvil ni en el app.html que se publicaría")
    ok(pg.evaluate("modoEdicion"), "Sigue en modo edición")
    pg.evaluate("cerrarTodo(); salirModoEdicion()")
    ok(entrar(pg, 'clave de prueba') == (False, 'Contraseña incorrecta'), "La de antes ya no entra")
    ok(entrar(pg, '  UNA FRASE LARGA DE PRUEBA ')[0] is True, "La nueva sí")
    html = pg.evaluate("generarHtml(new Date().toISOString())")
    ok(not pg.evaluate("window.__csp") and not pg.errs, f"Sin bloqueos de la CSP ni errores {pg.errs[:2]}")

    # Otro móvil, con la de antes recordada, abre el app.html publicado
    ctx2, pg2 = contexto(html, recordada=HUELLA)
    ok(not pg2.evaluate("modoEdicion") and not pg2.evaluate("claveRecordada()"), "Otro móvil: la de antes recordada ya no vale")
    ok(not pg2.locator('#btn-edicion').is_visible(), "…y no ve el lápiz")
    ok(entrar(pg2, 'clave de prueba')[0] is False and entrar(pg2, NUEVA)[0] is True, "…y entra con la nueva, no con la de antes")
    # Al juntar datos gana la cambiada más tarde
    r = pg2.evaluate("""() => {
      const loc = clonar(datos), arch = clonar(datos);
      loc.edicion = { ...datos.edicion, huella: 'a'.repeat(64), fecha: '2026-12-20T10:00:00Z' };
      arch.edicion = { ...datos.edicion, huella: 'b'.repeat(64), fecha: '2026-12-21T10:00:00Z' };
      const r1 = juntarConNuevos(loc, arch, null).datos.edicion.huella[0];
      loc.edicion.fecha = '2026-12-22T10:00:00Z';
      const r2 = juntarConNuevos(loc, arch, null).datos.edicion.huella[0];
      delete loc.edicion;
      const r3 = juntarConNuevos(loc, arch, null).datos.edicion.huella[0];
      return r1 + r2 + r3; }""")
    ok(r == 'bab', f"Al juntar: la del archivo si es más nueva, la del móvil si es más nueva, y la del archivo si el móvil no tiene ({r})")
    ok(not pg2.errs, f"Sin errores de página {pg2.errs[:2]}")
    b.close()
print("RESULTADO", res)
