# Tareas 008: Avisos

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/notices.openapi.yaml](contracts/notices.openapi.yaml)

Formato: `[P]` se puede hacer a la vez que otras (archivos distintos, sin dependencias). `[USn]`: historia. En reglas y casos de uso,
el test va antes que el código. Las rutas sin prefijo son de `apps/api/`.

## Fase 1: Base

- [ ] T001 Tablas `phone`, `notice_setting` y `notice` y columnas `known_a`, `known_b` en `src/db/schema.ts` y su migración, con los
  límites de `phone.token`, `phone.platform` y `notice.kind` de data-model.md; test en `test/database.integration.test.ts`
- [ ] T002 [P] `FCM_SERVICE_ACCOUNT`, la clave de APNs y sus direcciones en `src/config/env.ts`, opcionales y sin escribir nunca su
  valor en un error; `.env.example`
- [ ] T003 [P] Test y `src/modules/notices/domain/notice.ts`: clases, texto fijo, vida de cada una, pantalla que abre y esperas entre
  intentos (FR-002, FR-004, FR-008)
- [ ] T004 Servidor de mentira de FCM y APNs en `test/push-services.ts`: comprueba la firma y contesta aceptado, no registrado y
  pasajero

## Fase 2: Servidor, móviles y preferencias (historia 3)

- [ ] T005 [US3] Tests de `/v1/me/phone`: se registra, pasa a otra cuenta, se borra al cerrar sesión, al caducar y al borrar la
  cuenta (FR-012, SC-005)
- [ ] T006 [US3] Registrar y olvidar el móvil en `src/modules/notices/`
- [ ] T007 [US3] Tests y rutas de `/v1/me/notices` (FR-011)
- [ ] T008 Contrato de la 008 en `test/contract.ts`; OpenAPI y cliente generado

## Fase 3: Servidor, enviar (historias 1, 2 y 4)

- [ ] T009 [P] [US1] Test y `adapters/fcm.ts`: JWT con RS256, etiqueta, canal, vida y prioridad (D1, D6)
- [ ] T010 [P] [US1] Test y `adapters/apns.ts`: JWT con ES256 sobre HTTP/2 (D1, D6)
- [ ] T011 [US1] Tests y `application/send-due.ts`: toma lo que toca, comprueba, envía, pospone o borra; quita el móvil que ya no vale;
  dos copias no envían dos veces; sin credenciales no hace nada (D3, D9, FR-007)
- [ ] T012 [US1] Tests: mirada al llegar y nunca antes, mutua, segunda oportunidad a los dos y mensajes con un solo aviso (FR-005,
  FR-008); dejar el pendiente en `modules/encounters` y `modules/chat` dentro de su transacción
- [ ] T013 [US1] Tests: nada tras bloquear, denunciar, deshacer, dejar pasar, caducar, leer, quedar oculto o suspendido (FR-006)
- [ ] T014 [US2] Tests y regla de la coincidencia en `domain/coincidence-notice.ts`: espera a la separación, agrupa, no repite en una
  hora, no avisa de lo ya visto y espera si no se sabe (D5, FR-003); `known_*` al ver «Cerca»
- [ ] T015 [US4] Tests y avisos de la cuenta: medida, respuesta, edad con su recordatorio a 2 días y foto decidida, también a quien
  está oculto o suspendido, en `modules/moderation`
- [ ] T016 [US1] Retirar en los demás móviles lo ya leído (D7)
- [ ] T017 Test de secreto: ningún envío, de ninguna clase, lleva nombre, texto, correo, foto, lugar ni motivo; ni los registros
  llevan el identificador (FR-002, FR-004, FR-012, SC-003)
- [ ] T018 Revisión de código y de seguridad del servidor, `docs/arquitectura.md`, y primera pull request con la CI en verde

## Fase 4: App (historias 1, 2, 3 y 4)

- [ ] T019 `expo-notifications` en `apps/app`, icono, canales y `google-services.json` desde fuera del repositorio; sin él, compila y
  funciona
- [ ] T020 [US3] Test y `features/notices/`: cuándo explicar y pedir el permiso, una sola vez, junto al de «visible» (FR-010, FR-013)
- [ ] T021 [US3] Registrar el móvil al dar permiso, al abrir y al cambiar de identificador; olvidarlo al cerrar sesión, también en
  Firebase
- [ ] T022 [US1] Test y abrir la pantalla de cada aviso, con la app cerrada, en segundo plano o sin sesión (FR-009, SC-002)
- [ ] T023 [US1] Con la app abierta no se enseña; al leer, se quita del móvil, también en segundo plano (D7)
- [ ] T024 [US3] Los tres interruptores en el perfil y el paso a los ajustes del móvil si están bloqueados (FR-011)
- [ ] T025 [US1] Recorridos en `.maestro/` con el permiso negado, la explicación y las preferencias, y en `run-e2e.sh`

## Fase 5: Cierre

- [ ] T026 `specs/008-avisos/firebase.md` con los pasos para el propietario
- [ ] T027 Con Firebase de verdad, en el emulador: cada aviso con la app cerrada, 10 mensajes en uno y los tiempos de SC-001, SC-002 y
  SC-004
- [ ] T028 Letra al máximo, modo oscuro, lector de pantalla, contraste y 44 puntos (SC-006); movimiento reducido
- [ ] T029 Revisión de código y de seguridad de la app; que nada se use para publicidad (FR-014)
- [ ] T030 [P] `docs/instalacion.md`, `docs/diseno.md` y `checklists/manual.md`
- [ ] T031 `pnpm check`, `HANDOFF.md`, hoja de ruta y segunda pull request con la CI en verde

## Orden

Fase 1 → 2 → 3 → 4 → 5. T009 y T010 a la vez. T027 espera al proyecto de Firebase del propietario; todo lo demás no.

## Cobertura

FR-001 T012, T014, T015 · FR-002 T003, T017 · FR-003 T014 · FR-004 T003, T017 · FR-005 T012 · FR-006 T013 · FR-007 T011 · FR-008 T003,
T012 · FR-009 T022 · FR-010 T020 · FR-011 T007, T024 · FR-012 T005, T017 · FR-013 T020 · FR-014 T029. SC-001 a SC-006: T027, T017, T005 y
T028.
