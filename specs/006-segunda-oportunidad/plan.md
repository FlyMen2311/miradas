# Plan 006: Segunda oportunidad

**Rama**: `006-segunda-oportunidad` | **Fecha**: 2026-12-23 | **Spec**: [spec.md](spec.md)

Estado: borrador, pendiente de aprobación del propietario.

## Resumen

Una marca es una fila que solo ve quien la hizo. Cuando la 003 anota que dos personas han pasado un rato juntas, el servidor
mira si las dos se habían marcado y si llevaban un tiempo separadas. Si es así, deja preparado el aviso, que espera a que se
separen como «Cuando nos separemos» (004). Al llegar, se convierte en la misma pareja que forman dos personas que se han mirado,
así que el chat, deshacer, bloquear y denunciar funcionan sin rehacerlos. Los porqués están en [research.md](research.md), los
datos en [data-model.md](data-model.md) y la API en [contracts/marks.openapi.yaml](contracts/marks.openapi.yaml).

## Contexto técnico

- **Lenguaje y base**: los de las specs anteriores.
- **Dependencias nuevas**: ninguna.
- **Datos**: dos tablas nuevas y una columna en `mutual`. Ningún servicio nuevo.
- **Pruebas**: Vitest; Testcontainers con PostgreSQL y Valkey reales; Maestro, con la segunda persona simulada por la API.
- **Permisos nuevos**: ninguno.
- **Restricciones**: nada de lo que recibe una persona cambia porque otra la haya marcado (SC-002).

## Comprobación de la constitución

| Principio | Cómo se cumple |
| --- | --- |
| I. La spec va primero | Spec aprobada el 2026-12-23. Este plan y sus tareas entran en `main` antes que el código. |
| II. Seguridad | Solo se marca a quien se tiene en «Cerca»; una marca sola no la nota nadie; el aviso no dice dónde ni cuándo y espera a que se separen; bloquear y denunciar en el aviso y en la lista. Cada regla, un test que falla si se rompe. |
| III. Privacidad | Solo quién marcó a quién y hasta cuándo. Caduca a los 90 días; apagar la opción lo borra. Sin más ubicación que la de la 003. |
| IV. Hexagonal | En el módulo `encounters`, con sus reglas en `domain/mark.ts`. Quién ve a quién sigue en `can-meet.ts`. |
| V. Pruebas | Reglas con test antes; servicios reales; cada historia P1, de extremo a extremo. |
| VI. Contratos | `/v1` aditivo, OpenAPI y cliente generado. Una app antigua ve la pareja como «Os habéis mirado». |
| VII. Bonito y sencillo | Marcar cuesta 2 toques; estados en cada pantalla; movimiento reducido. |
| VIII. Solo móvil | Mismo código en Android e iPhone. |
| IX. No construir antes | Se reutilizan la pareja, el chat y la espera que ya existen. Sin avisos con la app cerrada (008). |
| X. Reproducible | Versiones fijadas; todo arranca con lo que ya hay. |
| XI. Causa | Sin cambios. |

Repetida después del diseño: sin incumplimientos.

## Estructura

```text
apps/api/src/modules/encounters/
  domain/mark.ts                plazos, máximo y cuándo es una coincidencia nueva
  application/                  marcar, quitar, listar, preparar el aviso y hacerlo llegar
  adapters/                     tablas, rutas y limpieza
apps/app/src/
  features/marks/               marcar, explicar, activar y la lista
  features/nearby/              el botón en la tarjeta
  features/looks/               «Os habéis vuelto a cruzar»
  features/profile/             la segunda oportunidad con su lista
packages/api-client/            cliente generado
```

## Fases

1. Base: tablas, borrados en la base de datos y contrato.
2. Servidor: marcar, quitar y listar; volver a coincidir y avisar. Primera pull request: no cambia nada en la app.
3. App: marcar desde «Cerca» y la lista en el perfil (historias 1 y 3).
4. App: el aviso (historia 2). Segunda pull request junto con la fase 3: nadie puede marcar hasta que pueda quitarlo.
5. Emulador de extremo a extremo, accesibilidad, revisión de código y de seguridad.

## Lo que hace falta del propietario

Nada para programarlo. Al final, un repaso de las pantallas en los emuladores y la prueba con 5 personas de SC-006.

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| Una respuesta delata que alguien ha marcado | Un test compara todas las respuestas de una persona con y sin marca (D6) |
| Seguir juntos se toma por volver a coincidir | Se exige que lleven al menos 20 minutos sin contar como juntos (D2) |
| Alguien se arrepiente justo antes del aviso | El aviso depende de las dos marcas: si falta una, la base de datos lo borra (D4) |
| Valkey no responde y no se sabe si siguen juntos | El aviso espera, como en la 004 (D3) |
| Una vía de bloqueo o de borrado olvida las marcas | Lo hace la base de datos, para todas (D4) |

## Complejidad justificada

| Excepción | Por qué | Alternativa descartada |
| --- | --- | --- |
| Borrados en funciones de la base de datos | Apagar, bloquear, denunciar, quitar y borrar la cuenta son vías distintas y ninguna puede olvidarse | Repetirlo en cada caso de uso |
