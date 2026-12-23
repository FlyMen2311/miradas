# Tareas 004: Miradas

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/looks.openapi.yaml](contracts/looks.openapi.yaml), [quickstart.md](quickstart.md).

**Pruebas**: obligatorias por el principio V. En dominio y casos de uso, el test se escribe antes y falla antes del
código.

Formato: `- [ ] T000 [P] [US0] Qué y dónde`. `[P]`: se puede hacer a la vez que otras (archivos distintos, sin
dependencias pendientes). Historias: US1 enviar, US2 responder, US3 os habéis mirado, US4 mis miradas.

En las rutas, `encounters/` es `apps/api/src/modules/encounters/`.

## Fase 1: Base común

- [X] T001 Esquema en `apps/api/src/db/schema.ts` y migración en `apps/api/drizzle/`, según data-model.md: `look.id`, `look.sender`, `look.recipient`, `look.sent_at`, `look.arrives_at`, `look.passed`, `look_spent.id`, `look_spent.person`, `look_spent.spent_at`, `mutual.id`, `mutual.person_a`, `mutual.person_b`, `mutual.seen_a` y `mutual.seen_b`
- [X] T002 Disparador que borra `look` y `mutual` entre dos personas al insertar un bloqueo, en una migración de `apps/api/drizzle/`, con test en `apps/api/test/database.integration.test.ts`; también que borrar una cuenta borra sus filas (FR-012)
- [X] T003 [P] Añadir el contrato de la 004 a `apps/api/test/contract.ts`, con sus parámetros, y `looked` en `getNearby`
- [X] T004 [P] Tests y reglas en `encounters/domain/look.ts`: 5 en 24 horas y cuándo se recupera una, 3 días para responder, 4 días para quien envía, 30 días sin repetir, 15 minutos con tope de 24 horas (research D3 y D4)
- [X] T005 [P] Test y función que dice si una pareja que se ha mirado se puede ver, en `encounters/domain/can-meet.ts` (research D5)
- [X] T006 Puerto `LookStore` en `encounters/application/ports.ts` y almacén en `encounters/adapters/drizzle-look-store.ts`: todo cambio con el cerrojo de las dos personas, en orden (research D6)

## Fase 2: Servidor de enviar una mirada (historia 1, P1)

**Objetivo**: mirar una vez, ahora o al separarse, sin saltarse el límite. **Prueba independiente**: enviar de cada forma
con el reloj de las pruebas y comprobar cuándo llega.

- [X] T007 [US1] Test de integración en `apps/api/test/looks.integration.test.ts`: solo con coincidencia vigente (FR-001), cuerpo con cualquier otro campo rechazado (FR-002), sexta mirada con 429 y su hora (FR-006), dos móviles a la vez (SC-004), repetir sin gastar, y que bloquear o borrar una cuenta no devuelve miradas
- [X] T008 [US1] Enviar en `encounters/application/send-look.ts` y `PUT /v1/nearby/{id}/look` en `encounters/adapters/nearby.controller.ts`; si la otra persona le había quitado, se guarda como dejada pasar con la misma respuesta
- [X] T009 [US1] Saber si dos personas siguen juntas en `encounters/adapters/valkey-visibility-store.ts`, con test en `apps/api/test/encounters.integration.test.ts`
- [X] T010 [US1] Aplazar cada minuto las que esperan en `encounters/application/move-looks.ts` y `encounters/adapters/looks-timer.ts`, con test: juntos no llega, separados u ocultos llega a los 15 minutos, tope de 24 horas y Valkey caído (FR-003)
- [X] T011 [US1] En `encounters/application/see-nearby.ts`, `looked` y quitar de «Cerca» a quien ya está en `mutual`, con test

## Fase 3: Servidor de responder y de mirarse (historias 2, 3 y 4)

**Objetivo**: aceptar o dejar pasar, sin que un rechazo se note. **Prueba independiente**: con miradas de prueba, comparar
lo que recibe cada lado.

- [X] T012 [US4] Test que compara todas las respuestas a quien mira, a lo largo de 5 días, entre no abierta, vista, dejada pasar, caducada y quitada (FR-005, FR-007, SC-003), en `apps/api/test/looks-secrecy.integration.test.ts`; también que ninguna respuesta lleva hora de llegada, opción elegida ni datos del lugar (FR-004, SC-006)
- [X] T013 [US2] Test de integración en `apps/api/test/looks.integration.test.ts`: aceptar sin gastar ninguna, dejar pasar, deshacer, caducar a los 3 días, dejar de encajar, bloqueo en cualquier orden (SC-005) y aceptar pasadas las 24 horas de «Cerca»
- [X] T014 [US2] Listar y responder en `encounters/application/answer-look.ts` y las rutas `/v1/looks/received`; dejar pasar y «Quitar» van juntos, y deshacer también (data-model.md)
- [X] T015 [US3] Test de integración en `apps/api/test/looks.integration.test.ts`: aceptar los dos a la vez, miradas cruzadas «Ahora» y al separarse, aceptar y bloquear a la vez, y que la pareja sigue pasadas 24 horas y al cambiar preferencias (FR-008)
- [X] T016 [US3] Pasar a «Os habéis mirado» al enviar, al aceptar y en la tarea de cada minuto, y las rutas `/v1/looks/mutual` con `seen`, en `encounters/application/move-looks.ts` y `see-looks.ts`
- [X] T017 [US4] Rutas `/v1/looks/sent` y `GET /v1/looks` con lo que queda, en `encounters/application/see-looks.ts`
- [X] T018 [US2] Las tres rutas de foto, con test de quién puede verla y quién ya no (FR-010)
- [X] T019 [US1] «Desaparecer de Cerca» cierra las pendientes de los dos lados y no toca `mutual`, en `encounters/application/see-nearby.ts`, con test; una nueva coincidencia no permite repetir antes de 30 días (FR-009)
- [X] T020 Limpieza de cada hora en `encounters/adapters/cleanup-timer.ts`: cerrar, borrar y olvidar gastadas (FR-013), con test
- [X] T021 Generar `apps/api/openapi.json` y el cliente de `packages/api-client/`

## Fase 4: App, responder a una mirada (historia 2, P1)

**Objetivo**: ver quién me ha mirado y decidir. **Prueba independiente**: aceptar una y dejar pasar otra.

- [X] T022 [P] [US2] Estado de las miradas en `apps/app/src/features/looks/looks-state.ts` con sus tests, y consulta cada 8 segundos solo con la app delante en `apps/app/src/features/looks/looks.ts` (research D7); se borra al cerrar sesión
- [X] T023 [P] [US2] Menú en `apps/app/src/ui/section-menu.tsx`: Cerca, Miradas y Perfil, con el número por responder dicho también por el lector de pantalla (FR-014); convive con la barra «Ocultarme» con la letra al máximo
- [X] T024 [US2] Pantalla «Miradas» en `apps/app/src/app/miradas/index.tsx` y `apps/app/src/features/looks/looks-screen.tsx`, con cargando, vacío y error (FR-015); bloquear y denunciar con las pantallas de la 003 (FR-011)
- [X] T025 [US2] Aceptar, dejar pasar y deshacer en `apps/app/src/features/looks/received-actions.tsx`, sin perder nada si falla la conexión

## Fase 5: App, enviar y mirarse (historias 1, 3 y 4)

- [X] T026 [US1] «Mirar» en la tarjeta y elegir cuándo en `apps/app/src/features/looks/send-look-screen.tsx`: las dos opciones explicadas, cuántas quedan, sin miradas, ya mirado y sin conexión; 2 toques (SC-001)
- [X] T027 [US3] «Os habéis mirado» en `apps/app/src/features/looks/mutual-screen.tsx`, que se abre sola con la app delante o al volver, y la lista en «Miradas» con la frase de que hablar llegará más adelante; bloquear y denunciar a un toque (FR-011)
- [X] T028 [P] [US4] Enviadas en `apps/app/src/features/looks/person-row.tsx`, solo con «Enviada», y bloquear y denunciar a un toque (FR-011)
- [X] T029 [US1] Decir en `apps/app/src/features/nearby/disappear-screen.tsx` que se borran las miradas pendientes y no a quien ya te has mirado; textos en `apps/app/src/i18n/es.json`
- [X] T030 [P] [US3] Animaciones de `docs/diseno.md` (ondas al enviar y fotos que se juntan) con Reanimated, quietas con «reducir movimiento»
- [X] T031 [US3] La segunda persona mira y acepta en `apps/app/.maestro/second-person.mjs`, y flujos `look.yaml` y `answer.yaml` («Os habéis mirado» se comprueba en los dos): las tres historias P1 en el emulador, con los 10 segundos de SC-002

## Fase 6: Cierre

- [X] T032 [P] Contraste, 44 puntos, lector de pantalla, letra al máximo y movimiento reducido en lo nuevo (SC-007), con sus casos en `apps/app/src/ui/contrast.test.ts`
- [X] T033 [P] Documentación en `docs/arquitectura.md`, `docs/diseno.md` y `docs/roadmap.md`
- [X] T034 Recorrer `quickstart.md` con dos emuladores y dejar en `specs/004-miradas/checklists/manual.md` el repaso del propietario
- [X] T035 Revisión de código y revisión de seguridad; corregir lo que salga

## Dependencias

- Fase 1 → 2 → 3 → 4 → 5 → 6. T002 necesita T001; T006 necesita T001, T004 y T005. T010 necesita T009. T016 necesita T008,
  T010 y T014. T021 cierra el servidor.
- La fase 4 y la 5 entran en `main` juntas: nadie puede mirar sin que se pueda responder, bloquear y denunciar.

## A la vez

- Fase 1: T003, T004 y T005. Fase 4: T022 y T023. Fase 5: T028 y T030. Cierre: T032 y T033.

## Estrategia

1. Pull request 1: fases 1 a 3. El servidor sabe de miradas; en la app no cambia nada.
2. Pull request 2: fases 4 a 6. Mirar, responder y mirarse, con sus protecciones.
