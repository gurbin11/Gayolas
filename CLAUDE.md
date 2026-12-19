# App de Gayolas: guía para Claude

App web de un solo archivo (`app.html`) para el equipo de fútbol sala **Gayolas**. Juega en la
*Liga Municipal Chamartín* (47 Juegos Deportivos Municipales de Madrid, fútbol sala senior masculino,
grupo «Domingo Mañana 1»). La app sigue también la **Federación**: Tercera División FS, Grupo 4 de la RFFM,
con **FS Chamberí** como equipo destacado. Se publica con GitHub Pages en
`https://gurbin11.github.io/Gayolas/app.html` y la usan los jugadores desde el móvil, instalada como PWA.

El dueño es Eduardo. **Respóndele siempre en español**, de forma breve y clara (lee en el móvil).

> **Tarea pendiente:** sincronizar sola la liga municipal (y los Otros grupos) desde deportesweb.madrid.es.
> Está explicada al final, en «Tarea pendiente».

---

## 1. Qué hay en el repositorio

| Ruta | Qué es |
|---|---|
| `app.html` | La app entera, con los datos dentro (entre `/* @@DATOS_INICIALES_INICIO@@ */` y `/* @@DATOS_INICIALES_FIN@@ */`). Es lo que se publica. |
| `fuente/partes/` | El código de la app, en partes, para editarlo cómodo (ver §2). |
| `fuente/construir.sh` | Monta `app.html` desde las partes **conservando los datos del `app.html` actual**. |
| `fuente/con_datos.py` | Pone en una app recién montada el bloque de datos de otro `app.html`. |
| `fuente/pruebas/` | Pruebas con Playwright (ver §7). |
| `federacion_actas.json` | Actas de los partidos de la Federación (goles, tarjetas, alineaciones). Las baja GitHub. |
| `herramientas/actualizar_federacion.py` | Programa que pone al día la Federación desde rffm.es. |
| `.github/workflows/federacion.yml` | Lo lanza: cada 10 min los días de partido de la Federación y cada hora el resto. |
| `herramientas/muestras/` | Páginas «Consultar encuentros» de deportesweb guardadas desde el navegador, para la tarea pendiente. |
| `manifest.webmanifest`, `sw.js`, `iconos/` | Lo que hace falta para instalarla como app (PWA). `sw.js`: primero red y, sin conexión, lo guardado. |

## 2. Cómo se cambia el código

1. Edita los archivos de `fuente/partes/`. Van todos en un único `<script id="app-script">` que se cierra al final
   de `06b_eventos.js`, así que las partes nuevas van antes de esa. El orden de montaje está en `construir.sh`.
2. Antes de tocar nada, trae lo último de GitHub (`git fetch` + `git reset --hard origin/main`). El `app.html` de
   GitHub cambia solo: lo cambian las actualizaciones automáticas y los móviles, al subir datos desde la app.
3. `sh fuente/construir.sh` monta `app.html` con el código nuevo y **los datos que ya tenía**. No uses nunca los
   datos de `03_data.js` para publicar: son solo los de partida y machacarían lo que se ha ido guardando.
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
- **Liga principal:** cada móvil guarda `{ base, cambios, datos }` en localStorage. Si el `actualizado` del archivo es
  más nuevo que su `base` y el móvil **no** tiene cambios propios, carga los del archivo sin preguntar. Si tiene
  cambios propios (normalmente el del administrador), le pregunta al arrancar.
- **Antes de subir datos a GitHub** desde la app (`06d_github.js`), se mira si el `actualizado` remoto es más nuevo
  que la `base` del móvil y, si lo es, se avisa para no machacarlo.
- **Grupos con `origen`:** se sustituyen en el móvil cuando el `actualizado` del archivo es más nuevo, aunque el móvil
  tenga cambios. Así se reparte ya la Federación.

## 4. Federación (ya automatizada)
- `herramientas/actualizar_federacion.py` lee el `__NEXT_DATA__` del calendario de rffm.es y pone al día fechas,
  horas, pabellones, resultados y el número de acta. **Solo escribe si algo cambia**, y entonces pone el `actualizado`
  del grupo.
- **Aplazado:** se juega después del fin de semana de su jornada. Va con `fecha` = el domingo de la jornada y
  `fechaReprogramada` = cuándo se juega.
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

## 5. Reglas que no hay que saltarse
- El token de GitHub de la app se guarda **solo en el móvil**: nunca en `app.html` ni en datos exportados.
- El modo edición pide una contraseña. En el código solo está su hash: no la escribas en mensajes, textos para
  WhatsApp ni en el repositorio.
- No cambies ni subas nada al repositorio sin que Eduardo lo pida.
- Parte siempre del `app.html` más reciente de GitHub, para no perder lo que se guarda desde los móviles.
- Si hay una copia de la app como artefacto en claude.ai, al hablar con Eduardo di que la has «actualizado», no que
  la has «publicado».

## 6. Funciones principales (para orientarse en el código)
- Inicio, Clasificación, Partidos (Calendario / Liga / Vista cruzada) y Equipo, para la liga municipal y para la
  Federación. Además, Otros grupos (solo en la municipal) y Ajustes, con el manual en `06g_manual.js`.
- Partidos de un equipo «por vueltas», en dos pantallas sin scroll (`vistaVueltas`, `05b_vistas.js`).
- Ficha de equipo: al tocar cualquier nombre de equipo se abre encima (`abrirFichaEquipo`, `06a_dialogos.js`). Su
  botón «Partidos» lleva a la liga filtrada (`abrirPartidosDeEquipo`, `06b_eventos.js`).
- Convocatoria con texto para WhatsApp, evento de calendario (.ics) y «cómo llegar» (Google Maps,
  `DIRECCION_CAMPO`).
- Importación a mano de la web del Ayuntamiento (`06c_web.js`): Ajustes › Actualizar desde la web, eligiendo la
  página «Consultar encuentros» guardada (.mht o .html).

## 7. Pruebas
`fuente/pruebas/t*.py` (Playwright para Python con Chrome en `/usr/bin/google-chrome`). Esperan:
- un servidor local en `http://127.0.0.1:8765/Gayolas/` con `app.html`, `federacion_actas.json`,
  `manifest.webmanifest`, `sw.js` e `iconos/`. Por ejemplo, copia esos archivos a `/tmp/site/Gayolas/` y lanza
  `python3 -m http.server 8765 --bind 127.0.0.1` en `/tmp/site`;
- el reloj fijado en diciembre de 2026.

Algunas comprobaciones dependen de los datos de entonces (resultados, próximos partidos): si los datos han avanzado,
ajusta esas comprobaciones, no la app. Ninguna prueba debe dejar errores de página.

---

## Tarea pendiente: sincronizar la liga municipal desde deportesweb.madrid.es

**Objetivo:** que GitHub ponga al día solo la liga de Gayolas y los Otros grupos (`sm1`, `sm2`, `st`, `dm2`):
resultados, fechas, horas, campos, aplazados, incomparecencias y descansos. Igual que la Federación, sin que
Eduardo tenga que guardar e importar la página a mano.

### Lo que se sabe de la web
- La página es `https://deportesweb.madrid.es/DeportesWeb/Modulos/VentaServicios/Competiciones/ConsultarEncuentros?token=…`.
  Es ASP.NET WebForms: `form1` con `method=post`, campos `ctl00$…` y, se supone, `__VIEWSTATE` y
  `__EVENTVALIDATION`.
- Se entra **sin usuario**, con la opción «No identificado» de `https://deportesweb.madrid.es/DeportesWeb/login`.
  Hay que averiguar cómo se consigue el `token` como invitado y si dura.
- Desplegables de la página guardada (prefijo
  `ctl00$ContentFixedSection$uConsultarEncuentros$uConsultarEncuentrosConsultar$`):

  | Desplegable | Valor |
  |---|---|
  | `ddlTemporada` | 38 = 2026/2027 |
  | `ddlDeporte` | 14 = FÚTBOL SALA |
  | `ddlCategoria` | 306 = SENIOR MASCULINO |
  | `ddlGrupos` | valores `38,14,<grupo>,306,League,2` |
  | `ddlJornadaDesde` / `ddlJornadaHasta` | jornadas desde y hasta |

  Los grupos de Chamartín:

  | Valor de grupo | Nombre en la web | En la app |
  |---|---|---|
  | 30694 | JDM CHM FS SEN MAS DOM MAÑ 1 | **liga principal (Gayolas)** |
  | 30695 | … DOM MAÑ 2 | `dm2` |
  | 30691 | … SAB MAÑ 1 | `sm1` |
  | 30692 | … SAB MAÑ 2 | `sm2` |
  | 30693 | … SAB TAR | `st` |

- Resultado: una tabla por jornada (`<th>Jornada N</th>`). Cada fila (`td`):
  `[nº, local, visitante, goles local, "-", goles visitante, "dd/mm/aaaa", "hh:mm", campo, notas…]`.
  - Las notas dicen si está aplazado, reprogramado o si hubo incomparecencia.
  - Las filas «DESCANSA» dan los descansos.
  - Hay ejemplos reales en `herramientas/muestras/` (el token está tachado).
- **La lógica de comparación ya existe en la app:** `encuentrosDeHtml` y `compararConWeb` en `fuente/partes/06c_web.js`.
  Cubren cómo se reconocen equipos y campos por `aliasWeb`, cómo se tratan aplazados, reprogramaciones e
  incomparecencias, y qué hacer si la web aún no tiene resultado. **Repítela igual en Python.**

### Plan propuesto
1. **Explorar** con Playwright (el dominio deportesweb.madrid.es debería estar ya permitido en esta conversación):
   - entrar como «No identificado»;
   - ir a Consultar encuentros, elegir temporada, deporte, categoría y grupo, y pedir todas las jornadas;
   - mirar las peticiones de red para saber si basta con `requests` (GET con token + POST con `__VIEWSTATE`) o si
     hace falta un navegador.

   Mejor `requests`: en GitHub es más rápido y fiable.
2. **Programa** `herramientas/actualizar_municipal.py`, siguiendo el modelo de `actualizar_federacion.py`:
   - por cada grupo, baja los encuentros y los compara con lo que hay;
   - solo si cambia algo, lo escribe;
   - en la liga principal toca únicamente `partidos` (y el `actualizado` de arriba). **Nunca** toca `detalleGayolas`,
     `jugadores` ni `ajustesPuntos`;
   - en los Otros grupos pone `origen` (por ejemplo, `"deportesweb:30695"`) y `actualizado`, para que los móviles los
     cojan solos;
   - si un nombre de equipo o de campo no se reconoce, avisa en el registro y no inventa nada. Para los campos nuevos
     puede seguir `nombreCampoNuevo`.
3. **Workflow** `.github/workflows/municipal.yml`, como el de la Federación:
   - frecuencia: cada 15–30 minutos los sábados y domingos en horario de partido, y una vez al día el resto. Los
     grupos de sábado juegan sábado y los de domingo, domingo;
   - también a mano (`workflow_dispatch`);
   - commit solo si hay cambios, pidiendo después el build de Pages;
   - con varios reintentos por si choca con otro commit. Usa otro `concurrency.group`, o el mismo que la Federación
     si tocan el mismo archivo a la vez.
4. **Probar** con los datos actuales: la primera ejecución no debería cambiar nada de lo que ya está bien.
5. **Explicar a Eduardo en pocas líneas** qué hará solo y cuándo. Recuérdale que su móvil, si tiene cambios propios
   sin subir, le preguntará antes de coger los datos nuevos.

**Alternativa si deportesweb no deja entrar sin navegador:** el Ayuntamiento publica cada miércoles un CSV abierto
con todos los partidos y clasificaciones de las competiciones municipales (datos.madrid.es, conjunto
«211549-0-juegos-deportivos-actual», licencia CC BY 4.0). Llega con días de retraso, pero no necesita nada más.
