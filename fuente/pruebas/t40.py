# Datos nuevos (de la actualización automática) y cambios propios del móvil: se juntan sin perder nada.
# Resultados, horarios y campos vienen de la web; goles, convocatorias, crónicas… son del móvil. Un resultado puesto
# a mano se mantiene hasta que la web publique el suyo. Igual al abrir la app y al publicar en GitHub.
from playwright.sync_api import sync_playwright
import base64, datetime, json, os, re

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
INI, FIN = "/* @@DATOS_INICIALES_INICIO@@ */", "/* @@DATOS_INICIALES_FIN@@ */"
res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

ORIGINAL = open(os.path.join(RAIZ, "app.html"), encoding="utf-8").read()
def bloque(html):
    a, b = html.index(INI) + len(INI), html.index(FIN)
    t = html[a:b]
    return json.loads(t[t.index("{"):t.rindex("}") + 1])
def con_datos(d):
    a, b = ORIGINAL.index(INI) + len(INI), ORIGINAL.index(FIN)
    t = ORIGINAL[a:b]
    return ORIGINAL[:a] + t[:t.index("{")] + json.dumps(d, ensure_ascii=False, indent=2) + t[t.rindex("}") + 1:] + ORIGINAL[b:]
D0 = bloque(ORIGINAL)
# Fechas de «archivos nuevos»: siempre después de los datos de ahora (los datos avanzan con las actualizaciones)
def mas(h):
    t = datetime.datetime.fromisoformat(D0["actualizado"].replace("Z", "+00:00")) + datetime.timedelta(hours=h)
    return t.strftime("%Y-%m-%dT%H:%M:%S.000Z")
F1, F2, F3 = mas(1), mas(2), mas(24)
P = lambda d, pid: next(p for p in d["partidos"] if p["id"] == pid)
# Punto de partida de la prueba: domingo por la tarde, la J8 de Gayolas aún sin el resultado de la web
P(D0, "j08p5").update(estado="programado", golesLocal=None, golesVisitante=None, noPresentado=None)
ORIGINAL = con_datos(D0)

def nuevo_archivo(fecha, cambios, grupo_sm1=None):
    d = json.loads(json.dumps(D0)); d["actualizado"] = fecha
    for pid, c in cambios.items():
        P(d, pid).update(c)
    if grupo_sm1:
        g = next(x for x in d["grupos"] if x["id"] == "sm1"); g.update(grupo_sm1)
    return con_datos(d)

servir = {"html": ORIGINAL}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 360, 'height': 740}, service_workers="block")
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    ctx.route('**/Gayolas/app.html', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=servir["html"]))
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-20T20:00:00+01:00'))
    ev = pg.evaluate; W = lambda t=400: pg.wait_for_timeout(t)
    avisos = lambda: ev("[...document.querySelectorAll('.snackbar, .toast, [role=status]')].map(x => x.textContent).join(' | ')")
    URL = 'http://127.0.0.1:8765/Gayolas/app.html'

    def movil_con_cambios(con_base_web=True):
        """Este móvil parte del archivo de ahora y tiene cambios propios: el resultado del domingo puesto a mano,
        una crónica, una convocatoria y la hora de un partido cambiada aquí."""
        servir["html"] = ORIGINAL
        pg.goto(URL); W(300); ev("localStorage.clear()"); pg.goto(URL); W(900)
        ev("""(conBase) => {
          const d = clonar(datos);
          const p8 = d.partidos.find(p => p.id === 'j08p5'); Object.assign(p8, { estado: 'jugado', golesLocal: 5, golesVisitante: 3 });
          d.detalleGayolas.j08p5.cronica = 'Gran partido';
          d.detalleGayolas.j08p5.convocatoria.p02 = { estado: 'si', motivo: null, nota: '' };
          d.partidos.find(p => p.id === 'j10p4').fecha = '2027-01-17T13:00';
          const g = { base: FECHA_ARCHIVO, cambios: true, datos: d };
          if (conBase) g.baseWeb = webDePartidos(datosDelArchivo().partidos);
          localStorage.setItem(CLAVE_STORAGE, JSON.stringify(g));
        }""", con_base_web)

    # 1. Llega un archivo más nuevo (lunes): la web corrige un resultado, cambia una hora y trae un Otro grupo
    movil_con_cambios()
    servir["html"] = nuevo_archivo(F1, {
        "j07p1": {"golesLocal": 6},                                   # resultado corregido por la web
        "j09p2": {"fecha": "2027-01-10T11:00"},                       # hora nueva
    }, {"origen": "deportesweb:30691", "actualizado": F1})
    pg.goto(URL); W(1200)
    st = ev("({ base: almacen.base, cambios: almacen.cambios, d: datos })")
    d = st["d"]
    ok(not pg.locator('.ov').count(), "no pregunta nada al arrancar")
    ok(P(d, "j07p1")["golesLocal"] == 6, "coge el resultado corregido por la web")
    ok(P(d, "j09p2")["fecha"] == "2027-01-10T11:00", "coge la hora nueva de la web")
    ok(P(d, "j08p5")["estado"] == "jugado" and (P(d, "j08p5")["golesLocal"], P(d, "j08p5")["golesVisitante"]) == (5, 3), "mantiene el resultado puesto a mano (la web aún no lo tiene)")
    ok(P(d, "j10p4")["fecha"] == "2027-01-17T13:00", "mantiene la hora cambiada en el móvil (la web no la ha tocado)")
    ok(d["detalleGayolas"]["j08p5"]["cronica"] == "Gran partido" and d["detalleGayolas"]["j08p5"]["convocatoria"]["p02"]["estado"] == "si", "mantiene crónica y convocatoria")
    ok(next(g for g in d["grupos"] if g["id"] == "sm1").get("origen") == "deportesweb:30691", "coge el Otro grupo nuevo")
    ok(st["base"] == F1 and st["cambios"], "queda partiendo del archivo nuevo, con cambios propios")
    guardado = json.loads(ev("localStorage.getItem(CLAVE_STORAGE)"))
    ok(guardado["baseWeb"]["j07p1"]["resultado"] == json.dumps(["jugado", 6, 7, None], separators=(",", ":")), "guarda lo de la web del archivo nuevo")
    ok("al día" not in avisos(), "no avisa de que ha juntado los datos")

    # 2. El martes la web publica el resultado oficial (distinto): manda la web; lo del móvil sigue
    servir["html"] = nuevo_archivo(F3, {
        "j07p1": {"golesLocal": 6}, "j09p2": {"fecha": "2027-01-10T11:00"},
        "j08p5": {"estado": "jugado", "golesLocal": 5, "golesVisitante": 4},
    })
    pg.goto(URL); W(1200)
    d = ev("datos")
    ok((P(d, "j08p5")["golesLocal"], P(d, "j08p5")["golesVisitante"]) == (5, 4), "con el resultado oficial de la web, manda la web")
    ok(d["detalleGayolas"]["j08p5"]["cronica"] == "Gran partido" and P(d, "j10p4")["fecha"] == "2027-01-17T13:00", "y lo del móvil se mantiene")

    # 3. Móvil de antes (sin baseWeb): el resultado a mano se mantiene mientras la web no tenga uno
    movil_con_cambios(con_base_web=False)
    servir["html"] = nuevo_archivo(F1, {"j09p2": {"fecha": "2027-01-10T11:00"}})
    pg.goto(URL); W(1200)
    d = ev("datos")
    ok(P(d, "j08p5")["golesLocal"] == 5 and P(d, "j09p2")["fecha"] == "2027-01-10T11:00" and d["detalleGayolas"]["j08p5"]["cronica"] == "Gran partido",
       "sin referencia: resultado a mano y crónica se quedan; la hora nueva de la web se coge")

    # 4. Sin cambios propios: carga el archivo directamente, como siempre
    servir["html"] = ORIGINAL
    ev("localStorage.clear()"); pg.goto(URL); W(900)
    servir["html"] = nuevo_archivo(F1, {"j07p1": {"golesLocal": 6}})
    pg.goto(URL); W(1200)
    st = ev("({ cambios: almacen.cambios, g: datos.partidos.find(p => p.id === 'j07p1').golesLocal })")
    ok(st["g"] == 6 and not st["cambios"], "sin cambios propios: carga el archivo y queda sin cambios")

    # 5. Al publicar: en GitHub hay datos más nuevos (la actualización automática): se juntan y se publica todo
    movil_con_cambios()
    pg.goto(URL); W(1000)
    remoto = nuevo_archivo(F2, {"j07p1": {"golesLocal": 6}, "j09p2": {"fecha": "2027-01-10T11:00"}},
                           {"origen": "deportesweb:30691", "actualizado": F2})
    subido = {}
    def github(route):
        r = route.request
        if r.method == "PUT":
            subido["body"] = json.loads(r.post_data)
            return route.fulfill(status=200, content_type="application/json", body='{"content":{}}')
        if "raw" in (r.headers.get("accept") or ""):
            return route.fulfill(status=200, content_type="text/plain; charset=utf-8", body=remoto)
        return route.fulfill(status=200, content_type="application/json", body='{"sha":"abc"}')
    ctx.route("https://api.github.com/**", github)
    ev("localStorage.setItem(CLAVE_GITHUB, JSON.stringify({ repo: 'gurbin11/Gayolas', ruta: 'app.html', token: 'prueba' }))")
    ev("abrirPublicarGithub()"); W(500)
    pg.click('[data-action="gh-publicar"]'); W(2500)
    ok("body" in subido, "publica sin avisar de datos más nuevos")
    if "body" in subido:
        up = bloque(base64.b64decode(subido["body"]["content"]).decode("utf-8"))
        ok(P(up, "j07p1")["golesLocal"] == 6 and P(up, "j09p2")["fecha"] == "2027-01-10T11:00", "lo publicado lleva lo nuevo de la web")
        ok(P(up, "j08p5")["golesLocal"] == 5 and up["detalleGayolas"]["j08p5"]["cronica"] == "Gran partido" and P(up, "j10p4")["fecha"] == "2027-01-17T13:00",
           "y lo del móvil (resultado a mano, crónica, hora cambiada)")
        ok(next(g for g in up["grupos"] if g["id"] == "sm1").get("origen") == "deportesweb:30691", "y el Otro grupo nuevo")
        ok(subido["body"].get("sha") == "abc", "sobre la versión que había en GitHub")
    st = ev("({ cambios: almacen.cambios, web: !!almacen.baseWeb })")
    ok(not st["cambios"] and st["web"], "después, el móvil queda igual que lo publicado")
    ok("al día" not in avisos(), "al publicar tampoco avisa de lo juntado")

    print(errs); ok(not errs, 'sin errores de página')
    print(res)
