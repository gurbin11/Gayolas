"""Pone en la app recién montada los datos del app.html que hay en GitHub (los últimos publicados desde el móvil)."""
import sys
INI, FIN = '/* @@DATOS_INICIALES_INICIO@@ */', '/* @@DATOS_INICIALES_FIN@@ */'
def bloque(s):
    a, b = s.index(INI), s.index(FIN)
    assert s.count(INI) == 1 and s.count(FIN) == 1 and a < b
    return a, b
app, remoto, salida = sys.argv[1:4]
s = open(app, encoding='utf-8').read(); r = open(remoto, encoding='utf-8').read()
a, b = bloque(s); ra, rb = bloque(r)
out = s[:a] + r[ra:rb] + s[b:]
open(salida, 'w', encoding='utf-8').write(out)
print('datos de GitHub:', rb - ra, 'caracteres ->', salida, len(out))
