"""Pone en la app recién montada los datos del app.html que hay en GitHub (los últimos publicados desde el móvil
o por las actualizaciones automáticas). Lee el bloque de datos con su formato de antes («const DATOS_INICIALES = {…};»,
dentro del script de la app) o el de ahora (solo el JSON, en <script type="application/json" id="app-datos">) y lo
escribe en el de ahora, con «<» como \\u003c para que ningún texto pueda cerrar el <script>.
Uso: python3 con_datos.py app_montada.html app_con_datos.html salida.html"""
import json
import sys

INI, FIN = '/* @@DATOS_INICIALES_INICIO@@ */', '/* @@DATOS_INICIALES_FIN@@ */'


def bloque(s):
    a, b = s.index(INI), s.index(FIN)
    assert s.count(INI) == 1 and s.count(FIN) == 1 and a < b
    return a + len(INI), b


app, remoto, salida = sys.argv[1:4]
s = open(app, encoding='utf-8').read()
r = open(remoto, encoding='utf-8').read()
a, b = bloque(s)
ra, rb = bloque(r)
texto = r[ra:rb]
datos = json.loads(texto[texto.index('{'):texto.rindex('}') + 1])
nuevo = '\n' + json.dumps(datos, ensure_ascii=False, indent=2).replace('<', '\\u003c') + '\n'
out = s[:a] + nuevo + s[b:]
open(salida, 'w', encoding='utf-8').write(out)
print('datos de GitHub:', len(nuevo), 'caracteres ->', salida, len(out))
