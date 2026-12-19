# Qué avisos al móvil salen de una actualización (herramientas/avisos.py), con los datos de diciembre de 2026:
# J8 de Gayolas el domingo 20/12 (Gayolas – Q-107, 13:00, IBM; J9 después) y la J13 de la Federación
# (Escurialense – FS Chamberí, sábado 19/12 a las 19:00; FS Chamberí – Educa & Play, 9/1 a las 19:45).
import copy, datetime, json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '../../herramientas'))
import avisos as A

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)
D = A.datos_de(os.path.join(AQUI, '../../app.html'))
P = lambda d, pid: next(p for p in d['partidos'] if p['id'] == pid)
F = lambda d, pid: next(p for p in next(g for g in d['grupos'] if g['id'] == 'fed')['partidos'] if p['id'] == pid)
t = datetime.datetime.fromisoformat
def calc(antes, despues, ahora, aa=None, ad=None):
    av = A.calcular(antes, despues, t(ahora), aa, ad)
    for a in av: print("   ", a['tipos'], a['titulo'], '|', a['cuerpo'].replace('\n', ' / '))
    return av

ok(calc(D, D, '2026-12-19T12:00') == [], "Sin cambios, sin avisos")

# --- Resultados de la J8 de Gayolas (la web los publica todos a la vez el lunes)
d = copy.deepcopy(D)
for pid, gl, gv in [('j08p1', 2, 1), ('j08p2', 3, 3), ('j08p3', 0, 4), ('j08p4', 5, 2), ('j08p5', 6, 3)]:
    P(d, pid).update(estado='jugado', golesLocal=gl, golesVisitante=gv)
av = calc(D, d, '2026-12-21T18:00')
ok(len(av) == 1 and av[0]['tipos'] == ['res_gay'] and av[0]['titulo'] == "Liga Chamartín · Jornada 8: resultados", "J8: un solo aviso de resultados")
ok(av[0]['cuerpo'].startswith("Gayolas 6-3 Q-107 · ") and av[0]['cuerpo'].endswith("· y 1 más"), "Gayolas primero; como mucho 4 resultados y «y N más»")
ok(av[0]['tag'] == 'res-gay-j8' and av[0]['url'].endswith('ctx=mun'), "Etiqueta de la jornada; abre la liga municipal")
ok(calc(d, d, '2026-12-21T19:00') == [], "Otra vez lo mismo: nada")
# Gayolas puso su resultado a mano el domingo; el lunes llegan los demás: su resultado sale igual, primero
d0 = copy.deepcopy(D); P(d0, 'j08p5').update(estado='jugado', golesLocal=6, golesVisitante=3)
av = calc(d0, d, '2026-12-21T18:00')
ok(len(av) == 1 and av[0]['cuerpo'].startswith("Gayolas 6-3 Q-107 · ") and av[0]['cuerpo'].endswith("· y 1 más"), "Con el de Gayolas ya puesto a mano, sale igual, el primero")
d2 = copy.deepcopy(D); P(d2, 'j08p4').update(estado='incomparecencia', golesLocal=3, golesVisitante=0, noPresentado='mojo')
av = calc(D, d2, '2026-12-21T18:00')
ok(len(av) == 1 and "no se presentó" in av[0]['cuerpo'], "Incomparecencia")

# --- Cambios en el partido de Gayolas de la próxima jornada (J8)
d = copy.deepcopy(D); P(d, 'j08p5')['fecha'] = '2026-12-20T12:00'
av = calc(D, d, '2026-12-19T12:00')
ok(len(av) == 1 and av[0]['tipos'] == ['cambio_gay'] and av[0]['titulo'] == "Gayolas · Jornada 8: cambio de horario", "J8: cambio de hora")
ok(av[0]['cuerpo'] == "Gayolas – Q-107\nDom 20 dic, 12:00 · IBM\nAntes: Dom 20 dic, 13:00 · IBM", "Texto con el horario nuevo y el de antes")
d = copy.deepcopy(D); P(d, 'j08p5')['campo'] = 'Polideportivo'
av = calc(D, d, '2026-12-19T12:00')
ok(len(av) == 1 and av[0]['titulo'].endswith("cambio de campo") and "Polideportivo" in av[0]['cuerpo'], "J8: cambio de campo")
d = copy.deepcopy(D); P(d, 'j08p5').update(estado='aplazado', fechaReprogramada=None)
av = calc(D, d, '2026-12-19T12:00')
ok(len(av) == 1 and av[0]['titulo'].endswith("aplazado") and "Aplazado: fecha por confirmar" in av[0]['cuerpo'], "J8 aplazado sin fecha (ya no es el próximo, pero se avisa)")
d = copy.deepcopy(D); P(d, 'j09p2')['fecha'] = P(d, 'j09p2')['fecha'][:11] + '09:00'
ok(calc(D, d, '2026-12-19T12:00') == [], "Cambio en la J9 (no es la próxima): nada")
ok(calc(D, d, '2026-12-20T15:00') != [], "…pero tras jugarse la J8, la J9 ya es la próxima")
d = copy.deepcopy(D); P(d, 'j08p3')['fecha'] = '2026-12-20T09:30'
ok(calc(D, d, '2026-12-19T12:00') == [], "Cambio en otro partido de la J8 (no de Gayolas): nada")

# --- Federación: resultados
d = copy.deepcopy(D); F(d, 'fed_j13p4').update(estado='jugado', golesLocal=2, golesVisitante=4)
ok(calc(D, d, '2026-12-19T19:40') == [], "Resultado a los 40 minutos (puede ser provisional): nada")
av = calc(D, d, '2026-12-19T20:20')
ok(len(av) == 1 and av[0]['tipos'] == ['res_fed', 'res_cha'] and av[0]['titulo'] == "FS Chamberí · Jornada 13"
   and av[0]['cuerpo'] == "Escurialense 2-4 FS Chamberí" and av[0]['url'].endswith('ctx=fed'), "Resultado del Chamberí: tipos Federación y Chamberí")
av = calc(d, d, '2026-12-19T22:00', {}, {'fed_j13p4': {'cerrada': 1}})
ok(len(av) == 1 and av[0]['id'] == 'rf:fed_j13p4:2-4', "Si el resultado no cambió desde el provisional, se avisa al cerrarse el acta (mismo id: el buzón no lo repite)")
d3 = copy.deepcopy(d); F(d3, 'fed_j13p4')['golesVisitante'] = 5
av = calc(d, d3, '2026-12-19T20:30')
ok(len(av) == 1 and av[0]['cuerpo'] == "Escurialense 2-5 FS Chamberí" and av[0]['tag'] == 'fed-fed_j13p4', "Resultado corregido: otro aviso, misma etiqueta (sustituye al anterior)")
d = copy.deepcopy(D); F(d, 'fed_j13p2').update(estado='jugado', golesLocal=1, golesVisitante=1)
av = calc(D, d, '2026-12-19T18:00')
ok(len(av) == 1 and av[0]['tipos'] == ['res_fed'] and av[0]['titulo'] == "Federación · Jornada 13", "Otro partido: solo «Resultados de la Federación»")
d = copy.deepcopy(D); F(d, 'fed_j10p5')['golesLocal'] = 7
ok(calc(D, d, '2026-12-19T18:00') == [], "Corrección de un partido de hace semanas: nada")

# --- Federación: horario del Chamberí
d = copy.deepcopy(D); F(d, 'fed_j14p8')['fecha'] = '2027-01-09T18:00'
av = calc(D, d, '2026-12-19T12:00')
ok(len(av) == 1 and av[0]['tipos'] == ['horario_cha'] and av[0]['cuerpo'] == "FS Chamberí – Educa & Play\nSáb 9 ene, 18:00 · P.M. La Maso\nAntes: Sáb 9 ene, 19:45 · P.M. La Maso", "Chamberí: cambio de hora")
d0 = copy.deepcopy(D); F(d0, 'fed_j14p8')['fecha'] = '2027-01-10'
av = calc(d0, D, '2026-12-19T12:00')
ok(len(av) == 1 and "Antes" not in av[0]['cuerpo'] and av[0]['titulo'] == "FS Chamberí · Jornada 14: horario", "Chamberí: se publica la hora (sin «Antes»)")
d = copy.deepcopy(D); F(d, 'fed_j17p8')['fecha'] = '2027-01-30T18:00'
ok(len(calc(D, d, '2026-12-19T12:00')) == 1, "Chamberí: partido dentro de 6 semanas, sí")
d = copy.deepcopy(D); F(d, 'fed_j21p8')['fecha'] = '2027-02-27T18:00'
ok(calc(D, d, '2026-12-19T12:00') == [], "Chamberí: partido de dentro de más de 6 semanas, no")
d = copy.deepcopy(D); F(d, 'fed_j13p5')['fecha'] = '2026-12-19T20:00'
ok(calc(D, d, '2026-12-19T12:00') == [], "Horario de otro equipo de la Federación: nada")

# --- Desde la línea de órdenes (como en GitHub)
import subprocess, tempfile
s = open(os.path.join(AQUI, '../../app.html'), encoding='utf-8').read()
d = copy.deepcopy(D); F(d, 'fed_j14p8')['fecha'] = '2027-01-09T18:00'
ini, fin = s.index(A.INI) + len(A.INI), s.index(A.FIN)
nuevo = s[:ini] + "\nconst DATOS_INICIALES = " + json.dumps(d, ensure_ascii=False, indent=2) + ";\n" + s[fin:]
with tempfile.NamedTemporaryFile('w', suffix='.html', delete=False, encoding='utf-8') as f: f.write(nuevo)
r = subprocess.run([sys.executable, os.path.join(AQUI, '../../herramientas/avisos.py'), os.path.join(AQUI, '../../app.html'), f.name, '--ahora', '2026-12-19T12:00'], capture_output=True, text=True)
ok(r.returncode == 0 and json.loads(r.stdout)[0]['tipos'] == ['horario_cha'] and "Aviso [horario_cha]" in r.stderr, "Línea de órdenes: JSON por la salida y resumen en el registro")
r = subprocess.run([sys.executable, os.path.join(AQUI, '../../herramientas/enviar_avisos.py'), '/dev/stdin'], input=r.stdout, capture_output=True, text=True, env={**os.environ, "ACTIONS_ID_TOKEN_REQUEST_URL": ""})
ok(r.returncode == 0 and ("no están activados" in r.stdout or "Sin token" in r.stdout), f"Enviar sin buzón o sin token: no falla ({r.stdout.strip()})")
os.unlink(f.name)
print("RESULTADO", res)
