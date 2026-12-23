# Decisiones técnicas 005

## D1. Un módulo `chat`
**Decisión**: módulo propio, hexagonal, que depende de `encounters` para saber quiénes se han mirado.
**Por qué**: `encounters` no necesita saber nada de los mensajes. Lo previó la 004 (D1). Lo único que mira es qué parejas tienen
alguno sin leer, para que el menú pida todos sus números de una vez.

## D2. Enterarse de un mensaje
**Decisión**: un WebSocket en `/v1/live` que solo dice «hay algo nuevo» y, si es de una conversación, su identificador. La app
pide entonces los mensajes por la API. Cada 8 segundos sigue preguntando los números, como en la 004.
**Por qué**: el texto tiene un solo camino, con una autorización y un contrato. Si se pierde un aviso no se pierde nada.
**Quién entra**: la misma sesión que la API, en la cabecera al conectar. Se comprueba otra vez cada minuto y se cierra si ya no
vale. Como mucho 5 conexiones por persona; lo que envíe el móvil se ignora.
**Cuándo**: solo con la app en primer plano. Se reconecta con esperas crecientes, de 1 a 30 segundos.
**Varias copias del servidor**: hoy hay una. Durante un despliegue puede haber dos, y entonces el aviso llega con la pregunta de
los 8 segundos. Repartirlo por Valkey espera a que haga falta.
**Descartado**: preguntar cada segundo (batería y carga); los mensajes por el WebSocket (dos caminos y dos contratos).

## D3. Un mensaje no se pierde ni se duplica
**Decisión**: el móvil da a cada mensaje un identificador aleatorio (`uuid`, que ya trae `expo`) y lo envía con `PUT`. Repetirlo responde lo mismo. Dentro de una
conversación cada mensaje tiene un número correlativo, que da el servidor y fija el orden para los dos.
**Si se repite el identificador con otro texto o de otra persona**: se responde como si la conversación no existiera.
**Lo que no se ha enviado** se guarda en la memoria del móvil, no en su disco: se conserva al cambiar de pantalla, y se pierde si
se cierra la app del todo. Un texto privado sin cifrar en el disco es peor.

## D4. Dos acciones a la vez
Enviar bloquea la fila de la pareja; terminar la borra. La base de datos las pone en fila: o el mensaje entra antes, y va en la
copia oculta, o la conversación ya no existe y se responde 404. El número correlativo se da con ese mismo bloqueo.

## D5. Terminar una conversación
**Decisión**: una función de la base de datos, `end_contact`, hace todo en una operación: guarda la copia para quien se queda si
había mensajes, y borra la pareja con sus mensajes. La llaman deshacer, el disparador del bloqueo (sustituye al de la 004) y uno
nuevo antes de borrar una cuenta.
**Por qué**: hay cuatro vías que borran cuentas (la app, la web, la inactividad y la edad), y ninguna puede olvidarla.
**La huella del correo** de cada uno, que hace falta para denunciar a quien ya no tiene cuenta, se calcula con una clave que la base
de datos no conoce. Por eso se guarda en la pareja al enviarse el primer mensaje.
**Que no se note el motivo**: la respuesta es siempre 404 y «Conversaciones terminadas» solo da el nombre y el pase para denunciar,
sin fecha ni causa.
**Borrado**: la tarea de cada minuto borra las copias de más de 7 días, y ninguna consulta las usa pasado el plazo.

## D6. Denunciar con los mensajes
**Decisión**: la ruta de siempre, `POST /v1/reports`, con el pase que ya lleva cada tarjeta. En la misma operación copia en la
denuncia los últimos 50 mensajes, de la conversación abierta o de la copia oculta, y borra esa copia.
**Por qué**: vale desde cualquier pantalla y para una cuenta ya borrada, porque el pase lleva la huella (003, D9).
**El aviso previo**: las listas dicen si hay mensajes, y la app lo explica antes de enviar.
**Cuánto dura**: 1 año desde la denuncia, y entonces se borran los mensajes aunque la denuncia siga guardada: la 003 la conserva
mientras exista la cuenta denunciada y 1 año más.

## D7. 30 días sin verse
**Decisión**: una fila por pareja con su fecha de fin, que solo escribe «Deshacer contacto». `canMeet` la mira junto al bloqueo.
**Por qué**: la regla sigue en un solo archivo. En un bloqueo no hace falta, y quien borra su cuenta empieza de cero (004).

## D8. Límites
Se cuentan en PostgreSQL con los mensajes que hay: 30 por minuto entre todas las conversaciones, y 10 seguidos si la otra persona no
ha escrito nunca. El primero responde 429 con los segundos que faltan; el segundo, 409, y la app dice que hay que esperar respuesta.
Dos envíos a la vez de la misma persona se ponen en fila con el cerrojo por persona que ya existe (003), así que no lo saltan.

## D9. Lo leído
Cada uno tiene en la pareja el número del último mensaje que ha visto. Solo sube y solo se le dice a su dueño. Ninguna respuesta ni
aviso cambia para quien escribió. Vacío significa que nunca ha abierto la conversación: entonces se enseña el aviso de seguridad.

## D10. El texto
Se recortan los espacios de los extremos y se cuentan los caracteres Unicode, entre 1 y 1.000, en el servidor y en la base de datos.
Se rechazan los caracteres de control, salvo el salto de línea. La app lo pinta como texto, sin detectar enlaces.
