# Plan 003: Visibilidad y cercanía

**Rama**: `003-visibilidad-cercania` | **Fecha**: 2026-12-22 | **Spec**: [spec.md](spec.md)

Estado: aprobado por el propietario el 2026-12-22.

## Resumen

El móvil de quien se hace visible envía su posición cada 30 segundos, también bloqueado. El servidor la guarda unos minutos en
memoria, detecta quién lleva 5 minutos en el mismo sitio y, si los dos encajan, anota que han coincidido, sin el lugar. «Cerca»
enseña esas personas durante 24 horas, con quitar, bloquear y denunciar. Los porqués están en [research.md](research.md), los
datos en [data-model.md](data-model.md) y la API en [contracts/nearby.openapi.yaml](contracts/nearby.openapi.yaml).

## Contexto técnico

- **Lenguaje y base**: los de la 001 y la 002.
- **App**: `expo-location` y `expo-task-manager` 58, solo con el permiso «mientras se usa la app» (D1).
- **Posiciones**: Valkey 9.2.2 sin disco, con el cliente `iovalkey` 0.4.0 (D5).
- **Datos**: cuatro tablas en PostgreSQL con Drizzle: coincidencias, «Quitar», bloqueos y denuncias.
- **Pruebas**: Vitest; Testcontainers con Valkey y PostgreSQL reales; Maestro en el emulador, con la segunda persona simulada
  por la API.
- **Rendimiento y escala**: 1.000 personas visibles a la vez y 200 en un mismo sitio, con la posición procesada en menos de
  200 ms en el 95 % de los casos. Se mide con una prueba de carga antes de cerrar la spec.
- **Permisos nuevos en Android**: ubicación aproximada y precisa, servicio en primer plano, servicio de ubicación y
  notificaciones. La CI sigue fallando con cualquier otro; el de ubicación «siempre», bloqueado en `app.json`.
- **Restricciones**: ninguna posición en registros, copias, direcciones ni PostgreSQL.

## Comprobación de la constitución

| Principio | Cómo se cumple |
| --- | --- |
| I. La spec va primero | Spec aprobada el 2026-12-22. Este plan y sus tareas entran en `main` antes que el código. |
| II. Seguridad | Caduca en el servidor; 5 minutos juntos; posiciones falsas descartadas; bloquear y denunciar en cada tarjeta. Cada regla, un test que falla si se rompe. |
| III. Privacidad | Posiciones solo en memoria y minutos; nada de lugar en PostgreSQL; foto autorizada en cada petición; huella con clave tras borrar la cuenta. |
| IV. Hexagonal | `encounters` y `safety` con dominio y puertos. Quién ve a quién, solo en `canMeet` (D7). |
| V. Pruebas | Reglas con test antes; Valkey y PostgreSQL reales; cada historia P1, de extremo a extremo. |
| VI. Contratos | `/v1` aditivo, OpenAPI y cliente generado. |
| VII. Bonito y sencillo | Una acción principal; hacerse visible en 3 toques; carrusel accesible y sin movimiento si se pide. |
| VIII. Solo móvil | Android e iPhone con el mismo código. El iPhone real queda pendiente (abajo). |
| IX. No construir antes | Valkey entra porque la constitución lo pide para las posiciones. Sin colas ni WebSockets. |
| X. Reproducible | Versiones fijadas; `compose.yaml` añade Valkey. |
| XI. Causa | Sin cambios. |

## Estructura

```text
apps/api/src/
  valkey/                       conexión
  modules/encounters/           domain/ application/ adapters/: visibilidad, posiciones, coincidencias, «Cerca»
  modules/safety/               domain/ application/ adapters/: bloqueos, denuncias y vales
  modules/account/              al borrar la cuenta, oculta y borra sus posiciones; textos de la excepción
apps/app/src/
  app/cerca/                    pantalla principal con la sesión abierta; el perfil se abre desde ella
  features/visibility/          tarea de ubicación, aviso previo, barra «Ocultarme» en todas las pantallas
  features/nearby/              carrusel, quitar, bloquear, denunciar
packages/api-client/            cliente generado
```

## Fases

1. Comprobar lo más incierto: la ubicación con el móvil bloqueado y solo el permiso «mientras se usa la app», en el emulador y
   en el simulador de iPhone de la CI. Si falla en uno, se para y se consulta.
2. Base: Valkey, tablas, migraciones y el contrato.
3. Hacerse visible y ocultarse (historia 1), con el alejarse y «Voy de viaje».
4. Coincidir (historia 2).
5. «Cerca» (historia 3).
6. Quitar, bloquear, denunciar y «Desaparecer de Cerca» (historia 4). Va en la misma pull request que la 5: «Cerca» no entra en
   `main` sin bloquear y denunciar.
7. Prueba de carga, accesibilidad, revisión de código y de seguridad.

## Lo que hace falta del propietario

| Para | Hace falta | Sin ello |
| --- | --- | --- |
| Probar que dos personas coinciden (SC-003, SC-004) y la batería (SC-007) | Dos móviles, uno de gama media, y un paseo por un sitio real | No se pueden ajustar los metros y los minutos con datos reales, ni cerrar la spec |
| Probarlo en un iPhone | Cuenta de Apple Developer: Expo Go no permite la ubicación en segundo plano | Se programa y se prueba en el simulador; el iPhone real queda como requisito antes de publicar (009) |

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| En iPhone hiciera falta el permiso «siempre» | Se comprueba en la fase 1, antes de construir encima |
| Algunos fabricantes de Android cierran las apps en segundo plano | La persona queda oculta, nunca visible de más; se anota en la guía de pruebas |
| En interiores la posición falla | Se pierde la coincidencia; los límites se ajustan con las pruebas reales |
| Un móvil manipulado finge estar en otro sitio | Límite conocido (D6); se refuerza en la 007 |

## Complejidad justificada

| Excepción | Por qué | Alternativa descartada |
| --- | --- | --- |
| Vale cifrado en cada tarjeta | Sin él, quien acosa evita la denuncia desapareciendo antes (D9) | Guardar un rato las coincidencias borradas: incumple FR-018 |
| La CI espera 5 minutos reales | Un tiempo configurable podría llegar a producción | Bajar el tiempo en las pruebas |

## Cambio del 2026-12-23: seguir visible al cerrar la app

Estado: aprobado por el propietario el 2026-12-23. Se hace después de la 005.

Solo Android, FR-020, FR-021 y SC-010 (D15 a D17). El servidor, los datos y la API no cambian. Ninguna dependencia ni permiso nuevo.

1. **Medir antes de construir**, en el emulador, con una versión de usar y tirar: que lleguen posiciones 10 minutos después de cerrar
   la app, que el botón pare el servicio y que se pueda cambiar el intervalo. Si lo primero falla, se para y se consulta.
2. Tarea que funciona sin la app abierta y se para sola, con sus reglas probadas antes.
3. Botón en la notificación y sus textos; en iPhone, la explicación.
4. Intervalo según el movimiento.
5. Emulador de extremo a extremo: cerrar la app, seguir coincidiendo, «Ocultarme» y fin del tiempo.

| Principio | Cómo se cumple |
| --- | --- |
| II. Seguridad | Nunca más allá del tiempo elegido, notificación siempre a la vista, y ante la duda queda oculto. Cada forma de parar, un test. |
| III. Privacidad | El punto de partida sigue sin salir del móvil, se guarda cifrado y se borra al terminar. |
| VIII. Un código | El módulo propio es solo para Android, porque en iPhone el sistema no lo permite. |

| Riesgo | Qué se hace |
| --- | --- |
| Una marca cierra el servicio igualmente | Queda oculto y la app lo explica al abrirla; se prueba en móviles reales (T050) |
| Google Play pide justificar el servicio | Ya está previsto en la 009; el vídeo enseñará también el botón |

| Excepción | Por qué | Alternativa descartada |
| --- | --- | --- |
| Código nativo propio | Es la única forma de tener el botón sin una segunda notificación (D16) | `expo-notifications` |
