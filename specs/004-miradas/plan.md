# Plan 004: Miradas

**Rama**: `004-miradas` | **Fecha**: 2026-12-22 | **Spec**: [spec.md](spec.md)

Estado: borrador, pendiente de aprobación del propietario.

## Resumen

Desde una tarjeta de «Cerca» se envía una mirada, que llega en el momento o cuando los dos llevan 15 minutos separados. Quien la
recibe la acepta o la deja pasar en «Miradas»; si los dos quieren, queda guardado que se han mirado. Quien mira ve siempre lo
mismo hasta entonces. Los porqués están en [research.md](research.md), los datos en [data-model.md](data-model.md) y la API en
[contracts/looks.openapi.yaml](contracts/looks.openapi.yaml).

## Contexto técnico

- **Lenguaje y base**: los de la 001, la 002 y la 003. Ninguna dependencia ni servicio nuevo.
- **Datos**: tres tablas en PostgreSQL con Drizzle: miradas, miradas gastadas y parejas que se han mirado (D2).
- **Posiciones**: solo se pregunta a Valkey si dos personas siguen juntas; no se guarda nada nuevo en él (D3).
- **Tiempo real**: la app pregunta cada 8 segundos mientras está abierta (D7).
- **Pruebas**: Vitest; Testcontainers con PostgreSQL y Valkey reales; Maestro en el emulador, con la segunda persona simulada
  por la API.
- **Permisos nuevos**: ninguno.
- **Restricciones**: nada de lo que recibe quien mira depende de lo que haga la otra persona, hasta que las dos quieren.

## Comprobación de la constitución

| Principio | Cómo se cumple |
| --- | --- |
| I. La spec va primero | Spec aprobada el 2026-12-22. Este plan y sus tareas entran en `main` antes que el código. |
| II. Seguridad | Sin texto; un rechazo no se nota ni en la respuesta ni en los plazos; límite diario y 30 días sin insistir; bloquear y denunciar en cada persona. Cada regla, un test que falla si se rompe. |
| III. Privacidad | Ni posición ni lugar. Al caducar queda solo quién, a quién y cuándo, 30 días. Foto autorizada en cada petición. |
| IV. Hexagonal | Dentro de `encounters`, con dominio y puertos (D1). Quién ve a quién, en el mismo archivo que `canMeet` (D5). |
| V. Pruebas | Reglas con test antes; servicios reales; cada historia P1, de extremo a extremo. |
| VI. Contratos | `/v1` aditivo, OpenAPI y cliente generado. Una app antigua sigue funcionando sin miradas. |
| VII. Bonito y sencillo | Mirar cuesta 2 toques desde que se abre la app; movimiento reducido; estados en cada pantalla. |
| VIII. Solo móvil | Mismo código en Android e iPhone, sin nada propio de un sistema. |
| IX. No construir antes | Sin colas ni WebSockets: llegan con el chat (005). |
| X. Reproducible | Sin cambios. |
| XI. Causa | Sin cambios. |

## Estructura

```text
apps/api/src/modules/encounters/
  domain/look.ts                plazos, límite y estados de una mirada
  application/                  enviar, responder, ver miradas y empujar las que esperan
  adapters/                     tablas, rutas de miradas y tarea de cada minuto
apps/app/src/
  app/miradas/                  recibidas, enviadas y «Os habéis mirado»
  features/looks/               estado, tarjetas, elegir cuándo, pantalla de los dos
  ui/section-menu.tsx           menú: Cerca, Miradas y Perfil, con el número de miradas por responder
packages/api-client/            cliente generado
```

## Fases

1. Base: tablas, migración, disparador del bloqueo y contrato.
2. Servidor de las cuatro historias, con sus reglas probadas. Primera pull request: no cambia nada en la app.
3. Menú y «Miradas» recibidas, con aceptar, dejar pasar, bloquear y denunciar (historia 2).
4. «Mirar» en «Cerca» (historia 1), «Os habéis mirado» (3) y enviadas (4). Segunda pull request junto con la fase 3: nadie puede
   mirar hasta que se pueda responder, bloquear y denunciar.
5. Emulador de extremo a extremo, accesibilidad, revisión de código y de seguridad.

## Lo que hace falta del propietario

Nada para programarlo. Al final, un repaso de las pantallas, que puede hacerse con los dos emuladores.

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| Quien mira deduce un rechazo por un detalle | Un test compara respuesta a respuesta los cinco casos de FR-005 (D4) |
| Dos acciones a la vez dejan a cada lado un resultado | Todo cambio entre dos personas pasa por el mismo cerrojo (D6) |
| El servidor está parado más de 15 minutos | Una mirada que esperaba puede llegar aunque sigan juntos; no revela nada nuevo |
| El menú y la barra «Ocultarme» ocupan demasiado con letra grande | Se comprueba con la letra al máximo antes de cerrar |

## Complejidad justificada

| Excepción | Por qué | Alternativa descartada |
| --- | --- | --- |
| Tabla aparte para las miradas gastadas | Las miradas se borran al bloquear o borrar una cuenta, y el límite no puede devolverse | Contar las miradas que quedan |
| Un disparador borra las miradas al bloquear | Vale para cualquier vía de bloqueo, en la misma operación | Que `safety` conozca las miradas |
