# Tareas 007: Seguridad y moderación

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/safety.openapi.yaml](contracts/safety.openapi.yaml), [quickstart.md](quickstart.md).

**Pruebas**: obligatorias por el principio V. En dominio y casos de uso, el test se escribe antes y falla antes del
código.

Formato: `- [ ] T000 [P] [US0] Qué y dónde`. `[P]`: se puede hacer a la vez que otras (archivos distintos, sin
dependencias pendientes). Historias: US1 revisar, US2 dejar fuera, US3 filtrar, US4 reclamar, US5 edad, US6 respuesta y
contacto.

En las rutas, `moderation/` es `apps/api/src/modules/moderation/` y `standing/` es `apps/app/src/features/standing/`.

## Fase 1: Base común

- [X] T001 Esquema en `apps/api/src/db/schema.ts` y migración en `apps/api/drizzle/`, según data-model.md: `report.state`, `report.decided_at`, `report.answer_seen`, `restriction.kind`, `restriction.until`, `restriction.why`, `measure.kind`, `measure.rule`, `measure.note`, `appeal.text`, `appeal.created_at`, `age_check.state`, `age_check.expires_at`, `moderator`, `moderation_session`, `moderation_log`, `kept_evidence`, `profile.rules_version` y `profile.rules_at`
- [X] T002 Tests en `apps/api/test/database.integration.test.ts` y disparadores: las imágenes de `age_check` van a la cola al decidir, caducar o borrar la cuenta (FR-017); `moderation_log` no se puede cambiar (FR-003); nada borra `kept_evidence` (research D9)
- [X] T003 [P] Añadir el contrato de la 007 a `apps/api/test/contract.ts`
- [X] T004 [P] Tests y reglas en `moderation/domain/`: medidas y plazos (FR-005, FR-015), orden y urgencia de las denuncias (FR-004), y cuándo se oculta a alguien (FR-011; research D5)
- [X] T005 [P] Sacar lo común de `apps/api/src/modules/account/adapters/delete-page.ts` a `apps/api/src/pages/`, sin cambiar lo que se ve
- [X] T006 Puertos en `moderation/application/ports.ts` y almacén en `moderation/adapters/drizzle-moderation-store.ts`

## Fase 2: Servidor de dejar fuera (historia 2, P1)

**Objetivo**: una restricción vale en todas partes. **Prueba independiente**: suspender a una cuenta de prueba por el caso de uso.

- [X] T007 [US2] Test en `apps/api/test/standing.integration.test.ts` que recorre todas las rutas del contrato con una cuenta suspendida y otra oculta: solo contestan las permitidas (FR-006, FR-009)
- [X] T008 [US2] `Standing` en `moderation/application/standing.ts`, y consultarlo en `apps/api/src/modules/identity/session.guard.ts` y en la conexión del chat (research D4)
- [X] T009 [US2] Test y cambio en `apps/api/src/modules/encounters/domain/can-meet.ts`: con una restricción nadie se cruza; al empezar se borra su posición de Valkey y se cierra su chat, en menos de 10 segundos (FR-006, SC-003)
- [X] T010 [US2] Suspender termina lo compartido igual que borrar la cuenta. Test en `apps/api/test/suspended-secrecy.integration.test.ts` que compara todas las respuestas de la otra persona en los dos casos (FR-007, SC-004)
- [X] T011 [US2] Ocultar al denunciar en `apps/api/src/modules/safety/adapters/drizzle-safety-store.ts`, en la misma transacción, con test: menor de edad, tercera persona distinta, las repetidas y las de cuentas borradas valen una, y descartar lo devuelve todo (FR-011)
- [X] T012 [US2] Suspender para siempre impide volver con el mismo correo, Google o Apple, también después de borrar la cuenta, 1 año más (FR-010), con test en `apps/api/test/standing.integration.test.ts`
- [X] T013 [US2] `GET /v1/me/standing` y marcar una medida como leída en `moderation/adapters/standing.controller.ts`; test de que nada dice quién denunció, cuándo ni en qué conversación (FR-008)

## Fase 3: Servidor de revisar (historia 1, P1)

**Objetivo**: resolver una denuncia de principio a fin. **Prueba independiente**: denuncias de cada motivo y una cuenta normal que no entra.

- [X] T014 [US1] Comando para autorizar y retirar a quien modera, en `apps/api/src/modules/moderation/moderator.ts`, para que vaya en la imagen, con su clave de autenticación
- [X] T015 [US1] Test en `apps/api/test/moderation-access.integration.test.ts` y entrada en `moderation/adapters/enter-page.ts`: código de un uso de 2 minutos, segundo código que no vale dos veces, intentos limitados, sesión de 8 horas, y 404 en `/moderacion` para los demás (FR-001; research D3)
- [X] T016 [US1] Lista y ficha en `moderation/adapters/moderation-page.ts`, con test de que no aparecen correos, posiciones, a quién busca ni otras conversaciones (FR-002), y de que la foto solo se abre con esa sesión
- [X] T017 [US1] Decidir en `moderation/application/decide.ts`, con test: cada medida, gana la primera decisión, nadie resuelve lo suyo, y todo queda anotado (FR-003, FR-005)
- [X] T018 [US1] Correos de aviso, al llegar una denuncia y al pasarse de plazo, sin datos (FR-004, FR-021), en `moderation/adapters/moderation-timer.ts`, con test
- [X] T019 [US1] «Conservar y comunicar» en `moderation/application/keep-evidence.ts`, con test, y el borrador de `docs/proteccion-menores.md` (FR-016; research D9)

## Fase 4: Servidor de reclamar, edad y respuesta (historias 4, 5 y 6, P2)

**Objetivo**: que quien recibe una medida pueda contestarla. **Prueba independiente**: por la API y la página de moderación.

- [X] T020 [US4] Test en `apps/api/test/appeals.integration.test.ts` y reclamar en `moderation/application/appeals.ts`: una por medida, 6 meses, aceptarla quita la medida y su efecto al momento (FR-015)
- [X] T021 [US5] Test en `apps/api/test/age-check.integration.test.ts` y edad en `moderation/application/age-check.ts`: cifrada, sin metadatos, solo visible para quien modera, borrada al decidir; 14 días sin respuesta o ser menor acaba como en la 002; demostrada, no se vuelve a ocultar por edad (FR-017)
- [X] T022 [US6] Respuesta a quien denunció, sin decir de quién ni qué medida, en `moderation/application/standing.ts`, con test (FR-020)
- [X] T023 [P] [US6] Páginas `/normas`, `/proteccion-menores` y `/contacto` en `moderation/adapters/rules-pages.ts`, legibles sin cuenta (FR-016, FR-018)
- [X] T024 [US6] Aceptar las normas en `moderation/application/accept-rules.ts`; con test (FR-019). No dejar publicar sin ellas va con la pantalla que las acepta (tercera pull request): la app de hoy no sabría aceptarlas
- [X] T025 Limpieza diaria de medidas, anotaciones, reclamaciones y comprobaciones caducadas, y borrado de cuenta, en `moderation/application/clean-up.ts`, con test (data-model.md). Quien borra la cuenta y vuelve con el mismo correo sigue suspendido o con la edad por demostrar
- [X] T026 Test de que ni registros ni correos llevan nombres, textos ni motivos (FR-021); contrato y cliente en `packages/api-client/`; primera pull request con la CI en verde

## Fase 5: Servidor del filtro (historia 3, P1)

**Objetivo**: nada inadecuado se publica solo. **Prueba independiente**: imágenes y textos de prueba, por la API.

- [X] T027 [US3] Esquema y migración de `photo_candidate.state` y `photo_candidate.reason`, que pasa las fotos que ya existen a comprobarse (FR-012; data-model.md), con test en `apps/api/test/database.integration.test.ts`
- [X] T028 [P] [US3] Tests y reglas en `moderation/domain/photo-verdict.ts` y `moderation/domain/words.ts`: publicada, rechazada o dudosa; nombres con insultos, teléfonos o webs; sin tildes ni letras cambiadas (research D2, D6)
- [X] T029 [P] [US3] Descarga de los tres modelos con versión y huella fijas en `apps/api/scripts/fetch-models.mts` y en `apps/api/Dockerfile`, y las frases de violencia ya convertidas, con el modo de repetirlo
- [X] T030 [US3] Los modelos en `moderation/adapters/onnx-photo-checker.ts`, sin red (FR-013), con test: retrato, silueta sin cara y un arma
- [X] T031 [US3] Foto en espera en `apps/api/src/modules/profile/application/set-photo.ts` y comprobación en segundo plano en `moderation/application/check-photos.ts`, con test: nadie más la ve, la anterior sigue, se retoma tras reiniciar, y si el filtro falla espera (FR-012)
- [X] T032 [US3] Pedir revisión y las fotos dudosas en la página de moderación, con test
- [X] T033 [US3] Nombre rechazado en `apps/api/src/modules/profile/application/update-me.ts` y `covered` solo para quien recibe el mensaje, sin guardarlo ni avisar, en `apps/api/src/modules/chat/`, con test (FR-014)
- [X] T034 [P] [US3] Comando para medir el acierto con una carpeta de imágenes, en `apps/api/scripts/measure-filter.ts`, que solo escribe porcentajes (SC-006)
- [X] T035 Retrato dibujado para las pruebas en `apps/app/.maestro/photo.jpg`, que el filtro publica; contrato y cliente; segunda pull request con la CI en verde (SC-005)

## Fase 6: App

**Objetivo**: entender qué pasa y qué se puede hacer. **Prueba independiente**: cada estado, en el emulador.

- [X] T036 [US2] Tests del estado en `standing/standing-state.test.ts` y pantallas de oculto, suspendido y aviso en `standing/`, por encima de todo lo demás, con salir y borrar la cuenta (FR-008, FR-009)
- [X] T037 [US4] Reclamar y leer la respuesta en `standing/appeal-screen.tsx`, sin perder lo escrito si falla la conexión
- [X] T038 [US5] Demostrar la edad en `standing/age-check-screen.tsx`, con el ejemplo de cómo tapar el documento
- [X] T039 [US3] Comprobándose, en revisión y rechazada en `apps/app/src/features/photo/`, con elegir otra y pedir revisión; nombre rechazado en el registro y en el perfil
- [X] T040 [US3] Mensaje tapado, con «Ver» y «Denunciar», en `apps/app/src/features/chat/`
- [X] T041 [US6] Aceptar las normas al abrir la cuenta y cuando cambian; normas y contacto a 2 toques en el perfil; respuesta a una denuncia (FR-018, FR-019, FR-020). En el servidor, sin la versión actual de las normas no se publica foto, nombre, mirada, marca ni mensaje, ni se hace nadie visible, con test
- [X] T042 [US1] «Moderación» en el perfil de quien modera, con el código y su cuenta atrás, en `standing/moderation-code-screen.tsx`
- [X] T043 Flujos de extremo a extremo de las historias 1, 2 y 3 en `apps/app/.maestro/`, y en `run-e2e.sh`

## Fase 7: Cierre

- [X] T044 Accesibilidad: contraste, 44 puntos, lector de pantalla, letra al máximo, modo oscuro y movimiento reducido, en la app y en las páginas (SC-008)
- [ ] T045 Revisión de código y de seguridad de todo lo añadido; corregir lo que salga
- [X] T046 [P] `docs/arquitectura.md`, `docs/instalacion.md`, `docs/diseno.md` y `checklists/manual.md`, con SC-001, SC-002 y SC-007 para el propietario
- [ ] T047 `pnpm check`, `HANDOFF.md`, hoja de ruta y tercera pull request con la CI en verde

## Orden

La fase 1 va antes que todas. La 2 va antes que la 3, que la necesita para decidir. La 4 va después de la 3. La 5 solo necesita la
1 y la página de la 3. La 6 necesita la 4 y la 5. Dentro de cada fase, los tests van antes que su código.

**Mínimo que ya protege**: fases 1 a 3, revisar denuncias y apartar a quien hace daño.
