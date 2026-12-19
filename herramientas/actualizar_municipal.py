"""Actualiza la liga municipal de app.html (la de Gayolas y los «Otros grupos») con la web de Deportes
del Ayuntamiento (deportesweb.madrid.es, «Consulta de partidos»): resultados, fechas, horas, campos,
aplazados, incomparecencias y descansos.

Lo ejecuta GitHub (.github/workflows/municipal.yml) y decide aquí si toca (hora de Madrid):
 - --cada-hora (cada hora, todos los días): de 6:00 a 23:59, salvo si la temporada ha terminado;
 - --siempre (lanzado a mano): siempre.

La web no deja consultar sin navegador (ASP.NET con postbacks): se entra como «No identificado», se elige el
centro (Pradillo), cada grupo y «Buscar», con Playwright y Chrome. La comparación es la misma que hace la app al
importar a mano la página guardada (encuentrosDeHtml y compararConWeb, en fuente/partes/06c_web.js).

Solo toca los partidos (y los descansos de los grupos impares). Nunca toca detalleGayolas, jugadores ni
ajustesPuntos, ni la Federación. Si algo cambia:
 - en la liga de Gayolas, pone el «actualizado» de arriba (los móviles sin cambios propios lo cogen solos);
 - en un Otro grupo, le pone «origen» y «actualizado» (los móviles lo sustituyen aunque tengan cambios).
Un equipo que no se reconoce no se inventa: se avisa y ese partido se salta. Un campo nuevo se añade
con el nombre que propone la app (lo que va antes de los «:»).

Uso:
  python3 herramientas/actualizar_municipal.py app.html                 baja la web y aplica (a mano)
  python3 herramientas/actualizar_municipal.py app.html --decidir --cada-hora | --siempre
                                                                        escribe «toca=si» o «toca=no»
  python3 herramientas/actualizar_municipal.py app.html --bajar web.json    solo baja (necesita Playwright)
  python3 herramientas/actualizar_municipal.py app.html --aplicar web.json  solo aplica (sin red)
  python3 herramientas/actualizar_municipal.py app.html --html sm2=pagina.html [--html …]
                                                                        aplica páginas guardadas (pruebas)
  --simular: enseña los cambios sin escribir app.html.
"""
import datetime, json, re, sys, time, unicodedata
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

INI, FIN = "/* @@DATOS_INICIALES_INICIO@@ */", "/* @@DATOS_INICIALES_FIN@@ */"
MADRID = ZoneInfo("Europe/Madrid")
PRINCIPAL = "principal"   # la liga de Gayolas (partidos de arriba del todo)

# Grupos de Chamartín en la web: id en la app, número del grupo en la web y su nombre (por si cambia el número)
GRUPOS = [
    {"id": PRINCIPAL, "web": "30694", "nombre": "JDM CHM FS SEN MAS DOM MAÑ 1"},
    {"id": "dm2", "web": "30695", "nombre": "JDM CHM FS SEN MAS DOM MAÑ 2"},
    {"id": "sm1", "web": "30691", "nombre": "JDM CHM FS SEN MAS SAB MAÑ 1"},
    {"id": "sm2", "web": "30692", "nombre": "JDM CHM FS SEN MAS SAB MAÑ 2"},
    {"id": "st", "web": "30693", "nombre": "JDM CHM FS SEN MAS SAB TAR"},
]

# La web
URL_LOGIN = "https://deportesweb.madrid.es/DeportesWeb/login"
CENTRO = "Pradillo"
_P = "ContentFixedSection_uConsultarEncuentros_uConsultarEncuentrosConsultar_"
IDS = {"grupo": _P + "ddlGrupos", "desde": _P + "ddlJornadaDesde", "hasta": _P + "ddlJornadaHasta",
       "buscar": _P + "btnBuscar", "res": _P + "divEncuentros"}

# Cuándo toca (hora de Madrid)
HORAS = (6, 23)                  # --cada-hora: todos los días, de 6:00 a 23:59
FIN_DE_TEMPORADA = 14            # días sin partidos pendientes tras el último para darla por terminada

CAMPO_NUEVO = "__nuevo__"


# ---------------------------------------------------------------------------------------------------
# Lo mismo que en la app (06c_web.js)
# ---------------------------------------------------------------------------------------------------
def clave(s):
    """claveNombre: sin acentos, en minúsculas y solo letras y números."""
    s = re.sub(r"[\u0300-\u036f]", "", unicodedata.normalize("NFD", str(s or ""))).lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def limpiar_abrev(s):
    return re.sub(r"[^A-Z0-9ÁÉÍÓÚÑÜ]", "", str(s or "").upper())[:4]


def abrev_campo_auto(nombre):
    palabras = [x for x in (limpiar_abrev(w) for w in str(nombre or "").strip().split()) if x]
    a = "".join(w[0] for w in palabras)[:4] if len(palabras) > 1 else limpiar_abrev(nombre)
    return a if len(a) >= 2 else (a + "X")[:2]


def nombre_campo_nuevo(web, campos):
    """nombreCampoNuevo: lo que va antes de los «:» del nombre de la web (sin repetir uno que ya exista)."""
    base = str(web).split(":")[0].strip() or str(web).strip()
    n, i = base, 2
    while any(clave(c["nombre"]) == clave(n) for c in campos):
        n, i = f"{base} {i}", i + 1
    return n


def equipo_de_nombre_web(nombre, equipos):
    k = clave(nombre)
    return (next((e for e in equipos if any(clave(a) == k for a in e.get("aliasWeb") or [])), None)
            or next((e for e in equipos if clave(e["nombre"]) == k), None)
            or next((e for e in equipos if clave(e.get("abrev")) == k), None))


def campo_de_nombre_web(nombre, campos):
    k = clave(nombre)
    return (next((c for c in campos if any(clave(a) == k for a in c.get("aliasWeb") or [])), None)
            or next((c for c in campos if clave(c["nombre"]) == k), None)
            or next((c for c in campos if clave(c.get("abrev")) == k), None))


class _Tablas(HTMLParser):
    """Tablas de la página: el texto del primer <th> de cada una y las celdas de sus filas (fuera del <thead>)."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tablas, self._t, self._th, self._celda = [], None, None, None

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self._t = {"th": None, "filas": [], "cab": False, "pie": False}
            self.tablas.append(self._t)
        elif self._t is None:
            return
        elif tag in ("thead", "tfoot"):
            self._t["cab" if tag == "thead" else "pie"] = True
        elif tag == "tr" and not self._t["cab"] and not self._t["pie"]:
            self._t["filas"].append([])
        elif tag in ("td", "th"):
            if tag == "th" and self._t["th"] is None:
                self._th = []
            if self._t["filas"] and not self._t["cab"] and not self._t["pie"]:
                self._celda = []
                self._t["filas"][-1].append(self._celda)

    def handle_endtag(self, tag):
        if self._t is None:
            return
        if tag in ("thead", "tfoot"):
            self._t["cab" if tag == "thead" else "pie"] = False
        elif tag == "th" and self._th is not None:
            self._t["th"], self._th = "".join(self._th), None
        elif tag == "table":
            self._t = None
        if tag in ("td", "th"):
            self._celda = None

    def handle_data(self, data):
        if self._th is not None:
            self._th.append(data)
        if self._celda is not None:
            self._celda.append(data)


def _texto(partes):
    return re.sub(r"\s+", " ", "".join(partes)).strip()


def encuentros_de_html(html):
    """encuentrosDeHtml: una tabla por jornada («Jornada N») y una fila por partido.
    Columnas: nº · local · visitante · goles local · «-» · goles visitante · fecha · hora · campo · observaciones…"""
    lector = _Tablas()
    lector.feed(html)
    lista = []
    for t in lector.tablas:
        mj = re.search(r"jornada\s+(\d+)", t["th"] or "", re.I)
        if not mj:
            continue
        for fila in t["filas"]:
            c = [_texto(x) for x in fila]
            fm = len(c) >= 9 and re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})", c[6])
            if not fm or not c[1] or not c[2]:
                continue
            hm = re.fullmatch(r"(\d{1,2}):(\d{2})", c[7])
            num = lambda s: int(s) if re.fullmatch(r"\d+", s) else None
            lista.append({
                "jornada": int(mj[1]), "local": c[1], "visitante": c[2], "gl": num(c[3]), "gv": num(c[5]),
                "descansa": bool(re.search("descansa", c[1], re.I) or re.search("descansa", c[2], re.I)),
                "fecha": f"{fm[3]}-{fm[2].zfill(2)}-{fm[1].zfill(2)}" + (f"T{hm[1].zfill(2)}:{hm[2]}" if hm else ""),
                "campo": c[8], "nota": " · ".join(x for x in c[9:] if x),
            })
    return lista


def fmt_fecha(f):
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?", f or "")
    return f"{m[3]}/{m[2]}/{m[1]}" + (f" {m[4]}" if m and m[4] else "") if m else str(f)


def comparar(web, mapa_eq, mapa_campo, L, campos):
    """compararConWeb. mapa_eq: clave → id de equipo; mapa_campo: clave → nombre de campo o CAMPO_NUEVO.
    L: {"equipos", "partidos", "diaJornada"}. Las filas «DESCANSA» dan los descansos de cada jornada."""
    r = {"cambios": [], "noEncontrados": [], "avisos": [], "iguales": 0, "descansos": {}}
    nombre_eq = {e["id"]: e["nombre"] for e in L["equipos"]}
    for w in web:
        if w["descansa"]:
            i = mapa_eq.get(clave(w["visitante"] if re.search("descansa", w["local"], re.I) else w["local"]))
            if i:
                r["descansos"][str(w["jornada"])] = i
            continue
        l, v = mapa_eq.get(clave(w["local"])), mapa_eq.get(clave(w["visitante"]))
        p = next((x for x in L["partidos"] if x["jornada"] == w["jornada"] and x["local"] == l and x["visitante"] == v), None) if l and v else None
        if not p:
            r["noEncontrados"].append(w)
            continue
        titulo = f"J{p['jornada']} · {nombre_eq.get(p['local'])} – {nombre_eq.get(p['visitante'])}"
        nuevo, lineas = {}, []
        fecha, frep, estado = p.get("fecha"), p.get("fechaReprogramada"), p.get("estado")
        # Fecha y hora (y aplazamientos). «Solicitado aplazamiento» sin «Reprogramado»: aplazado sin fecha nueva.
        reprog = bool(re.search(r"reprogram|aplaz", w["nota"], re.I))
        sin_fecha = bool(re.search("aplaz", w["nota"], re.I)) and not re.search("reprogram", w["nota"], re.I) and w["gl"] is None and w["gv"] is None
        if sin_fecha:
            if estado != "aplazado" or frep:
                nuevo.update(estado="aplazado", fechaReprogramada=None)
                lineas.append(("fecha", "Aplazado, aún sin fecha nueva"))
        elif L.get("diaJornada") is not None and "T" not in w["fecha"]:
            pass   # Federación: la web solo da el día de la jornada
        elif reprog and not frep and fecha == w["fecha"]:
            pass   # ya estaba en la nueva fecha
        elif reprog or frep:
            if frep != w["fecha"]:
                nuevo["fechaReprogramada"] = w["fecha"]
                lineas.append(("fecha", f"{'Aplazado' if reprog and not frep else 'Nueva fecha'}: {fmt_fecha(w['fecha'])}"
                                        + (f" (antes {fmt_fecha(frep)})" if frep else "")))
        elif fecha != w["fecha"]:
            nuevo["fecha"] = w["fecha"]
            lineas.append(("fecha", f"Fecha: {fmt_fecha(w['fecha'])} (antes {fmt_fecha(fecha)})"))
        # Campo
        mc = mapa_campo.get(clave(w["campo"]), "") if w["campo"] else ""
        campo = nombre_campo_nuevo(w["campo"], campos) if mc == CAMPO_NUEVO else mc
        if campo and campo != p.get("campo"):
            nuevo["campo"] = campo
            lineas.append(("campo", f"Campo: {campo}" + (f" (antes {p.get('campo')})" if p.get("campo") else "")))
        # Resultado
        gl, gv = w["gl"], w["gv"]
        tiene_res = p.get("golesLocal") is not None and p.get("golesVisitante") is not None
        if re.search(r"present|incompar", w["nota"], re.I):
            # Incomparecencia: no se presentó el equipo con 0 goles (si la web no deja claro cuál, se avisa)
            no_p = (p["local"] if gl == 0 and gv is not None and gv > 0
                    else p["visitante"] if gv == 0 and gl is not None and gl > 0 else None)
            if not no_p:
                r["avisos"].append(f"{titulo}: la web indica «{w['nota']}». Revísalo a mano.")
            elif estado != "incomparecencia" or p.get("noPresentado") != no_p:
                nuevo.update(estado="incomparecencia", noPresentado=no_p, golesLocal=None, golesVisitante=None)
                lineas.append(("corregido" if tiene_res or estado == "incomparecencia" else "resultado",
                               f"Incomparecencia de {nombre_eq.get(no_p)}"))
        elif gl is not None and gv is not None:
            if estado == "incomparecencia":
                r["avisos"].append(f"{titulo}: en la app es una incomparecencia y la web da {gl}-{gv}; no se cambia.")
            elif p.get("golesLocal") != gl or p.get("golesVisitante") != gv or estado != "jugado":
                nuevo.update(golesLocal=gl, golesVisitante=gv, estado="jugado")
                lineas.append(("corregido" if tiene_res else "resultado",
                               f"{'Resultado corregido' if tiene_res else 'Resultado'}: {gl}-{gv}"
                               + (f" (antes {p.get('golesLocal')}-{p.get('golesVisitante')})" if tiene_res else "")))
        else:
            if tiene_res and estado == "jugado":
                r["avisos"].append(f"{titulo}: la web aún no tiene resultado; se mantiene el {p.get('golesLocal')}-{p.get('golesVisitante')} de la app.")
            if reprog and not sin_fecha and estado == "programado":
                nuevo["estado"] = "aplazado"
            if not reprog and not frep and estado == "aplazado":
                nuevo["estado"] = "programado"
                if not lineas:
                    lineas.append(("fecha", "Ya no figura como aplazado"))
        if lineas:
            r["cambios"].append({"p": p, "titulo": titulo, "nuevo": nuevo, "lineas": lineas})
        else:
            r["iguales"] += 1
    return r


# ---------------------------------------------------------------------------------------------------
# app.html
# ---------------------------------------------------------------------------------------------------
def leer(ruta):
    s = open(ruta, encoding="utf-8").read()
    a, b = s.index(INI) + len(INI), s.index(FIN)
    bloque = s[a:b]
    i, j = bloque.index("{"), bloque.rindex("}")
    return s, a, b, bloque, i, j, json.loads(bloque[i:j + 1])


def escribir(ruta, s, a, b, bloque, i, j, datos):
    nuevo = bloque[:i] + json.dumps(datos, ensure_ascii=False, indent=2).replace("<", "\\u003c") + bloque[j + 1:]
    open(ruta, "w", encoding="utf-8").write(s[:a] + nuevo + s[b:])


def ahora_utc():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def grupo_de_app(datos, gid):
    return next((g for g in datos.get("grupos", []) if g.get("id") == gid), None)


def liga(datos, gid):
    """La liga tal como la compara la app: la de Gayolas (ligaPropia) o un grupo (ligaGrupo)."""
    if gid == PRINCIPAL:
        return {"equipos": datos["equipos"], "partidos": datos["partidos"], "diaJornada": None}
    g = grupo_de_app(datos, gid)
    return g and {"equipos": g["equipos"], "partidos": g["partidos"], "diaJornada": g.get("diaJornada")}


def aplicar_grupo(datos, G, web, log):
    """Compara un grupo con la web y aplica los cambios. Devuelve (partidos cambiados, descansos cambiados, campos nuevos)."""
    gid = G["id"]
    L = liga(datos, gid)
    nombre = "Gayolas (Domingo Mañana 1)" if gid == PRINCIPAL else (grupo_de_app(datos, gid) or {}).get("nombre", gid)
    if not L:
        log(f"· {nombre}: no está en app.html; se salta")
        return 0, False, 0
    partidos_web = [w for w in web if not w["descansa"]]
    if not partidos_web:
        log(f"· {nombre}: la web no trae partidos; no se toca nada")
        return 0, False, 0
    # Equipos de la web → equipos de la app
    nombres_eq = {}
    for w in web:
        if w["descansa"]:
            n = w["visitante"] if re.search("descansa", w["local"], re.I) else w["local"]
            nombres_eq[clave(n)] = n
        else:
            nombres_eq[clave(w["local"])] = w["local"]
            nombres_eq[clave(w["visitante"])] = w["visitante"]
    mapa_eq = {}
    for k, n in nombres_eq.items():
        e = equipo_de_nombre_web(n, L["equipos"])
        if e:
            mapa_eq[k] = e["id"]
        else:
            log(f"  Aviso: equipo de la web sin reconocer en {nombre}: «{n}» (añade ese nombre a sus «nombres en la web»)")
    if len(mapa_eq) * 2 < len(nombres_eq):
        log(f"· {nombre}: casi ningún equipo coincide con la web ({len(mapa_eq)} de {len(nombres_eq)}); no se toca nada")
        return 0, False, 0
    # Campos de la web → campos de la app. Uno que no está lleva el nombre que propone la app
    # (lo que va antes de los «:») y se añade a la lista solo si algún partido pasa a usarlo.
    mapa_campo, nuevos = {}, {}
    for w in partidos_web:
        k = clave(w["campo"])
        if not w["campo"] or k in mapa_campo:
            continue
        c = campo_de_nombre_web(w["campo"], datos["campos"])
        if c:
            mapa_campo[k] = c["nombre"]
        else:
            n = nombre_campo_nuevo(w["campo"], datos["campos"] + [{"nombre": x} for x in nuevos.values()])
            mapa_campo[k], nuevos[w["campo"]] = n, n
    r = comparar(web, mapa_eq, mapa_campo, L, datos["campos"])
    if len(r["noEncontrados"]) * 2 > len(partidos_web):
        log(f"· {nombre}: {len(r['noEncontrados'])} de {len(partidos_web)} partidos de la web no están en la app; no se toca nada")
        return 0, False, 0
    campos_nuevos = []
    for web_nombre, n in nuevos.items():
        if not any(c["nuevo"].get("campo") == n for c in r["cambios"]):
            continue
        abrev, i = abrev_campo_auto(n), 2
        while any(c.get("abrev") == abrev for c in datos["campos"]):
            abrev, i = (abrev_campo_auto(n)[:3] + str(i))[:4], i + 1
        datos["campos"].append({"nombre": n, "abrev": abrev, "aliasWeb": [web_nombre]})
        campos_nuevos.append(n)
        log(f"  Aviso: campo nuevo «{web_nombre}»: se añade como «{n}» ({abrev}); cámbiale el nombre en la app si quieres")
    # Partidos
    for c in r["cambios"]:
        c["p"].update(c["nuevo"])
    # Descansos (grupos con un número impar de equipos)
    descansos_cambiados = False
    if gid != PRINCIPAL and r["descansos"]:
        g = grupo_de_app(datos, gid)
        antes = dict(g.get("descansos") or {})
        juntos = {**antes, **r["descansos"]}
        if juntos != antes:
            g["descansos"] = dict(sorted(juntos.items(), key=lambda kv: int(kv[0]) if kv[0].isdigit() else 999))
            descansos_cambiados = True
    # Registro
    log(f"· {nombre}: {len(partidos_web)} partidos en la web · {len(r['cambios'])} con cambios · {r['iguales']} iguales"
        + (" · descansos al día" if descansos_cambiados else ""))
    for c in r["cambios"]:
        log(f"  {c['titulo']}: " + " · ".join(t for _, t in c["lineas"]))
    for a in r["avisos"]:
        log(f"  Aviso: {a}")
    for w in r["noEncontrados"]:
        log(f"  Aviso: no está en la app J{w['jornada']} {w['local']} – {w['visitante']}")
    return len(r["cambios"]), descansos_cambiados, len(campos_nuevos)


def aplicar(datos, web_grupos, log=print):
    """Aplica lo bajado de la web. Devuelve True si cambia algo."""
    marca = ahora_utc()
    algo = False
    for G in GRUPOS:
        web = web_grupos.get(G["id"])
        if web is None:
            continue
        n, desc, campos_nuevos = aplicar_grupo(datos, G, web, log)
        if G["id"] == PRINCIPAL:
            if n or campos_nuevos:
                datos["actualizado"] = marca   # los móviles sin cambios propios lo cogen solos; si tienen, se les pregunta
                algo = True
        else:
            if n or desc:
                g = grupo_de_app(datos, G["id"])
                g["origen"] = f"deportesweb:{G['web']}"   # con origen, los móviles sustituyen el grupo si el archivo es más nuevo
                g["actualizado"] = marca
                algo = True
            if campos_nuevos:
                datos["actualizado"] = marca
                algo = True
    return algo


# ---------------------------------------------------------------------------------------------------
# Cuándo toca
# ---------------------------------------------------------------------------------------------------
def partidos_municipales(datos):
    yield from datos.get("partidos", [])
    for G in GRUPOS:
        g = grupo_de_app(datos, G["id"]) if G["id"] != PRINCIPAL else None
        if g:
            yield from g.get("partidos", [])


def dia_efectivo(p):
    return (p.get("fechaReprogramada") or p.get("fecha") or "")[:10]


def motivo_para_bajar(datos, ahora, modo):
    """Por qué toca bajar la web ahora (hora de Madrid), o None si no toca."""
    if modo == "siempre":
        return "lanzado a mano"
    partidos = list(partidos_municipales(datos))
    pendientes = [p for p in partidos if p.get("estado") in ("programado", "aplazado")]
    ultimo = max((dia_efectivo(p) for p in partidos), default="")
    if not pendientes and ultimo and ultimo < (ahora.date() - datetime.timedelta(days=FIN_DE_TEMPORADA)).isoformat():
        return None   # temporada terminada
    if HORAS[0] <= ahora.hour <= HORAS[1]:
        return "cada hora, de 6:00 a 23:59"
    return None


# ---------------------------------------------------------------------------------------------------
# Bajar la web (Playwright)
# ---------------------------------------------------------------------------------------------------
# ¿Hay una petición de la página en curso? (ASP.NET AJAX; si la página no lo usa, no)
_EN_POSTBACK = ("(() => { try { const m = window.Sys && Sys.WebForms && Sys.WebForms.PageRequestManager;"
                " return !!(m && m.getInstance().get_isInAsyncPostBack()); } catch (e) { return false; } })()")


def bajar_web(grupos=GRUPOS, log=print, preparar=None):
    """Entra en la web como invitado y baja los encuentros de cada grupo. Devuelve ({id: [encuentros]}, {id: error}).
    preparar(contexto): solo para las pruebas (simular la web)."""
    from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
    salida, errores = {}, {}

    def es_postback(r):
        return r.request.method == "POST" and "deportesweb.madrid.es" in r.url

    def con_postback(page, accion):
        """Hace la acción y espera la respuesta del servidor (si no llega, sigue y ya esperará al contenido)."""
        try:
            with page.expect_response(es_postback, timeout=30000):
                accion()
        except PlaywrightTimeout:
            log("  (no se vio la respuesta del servidor; se espera al contenido)")

    def tarjeta(page, texto):
        return page.locator("article").filter(
            has=page.locator("h4", has_text=re.compile(r"^\s*" + re.escape(texto) + r"\s*$"))).first

    with sync_playwright() as pw:
        try:
            nav = pw.chromium.launch(channel="chrome", headless=True)
        except Exception:
            nav = pw.chromium.launch(headless=True)
        try:
            prueba = nav.new_page()
            ua = prueba.evaluate("navigator.userAgent").replace("HeadlessChrome", "Chrome")
            prueba.close()
            ctx = nav.new_context(locale="es-ES", timezone_id="Europe/Madrid", user_agent=ua, bypass_csp=True,
                                  viewport={"width": 1280, "height": 1400})
            if preparar:
                preparar(ctx)
            page = ctx.new_page()
            page.set_default_timeout(60000)
            log("Entrando en deportesweb como «No identificado»…")
            page.goto(URL_LOGIN, wait_until="domcontentloaded")
            tarjeta(page, "No identificado").click()
            tarjeta(page, "Consulta de partidos").click()
            tarjeta(page, CENTRO).click()
            page.wait_for_selector("#" + IDS["grupo"], state="attached")
            for G in grupos:
                try:
                    html = _buscar_grupo(page, G, con_postback)
                    salida[G["id"]] = encuentros_de_html(html)
                    js = sorted({w["jornada"] for w in salida[G["id"]]})
                    log(f"  {G['nombre']}: {len(salida[G['id']])} filas" + (f", jornadas {js[0]} a {js[-1]}" if js else ""))
                    if not salida[G["id"]]:
                        raise RuntimeError("la página no trae encuentros")
                except Exception as e:   # un grupo que falla no para el resto
                    salida.pop(G["id"], None)
                    errores[G["id"]] = f"{type(e).__name__}: {str(e).splitlines()[0] if str(e) else ''}"
                    log(f"  Error en {G['nombre']}: {errores[G['id']]}")
        finally:
            nav.close()
    return salida, errores


def _buscar_grupo(page, G, con_postback):
    ids = IDS
    valor = page.evaluate("""([id, num, nombre]) => {
        const s = document.getElementById(id); if (!s) return null;
        const norm = t => String(t || '').replace(/\\s+/g, ' ').trim().toUpperCase();
        const o = [...s.options].find(o => o.value.split(',')[2] === num) || [...s.options].find(o => norm(o.textContent) === norm(nombre));
        return o ? o.value : null; }""", [ids["grupo"], G["web"], G["nombre"]])
    if not valor:
        raise RuntimeError(f"el grupo {G['web']} no está en la lista de la web")
    # Se marca lo que hay ahora en pantalla (jornadas y resultados del grupo anterior) para reconocer lo nuevo: al
    # cambiar de grupo, la web pone otras listas de jornadas y oculta los resultados (no siempre los borra)
    page.evaluate("""ids => { const h = document.getElementById(ids.hasta); if (h) h.dataset.gayolasViejo = '1';
        const r = document.getElementById(ids.res); if (r) r.querySelectorAll('table').forEach(t => { t.dataset.gayolasViejo = '1'; }); }""", ids)
    cambia = page.input_value("#" + ids["grupo"]) != valor
    if cambia:
        con_postback(page, lambda: page.select_option("#" + ids["grupo"], value=valor))
    # Listo para buscar: el grupo elegido y sus jornadas ya cargadas (si la web dejase la misma lista, se sigue igual)
    try:
        page.wait_for_function("""([ids, valor, cambia]) => {
            if (""" + _EN_POSTBACK + """) return false;
            const q = id => document.getElementById(id);
            const g = q(ids.grupo), h = q(ids.hasta), b = q(ids.buscar);
            return !!(g && g.value === valor && h && h.options.length && (!cambia || !h.dataset.gayolasViejo) && b && !b.disabled); }""",
                               arg=[ids, valor, cambia], timeout=20000)
    except Exception:
        print("  (las jornadas no han cambiado de aspecto; se sigue)")
    # Todas las jornadas (de la primera a la última)
    for _ in range(3):
        rango = page.evaluate("""ids => { const d = document.getElementById(ids.desde), h = document.getElementById(ids.hasta);
            return [d.options[0].value, d.value, h.options[h.options.length - 1].value, h.value]; }""", ids)
        if rango[1] != rango[0]:
            con_postback(page, lambda: page.select_option("#" + ids["desde"], value=rango[0]))
        elif rango[3] != rango[2]:
            con_postback(page, lambda: page.select_option("#" + ids["hasta"], value=rango[2]))
        else:
            break
        page.wait_for_function("() => !" + _EN_POSTBACK)
    con_postback(page, lambda: page.click("#" + ids["buscar"]))
    # Resultados nuevos: tablas «Jornada N» que no son las marcadas de antes, con la zona de resultados a la vista
    listo = """ids => {
        if (""" + _EN_POSTBACK + """) return false;
        const b = document.getElementById(ids.buscar), r = document.getElementById(ids.res);
        if (!b || b.disabled || !r || !r.getClientRects().length) return false;
        return [...r.querySelectorAll('table')].some(t => !t.dataset.gayolasViejo && /jornada\\s+\\d+/i.test((t.querySelector('th') || {}).textContent || '')); }"""
    try:
        page.wait_for_function(listo, arg=ids)
    except Exception as e:
        estado = page.evaluate("""ids => { const q = id => document.getElementById(id), r = q(ids.res), b = q(ids.buscar), h = q(ids.hasta);
            const ts = r ? [...r.querySelectorAll('table')] : [];
            return `grupo=${(q(ids.grupo) || {}).value} jornadas=${h ? h.options.length : '-'} buscar=${b ? (b.disabled ? 'desactivado' : 'activo') : '-'}`
              + ` resultados=${r ? (r.getClientRects().length ? 'visibles' : 'ocultos') : '-'} tablas=${ts.length} viejas=${ts.filter(t => t.dataset.gayolasViejo).length}`; }""", ids)
        raise RuntimeError(f"no llegan los resultados ({estado})") from e
    return page.evaluate("""ids => [...document.getElementById(ids.res).querySelectorAll('table')]
        .filter(t => !t.dataset.gayolasViejo).map(t => t.outerHTML).join('')""", ids)


# ---------------------------------------------------------------------------------------------------
def main(argv):
    args = [x for x in argv if not x.startswith("--")]
    opciones = {}
    resto = list(argv)
    for op in ("--bajar", "--aplicar", "--html"):
        while op in resto:
            k = resto.index(op)
            opciones.setdefault(op, []).append(resto[k + 1])
            if resto[k + 1] in args:
                args.remove(resto[k + 1])
            del resto[k:k + 2]
    ruta = args[0] if args else "app.html"
    simular = "--simular" in argv

    if "--decidir" in argv:
        modo = next((x[2:] for x in argv if x in ("--cada-hora", "--siempre")), "siempre")
        datos = leer(ruta)[-1]
        ahora = datetime.datetime.now(MADRID).replace(tzinfo=None, second=0, microsecond=0)
        motivo = motivo_para_bajar(datos, ahora, modo)
        print(f"{ahora:%d/%m %H:%M}: " + (f"se actualiza ({motivo})" if motivo else f"no toca (horario «{modo}»)"), file=sys.stderr)
        print("toca=" + ("si" if motivo else "no"))
        return 0

    errores = {}
    if "--html" in opciones:   # páginas guardadas desde el navegador (para probar sin red)
        web = {}
        for x in opciones["--html"]:
            gid, archivo = x.split("=", 1)
            web[gid] = encuentros_de_html(open(archivo, encoding="utf-8").read())
    elif "--aplicar" in opciones:
        paquete = json.load(open(opciones["--aplicar"][0], encoding="utf-8"))
        web, errores = paquete.get("grupos", {}), paquete.get("errores", {})
    else:
        for intento in (1, 2):   # un fallo pasajero de la web se reintenta una vez
            try:
                web, errores = bajar_web()
            except Exception as e:
                if intento == 2:
                    raise
                print(f"La web ha fallado ({type(e).__name__}: {str(e).splitlines()[0] if str(e) else ''}); se reintenta en 30 s")
                time.sleep(30)
                continue
            if web:
                break
        for gid, e in errores.items():   # en GitHub sale como aviso en la ejecución, sin darla por fallida
            print(f"::warning::No se pudo bajar el grupo {gid} de deportesweb: {e}")
        if "--bajar" in opciones:
            json.dump({"bajado": ahora_utc(), "grupos": web, "errores": errores},
                      open(opciones["--bajar"][0], "w", encoding="utf-8"), ensure_ascii=False)
            print(f"Grupos bajados: {len(web)} · con error: {len(errores)}")
            return 0 if web else 1
        if not web:
            return 1

    s, a, b, bloque, i, j, datos = leer(ruta)
    cambia = aplicar(datos, web)
    for gid, e in errores.items():
        print(f"Aviso: el grupo {gid} no se pudo bajar ({e}); se queda como estaba")
    if cambia and not simular:
        escribir(ruta, s, a, b, bloque, i, j, datos)
        print("app.html actualizado")
    else:
        print("Hay cambios (simulación: no se escribe)" if cambia else "Todo coincide con la web: no se cambia nada")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
