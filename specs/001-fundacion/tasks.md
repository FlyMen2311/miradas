# Tareas 001: Fundación

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/health.openapi.yaml](contracts/health.openapi.yaml), [quickstart.md](quickstart.md).

**Pruebas**: obligatorias por el principio V. En dominio y casos de uso, el test se escribe antes y falla antes del
código.

Formato: `- [ ] T000 [P] [US0] Qué y dónde`. `[P]`: se puede hacer a la vez que otras (archivos distintos, sin
dependencias pendientes). `[US1]` a `[US4]`: historias de la spec. Orden de historias: 1, 3, 2, 4 (la 2 necesita la API
de la 3).

## Fase 1: Preparación

- [x] T001 Fijar Node 26 y pnpm 12.30 en `mise.toml` y declarar el espacio de trabajo en `pnpm-workspace.yaml` (`apps/*`, `packages/*`)
- [x] T002 Crear `package.json` raíz con los scripts `lint`, `format`, `typecheck`, `arch`, `test`, `build`, `specs`, `api:generate` y `check`, y `tsconfig.base.json` estricto
- [x] T003 [P] Configurar Biome en `biome.json` (formato y reglas para TypeScript, JSON y CSS)
- [x] T004 [P] Configurar lefthook en `lefthook.yml`: Biome y gitleaks antes del commit, commitlint en el mensaje
- [x] T005 [P] Crear `.env.example` con `DATABASE_URL`, `PORT`, `MIRADAS_API_BIND` y `EXPO_PUBLIC_API_URL`, y ampliar `.gitignore` y `.dockerignore`

## Fase 2: Base común

- [x] T006 Crear `packages/design-tokens/theme.css` con todos los tokens de `docs/diseno.md` en claro y oscuro con `light-dark()`, y su `package.json`
- [x] T007 [P] Escribir `docs/arquitectura.md`: stack, versiones de research D1, estructura del plan y reglas hexagonales
- [x] T008 [P] Configurar dependency-cruiser en `.dependency-cruiser.cjs`: `domain/` solo importa `domain/`; `application/` solo `domain/` y `application/`; nada importa `adapters/` salvo el módulo

**Punto de control**: `pnpm check` corre (aunque aún haya poco que comprobar).

## Fase 3: Historia 1, abrir la app (P1)

**Objetivo**: la bienvenida de Brisa en Android e iOS, en claro y en oscuro, accesible.
**Prueba independiente**: abrir la app en un Android y en un iPhone (Expo Go) y ver la bienvenida.

- [x] T009 [US1] Crear la app Expo SDK 58 en `apps/app` con Expo Router, TypeScript estricto, solo Android e iOS en vertical (`app.json`), sin permisos, y Metro en el puerto 8091 (FR-001, FR-006, FR-009)
- [x] T010 [US1] Instalar con `expo install` Reanimated, react-native-svg, expo-blur, expo-font, la fuente Plus Jakarta Sans, lucide-react-native, expo-localization, i18next y react-i18next en `apps/app/package.json`
- [x] T011 [US1] Configurar Uniwind con el tema `system` en `apps/app/metro.config.js` y `apps/app/src/global.css`, importando `@miradas/design-tokens/theme.css` (FR-002, research D2)
- [x] T012 [P] [US1] Configurar i18next en `apps/app/src/i18n/index.ts` con los textos de la bienvenida en `apps/app/src/i18n/es.json` (FR-003, research D12)
- [x] T013 [P] [US1] Componente `BlobBackground` en `apps/app/src/ui/blob-background.tsx`: tres degradados radiales SVG movidos con Reanimated, quietos con movimiento reducido (FR-010, research D4)
- [x] T014 [P] [US1] Test de la regla del cristal en `apps/app/src/ui/glass-support.test.ts`: desenfoque en iOS y en Android 12 o superior, color sólido en Android 11 o inferior
- [x] T015 [US1] Regla del cristal en `apps/app/src/ui/glass-support.ts` y componente `GlassPanel` en `apps/app/src/ui/glass-panel.tsx` con `expo-blur` y el color sólido de respaldo (FR-010, research D3)
- [x] T016 [P] [US1] Componentes `Button` y `Text` en `apps/app/src/ui/` con los tokens, objetivo táctil de 44 pt o más y etiquetas para el lector de pantalla (SC-003)
- [x] T017 [US1] Pantalla de bienvenida en `apps/app/src/features/welcome/welcome-screen.tsx`: nombre, frase, «Crear cuenta» y «Ya tengo cuenta» en un panel de cristal sobre el fondo; al tocar un botón, aviso de «aún no disponible»; entrada animada que se omite con movimiento reducido
- [x] T018 [US1] Raíz en `apps/app/src/app/_layout.tsx` (fuentes, i18n, tema según el sistema, barra de estado) y ruta `apps/app/src/app/index.tsx` con la bienvenida
- [x] T019 [US1] Flujo de Maestro `apps/app/.maestro/welcome.yaml`: ve el nombre, la frase y los dos botones; toca uno y ve el aviso
- [ ] T020 [US1] Comprobar a mano en un Android y en un iPhone con Expo Go: claro, oscuro, cambio de modo con la app abierta, letra grande, lector de pantalla, movimiento reducido y pantalla de 360 puntos de ancho; anotar el resultado en `specs/001-fundacion/checklists/manual.md`

**Punto de control**: la historia 1 funciona sola, sin servidor (el aviso de la historia 2 aún no existe).

## Fase 4: Historia 3, arrancar el proyecto con una orden (P1)

**Objetivo**: PostgreSQL y la API arrancan con una orden, a la vez que Cuidacola.
**Prueba independiente**: `docker compose up --build --wait` y `curl http://127.0.0.1:3100/v1/health`.

- [x] T021 [US3] Crear la API NestJS 12 sobre Fastify en `apps/api` (`package.json`, `tsconfig.json`, `vitest.config.ts`) con `src/main.ts`: prefijo `/v1`, OpenAPI y escucha en `PORT`
- [x] T022 [US3] Validar la configuración con Zod en `apps/api/src/config/env.ts`; la API no arranca si falta una variable o es incorrecta
- [x] T023 [P] [US3] Test del dominio en `apps/api/src/modules/health/domain/health-status.test.ts`: `ok` solo si todas las sondas están en `ok`
- [x] T024 [P] [US3] Test del caso de uso en `apps/api/src/modules/health/application/check-health.test.ts` con una sonda falsa: sana, caída y lenta (más de 2 s)
- [x] T025 [US3] Dominio en `apps/api/src/modules/health/domain/health-status.ts` y caso de uso con el puerto `DatabaseProbe` en `apps/api/src/modules/health/application/check-health.ts` (FR-004, research D5)
- [x] T026 [US3] Adaptadores en `apps/api/src/modules/health/adapters/`: sonda de PostgreSQL con `SELECT 1` y límite de 2 s, y controlador `GET /health` que responde 200 o 503 según el contrato
- [x] T027 [US3] Test de integración en `apps/api/test/health.integration.test.ts` con Testcontainers: con PostgreSQL 18 real responde 200; con la base de datos parada, 503; la respuesta cumple `contracts/health.openapi.yaml`
- [x] T028 [US3] `apps/api/Dockerfile` en varias etapas, con usuario sin privilegios y comprobación de salud
- [x] T029 [US3] `compose.yaml` con el proyecto `miradas`: PostgreSQL 18 en `127.0.0.1:5442` y la API en `${MIRADAS_API_BIND:-127.0.0.1}:3100`, ambos con comprobación de salud (FR-006, research D7 y D8)
- [x] T030 [US3] Comprobar a mano que Miradas y Cuidacola arrancan a la vez y que `curl` a `/v1/health` da `ok`

**Punto de control**: la historia 3 funciona sola.

## Fase 5: Historia 2, saber si el servicio funciona (P1)

**Objetivo**: la app avisa si no llega al servidor y deja reintentar.
**Prueba independiente**: apagar la API y abrir la app.

- [x] T031 [US2] Generar el contrato `apps/api/openapi.json` desde la API y el cliente en `packages/api-client` con `@hey-api/openapi-ts` (script `api:generate`); el contrato generado coincide con `contracts/health.openapi.yaml`
- [x] T032 [P] [US2] Test de la máquina de estados en `apps/app/src/features/server-status/server-status.test.ts`: 200 da `listo`; 503, error de red y 10 s dan `sin-servidor`; «Reintentar» vuelve a `comprobando`; nada se repite solo
- [x] T033 [US2] Máquina de estados en `apps/app/src/features/server-status/server-status.ts` y hook `useServerStatus` con `AbortController` y el cliente generado, leyendo `EXPO_PUBLIC_API_URL` (FR-005, research D6)
- [x] T034 [US2] Aviso de servidor en `apps/app/src/features/server-status/server-notice.tsx` (panel de cristal, texto en `es.json`, botón «Reintentar», anunciado al lector de pantalla) y conectarlo a la bienvenida
- [x] T035 [US2] Flujo de Maestro `apps/app/.maestro/server-down.yaml`: sin API aparece el aviso; con la API de vuelta, «Reintentar» lo quita (partido en `server-down.yaml` y `server-back.yaml`: la CI enciende la API entre los dos, con la app abierta)

**Punto de control**: las historias 1, 2 y 3 funcionan juntas.

## Fase 6: Historia 4, que nada se rompa en silencio (P2)

**Objetivo**: cada pull request se comprueba sola.
**Prueba independiente**: abrir una pull request y romper a propósito cada comprobación.

- [x] T036 [US4] Trabajo `check` en `.github/workflows/ci.yml`: mise, `pnpm install --frozen-lockfile`, `pnpm check` (formato, specs, tipos, arquitectura, tests y build) y gitleaks; acciones fijadas por su hash (FR-007)
- [x] T037 [US4] Trabajo `contract` en `.github/workflows/ci.yml`: regenera el cliente y falla si cambia algo sin commitear (principio VI)
- [x] T038 [US4] Trabajo `stack` en `.github/workflows/ci.yml`: `docker compose up --build --wait` y `curl` a `/v1/health`
- [x] T039 [P] [US4] Trabajo `android` en `.github/workflows/ci.yml`: `expo prebuild` y `assembleDebug` en Ubuntu, solo si cambian `apps/app` o `packages/`
- [x] T040 [P] [US4] Trabajo `ios` en `.github/workflows/ci.yml`: `expo prebuild` y `xcodebuild` para simulador sin firmar en macOS, con la misma condición
- [x] T041 [US4] Trabajo `e2e` en `.github/workflows/ci.yml`: emulador Android 14, compilación de depuración, la pila de Compose y los dos flujos de Maestro; la API se apaga y se enciende para `server-down.yaml`
- [ ] T042 [US4] Comprobar SC-004 en una rama de prueba que no se fusiona: un fallo de formato, de tipos, de arquitectura, de test, un secreto falso, un contrato desactualizado y una PR de código sin spec; cada uno rompe su trabajo. Anotar el resultado en `specs/001-fundacion/checklists/manual.md`

## Fase 7: Cierre

- [x] T043 [P] Pasar `quickstart.md` a `docs/instalacion.md` y enlazarla desde `README.md` (FR-008)
- [ ] T044 Medir en un Android de gama media: bienvenida en menos de 3 s (SC-002) y animaciones a 60 imágenes por segundo (SC-005); anotar en `specs/001-fundacion/checklists/manual.md`
- [ ] T045 Medir SC-001 desde una copia limpia siguiendo `docs/instalacion.md`, en menos de 10 minutos
- [x] T046 Revisión con `/code-review` de toda la implementación y actualizar `HANDOFF.md`

## Dependencias

- Fase 1 → Fase 2 → historias.
- Historia 1 (fase 3) e historia 3 (fase 4) pueden ir a la vez.
- Historia 2 (fase 5) necesita la API de la historia 3 y la bienvenida de la historia 1.
- Historia 4 (fase 6) necesita las tres anteriores para tener qué comprobar; T036 puede empezar antes.
- Cierre (fase 7) al final.

## Trabajo en paralelo

- Fase 1: T003, T004 y T005.
- Fase 2: T007 y T008.
- Historia 1: T012, T013, T014 y T016.
- Historia 3: T023 y T024.
- Historia 4: T039 y T040.

## Producto mínimo

Historias 1 y 3: la app se abre con Brisa y el servidor arranca. Con la 2 y la 4, la spec queda completa.
