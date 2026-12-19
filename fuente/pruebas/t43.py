# Buzón de avisos (avisos/worker.js), en local con un KV en memoria (avisos_buzon.mjs):
#  - clave pública, suscribir (solo desde las webs permitidas), tipos, baja y aviso de prueba;
#  - /enviar solo con el token OIDC de GitHub de este repositorio (firma, audiencia, repositorio, caducidad);
#  - cada móvil recibe solo los tipos que eligió; el aviso va cifrado (se descifra con http_ece, independiente)
#    y firmado con VAPID (se comprueba la firma); los móviles que ya no existen (410) se borran;
#  - un aviso no se repite y se envía de 40 en 40 móviles (cursor).
# No necesita red: los «servicios de avisos» y las claves de GitHub son un servidor local de pruebas.
# Necesita: pip install http-ece (y cryptography).
import base64, json, os, subprocess, sys, threading, time, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from cryptography.hazmat.primitives.asymmetric import ec, rsa, padding, utils
from cryptography.hazmat.primitives import hashes, serialization
import http_ece

AQUI = os.path.dirname(os.path.abspath(__file__))
BUZON, FALSO = 8798, 8799
res = {'ok': 0, 'fail': 0}
def ok(c, m):
    res['ok' if c else 'fail'] += 1; print(('OK  ' if c else 'FAIL'), m)
b64u = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
deb64u = lambda s: base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))

# ---------- Servidor falso: servicios de avisos (/push/<n>) y claves OIDC de GitHub (/jwks) ----------
rsa_priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
nums = rsa_priv.public_key().public_numbers()
JWKS = {"keys": [{"kty": "RSA", "kid": "k1", "alg": "RS256", "use": "sig",
                  "n": b64u(nums.n.to_bytes(256, 'big')), "e": b64u(nums.e.to_bytes(3, 'big'))}]}
recibidos = []          # (n, cabeceras, cuerpo)
codigo = {}             # n -> código HTTP que devuelve ese «móvil»
class Falso(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.startswith('/oidc?') and self.headers.get('Authorization') == 'bearer pide-token' and 'audience=gayolas-avisos' in self.path:
            b = json.dumps({"value": token()}).encode(); self.send_response(200); self.send_header('Content-Length', str(len(b)))
            self.end_headers(); self.wfile.write(b)
        elif self.path == '/jwks':
            b = json.dumps(JWKS).encode(); self.send_response(200); self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
        else: self.send_response(404); self.end_headers()
    def do_POST(self):
        n = self.path.rsplit('/', 1)[-1]
        if self.path.startswith('/gh/') and self.path != '/gh/repos/gurbin11/Gayolas/actions/workflows/federacion.yml/dispatches':
            n = 'gh-mal'
        cuerpo = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        recibidos.append((n, dict(self.headers), cuerpo))
        self.send_response(codigo.get(n, 201)); self.send_header('Content-Length', '0'); self.end_headers()
srv = ThreadingHTTPServer(('127.0.0.1', FALSO), Falso)
threading.Thread(target=srv.serve_forever, daemon=True).start()

# Con WRANGLER=<carpeta con wrangler instalado>, el buzón corre en el entorno real de Cloudflare (wrangler dev, local)
WRANGLER = os.environ.get('WRANGLER')
if WRANGLER:
    import tempfile, shutil
    tmp = tempfile.mkdtemp()
    shutil.copy(os.path.join(AQUI, '../../avisos/worker.js'), tmp)
    open(os.path.join(tmp, 'wrangler.toml'), 'w').write(open(os.path.join(AQUI, '../../avisos/wrangler.toml')).read()
        .replace('@@KV_ID@@', 'local').replace('ORIGENES = "https://gurbin11.github.io"', 'ORIGENES = "https://gurbin11.github.io,http://127.0.0.1:8765"')
        .replace('limit = 12', 'limit = 1000'))   # en local todas las peticiones llegan desde la misma IP
    jwk = subprocess.run(['node', os.path.join(AQUI, '../../avisos/vapid.mjs')], capture_output=True, text=True).stdout
    open(os.path.join(tmp, '.dev.vars'), 'w').write(f"VAPID_JWK='{jwk}'\nPRUEBAS=1\nOIDC_JWKS=http://127.0.0.1:{FALSO}/jwks\n"
                                                 f"GH_DISPATCH=token-de-prueba\nGITHUB_API=http://127.0.0.1:{FALSO}/gh\n")
    buzon = subprocess.Popen([os.path.join(WRANGLER, 'node_modules/.bin/wrangler'), 'dev', '--port', str(BUZON), '--ip', '127.0.0.1', '--test-scheduled'],
                             cwd=tmp, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for linea in buzon.stdout:
        if 'Ready on' in linea: break
    threading.Thread(target=lambda: [None for _ in buzon.stdout], daemon=True).start()
else:
    buzon = subprocess.Popen(['node', os.path.join(AQUI, 'avisos_buzon.mjs'), str(BUZON), f'http://127.0.0.1:{FALSO}/jwks'],
                             stdout=subprocess.PIPE, text=True)
    buzon.stdout.readline()
def kv():
    if WRANGLER: return None
    return json.loads(urllib.request.urlopen(f'http://127.0.0.1:{BUZON}/_kv').read())

ips = iter(f'10.0.{i // 250}.{i % 250 + 1}' for i in range(100000))
def pedir(ruta, datos=None, origen='http://127.0.0.1:8765', token=None, metodo=None, ip=None):
    h = {'Content-Type': 'application/json', 'CF-Connecting-IP': ip or next(ips)}   # cada petición, de un móvil distinto
    if origen: h['Origin'] = origen
    if token: h['Authorization'] = 'Bearer ' + token
    r = urllib.request.Request(f'http://127.0.0.1:{BUZON}{ruta}', data=None if datos is None else json.dumps(datos).encode(),
                               headers=h, method=metodo or ('GET' if datos is None else 'POST'))
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read() or b'{}'), x.headers
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'{}'), e.headers

def token(**cambios):
    ahora = int(time.time())
    d = {"iss": "https://token.actions.githubusercontent.com", "aud": "gayolas-avisos", "repository": "gurbin11/Gayolas",
         "ref": "refs/heads/main", "iat": ahora, "nbf": ahora - 5, "exp": ahora + 300, **cambios}
    cab = b64u(json.dumps({"alg": "RS256", "kid": "k1", "typ": "JWT"}).encode())
    cuerpo = b64u(json.dumps(d).encode())
    firma = rsa_priv.sign(f'{cab}.{cuerpo}'.encode(), padding.PKCS1v15(), hashes.SHA256())
    return f'{cab}.{cuerpo}.{b64u(firma)}'

moviles = {}
def movil(n):
    priv = ec.generate_private_key(ec.SECP256R1())
    pub = priv.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    auth = os.urandom(16)
    moviles[n] = (priv, auth)
    return {"endpoint": f"http://127.0.0.1:{FALSO}/push/{n}", "keys": {"p256dh": b64u(pub), "auth": b64u(auth)}}

def descifrar(n, cuerpo):
    priv, auth = moviles[n]
    return json.loads(http_ece.decrypt(cuerpo, private_key=priv, auth_secret=auth, version='aes128gcm'))

def vapid_ok(cab, clave):
    # «vapid t=<jwt>, k=<clave>»: la firma ES256 del JWT con la clave pública del buzón
    partes = dict(x.strip().split('=', 1) for x in cab[len('vapid '):].split(','))
    jwt, k = partes['t'], partes['k']
    h, p, f = jwt.split('.')
    pubk = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), deb64u(k))
    raw = deb64u(f); firma = utils.encode_dss_signature(int.from_bytes(raw[:32], 'big'), int.from_bytes(raw[32:], 'big'))
    pubk.verify(firma, f'{h}.{p}'.encode(), ec.ECDSA(hashes.SHA256()))
    d = json.loads(deb64u(p))
    return k == clave and d['aud'] == f'http://127.0.0.1:{FALSO}' and d['exp'] > time.time() and d['sub'].startswith(('https://', 'mailto:'))

try:
    st, d, h = pedir('/clave')
    clave = d.get('clave', '')
    ok(st == 200 and len(deb64u(clave)) == 65 and deb64u(clave)[0] == 4, "GET /clave: clave pública P-256")

    # Suscribir
    st, d, h = pedir('/suscribir', {"sub": movil('a'), "tipos": ["res_gay"]}, origen='https://otra.web')
    ok(st == 403, "Suscribir desde otra web: no")
    st, d, h = pedir('/suscribir', {"sub": movil('a'), "tipos": ["res_gay", "inventado"]})
    ok(st == 200 and d['tipos'] == ["res_gay"] and h.get('Access-Control-Allow-Origin') == 'http://127.0.0.1:8765', "Suscribir A (res_gay); tipo inventado fuera; CORS")
    st, d, h = pedir('/suscribir', {"sub": movil('b'), "tipos": ["res_cha", "horario_cha"]})
    st2, d2, _ = pedir('/suscribir', {"sub": movil('c'), "tipos": ["res_fed", "res_gay"]})
    ok(st == 200 and st2 == 200, "Suscribir B (Chamberí) y C (Federación y Gayolas)")
    malo = movil('x'); malo['endpoint'] = 'https://evil.example.com/push'
    ok(pedir('/suscribir', {"sub": malo, "tipos": ["res_gay"]})[0] == 400, "Servicio de avisos desconocido: no")
    malo = movil('y'); malo['keys']['auth'] = 'corta'
    ok(pedir('/suscribir', {"sub": malo, "tipos": ["res_gay"]})[0] == 400, "Claves no válidas: no")
    st, d, h = pedir('/clave', metodo='OPTIONS', origen='https://gurbin11.github.io')
    ok(st == 204 and h.get('Access-Control-Allow-Origin') == 'https://gurbin11.github.io', "Preflight desde la web publicada")

    # /enviar: solo el robot de GitHub
    aviso = {"id": "rf:fed_j13p4:2-4", "tipos": ["res_fed", "res_cha"], "titulo": "FS Chamberí · Jornada 13",
             "cuerpo": "Zaburdón 2-4 FS Chamberí", "tag": "fed-fed_j13p4", "url": "./app.html?ctx=fed"}
    ok(pedir('/enviar', {"aviso": aviso})[0] == 401, "Enviar sin token: no")
    ok(pedir('/enviar', {"aviso": aviso}, token=token(aud="otra"))[0] == 401, "Token con otra audiencia: no")
    ok(pedir('/enviar', {"aviso": aviso}, token=token(repository="otro/repo"))[0] == 401, "Token de otro repositorio: no")
    ok(pedir('/enviar', {"aviso": aviso}, token=token(exp=int(time.time()) - 10))[0] == 401, "Token caducado: no")
    t = token(); t = t[:-4] + ('AAAA' if not t.endswith('AAAA') else 'BBBB')
    ok(pedir('/enviar', {"aviso": aviso}, token=t)[0] == 401, "Firma cambiada: no")
    ok(pedir('/enviar', {"aviso": {**aviso, "tipos": ["inventado"]}}, token=token())[0] == 400, "Aviso con tipo inventado: no")
    ok(not recibidos, "Nada enviado todavía")

    codigo['c'] = 410   # C ya no existe en su servicio de avisos
    st, d, h = pedir('/enviar', {"aviso": aviso}, token=token())
    print("  ", d)
    ok(st == 200 and d['enviados'] == 1 and d['borrados'] == 1 and d['cursor'] is None, "Enviar: a B (Chamberí); C (410) se borra; A (solo Gayolas) no")
    ok(sorted(n for n, _, _ in recibidos) == ['b', 'c'], f"Recibido por B y C {[n for n, _, _ in recibidos]}")
    n, cab, cuerpo = next(x for x in recibidos if x[0] == 'b')
    m = descifrar('b', cuerpo)
    ok(m == {"t": aviso['titulo'], "b": aviso['cuerpo'], "tag": aviso['tag'], "url": aviso['url']}, f"Descifrado con http_ece: {m}")
    ok(cab.get('Content-Encoding') == 'aes128gcm' and cab.get('TTL') == '86400', "Cabeceras: aes128gcm y TTL de un día")
    ok(vapid_ok(cab['Authorization'], clave), "Firma VAPID válida con la clave pública del buzón")
    k = kv()
    if k is not None: ok(len([x for x, _ in k if x.startswith('s:')]) == 2, "C ya no está guardado")

    recibidos.clear()
    st, d, h = pedir('/enviar', {"aviso": aviso}, token=token())
    ok(st == 200 and d['repetido'] and not recibidos, "El mismo aviso no se repite")

    # Cambiar tipos: A pasa a querer también el Chamberí
    pedir('/suscribir', {"sub": {"endpoint": f"http://127.0.0.1:{FALSO}/push/a", "keys": {"p256dh": b64u(moviles['a'][0].public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)), "auth": b64u(moviles['a'][1])}}, "tipos": ["res_gay", "res_cha"]})
    recibidos.clear()
    st, d, h = pedir('/enviar', {"aviso": {**aviso, "id": "rf:fed_j13p4:3-4", "cuerpo": "Zaburdón 3-4 FS Chamberí"}}, token=token())
    ok(sorted(n for n, _, _ in recibidos) == ['a', 'b'] and descifrar('a', recibidos[[n for n, _, _ in recibidos].index('a')][2])['b'] == "Zaburdón 3-4 FS Chamberí",
       "Tras cambiar sus tipos, A también recibe el del Chamberí")

    # Prueba y baja
    recibidos.clear()
    st, d, h = pedir('/prueba', {"endpoint": f"http://127.0.0.1:{FALSO}/push/a"})
    ej = [descifrar('a', x[2]) for x in recibidos]
    ok(st == 200 and d.get('ok') and [m['tag'] for m in ej] == ['prueba', 'prueba-fed'] and ej[0]['url'].endswith('ctx=mun') and ej[1]['url'].endswith('ctx=fed'),
       "Prueba a A (Gayolas y Chamberí): un ejemplo de cada liga")
    ok(pedir('/prueba', {"endpoint": f"http://127.0.0.1:{FALSO}/push/a"})[0] == 429, "Otra prueba enseguida: espera")
    recibidos.clear()
    st, d, h = pedir('/prueba', {"endpoint": f"http://127.0.0.1:{FALSO}/push/b"})
    ok(st == 200 and [descifrar('b', x[2])['tag'] for x in recibidos] == ['prueba-fed'], "Prueba a B (solo Chamberí): solo el ejemplo de la Federación")
    ok(pedir('/prueba', {"endpoint": f"http://127.0.0.1:{FALSO}/push/zz"})[0] == 404, "Prueba a un móvil sin avisos: no")
    ok(pedir('/baja', {"endpoint": f"http://127.0.0.1:{FALSO}/push/a"})[0] == 200, "Baja de A")
    pedir('/suscribir', {"sub": movil('b2'), "tipos": []})
    k = kv()
    if k is not None: ok(sorted(m['t'] for x, m in k if x.startswith('s:')) == [["res_cha", "horario_cha"]], "Solo queda B (suscribir sin tipos no guarda nada)")

    # Límite: como mucho 12 peticiones por minuto desde una misma IP (en wrangler dev todas llegan desde 127.0.0.1)
    if not WRANGLER:
        sts = [pedir('/suscribir', {"sub": movil(f'r{i}'), "tipos": ["res_gay"]}, ip='10.9.9.9')[0] for i in range(13)]
        st, d, h = pedir('/prueba', {"endpoint": f"http://127.0.0.1:{FALSO}/push/r0"}, ip='10.9.9.9')
        ok(sts[:12] == [200] * 12 and sts[12] == 429 and st == 429 and h.get('Retry-After') == '60', f"13.ª petición en un minuto desde la misma IP: 429 {sts[-2:]}, {st}")
        ok(pedir('/suscribir', {"sub": movil('r99'), "tipos": ["res_gay"]}, ip='10.9.9.10')[0] == 200, "Desde otra IP, sí")
        for i in list(range(12)) + [99]: pedir('/baja', {"endpoint": f"http://127.0.0.1:{FALSO}/push/r{i}"})

    # De 40 en 40: 45 móviles más con res_gay
    for i in range(45): pedir('/suscribir', {"sub": movil(f'm{i}'), "tipos": ["res_gay"]})
    recibidos.clear()
    av = {"id": "rg:j08", "tipos": ["res_gay"], "titulo": "Liga Chamartín · Jornada 8", "cuerpo": "Gayolas 5-3 Mojo"}
    st, d, h = pedir('/enviar', {"aviso": av}, token=token())
    ok(st == 200 and d['cursor'] and d['enviados'] <= 40, f"Primera tanda: {d['enviados']} y sigue")
    vueltas = 1
    while d.get('cursor'):
        st, d, h = pedir('/enviar', {"aviso": av, "cursor": d['cursor']}, token=token()); vueltas += 1
    ok(len(recibidos) == 45 and len({n for n, _, _ in recibidos}) == 45 and vueltas == 2, f"Los 45 lo reciben una vez ({len(recibidos)}, {vueltas} llamadas)")
    ok(pedir('/enviar', {"aviso": av}, token=token())[1].get('repetido'), "Y no se repite")

    # herramientas/enviar_avisos.py, como en GitHub: pide el token OIDC y manda cada aviso por tandas
    import tempfile
    cfg = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False); json.dump({"url": f"http://127.0.0.1:{BUZON}", "clave": clave}, cfg); cfg.close()
    lista = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False)
    json.dump([{"id": "rg:j09", "tipos": ["res_gay"], "titulo": "Liga Chamartín · Jornada 9: resultados", "cuerpo": "Gayolas 4-1 Mojo Picón"},
               {"id": "hc:x", "tipos": ["horario_cha"], "titulo": "FS Chamberí · Jornada 14: horario", "cuerpo": "Sáb 9 ene, 19:45"}], lista); lista.close()
    recibidos.clear()
    r = subprocess.run([sys.executable, os.path.join(AQUI, '../../herramientas/enviar_avisos.py'), lista.name, '--config', cfg.name], capture_output=True, text=True,
                       env={**os.environ, "ACTIONS_ID_TOKEN_REQUEST_URL": f"http://127.0.0.1:{FALSO}/oidc?api-version=2.0", "ACTIONS_ID_TOKEN_REQUEST_TOKEN": "pide-token"})
    print("  ", r.stdout.strip().replace("\n", " | "))
    ok(r.returncode == 0 and len([n for n, _, _ in recibidos if n.startswith('m')]) == 45 and len([n for n, _, _ in recibidos if n == 'b']) == 1,
       "enviar_avisos.py: los 45 de Gayolas y B (horario del Chamberí)")
    r = subprocess.run([sys.executable, os.path.join(AQUI, '../../herramientas/enviar_avisos.py'), lista.name, '--config', cfg.name], capture_output=True, text=True,
                       env={**os.environ, "ACTIONS_ID_TOKEN_REQUEST_URL": f"http://127.0.0.1:{FALSO}/oidc?api-version=2.0", "ACTIONS_ID_TOKEN_REQUEST_TOKEN": "pide-token"})
    ok("ya se había enviado" in r.stdout, "enviar_avisos.py otra vez: ya se habían enviado")
    os.unlink(cfg.name); os.unlink(lista.name)

    # Cada 10 minutos: pide a GitHub la comprobación de la Federación (workflow_dispatch, modo «cada-10»)
    recibidos.clear(); codigo['dispatches'] = 204
    if WRANGLER:
        urllib.request.urlopen(f'http://127.0.0.1:{BUZON}/__scheduled?cron=*/10+7-22+*+*+*').read(); time.sleep(1.5)
    else:
        print("  ", urllib.request.urlopen(f'http://127.0.0.1:{BUZON}/_cron').read().decode())
    gh = [(c, json.loads(b)) for n, c, b in recibidos if n == 'dispatches']
    ok(len(gh) == 1 and gh[0][1] == {"ref": "main", "inputs": {"modo": "cada-10"}}, f"Cron: lanza federacion.yml en modo cada-10 {gh}")
    ok(bool(gh) and gh[0][0].get('Authorization') == 'Bearer token-de-prueba' and gh[0][0].get('User-Agent') == 'gayolas-avisos', "Con el token del secreto y User-Agent")
finally:
    buzon.terminate(); srv.shutdown()
print("RESULTADO", res)
