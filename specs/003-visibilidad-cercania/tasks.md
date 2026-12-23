# Tareas 003: Visibilidad y cercanía

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/nearby.openapi.yaml](contracts/nearby.openapi.yaml), [quickstart.md](quickstart.md).

**Pruebas**: obligatorias por el principio V. En dominio y casos de uso, el test se escribe antes y falla antes del
código.

Formato: `- [ ] T000 [P] [US0] Qué y dónde`. `[P]`: se puede hacer a la vez que otras (archivos distintos, sin
dependencias pendientes). Historias: US1 hacerse visible, US2 coincidir, US3 «Cerca», US4 dejar de ver a alguien.

## Fase 1: Lo más incierto

Si T003 o T004 fallan, se para y se consulta al propietario antes de seguir (plan, Riesgos).

- [X] T001 Instalar `expo-location` y `expo-task-manager` 58 en `apps/app/package.json` y configurarlos en `apps/app/app.json`: solo «mientras se usa la app», modo `location` en iPhone, servicio en primer plano en Android, textos de permiso en español y `ACCESS_BACKGROUND_LOCATION` y `RECEIVE_BOOT_COMPLETED` bloqueados
- [X] T002 Actualizar en `.github/workflows/ci.yml` la lista de permisos del APK con los nuevos del plan y ninguno más
- [X] T003 Tarea de ubicación mínima en `apps/app/src/features/visibility/location-task.ts` y comprobación en el emulador de que siguen llegando posiciones con la pantalla apagada y solo ese permiso (`apps/app/.maestro/run-e2e.sh`)
- [X] T004 Comprobar en el simulador de iPhone, con la app en segundo plano, que siguen llegando posiciones con solo ese permiso, en el trabajo `ios` de `.github/workflows/ci.yml`; anotar el resultado en `research.md` D1 y dejar el móvil bloqueado para el iPhone real (009)

## Fase 2: Base común

- [X] T005 [P] Añadir Valkey 9.2.2 sin disco ni volumen a `compose.yaml`, con comprobación de salud y `VALKEY_URL` para `api`; la misma variable en `.env.example` y en `apps/api/src/config/env.ts`, con su test
- [X] T006 Instalar `iovalkey` 0.4.0 en `apps/api/package.json` y la conexión en `apps/api/src/valkey/valkey.module.ts`; si no responde, las rutas que la usan dan 503 y el resto de la API sigue
- [X] T007 [P] Valkey real en `apps/api/test/services.ts` (Testcontainers)
- [X] T008 Esquema en `apps/api/src/db/schema.ts` y migración en `apps/api/drizzle/`, según data-model.md: `coincidence.id`, `coincidence.person_a`, `coincidence.person_b`, `coincidence.expires_at`, `dismissal.viewer`, `dismissal.person`, `dismissal.until`, `block.id`, `block.blocker`, `block.blocked`, `block.blocked_hash`, `block.expires_at`, `report.id`, `report.created_at`, `report.reporter`, `report.reported`, `report.reported_hash`, `report.reason`, `report.text` y `report.expires_at`
- [X] T009 Disparador que pone `block.expires_at` y `report.expires_at` (data-model.md) al borrarse la cuenta por cualquier vía, en una migración de `apps/api/drizzle/`, con test de integración en `apps/api/test/database.integration.test.ts`
- [X] T010 [P] Añadir el contrato de la 003 a `apps/api/test/contract.ts`, con sus parámetros
- [X] T011 [P] Módulos `encounters` y `safety` en `.dependency-cruiser.cjs`, comprobado en `scripts/arch-rules.test.mjs`

## Fase 3: Hacerse visible un rato (historia 1, P1)

**Objetivo**: activarlo a mano, ver cuánto queda y ocultarse. **Prueba independiente**: activar, ver la cuenta atrás,
ocultarse, y comprobar que caduca solo y al alejarse.

- [X] T012 [US1] Tests y reglas de la visibilidad en `apps/api/src/modules/encounters/domain/visibility.ts`: duraciones permitidas, solo con la cuenta completa, una por persona
- [X] T013 [US1] Test de integración en `apps/api/test/visibility.integration.test.ts`: cuenta incompleta, caducidad en el servidor, segundo móvil, ocultarse sin dejar claves (SC-006), una posición tardía que no reaparece, Valkey caído y ninguna coordenada en los registros
- [X] T014 [US1] Almacén atómico en `apps/api/src/modules/encounters/adapters/valkey-visibility-store.ts` con las claves de data-model.md, y limpieza cada minuto de `geo` y `seen`
- [X] T015 [US1] Rutas `/v1/visibility` y `/v1/visibility/position` en `apps/api/src/modules/encounters/adapters/visibility.controller.ts`, con un límite de una posición cada 10 s
- [X] T016 [US1] Ocultar y borrar posiciones al borrar la cuenta por cualquier vía en `apps/api/src/modules/account/application/delete-account.ts` y sus limpiezas, y al retirar el consentimiento en `apps/api/src/modules/profile/application/update-me.ts`, con test
- [X] T017 [US1] Generar el cliente en `packages/api-client/` y `apps/api/openapi.json`
- [X] T018 [P] [US1] Tests y reglas del móvil en `apps/app/src/features/visibility/leaving.ts`: dos posiciones fiables seguidas a más de 300 m, un salto suelto no cuenta, «Voy de viaje»
- [X] T019 [P] [US1] Tests y estado en `apps/app/src/features/visibility/visibility-state.ts`: al abrir la app sin tarea en marcha se oculta si la visibilidad es de este móvil y se enseña con «Ocultarme» si es de otro, 409 deja de enviar, sin conexión lo dice, fin de tiempo
- [X] T020 [US1] Completar la tarea en `apps/app/src/features/visibility/location-task.ts`: cada 30 s, sesión en memoria (research D4), ninguna posición guardada ni reenviada, parada si el sistema la reinicia sin la sesión en memoria, y parada al acabar, al alejarse o al cerrar la app a la fuerza
- [X] T021 [US1] Aviso previo y permisos en `apps/app/src/features/visibility/permission-screen.tsx`: para qué, que nadie ve dónde estás, cuándo se borra, no usarlo en casa; negado, aproximado o ubicación apagada, con botón a los ajustes; notificaciones en Android (research D3)
- [X] T022 [US1] Elegir duración y «Voy de viaje» en `apps/app/src/features/visibility/start-screen.tsx`, en 3 toques como máximo desde que se abre la app (SC-001), y el aviso de por qué se terminó
- [X] T023 [US1] Barra con la cuenta atrás y «Ocultarme» en todas las pantallas con sesión, en `apps/app/src/features/visibility/visibility-bar.tsx` y `apps/app/src/app/_layout.tsx`
- [X] T024 [US1] Ocultarse antes de cerrar sesión en `apps/app/src/features/auth/close-session.ts`, con test
- [X] T025 [US1] Flujo `apps/app/.maestro/visibility.yaml`: hacerse visible, bloquear la pantalla, ocultarse y permiso negado

## Fase 4: Coincidir con alguien (historia 2, P1)

**Objetivo**: reconocer que dos personas que encajan han pasado un rato juntas. **Prueba independiente**: con posiciones de
prueba, coinciden si toca y no coinciden si solo se cruzan, si una está oculta o si no encajan.

- [X] T026 [P] [US2] Tests y `canMeet` en `apps/api/src/modules/encounters/domain/can-meet.ts`: cuentas completas, lo que busca cada una, edades en sus límites y bloqueo en cualquiera de los dos sentidos
- [X] T027 [P] [US2] Tests y reglas de las posiciones en `apps/api/src/modules/encounters/domain/position.ts`: precisión, dos saltos imposibles seguidos, simulada a la primera; todos los números de research D6 en este archivo
- [X] T028 [US2] Test de integración en `apps/api/test/encounters.integration.test.ts`: 5 minutos juntos, cruzarse, separarse 3 minutos, ocultarse antes, no encajar, posición simulada o imposible, renovación sin duplicados y dos avisos a la vez
- [X] T029 [US2] Script atómico de búsqueda y rato juntos en `apps/api/src/modules/encounters/adapters/valkey-visibility-store.ts` (research D6)
- [X] T030 [US2] Caso de uso en `apps/api/src/modules/encounters/application/receive-position.ts` y `coincidence` en `apps/api/src/modules/encounters/adapters/drizzle-coincidence-store.ts`

## Fase 5: «Cerca» (historia 3, P1)

**Objetivo**: ver a las personas con las que se ha coincidido. **Prueba independiente**: con coincidencias de prueba, ver las
tarjetas; sin ellas, el estado vacío. No entra en `main` sin la fase 6.

- [X] T031 [US3] Test de integración en `apps/api/test/nearby.integration.test.ts`: solo los campos del contrato, orden que no delata la hora, tandas de 20, fin a las 24 horas, dejar de encajar, cuenta borrada, y foto de alguien sin coincidencia (404 idéntico en todos los casos)
- [X] T032 [US3] Caso de uso y rutas `GET /v1/nearby` y `GET /v1/nearby/{id}/photo` en `apps/api/src/modules/encounters/application/see-nearby.ts` y `apps/api/src/modules/encounters/adapters/nearby.controller.ts`, con `canMeet`
- [X] T033 [US3] Borrado cada hora de lo caducado en `apps/api/src/modules/encounters/adapters/cleanup-timer.ts`, con test
- [X] T034 [P] [US3] Tests y estado de la lista en `apps/app/src/features/nearby/nearby-state.ts`: cargando, vacío oculto, vacío visible, error, tandas y actualización cada 30 s
- [X] T035 [US3] Pantalla en `apps/app/src/app/cerca/index.tsx` y carrusel en `apps/app/src/features/nearby/carousel.tsx` según `docs/diseno.md`, con botones además del gesto, lector de pantalla y sin movimiento si se pide
- [X] T036 [US3] Entrar en «Cerca» al abrir la app con la cuenta completa, y abrir el perfil desde ella, en `apps/app/src/app/_layout.tsx`; ajustar los flujos de Maestro que esperaban el perfil

## Fase 6: Dejar de ver a alguien (historia 4, P1)

**Objetivo**: quitar, bloquear, denunciar y desaparecer. **Prueba independiente**: bloquear a alguien y comprobar que ninguno
vuelve a ver al otro; denunciar y comprobar que queda guardado.

- [X] T037 [P] [US4] Tests y vale cifrado en `apps/api/src/modules/safety/domain/ticket.ts` y `apps/api/src/modules/safety/adapters/ticket-cipher.ts`: caducado, manipulado o de otra persona no sirve (research D9)
- [X] T038 [US4] Test de integración en `apps/api/test/safety.integration.test.ts`: bloqueo en los dos sentidos (SC-009), denuncia y bloqueo en una sola transacción, denunciar tras desaparecer el otro, volver con el mismo correo antes y después de 1 año, y que nada de lo que recibe la otra persona lo delate
- [X] T039 [US4] Bloqueos y denuncias en `apps/api/src/modules/safety/application/` y `apps/api/src/modules/safety/adapters/`, con las rutas `/v1/blocks` y `/v1/reports`; dos denuncias a la misma persona se guardan las dos y el bloqueo no se repite
- [X] T040 [US4] Recuperar bloqueos y denuncias por la huella al hacerse visible, antes de poder coincidir (research D10), vaciando `block.expires_at` y `report.expires_at` (data-model.md), con test, en `apps/api/src/modules/safety/application/recover.ts`
- [X] T041 [US4] «Quitar», deshacer y «Desaparecer de Cerca» en `apps/api/src/modules/encounters/application/`, con test de las 24 horas de `dismissal.until` (data-model.md) y de que el otro no nota nada
- [X] T042 [US4] Acciones de la tarjeta en `apps/app/src/features/nearby/person-actions.tsx`: quitar con deshacer, bloquear avisando de que no se puede deshacer, y «Desaparecer de Cerca» con confirmación, también ofrecido al ocultarse
- [X] T043 [US4] Denunciar en `apps/app/src/features/nearby/report-screen.tsx`, con motivo y texto que no se pierden si falla la conexión, y su estado con test
- [X] T044 [US4] Decir la excepción de FR-015 en la pantalla de borrar la cuenta (`apps/app/src/i18n/es.json`) y en la página web (`apps/api/src/modules/account/adapters/delete-page.ts`)
- [X] T045 [US4] Segunda persona por la API en `apps/app/.maestro/second-person.mjs` y flujos `nearby.yaml` y `block.yaml`: coincidir con 5 minutos reales y `adb emu geo fix`, ver la tarjeta, quitar, bloquear y denunciar

## Fase 7: Cierre

- [X] T046 [P] Prueba de carga en `apps/api/test/load.mjs`: 1.000 personas visibles y 200 en un sitio, 95 % por debajo de 200 ms, en un minuto
- [X] T047 [P] Contraste, objetivos de 44 puntos, lector de pantalla y movimiento reducido en las pantallas nuevas (SC-008), con sus casos en `apps/app/src/ui/contrast.test.ts`
- [X] T048 [P] Documentación en `docs/arquitectura.md` y `docs/instalacion.md`, y en `docs/roadmap.md` los requisitos de la 009: declaración del servicio de ubicación con vídeo, aviso legal y prueba en un iPhone real
- [X] T049 Recorrer `quickstart.md`, y dejar en `specs/003-visibilidad-cercania/checklists/manual.md` lo que hace el propietario con dos móviles: SC-003, SC-004 y SC-007
- [ ] T050 Pruebas del propietario con dos móviles según `checklists/manual.md`; ajustar los números de research D6 con el resultado. No para la fusión, pero la spec no se cierra sin ellas
- [X] T051 Revisión de código y revisión de seguridad; corregir lo que salga

## Fase 8: Seguir visible en Android al cerrar la app (cambio del 2026-12-23, FR-020, FR-021, SC-010)

La medida (T052) hizo innecesario guardar nada más en el móvil: la memoria de la app sigue mientras vive el servicio (D15).

- [X] T052 Medir en el emulador con una versión de usar y tirar: posiciones más de 10 minutos después de quitar la app de las recientes, botón, fin del tiempo, cambio de intervalo y caída del proceso. Resultado en `research.md`, D15 a D17
- [X] T053 El servicio sigue al cerrar la app y termina por hora, servidor o 300 metros, con sus pruebas, en `apps/app/src/features/visibility/location-task.ts`, `visibility.ts` y `visibility-state.ts`
- [X] T054 Módulo propio solo para Android en `apps/app/modules/visibility-service/`: «Ocultarme» en la misma notificación, parada a la hora de fin sin posiciones y cambio de intervalo con la app cerrada
- [X] T055 Si el sistema mata la app y levanta su servicio, se retira al nacer el proceso, en `VisibilityServicePackage.kt`
- [X] T056 Intervalo de 60 segundos tras 5 minutos quieto y vuelta a 30 al moverse, con sus pruebas, en `apps/app/src/features/visibility/interval.ts`
- [X] T057 Textos de la notificación, con la hora de fin, y de qué pasa al cerrar la app en cada sistema, en `es.json` y `start-screen.tsx`
- [X] T058 De extremo a extremo en `apps/app/.maestro/`: cerrar la app y seguir enviando, caída del proceso y «Ocultarme» desde la notificación
- [X] T059 `docs/arquitectura.md`, `checklists/manual.md` (marcas que cierran apps y batería) y revisión de código y de seguridad

## Dependencias

- Fase 1 → 2 → 3 → 4 → 5 → 6 → 7. T009 necesita T008; T006 necesita T005.
- La API de la 4 (T026–T030) y la app de la 3 (T018–T025) pueden ir a la vez después de T017.
- La 5 y la 6 entran en `main` juntas: «Cerca» no se enseña sin bloquear ni denunciar (principio II).

## A la vez

- Fase 2: T005, T007, T010 y T011. Historia 1: T018 y T019. Historia 2: T026 y T027.
- Historia 3: T034 mientras se hace T032. Historia 4: T037 mientras se escribe T038. Cierre: T046, T047 y T048.

## Estrategia

1. Pull request 1: fases 1 a 3. Se puede hacer visible y ocultarse, sin enseñar a nadie.
2. Pull request 2: fase 4. El servidor reconoce coincidencias; siguen sin verse.
3. Pull request 3: fases 5 a 7. «Cerca» con todas sus protecciones.
