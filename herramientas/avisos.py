#!/usr/bin/env python3
"""Avisos al móvil: qué ha cambiado entre dos versiones de los datos de app.html (antes y después de una
actualización automática) que merezca un aviso. Escribe la lista en JSON por la salida estándar; la envía
herramientas/enviar_avisos.py al buzón de avisos (avisos/worker.js).

Tipos (el móvil elige cuáles quiere, en Ajustes › Avisos):
  res_gay      Resultados de la liga de Gayolas: uno por jornada, cuando la web publica sus resultados (salen todos
               a la vez), con el de Gayolas primero.
  cambio_gay   Cambios (día, hora, campo o aplazamiento) del partido de Gayolas de la próxima jornada.
  res_cha      Resultado del partido de FS Chamberí (Federación).
  res_fed      Resultados de la Federación: uno por partido, cuando se actualiza su resultado.
  horario_cha  Se publica o cambia el día, la hora o el pabellón de un partido de FS Chamberí.

Un resultado de la Federación que aparece antes de que acabe el partido (menos de 70 minutos desde el inicio) puede
ser provisional: no se avisa hasta que cambie después o se cierre el acta. Cada aviso lleva un id con su contenido:
el buzón no manda dos veces el mismo.

Uso: python3 herramientas/avisos.py antes.html despues.html [--actas-antes A.json --actas-despues B.json]
                                  [--ahora AAAA-MM-DDTHH:MM]   (hora de Madrid; por defecto, la actual)
"""
import datetime
import hashlib
import json
import sys
from zoneinfo import ZoneInfo

INI, FIN = "/* @@DATOS_INICIALES_INICIO@@ */", "/* @@DATOS_INICIALES_FIN@@ */"
MADRID = ZoneInfo("Europe/Madrid")
GAY = "gay"
FED = "fed"
DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"]
MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
URL_MUN, URL_FED = "./app.html?ctx=mun", "./app.html?ctx=fed"
PROVISIONAL = datetime.timedelta(minutes=70)    # antes, un resultado de la Federación puede ser el del descanso
RECIENTE = datetime.timedelta(days=4)           # resultados de partidos de hace más días: correcciones, sin aviso
HORIZONTE = datetime.timedelta(days=45)         # horarios del Chamberí: solo de los partidos de las próximas semanas


def datos_de(ruta):
    s = open(ruta, encoding="utf-8").read()
    bloque = s[s.index(INI) + len(INI):s.index(FIN)]
    return json.loads(bloque[bloque.index("{"):bloque.rindex("}") + 1])


def leer_actas(ruta):
    try:
        return json.load(open(ruta, encoding="utf-8")) if ruta else {}
    except (OSError, ValueError):
        return {}


def huella(*partes):
    return hashlib.sha1("|".join(map(str, partes)).encode()).hexdigest()[:12]


def cuando(p):
    """Día y hora en que se juega (texto "AAAA-MM-DD" o "AAAA-MM-DDTHH:MM", hora de Madrid)."""
    return p.get("fechaReprogramada") or p.get("fecha") or ""


def a_fecha(t):
    if not t:
        return None
    try:
        return datetime.datetime.fromisoformat(t if "T" in t else t + "T00:00")
    except ValueError:
        return None


def fmt_cuando(t):
    f = a_fecha(t)
    if not f:
        return "fecha por confirmar"
    dia = f"{DIAS[f.weekday()]} {f.day} {MESES[f.month - 1]}"
    return f"{dia}, {f:%H:%M}" if "T" in t else f"{dia} (hora por confirmar)"


def con_mayuscula(t):
    return t[:1].upper() + t[1:]


# ---------------------------------------------------------------- Liga de Gayolas
def res_mun(p):
    if not p or p.get("estado") not in ("jugado", "incomparecencia"):
        return None
    if p.get("golesLocal") is None or p.get("golesVisitante") is None:
        return None
    return (p.get("estado"), p["golesLocal"], p["golesVisitante"], p.get("noPresentado"))


def linea_mun(p, nombre):
    if p.get("estado") == "incomparecencia" and p.get("noPresentado"):
        return f"{nombre(p['local'])} – {nombre(p['visitante'])}: no se presentó {nombre(p['noPresentado'])}"
    return f"{nombre(p['local'])} {p['golesLocal']}-{p['golesVisitante']} {nombre(p['visitante'])}"


def proximo_gay(partidos, ahora):
    """El partido de Gayolas de la próxima jornada: el primero sin resultado que aún no ha empezado
    (los aplazados sin fecha nueva cuentan por su fecha original)."""
    cand = []
    for p in partidos:
        if GAY not in (p.get("local"), p.get("visitante")) or res_mun(p):
            continue
        f = a_fecha(cuando(p)) or a_fecha(p.get("fecha"))
        if f and f >= ahora - datetime.timedelta(minutes=5):
            cand.append((f, p["jornada"], p["id"]))
    return min(cand)[2] if cand else None


def horario_mun(p):
    return (p.get("fecha"), p.get("fechaReprogramada"), p.get("campo"), p.get("estado") == "aplazado")


def texto_horario_mun(p):
    if p.get("estado") == "aplazado" and not p.get("fechaReprogramada"):
        return "Aplazado: fecha por confirmar"
    t = fmt_cuando(cuando(p))
    if p.get("campo"):
        t += f" · {p['campo']}"
    return ("Aplazado: " + t) if p.get("fechaReprogramada") else con_mayuscula(t)


def avisos_liga_gay(antes, despues, ahora):
    nombres = {e["id"]: e["nombre"] for e in despues.get("equipos", [])}
    nombre = lambda i: nombres.get(i, i or "?")
    previos = {p["id"]: p for p in antes.get("partidos", [])}
    avisos = []

    # Resultados: los nuevos (o corregidos) de cada jornada, en un solo aviso
    por_jornada = {}
    for p in despues.get("partidos", []):
        r = res_mun(p)
        if not r or r == res_mun(previos.get(p["id"])):
            continue
        f = a_fecha(cuando(p))
        if f and ahora - f > RECIENTE * 4:     # corrección de un partido muy antiguo: sin aviso
            continue
        por_jornada.setdefault(p["jornada"], []).append(p)
    for j, nuevos in sorted(por_jornada.items()):
        del_gay = next((p for p in despues["partidos"] if p["jornada"] == j and GAY in (p["local"], p["visitante"]) and res_mun(p)), None)
        lineas = ([linea_mun(del_gay, nombre)] if del_gay else []) + [linea_mun(p, nombre) for p in nuevos if p is not del_gay]
        cuerpo = " · ".join(lineas[:4]) + (f" · y {len(lineas) - 4} más" if len(lineas) > 4 else "")
        avisos.append({
            "id": "rg:" + huella(j, *sorted(f"{p['id']}={res_mun(p)}" for p in nuevos)),
            "tipos": ["res_gay"], "titulo": f"Liga Chamartín · Jornada {j}: resultados",
            "cuerpo": cuerpo, "tag": f"res-gay-j{j}", "url": URL_MUN})

    # Cambios en el partido de Gayolas de la próxima jornada (el de antes y el de ahora, por si se aplazó)
    ahora_ids = {p["id"]: p for p in despues.get("partidos", [])}
    for pid in dict.fromkeys(x for x in (proximo_gay(antes.get("partidos", []), ahora), proximo_gay(despues.get("partidos", []), ahora)) if x):
        a, d = previos.get(pid), ahora_ids.get(pid)
        if not a or not d or res_mun(d) or horario_mun(a) == horario_mun(d):
            continue
        ha, hd = horario_mun(a), horario_mun(d)
        que = "aplazado" if hd[3] and not ha[3] else "cambio de campo" if (ha[0], ha[1], ha[3]) == (hd[0], hd[1], hd[3]) else "cambio de horario"
        avisos.append({
            "id": "cg:" + huella(pid, *hd), "tipos": ["cambio_gay"], "titulo": f"Gayolas · Jornada {d['jornada']}: {que}",
            "cuerpo": f"{nombre(d['local'])} – {nombre(d['visitante'])}\n{texto_horario_mun(d)}\nAntes: {texto_horario_mun(a)}",
            "tag": f"cambio-gay-{pid}", "url": URL_MUN})
    return avisos


# ---------------------------------------------------------------- Federación
def res_fed(p):
    if not p or p.get("estado") != "jugado" or p.get("golesLocal") is None or p.get("golesVisitante") is None:
        return None
    return (p["golesLocal"], p["golesVisitante"])


def horario_fed(p):
    return (p.get("fecha"), p.get("fechaReprogramada"), p.get("campo"))


def texto_horario_fed(p):
    t = cuando(p)
    if "T" not in t:
        return "Por confirmar"
    s = con_mayuscula(fmt_cuando(t)) + (f" · {p['campo']}" if p.get("campo") else "")
    return ("Aplazado: " + s) if p.get("fechaReprogramada") else s


def avisos_federacion(antes, despues, ahora, actas_antes, actas_despues):
    g = next((x for x in despues.get("grupos", []) if x.get("id") == FED), None)
    g0 = next((x for x in antes.get("grupos", []) if x.get("id") == FED), None) or {"partidos": []}
    if not g:
        return []
    nombres = {e["id"]: e["nombre"] for e in g.get("equipos", [])}
    nombre = lambda i: nombres.get(i, i or "?")
    dest = g.get("destacado")
    previos = {p["id"]: p for p in g0.get("partidos", [])}
    avisos = []
    for p in g.get("partidos", []):
        a = previos.get(p["id"])
        es_dest = dest in (p.get("local"), p.get("visitante"))
        inicio = a_fecha(cuando(p))
        # Resultado: nuevo o cambiado (y el partido ya ha acabado), o se acaba de cerrar el acta
        r = res_fed(p)
        if r and inicio and ahora - inicio <= RECIENTE:
            cambio = r != res_fed(a) and ahora - inicio >= PROVISIONAL
            acta = (actas_despues.get(p["id"]) or {}).get("cerrada") and not (actas_antes.get(p["id"]) or {}).get("cerrada")
            if cambio or acta:
                avisos.append({
                    "id": f"rf:{p['id']}:{r[0]}-{r[1]}", "tipos": ["res_fed"] + (["res_cha"] if es_dest else []),
                    "titulo": f"{nombre(dest) if es_dest else 'Federación'} · Jornada {p['jornada']}",
                    "cuerpo": f"{nombre(p['local'])} {r[0]}-{r[1]} {nombre(p['visitante'])}",
                    "tag": f"fed-{p['id']}", "url": URL_FED})
        # Horario del Chamberí: se publica o cambia el día, la hora o el pabellón (de un partido por jugar)
        if es_dest and a and not r and horario_fed(a) != horario_fed(p) and "T" in cuando(p):
            if inicio and ahora <= inicio <= ahora + HORIZONTE:
                antes_txt = texto_horario_fed(a)
                avisos.append({
                    "id": "hc:" + huella(p["id"], *horario_fed(p)), "tipos": ["horario_cha"],
                    "titulo": f"{nombre(dest)} · Jornada {p['jornada']}: horario",
                    "cuerpo": f"{nombre(p['local'])} – {nombre(p['visitante'])}\n{texto_horario_fed(p)}"
                              + (f"\nAntes: {antes_txt}" if antes_txt != "Por confirmar" else ""),
                    "tag": f"hor-cha-{p['id']}", "url": URL_FED})
    return avisos


def calcular(antes, despues, ahora, actas_antes=None, actas_despues=None):
    return avisos_liga_gay(antes, despues, ahora) + avisos_federacion(antes, despues, ahora, actas_antes or {}, actas_despues or {})


def main(argv):
    args, opc, i = [], {}, 0
    while i < len(argv):
        if argv[i].startswith("--"):
            opc[argv[i][2:]] = argv[i + 1]; i += 2
        else:
            args.append(argv[i]); i += 1
    if len(args) != 2:
        raise SystemExit(__doc__)
    ahora = datetime.datetime.fromisoformat(opc["ahora"]) if "ahora" in opc else datetime.datetime.now(MADRID).replace(tzinfo=None)
    avisos = calcular(datos_de(args[0]), datos_de(args[1]), ahora,
                      leer_actas(opc.get("actas-antes")), leer_actas(opc.get("actas-despues")))
    json.dump(avisos, sys.stdout, ensure_ascii=False, indent=1)
    print()
    for a in avisos:
        print(f"Aviso [{', '.join(a['tipos'])}] {a['titulo']}: {a['cuerpo']!r}", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1:])
