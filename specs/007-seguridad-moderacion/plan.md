# Plan 007: Seguridad y moderación

**Rama**: `007-seguridad-moderacion` | **Fecha**: 2026-12-23 | **Spec**: [spec.md](spec.md)

Estado: borrador, pendiente de aprobación del propietario.

## Resumen
Las denuncias, que hoy solo se guardan, pasan a una página privada donde alguien las resuelve. Lo que decide se guarda como
una medida y, si aparta a la persona, como una restricción que consulta cada petición. Una foto nueva espera en una tabla
aparte hasta que tres modelos que corren en nuestro servidor, o una persona, la dan por buena. La app enseña a cada uno su
estado, le deja reclamar y, si se le pide, demostrar su edad. Los porqués están en [research.md](research.md), los datos en
[data-model.md](data-model.md) y la API en [contracts/safety.openapi.yaml](contracts/safety.openapi.yaml).

## Contexto técnico

- **Lenguaje y base**: los de las specs anteriores.
- **Dependencias nuevas**: en la API, `onnxruntime-web` (MIT) y `otpauth` (MIT). En la app, ninguna.
- **Modelos**: tres, 182 MB en total, con licencias Apache-2.0 y MIT. Se descargan al construir la imagen, con versión y huella
  fijadas; no van en el repositorio.
- **Datos**: nueve tablas nuevas y campos en `report` y `profile`. Ningún servicio nuevo.
- **Memoria**: la API pasa de unos 100 MB a unos 600. Hay que contarlo al elegir el servidor (009).
- **Pruebas**: Vitest; Testcontainers con PostgreSQL, Valkey y RustFS reales; Maestro. Los tres modelos, con imágenes sin
  contenido delicado; el acierto se mide aparte.
- **Permisos nuevos**: ninguno. La cámara ya se pide en la 002.

## Comprobación de la constitución

| Principio | Cómo se cumple |
| --- | --- |
| I. La spec va primero | Spec aprobada el 2026-12-23. Este plan y sus tareas entran en `main` antes que el código. |
| II. Seguridad | Nada de posiciones ni sitios en la moderación. Los demás no distinguen una suspensión de una cuenta borrada. No se dice quién denunció. Cada regla, un test que falla si se rompe. |
| III. Privacidad | Fotos y textos no salen a otras empresas. Quien modera ve lo justo y queda anotado. El documento va tapado, cifrado y se borra al decidir. Sin secretos en las direcciones. |
| IV. Hexagonal | Módulo nuevo `moderation` con `domain/`, `application/` y `adapters/`. Quién se cruza con quién sigue en `can-meet.ts`. |
| V. Pruebas | Reglas con test antes; servicios reales; cada historia P1, de extremo a extremo. |
| VI. Contratos | `/v1` aditivo, OpenAPI y cliente generado. |
| VII. Bonito y sencillo | Las pantallas explican con calma qué ha pasado y qué se puede hacer; un solo botón fuerte. |
| VIII. Solo móvil | La página de moderación no es una app web para usuarios: es una herramienta interna, sin JavaScript, como «Borrar tu cuenta». |
| IX. No construir antes | Sin panel de estadísticas, sin varios niveles de moderador y sin avisos con la app cerrada (008). |
| X. Reproducible | Modelos y versiones fijados por huella; todo arranca con un comando. |
| XI. Causa | Sin cambios. |

Repetida después del diseño: sin incumplimientos.

## Estructura

```text
apps/api/src/modules/moderation/
  domain/                       cuándo se oculta, medidas, plazos, veredicto de una foto, palabras
  application/                  revisar, decidir, reclamar, comprobar fotos y edad, estado de la cuenta
  adapters/                     tablas, modelos, páginas de moderación, rutas y limpieza
apps/api/src/modules/identity/  la puerta de la sesión consulta el estado
apps/api/src/pages/             lo común de las páginas del servidor, sacado de «Borrar tu cuenta»
apps/app/src/features/standing/ oculto, suspendido, aviso, reclamar, edad y normas
apps/app/src/features/photo/    comprobándose, en revisión y rechazada
apps/app/src/features/chat/     mensaje tapado
docs/proteccion-menores.md      procedimiento, en borrador hasta que lo revise el asesor
```

## Fases

1. Base: tablas, contrato, estado de la cuenta y páginas de normas.
2. Servidor: ocultar, moderar, medidas, reclamaciones y edad (historias 1, 2, 4, 5 y 6). **Primera pull request.**
3. Servidor: fotos y textos (historia 3), con el retrato nuevo para las pruebas. **Segunda pull request.**
4. App: todas las pantallas. **Tercera pull request.**
5. Emulador de extremo a extremo, accesibilidad, medida del filtro, revisión de código y de seguridad.

Entre la primera y la tercera, la app de `main` no sabe explicar una suspensión. No importa: nadie la usa todavía.

## Lo que hace falta del propietario

- Para programarlo, nada.
- Una app de autenticación en su móvil para entrar a moderar.
- Antes de abrir la app (009): que el asesor revise las normas, los textos de las medidas, la comprobación de edad y el
  procedimiento de menores; un correo para quejas; quién modera en vacaciones; y medir el filtro con un conjunto de imágenes.

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| El filtro se equivoca | Las dudosas las mira una persona; se puede pedir revisión; los límites se ajustan al medir SC-006 |
| Una ruta olvida comprobar la suspensión | Lo hace la puerta de la sesión para todas; un test recorre el contrato entero con una cuenta suspendida |
| Una suspensión se distingue de una cuenta borrada | Un test compara todas las respuestas (D4) |
| Alguien entra a moderar sin permiso | Dos pasos, sesión corta y aparte, intentos limitados y todo anotado (D3) |
| Tres amigos se ponen de acuerdo para ocultar a alguien | Se revisa en 24 horas y no pierde nada; denunciar en falso también se sanciona |
| Los modelos no cargan o tardan | La foto espera sin publicarse; la API sigue funcionando (D2) |
| Guardar pruebas de abuso de menores tiene reglas propias | El procedimiento no se da por bueno hasta que lo confirme el asesor (D9) |

## Complejidad justificada

| Excepción | Por qué | Alternativa descartada |
| --- | --- | --- |
| Tres modelos dentro de la API | Las fotos no pueden salir de nuestro servidor y hay que parar desnudos y violencia | Un servicio externo |
| Una sesión aparte para moderar | Quien robe un móvil con la app abierta no debe poder leer denuncias | Usar la sesión de la app |
