#!/usr/bin/env python3
"""Envía al buzón de avisos (avisos/worker.js) los avisos que ha calculado herramientas/avisos.py.

Lo usan las actualizaciones automáticas (workflows de GitHub) después de publicar: primero espera a que GitHub Pages
tenga la versión nueva (así, al tocar el aviso, la app ya enseña lo nuevo) y luego manda cada aviso; el buzón lo
reparte, de 40 en 40, a los móviles que lo quieren. Se identifica con el token OIDC de la ejecución de GitHub (el
workflow necesita «permissions: id-token: write»). La dirección del buzón está en avisos.json (lo escribe el workflow
«Avisos: preparar el buzón»): sin él, los avisos no están activados y no hace nada.
Nunca hace fallar la actualización: si algo va mal, lo dice en el registro.

Uso: python3 herramientas/enviar_avisos.py avisos_nuevos.json [--esperar <commit>] [--config avisos.json]
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

AUDIENCIA = "gayolas-avisos"
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def pedir(url, datos=None, cabeceras=None, timeout=30):
    r = urllib.request.Request(url, data=None if datos is None else json.dumps(datos).encode(),
                               headers={"Content-Type": "application/json", "User-Agent": "gayolas-avisos", **(cabeceras or {})},
                               method="GET" if datos is None else "POST")
    try:
        with urllib.request.urlopen(r, timeout=timeout) as x:
            return x.status, json.loads(x.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except ValueError:
            return e.code, {}


def token_github():
    url, tok = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not url or not tok:
        return None
    st, d = pedir(f"{url}&audience={AUDIENCIA}", cabeceras={"Authorization": f"bearer {tok}"})
    return d.get("value") if st == 200 else None


def esperar_pages(commit, maximo=300):
    """Espera (como mucho 5 minutos) a que GitHub Pages haya publicado ese commit."""
    repo, tok = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GH_TOKEN")
    if not repo or not tok:
        return
    fin = time.time() + maximo
    while time.time() < fin:
        st, d = pedir(f"https://api.github.com/repos/{repo}/pages/builds/latest",
                      cabeceras={"Authorization": f"Bearer {tok}", "Accept": "application/vnd.github+json"})
        if st == 200 and d.get("commit") == commit and d.get("status") in ("built", "errored"):
            print(f"GitHub Pages: {d.get('status')}")
            return
        time.sleep(10)
    print("GitHub Pages tarda: se envían igualmente")


def main(argv):
    args, opc, i = [], {}, 0
    while i < len(argv):
        if argv[i].startswith("--"):
            opc[argv[i][2:]] = argv[i + 1]; i += 2
        else:
            args.append(argv[i]); i += 1
    avisos = json.load(open(args[0], encoding="utf-8")) if args else []
    if not avisos:
        print("Sin avisos")
        return
    try:
        url = json.load(open(opc.get("config") or os.path.join(RAIZ, "avisos.json"), encoding="utf-8"))["url"].rstrip("/")
    except (OSError, ValueError, KeyError):
        print(f"{len(avisos)} avisos, pero los avisos no están activados (falta avisos.json)")
        return
    if opc.get("esperar"):
        esperar_pages(opc["esperar"])
    for a in avisos:
        cursor, total = None, {"enviados": 0, "fallidos": 0, "borrados": 0}
        while True:
            tok = token_github()
            if not tok:
                print("::warning::Sin token de GitHub (falta «permissions: id-token: write»): no se envían avisos")
                return
            try:
                st, d = pedir(f"{url}/enviar", {"aviso": a, "cursor": cursor}, {"Authorization": f"Bearer {tok}"})
            except OSError as e:
                st, d = 0, {"error": str(e)}
            if st != 200:
                print(f"::warning::Aviso «{a['titulo']}»: el buzón respondió {st} {d.get('error', '')}")
                break
            if d.get("repetido"):
                print(f"Aviso «{a['titulo']}»: ya se había enviado")
                break
            for k in total:
                total[k] += d.get(k, 0)
            cursor = d.get("cursor")
            if not cursor:
                print(f"Aviso «{a['titulo']}» ({', '.join(a['tipos'])}): {total['enviados']} {'móvil' if total['enviados'] == 1 else 'móviles'}"
                      + (f", {total['fallidos']} fallidos" if total["fallidos"] else "")
                      + (f", {total['borrados']} ya no existían" if total["borrados"] else ""))
                break


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except Exception as e:     # nunca hace fallar la actualización
        print(f"::warning::No se pudieron enviar los avisos: {e}")
