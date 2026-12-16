"""Actualiza la liga «Federación» de app.html con el calendario de la RFFM
(Tercera División FS, Grupo 4): día, hora y pabellón de cada partido, y resultados.

Lo ejecuta GitHub (.github/workflows/federacion.yml) con dos horarios, y decide aquí si toca (hora de Madrid):
 - --cada-10 (cada 10 minutos): solo los días de partido de la Federación (días con algún partido con hora),
   de 9:00 a 23:59;
 - --cada-hora (cada hora): el resto de días, de 7 a 23.
Compara los partidos de app.html con los de la RFFM y solo guarda algo si son distintos.
Lanzado a mano (o con --siempre), lo hace siempre. Solo toca el grupo «fed»
del bloque de datos de app.html; si cambia algo, pone en ese grupo la fecha «actualizado»,
y los móviles cogen esa liga al abrir la app (aunque tengan cambios propios en lo demás).

Uso: python3 herramientas/actualizar_federacion.py app.html [--cada-10 | --cada-hora | --siempre]
"""
import datetime, json, os, re, sys, urllib.request
from zoneinfo import ZoneInfo

URL = ("https://www.rffm.es/competicion/calendario?temporada=22&tipojuego=3"
       "&competicion=26738221&grupo=26771029")
ORIGEN = "rffm:26771029"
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
                        "gl": (e.get("goles_casa") or "").strip(), "gv": (e.get("goles_visitante") or "").strip()})
    return cal, out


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
            p["fecha"] = f"{w['fecha']}T{w['hora']}"
        elif "T" not in (p.get("fecha") or ""):
            p["fecha"] = w["domingo"]          # sin día ni hora aún: la jornada (su domingo), «por confirmar»
        if w["campo"]:
            p["campo"] = w["campo"]
        if re.fullmatch(r"\d+", w["gl"]) and re.fullmatch(r"\d+", w["gv"]):
            p.update(estado="jugado", golesLocal=int(w["gl"]), golesVisitante=int(w["gv"]))
        if json.dumps(p, sort_keys=True) != antes:
            cambios += 1
    return cambios, avisos


MADRID = ZoneInfo("Europe/Madrid")
DIA_DE_PARTIDO = (9, 23)   # cada 10 minutos, de 9:00 a 23:59
RESTO_DE_DIAS = (7, 23)    # cada hora, de 7 a 23


def es_dia_de_partido(g, dia):
    """Hay algún partido de la Federación ese día con día y hora confirmados."""
    return any((p.get("fecha") or "").startswith(dia.isoformat() + "T") for p in g["partidos"])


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
    cal, web = partidos_web(bajar(URL))
    print(cal.get("competicion"), cal.get("grupo"), len(web), "partidos en la RFFM")
    cambios, avisos = aplicar(g, web)
    for x in avisos:
        print("Aviso:", x)
    if len(avisos) > len(web) // 2:
        raise SystemExit("Demasiados partidos sin reconocer: no se toca nada")
    print("Partidos con cambios:", cambios)
    if cambios:
        g["actualizado"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
        nuevo = bloque[:i] + json.dumps(datos, ensure_ascii=False, indent=2) + bloque[j + 1:]
        open(ruta, "w", encoding="utf-8").write(s[:a] + nuevo + s[b:])


if __name__ == "__main__":
    args = [x for x in sys.argv[1:] if not x.startswith("--")]
    modos = [x[2:] for x in sys.argv[1:] if x in ("--cada-10", "--cada-hora", "--siempre")]
    main(args[0] if args else "app.html", modos[0] if modos else "cada-10")
