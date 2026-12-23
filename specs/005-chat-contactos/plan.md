# Plan 005: Chat y contactos

**Rama**: `005-chat-contactos` | **Fecha**: 2026-12-23 | **Spec**: [spec.md](spec.md)

Estado: borrador, pendiente de aprobación del propietario.

## Resumen

Quienes se han mirado se escriben desde «Miradas». Los mensajes se guardan en PostgreSQL y se envían y se leen por la API; un
WebSocket solo avisa de que hay algo nuevo. Terminar una conversación, por cualquier vía, la quita a los dos y deja 7 días una
copia oculta para quien se queda, por si quiere denunciar. Los porqués están en [research.md](research.md), los datos en
[data-model.md](data-model.md) y la API en [contracts/chat.openapi.yaml](contracts/chat.openapi.yaml).

## Contexto técnico

- **Lenguaje y base**: los de las specs anteriores.
- **Dependencias nuevas**: `@nestjs/websockets` y `@nestjs/platform-ws` (con `ws`), en el servidor, con licencia MIT. En la app,
  ninguna: React Native trae WebSocket.
- **Datos**: dos tablas nuevas, y columnas nuevas en `mutual` y en `report`. Ningún servicio nuevo.
- **Pruebas**: Vitest; Testcontainers con PostgreSQL y Valkey reales; Maestro, con la segunda persona simulada por la API.
- **Permisos nuevos**: ninguno.
- **Restricciones**: el texto solo viaja en el cuerpo de la petición y de la respuesta, nunca por el WebSocket, las direcciones ni
  los registros.

## Comprobación de la constitución

| Principio | Cómo se cumple |
| --- | --- |
| I. La spec va primero | Spec aprobada el 2026-12-23. Este plan y sus tareas entran en `main` antes que el código. |
| II. Seguridad | Solo escriben quienes se han mirado, comprobado en cada mensaje; terminar no se explica; ni conexión ni lectura a la vista; bloquear y denunciar en la conversación y en la lista. Cada regla, un test que falla si se rompe. |
| III. Privacidad | Mensajes borrados a los 7 días de terminar, salvo los de una denuncia, que duran 1 año. Autorización en cada petición. |
| IV. Hexagonal | Módulo `chat` con dominio, casos de uso y adaptadores. Quién ve a quién sigue en `can-meet.ts`. |
| V. Pruebas | Reglas con test antes; servicios reales; cada historia P1, de extremo a extremo. |
| VI. Contratos | `/v1` aditivo, OpenAPI y cliente generado. Una app antigua sigue funcionando sin chat. |
| VII. Bonito y sencillo | Escribir cuesta 1 toque desde «Miradas»; estados en cada pantalla; movimiento reducido. |
| VIII. Solo móvil | Mismo código en Android e iPhone. |
| IX. No construir antes | WebSocket porque SC-002 pide menos de 2 segundos (D2). Sin colas ni servicio de mensajes. |
| X. Reproducible | Versiones fijadas; todo arranca con lo que ya hay. |
| XI. Causa | Sin cambios. |

## Estructura

```text
apps/api/src/modules/chat/
  domain/message.ts             texto válido, límites y plazos
  application/                  enviar, leer, listar, deshacer y avisar
  adapters/                     tablas, rutas, WebSocket y limpieza
apps/api/src/modules/encounters/domain/can-meet.ts    30 días sin verse tras deshacer
apps/api/src/modules/safety/    la denuncia se lleva la copia de los mensajes
apps/app/src/
  app/miradas/[id].tsx          la conversación
  features/chat/                estado, burbujas, escribir, deshacer y terminadas
  features/live/                conexión y reconexión del WebSocket
packages/api-client/            cliente generado
```

## Fases

1. Base: tablas, funciones que terminan una conversación y contrato.
2. Servidor: escribir y leer, novedades, terminar y denunciar. Primera pull request: no cambia nada en la app.
3. App: conversación, lista con el último mensaje y número de novedades (historias 1 y 2).
4. App: deshacer, bloquear, denunciar y «Conversaciones terminadas» (historia 3). Segunda pull request junto con la fase 3: nadie
   puede escribir hasta que se pueda salir y denunciar.
5. Emulador de extremo a extremo, accesibilidad, revisión de código y de seguridad.

## Lo que hace falta del propietario

Nada para programarlo. Al final, un repaso de las pantallas en los emuladores. Antes de publicar (009), el asesor legal revisa los
7 días de los mensajes ocultos y su copia en las denuncias.

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| La conexión se corta sin que el móvil lo note | La app comprueba cada 8 segundos, como hoy, y al volver a ella (D2) |
| Quien se queda deduce si fue un bloqueo | Un test compara los cuatro finales, respuesta a respuesta (D5) |
| Un mensaje entra mientras el otro termina la conversación | Los dos pasos esperan a la misma fila: o llega antes o no llega (D4) |
| Una vía de borrado olvida guardar la copia | Lo hace la base de datos, con una sola función para todas (D5) |
| El teclado tapa lo que se escribe | Se comprueba en pantalla corta y con la letra al máximo |

## Complejidad justificada

| Excepción | Por qué | Alternativa descartada |
| --- | --- | --- |
| Dos dependencias para el WebSocket | Preguntar cada 8 segundos no cumple SC-002, y cada segundo gasta batería | Preguntar más a menudo |
| Lógica en funciones de la base de datos | Borrar una cuenta tiene varias vías y ninguna puede saltarse la copia | Repetirlo en cada caso de uso |
