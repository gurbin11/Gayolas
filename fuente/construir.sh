#!/bin/sh
# Monta app.html a partir de fuente/partes y le pone los DATOS del app.html que ya hay en el repositorio
# (los últimos guardados desde el móvil o por las actualizaciones automáticas). Nunca usa los datos de
# fuente/datos_de_partida.js: esos son solo los de partida. Al final pone la política de seguridad (csp.py).
# Uso, desde la raíz del repositorio: sh fuente/construir.sh
set -e
cd "$(dirname "$0")"
VERSION=$(date -u +%Y-%m-%dT%H:%MZ)
( cd partes && cat 01_head.html 02_body.html 03_data.js 04_logic.js 05a_estado.js 05b_vistas.js 06a_dialogos.js \
    06c_web.js 06d_github.js 06e_tiempo.js 06f_app.js 06g_manual.js 06h_actas.js 06i_avisos.js 06j_goles.js 06b_eventos.js ) \
  | sed "s/@@VERSION_APP@@/$VERSION/" > app_montada.html
python3 con_datos.py app_montada.html ../app.html ../app.html
python3 csp.py ../app.html
rm -f app_montada.html
echo "app.html montado (versión $VERSION)"
