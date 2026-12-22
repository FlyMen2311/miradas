# Tareas 002: Identidad y perfil

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/me.openapi.yaml](contracts/me.openapi.yaml), [quickstart.md](quickstart.md).

**Pruebas**: obligatorias por el principio V. En dominio y casos de uso, el test se escribe antes y falla antes del
código.

Formato: `- [ ] T000 [P] [US0] Qué y dónde`. `[P]`: se puede hacer a la vez que otras (archivos distintos, sin
dependencias pendientes). Historias: US1 entrar, US2 mayores de 18, US3 preguntas, US4 foto, US5 cerrar sesión, US6
borrar. Orden: 1 (correo), 2, 3, 4, 6, 5 y al final Google y Apple (US1), que necesitan cuentas del propietario.

## Fase 1: Preparación

- [X] T001 Instalar las dependencias de la API con versiones exactas en `apps/api/package.json`: better-auth, @better-auth/expo, drizzle-orm, drizzle-kit, sharp, @fastify/multipart, @aws-sdk/client-s3 y nodemailer (plan, Contexto técnico), y decidir sus `allowBuilds` en `pnpm-workspace.yaml`
- [X] T002 [P] Añadir RustFS 1.1.0 y Mailpit 1.35.1 a `compose.yaml`, en puertos de `127.0.0.1` que no choquen con Cuidacola, con comprobación de salud, y dar al servicio `api` las variables de sesión, huella, correo y almacén (valores de desarrollo), para que `docker compose up` y el trabajo `stack` de la CI sigan funcionando
- [X] T003 [P] Añadir a `.env.example` las variables de sesión, huella, correo y almacén, y validarlas en `apps/api/src/config/env.ts` sin mostrar nunca sus valores, con sus tests en `apps/api/src/config/env.test.ts`
- [X] T004 [P] Extender `.dependency-cruiser.cjs` si hace falta para los módulos `identity`, `profile` y `account`, y comprobarlo rompiendo una regla a propósito

## Fase 2: Base común

- [X] T005 Esquema en `apps/api/src/db/schema.ts` y primera migración en `apps/api/drizzle/`: las tablas de Better Auth y `user.completed_at`, `user.last_seen_at`, `user.inactivity_warned_at` (data-model.md)
- [X] T006 Conexión y aplicación de migraciones al arrancar en `apps/api/src/db/database.module.ts`, copiando `drizzle/` en `apps/api/Dockerfile`
- [X] T007 [P] Utilidades de integración con PostgreSQL, RustFS y Mailpit reales en `apps/api/test/services.ts` (Testcontainers)
- [X] T008 [P] Reloj inyectable en `apps/api/src/clock.ts`, para probar plazos

## Fase 3: Historia 1, abrir una cuenta por correo (P1)

**Objetivo**: crear una cuenta y volver a entrar con un código por correo.
**Prueba independiente**: desde la bienvenida, crear la cuenta, cerrar la app, abrirla y seguir dentro.

- [X] T009 [US1] Test de integración en `apps/api/test/auth-email.integration.test.ts`: código por correo, código malo, caducado, quinto intento, mismo correo devuelve la misma cuenta, límite de envíos y ningún correo en los registros (FR-012, FR-013)
- [X] T010 [US1] Envío de correo por SMTP con textos en español en `apps/api/src/modules/identity/mailer.ts`
- [X] T011 [US1] Configurar Better Auth (emailOTP, sesión de 90 días que se alarga al usarse, límites en base de datos, `disableImplicitLinking`, plugin `expo`) en `apps/api/src/modules/identity/auth.ts` (research D3, D4)
- [X] T012 [US1] Montar `/v1/auth/*` en Fastify en `apps/api/src/app.ts` y el guardián de sesión en `apps/api/src/modules/identity/session.guard.ts`
- [X] T013 [US1] Cliente de cuentas con `expo-secure-store` en `apps/app/src/features/auth/auth-client.ts`, instalando antes con `expo install` better-auth, @better-auth/expo, expo-secure-store, expo-network y expo-web-browser; el cliente de `@miradas/api-client` manda la cookie de la sesión en cada petición
- [X] T014 [P] [US1] Test de la máquina de estados de entrar (correo, código, error, reintento sin perder lo escrito) en `apps/app/src/features/auth/sign-in-state.test.ts`
- [X] T015 [US1] Estados en `apps/app/src/features/auth/sign-in-state.ts` y pantallas de correo y código en `apps/app/src/app/entrar/`, con textos en `apps/app/src/i18n/es.json`; al llegar al límite de envíos, decir cuándo se puede volver a pedir el código
- [X] T016 [US1] Enlazar «Crear cuenta» y «Ya tengo cuenta» desde `apps/app/src/features/welcome/welcome-screen.tsx` y decidir la primera pantalla según la sesión en `apps/app/src/app/_layout.tsx`

**Punto de control**: se crea una cuenta y se vuelve a entrar, en la API y en la app.

## Fase 4: Historia 2, solo mayores de 18 (P1)

**Prueba independiente**: una fecha de 17 años no pasa, y el mismo correo tampoco después.

- [X] T017 [US2] Test de dominio en `apps/api/src/modules/profile/domain/age.test.ts`: 18 cumplidos hoy, mañana, 29 de febrero y fecha UTC (research D5; data-model.md `profile.birth_date`)
- [X] T018 [US2] Regla en `apps/api/src/modules/profile/domain/age.ts`
- [X] T019 [US2] Test de integración en `apps/api/test/underage.integration.test.ts`: cuenta borrada, huella sin datos personales, reintento rechazado con el mismo correo, permitido pasado un año, fecha no modificable (data-model.md `blocked_identity.hash`, `blocked_identity.expires_at`)
- [X] T020 [US2] Tablas `profile` y `blocked_identity` en `apps/api/src/db/schema.ts` y su migración; `name`, `gender` y `birth_date` pueden estar vacíos hasta terminar el registro (data-model.md `profile.name`, `profile.gender`, `profile.birth_date`)
- [X] T021 [US2] Caso de uso de fecha de nacimiento y bloqueo con HMAC en `apps/api/src/modules/profile/application/set-birth-date.ts` y sus adaptadores, consultado antes de crear cuentas en `apps/api/src/modules/identity/auth.ts`; `PUT /v1/me/birth-date`
- [X] T022 [US2] Pantalla de fecha de nacimiento y la de «no puedes registrarte» en `apps/app/src/app/registro/`

## Fase 5: Historia 3, quién soy y a quién quiero conocer (P1)

**Prueba independiente**: completar las preguntas y cambiarlas después desde el perfil.

- [X] T023 [US3] Tests de dominio en `apps/api/src/modules/profile/domain/preference.test.ts` y `completion.test.ts`: consentimiento obligatorio, retirada, edades y cuándo una cuenta está completa (data-model.md `preference.seeks`, `preference.consent_at`, `preference.consent_version`, `preference.age_min`, `preference.age_max`, `profile.name`, `profile.gender`, `profile.second_chance`, `user.completed_at`)
- [X] T024 [US3] Reglas en `apps/api/src/modules/profile/domain/` y tabla `preference` con su migración
- [X] T025 [US3] Test de integración en `apps/api/test/me.integration.test.ts`: contrato de `contracts/me.openapi.yaml`, 401 sin sesión y nadie lee ni cambia lo de otro (FR-006, SC-006), y ningún nombre, fecha ni respuesta en los registros (FR-012)
- [X] T026 [US3] Casos de uso y controlador de `GET /v1/me`, `PUT /v1/me/profile`, `PUT` y `DELETE /v1/me/seeks` y `PUT /v1/me/age-range` en `apps/api/src/modules/profile/`
- [X] T027 [US3] Unir los dos contratos en `apps/api/test/contract.ts` y `openapi.test.ts`, y regenerar `apps/api/openapi.json` y `packages/api-client` con `pnpm api:generate`
- [X] T028 [P] [US3] Test del orden y la reanudación del registro en `apps/app/src/features/register/steps.test.ts` (lo respondido no se pierde; se sigue donde se dejó)
- [X] T029 [US3] Pasos en `apps/app/src/features/register/steps.ts` y una pantalla por pregunta en `apps/app/src/app/registro/`, con la fecha de nacimiento la primera y el consentimiento explícito antes de la orientación
- [X] T030 [US3] Pantalla de perfil para cambiar respuestas y retirar el consentimiento en `apps/app/src/app/perfil/`

## Fase 6: Historia 4, mi foto (P1)

**Prueba independiente**: subir una foto con ubicación y comprobar que la guardada no lleva metadatos.

- [X] T031 [US4] Test de integración en `apps/api/test/photo.integration.test.ts`: sin metadatos, orientación aplicada, archivo que no es imagen (415), más de 10 MB (413), imagen gigante en píxeles, la anterior se borra y solo su dueño la ve (SC-004; data-model.md `photo.object_key`)
- [X] T032 [US4] Tablas `photo` y `pending_object_deletion` y su migración; almacén S3 en `apps/api/src/modules/profile/adapters/s3-photo-store.ts`, que crea el contenedor de fotos si no existe
- [X] T033 [US4] Limpieza con `sharp` y `PUT`/`GET /v1/me/photo` en `apps/api/src/modules/profile/`
- [X] T034 [US4] Instalar con `expo install` expo-image-picker y expo-image-manipulator; textos de permiso y solo el de cámara en `apps/app/app.json`, y actualizar la lista de permisos de `.github/workflows/ci.yml` (FR-011)
- [X] T035 [US4] Pantalla de foto (cámara o galería, recortar, ver, explicar cómo dar el permiso) en `apps/app/src/app/registro/foto.tsx` y cambiarla desde el perfil

**Punto de control**: el registro completo dura menos de 3 minutos (SC-001).

## Fase 7: Historia 6, borrar mi cuenta (P1)

**Prueba independiente**: borrar una cuenta desde la app y otra desde la web, y no queda nada.

- [ ] T036 [US6] Test de integración en `apps/api/test/delete-account.integration.test.ts`: ninguna fila ni objeto, sesión inválida, el mismo correo empieza de cero, fallo del almacén que se reintenta (SC-005)
- [ ] T037 [US6] Caso de uso y `DELETE /v1/me` en `apps/api/src/modules/account/`
- [ ] T038 [US6] Página `/borrar-cuenta` en `apps/api/src/modules/account/adapters/delete-page.ts`, con código por correo, sin datos en la dirección y sin decir si el correo tiene cuenta, explicando qué correo poner a quien lo ocultó con Apple o cómo borrarla desde la app; su test
- [ ] T039 [US6] Borrar desde el perfil con confirmación en `apps/app/src/app/perfil/borrar.tsx`
- [ ] T040 [US6] Tests con reloj adelantado y tarea diaria en `apps/api/src/modules/account/application/cleanup.ts`: sin terminar a los 7 días (nunca una que estuvo completa), bloqueos al año, aviso y borrado a los 2 años, objetos pendientes, y un solo ejecutor con bloqueo de PostgreSQL (FR-009, FR-014, SC-008; data-model.md `user.last_seen_at`, `user.inactivity_warned_at`); de `pending_object_deletion` solo borra lo anotado hace más de una hora, para no cruzarse con una subida en curso

## Fase 8: Historia 5, cerrar sesión (P2)

- [ ] T041 [US5] Test de integración en `apps/api/test/session.integration.test.ts`: la sesión cerrada no vale, caduca a los 90 días sin uso y se alarga al usarse (FR-008)
- [ ] T042 [US5] Cerrar sesión en `apps/app/src/app/perfil/index.tsx`, borrando lo guardado en el móvil

## Fase 9: Google y Apple (historia 1)

**Necesita** del propietario: proyecto de Google Cloud y cuenta de Apple Developer (plan).

- [ ] T043 [US1] Test de integración con un verificador de tokens de prueba en `apps/api/test/social.integration.test.ts`: cuenta nueva, mismo correo que no se une solo, unión tras el código, menor bloqueado y Apple sin correo la segunda vez
- [ ] T044 [US1] Proveedores Google y Apple en `apps/api/src/modules/identity/auth.ts`; añadir `/sign-in/social` a las rutas servidas de `identity/auth.route.ts`, con su test
- [ ] T045 [US1] Tabla `apple_token`, `PUT /v1/me/apple-authorization`, cifrado y revocación al borrar en `apps/api/src/modules/account/`, con test (research D6; data-model.md `apple_token.refresh_token`)
- [ ] T046 [US1] Botones de Google y de Apple (solo iPhone) en `apps/app/src/features/auth/social.ts`, cargados solo si el módulo nativo existe, unión de cuentas con el código, y envío del código de autorización de Apple a `PUT /v1/me/apple-authorization`
- [ ] T047 [US1] Configurar en `apps/app/app.json` los plugins de Google y Apple y documentar la compilación de desarrollo en `docs/instalacion.md`

## Fase 10: Cierre

- [ ] T048 [P] Flujos de Maestro en `apps/app/.maestro/`: registro por correo (código leído de Mailpit), menor de 18, preguntas, foto y borrado; y `run-e2e.sh` con los servicios nuevos
- [ ] T049 [P] Revisar en las pantallas nuevas los estados de cargando, vacío, error y éxito, el lector de pantalla, la letra grande, el contraste y los 44 puntos, y que el registro completo dura menos de 3 minutos (SC-001); anotar en `specs/002-identidad-perfil/checklists/manual.md` (SC-007)
- [ ] T050 [P] Actualizar `docs/instalacion.md`, `docs/arquitectura.md` y `HANDOFF.md`
- [ ] T051 Recorrer `quickstart.md`, `/code-review` y `/security-review` sobre la rama, y corregir; y en `apps/api/test/openapi.test.ts`, exigir que lo servido sea exactamente lo aprobado, ya con todas las rutas

## Dependencias y orden

Fases 1 y 2 antes que todo. Luego, en este orden: US1 por correo → US2 → US3 → US4 → US6 → US5 → Google y Apple →
cierre. US6 usa la foto de US4; US5 solo necesita US1.

**En paralelo**: T002, T003 y T004; T007 y T008; en cada historia, el test de la app a la vez que la API.

**Primera entrega útil**: fases 1 a 3 (entrar con correo). Nada de esto se publica antes de la 007 y la 009.
