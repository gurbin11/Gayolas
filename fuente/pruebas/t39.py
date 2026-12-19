# Actualizador de la liga municipal: el recorrido por deportesweb con el navegador (bajar_web), contra una
# imitación de la web (mismos ids y pasos: «No identificado» › «Consulta de partidos» › Pradillo › grupo › Buscar,
# con respuestas que tardan, como los postbacks). No necesita red ni el servidor local.
import json, os, re, sys, time
from urllib.parse import parse_qs

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(RAIZ, "herramientas"))
import actualizar_municipal as am

res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)

MUESTRAS = os.path.join(RAIZ, "herramientas", "muestras")
def tablas(archivo):
    html = open(os.path.join(MUESTRAS, archivo), encoding="utf-8").read()
    return "".join(re.findall(r'<table class="table">.*?</table>', html, re.S))
PAGINAS = {"30694": tablas("consultar_encuentros_DM1_gayolas.html"), "30692": tablas("consultar_encuentros_SM2.html")}
P = "ContentFixedSection_uConsultarEncuentros_uConsultarEncuentrosConsultar_"
tarj = lambda t, destino="": f'<article style="cursor:pointer" onclick="{destino}"><h4>{t}</h4></article>'
BASE = "https://deportesweb.madrid.es/DeportesWeb"
LOGIN = f'<html><body>{tarj("Correo y contraseña")}{tarj("No identificado", "location.href=&quot;/DeportesWeb/Home&quot;")}</body></html>'
HOME = ('<html><body><div id="h"></div><script>setTimeout(() => document.getElementById("h").innerHTML = '
        + json.dumps(tarj("Consulta de clasificaciones") + tarj("Consulta de partidos", "location.href='/DeportesWeb/Modulos/VentaServicios/Competiciones/ConsultarEncuentros?token=ABC'"))
        + ', 400)</script></body></html>')
CONSULTA = f'''<html><body><form id="form1" method="post">
<div id="centros">{tarj("Aluche")}{tarj("Pradillo", "elegir()")}</div>
<div id="filtros" style="display:none">
 <select id="{P}ddlGrupos" name="g"><option value=""></option>
  <option value="38,14,30694,306,League,2">JDM CHM FS SEN MAS DOM MAÑ 1</option>
  <option value="38,14,30692,306,League,2">JDM CHM FS SEN MAS SAB  MAÑ 2</option>
  <option value="38,8,39999,306,League,2">JDM CHM F7 SEN MAS DOM MAÑ</option></select>
 <select id="{P}ddlJornadaDesde"></select><select id="{P}ddlJornadaHasta"></select>
 <button id="{P}btnBuscar" type="button">Buscar</button></div>
<div id="{P}divEncuentros"></div></form>
<script>
const q = s => document.getElementById("{P}" + s);
const enviar = cuerpo => fetch(location.href, {{ method: "POST", body: cuerpo }});
function elegir() {{ document.getElementById("centros").style.display = "none"; document.getElementById("filtros").style.display = ""; }}
q("ddlGrupos").onchange = async () => {{
  const n = await (await enviar("grupo=" + q("ddlGrupos").value)).json();
  setTimeout(() => {{   // como el postback de la web: listas de jornadas nuevas (otros elementos, y «hasta» no viene en la
    // última) y los resultados de antes ocultos, pero sin borrar
    const ops = Array.from({{ length: n }}, (_, i) => `<option value="${{i + 1}}">${{i + 1}}</option>`).join("");
    q("ddlJornadaDesde").outerHTML = `<select id="{P}ddlJornadaDesde">${{ops}}</select>`;
    q("ddlJornadaHasta").outerHTML = `<select id="{P}ddlJornadaHasta">${{ops}}</select>`;
    q("ddlJornadaHasta").value = "3";
    q("divEncuentros").style.display = "none"; }}, 300);
}};
document.addEventListener("change", e => {{ if (e.target.id === "{P}ddlJornadaHasta") enviar("hasta=" + e.target.value); }});
q("btnBuscar").onclick = async () => {{
  q("btnBuscar").disabled = true;
  const html = await (await enviar("buscar=" + q("ddlGrupos").value + "&desde=" + q("ddlJornadaDesde").value + "&hasta=" + q("ddlJornadaHasta").value)).text();
  setTimeout(() => {{ q("divEncuentros").innerHTML = html; q("divEncuentros").style.display = ""; q("btnBuscar").disabled = false; }}, 300);
}};
</script></body></html>'''
peticiones = []

def web(route):
    r = route.request
    url = r.url
    if r.method == "POST":
        f = {k: v[0] for k, v in parse_qs(r.post_data or "").items()}
        peticiones.append(f)
        time.sleep(0.2)
        if "grupo" in f:
            return route.fulfill(status=200, content_type="application/json", body="22" if ",30692," in f["grupo"] else "18")
        if "buscar" in f:
            num = f["buscar"].split(",")[2]
            ultima = 22 if num == "30692" else 18
            if f.get("desde") != "1" or f.get("hasta") != str(ultima):
                return route.fulfill(status=200, content_type="text/html", body="<p>Solo unas jornadas</p>")
            return route.fulfill(status=200, content_type="text/html; charset=utf-8", body=PAGINAS[num])
        return route.fulfill(status=200, body="")
    pagina = LOGIN if url.endswith("/login") else HOME if url.endswith("/Home") else CONSULTA if "ConsultarEncuentros" in url else None
    if pagina is None:
        return route.fulfill(status=404, body="")
    return route.fulfill(status=200, content_type="text/html; charset=utf-8", body=pagina)

grupos = [g for g in am.GRUPOS if g["id"] in ("principal", "sm2", "st")]
log = []
salida, errores = am.bajar_web(grupos, log.append, preparar=lambda ctx: ctx.route("https://deportesweb.madrid.es/**", web))
print("\n".join(log))
ok(salida.get("principal") == am.encuentros_de_html(PAGINAS["30694"]) and len(salida["principal"]) == 90, "Gayolas: los 90 partidos de las 18 jornadas")
ok(salida.get("sm2") == am.encuentros_de_html(PAGINAS["30692"]) and len(salida["sm2"]) == 132, "Sábado Mañana 2 (con dos espacios en su nombre): 132 filas")
ok("st" in errores and "no está en la lista" in errores["st"] and "st" not in salida, f"grupo que no está en la web: error y los demás siguen ({errores.get('st')})")
ok(any(x.get("hasta") == "22" for x in peticiones), "pide hasta la última jornada si la web no la trae elegida")
print(res)
