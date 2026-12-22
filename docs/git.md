# Flujo de git

`main` siempre desplegable. Todo cambio entra por pull request.

1. Rama corta desde `main`: `NNN-nombre` (spec), `feat/…`, `fix/…`, `chore/…`, `docs/…`.
2. Commits [Conventional Commits](https://www.conventionalcommits.org): `feat(api): add booking state machine`.
3. PR pequeña; el título sigue la misma convención porque será el commit en `main`.
4. CI en verde y revisión.
5. «Squash and merge». La rama se borra sola.

## Por spec

Una PR con la spec (se aprueba antes de implementar) y una o varias con la implementación.

La CI lo comprueba (`scripts/check-specs.mjs`):

- Cada spec tiene `spec.md`, `plan.md` y `tasks.md`.
- Una PR con código empieza una línea de su descripción con `Spec NNN`. Esa spec ya está en `main`, completa y con su «Estado»
  aprobado.
- Una PR con código no cambia ningún `spec.md`: la enmienda se aprueba y se fusiona antes.
- Lo que no cambia nada para nadie lleva `Sin spec: motivo`. No vale para un `feat`.

No comprueba si el motivo es cierto ni si el código hace lo que dice la spec: eso es de la revisión.

## Protecciones

Los hooks (`lefthook`) comprueban formato y secretos al confirmar, el mensaje del commit, e impiden empujar a `main`.
Antes de empujar también ejecutan `pnpm typecheck`, `pnpm arch` y `pnpm test`; tardan, y se pueden saltar con `--no-verify`
si el CI va a hacer lo mismo (la PR no se fusiona sin el CI en verde).
Los hooks se pueden saltar; lo que no se salta es la protección de `main` en GitHub (activada el 2026-12-22):

- Solo entra por pull request, con todas las comprobaciones de la CI en verde: `changes`, `check`, `contract`, `stack`,
  `android`, `ios`, `e2e`, `spec` y `title`. Un trabajo que no hace falta (por ejemplo `ios` en una PR solo de
  documentación) queda como omitido y cuenta como pasado.
- La rama tiene que estar al día con `main`, y las conversaciones de la revisión, resueltas.
- Historia lineal (solo fusión con squash), sin `push --force` ni borrar `main`.
- Vale también para los administradores: nadie se la salta sin cambiarla antes en Settings → Branches.

Si se cambia el nombre de un trabajo de la CI, hay que cambiarlo también en la protección, o las PR se quedan esperando
una comprobación que ya no existe.
