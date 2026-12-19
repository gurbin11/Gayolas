# Actualizador de la liga municipal (herramientas/actualizar_municipal.py): lee las páginas de deportesweb
# y compara igual que la app al importar a mano (encuentrosDeHtml y compararConWeb, en 06c_web.js).
# Usa las páginas guardadas de herramientas/muestras y variantes con aplazados, incomparecencias, etc.
from playwright.sync_api import sync_playwright
import datetime, json, os, re, sys

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(RAIZ, "herramientas"))
import actualizar_municipal as am

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

MUESTRAS = os.path.join(RAIZ, "herramientas", "muestras")
dm1 = open(os.path.join(MUESTRAS, "consultar_encuentros_DM1_gayolas.html"), encoding="utf-8").read()
sm2 = open(os.path.join(MUESTRAS, "consultar_encuentros_SM2.html"), encoding="utf-8").read()

def fila(html, local, visitante, nuevas):
    """Cambia las celdas de la fila local–visitante: nuevas = {índice de columna: texto}."""
    m = re.search(r"<tr>(?:(?!</tr>).)*?<td>" + re.escape(local) + r"</td><td>" + re.escape(visitante) + r"</td>.*?</tr>", html, re.S)
    assert m, (local, visitante)
    tds = re.findall(r"<td[^>]*>.*?</td>", m.group(0), re.S)
    for k, t in nuevas.items():
        tds[k] = re.sub(r"(<td[^>]*>).*?(</td>)", lambda x: x.group(1) + t + x.group(2), tds[k], count=1, flags=re.S)
    return html[:m.start()] + "<tr>" + "".join(tds) + "</tr>" + html[m.end():]

# Variantes: lo que puede traer la web
casos = [
    ("principal", "DM1 tal cual", dm1),
    ("sm2", "SM2 tal cual", sm2),
    ("principal", "resultado nuevo y corregido", fila(fila(dm1, "Q-107", "Catacrokers FC", {3: "5", 5: "7"}), "PANTHERS", "LOS CEBOLLITAS", {3: "6"})),
    ("principal", "aplazado sin fecha", fila(dm1, "Gayolas", "Q-107", {9: "Solicitado aplazamiento"})),
    ("principal", "reprogramado a otra fecha y campo", fila(dm1, "MOJO PICON", "Gayolas", {6: "21/03/2027", 7: "18:30", 8: "CDM Chamartín: PAB FS", 9: "Reprogramado"})),
    ("principal", "ya no figura como aplazado", fila(dm1, "Alcantaras", "Catacrokers FC", {9: ""})),
    ("principal", "incomparecencia", fila(dm1, "Gayolas", "LOS CEBOLLITAS", {3: "0", 5: "6", 9: "Incomparecencia"})),
    ("principal", "incomparecencia poco clara", fila(dm1, "MV CHAMARTIN", "PANTHERS", {3: "", 5: "", 9: "No presentado"})),
    ("principal", "cambio de hora", fila(dm1, "All Blacks", "BASI", {7: "13:30"})),
    ("principal", "campo nuevo", fila(dm1, "BASI", "PANTHERS", {8: "IDB NUEVO CAMPO:EXT:FS:1 - CHAMARTIN"})),
    ("sm2", "descanso cambiado", fila(sm2, "ANDONIS 2.0", "** DESCANSA **", {1: "Los Nikis"})),
]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 360, 'height': 740})
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install(time=datetime.datetime.fromisoformat('2026-12-19T08:40:00+01:00'))
    pg.goto('http://127.0.0.1:8765/Gayolas/app.html'); pg.wait_for_timeout(900)
    s, a, bb, bloque, i, j, datos0 = am.leer(os.path.join(RAIZ, "app.html"))

    for gid, nombre, html in casos:
        js = pg.evaluate("""([html, gid]) => {
            const web = encuentrosDeHtml(html);
            const L = gid === 'principal' ? ligaPropia() : ligaGrupo(grupoPorId(gid));
            const mapaEq = {}, mapaCampo = {};
            web.forEach(w => {
              const ns = w.descansa ? [/descansa/i.test(w.local) ? w.visitante : w.local] : [w.local, w.visitante];
              ns.forEach(n => { const e = equipoDeNombreWeb(n, L.equipos); mapaEq[claveNombre(n)] = e ? e.id : ''; });
              if (!w.descansa && w.campo) { const c = campoDeNombreWeb(w.campo); mapaCampo[claveNombre(w.campo)] = c ? c.nombre : CAMPO_NUEVO; }
            });
            const r = compararConWeb(web, mapaEq, mapaCampo, L);
            return { web, cambios: r.cambios.map(c => ({ id: c.p.id, nuevo: c.nuevo, n: c.lineas.length })),
                     avisos: r.avisos.length, noEnc: r.noEncontrados.length, iguales: r.iguales, descansos: r.descansos };
        }""", [html, gid])
        datos = json.loads(json.dumps(datos0))
        web = am.encuentros_de_html(html)
        ok(web == js["web"], f"{nombre}: mismas filas que la app ({len(web)})")
        L = am.liga(datos, gid)
        mapa_eq, mapa_campo = {}, {}
        for w in web:
            ns = [w["visitante"] if re.search("descansa", w["local"], re.I) else w["local"]] if w["descansa"] else [w["local"], w["visitante"]]
            for n in ns:
                e = am.equipo_de_nombre_web(n, L["equipos"]); mapa_eq[am.clave(n)] = e["id"] if e else ""
            if not w["descansa"] and w["campo"]:
                c = am.campo_de_nombre_web(w["campo"], datos["campos"]); mapa_campo[am.clave(w["campo"])] = c["nombre"] if c else am.CAMPO_NUEVO
        r = am.comparar(web, mapa_eq, mapa_campo, L, datos["campos"])
        py = {"cambios": [{"id": c["p"]["id"], "nuevo": c["nuevo"], "n": len(c["lineas"])} for c in r["cambios"]],
              "avisos": len(r["avisos"]), "noEnc": len(r["noEncontrados"]), "iguales": r["iguales"], "descansos": r["descansos"]}
        jsr = {k: js[k] for k in py}
        ok(py == jsr, f"{nombre}: misma comparación que la app ({len(py['cambios'])} cambios, {py['avisos']} avisos)")
        if py != jsr:
            print("   python:", json.dumps(py, ensure_ascii=False)[:600]); print("   app:   ", json.dumps(jsr, ensure_ascii=False)[:600])

    # Aplicar de verdad: lo de Gayolas nunca se toca; con la web tal cual no cambia nada
    datos = json.loads(json.dumps(datos0))
    log = []
    cambia = am.aplicar(datos, {"principal": am.encuentros_de_html(dm1)}, log.append)
    ok(not cambia and datos == datos0, "la muestra de Gayolas ya está en app.html: no cambia nada")
    datos = json.loads(json.dumps(datos0))
    cambia = am.aplicar(datos, {"principal": am.encuentros_de_html(casos[2][2]), "sm2": am.encuentros_de_html(casos[10][2])}, log.append)
    ok(cambia and datos["actualizado"] != datos0["actualizado"], "un resultado nuevo pone la fecha «actualizado» de arriba")
    for k in ("detalleGayolas", "jugadores", "ajustesPuntos", "equipos"):
        ok(datos[k] == datos0[k], f"no toca {k}")
    ok(next(g for g in datos["grupos"] if g["id"] == "fed") == next(g for g in datos0["grupos"] if g["id"] == "fed"), "no toca la Federación")
    g2 = next(g for g in datos["grupos"] if g["id"] == "sm2")
    ok(g2.get("origen") == "deportesweb:30692" and g2.get("actualizado"), "grupo con cambios: lleva origen y actualizado (los móviles lo cogen solos)")
    ok(g2["descansos"]["7"] == "sm206" and g2["ajustesPuntos"] == next(g for g in datos0["grupos"] if g["id"] == "sm2")["ajustesPuntos"], "descanso nuevo y sin tocar sus ajustes de puntos")
    ok(all(g == next(x for x in datos0["grupos"] if x["id"] == g["id"]) for g in datos["grupos"] if g["id"] not in ("sm2",)), "los grupos sin cambios quedan igual (sin origen)")
    # Campo nuevo: se añade con el nombre que propone la app
    datos = json.loads(json.dumps(datos0))
    am.aplicar(datos, {"principal": am.encuentros_de_html(casos[9][2])}, log.append)
    nuevo = [c for c in datos["campos"] if c not in datos0["campos"]]
    ok(len(nuevo) == 1 and nuevo[0]["nombre"] == "IDB NUEVO CAMPO" and nuevo[0]["aliasWeb"] == ["IDB NUEVO CAMPO:EXT:FS:1 - CHAMARTIN"], f"campo nuevo: {nuevo}")
    # Equipo que no se reconoce: se avisa y no se inventa
    datos = json.loads(json.dumps(datos0)); log = []
    am.aplicar(datos, {"principal": am.encuentros_de_html(dm1.replace("MOJO PICON", "MOJO PICÓN FC"))}, log.append)
    ok(datos == datos0 and any("sin reconocer" in x and "MOJO PICÓN FC" in x for x in log), "equipo desconocido: aviso y nada inventado")
    # Página equivocada (otro grupo): no se toca nada
    datos = json.loads(json.dumps(datos0)); log = []
    am.aplicar(datos, {"principal": am.encuentros_de_html(sm2)}, log.append)
    ok(datos == datos0 and any("no se toca nada" in x for x in log), "página de otro grupo: no se toca nada")

    # Cuándo toca
    M = lambda t: datetime.datetime.fromisoformat(t)
    ok(am.motivo_para_bajar(datos0, M("2026-12-19T10:00"), "cada-20") is not None, "sábado con partidos, 10:00: cada 20 minutos")
    ok(am.motivo_para_bajar(datos0, M("2026-12-19T08:00"), "cada-20") is None, "sábado con partidos, 8:00: aún no")
    ok(am.motivo_para_bajar(datos0, M("2026-12-26T12:00"), "cada-20") is None, "sábado sin partidos (Navidad): no")
    ok(am.motivo_para_bajar(datos0, M("2026-12-19T15:00"), "resto") is None, "repaso en día de partido: ya lo cubre el de 20 minutos")
    ok(am.motivo_para_bajar(datos0, M("2026-12-21T09:00"), "resto") is not None, "lunes: repaso")
    ok(am.motivo_para_bajar(datos0, M("2027-07-01T09:00"), "resto") is not None, "con partidos sin jugar no se da por terminada")
    fin = json.loads(json.dumps(datos0))
    for q in am.partidos_municipales(fin):
        q["estado"] = "jugado"
    ok(am.motivo_para_bajar(fin, M("2027-07-01T09:00"), "resto") is None, "temporada terminada: no se baja nada")
    ok(am.motivo_para_bajar(fin, M("2027-07-01T09:00"), "siempre") is not None, "a mano, siempre")

    print(errs); ok(not errs, 'sin errores de página')
    print(res)
