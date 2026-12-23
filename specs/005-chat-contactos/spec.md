# Spec 005: Chat y contactos

**Rama**: `005-chat-contactos` · **Fecha**: 2026-12-23

Estado: borrador, pendiente de aprobación del propietario.

**Objetivo**: que dos personas que se han mirado puedan hablar en la app, sin dar su teléfono, y que cualquiera de las dos
pueda dejarlo cuando quiera sin dar explicaciones. Es lo que viene después de «Os habéis mirado» (004).

## Clarifications

### Session 2026-12-23

- Q: ¿Qué se puede enviar? → A: Solo texto y emojis.
- Q: ¿Ve quien escribe si han leído su mensaje? → A: No.
- Q: ¿Se envían mensajes con una denuncia desde el chat? → A: Los últimos 50, avisando antes de enviarla.
- Q: ¿Se puede denunciar cuando la otra persona ya ha terminado la conversación? → A: Sí, durante 7 días, desde
  «Conversaciones terminadas». El servidor guarda los mensajes ocultos ese tiempo y después los borra.

## Historias de usuario

### 1. Escribirse (P1)

Nos hemos mirado los dos. Quiero decirle algo sin tener que darle mi número.

**Por qué primero**: es para lo que sirve todo lo anterior.

**Prueba independiente**: con dos cuentas de prueba que se han mirado, escribirse en los dos sentidos y comprobar que una
tercera no puede escribir a ninguna ni leer nada.

1. **Dado** que nos acabamos de mirar, **cuando** veo «Os habéis mirado», **entonces** puedo ir a la conversación o dejarlo
   para luego.
2. **Dado** alguien con quien me he mirado, **cuando** toco su nombre en «Miradas», **entonces** se abre nuestra
   conversación, con su foto, su nombre y su edad arriba.
3. **Dada** una conversación abierta, **cuando** envío un mensaje, **entonces** aparece al momento en mi pantalla y la otra
   persona, si tiene la app abierta, lo ve en segundos.
4. **Dado** que no hay conexión, **cuando** envío un mensaje, **entonces** veo que no se ha enviado, no pierdo lo escrito,
   puedo reintentarlo y nunca llega dos veces.
5. **Dada** una conversación vacía, **entonces** leo una frase que invita a empezar, sin mensajes prefabricados.
6. **Dado** alguien con quien no me he mirado, **entonces** no hay ninguna forma de escribirle, ni él a mí.

### 2. Saber que me han escrito (P1)

Abro la app y quiero ver quién me ha escrito, y seguir donde lo dejé.

**Por qué ahora**: sin esto, un mensaje puede quedarse días sin que nadie lo vea.

**Prueba independiente**: con tres conversaciones de prueba y mensajes sin leer, comprobar el orden, el número y que bajan
al leerlos.

1. **Dado** que tengo mensajes sin leer, **cuando** abro la app, **entonces** el menú me dice cuántas novedades hay, juntas
   las miradas por responder y las conversaciones con mensajes sin leer.
2. **Dadas** varias personas con las que me he mirado, **cuando** entro en «Miradas», **entonces** las veo con el último
   mensaje de cada una, la más reciente primero, y se distingue cuáles tienen algo sin leer sin depender solo del color.
3. **Dada** una conversación larga, **cuando** la abro, **entonces** veo los últimos mensajes y puedo subir a los anteriores.
4. **Dado** que leo una conversación, **entonces** deja de contar como nueva, también en otro móvil con mi cuenta, y quien
   me escribió no sabe que la he leído.

### 3. Dejar de hablar (P1)

Ya no me interesa. Quiero que se acabe sin discutirlo ni tener que bloquear a nadie.

**Por qué ahora**: poder salir es parte de que hablar sea seguro.

**Prueba independiente**: con una conversación de prueba, deshacer el contacto y comprobar qué queda en cada lado; repetir
bloqueando y denunciando.

1. **Dada** una conversación, **cuando** toco «Deshacer contacto» y lo confirmo, **entonces** desaparecen para los dos la
   conversación, sus mensajes y el contacto, y ninguno puede volver a escribir al otro.
2. **Dado** que la otra persona ha terminado una conversación en la que había mensajes, **cuando** vuelvo a «Miradas»,
   **entonces** ya no está en la lista y su nombre sale 7 días en «Conversaciones terminadas», sin foto, sin mensajes y sin
   explicación: es igual si deshizo el contacto, me bloqueó, me denunció o borró su cuenta.
3. **Dada** una conversación, **cuando** quiero bloquear o denunciar, **entonces** lo tengo a un toque, con las mismas
   reglas que en «Cerca».
4. **Dado** que denuncio a alguien con quien he hablado, **cuando** voy a enviar la denuncia, **entonces** leo antes que se
   mandan con ella los últimos 50 mensajes de los dos y que se guardan 1 año; al enviarla, esa persona queda bloqueada.
5. **Dada** una conversación terminada hace menos de 7 días, **cuando** toco «Denunciar», **entonces** puedo hacerlo como si
   siguiera abierta, y se mandan los últimos 50 mensajes aunque yo ya no pueda leerlos.

## Casos límite

- He leído un mensaje y no contesto: quien lo envió ve lo mismo que si no lo hubiera abierto.
- Me denuncia alguien con quien he hablado: veo lo mismo que si hubiera deshecho el contacto.
- La conversación tiene menos de 50 mensajes: se mandan todos. Si está vacía, la denuncia va sin mensajes y no se avisa.
- La otra persona escribe algo grave y termina la conversación enseguida, o borra su cuenta: puedo denunciarla 7 días.
- La conversación terminada no tenía ningún mensaje: no sale en «Conversaciones terminadas».
- Quien termina la conversación no la ve en «Conversaciones terminadas»: puede denunciar antes de terminarla.
- Borro mi cuenta: pierdo mis conversaciones terminadas.
- Uno envía un mensaje a la vez que el otro deshace el contacto o bloquea: el mensaje no se entrega ni se guarda.
- Tengo la conversación abierta cuando la otra persona lo deja: la pantalla dice «Esta conversación ya no está disponible»
  y vuelve a «Miradas». Es la misma frase para deshacer, bloquear y borrar la cuenta.
- Una de las dos borra su cuenta o se le suspende (007): la conversación desaparece para la otra.
- Uno cambia lo que busca o sus edades: la conversación sigue, porque los dos ya dijeron que sí.
- Deshacemos el contacto y volvemos a coincidir: no nos vemos en «Cerca» durante 30 días. Después, como cualquiera.
- Toco «Desaparecer de Cerca» o me oculto: las conversaciones no cambian.
- Mensaje vacío, solo con espacios o de más de 1.000 caracteres: no se envía, y se dice por qué.
- Emojis, textos de derecha a izquierda, saltos de línea y palabras muy largas se ven bien, también con la letra al máximo.
- Un mensaje con un enlace se ve como texto: no se abre al tocarlo ni se enseña una vista previa.
- Alguien envía muchos mensajes seguidos sin respuesta: hay un límite, y se le dice cuándo puede seguir.
- La misma cuenta en dos móviles ve los mismos mensajes, en el mismo orden.

## Requisitos

- **FR-001**: solo DEBEN poder escribirse dos personas que se han mirado y cuyo contacto sigue en pie. Lo decide el
  servidor en cada mensaje, no la app.
- **FR-002**: solo las dos personas de una conversación DEBEN poder leerla. A cualquier otra se le responde lo mismo que si
  no existiera.
- **FR-003**: un mensaje DEBE guardarse una sola vez aunque se reintente, y los dos DEBEN ver el mismo orden.
- **FR-004**: un mensaje DEBE ser solo texto, con emojis, de entre 1 y 1.000 caracteres sin contar los espacios de los
  extremos.
- **FR-005**: la app NO DEBE enseñar cuándo se conectó la otra persona, si está escribiendo, si está en
  línea, si ha leído un mensaje ni dónde está. El servidor tampoco DEBE decirlo.
- **FR-006**: de cada mensaje DEBE verse la hora en que se envió, agrupada por días.
- **FR-007**: el servidor DEBE contar las conversaciones con mensajes sin leer, y leerlas en un móvil DEBE valer para todos.
- **FR-008**: deshacer el contacto DEBE pedir confirmación, valer para los dos a la vez, quitar los mensajes de la vista de
  los dos y no avisar. El otro NO DEBE poder distinguirlo de un bloqueo, una denuncia ni una cuenta borrada, tampoco por lo
  que responde el servidor. La confirmación DEBE decir que los mensajes se guardan ocultos 7 días por si hay una denuncia.
- **FR-009**: quienes deshacen un contacto NO DEBEN aparecer en el «Cerca» del otro ni poder mirarse hasta 30 días después.
- **FR-010**: bloquear y denunciar DEBEN estar a un toque en la conversación y en la lista, con las reglas de la 003.
  Bloquear borra la conversación para los dos.
- **FR-011**: borrar la cuenta DEBE terminar sus conversaciones para los dos. Sus mensajes se borran a los 7 días (FR-017),
  salvo la copia de una denuncia (FR-016). Antes de borrar la cuenta se dice.
- **FR-012**: el texto de un mensaje NO DEBE aparecer en registros, direcciones ni avisos del sistema.
- **FR-013**: una persona DEBE poder enviar como máximo 30 mensajes por minuto en total, y 10 seguidos a quien todavía no le
  ha contestado nunca. Se cuentan en el servidor.
- **FR-014**: la conversación DEBE avisar una vez, al abrirla por primera vez, de no compartir dinero ni datos personales
  con quien no se conoce, y de que se puede denunciar.
- **FR-015**: todo mensaje DEBE viajar cifrado y guardarse en la UE. No es cifrado de extremo a extremo, y la política de
  privacidad (009) lo dice.
- **FR-016**: denunciar a alguien con quien se ha hablado, desde cualquier pantalla, DEBE guardar con la denuncia una copia
  de los últimos 50 mensajes de los dos, después de avisarlo. La copia solo sirve para revisar la denuncia, no la puede
  leer ningún usuario y se borra con ella al año, aunque alguno borre antes su cuenta.
- **FR-017**: al terminar una conversación con mensajes, por lo que sea, el servidor DEBE guardar ocultos 7 días los últimos
  50, y el nombre de quien la terminó, solo para que la otra persona pueda denunciar. Ninguno de los dos puede leerlos. A
  los 7 días, o cuando ya no quede quien pueda denunciar, se borran.

## Entidades

- **Contacto**: dos personas que se han mirado. Dura hasta que una lo deshace, bloquea o borra su cuenta.
- **Mensaje**: de quién, en qué contacto, el texto y cuándo se envió.
- **Leído hasta**: por persona y contacto, el último mensaje que ha visto.
- **Copia de la denuncia**: los últimos 50 mensajes, con quién escribió cada uno y cuándo. Dura lo que la denuncia: 1 año.
- **Contacto deshecho**: qué dos personas y hasta cuándo no vuelven a verse. No guarda nada de lo hablado.
- **Conversación terminada**: quién puede denunciar, a quién, su nombre, los últimos 50 mensajes ocultos y cuándo se borra.

## Criterios de éxito

- **SC-001**: desde «Miradas», escribir a alguien cuesta 1 toque.
- **SC-002**: con conexión y las dos apps abiertas en la conversación, el 95 % de los mensajes se ven en menos de 2 segundos.
- **SC-003**: en 1.000 envíos de prueba con cortes de conexión no se pierde ni se duplica ningún mensaje confirmado.
- **SC-004**: nadie puede escribir a alguien con quien no se ha mirado, ni leer una conversación ajena, en ninguna prueba.
- **SC-005**: comparando lo que ve y recibe quien se queda, no hay diferencia entre contacto deshecho, bloqueo, denuncia y
  cuenta borrada, ni entre un mensaje leído y uno sin leer.
- **SC-006**: 5 segundos después de terminar una conversación con conexión, ninguno de los dos puede leer sus mensajes, y
  pasados 7 días no queda ninguno guardado, salvo la copia de una denuncia.
- **SC-007**: en las pantallas nuevas no hay fallos de contraste ni objetivos táctiles de menos de 44 puntos.

## Fuera de alcance

- Avisar de un mensaje con la app cerrada (008).
- Revisar denuncias, filtrar lo que se escribe y suspender cuentas (007).
- Fotos: si algún día se añaden, será en otra spec y con revisión de imágenes (007).
- Audios, vídeos, llamadas, ubicación, GIF y reacciones.
- Grupos, editar o borrar un mensaje suelto y buscar en las conversaciones.
- Guardar el teléfono en la agenda del móvil: «guardar el contacto» es que siga en «Miradas» hasta que alguien lo deshaga.

## Supuestos y dependencias

- Necesita la 004, que ya está en `main`.
- Las conversaciones no caducan solas: quien se va es quien lo decide.
- Quien recibe un mensaje puede copiarlo o hacer una captura: la app no lo impide ni lo promete.
- La app sigue sin abrirse a nadie hasta tener la 007.
