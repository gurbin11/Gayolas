
/* =====================================================================
   10c. MANUAL DE USUARIO (Ajustes › Manual de usuario): el mismo texto que el documento
   «Manual de usuario · App de Gayolas», por secciones plegables. Va dentro de la app, así que
   también se puede leer sin conexión.
   ===================================================================== */
const MANUAL = [
  ["Instalar la app y moverse por ella", `
    <p>La app de Gayolas se instala desde <b>gurbin11.github.io/Gayolas/app.html</b>, sin pasar por ninguna tienda de aplicaciones. Una vez instalada se abre a pantalla completa, con el escudo como icono, y funciona también sin conexión.</p>
    <p><b>Android (con Chrome)</b></p>
    <ol><li>Abre el enlace en Chrome. Si se abre dentro de WhatsApp, pulsa ⋮ › Abrir en Chrome.</li>
      <li>Pulsa ⋮ › Instalar aplicación. Si solo aparece Añadir a pantalla de inicio, púlsalo y elige Instalar.</li>
      <li>Confirma con Instalar.</li></ol>
    <p><b>iPhone (con Safari)</b></p>
    <ol><li>Abre el enlace en Safari.</li>
      <li>Pulsa el botón Compartir (el cuadrado con la flecha hacia arriba).</li>
      <li>Pulsa Añadir a pantalla de inicio y después Añadir.</li></ol>
    <p><b>Cómo moverse</b></p>
    <p>La barra de abajo tiene cinco secciones:</p>
    <table><thead><tr><th>Sección</th><th>Para qué sirve</th></tr></thead><tbody>
      <tr><td>Inicio</td><td>Próximo partido, resumen de la clasificación y de la temporada</td></tr>
      <tr><td>Clasificación</td><td>Tabla completa de la liga de Gayolas (Domingo Mañana 1)</td></tr>
      <tr><td>Partidos</td><td>Calendario, todos los partidos de la liga y vista cruzada</td></tr>
      <tr><td>Equipo</td><td>Destacados y estadísticas de cada jugador</td></tr>
      <tr><td>Otros grupos</td><td>Los demás grupos de la Liga Municipal Chamartín</td></tr></tbody></table>
    <p>Arriba están las dos ligas, Chamartín y Federación, una al lado de la otra: la que se ve va resaltada y con un toque en la otra se cambia. La Federación tiene su propio Inicio, Clasificación, Partidos y Equipo. La rueda abre los Ajustes; en el móvil de quien edita, un punto rojo avisa de que hay cambios sin publicar en GitHub. La flecha ← vuelve atrás, igual que el botón atrás del móvil, que también cierra las ventanas abiertas.</p>`],
  ["Avisos en el móvil", `
    <p>La app puede avisarte con una notificación, aunque esté cerrada, cuando la web del Ayuntamiento o la de la Federación publican algo nuevo. Cada uno elige en su móvil qué avisos quiere, en <b>Ajustes › Avisos</b>.</p>
    <table><thead><tr><th>Aviso</th><th>Cuándo llega</th></tr></thead><tbody>
      <tr><td>Resultados de la liga</td><td>Cuando se publican los de una jornada de Gayolas (salen todos a la vez). Sale el de Gayolas primero.</td></tr>
      <tr><td>Cambios en el próximo partido</td><td>Si cambian el día, la hora o el campo del partido de Gayolas de la próxima jornada, o se aplaza.</td></tr>
      <tr><td>Resultado del Chamberí</td><td>Cuando se actualiza el resultado de su partido.</td></tr>
      <tr><td>Horario del Chamberí</td><td>Cuando se publican o cambian el día, la hora o el pabellón de uno de sus partidos.</td></tr>
      <tr><td>Todos los resultados (Federación)</td><td>Uno por partido, cuando se actualiza su resultado.</td></tr></tbody></table>
    <p><b>Activarlos.</b> Marca los que quieras y toca Activar avisos; el móvil pedirá permiso para enviar notificaciones. Después, al tocar un tipo se quita o se pone y se guarda solo. Con Enviar uno de prueba llega un ejemplo de cada liga elegida.</p>
    <p><b>Cómo se distinguen.</b> Los de la liga de Gayolas llevan solo el icono de la app; los de la Federación llevan además el escudo del Chamberí a la derecha. El título también lo dice: «Liga Chamartín» o «Gayolas», y «FS Chamberí» o «Federación».</p>
    <p><b>iPhone.</b> Solo funcionan con la app en la pantalla de inicio (Safari › Compartir › Añadir a pantalla de inicio) y abierta desde su icono.</p>
    <p>Al tocar un aviso se abre la app en su liga. Pueden tardar un poco: GitHub consulta las webs cada hora (cada 10 minutos los días de partido de la Federación). Un resultado de la Federación que aparece mientras se juega no se avisa hasta que el partido ha acabado.</p>`],
  ["Inicio", `
    <p>Inicio reúne en una pantalla el próximo partido de Gayolas, un resumen de la clasificación y cómo va la temporada.</p>
    <p><b>Tarjeta del próximo partido.</b> Muestra el rival, la jornada, si se juega en casa o fuera, el día, la hora, el campo y las bajas que hay. Si hay previsión, añade el icono del tiempo y la temperatura para la franja del partido (desde 3 horas antes hasta el final). Al tocar la tarjeta se abre la convocatoria, con el partido de FS Chamberí de ese fin de semana y el botón Ver jornada. Si el partido ya se jugó, se abre su detalle.</p>
    <p><b>Escudo de FS Chamberí.</b> El escudo pequeño de la tarjeta lleva un borde que indica si su próximo partido coincide con el de Gayolas:</p>
    <table><thead><tr><th>Borde</th><th>Significado</th></tr></thead><tbody>
      <tr><td><span class="man-etq"><span class="man-color man-color--verde"></span>Verde</span></td><td>Los dos partidos son en días distintos</td></tr>
      <tr><td><span class="man-etq"><span class="man-color man-color--amarillo"></span>Amarillo</span></td><td>Son el mismo día</td></tr>
      <tr><td><span class="man-etq"><span class="man-color man-color--rojo"></span>Rojo</span></td><td>Son el mismo día y las horas se pisan: Chamberí empieza hasta 2 horas después que Gayolas, o Gayolas hasta 3 horas después que Chamberí</td></tr>
      <tr><td><span class="man-etq"><span class="man-color man-color--gris"></span>Gris</span></td><td>La federación aún no ha publicado el día y la hora del partido de Chamberí</td></tr></tbody></table>
    <p><b>Resultados de jornada pendientes de actualización.</b> Cuando acaba el último partido de una jornada de Gayolas y falta algún resultado, aparece arriba en Inicio un aviso con la jornada y cuántos resultados faltan. Sigue ahí hasta que llegan (la web del Ayuntamiento suele publicarlos el lunes o el martes). Al tocarlo se abre esa jornada; en modo edición, para ponerlos a mano. Los otros grupos no salen en Inicio: cada uno muestra su propio aviso arriba, al entrar en él desde Otros grupos.</p>
    <p><b>Clasificación resumida.</b> Los dos primeros y Gayolas, con partidos jugados y puntos. Ver toda abre la clasificación completa.</p>
    <p><b>Temporada.</b> Una tira con todas las jornadas, por vueltas, coloreada con el resultado de Gayolas: verde victoria, amarillo empate, rojo derrota y azul la próxima. Un punto marca una jornada con algún partido aplazado. Al tocar una jornada se ven todos sus partidos.</p>`],
  ["Clasificación", `
    <p>Clasificación muestra la tabla completa de la liga de Gayolas, con Gayolas resaltado y los dos primeros marcados por encima de una raya.</p>
    <table><thead><tr><th>Columna</th><th>Qué indica</th></tr></thead><tbody>
      <tr><td>Pos</td><td>Posición</td></tr>
      <tr><td>PJ, PG, PE, PP</td><td>Partidos jugados, ganados, empatados y perdidos</td></tr>
      <tr><td>GF, GC, DG</td><td>Goles a favor, en contra y diferencia</td></tr>
      <tr><td>Pts</td><td>Puntos (un asterisco indica que incluyen un ajuste por sanción)</td></tr>
      <tr><td>Últimos 5</td><td>Resultado de los cinco últimos partidos (V, E o D)</td></tr></tbody></table>
    <ul><li>Un reloj con un número indica los partidos que ese equipo tiene pendientes de jugar o de resultado.</li>
      <li>El desplegable de arriba enseña la clasificación tal como estaba tras cualquier jornada ya jugada. Actual vuelve a la de hoy.</li>
      <li>Al tocar un equipo se abre su ficha: su puesto, sus puntos, victorias, empates, derrotas y goles, y sus partidos en dos pantallas, primera y segunda vuelta (con los botones o deslizando de lado). Atrás vuelve a la clasificación.</li>
      <li>En la Federación, la ficha tiene además Jugadores: una línea por jugador con sus partidos jugados, titularidades (Tit), goles, amarillas y expulsiones, sacados de las actas. Sale ordenada por goles; al tocar la cabecera de una columna se ordena por ella y, otra vez, al revés.</li>
      <li>Pasa lo mismo en cualquier sitio donde salga el nombre de un equipo: en las jornadas, en Liga, en las filas de primera y segunda vuelta, en las cabeceras de la Vista cruzada, en el detalle y la convocatoria de un partido, en el bloque de FS Chamberí, en las actas y dentro de otra ficha. La ficha se abre encima, sin cambiar de pestaña, y atrás vuelve a donde se estaba. En la ficha, tocar una fila abre el partido (la convocatoria, el detalle o el acta) y tocar un rival abre su ficha encima. El botón Partidos de arriba lleva a Partidos › Liga con ese equipo filtrado, para usar los filtros. Los cuadros de victorias, empates y derrotas van en verde, amarillo y rojo. Abajo, la casa cierra todas las fichas y pantallas que se hayan ido abriendo una encima de otra y vuelve a Inicio. Para abrir un partido desde una tarjeta o una fila, toca fuera de los nombres: el resultado, la hora o la fecha.</li>
      <li>Todo lo que se puede tocar así (los nombres de los equipos y los pabellones) lleva un subrayado fino de puntos. En las filas de primera y segunda vuelta, algunos equipos de nombre largo salen abreviados (C. Spínola, Fusión S. Fdo.…); al tocarlos se ve su nombre entero en su ficha.</li>
      <li>Cómo llegar: al tocar un pabellón (en la tarjeta del próximo partido de Inicio, en la convocatoria, en el detalle de un partido, en el bloque de FS Chamberí o en un acta) se abre Google Maps con su dirección. En la tarjeta de Inicio, tocar el pabellón abre el mapa y tocar el resto de la tarjeta sigue abriendo el partido.</li>
      <li>Debajo de la tabla se explican los desempates y, si los hay, los equipos eliminados por incomparecencias.</li></ul>`],
  ["Partidos", `
    <p>Partidos se abre siempre en el Calendario y tiene tres pestañas: Calendario, Liga y Vista cruzada.</p>
    <p><b>Calendario.</b> Un recuadro por cada domingo de la temporada, coloreado con el resultado de Gayolas y con el campo del partido. Desc. indica que ese domingo no hay jornada. Los aplazados aparecen en su nueva fecha. Al tocar un recuadro se abre esa jornada con todos sus partidos; con las flechas de arriba a la derecha se pasa a la anterior o a la siguiente.</p>
    <p><b>Liga.</b> Todos los partidos, jornada a jornada; se abre en la próxima jornada. Arriba están los filtros:</p>
    <ul><li>Escudo de Gayolas: solo los partidos de Gayolas, en dos pantallas sin scroll, primera y segunda vuelta. Se pasa de una a otra con los botones 1ª vuelta y 2ª vuelta o deslizando el dedo de lado, y se abre en la vuelta del próximo partido, que va resaltado. Cada fila lleva la jornada, la fecha, si es en casa o fuera, el rival, el campo y el resultado (primero los goles de Gayolas, en verde, amarillo o rojo) o la hora; los partidos por jugar avisan de las bajas. Al tocar una fila se abre la convocatoria o el detalle.</li>
      <li>Equipos: los partidos de uno o varios equipos. Con un solo equipo se ven igual que los de Gayolas, por vueltas y con su resumen de victorias, empates y derrotas.</li>
      <li>Los tres iconos de la derecha: todos los partidos, solo los jugados o solo los pendientes.</li>
      <li>La flecha circular quita todos los filtros.</li></ul>
    <p>En modo edición, cada jornada tiene un botón Editar para poner resultados directamente en la lista.</p>
    <p><b>Vista cruzada.</b> Una tabla con los locales en las filas y los visitantes en las columnas. Cada casilla tiene el resultado o, si no se ha jugado, la jornada. Pte. indica que falta el resultado, Apl. que está aplazado e INC una incomparecencia. Las filas y columnas de Gayolas van resaltadas.</p>`],
  ["Partidos de Gayolas: convocatoria y detalle", `
    <p>Cada partido de Gayolas tiene su convocatoria mientras está por jugar y su detalle una vez jugado. Se abren desde la tarjeta de Inicio, desde Liga con el escudo de Gayolas o desde la jornada.</p>
    <p><b>Convocatoria (partidos por jugar)</b></p>
    <ul><li>Arriba: jornada, día, hora, campo, marcador y la previsión del tiempo cuando ya la hay.</li>
      <li>Tres listas, con el dorsal de cada jugador: Convocados, Bajas (con el motivo: Lesión, Viaje, Sanción u Otro, y una nota) y Sin respuesta.</li>
      <li>Recuadro de FS Chamberí: su partido de ese fin de semana, con fecha y hora, rival y pabellón. El borde sigue los mismos colores que en Inicio. Si la Federación no tiene jornada ese fin de semana, pone No juega ese fin de semana.</li>
      <li>Editar: para marcar a cada jugador. Si no estás en modo edición, pide la contraseña.</li>
      <li>Copiar: copia un texto listo para pegar en WhatsApp, con jornada, día, hora, campo y la lista de convocados.</li>
      <li>Calendario: guarda el partido en el calendario del móvil, con la hora, el pabellón y su dirección, y un aviso dos horas antes. En el iPhone se abre para añadirlo; en Android se descarga y, al abrirlo, se elige el calendario. Si el partido cambia, se puede volver a añadir y se actualiza el mismo evento (en la mayoría de calendarios). Solo sale en partidos por jugar con la hora ya fijada.</li>
      <li>Ver jornada: todos los partidos de esa jornada.</li></ul>
    <p><b>Detalle (partidos jugados)</b></p>
    <ul><li>Marcador, con el resultado (Victoria, Empate o Derrota) y el descanso. Debajo, los goles por partes: cómo iba el marcador tras cada uno, quién lo marcó y, debajo, la asistencia. Los del rival salen en gris y los goles en propia puerta, con el balón rojo. Si los goles apuntados no cuadran con el resultado, sale un aviso.</li>
      <li>Árbitro, quién pagó las cañas, expulsiones y quiénes jugaron.</li>
      <li>Destacados del partido: El crack, El dandy, Vaya día y El duro.</li>
      <li>Crónica, si se ha escrito.</li></ul>
    <p>En modo edición, Editar permite cambiar todo lo anterior, además del resultado, la fecha, el campo y el marcador al descanso. Quiénes jugaron se rellena al principio con los convocados.</p>
    <p><b>Apuntar los goles.</b> En Editar, los goles salen solos del resultado, uno por línea:</p>
    <ul><li>Al tocar un gol se elige quién marcó, quién dio la asistencia y, si se quiere, el minuto. Tocar otra vez un nombre lo quita. Siguiente pasa al siguiente gol de Gayolas.</li>
      <li>Para cambiar el orden, se mantienen pulsadas las dos rayas de la izquierda hasta que la línea se levanta y se arrastra. El marcador se recalcula solo. Si se desliza sin esperar, se mueve la pantalla.</li>
      <li>Poner el descanso añade una línea más, que también se arrastra: los goles de encima son de la 1ª parte y los de debajo, de la 2ª.</li>
      <li>Si el resultado cambia, se añaden los goles que falten; si sobra alguno con goleador, se avisa para quitarlo.</li></ul>`],
  ["Equipo", `
    <p>Equipo tiene dos pestañas, Destacados y Jugadores, y todo sale de lo apuntado en el detalle de cada partido.</p>
    <p><b>Destacados.</b> Una tarjeta por estadística con los cuatro primeros (los empatados comparten puesto) y el resto debajo: partidos jugados, ganados y perdidos, cañas pagadas, goles, asistencias, expulsiones, El crack, El dandy, Vaya día y El duro.</p>
    <p><b>Jugadores.</b> Una tabla con el dorsal y el nombre de cada jugador. Los botones de arriba cambian entre dos bloques:</p>
    <table><thead><tr><th>Bloque</th><th>Columnas</th></tr></thead><tbody>
      <tr><td>Partidos</td><td>Partidos jugados, ganados, % ganados, perdidos, % perdidos y cañas</td></tr>
      <tr><td>Actuación individual</td><td>Goles, asistencias, expulsiones, El crack, El dandy, Vaya día y El duro</td></tr></tbody></table>
    <ul><li>Para ordenar, toca la cabecera de una columna; tocándola otra vez, se ordena al revés.</li>
      <li>Los jugadores inactivos van al final, en gris.</li>
      <li>Al tocar un jugador se abre su ficha: sus estadísticas y, partido a partido, si jugó, sus goles, asistencias, cañas, expulsiones, destacados y bajas.</li>
      <li>En modo edición, el botón + Jugador añade jugadores, y desde la ficha se cambia el nombre, el dorsal (0 a 99, sin repetir entre los activos) o si está activo.</li></ul>`],
  ["Federación", `
    <p>La app tiene dos ligas. Con un toque en <b>Federación</b>, arriba, se cambia a la Federación (Tercera División FS, Grupo 4, de la Real Federación de Fútbol de Madrid), donde el equipo resaltado es FS Chamberí. Con un toque en <b>Chamartín</b> se vuelve a la liga municipal.</p>
    <p>En la Federación, la barra de abajo tiene Inicio, Clasificación, Partidos y Equipo:</p>
    <ul><li>Inicio: el próximo partido de FS Chamberí en una tarjeta de parqué, con el rival, el día, la hora y el pabellón. El escudo de Gayolas lleva el borde de colores (verde, amarillo, rojo o gris) según coincida con el próximo partido de Gayolas. Debajo, la clasificación resumida y la temporada, con los resultados de Chamberí.</li>
      <li>Clasificación: la tabla completa, con FS Chamberí resaltado. Aquí no se resaltan los dos primeros.</li>
      <li>Partidos: Calendario, Liga y Vista cruzada, como en la liga municipal. En el calendario, cada jornada aparece en su domingo, coloreada con el resultado de Chamberí y con el día y la hora de su partido (S 19:00 es sábado a las 19:00; L, M, X, J, V, S, D). En Liga, cada partido tiene su día, su hora y su pabellón, o Día y hora por confirmar; el escudo de Chamberí deja solo sus partidos, en dos pantallas (primera y segunda vuelta), con el día de la semana de cada partido o el fin de semana si aún no se sabe.</li>
      <li>Al tocar un partido jugado se abre su acta: los goles con minuto, jugador y cómo iba el marcador; las tarjetas; las alineaciones de los dos equipos (titulares, suplentes y quién no jugó, con capitán y portero); los entrenadores y los árbitros. Abajo hay un enlace al acta en la web de la federación.</li>
      <li>Equipo (con el escudo de Chamberí): las estadísticas de cada jugador de FS Chamberí, sacadas de las actas: partidos jugados, ganados y perdidos, goles, titularidades, expulsiones y amarillas. Se ordena tocando la cabecera de cada columna.</li></ul>
    <p>Los datos se actualizan solos desde la web de la federación (ver Cómo se actualizan los datos).</p>`],
  ["Otros grupos", `
    <p>Otros grupos tiene los demás grupos de la Liga Municipal Chamartín: Sábado Mañana 1, Sábado Mañana 2, Sábado Tarde y Domingo Mañana 2. Para cambiar de grupo, toca su nombre en la barra de arriba (el que lleva ▾).</p>
    <p>Dentro de Otros grupos, la barra de abajo muestra las secciones del grupo: Clasificación, Calendario, Partidos y Vista cruzada. En su clasificación se resaltan los dos primeros, y su calendario se colorea según la jornada: jugada, con algún resultado pendiente o próxima. Si una jornada ya transcurrida tiene resultados sin actualizar, arriba aparece un aviso que lleva a esa jornada. Para salir y volver al menú principal, toca ← arriba a la izquierda o el botón atrás del móvil.</p>`],
  ["Modo edición y Ajustes", `
    <p>Cualquiera puede consultar la app. Para cambiar datos hay que entrar en modo edición con la contraseña de edición, que da el capitán.</p>
    <p><b>Modo edición.</b> La primera vez se entra desde Ajustes › Modo edición, con la contraseña. Si se deja marcado Recordar en este móvil, arriba queda un lápiz: con un toque se entra y con otro se sale. Con el modo edición activado, el lápiz va sobre un círculo amarillo. Quien no tiene la contraseña no ve el lápiz.</p>
    <p><b>Ajustes para todos</b></p>
    <table><thead><tr><th>Opción</th><th>Qué hace</th></tr></thead><tbody>
      <tr><td>Instalar la app</td><td>Instala la app en el móvil (sale solo cuando Chrome lo permite)</td></tr>
      <tr><td>Avisos</td><td>Elegir qué avisos llegan a este móvil</td></tr>
      <tr><td>Manual de usuario</td><td>Este manual</td></tr>
      <tr><td>Modo edición</td><td>Entrar con la contraseña. Si ya está recordada, no sale: se usa el lápiz de arriba</td></tr>
      <tr><td>Olvidar la contraseña</td><td>Deja de recordarla en este móvil y quita el lápiz (sale solo si está recordada)</td></tr></tbody></table>
    <p><b>Ajustes en modo edición</b></p>
    <table><thead><tr><th>Opción</th><th>Qué hace</th></tr></thead><tbody>
      <tr><td>Publicar en GitHub</td><td>Sube los datos de este móvil a la web común. Sale resaltado cuando tienes cambios sin publicar, y la rueda de arriba lleva un punto rojo hasta que los subas</td></tr>
      <tr><td>Equipos</td><td>Nombre y abreviatura de cada equipo, por grupos</td></tr>
      <tr><td>Campos</td><td>Añadir o editar campos y su abreviatura</td></tr>
      <tr><td>Ajustes de puntos</td><td>Sanciones o puntos extra de un equipo</td></tr>
      <tr><td>Cambiar contraseña</td><td>Pide la actual y la nueva (10 caracteres o más). Vale en todos los móviles cuando se publica en GitHub; entonces la de antes deja de servir y quien la tuviera recordada tendrá que escribir la nueva</td></tr></tbody></table>
    <p><b>Ajustes › Avanzado</b> (en modo edición; se despliega al tocarlo)</p>
    <table><thead><tr><th>Opción</th><th>Qué hace</th></tr></thead><tbody>
      <tr><td>Actualizar desde la web</td><td>Resultados, fechas, aplazados y campos desde la página de encuentros guardada. Es de reserva: GitHub ya lo hace solo cada hora</td></tr>
      <tr><td>Exportar datos</td><td>Copia de seguridad: compartir, descargar o copiar todos los datos</td></tr>
      <tr><td>Importar datos</td><td>Recupera una copia, desde un archivo .json o pegando los datos. Si la copia es más antigua que lo publicado, los resultados, horarios y campos se cogen de lo publicado. Queda como cambios sin publicar</td></tr>
      <tr><td>Descartar mis cambios</td><td>Borra lo cambiado en este móvil que no esté publicado y vuelve a los datos publicados</td></tr></tbody></table>`],
  ["Cómo se actualizan los datos", `
    <p>Cada móvil guarda sus datos, y la versión común está publicada en GitHub: al abrir la app, si la publicada es más nueva, se carga sola. Si el móvil tiene cambios propios sin publicar, se juntan sin perder nada: los resultados, horarios y campos se cogen de la publicada (vienen de la web) y lo demás (goles, asistencias y convocatorias de Gayolas, jugadores…) se queda como está en el móvil. Un resultado puesto a mano se mantiene hasta que la web del Ayuntamiento publique el suyo, que es el que vale.</p>
    <p><b>Liga municipal (Gayolas y los otros grupos).</b> Se actualiza sola desde la web de Deportes del Ayuntamiento, con otra tarea automática en GitHub:</p>
    <table><thead><tr><th>Días</th><th>Cuándo consulta la web del Ayuntamiento</th></tr></thead><tbody>
      <tr><td>Todos los días</td><td>Cada hora, de 6:00 a 23:59</td></tr></tbody></table>
    <p>Cada vez compara resultados, fechas y horas, campos, aplazados, incomparecencias y descansos, y solo guarda algo si ha cambiado. Lo propio de Gayolas (goles, asistencias, convocatorias, cañas, crónicas…) no lo toca. Los móviles lo cogen al abrir la app, también el que tenga cambios propios sin publicar (se juntan, como se explica arriba). Si hace falta, se puede seguir haciendo a mano en modo edición: Ajustes › Avanzado › Actualizar desde la web con la página de encuentros guardada, o los resultados en Partidos › Liga, y después Ajustes › Publicar en GitHub.</p>
    <p><b>Federación.</b> Se actualiza sola desde la web de la Real Federación de Fútbol de Madrid, con una tarea automática en GitHub:</p>
    <table><thead><tr><th>Días</th><th>Cuándo consulta la federación</th></tr></thead><tbody>
      <tr><td>Días con algún partido de la Federación con hora</td><td>Cada 10 minutos, de 9:00 a 23:59</td></tr>
      <tr><td>Resto de días</td><td>Cada hora, de 7:00 a 23:00</td></tr></tbody></table>
    <p>Cada vez compara, partido a partido, el día y la hora, el pabellón y el resultado, y baja el acta de los partidos ya jugados que aún no tenía. Si algo ha cambiado, lo guarda y la web se vuelve a publicar en unos minutos. Si no, no hace nada. Los móviles cogen la Federación nueva al abrir la app, aunque tengan cambios propios en lo demás. Lo que se cambie a mano en la Federación se sustituye por lo que diga la federación.</p>
    <p><b>Publicar en GitHub.</b> La primera vez pide un token de GitHub, que se guarda solo en ese móvil. Si en GitHub hay datos más nuevos que los del móvil (por ejemplo, de la actualización automática), se juntan con los del móvil antes de publicar, igual que al abrir la app.</p>`],
  ["Problemas habituales", `
    <table><thead><tr><th>Problema</th><th>Solución</th></tr></thead><tbody>
      <tr><td>En Android no aparece Instalar aplicación</td><td>Comprueba que estás en Chrome y no dentro de WhatsApp. Recarga la página, espera unos segundos y vuelve a abrir el menú ⋮</td></tr>
      <tr><td>En iPhone no aparece Añadir a pantalla de inicio</td><td>Abre el enlace en Safari, no dentro de WhatsApp</td></tr>
      <tr><td>No se ven los últimos resultados</td><td>Cierra la app del todo y vuelve a abrirla con conexión. Si tu móvil tiene cambios sin publicar, se juntan con los nuevos sin perder nada</td></tr>
      <tr><td>Sin cobertura la app enseña datos antiguos</td><td>Es lo esperado: sin conexión abre la última versión guardada en el móvil</td></tr>
      <tr><td>No aparece el botón Editar</td><td>Hay que entrar en modo edición: con el lápiz de arriba o, si no sale, en Ajustes › Modo edición con la contraseña</td></tr>
      <tr><td>Un partido de Federación pone Día y hora por confirmar</td><td>La federación aún no lo ha publicado; se rellenará solo cuando lo haga</td></tr>
      <tr><td>Al publicar en GitHub avisa de una versión más nueva de la app</td><td>La app se ha mejorado desde que la abriste. Ciérrala del todo, vuelve a abrirla y publica después; tus cambios se conservan</td></tr>
      <tr><td>El icono no ha cambiado tras una actualización</td><td>Android tarda uno o dos días en cambiarlo; para verlo ya, desinstala la app y vuelve a instalarla</td></tr></tbody></table>`],
];
/** Ajustes › Manual de usuario: una sección plegable por tema (se abre la primera). */
function abrirManual() {
  abrirOverlay({
    tipo: "full", titulo: "Manual de usuario",
    contenido: () => `<div class="manual"><p class="nota">Toca un apartado para abrirlo o cerrarlo.</p>
      ${MANUAL.map(([titulo, html], i) => `<details class="manual__sec" ${i === 0 ? "open" : ""}><summary>${esc(titulo)}${ic("down", "manual__chev")}</summary><div class="manual__txt">${html}</div></details>`).join("")}</div>`,
  });
}
