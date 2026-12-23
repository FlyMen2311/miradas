# Tareas 005: Chat y contactos

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/chat.openapi.yaml](contracts/chat.openapi.yaml), [quickstart.md](quickstart.md).

**Pruebas**: obligatorias por el principio V. En dominio y casos de uso, el test se escribe antes y falla antes del
código.

Formato: `- [X] T000 [P] [US0] Qué y dónde`. `[P]`: se puede hacer a la vez que otras (archivos distintos, sin
dependencias pendientes). Historias: US1 escribirse, US2 saber que me han escrito, US3 dejar de hablar.

En las rutas, `chat/` es `apps/api/src/modules/chat/` y `encounters/` es `apps/api/src/modules/encounters/`.

## Fase 1: Base común

- [X] T001 Esquema en `apps/api/src/db/schema.ts` y migración en `apps/api/drizzle/`, según data-model.md: `mutual.hash_a`, `mutual.hash_b`, `mutual.read_a`, `mutual.read_b`, `message.id`, `message.mutual`, `message.number`, `message.sender`, `message.body`, `message.sent_at`, `ended_chat.id`, `ended_chat.keeper`, `ended_chat.person`, `ended_chat.person_hash`, `ended_chat.name`, `ended_chat.messages`, `ended_chat.ends_at`, `apart.person_a`, `apart.person_b`, `apart.until` y `report.messages`
- [X] T002 Test en `apps/api/test/database.integration.test.ts` y función `end_contact` en una migración de `apps/api/drizzle/`: copia para quien se queda si había mensajes, y borra la pareja; la llaman el disparador del bloqueo, que sustituye al de la 004, y uno nuevo antes de borrar una cuenta (research D5; FR-008, FR-011, FR-017)
- [X] T003 [P] Añadir el contrato de la 005 a `apps/api/test/contract.ts`, con sus parámetros, y `unreadChats` en `getLooks`
- [X] T004 [P] Tests y reglas en `chat/domain/message.ts`: recortar, 1 a 1.000 caracteres Unicode, caracteres de control, 30 por minuto, 10 seguidos sin respuesta y 7 días (FR-004, FR-013; research D8 y D10)
- [X] T005 [P] Test y regla de los 30 días sin verse en `encounters/domain/can-meet.ts` (FR-009; research D7)
- [X] T006 Puertos en `chat/application/ports.ts`, almacén en `chat/adapters/drizzle-chat-store.ts` y módulo en `chat/chat.module.ts`, con la regla de `.dependency-cruiser.cjs` si hace falta

## Fase 2: Servidor de escribirse y de las novedades (historias 1 y 2, P1)

**Objetivo**: los mensajes llegan una vez, en orden y solo a quien toca. **Prueba independiente**: dos cuentas que se han
mirado y una tercera, por la API.

- [X] T007 [US1] Test de integración en `apps/api/test/chat.integration.test.ts`: solo quienes se han mirado (FR-001), una tercera persona recibe lo mismo que si no existiera (FR-002, SC-004), texto no válido, los dos límites también con dos móviles a la vez (FR-013) y quien ya no encaja sigue pudiendo hablar
- [X] T008 [US1] Enviar en `chat/application/send-message.ts` y `chat/adapters/chat.controller.ts`: identificador del móvil, número correlativo con la pareja bloqueada y huellas en el primer mensaje (FR-003; research D3 y D4)
- [X] T009 [US1] Test en `apps/api/test/chat-delivery.integration.test.ts`: 1.000 envíos con cortes y repeticiones, sin perder ni duplicar ninguno y con el mismo orden para los dos (SC-003)
- [X] T010 [US1] Leer por páginas en `chat/application/see-chat.ts`, con test: los últimos 50, anteriores y siguientes
- [X] T011 [US2] Lista con el último mensaje y las conversaciones sin leer en `chat/application/see-chats.ts`, y `unreadChats` en `GET /v1/looks`, con test de orden, páginas y número (FR-007)
- [X] T012 [US2] Marcar como leído en `chat/application/read-chat.ts`, que nunca baja, con test: vale en otro móvil y ninguna respuesta ni aviso a quien escribió cambia (FR-005, SC-005)
- [X] T013 [US1] Fijar `@nestjs/websockets` y `@nestjs/platform-ws` en `apps/api/package.json`, y `/v1/live` en `chat/adapters/live.gateway.ts` con el puerto `Notices`: sesión al conectar y cada minuto, 5 conexiones por persona, lo recibido se ignora y ningún aviso lleva texto (research D2)
- [X] T014 [US1] Test en `apps/api/test/live.integration.test.ts`: sin sesión no entra, al cerrar la sesión se corta, y 100 mensajes de prueba avisados y leídos, el 95 % en menos de 2 segundos (SC-002)

## Fase 3: Servidor de dejar de hablar (historia 3, P1)

**Objetivo**: salir es definitivo y no se explica, y se puede denunciar después. **Prueba independiente**: comparar lo que ve
quien se queda en los cuatro finales.

- [X] T015 [US3] Test en `apps/api/test/chat-secrecy.integration.test.ts` que compara todas las respuestas y avisos a quien se queda entre deshacer, bloquear, denunciar y borrar la cuenta (FR-008, SC-005)
- [X] T016 [US3] Deshacer en `chat/application/end-chat.ts`, con test: vale para los dos, repetirlo da lo mismo, no se ven en «Cerca» en 30 días (FR-009) y un mensaje a la vez entra en la copia o no entra (research D4)
- [X] T017 [US3] Conversaciones terminadas en `chat/application/see-ended-chats.ts`, con el pase para denunciar; sin foto, mensajes, motivo ni fecha
- [X] T018 [US3] Copiar los últimos 50 mensajes en la denuncia en `apps/api/src/modules/safety/adapters/drizzle-safety-store.ts`, con test en `apps/api/test/safety.integration.test.ts`: conversación abierta, terminada, de una cuenta borrada, corta y vacía (FR-016)
- [X] T019 [US3] Limpieza en `chat/adapters/cleanup-timer.ts`, con test: copias de más de 7 días, mensajes de denuncias de más de 1 año y `apart` pasado (SC-006)
- [X] T020 Test de que ni registros ni direcciones llevan texto, nombre ni correo (FR-012), en `apps/api/test/chat-secrecy.integration.test.ts`; generar `apps/api/openapi.json` y `packages/api-client/`

## Fase 4: App, escribirse y las novedades (historias 1 y 2)

- [X] T021 [P] [US1] Tests y estado de la conversación en `apps/app/src/features/chat/chat-state.ts`: pendientes, enviados, fallidos, reintentar, unir páginas, días y límites
- [X] T022 [P] [US1] Tests y conexión en `apps/app/src/features/live/live.ts`: solo con la app delante, esperas de 1 a 30 segundos y volver a preguntar al reconectar
- [X] T023 [US1] Conversación en `apps/app/src/app/miradas/[id].tsx` y `apps/app/src/features/chat/chat-screen.tsx`: burbujas, horas por días (FR-006), escribir con el teclado abierto, cargando, vacía, error y terminada; enlaces como texto
- [X] T024 [US1] Aviso de seguridad la primera vez que se abre en `apps/app/src/features/chat/safety-note.tsx` (FR-014), y límites explicados
- [X] T025 [US1] «Escribir» en `apps/app/src/features/looks/mutual-screen.tsx` y abrir la conversación con 1 toque desde «Miradas» (SC-001); quitar la frase de que hablar llegará más adelante
- [X] T026 [US2] Último mensaje y sin leer en `apps/app/src/features/looks/sections.tsx`, sin depender solo del color, y número del menú con miradas y conversaciones en `apps/app/src/ui/section-menu.tsx`

## Fase 5: App, dejar de hablar (historia 3)

- [X] T027 [US3] Menú de la conversación con «Deshacer contacto», bloquear y denunciar a un toque, también en la lista (FR-010); la confirmación dice lo de los 7 días
- [X] T028 [US3] Decir antes de denunciar que se mandan los últimos 50 mensajes y que se guardan 1 año, solo si los hay, en la pantalla de denuncia de la 003
- [X] T029 [US3] «Conversaciones terminadas» en `apps/app/src/features/chat/ended-chats.tsx`, con denunciar
- [X] T030 [US3] Decir los 7 días al borrar la cuenta en `apps/app/src/features/profile/delete-account-screen.tsx` y en `apps/api/src/modules/account/adapters/delete-page.ts` (FR-011); textos en `apps/app/src/i18n/es.json`
- [ ] T031 [US3] La segunda persona escribe y termina en `apps/app/.maestro/second-person.mjs`, y flujos `chat.yaml` y `chat-end.yaml` en `apps/app/.maestro/`: las tres historias P1 en el emulador

## Fase 6: Cierre

- [ ] T032 [P] Contraste, 44 puntos, lector de pantalla, letra al máximo, pantalla corta con teclado y movimiento reducido (SC-007), con sus casos en `apps/app/src/ui/contrast.test.ts`
- [X] T033 [P] Documentación en `docs/arquitectura.md`, `docs/diseno.md` y `docs/roadmap.md`: WebSocket, datos en la UE y que no es cifrado de extremo a extremo (FR-015), para la 009
- [ ] T034 Recorrer `quickstart.md` con dos emuladores y dejar en `specs/005-chat-contactos/checklists/manual.md` el repaso del propietario
- [ ] T035 Revisión de código y revisión de seguridad; corregir lo que salga

## Dependencias

- Fase 1 → 2 → 3 → 4 → 5 → 6. T002 necesita T001; T006 necesita T001 y T004. T008 necesita T006. T014 necesita T008 y T013.
  T015 necesita T016, T017 y T018 para pasar. T020 cierra el servidor.
- Las fases 4 y 5 entran en `main` juntas: nadie puede escribir sin que se pueda salir, bloquear y denunciar.

## A la vez

- Fase 1: T003, T004 y T005. Fase 4: T021 y T022. Cierre: T032 y T033.

## Estrategia

1. Pull request 1: fases 1 a 3. El servidor sabe de mensajes; en la app no cambia nada.
2. Pull request 2: fases 4 a 6. Escribir, leer y salir, con sus protecciones.
