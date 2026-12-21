# Investigación 001

Cada decisión con su motivo, lo que se descartó y de dónde sale. El stack lo fija la constitución 1.1.0; aquí van los
detalles que la spec deja abiertos.

## D1. Versiones

**Decisión**: Node 26 LTS, pnpm 12.30, TypeScript 6, Expo SDK 58 (con la versión de React Native que fije el SDK),
Reanimated 4, Uniwind 1.14, Tailwind 4.3, NestJS 12.7, Fastify 5, PostgreSQL 18. En la app, cada paquete de Expo se
instala con `expo install` para que case con el SDK.
**Por qué**: Node 26 es la versión de soporte largo desde octubre de 2026 y durará más que la 24. TypeScript 7 ya
existe, pero `@nestjs/swagger` solo admite hasta la 6.
**Descartado**: Node 24 (soporte más corto para un proyecto que empieza); TypeScript 7 (rompe la generación de OpenAPI).

## D2. Tema claro y oscuro

**Decisión**: tokens en `packages/design-tokens/theme.css` con `light-dark()` y el tema `system` de Uniwind, que sigue
el ajuste del móvil y cambia solo si se cambia con la app abierta (historia 1, escenario 4).
**Por qué**: cada color está en un solo sitio con sus dos valores (FR-002), sin repetir clases `dark:` por la app.
**Descartado**: dos archivos de tema; clases `dark:` repartidas por los componentes.
**Corrección al implementar (2026-12-21)**: Uniwind 1.14.1 no convierte `light-dark()` con colores literales (los pinta
de negro y avisa al compilar). Los colores van en el mismo `theme.css`, en dos bloques `@variant light` y `@variant dark`,
que es como documenta Uniwind sus temas. Sigue siendo un solo archivo, con el tema `system` y el cambio en vivo.

## D3. Cristal

**Decisión**: `expo-blur` con el método `dimezisBlurViewSdk31Plus` en Android, que desenfoca desde Android 12 y no hace
nada en los anteriores. Un componente `GlassPanel` decide: si el sistema desenfoca, cristal; si no, el color sólido de
`docs/diseno.md` (FR-010). En iOS el desenfoque es nativo.
**Por qué**: en Android 12 o superior el desenfoque es barato; por debajo, caro. Mejor un color sólido bonito que un
panel que frena las animaciones.
**Descartado**: desenfocar en todas las versiones de Android (lento en las antiguas); renunciar al cristal en todas
(pierde la idea del diseño).

## D4. Fondo con manchas

**Decisión**: tres círculos SVG con degradado radial (borde suave sin filtro de desenfoque), movidos con Reanimated en el
hilo de la interfaz, solo con traslación y escala, de 14 a 19 s por ciclo. Con movimiento reducido quedan quietos.
**Por qué**: un degradado radial da el mismo borde suave por casi nada, y las transformaciones en el hilo de la interfaz
van a 60 imágenes por segundo (SC-005).
**Descartado**: filtro de desenfoque (caro y no está en todos los sistemas); imágenes ya desenfocadas (más peso);
animaciones en el hilo de JavaScript.

## D5. Salud del servidor

**Decisión**: `GET /v1/health` responde 200 si la base de datos contesta a `SELECT 1` en menos de 2 s, y 503 si no. La
regla («sano solo si todas las sondas lo están») vive en el dominio; la sonda de PostgreSQL es un adaptador.
**Por qué**: FR-004 pide no estar sano sin datos. El dominio se prueba sin base de datos y la sonda contra una real.
**Descartado**: responder 200 mientras el proceso viva (miente si cae la base de datos); `@nestjs/terminus`
(dependencia para una sola comprobación).

## D6. La app ante el servidor

**Decisión**: una máquina de estados pura con tres estados: `comprobando`, `listo` y `sin-servidor`. Al abrir, pide la
salud con un límite de 10 s (`AbortController`). Un 503, un error de red o el límite llevan a `sin-servidor`;
«Reintentar» vuelve a `comprobando`. Nada se reintenta solo. La máquina se prueba con Vitest y el componente solo la
pinta.
**Por qué**: cubre la historia 2 y los casos límite de la spec, y la lógica se prueba sin pantalla.
**Descartado**: reintentos automáticos con espera creciente (esconden el fallo, principio XI); TanStack Query (una
dependencia para una sola petición, principio IX).

## D7. Dirección del servidor en la app

**Decisión**: `EXPO_PUBLIC_API_URL`. En el emulador Android, `http://10.0.2.2:3100`; en un móvil real, la IP del
ordenador en la red de casa. Para eso la API se publica en `127.0.0.1` por defecto y en todas las interfaces solo con
`MIRADAS_API_BIND=0.0.0.0`; la guía lo explica. PostgreSQL nunca sale de `127.0.0.1`.
**Por qué**: un móvil real no llega a `127.0.0.1` del ordenador; se abre solo la API y solo cuando hace falta.
**Descartado**: túneles de terceros (sacan el tráfico fuera); abrir todos los puertos siempre.

## D8. Puertos (FR-006)

**Decisión**: proyecto de Compose `miradas`; PostgreSQL en 5442, API en 3100 y Metro en 8091.
**Por qué**: no chocan con los puertos habituales (5432, 3000, 8081) que ya usa Cuidacola en el mismo ordenador.

## D9. Pruebas de extremo a extremo

**Decisión**: Maestro. Dos flujos: `welcome.yaml` (historia 1: nombre, frase, dos botones y el aviso de «aún no
disponible») y `server-down.yaml` (historia 2: aviso y reintento). En la CI corren en un emulador Android 14 sobre una
compilación de depuración; el trabajo apaga y enciende la API para el segundo flujo. La historia 3 se prueba con
`docker compose up --build --wait` y una llamada a `/v1/health`. La historia 4 es la propia CI; SC-004 se comprueba
rompiendo a propósito cada comprobación en una rama de prueba que no se fusiona.
**Por qué**: el principio V pide un extremo a extremo por historia P1, y Maestro se escribe en YAML legible y funciona
igual en Android e iOS.
**Descartado**: Detox (más configuración nativa y más frágil); solo pruebas manuales (no cumple el principio V).

## D10. Compilaciones en la CI

**Decisión**: Android con `expo prebuild` y Gradle (`assembleDebug`) en Ubuntu; iOS con `expo prebuild` y `xcodebuild`
para simulador, sin firmar, en macOS. Solo cuando cambian `apps/app` o `packages/`.
**Por qué**: la historia 4 pide comprobar que las dos apps se construyen. Los ejecutores de macOS son gratis en
repositorios públicos.
**Descartado**: EAS Build en la nube (cuenta y cola externas, sin necesidad todavía).

## D11. Ver la app en un iPhone sin Mac

**Decisión**: Expo Go en el iPhone, conectado a Metro en el ordenador. Todo lo de la 001 (Reanimated, SVG, desenfoque y
fuentes) funciona en Expo Go.
**Por qué**: corrige el supuesto de la spec: para ver la app en un iPhone no hace falta un Mac. Para publicar, sí
(spec 009).

## D12. Textos e idioma

**Decisión**: i18next con `es.json` y expo-localization; la app sale en español aunque el móvil esté en otro idioma,
hasta que haya más traducciones.
**Por qué**: FR-003 y principio VII.

## D13. Calidad del código

**Decisión**: Biome para formato y reglas; `tsc` para tipos; dependency-cruiser para la arquitectura; lefthook antes de
cada commit (Biome, gitleaks y el mensaje con commitlint); `pnpm check` lo junta todo y es lo mismo que corre la CI.
**Por qué**: una sola orden, igual en local y en la CI.
**Descartado**: ESLint con Prettier (dos herramientas y más configuración para lo mismo).

## Fuentes

- Temas de Uniwind: https://docs.uniwind.dev/theming/basics
- BlurView de Expo SDK 58: https://docs.expo.dev/versions/v58.0.0/sdk/blur-view/
- Versiones de Node: https://nodejs.org/dist/index.json (Node 26 «Lithium» LTS)
- Versiones de los paquetes: registro de npm, consultado el 2026-12-21
