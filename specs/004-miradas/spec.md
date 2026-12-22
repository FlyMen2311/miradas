# Spec 004: Miradas

**Rama**: `004-miradas` · **Fecha**: 2026-12-22

Estado: borrador, pendiente de aprobación del propietario.

**Objetivo**: que una persona pueda decirle a alguien con quien ha coincidido que le interesa, con un gesto y sin
abordarle, y que las dos lo sepan solo si las dos quieren. Es el paso entre «Cerca» (003) y hablar (005).

## Clarifications

### Session 2026-12-22

- Q: ¿Cuánto tiempo hay para responder a una mirada? → A: 3 días desde que llega.
- Q: ¿Cuántas miradas se pueden enviar? → A: 5 en 24 horas.
- Q: Si alguien no responde, ¿cuándo se le puede volver a mirar? → A: A los 30 días de haberle mirado, si vuelven a
  coincidir.

## Historias de usuario

### 1. Enviar una mirada (P1)

Alguien de «Cerca» me gusta. Se lo digo sin levantarme ni pensar una frase, ahora o cuando ya no estemos en el mismo sitio.

**Por qué primero**: sin miradas enviadas no hay nada que responder.

**Prueba independiente**: con una coincidencia de prueba, enviar una mirada de cada forma y comprobar cuándo llega y qué
lee quien la envía.

1. **Dada** una persona en «Cerca», **cuando** toco «Mirar», **entonces** elijo entre «Ahora» y «Cuando nos separemos», y
   leo en una frase qué cambia y cuántas miradas me quedan.
2. **Dado** que elijo «Ahora», **entonces** le llega al momento y leo que está enviada.
3. **Dado** que elijo «Cuando nos separemos», **entonces** le llega cuando llevemos al menos 15 minutos sin estar en el
   mismo sitio, y a mí la app me dice solo que está enviada: nunca que ya ha llegado ni que nos hemos separado.
4. **Dado** que ya he mirado a esa persona, **cuando** la veo en «Cerca», **entonces** leo que ya la he mirado y no puedo
   enviarle otra.
5. **Dado** que he gastado las miradas del día, **cuando** toco «Mirar», **entonces** leo que no me quedan y cuándo podré
   enviar otra.
6. **Dado** que no hay conexión, **cuando** envío una mirada, **entonces** leo que no se ha podido, puedo reintentarlo y
   no se gasta ninguna ni se envía dos veces.

### 2. Responder a una mirada (P1)

Alguien con quien coincidí me ha mirado. Decido con calma y sin tener que dar explicaciones.

**Por qué ahora**: es la otra mitad del gesto, y donde se protege a quien no quiere nada.

**Prueba independiente**: con miradas de prueba recibidas, aceptar una y dejar pasar otra, y comprobar qué ve cada lado.

1. **Dado** que me han mirado, **cuando** abro la app, **entonces** veo en el menú que hay miradas nuevas, y en «Miradas»
   la foto, el nombre y la edad de cada persona, y nada más: ni dónde, ni cuándo coincidimos, ni si eligió «Ahora».
2. **Dada** una mirada recibida, **cuando** la acepto, **entonces** los dos pasamos a «Os habéis mirado».
3. **Dada** una mirada recibida, **cuando** la dejo pasar, **entonces** desaparece de mis miradas y de mi «Cerca», puedo
   deshacerlo en el momento, y quien me miró no nota ningún cambio.
4. **Dada** una mirada recibida, **cuando** no hago nada, **entonces** caduca a los 3 días de llegarme, y a quien me miró le pasa
   lo mismo que si la hubiera dejado pasar.
5. **Dada** una mirada recibida, **cuando** quiero bloquear o denunciar a esa persona, **entonces** lo tengo a un toque y
   funciona igual que en «Cerca».

### 3. Os habéis mirado (P1)

Los dos queremos. Lo sabemos a la vez y queda guardado para poder hablar.

**Por qué ahora**: es el resultado de mirar, y la única puerta al chat (005).

**Prueba independiente**: dos cuentas de prueba que se miran, por los dos caminos, y comprobar que las dos lo ven.

1. **Dado** que acepto una mirada, **entonces** veo la pantalla «Os habéis mirado» con las dos fotos, y la otra persona la
   ve la próxima vez que abra la app, o al momento si la tiene abierta.
2. **Dado** que dos personas se envían una mirada sin saber que la otra también lo ha hecho, **cuando** las dos han
   llegado, **entonces** pasan a «Os habéis mirado» sin que ninguna tenga que aceptar.
3. **Dado** que nos hemos mirado, **cuando** abro «Miradas», **entonces** esa persona sigue ahí aunque pasen las 24 horas
   de «Cerca», y leo que hablar llegará más adelante.
4. **Dado** que nos hemos mirado, **cuando** la bloqueo o la denuncio, **entonces** desaparece para los dos sin avisarle.
5. **Dado** «reducir movimiento» o el lector de pantalla, **cuando** nos miramos, **entonces** me entero igual, sin
   depender de la animación.

### 4. Saber qué ha sido de mis miradas (P2)

Quiero recordar a quién he mirado sin que la app me haga sentir rechazado.

**Por qué después**: ayuda, pero mirar y responder funcionan sin ello.

**Prueba independiente**: con miradas dejadas pasar, caducadas y sin abrir, comprobar que quien las envió ve lo mismo en
los tres casos.

1. **Dado** que he enviado miradas, **cuando** abro «Miradas», **entonces** veo a quién y «Enviada», sin saber si se ha
   visto, si ha llegado o si la han dejado pasar.
2. **Dada** una mirada sin respuesta, **cuando** pasan 4 días desde que la envié, **entonces** desaparece de mis
   enviadas, igual en todos los casos y sin ningún mensaje de rechazo.

## Casos límite

- La otra persona me había quitado de su «Cerca» antes de que la mirara: no le aparece la mirada, y yo leo «Enviada».
- Cualquiera de las dos bloquea, borra su cuenta o deja de encajar con la otra con la mirada pendiente: desaparece para las
  dos sin explicación y ya no puede aceptarse, aunque la tuviera en pantalla.
- Toco «Desaparecer de Cerca»: también se borran mis miradas pendientes, enviadas y recibidas. Con quien ya me he mirado,
  no cambia nada, y la confirmación lo dice.
- Me oculto: las miradas pendientes siguen su curso.
- Elijo «Cuando nos separemos» y alguno está oculto, sin conexión o con el móvil apagado: cuenta como no estar en el mismo
  sitio, y la mirada llega pasados los 15 minutos.
- Seguimos juntos 24 horas después de enviarla, por ejemplo en un viaje: la mirada llega entonces.
- He enviado una «Cuando nos separemos» y me llega una suya: puedo aceptarla y pasamos a «Os habéis mirado» en ese momento.
- Los dos aceptan, miran o bloquean a la vez: hay un solo resultado para los dos, y si alguien bloquea, manda el bloqueo.
- Vuelvo a coincidir con alguien que no respondió a mi mirada: antes de 30 días leo en su tarjeta que ya le he mirado, lo
  mismo que si la mirada siguiera pendiente; después puedo volver a mirarle.
- Nos hemos mirado y después uno cambia lo que busca: seguimos en «Miradas», porque los dos ya dijimos que sí.
- Vuelvo a coincidir con alguien con quien ya me he mirado: no sale en «Cerca», porque ya está en «Miradas».

## Requisitos

- **FR-001**: solo DEBE poder mirarse a alguien con quien se tiene una coincidencia vigente. Lo decide el servidor.
- **FR-002**: una mirada NO DEBE llevar texto, foto ni nada escrito: nadie escribe a nadie hasta que los dos quieran.
- **FR-003**: «Cuando nos separemos» DEBE llegar tras 15 minutos seguidos sin estar los dos en el mismo sitio, y como tarde
  24 horas después de enviarla, aunque la coincidencia acabe antes.
- **FR-004**: ni quien envía ni quien recibe DEBEN poder deducir por la app si el otro está cerca, si se ha ido o dónde
  está. Quien envía no sabe cuándo llega; quien recibe no sabe qué opción se eligió ni cuándo se envió.
- **FR-005**: quien mira DEBE ver lo mismo si la otra persona no ha abierto la app, la ha visto, la ha dejado pasar o le
  quitó de su «Cerca». Tampoco DEBE poder distinguirse por lo que responde el servidor.
- **FR-006**: cada persona DEBE poder enviar un máximo de 5 miradas en 24 horas, contadas en el servidor. Aceptar una mirada no gasta ninguna.
- **FR-007**: una mirada sin respuesta DEBE caducar a los 3 días de llegar. A quien la envió DEBE desaparecerle siempre a
  los 4 días de enviarla, elija la opción que elija: así el plazo no revela cuándo llegó ni qué hizo la otra persona.
- **FR-008**: aceptar DEBE pasar a los dos a «Os habéis mirado» a la vez; también dos miradas cruzadas que ya han llegado.
- **FR-009**: tras una mirada sin respuesta, quien miró NO DEBE poder volver a mirar a esa persona
  hasta 30 días después de haberla enviado, y solo si vuelven a coincidir. La otra persona sí puede mirarle
  si coinciden de nuevo.
- **FR-010**: la foto de otra persona DEBE servirse también a quien tiene de ella una mirada recibida y pendiente, a quien
  se la ha enviado mientras no caduque, y a quien se ha mirado con ella. Amplía el FR-010 de la 003; a nadie más.
- **FR-011**: bloquear y denunciar DEBEN estar a un toque en «Miradas», en cada mirada recibida o enviada y en «Os habéis
  mirado», con las mismas reglas que en la 003. Bloquear borra toda mirada entre los dos.
- **FR-012**: al borrarse la cuenta DEBEN borrarse sus miradas, enviadas y recibidas, para los dos lados.
- **FR-013**: de una mirada solo DEBE guardarse quién, a quién, su estado y sus plazos. Al caducar se borra, y queda solo
  quién miró a quién y cuándo, hasta cumplir los 30 días de FR-009. Ni posición ni lugar.
- **FR-014**: la app DEBE enseñar que hay miradas nuevas mientras está abierta y al abrirla. Fuera de ella, nada (008).
- **FR-015**: cada pantalla nueva DEBE tener sus estados de cargando, vacío, error y éxito, en español y accesibles, y las
  animaciones DEBEN respetar «reducir movimiento».

## Entidades

- **Mirada**: de quién, a quién, cuándo se envió, si espera a que se separen, si está pendiente o dejada pasar, y cuándo
  caduca.
- **Se han mirado**: dos personas que quieren las dos. Dura hasta que una bloquea, borra su cuenta o lo deshace (005).
- **Miradas del día**: cuántas ha enviado cada persona en las últimas 24 horas.

## Criterios de éxito

- **SC-001**: desde «Cerca», enviar una mirada cuesta 2 toques.
- **SC-002**: con conexión y la app abierta, una mirada «Ahora» y un «Os habéis mirado» se ven en menos de 10 segundos.
- **SC-003**: comparando lo que ve y recibe quien mira, no hay diferencia entre no abierta, vista, dejada pasar,
  caducada y quitada, tampoco en los plazos.
- **SC-004**: ninguna persona puede superar el límite diario, tampoco enviando desde dos móviles a la vez.
- **SC-005**: nadie recibe una mirada de alguien a quien bloqueó o que le bloqueó, en ningún orden de los hechos.
- **SC-006**: ninguna respuesta del servidor permite saber dónde está otra persona, si se ha ido ni cuándo coincidieron.
- **SC-007**: en las pantallas nuevas no hay fallos de contraste ni objetivos táctiles de menos de 44 puntos.

## Fuera de alcance

- Hablar, guardar el contacto y deshacer un «Os habéis mirado» sin bloquear (005).
- Marcar a alguien para una segunda oportunidad (006) y avisar con la app cerrada (008).
- Mirar una foto o una respuesta concreta, como en el lienzo: hoy cada perfil tiene una sola foto y ninguna respuesta.
- Retirar una mirada ya enviada: diría si ha llegado o no.
- Comprar miradas, destacarse o ver quién te ha visto.

## Supuestos y dependencias

- Necesita el código de la 003, que ya está en `main`. Su prueba con móviles reales puede cambiar los metros o los minutos,
  no esta spec.
- «El mismo sitio» es lo mismo que en la 003. Los 15 minutos son el tiempo en que se borran las posiciones, así que no
  hace falta guardar nada más.
- Quien borra su cuenta y vuelve con el mismo correo empieza de cero: el plazo de 30 días no se conserva. Para no volver a
  ver a alguien está el bloqueo, que sí se conserva (003, FR-015).
- Quien recibe una mirada ve quién es: ya le tenía en «Cerca» o le tuvo hace poco.
- Una mirada recibida se puede responder aunque hayan pasado las 24 horas de «Cerca».
- La app sigue sin abrirse a nadie hasta tener la 007.
