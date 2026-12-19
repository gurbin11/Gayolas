"""Pone en app.html su política de seguridad (Content-Security-Policy, en <meta>):
 - solo se ejecuta el script de la app (por su huella SHA-256; los datos van en un script JSON, que no se ejecuta);
 - solo se conecta con la propia web, la API de GitHub (publicar), open-meteo (el tiempo) y el buzón de avisos
   (la dirección de avisos.json, si existe; si cambia, hay que volver a montar la app);
 - nada de plugins, marcos, formularios ni <base>.
Se ejecuta al final de construir.sh. Uso: python3 csp.py ../app.html"""
import base64
import hashlib
import json
import os
import re
import sys
from urllib.parse import urlsplit

ruta = sys.argv[1]
s = open(ruta, encoding='utf-8').read()
m = re.search(r'<script id="app-script">(.*?)</script>', s, re.S)
huella = base64.b64encode(hashlib.sha256(m.group(1).encode('utf-8')).digest()).decode()
conexiones = ["'self'", 'https://api.github.com', 'https://api.open-meteo.com']
try:
    u = urlsplit(json.load(open(os.path.join(os.path.dirname(os.path.abspath(ruta)), 'avisos.json'), encoding='utf-8'))['url'])
    if u.scheme == 'https' and u.netloc:
        conexiones.append(f'https://{u.netloc}')
except (OSError, ValueError, KeyError):
    pass
csp = ("default-src 'self'; "
       f"script-src 'sha256-{huella}'; "
       "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
       f"connect-src {' '.join(conexiones)}; "
       "worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'")
patron = r'<meta http-equiv="Content-Security-Policy" content="[^"]*">'
cabeza = s.index('</head>')
assert len(re.findall(patron, s[:cabeza])) == 1, 'la cabecera de app.html debe llevar una sola <meta> de CSP'
s = re.sub(patron, lambda _: f'<meta http-equiv="Content-Security-Policy" content="{csp}">', s[:cabeza], count=1) + s[cabeza:]
open(ruta, 'w', encoding='utf-8').write(s)
print('CSP: huella del script', huella[:12] + '…', '· conexiones:', ' '.join(conexiones))
