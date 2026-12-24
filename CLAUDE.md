# App de Gayolas: guía para Claude

App web de un solo archivo (`app.html`) para el equipo de fútbol sala **Gayolas**. Juega en la
*Liga Municipal Chamartín* (47 Juegos Deportivos Municipales de Madrid, fútbol sala senior masculino,
grupo «Domingo Mañana 1»). La app sigue también la **Federación**: Tercera División FS, Grupo 4 de la RFFM,
con **FS Chamberí** como equipo destacado. Se publica con GitHub Pages en
`https://gurbin11.github.io/Gayolas/app.html` y la usan los jugadores desde el móvil, instalada como PWA.

El dueño es Eduardo. **Respóndele siempre en español**, de forma breve y clara (lee en el móvil).

---

## 1. Qué hay en el repositorio

| Ruta | Qué es |
|---|---|
| `app.html` | La app entera. Los datos van en su propio `<script type="application/json" id="app-datos">`, entre `/* @@DATOS_INICIALES_INICIO@@ */` y `/* @@DATOS_INICIALES_FIN@@ */`, antes del script de la app. Es lo que se publica. |
| `fuente/partes/` | El código de la app, en partes, para editarlo cómodo (ver §2). |
| `fuente/construir.sh` | Monta `app.html` desde las partes **conservando los datos del `app.html` actual**. |
| `fuente/con_datos.py` | Pone en una app recién montada el bloque de datos de otro `app.html` (lee el formato de antes y el de ahora; escribe «<» como `\u003c`). |
| `fuente/csp.py` | Pone la política de seguridad (CSP) en `app.html`: huella del script de la app y webs con las que puede conectarse. |
| `fuente/datos_de_partida.js` | Los datos con los que empezó la temporada (de referencia; no se montan). |
| `fuente/pruebas/` | Pruebas con Playwright (ver §7). |
| `federacion_actas.json` | Actas de los partidos de la Federación (goles, tarjetas, alineaciones). Las baja GitHub. |
| `herramientas/actualizar_federacion.py` | Programa que pone al día la Federación desde rffm.es. |
| `.github/workflows/federacion.yml` | Lo lanza: cada 10 min los días de partido de la Federación y cada hora el resto. Los 10 min los marca el buzón de Cloudflare (§4 ter): los horarios de GitHub se retrasan y quedan de reserva. |
| `herramientas/actualizar_municipal.py` | Programa que pone al día la liga municipal (Gayolas y Otros grupos) desde deportesweb.madrid.es. |
| `.github/workflows/municipal.yml` | Lo lanza: todos los días, cada hora, de 6:00 a 23:59 (hora de Madrid). |
| `herramientas/muestras/` | Páginas «Consultar encuentros» de deportesweb guardadas desde el navegador (las usan las pruebas). |
| `manifest.webmanifest`, `sw.js`, `iconos/` | Lo que hace falta para instalarla como app (PWA). `sw.js`: primero red y, sin conexión, lo guardado; además enseña los avisos (push). |
| `avisos/` | Buzón de avisos al móvil: Cloudflare Worker (`worker.js`, `wrangler.toml`, `vapid.mjs`). Ver §4 ter. |
| `.github/workflows/avisos.yml` | Despliega el buzón en Cloudflare y escribe `avisos.json` (dirección y clave pública). |
| `avisos.json` | Dirección del buzón y su clave pública VAPID (lo escribe GitHub). Sin él, la app no ofrece avisos. |
| `herramientas/avisos.py`, `herramientas/enviar_avisos.py` | Qué avisos salen de una actualización (antes/después) y su envío al buzón. |

## 2. Cómo se cambia el código

1. Edita los archivos de `fuente/partes/`. Van todos en un único `<script id="app-script">` que se cierra al final
   de `06b_eventos.js`, así que las partes nuevas van antes de esa. El orden de montaje está en `construir.sh`.
2. Antes de tocar nada, trae lo último de GitHub (`git fetch` + `git reset --hard origin/main`). El `app.html` de
   GitHub cambia solo: lo cambian las actualizaciones automáticas y los móviles, al subir datos desde la app.
3. `sh fuente/construir.sh` monta `app.html` con el código nuevo y **los datos que ya tenía**, y al final le pone la CSP
   (`csp.py`). No uses nunca `fuente/datos_de_partida.js` para publicar: son solo los de partida y machacarían lo que se
   ha ido guardando.
4. Comprueba la sintaxis del script (por ejemplo, con `node` y `new Function(código)`) y pasa las pruebas (§7).
5. Sube solo cuando Eduardo lo pida, en commits pequeños con mensaje en español.

Si cambias algo de `fuente/partes/`, sube también esas partes, para que el código y `app.html` vayan a la par.

### Criterios de diseño
- Estilo Material 3 de Android, pensada para móvil (360–430 px de ancho). Texto de 14 px como mínimo (16 px en los
  campos de texto), zonas de toque de 48 px siempre que se pueda y contraste AA.
- Se tomaron como referencia los criterios de diseño de una guía de estilo web de un club, **pero sin escudos, logos
  ni nombres de marca del Real Madrid**. Los escudos de Gayolas y de FS Chamberí sí están: los dio Eduardo.
- Barra de arriba: gris muy oscuro (`#1f2226`) en la liga municipal y amarillo claro (`#fff3bf`) en la Federación,
  con el selector «Chamartín | Federación» para cambiar de liga con un toque.

## 3. Datos (bloque `DATOS_INICIALES` de `app.html`)

Van como JSON en `<script type="application/json" id="app-datos">`, y `03_data.js` los lee de ahí. **Todo el que los
escriba pone «<» como `\u003c`** (`json.dumps(...).replace("<", "\\u003c")`), para que ningún texto pueda cerrar el
`<script>`: los actualizadores de Python, `con_datos.py` y la app al publicar (`generarHtml`).

- `equipos` (liga de Gayolas): `{ id, nombre, abrev, aliasWeb[] }`. `gay` es Gayolas. `aliasWeb` son los nombres
  con que aparece en la web del Ayuntamiento.
- `campos`: `{ nombre, abrev, aliasWeb[] }`. Por ejemplo, Polideportivo = «CDM Chamartín: PAB FS» e
  IBM = «IDB SANTA HORTENSIA:EXT:FS:1 - CHAMARTIN».
- `partidos`: `{ id, jornada, local, visitante, fecha "AAAA-MM-DDTHH:MM" (hora de Madrid), campo, estado
  ("programado" | "jugado" | "aplazado" | "incomparecencia"), golesLocal, golesVisitante, noPresentado,
  fechaReprogramada }`.
  - **Aplazados:** `fecha` sigue siendo la original y `fechaReprogramada` es cuándo se juega. Si está aplazado sin
    fecha nueva: `estado: "aplazado"` y `fechaReprogramada: null`.
- `jugadores`, `detalleGayolas` (goles, asistencias, convocatorias, cañas, crónicas…), `ajustesPuntos`: **son de
  Gayolas y nunca los toca ninguna actualización automática.**
- `grupos`: los «Otros grupos» de la liga (`sm1`, `sm2`, `st`, `dm2`) y la Federación (`fed`). Cada uno lleva
  `{ id, nombre, dia, equipos (ids con el prefijo del grupo), partidos, descansos { jornada: idEquipo } }` y,
  opcionalmente:
  - `origen` y `actualizado`: de dónde salen los datos y cuándo cambiaron por última vez;
  - `diaJornada` (Federación: la jornada se fecha en domingo);
  - `destacado` (`fed09` = FS Chamberí).
- `actualizado` (arriba del todo): fecha de los datos del archivo.

### Cómo cogen los móviles los datos nuevos (importante para cualquier actualización automática)
- **Liga principal:** cada móvil guarda `{ base, cambios, baseWeb, datos }` en localStorage. Si el `actualizado` del
  archivo es más nuevo que su `base` y el móvil **no** tiene cambios propios, carga los del archivo sin preguntar. Si
  tiene cambios propios (normalmente el del administrador), **se juntan** (`juntarConNuevos`, `05a_estado.js`):
  - de cada partido, el horario (`fecha`, `fechaReprogramada`), el `campo` y el resultado (`estado`, goles,
    `noPresentado`) vienen de la web: se cogen del archivo;
  - lo demás (`detalleGayolas`, `jugadores`, `ajustesPuntos`, `equipos`…) se queda como está en el móvil;
  - si algo de la web se cambió en el móvil y en el archivo sigue igual que en `baseWeb` (lo de la web de los datos
    de los que partía el móvil), se queda lo del móvil: así el resultado puesto a mano el domingo aguanta hasta que
    la web publique el suyo (lunes o martes), que es el que manda. Sin `baseWeb` (móviles de antes), un resultado
    del móvil se queda solo mientras el archivo no traiga ninguno.
- **Antes de subir datos a GitHub** desde la app (`06d_github.js`), si el `actualizado` remoto es más nuevo que la
  `base` del móvil, se bajan esos datos, se juntan igual y se publica todo junto. Solo si no se pueden leer se avisa
  para no machacarlos.
- **Grupos con `origen`:** se sustituyen en el móvil cuando el `actualizado` del archivo es más nuevo, aunque el móvil
  tenga cambios. Así se reparte ya la Federación.

## 4. Federación (ya automatizada)
- `herramientas/actualizar_federacion.py` lee el `__NEXT_DATA__` del calendario de rffm.es y pone al día fechas,
  horas, pabellones, resultados y el número de acta. **Solo escribe si algo cambia**, y entonces pone el `actualizado`
  del grupo.
- **Aplazado:** se juega después del fin de semana de su jornada. Va con `fecha` = el domingo de la jornada y
  `fechaReprogramada` = cuándo se juega.
- **El calendario de la RFFM tarda (a veces horas) en poner los resultados.** De los partidos sin resultado que
  empezaron hace más de 45 min (última semana) se mira también el acta (`resultados_de_actas`): si está cerrada y no
  suspendida, se toma su marcador. El calendario sin resultado no lo borra después.
- Baja las actas a `federacion_actas.json`: `{acta, cerrada, gl, gv, goles[{e,m,n,d,t}], tarjetas[...], jug{l,v},
  ent, arb}`.
  - Goles: `t` es `g` (gol), `p` (penalti) o `pp` (en propia puerta; `e` es el equipo al que sube el gol).
  - Minuto 999 = sin minuto.
- La RFFM rellena mal quién jugó (`participacion`). La app (`ajustarParticipacion` en `06h_actas.js`) cuenta como
  jugado a:
  - los titulares;
  - quien marca o ve tarjeta;
  - todo el banquillo, si el acta no marca a ningún suplente.
- **Lo que se sube con el token automático de GitHub no republica Pages por sí solo.** El workflow lo pide después
  con `POST /repos/{repo}/pages/builds`. Haz lo mismo en cualquier workflow nuevo que guarde cambios.

## 4 bis. Liga municipal (ya automatizada)
- `herramientas/actualizar_municipal.py` pone al día la liga de Gayolas y los Otros grupos (`sm1`, `sm2`, `st`,
  `dm2`) desde deportesweb.madrid.es: resultados, fechas, horas, campos, aplazados, incomparecencias y descansos.
- **La web solo se deja consultar con navegador** (ASP.NET con postbacks). El programa usa Playwright con el Chrome
  que trae GitHub y hace lo mismo que una persona: login › «No identificado» › Home › «Consulta de partidos» ›
  centro **Pradillo** › grupo › «Buscar». El `token` de la URL lo da la web al entrar; no hace falta guardarlo.
  Al elegir grupo, la web carga sus jornadas (todas elegidas) y borra los resultados anteriores.
- Los grupos están en `GRUPOS`, al principio del programa: se buscan por su número (30694 = Gayolas, 30695 = `dm2`,
  30691 = `sm1`, 30692 = `sm2`, 30693 = `st`) o, si cambia, por su nombre. **Al cambiar de temporada hay que
  revisarlos.** Con la temporada terminada (nada pendiente y el último partido hace más de 14 días) no baja nada.
- Compara igual que la app al importar a mano (`encuentrosDeHtml` y `compararConWeb` de `06c_web.js`, portadas a
  Python). Si cambias esa lógica en la app, cámbiala también en el programa: `t38.py` comprueba que coinciden.
- **Solo escribe si algo cambia.** En la liga de Gayolas toca únicamente `partidos` (y el `actualizado` de arriba);
  nunca `detalleGayolas`, `jugadores`, `ajustesPuntos` ni la Federación. En un Otro grupo pone además `origen`
  (`deportesweb:<número>`) y `actualizado`, para que los móviles lo cojan solos.
- Un equipo que no se reconoce por sus `aliasWeb` se avisa en el registro y ese partido se salta. Un campo nuevo se
  añade con `nombreCampoNuevo`. Si casi nada coincide con la app (página equivocada), no toca ese grupo.
- Workflow: primero decide si toca (`--decidir`), sin instalar nada; si toca, baja la web una vez (`--bajar`) y la
  aplica sobre el `app.html` más reciente con hasta 5 reintentos (`--aplicar`). Pide después el build de Pages.
  Si un grupo falla, sale un aviso en la ejecución y se siguen los demás; si fallan todos, la ejecución falla.
- Para probar sin red: `--html sm2=pagina.html` aplica una página guardada y `--simular` no escribe nada.
- **Alternativa** si un día la web no deja entrar ni con navegador: el Ayuntamiento publica cada miércoles un CSV
  abierto con todos los partidos (datos.madrid.es, «211549-0-juegos-deportivos-actual», CC BY 4.0). Llega con días
  de retraso.

## 4 ter. Avisos al móvil (notificaciones push)
- **App** (`06i_avisos.js`): Ajustes › Avisos, solo si existe `avisos.json`. Cada móvil elige tipos (`res_gay`,
  `cambio_gay`, `res_cha`, `horario_cha`, `res_fed`; por defecto todos menos `res_fed`), se suscribe con Web Push y se
  apunta en el buzón. Los tipos se guardan en localStorage (`gayolas-avisos`) y una copia en la caché `gayolas-avisos`
  para `sw.js` (`pushsubscriptionchange`). Cada 7 días se le recuerda al buzón. En iPhone, solo con la app en la
  pantalla de inicio. Al tocar un aviso se abre `app.html?ctx=fed|mun` (Inicio de esa liga). `sw.js` pone el escudo del
  Chamberí (`iconos/chamberi-192.png`) a los de la Federación (`ctx=fed`) y ningún icono grande a los de Gayolas (ya sale el
  de la app). `/prueba` manda un ejemplo de cada liga que el móvil tiene elegida.
- **Buzón** (`avisos/worker.js`, Cloudflare Workers, plan gratuito): `GET /clave`, `POST /suscribir`, `/baja`, `/prueba`
  (solo desde `ORIGENES`) y `POST /enviar` (solo el robot de GitHub, con su **token OIDC**: firma de GitHub, audiencia
  `gayolas-avisos` y `repository` = `REPO`; no hay contraseña compartida). Guarda los móviles en KV (`s:<huella>`, tipos
  en metadata), cifra cada aviso (aes128gcm) y lo firma con VAPID (secreto `VAPID_JWK`, solo en Cloudflare). Envía de 40
  en 40 (cursor) y no repite un aviso (`h:<id>`, 30 días). Borra los móviles que ya no existen (404/410). `/suscribir`,
  `/baja` y `/prueba` admiten como mucho 12 peticiones por minuto desde una misma IP (límite `LIMITE` de Cloudflare).
- **Cada 10 minutos** (cron del Worker, `*/10 7-22 * * *` UTC) el buzón lanza `federacion.yml` por `workflow_dispatch` con
  `modo: cada-10` (el programa decide si toca). Usa el secreto `GH_DISPATCH` (token de grano fino de GitHub, solo este
  repositorio, «Actions: Read and write»), que el despliegue copia del secreto de GitHub `GH_DISPATCH_TOKEN`. Sin él, solo
  quedan los horarios de GitHub, que se retrasan 10-30 min.
- **Despliegue** (`avisos.yml`): con los secretos `CLOUDFLARE_API_TOKEN` (plantilla «Edit Cloudflare Workers») y
  `CLOUDFLARE_ACCOUNT_ID`. Crea el KV `gayolas-avisos` la primera vez, despliega, crea la clave VAPID **solo si no
  existe** (si cambiara, cada móvil tendría que volver a activar los avisos; la app lo hace sola al abrirse) y escribe
  `avisos.json`. Se lanza al cambiar `avisos/` o a mano.
- **Qué se avisa** (`herramientas/avisos.py`, compara el `app.html` de antes y el de después de cada actualización
  automática; en la Federación también las actas): resultados nuevos de una jornada de Gayolas (un aviso por jornada,
  el de Gayolas primero); cambios de día, hora, campo o aplazamiento del próximo partido de Gayolas; resultados de la
  Federación por partido (`res_cha` además si es del Chamberí; no antes de 70 min desde el inicio, o al cerrarse el
  acta); día, hora o pabellón publicados o cambiados de un partido del Chamberí de las próximas 6 semanas.
- Los workflows `municipal.yml` y `federacion.yml` (con `id-token: write`) calculan y envían los avisos después de
  publicar, esperando a que Pages tenga la versión nueva. Nunca hacen fallar la actualización. Los cambios hechos a
  mano desde la app no avisan.

## 5. Reglas que no hay que saltarse
- El token de GitHub de la app se guarda **solo en el móvil**: nunca en `app.html` ni en datos exportados.
- El modo edición pide una contraseña. Solo se guarda su huella: no la escribas en mensajes, textos para WhatsApp ni
  en el repositorio. Eduardo la cambia en Ajustes › Cambiar contraseña (modo edición): la huella va en los datos
  (`datos.edicion`: PBKDF2-SHA256 con sal y 400 000 vueltas, `fecha`) y llega a todos al publicar en GitHub; al juntar
  datos gana la cambiada más tarde (`juntarConNuevos`). Sin `datos.edicion` vale `HUELLA_EDICION` (la de antes).
- No cambies ni subas nada al repositorio sin que Eduardo lo pida.
- Nada de claves privadas en el repositorio ni en mensajes: la VAPID se crea y se queda en Cloudflare, y los tokens de
  Cloudflare van solo en los secretos de GitHub.
- Parte siempre del `app.html` más reciente de GitHub, para no perder lo que se guarda desde los móviles.
- Si hay una copia de la app como artefacto en claude.ai, al hablar con Eduardo di que la has «actualizado», no que
  la has «publicado». A esa copia se le quita la `<meta>` de la CSP (el visor de claude.ai mete sus propios scripts).
- **Política de seguridad (CSP):** solo se ejecuta el script de la app (por su huella) y solo se conecta con la propia
  web, `api.github.com`, `api.open-meteo.com` y el buzón de `avisos.json`. Nada de `onclick=` ni `<script>` nuevos en el
  HTML (la app usa `data-action`); si la app tiene que hablar con otra web, añádela en `csp.py`. Si cambia la dirección
  del buzón, vuelve a montar la app. La app copia la CSP al generar un `app.html` nuevo (`PLANTILLA.csp`).
- **La contraseña de edición no va en ningún archivo, tampoco en las pruebas:** usan `modoEdicion = true` o una
  contraseña suya con `window.__HUELLA_PRUEBAS` (`t14.py`).
- Las acciones de GitHub van fijadas por su commit (y wrangler y Playwright, por versión): al actualizarlas, cambia el
  SHA y el comentario de la versión.

## 6. Funciones principales (para orientarse en el código)
- Inicio, Clasificación, Partidos (Calendario / Liga / Vista cruzada) y Equipo, para la liga municipal y para la
  Federación. Además, Otros grupos (solo en la municipal) y Ajustes, con el manual en `06g_manual.js`.
- Partidos de un equipo «por vueltas», en dos pantallas sin scroll (`vistaVueltas`, `05b_vistas.js`).
- Ficha de equipo: al tocar cualquier nombre de equipo se abre encima (`abrirFichaEquipo`, `06a_dialogos.js`). Su
  botón «Partidos» lleva a la liga filtrada (`abrirPartidosDeEquipo`, `06b_eventos.js`). En la Federación (y solo ahí, lo pidió
  Eduardo) lleva una tercera página, **Jugadores** (`jugadoresFicha`, `06h_actas.js`): una línea por jugador, sacada de las actas.
- Detalle de un partido jugado de Gayolas: marcador con escudos, etiqueta V/E/D y descanso (`marcadorGrande`,
  `06b_eventos.js`) y los goles en una lista por partes (`lineaGoles`, `05b_vistas.js`).
- Goles al editar un partido de Gayolas (`06j_goles.js`): salen solos del resultado (`golesDeEdicion`: los apuntados y, vacíos,
  los que falten; de los que sobren solo quita los vacíos) y no se guardan hasta que se toca algo (`fijarGoles`), porque las
  actualizaciones automáticas no tocan `detalleGayolas`. Una fila por gol, que se ordena arrastrando el asa (`.ge__asa`; también con
  flechas del teclado o en la hoja del gol, `abrirGol`). Con el dedo hay que mantenerla pulsada 300 ms: antes se cogía al tocarla y
  Eduardo movía goles sin querer al deslizar la pantalla. El descanso es otra fila: lo de encima es de la 1ª parte.
- Convocatoria con texto para WhatsApp, evento de calendario (.ics) y «cómo llegar» (Google Maps,
  `DIRECCION_CAMPO`).
- **Ajustes** (`abrirAjustes`, `06a_dialogos.js`). Para todos: Avisos, Manual y Modo edición. En modo edición, por apartados:
  Publicar en GitHub (resaltado si `almacen.cambios`), Liga (Equipos, Campos, Ajustes de puntos), App (Avisos, Manual,
  Cambiar contraseña) y Avanzado, plegado (Actualizar desde la web, Exportar, Importar, Descartar mis cambios). Se
  quitó «Compartir app actualizada»: daba por publicados los cambios y la siguiente actualización los borraba. Solo
  `marcarPublicado` (tras subir a GitHub) puede dejar `almacen.cambios` en `false` con datos de este móvil; lo importado
  cuenta como cambios sin publicar.
- **Lápiz de la barra** (`#btn-edicion`, acción `alternar-edicion`): entra y sale del modo edición con un toque (lo pidió
  Eduardo). Solo se ve con la contraseña vigente recordada en el móvil o ya en modo edición; sin ella se entra por
  Ajustes › Modo edición. No hay «Salir» en Ajustes.
- Importación a mano de la web del Ayuntamiento (`06c_web.js`): Ajustes › Avanzado › Actualizar desde la web, eligiendo la
  página «Consultar encuentros» guardada (.mht o .html).
- Aviso de resultados de jornada pendientes de actualización (`partidosPorActualizar` y `ligasPorActualizar`,
  `05a_estado.js`): en Inicio de la liga municipal, **solo el de Gayolas**; cada Otro grupo lleva el suyo arriba, al
  entrar en él (lo pidió Eduardo). Sale cuando acaba el último partido de la jornada de esa liga y sigue hasta que
  llegan los resultados.
- Al juntar datos nuevos con los del móvil no se avisa de nada (lo pidió Eduardo).
- Punto rojo en la rueda (`pintarPendientes`, `05a_estado.js`): hay `almacen.cambios` y este móvil puede publicarlos (modo edición o
  contraseña recordada). Fuera del modo edición, Ajustes lleva entonces «Publicar en GitHub» arriba (`publicar-pendiente`).
- Pantalla de jornada (`abrirJornada`): flechas arriba a la derecha para ir a la anterior o a la siguiente (`jor-ir`) en la misma
  pantalla, en todas las ligas y grupos; conserva el modo edición y atrás la cierra de una vez.
- Jornada de la Federación (`abrirJornada`, `.jor-lista--ajustada`): los 8 partidos caben sin scroll (lo pidió Eduardo). Cada uno va en
  dos líneas fijas (`opc.ajustada` de `filaPartido`: nombres cortos; si el pabellón no cabe, solo la localidad).

## 7. Pruebas
`fuente/pruebas/t*.py` (Playwright para Python con Chrome en `/usr/bin/google-chrome`). `t38.py` y `t39.py` prueban el
actualizador de la liga municipal (`t39.py` imita la web y no necesita el servidor). `t40.py` prueba cómo se juntan
los datos nuevos con los cambios propios del móvil, `t41.py` el aviso de resultados pendientes y `t42.py`, la ficha de un
partido jugado de Gayolas (marcador y lista de goles). Avisos: `t43.py` el buzón (en local, con KV en memoria; con
`WRANGLER=<carpeta con wrangler instalado>` corre en el entorno real de Workers; necesita `pip install http-ece`),
`t44.py` qué avisos salen de cada cambio (`t43.py` también prueba el cron que lanza la Federación y el límite de
peticiones) y `t45.py` Ajustes › Avisos y `sw.js`. `t46.py`: resultados de la Federación sacados del acta (sin red).
`t47.py`: textos con código en todos los datos (no se cuelan en ninguna pantalla), «</script>» escapado y la CSP.
`t48.py`: cambiar la contraseña de edición (con una de prueba) y que viaje a otros móviles. `t49.py`: Ajustes por
apartados, cambios sin publicar, importar una copia y descartar cambios. `t50.py`: goles al editar (salen del resultado,
goleador y asistencia, arrastrar con el dedo, descanso y cambios de resultado). `t51.py`: punto de la rueda y las jornadas de la
Federación sin scroll en tres tamaños de móvil. `t52.py`: Jugadores en la ficha de los equipos de la Federación.
`t53.py`: flechas de la pantalla de jornada. Las demás (y `t38.py`) esperan:
- un servidor local en `http://127.0.0.1:8765/Gayolas/` con `app.html`, `federacion_actas.json`,
  `manifest.webmanifest`, `sw.js` e `iconos/`. Por ejemplo, copia esos archivos a `/tmp/site/Gayolas/` y lanza
  `python3 -m http.server 8765 --bind 127.0.0.1` en `/tmp/site`;
- el reloj fijado en diciembre de 2026.

Algunas comprobaciones dependen de los datos de entonces (resultados, próximos partidos): si los datos han avanzado,
ajusta esas comprobaciones, no la app. Ninguna prueba debe dejar errores de página.
