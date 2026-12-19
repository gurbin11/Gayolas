# Federación: resultados sacados del acta cuando el calendario de la RFFM aún no los tiene
# (herramientas/actualizar_federacion.py, resultados_de_actas). Sin red: las actas son páginas de prueba.
import copy, datetime, json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '../../herramientas'))
import actualizar_federacion as F

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)
F.time.sleep = lambda s: None

def pagina(**game):
    return '<script id="__NEXT_DATA__" type="application/json">' + json.dumps({"props": {"pageProps": {"game": game}}}) + '</script>'
ACTAS = {
    '1': pagina(acta_cerrada='1', suspendido='0', goles_local='5', goles_visitante='5'),    # cerrada
    '2': pagina(acta_cerrada='0', suspendido='0', goles_local='2', goles_visitante='1'),    # aún abierta
    '3': pagina(acta_cerrada='1', suspendido='1', goles_local='0', goles_visitante='0'),    # suspendido
    '4': pagina(acta_cerrada='1', suspendido='0', goles_local='', goles_visitante=''),     # cerrada sin marcador
    '5': pagina(acta_cerrada='1', suspendido='0', goles_local='3', goles_visitante='1'),
    '6': pagina(acta_cerrada='1', suspendido='0', goles_local='9', goles_visitante='9'),
}
pedidas = []
def bajar(url):
    n = url.split('/acta-partido/')[1].split('?')[0]
    pedidas.append(n)
    return ACTAS[n]
P = lambda pid, acta, fecha, **x: {"id": pid, "jornada": 13, "local": "a", "visitante": "b", "fecha": fecha, "acta": acta, **x}
g = {"partidos": [
    P('cerrada', '1', '2026-12-19T16:00'),
    P('abierta', '2', '2026-12-19T16:00'),
    P('suspendido', '3', '2026-12-19T16:00'),
    P('sin_marcador', '4', '2026-12-19T16:00'),
    P('empezando', '5', '2026-12-19T17:30'),                 # empezó hace 30 min: aún no se mira
    P('ya_jugado', '6', '2026-12-19T16:00', estado='jugado', golesLocal=1, golesVisitante=0),
    P('antiguo', '6', '2026-12-01T16:00'),                   # hace más de una semana: no se mira
    P('aplazado', '5', '2026-12-20', fechaReprogramada='2026-12-19T16:30'),   # cuenta la fecha en que se juega
    P('sin_hora', '5', '2026-12-20'),                        # sin día ni hora: no se mira
    P('sin_acta', '', '2026-12-19T16:00'),
]}
ahora = datetime.datetime(2026, 12, 19, 18, 0)
n = F.resultados_de_actas(g, ahora, bajar)
por = {p['id']: p for p in g['partidos']}
ok(n == 2, f"Dos partidos cambian ({n})")
ok(por['cerrada'].get('estado') == 'jugado' and (por['cerrada']['golesLocal'], por['cerrada']['golesVisitante']) == (5, 5), "Acta cerrada: su resultado")
ok(por['aplazado'].get('estado') == 'jugado' and por['aplazado']['golesLocal'] == 3, "Aplazado: cuenta el día en que se juega")
ok(all(por[k].get('estado') is None for k in ('abierta', 'suspendido', 'sin_marcador', 'empezando', 'antiguo', 'sin_hora', 'sin_acta')),
   "Acta abierta, suspendido, sin marcador, recién empezado, antiguo, sin hora o sin acta: nada")
ok(por['ya_jugado']['golesLocal'] == 1, "El que ya tenía resultado no se toca")
ok(sorted(pedidas) == ['1', '2', '3', '4', '5'], f"Solo se piden las actas que hace falta ({sorted(pedidas)})")

# El calendario, después, no borra el resultado sacado del acta
web = [{"jornada": 13, "domingo": "2026-12-20", "local": "A", "visitante": "B", "fecha": "2026-12-19", "hora": "16:00",
        "campo": "", "gl": "", "gv": "", "acta": "1"}]
g2 = {"equipos": [{"id": "a", "nombre": "A"}, {"id": "b", "nombre": "B"}], "partidos": [copy.deepcopy(por['cerrada'])]}
F.aplicar(g2, web)
ok(g2['partidos'][0].get('estado') == 'jugado' and g2['partidos'][0]['golesLocal'] == 5, "El calendario sin resultado no lo borra")
print("RESULTADO", res)
