"""Actualiza la liga «Federación» de app.html con el calendario de la RFFM
(Tercera División FS, Grupo 4): día, hora y pabellón de cada partido, y resultados.

Lo ejecuta GitHub (.github/workflows/federacion.yml) con dos horarios, y decide aquí si toca (hora de Madrid):
 - --cada-10 (cada 10 minutos): solo los días de partido de la Federación (días con algún partido con hora),
   de 9:00 a 23:59;
 - --cada-hora (cada hora): el resto de días, de 7 a 23.
Compara los partidos de app.html con los de la RFFM y solo guarda algo si son distintos.
Además guarda en federacion_actas.json el acta de cada partido jugado (goles con minuto y jugador,
tarjetas, alineaciones, entrenadores y árbitros): solo baja las que aún no tiene o no estaban cerradas.
El calendario de la RFFM tarda (a veces horas) en poner los resultados: de los partidos sin resultado que
empezaron hace más de 45 minutos se mira también el acta, y si está cerrada se toma su marcador.
Lanzado a mano (o con --siempre), lo hace siempre. Solo toca el grupo «fed»
del bloque de datos de app.html; si cambia algo, pone en ese grupo la fecha «actualizado»,
y los móviles cogen esa liga al abrir la app (aunque tengan cambios propios en lo demás).

Uso: python3 herramientas/actualizar_federacion.py app.html [--cada-10 | --cada-hora | --siempre]
"""
import datetime, json, os, re, sys, time, urllib.request
from zoneinfo import ZoneInfo

URL = ("https://www.rffm.es/competicion/calendario?temporada=22&tipojuego=3"
       "&competicion=26738221&grupo=26771029")
ORIGEN = "rffm:26771029"
URL_ACTA = "https://www.rffm.es/acta-partido/{}?temporada=22&competicion=26738221&grupo=26771029"
ARCHIVO_ACTAS = "federacion_actas.json"
MAX_ACTAS = 40   # actas que se bajan como mucho en una ejecución (para no cargar la web de la RFFM)
ESPERA_ACTA = 45  # minutos desde el inicio de un partido para empezar a mirar su acta (antes, se está jugando)
INI, FIN = "/* @@DATOS_INICIALES_INICIO@@ */", "/* @@DATOS_INICIALES_FIN@@ */"
PARTICULAS = {"de", "del", "y"}
TILDES = {"Gomez": "Gómez", "Zaburdon": "Zaburdón", "Torrejon": "Torrejón", "Alcala": "Alcalá",
          "Echevarria": "Echevarría", "Joaquin": "Joaquín", "Jose": "José", "Paraiso": "Paraíso",
          "Policlinico": "Policlínico", "Angeles": "Ángeles"}


def norm(t):
    return re.sub(r"\s+", " ", (t or "").strip().upper())


def palabra(w, i):
    if re.fullmatch(r"(?:[A-ZÑ]\.)+", w) or re.fullmatch(r"[IVX]+", w):
        return w                                   # P.M., S.S., C.D.M., II
    if i and w.lower() in PARTICULAS:
        return w.lower()
    w = w[:1].upper() + w[1:].lower()
    return TILDES.get(w, w)


def nombre_campo(c):
    c = re.sub(r"\s*\(futbol sala\)\s*$", "", (c or "").strip(), flags=re.I)
    return " ".join(palabra(w, i) for i, w in enumerate(c.split()))


PARTICULAS_NOMBRE = {"de", "del", "la", "las", "los", "y", "da", "do"}


def nombre_persona(n):
    """«APELLIDOS, NOMBRE» (como lo da la RFFM) → «Nombre Apellidos»."""
    n = re.sub(r"\s+", " ", (n or "").strip())
    if "," in n:
        ap, no = [x.strip() for x in n.split(",", 1)]
        n = f"{no} {ap}".strip()
    pal = []
    for i, w in enumerate(n.split(" ")):
        if i and w.lower() in PARTICULAS_NOMBRE:
            pal.append(w.lower())
        else:
            pal.append("-".join(x[:1].upper() + x[1:].lower() for x in w.split("-")))
    return " ".join(pal)


def leer_json_pagina(html):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        raise ValueError("la página no trae sus datos")
    return json.loads(m.group(1))["props"]["pageProps"]


def detalle_acta(game, acta):
    """Lo que la app enseña del acta. Goles: e = equipo al que sube al marcador (l/v); t = g (gol),
    p (penalti) o pp (en propia puerta, del jugador del otro equipo). Tarjetas: A, 2A (segunda amarilla) o R."""
    def num(x):
        try: return int(str(x).strip())
        except (TypeError, ValueError): return None
    lados = {"l": "local", "v": "visitante"}
    dorsal = {}
    jug = {}
    for e, lado in lados.items():
        lista = []
        for x in game.get(f"jugadores_equipo_{lado}") or []:
            d = num(x.get("dorsal"))
            dorsal[x.get("codjugador")] = d
            lista.append({"d": d, "n": nombre_persona(x.get("nombre_jugador")), "tit": 1 if str(x.get("titular")) == "1" else 0,
                          "cap": 1 if str(x.get("capitan")) == "1" else 0, "por": 1 if str(x.get("portero")) == "1" else 0,
                          "jug": 1 if str(x.get("participacion")) == "1" else 0})
        lista.sort(key=lambda j: (-j["tit"], j["d"] if j["d"] is not None else 999))
        jug[e] = lista
    goles = []
    for e, lado in lados.items():
        otro = "v" if e == "l" else "l"
        for x in game.get(f"goles_equipo_{lado}") or []:
            t = {"100": "g", "101": "p", "102": "pp"}.get(str(x.get("tipo_gol")), "g")
            goles.append({"e": otro if t == "pp" else e, "m": num(x.get("minuto")), "n": nombre_persona(x.get("nombre_jugador")),
                          "d": dorsal.get(x.get("codjugador")), "t": t})
    goles.sort(key=lambda g: (g["m"] if g["m"] is not None else 999))
    tarjetas = []
    for e, lado in lados.items():
        for x in game.get(f"tarjetas_equipo_{lado}") or []:
            cod = str(x.get("codigo_tipo_amonestacion"))
            t = "R" if cod == "101" else "2A" if str(x.get("segunda_amarilla")) == "1" else "A"
            tarjetas.append({"e": e, "m": num(x.get("minuto")), "n": nombre_persona(x.get("nombre_jugador")),
                             "d": dorsal.get(x.get("codjugador")), "t": t})
    tarjetas.sort(key=lambda c: (c["m"] if c["m"] is not None else 999))
    return {"acta": str(acta), "cerrada": 1 if str(game.get("acta_cerrada")) == "1" else 0,
            "gl": num(game.get("goles_local")), "gv": num(game.get("goles_visitante")),
            "goles": goles, "tarjetas": tarjetas, "jug": jug,
            "ent": {e: nombre_persona(game.get(f"entrenador_{lado}")) for e, lado in lados.items() if (game.get(f"entrenador_{lado}") or "").strip()},
            "arb": [nombre_persona(a.get("nombre_arbitro")) for a in game.get("arbitros_partido") or [] if (a.get("nombre_arbitro") or "").strip()]}


def actualizar_actas(g, ruta_actas, bajar_pagina):
    """Baja las actas de los partidos jugados que aún no están (o no estaban cerradas) y las guarda."""
    try:
        actas = json.load(open(ruta_actas, encoding="utf-8"))
    except (OSError, ValueError):
        actas = {}
    pendientes = [p for p in g["partidos"] if p.get("acta") and p.get("estado") == "jugado"
                  and (actas.get(p["id"]) or {}).get("cerrada") != 1]
    nuevas = 0
    for p in pendientes[:MAX_ACTAS]:
        try:
            game = leer_json_pagina(bajar_pagina(URL_ACTA.format(p["acta"]))).get("game")
        except Exception as e:   # una acta que falla no para el resto
            print("Aviso: acta", p["acta"], "no disponible:", e); continue
        # Sin datos en la RFFM: se apunta para no volver a pedirla en cada ejecución
        actas[p["id"]] = detalle_acta(game, p["acta"]) if game else {"acta": str(p["acta"]), "cerrada": 1, "sin": 1}
        nuevas += 1
        time.sleep(0.5)
    if nuevas:
        json.dump(actas, open(ruta_actas, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print("Actas nuevas o actualizadas:", nuevas, "· pendientes:", max(0, len(pendientes) - MAX_ACTAS))
    return nuevas


def bajar(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Gayolas; actualizacion de la liga)",
                                               "Accept-Language": "es-ES,es;q=0.9"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8", "replace")


def partidos_web(html):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        raise SystemExit("La página de la RFFM no trae los datos del calendario (¿ha cambiado la web?)")
    cal = json.loads(m.group(1))["props"]["pageProps"]["calendar"]
    out = []
    for r in cal["rounds"]:
        n = int(r["codjornada"])
        fr = re.search(r"\((\d\d)-(\d\d)-(\d{4})\)", r["jornada"])
        sab = datetime.date(int(fr[3]), int(fr[2]), int(fr[1]))
        dom = sab + datetime.timedelta(days=(6 - sab.weekday()) % 7)
        for e in r["equipos"]:
            f = datetime.datetime.strptime(e["fecha"], "%d-%m-%Y").date() if e.get("fecha") else None
            out.append({"jornada": n, "domingo": dom.isoformat(), "local": norm(e["equipo_local"]),
                        "visitante": norm(e["equipo_visitante"]), "fecha": f.isoformat() if f else "",
                        "hora": (e.get("hora") or "").strip(), "campo": nombre_campo(e.get("campo")),
                        "gl": (e.get("goles_casa") or "").strip(), "gv": (e.get("goles_visitante") or "").strip(),
                        "acta": str(e.get("codacta") or "")})
    return cal, out


def resultados_de_actas(g, ahora, bajar_pagina):
    """El calendario de la RFFM tarda en poner los resultados (a veces horas), aunque el acta ya esté cerrada.
    De los partidos sin resultado que empezaron hace más de ESPERA_ACTA minutos (en la última semana), se mira el
    acta: si está cerrada y trae el marcador, ese es el resultado. Devuelve cuántos partidos cambian."""
    cambios = 0
    for p in g["partidos"]:
        t = p.get("fechaReprogramada") or p.get("fecha") or ""
        if p.get("estado") == "jugado" or not p.get("acta") or "T" not in t:
            continue
        inicio = datetime.datetime.fromisoformat(t)
        if not ahora - datetime.timedelta(days=7) <= inicio <= ahora - datetime.timedelta(minutes=ESPERA_ACTA):
            continue
        try:
            game = leer_json_pagina(bajar_pagina(URL_ACTA.format(p["acta"]))).get("game") or {}
        except Exception as e:   # una acta que falla no para el resto
            print("Aviso: acta", p["acta"], "no disponible:", e); continue
        gl, gv = (str(game.get(k) or "").strip() for k in ("goles_local", "goles_visitante"))
        if str(game.get("acta_cerrada")) == "1" and str(game.get("suspendido") or "0") == "0" \
                and re.fullmatch(r"\d+", gl) and re.fullmatch(r"\d+", gv):
            p.update(estado="jugado", golesLocal=int(gl), golesVisitante=int(gv))
            cambios += 1
            print(f"J{p['jornada']}: {gl}-{gv} del acta {p['acta']} (el calendario aún no lo tiene)")
        time.sleep(0.5)
    return cambios


def aplicar(g, web):
    eq = {}
    for e in g["equipos"]:
        for a in [e["nombre"], *e.get("aliasWeb", [])]:
            eq[norm(a)] = e["id"]
    idx = {(p["jornada"], p["local"], p["visitante"]): p for p in g["partidos"]}
    cambios, avisos = 0, []
    for w in web:
        l, v = eq.get(w["local"]), eq.get(w["visitante"])
        p = idx.get((w["jornada"], l, v)) if l and v else None
        if not p:
            avisos.append(f"J{w['jornada']}: no se reconoce {w['local']} - {w['visitante']}"); continue
        antes = json.dumps(p, sort_keys=True)
        if w["hora"] and w["fecha"]:
            real = f"{w['fecha']}T{w['hora']}"
            if w["fecha"] > w["domingo"]:
                # Aplazado: se juega después del fin de semana de su jornada. Como en la liga municipal, «fecha» es
                # la de su jornada (su domingo) y «fechaReprogramada», el día y la hora en que se juega
                p["fecha"], p["fechaReprogramada"] = w["domingo"], real
            else:
                p["fecha"] = real
                if p.get("fechaReprogramada"):
                    p["fechaReprogramada"] = None   # vuelve a su fin de semana (o se adelanta): ya no está aplazado
        elif "T" not in (p.get("fecha") or "") and not p.get("fechaReprogramada"):
            p["fecha"] = w["domingo"]          # sin día ni hora aún: la jornada (su domingo), «por confirmar»
        if w["campo"]:
            p["campo"] = w["campo"]
        if w["acta"]:
            p["acta"] = w["acta"]   # número del acta en la RFFM (para su detalle y el enlace a la web)
        if re.fullmatch(r"\d+", w["gl"]) and re.fullmatch(r"\d+", w["gv"]):
            p.update(estado="jugado", golesLocal=int(w["gl"]), golesVisitante=int(w["gv"]))
        if json.dumps(p, sort_keys=True) != antes:
            cambios += 1
    return cambios, avisos


MADRID = ZoneInfo("Europe/Madrid")
DIA_DE_PARTIDO = (9, 23)   # cada 10 minutos, de 9:00 a 23:59
RESTO_DE_DIAS = (7, 23)    # cada hora, de 7 a 23


def es_dia_de_partido(g, dia):
    """Hay algún partido de la Federación ese día con día y hora confirmados (los aplazados, el día en que se juegan)."""
    return any((p.get("fechaReprogramada") or p.get("fecha") or "").startswith(dia.isoformat() + "T") for p in g["partidos"])


def motivo_para_bajar(g, ahora, modo):
    """Por qué toca bajar la RFFM ahora (hora de Madrid, sin zona), o None si no toca.
    modo: "cada-10" (lanzado cada 10 minutos) o "cada-hora" (lanzado cada hora)."""
    if es_dia_de_partido(g, ahora.date()):
        if modo == "cada-10" and DIA_DE_PARTIDO[0] <= ahora.hour <= DIA_DE_PARTIDO[1]:
            return "día de partido: cada 10 minutos de 9:00 a 23:59"
    elif modo == "cada-hora" and RESTO_DE_DIAS[0] <= ahora.hour <= RESTO_DE_DIAS[1]:
        return "día sin partidos: cada hora de 7 a 23"
    return None


def leer(ruta):
    s = open(ruta, encoding="utf-8").read()
    a, b = s.index(INI) + len(INI), s.index(FIN)
    bloque = s[a:b]
    i, j = bloque.index("{"), bloque.rindex("}")
    return s, a, b, bloque, i, j, json.loads(bloque[i:j + 1])


def main(ruta, modo="cada-10"):
    s, a, b, bloque, i, j, datos = leer(ruta)
    g = next((x for x in datos.get("grupos", []) if x.get("id") == "fed"), None)
    if not g or g.get("origen") != ORIGEN:
        raise SystemExit("app.html no tiene la liga Federación (Grupo 4)")
    ahora = datetime.datetime.now(MADRID).replace(tzinfo=None, second=0, microsecond=0)
    motivo = "lanzado a mano" if modo == "siempre" else motivo_para_bajar(g, ahora, modo)
    if not motivo:
        print(f"{ahora:%d/%m %H:%M}: no toca ({'día de partido' if es_dia_de_partido(g, ahora.date()) else 'día sin partidos'}, horario «{modo}»)")
        return
    print(f"{ahora:%d/%m %H:%M}: se actualiza ({motivo})")
    paginas = {}
    def bajar_una_vez(url):   # cada acta se baja una sola vez por ejecución
        if url not in paginas:
            paginas[url] = bajar(url)
        return paginas[url]
    cal, web = partidos_web(bajar(URL))
    print(cal.get("competicion"), cal.get("grupo"), len(web), "partidos en la RFFM")
    cambios, avisos = aplicar(g, web)
    for x in avisos:
        print("Aviso:", x)
    if len(avisos) > len(web) // 2:
        raise SystemExit("Demasiados partidos sin reconocer: no se toca nada")
    # Resultados que el calendario aún no tiene, pero sí el acta cerrada
    cambios += resultados_de_actas(g, ahora, bajar_una_vez)
    print("Partidos con cambios:", cambios)
    if cambios:
        g["actualizado"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
        nuevo = bloque[:i] + json.dumps(datos, ensure_ascii=False, indent=2).replace("<", "\\u003c") + bloque[j + 1:]
        open(ruta, "w", encoding="utf-8").write(s[:a] + nuevo + s[b:])
    # Actas de los partidos jugados (en un archivo aparte, que la app lee al abrir un partido)
    actualizar_actas(g, os.path.join(os.path.dirname(os.path.abspath(ruta)), ARCHIVO_ACTAS), bajar_una_vez)


if __name__ == "__main__":
    args = [x for x in sys.argv[1:] if not x.startswith("--")]
    modos = [x[2:] for x in sys.argv[1:] if x in ("--cada-10", "--cada-hora", "--siempre")]
    main(args[0] if args else "app.html", modos[0] if modos else "cada-10")
