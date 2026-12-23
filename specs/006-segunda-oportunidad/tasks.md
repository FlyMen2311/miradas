# Tareas 006: Segunda oportunidad

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/marks.openapi.yaml](contracts/marks.openapi.yaml), [quickstart.md](quickstart.md).

**Pruebas**: obligatorias por el principio V. En dominio y casos de uso, el test se escribe antes y falla antes del
código.

Formato: `- [ ] T000 [P] [US0] Qué y dónde`. `[P]`: se puede hacer a la vez que otras (archivos distintos, sin
dependencias pendientes). Historias: US1 marcar en secreto, US2 volver a coincidir, US3 tener el control.

En las rutas, `encounters/` es `apps/api/src/modules/encounters/`.

## Fase 1: Base común

- [ ] T001 Esquema en `apps/api/src/db/schema.ts` y migración en `apps/api/drizzle/`, según data-model.md: `mark.id`, `mark.marker`, `mark.person`, `mark.expires_at`, `reunion.person_a`, `reunion.person_b`, `reunion.arrives_at`, `reunion.latest_at` y `mutual.again` (FR-012)
- [ ] T002 Tests en `apps/api/test/database.integration.test.ts` y disparadores en una migración de `apps/api/drizzle/`: apagar la segunda oportunidad, quitar de «Cerca», bloquear, denunciar y formar una pareja borran las marcas; borrar una marca borra la `reunion`; borrar una cuenta lo borra todo (research D4; FR-009)
- [ ] T003 [P] Añadir el contrato de la 006 a `apps/api/test/contract.ts`, con `marked` en `getNearby` y `again` en la lista de parejas
- [ ] T004 [P] Tests y reglas en `encounters/domain/mark.ts`: 90 días, máximo de 20 y cuándo es una coincidencia nueva, con los límites de 20 minutos (FR-005, FR-008, FR-009; research D2)
- [ ] T005 Puertos en `encounters/application/ports.ts` y almacén en `encounters/adapters/drizzle-mark-store.ts`

## Fase 2: Servidor de marcar y de tener el control (historias 1 y 3, P1)

**Objetivo**: marcar, quitar y listar sin que nadie lo note. **Prueba independiente**: dos cuentas que han coincidido, por la API.

- [ ] T006 [US1] Test de integración en `apps/api/test/marks.integration.test.ts`: solo a quien se tiene en «Cerca» (FR-002), solo con la opción activada (FR-001), repetir no cambia nada, y 20 como máximo también con dos móviles a la vez (FR-008)
- [ ] T007 [US1] Marcar y quitar en `encounters/application/mark-person.ts`, con las rutas en `encounters/adapters/marks.controller.ts`; `marked` en «Cerca» (research D5)
- [ ] T008 [US3] Listar y quitar por su identificador en `encounters/application/see-marks.ts`, con test: solo las propias, solo nombre y caducidad, con lo necesario para bloquear y denunciar, y también quien ya no encaja (FR-010, FR-011; research D6)
- [ ] T009 [US3] Test: apagar la opción a la vez que se marca no deja ninguna marca (SC-005), y la caducidad en `encounters/adapters/cleanup-timer.ts`, que respeta una `reunion` pendiente (FR-009)

## Fase 3: Servidor de volver a coincidir (historia 2, P1)

**Objetivo**: el aviso llega a los dos a la vez, separados, y solo si es mutuo. **Prueba independiente**: dos cuentas que se
marcan, vuelven a coincidir y se separan.

- [ ] T010 [US2] Test en `apps/api/test/reunion.integration.test.ts`: con las dos marcas y una coincidencia nueva se prepara el aviso; no con una sola marca (SC-004), ni siguiendo juntos, ni si la marca llega después de coincidir, ni si uno no es visible (FR-004, FR-005)
- [ ] T011 [US2] Preparar el aviso al anotar la coincidencia en `encounters/adapters/drizzle-coincidence-store.ts` y `encounters/application/receive-position.ts`, en la misma transacción
- [ ] T012 [US2] Test y hacerlo llegar en `encounters/application/move-reunions.ts`, desde la revisión de cada minuto: espera 15 minutos separados, 24 horas como tarde, espera si Valkey no responde, no llega si ya no encajan y crea la pareja con `again` para los dos a la vez (FR-006, SC-003; research D3)
- [ ] T013 [US2] Test: quitar la marca, apagar, bloquear o denunciar antes del aviso lo anula para los dos; si solo caduca, llega (casos límite de la spec)
- [ ] T014 [US2] Test: desde el aviso pueden hablar, deshacer, bloquear y denunciar con las reglas de la 005, y mirarse antes borra las marcas sin avisar (FR-013)
- [ ] T015 [US1] Test en `apps/api/test/marks-secrecy.integration.test.ts`: todas las respuestas de una persona son idénticas antes y después de que la marquen, y marcar a quien la tiene apagada responde igual (FR-003, SC-002); ninguna dice dónde, cuándo ni a qué distancia (FR-007)
- [ ] T016 OpenAPI, cliente generado en `packages/api-client/`, `pnpm check` y pull request del servidor

## Fase 4: App, marcar y tener el control (historias 1 y 3)

- [ ] T017 [US1] Estado con sus tests en `apps/app/src/features/marks/marks-state.ts`: marcar, quitar, activar y marcar, lleno, sin conexión y reintentar
- [ ] T018 [US1] Botón en `apps/app/src/features/nearby/person-actions.tsx` y hoja en `apps/app/src/features/marks/mark-screen.tsx`: 2 toques, explica que no lo sabrá y que solo cuenta si los dos sois visibles, y activa la opción ahí mismo (SC-001; research D7)
- [ ] T019 [US3] Lista en `apps/app/src/features/marks/marks-screen.tsx`, desde el perfil: nombre, caducidad, quitar, bloquear y denunciar a un toque (FR-010, FR-011); vacía, cargando y con error
- [ ] T020 [US3] Avisar antes de apagarla de que se borran las marcas, y cambiar los textos del registro y del perfil en `apps/app/src/i18n/es.json` (FR-014; research D8)

## Fase 5: App, el aviso (historia 2)

- [ ] T021 [US2] «Os habéis vuelto a cruzar» en `apps/app/src/features/looks/mutual-screen.tsx` cuando `again` es cierto, con «Escribir», bloquear y denunciar, y sin decir dónde ni cuándo (FR-007, FR-011)
- [ ] T022 [US2] La segunda persona marca y vuelve a coincidir en `apps/app/.maestro/second-person.mjs`, y flujos `mark.yaml` y `again.yaml` en `apps/app/.maestro/`: las tres historias P1 en el emulador

## Fase 6: Cierre

- [ ] T023 [P] Contraste, 44 puntos, lector de pantalla, letra al máximo, pantalla corta y movimiento reducido en las pantallas nuevas
- [ ] T024 [P] Documentación en `docs/arquitectura.md`, `docs/diseno.md` y `docs/roadmap.md`
- [ ] T025 Recorrer `quickstart.md` en el emulador y dejar en `specs/006-segunda-oportunidad/checklists/manual.md` el repaso del propietario, con la prueba con 5 personas (SC-006)
- [ ] T026 Revisión de código y revisión de seguridad; corregir lo que salga

## Dependencias

- Fase 1 → 2 → 3 → 4 → 5 → 6. T002 necesita T001; T005 necesita T001 y T004. T011 necesita T007; T012 necesita T011.
  T016 cierra el servidor.
- Las fases 4 y 5 entran en `main` juntas: nadie puede marcar hasta que pueda quitarlo y bloquear.

## A la vez

- Fase 1: T003 y T004. Cierre: T023 y T024.

## Estrategia

1. Pull request 1: fases 1 a 3. El servidor sabe de marcas; en la app no cambia nada.
2. Pull request 2: fases 4 a 6. Marcar, quitar y enterarse.
