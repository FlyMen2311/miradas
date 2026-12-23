# Spec 003: Visibilidad y cercanía

**Rama**: `003-visibilidad-cercania` · **Fecha**: 2026-12-22

Estado: aprobada por el propietario el 2026-12-22.

Cambio del 2026-12-23, pendiente de aprobación del propietario: seguir visible en Android al cerrar la app, y gastar menos
batería al estar quieto (historia 1, puntos 10 a 13; FR-020 y FR-021; SC-010).

**Objetivo**: que una persona se haga visible un rato, cuando ella quiera, y vea en «Cerca» a quienes han estado en el
mismo sitio que ella y encajan con lo que busca. Es la base de las miradas (004). Nunca dice dónde está nadie.

## Clarifications

### Session 2026-12-22

- Q: ¿La visibilidad sigue con el móvil bloqueado? → A: Sí, hasta que acabe el tiempo elegido, con un indicador siempre a
  la vista.
- Q: ¿Cuándo aparece alguien en «Cerca» y cuánto sigue? → A: Al completar el rato juntos; sigue 24 horas.
- Q: ¿Qué parte de bloquear y denunciar entra en la 003? → A: Bloquear completo, y denunciar con un motivo que queda
  guardado; revisar denuncias y suspender cuentas, en la 007.
- Q: Si alguien bloqueado o denunciado borra su cuenta y vuelve con el mismo correo, ¿siguen valiendo el bloqueo y la
  denuncia? → A: Sí, 1 año desde que la borra; solo se guardan una huella cifrada, el bloqueo y la denuncia.
- Q: Si me voy del sitio donde me hice visible, ¿sigo visible? → A: No: a unos 300 metros quedo oculto, salvo que al
  activarlo marque «Voy de viaje». El punto de partida se guarda solo en el móvil.
- Q: ¿Puedo quitar de «Cerca» a alguien sin bloquearlo? → A: Sí, «Quitar»: solo desaparece para mí, se puede deshacer y
  puede volver a salir si coincidimos otra vez pasadas 24 horas.
- Q: Al ocultarme, ¿desaparezco del «Cerca» de quien ya me tiene? → A: No, sigo hasta que pasen las 24 horas y la app lo
  dice. Un botón aparte, «Desaparecer de Cerca», borra todas mis coincidencias al momento, para mí y para los demás.

### Session 2026-12-23

- Q: ¿Sigo visible si cierro la app? → A: En Android, sí, hasta que acabe el tiempo elegido, con la notificación siempre a la
  vista y un botón para ocultarse en ella. En iPhone no se puede: la app lo explica.

## Historias de usuario

### 1. Hacerme visible un rato (P1)

Estoy en un café y quiero que alguien que esté aquí pueda encontrarme. Lo activo, elijo cuánto y me olvido.

**Por qué primero**: sin personas visibles no hay coincidencias, y es donde se juega la seguridad.

**Prueba independiente**: activarlo, ver la cuenta atrás, ocultarse y comprobar que caduca solo.

1. **Dado** el registro completo, **cuando** abro la app, **entonces** estoy oculto y la acción principal es «Hacerme
   visible».
2. **Dado** que toco «Hacerme visible», **cuando** elijo 30 minutos, 1 hora o 2 horas, **entonces** paso a estar visible
   y veo cuánto queda.
3. **Dado** que nunca he dado permiso de ubicación, **cuando** toco «Hacerme visible», **entonces** antes del aviso del
   sistema leo para qué se usa, que nadie ve dónde estoy y cuándo se borra.
4. **Dado** que estoy visible, **cuando** toco «Ocultarme», a un toque desde cualquier pantalla con la sesión abierta,
   **entonces** dejo de estarlo al momento, sin confirmación.
5. **Dado** que se acaba el tiempo, **cuando** nadie hace nada, **entonces** quedo oculto solo, aunque el móvil esté
   apagado o sin conexión.
6. **Dado** que niego el permiso o el móvil tiene la ubicación apagada, **cuando** intento hacerme visible, **entonces**
   sigo oculto y leo cómo arreglarlo, con un botón a los ajustes.
7. **Dado** el registro sin terminar, **cuando** entro, **entonces** no puedo hacerme visible.
8. **Dado** que me hice visible sin marcar «Voy de viaje», **cuando** me alejo unos 300 metros, **entonces** quedo oculto
   solo, y al abrir la app leo por qué y puedo volver a activarlo.
9. **Dado** que marqué «Voy de viaje», **cuando** me muevo, **entonces** sigo visible hasta que acabe el tiempo.
10. **Dado** un Android y que estoy visible, **cuando** quito Miradas de las apps recientes, **entonces** sigo visible hasta
    que acabe el tiempo, y la notificación sigue a la vista y dice hasta qué hora.
11. **Dado** un Android y que estoy visible, **cuando** toco «Ocultarme» en la notificación, **entonces** quedo oculto sin
    abrir la app, también si la había cerrado.
12. **Dado** un iPhone, **cuando** me hago visible, **entonces** leo que, si cierro la app del todo, dejo de estarlo.
13. **Dado** que llevo un rato quieto, **entonces** el móvil mira dónde está con menos frecuencia, y vuelve a la normal
    cuando me muevo, sin que yo haga nada.

### 2. Coincidir con alguien (P1)

Paso un rato en el mismo sitio que otra persona visible y encajamos. La app lo reconoce sin que hagamos nada.

**Por qué ahora**: es lo que distingue a Miradas de una lista de gente cercana.

**Prueba independiente**: con posiciones de prueba, dos personas compatibles que pasan un rato juntas coinciden; y no lo
hacen si solo se cruzan, si una está oculta o si no encajan.

1. **Dadas** dos personas visibles que encajan, **cuando** pasan al menos 5 minutos a la vez en el mismo sitio,
   **entonces** hay una coincidencia, y cada una aparece en «Cerca» de la otra.
2. **Dadas** dos personas que solo se cruzan por la calle, **cuando** se separan antes de ese rato, **entonces** no hay
   coincidencia y ninguna sabe de la otra.
3. **Dadas** dos personas juntas, **cuando** una de las dos no busca lo que es la otra, o su edad queda fuera de lo que la
   otra pidió, **entonces** no hay coincidencia para ninguna.
4. **Dado** que una de las dos se oculta o se le acaba el tiempo antes de completar el rato, **entonces** no hay
   coincidencia.
5. **Dado** un móvil que envía posiciones imposibles (salta de ciudad en un minuto) o que el sistema marca como
   simuladas, **entonces** no produce coincidencias.
6. **Dado** que estoy visible y bloqueo el móvil o cambio de app, **cuando** sigo en el sitio, **entonces** sigo visible
   hasta que acabe el tiempo, y veo fuera de la app un indicador de que lo estoy.

### 3. Ver quién está o ha estado cerca (P1)

Abro «Cerca» y veo, de una en una, a las personas con las que he coincidido.

**Por qué ahora**: es lo que la persona obtiene por hacerse visible.

**Prueba independiente**: con coincidencias de prueba, ver las tarjetas; sin ellas, ver el estado vacío.

1. **Dado** que he coincidido con alguien, **cuando** abro «Cerca», **entonces** veo su foto, su nombre y su edad en años,
   y nada más: ni distancia, ni sitio, ni hora, ni si está ahora mismo.
2. **Dado** que no he coincidido con nadie, **cuando** abro «Cerca», **entonces** leo qué hace falta para coincidir y, si
   estoy oculto, puedo hacerme visible desde ahí.
3. **Dada** una coincidencia, **cuando** se completa el rato juntos, **entonces** aparece en «Cerca» de los dos, sigue ahí
   24 horas aunque nos separemos o nos ocultemos, y después desaparece para los dos.
4. **Dado** que la otra persona borra su cuenta o cambia lo que busca y ya no encajamos, **cuando** abro «Cerca»,
   **entonces** ya no está, sin ninguna explicación.
5. **Dado** el lector de pantalla o «reducir movimiento», **cuando** uso «Cerca», **entonces** paso de una persona a otra
   igual de bien, sin depender del gesto ni del efecto de profundidad.

### 4. Dejar de ver a alguien (P1)

Aparece mi jefa, mi expareja o alguien que me incomoda. No quiero verle ni que me vea.

**Por qué ahora**: el principio II exige bloquear y denunciar en cada pantalla donde aparezca otra persona, y «Cerca» es
la primera.

**Prueba independiente**: bloquear a alguien y comprobar que ninguno vuelve a ver al otro aunque coincidan de nuevo;
denunciar y comprobar que queda guardado con su motivo.

1. **Dada** una persona en «Cerca», **cuando** la bloqueo, **entonces** desaparece al momento para los dos, no vuelve a
   aparecer nunca y no se le avisa.
2. **Dada** una persona en «Cerca», **cuando** la denuncio, elijo un motivo y, si quiero, añado un texto, **entonces** la
   denuncia queda guardada, la persona queda bloqueada, no se le avisa y leo que se ha recibido.
3. **Dado** que no hay conexión, **cuando** bloqueo o denuncio, **entonces** leo que no se ha podido y puedo reintentarlo,
   sin perder lo escrito.
4. **Dado** que alguien a quien bloqueé borra su cuenta y se registra otra vez con el mismo correo antes de 1 año,
   **cuando** volvemos a coincidir, **entonces** ninguno ve al otro.

5. **Dada** una persona en «Cerca» que no me interesa, **cuando** toco «Quitar», **entonces** desaparece solo de mi
   «Cerca», puedo deshacerlo en el momento, y ella sigue viéndome igual y no se entera.
6. **Dado** que quité a alguien, **cuando** coincidimos otra vez antes de 24 horas, **entonces** no me vuelve a salir;
   pasadas 24 horas desde que lo quité, una coincidencia nueva sí lo muestra.
7. **Dado** que me oculto, **cuando** hay personas que ya me tienen en «Cerca», **entonces** leo que me seguirán viendo
   hasta que pasen las 24 horas, con el botón «Desaparecer de Cerca» a mano.
8. **Dado** que toco «Desaparecer de Cerca» y lo confirmo, **entonces** quedo oculto y se borran todas mis coincidencias,
   para mí y para los demás, sin avisar a nadie.

## Casos límite

- Edificios altos o interiores: si la posición es demasiado imprecisa, no cuenta para coincidir. Mejor perder una
  coincidencia que inventarla.
- Mucha gente a la vez (un concierto): «Cerca» sigue siendo usable y va mostrando a la gente por tandas.
- Sin conexión: la app no puede hacer visible a nadie; si se pierde estando visible, no cuenta el rato sin conexión y el
  tiempo sigue corriendo. Ocultarse sin conexión deja de enviar al momento en el móvil, y la app dice que el servidor lo
  aplicará al volver la conexión o al acabar el tiempo.
- Dos móviles con la misma cuenta: solo el último que se hace visible envía posición.
- Reiniciar el móvil o forzar la detención desde los ajustes: deja de ser visible, y nada vuelve a hacerle visible por su
  cuenta. En iPhone, cerrar la app del todo también.
- Algunas marcas de Android cierran las apps para ahorrar batería: la persona deja de ser visible, y al abrir la app lee que
  terminó antes de tiempo.
- Cerré la app y me alejo 300 metros, se acaba el tiempo, cierro la sesión en otro móvil o borro la cuenta: el móvil deja de
  mirar dónde está y quita la notificación, igual que con la app abierta.
- Quito el permiso de notificaciones: antes de hacerme visible leo que no veré el aviso ni su botón, y que en Android
  también puedo ocultarme abriendo la app.
- Las mismas dos personas coinciden otra vez: es la misma coincidencia, con el plazo renovado; no salen repetidas.
- Permiso de ubicación solo aproximada: no basta para coincidir. No se hace visible a la persona; se le explica y se le
  lleva a los ajustes.
- Casa y trabajo: hacerse visible siempre es a mano, el aviso previo recomienda no hacerlo en casa y, al irse del sitio,
  termina solo. «Voy de viaje» avisa de que hay que ocultarse al llegar.
- Un salto de la señal dentro de un edificio no oculta a nadie: hace falta más de una posición fiable lejos del inicio.
- Cerrar sesión o borrar la cuenta estando visible: se oculta en ese momento y se borra su posición.

## Requisitos

- **FR-001**: nadie DEBE ser visible sin activarlo a mano cada vez, y solo con el registro completo.
- **FR-002**: la visibilidad DEBE caducar sola a los 30 minutos, 1 hora o 2 horas elegidos, decidido por el servidor.
- **FR-003**: ocultarse DEBE estar a un toque en toda pantalla con sesión, y surtir efecto al momento.
- **FR-004**: una coincidencia DEBE exigir al menos 5 minutos juntos, los dos visibles y con posiciones fiables.
- **FR-005**: solo DEBEN coincidir dos personas si cada una busca lo que es la otra y la edad de cada una cabe en lo que
  pide la otra. Se decide en el servidor y en un solo sitio.
- **FR-006**: ni la app ni la API DEBEN mostrar ni devolver la posición, la distancia, la dirección, el lugar ni la hora de
  la coincidencia con otra persona.
- **FR-007**: las posiciones DEBEN borrarse en 15 minutos como máximo, y al momento al ocultarse; no se guardan en copias,
  registros ni base de datos permanente. De una coincidencia solo se conserva quiénes y hasta cuándo se ve.
- **FR-008**: la ubicación DEBE usarse solo mientras la persona está visible, y pedirse con una explicación propia antes
  del aviso del sistema.
- **FR-009**: DEBEN descartarse las posiciones imposibles, las que el sistema marca como simuladas y las imprecisas.
- **FR-010**: la foto de otra persona DEBE servirse solo a quien tiene con ella una coincidencia vigente.
- **FR-011**: nadie DEBE saber que otro le ha descartado, no encaja con él o le ha bloqueado.
- **FR-012**: estar visible DEBE notarse siempre: en la app, y fuera de ella si sigue activo con el móvil bloqueado.
- **FR-013**: bloquear y denunciar DEBEN estar a un toque en cada pantalla donde aparezca otra persona. El bloqueo corta en
  los dos sentidos, sin fecha de fin; una denuncia guarda quién, a quién, el motivo y cuándo, y bloquea.
- **FR-014**: una coincidencia DEBE verse durante 24 horas desde la última vez que se completó, y después borrarse.
- **FR-015**: si una persona bloqueada o denunciada borra su cuenta, el bloqueo y la denuncia DEBEN seguir valiendo 1 año
  para quien vuelva con el mismo correo, y después borrarse solos. De esa persona solo se conserva una huella cifrada, de
  la que no se puede sacar su correo, y lo que diga la denuncia. Es una excepción al borrado completo de la 002, y las
  pantallas de borrar la cuenta, en la app y en la web, lo dicen.
- **FR-016**: al alejarse unos 300 metros de donde se activó, la visibilidad DEBE terminar sola, también con el móvil
  bloqueado, salvo que se marcara «Voy de viaje», que hay que marcar cada vez. El punto de partida no sale del móvil y se
  borra al terminar.
- **FR-017**: «Quitar» DEBE esconder a esa persona solo a quien la quita, durante 24 horas, con opción de deshacer, y sin
  que nada de lo que recibe la otra persona cambie.
- **FR-018**: «Desaparecer de Cerca» DEBE ocultar a la persona y borrar todas sus coincidencias para los dos lados al
  momento, tras confirmarlo. Ocultarse sin más DEBE explicar que las que ya hay duran sus 24 horas.
- **FR-019**: cada pantalla nueva DEBE tener sus estados de cargando, vacío, error y éxito, en español y accesibles.
- **FR-020**: en Android, la visibilidad DEBE seguir al quitar la app de las recientes, sin pedir el permiso «siempre» y sin
  pasar nunca del tiempo elegido. Mientras el móvil mire dónde está, DEBE haber una notificación fija con «Ocultarme».
- **FR-021**: estando quieto, el móvil DEBE mirar dónde está con menos frecuencia, sin incumplir FR-004, SC-003, SC-004 ni
  los 300 metros. Las posiciones se siguen borrando según FR-007.

## Entidades

- **Visibilidad**: de quién es y cuándo caduca. Como mucho una por persona.
- **Posición**: temporal, solo mientras se está visible; se borra en minutos.
- **Coincidencia**: dos personas, hasta cuándo se ven y si alguna ha quitado a la otra. Sin lugar ni hora mostrable.
- **Bloqueo**: quién bloqueó a quién. Nadie más lo sabe.
- **Denuncia**: quién, a quién, motivo, texto opcional y cuándo. La revisa la moderación (007).

## Criterios de éxito

- **SC-001**: desde que se abre la app, hacerse visible cuesta 3 toques como máximo, con el permiso ya dado.
- **SC-002**: ocultarse surte efecto para los demás en menos de 5 segundos con conexión.
- **SC-003**: el 95 % de las parejas que encajan y pasan 10 minutos juntas en una prueba real aparecen en «Cerca» de los
  dos antes de 2 minutos tras cumplir el rato.
- **SC-004**: en esas pruebas, ninguna pareja que solo se cruza por la calle coincide.
- **SC-005**: ninguna respuesta del servidor permite saber dónde está otra persona ni a qué distancia.
- **SC-006**: 5 segundos después de ocultarse con conexión, y 15 minutos después de la última posición en cualquier otro
  caso, no queda ninguna posición de esa persona en el servidor.
- **SC-007**: estar visible 1 hora gasta menos del 5 % de la batería en un móvil de gama media.
- **SC-008**: en las pantallas nuevas no hay fallos de contraste ni objetivos táctiles de menos de 44 puntos.
- **SC-009**: ninguna pareja con un bloqueo vuelve a aparecer en el «Cerca» de la otra, coincida las veces que coincida.
- **SC-010**: en un Android real, 1 hora visible con la app cerrada no se corta antes de tiempo, y quieto gasta menos batería
  que antes de este cambio, medido en el mismo móvil.

## Fuera de alcance

- Enviar miradas y aceptarlas (004), hablar (005) y recibir avisos con la app cerrada (008).
- La segunda oportunidad (006) y el permiso de ubicación «siempre», que solo hace falta para ella.
- Filtrar por nacionalidad (decisiones 5 y 13): espera a la revisión del asesor legal.
- Revisar denuncias, suspender cuentas y verificar con documento o selfie (007).
- Ver la lista de bloqueados y desbloquear: con la 007. Hasta entonces, la app avisa al bloquear de que no se puede
  deshacer.
- Mapas, listas de sitios, distancias y «última vez aquí»: no llegarán nunca (principio II).
- Abrir el perfil completo de otra persona: hoy el perfil es foto, nombre y edad, y ya se ven en la tarjeta.

## Supuestos y dependencias

- Necesita la 002 en `main`; el botón de Google no la bloquea.
- «El mismo sitio» son unos 50 metros, teniendo en cuenta el error del móvil. La cifra se ajusta con pruebas reales y no
  se enseña a nadie.
- Una coincidencia da a los dos lo mismo: si yo te veo, tú me ves. La única diferencia es a quién ha quitado cada uno.
- La edad se enseña en años; la fecha de nacimiento, nunca. Cómo se identifica cada uno y a quién busca no se enseñan.
- La posición de las personas es un dato delicado: antes de abrir la app a nadie, el asesor legal revisa el aviso previo y
  la evaluación de impacto (009).
- Motivos para denunciar: parece menor de edad, no es quien dice ser, acoso, foto inadecuada u otro.
- La app sigue sin abrirse a nadie hasta tener la 007.
