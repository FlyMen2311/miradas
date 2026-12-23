# Decisiones técnicas 004

## D1. Dentro de `encounters`
**Decisión**: las miradas viven en el módulo `encounters`, en archivos propios.
**Por qué**: «Cerca» necesita saber a quién he mirado y con quién me he mirado; quitar a alguien deja pasar su mirada, y
«Desaparecer de Cerca» las cierra. En dos módulos, cada uno dependería del otro.
**Descartado**: un módulo `looks`, con dependencia circular. El chat (005) sí será otro y dependerá de este.

## D2. Qué se guarda
**Decisión**: una fila por quien mira y a quién, que se reutiliza; las gastadas en las últimas 24 horas, aparte y sin decir a
quién; y la pareja que se ha mirado.
**Por qué**: con una sola fila no caben dos miradas a la misma persona, y la fecha basta para los 30 días.

## D3. «Cuando nos separemos»
**Decisión**: la mirada guarda cuándo llega (`arrives_at`), que empieza en 15 minutos después de enviarla. Cada minuto, una tarea
pregunta a Valkey si los dos siguen juntos (la clave `together:{a}:{b}` de la 003, que dura 3 minutos) y, si es así, la vuelve a
poner a 15 minutos, con el tope de 24 horas desde el envío. Llegar no necesita ninguna acción: las consultas comparan la hora.
**Por qué**: solo se guarda un plazo, nunca dónde ni desde cuándo están separados. Ocultarse borra la clave, así que cuenta como
separarse, igual que quedarse sin conexión.
**Si Valkey no responde**: se aplaza también, con el mismo tope, para no llegar delante de la otra persona.
**Precisión**: `together` puede durar hasta 3 minutos tras separarse; la mirada llega entre 15 y 19 minutos después.

## D4. Que un rechazo no se note
- Quien mira la ve hasta 4 días después de **enviarla**, en todos los casos. Quien recibe responde hasta 3 días después de que
  **llegue**; como llega en 24 horas como mucho, siempre cabe.
- Si la otra persona le había quitado, la mirada se guarda como dejada pasar, y la respuesta es la misma.
- Ninguna respuesta a quien mira lleva estado, fechas ni si ha llegado.
- Las listas van en orden de identificador aleatorio, como «Cerca», y sin horas.
- Dejada pasar, caducada, bloqueada, incompatible o inexistente dan a quien recibe el mismo 404.
- Dos miradas cruzadas acaban siempre en «Os habéis mirado», también si una caducó sin respuesta. Si no, quien ve «Enviada» y
  recibe una mirada de la misma persona sabría que la suya no tuvo respuesta.
- Quien deja pasar una mirada tampoco hace llegar la suya si estaba de camino: por lo mismo.
- Lo único que dice el servidor de los plazos es cuándo se recupera una mirada propia, que depende solo de quien mira.

## D5. Quién ve a quién
Una mirada pendiente se enseña, a los dos, si `canMeet` lo permite en ese momento. Una pareja que se ha mirado, si no hay bloqueo:
una función nueva, en el mismo archivo que `canMeet`, para que siga decidiéndose en un solo sitio. La foto usa las mismas reglas
en cada petición, y el identificador es el de la mirada o la pareja, nunca el de la persona.

## D6. Dos acciones a la vez
Enviar, aceptar, dejar pasar, deshacer y quitar toman el cerrojo de las dos personas, siempre en el mismo orden: el que ya usan
«Desaparecer de Cerca» y las coincidencias (003). El límite se cuenta con el cerrojo de quien mira, así que no lo saltan dos móviles.
El bloqueo borra con un disparador. Si una aceptación entra justo después, la consulta sigue sin enseñarla, porque mira el bloqueo
cada vez.

## D7. Enterarse con la app abierta
**Decisión**: `GET /v1/looks`, solo números, cada 8 segundos con la app en primer plano, y al volver a ella.
**Por qué**: cumple los 10 segundos de SC-002 con lo que ya hay. Las listas solo se piden si cambia algún número o se abre la
pantalla.
**Descartado**: WebSockets, que la constitución prevé y el chat (005) necesita de verdad.

## D8. Reintentar sin gastar dos
Enviar es un `PUT`: si la mirada ya existe, responde lo mismo y no gasta. Aceptar y dejar pasar, igual.

## D9. «Nuevas»
El menú enseña cuántas miradas quedan por responder y cuántas parejas nuevas no has abierto. No se guarda si una mirada recibida se
ha visto: es un dato que quien mira no puede saber, y lo que no existe no se filtra.

## D10. Pruebas en el emulador
El script de la segunda persona aprende a mirar y a aceptar. «Ahora» y los dos caminos a «Os habéis mirado» se prueban en el
emulador. Los 15 minutos, los 3 y 4 días y los 30 se prueban con el servidor real y el reloj de las pruebas: ningún atajo llega a
producción.
