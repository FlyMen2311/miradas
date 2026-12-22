# Handoff

- Spec 001 (fundación) implementada en la rama `feat/001-fundacion`, en la PR #4. `pnpm check` en verde
  (2026-12-21): Biome, specs, tipos, arquitectura, 23 tests de la app, 15 de la API (con PostgreSQL real) y compilación.
- Hecho: T001–T019, T021–T041, T043 y T046 (`/code-review`: dos fallos corregidos, la CI saltaba el extremo a extremo
  si solo cambiaba la API, y la app daba por bueno cualquier 200, como la página de un wifi de hotel).
- T030 comprobada a mano: Miradas y Cuidacola a la vez, en `specs/001-fundacion/checklists/manual.md`.
- Escrito pero sin ejecutar todavía: los flujos de Maestro (T019, T035) y la CI (T036–T041). Se ejecutan al abrir la
  pull request; si algo falla, se arregla la causa.

## Cambios respecto al plan

- Colores de Brisa: dos bloques `@variant light` y `@variant dark` en `theme.css`, no `light-dark()`. Uniwind 1.14.1
  pinta de negro `light-dark()` con colores literales (anotado en research D2).
- Maestro de la historia 2 en dos archivos (`server-down.yaml` y `server-back.yaml`): la CI enciende la API entre los
  dos con la app abierta.
- Pruebas de extremo a extremo con un APK release (lleva el JavaScript dentro). Solo con `MIRADAS_E2E=1` puede llamar
  por HTTP a la API local (`apps/app/plugins/with-e2e-cleartext.js`).
- `app.json` bloquea los permisos que añaden las librerías (almacenamiento, superposición, vibración), y la CI falla si
  el APK pide algo más que `INTERNET` (FR-009).
- Identificador de la app: `app.miradas` (Android e iOS), elegido por el propietario el 2026-12-21. Va con el dominio
  `miradas.app`, que hay que comprar antes de publicar; después de publicar no se puede cambiar.
- Frase de la bienvenida: «Esa mirada no tiene por qué quedarse en nada.» (elegida por el propietario el 2026-12-21).

- Versiones mínimas reales de Expo SDK 58: iOS 16.4 (el plan decía 16) y Xcode 26.4. La CI compila iOS en
  `macos-26-intel` con Xcode 26.6: con Xcode 26.3 falla `expo-modules-jsi`, y en `macos-26` (arm64) GitHub no tenía
  máquinas.
- Sin las animaciones de entrada de Reanimated (`entering`): en el emulador de la CI, con las animaciones del sistema
  quitadas, a veces se quedaban en opacidad 0 y la bienvenida salía en blanco (hueco en la captura, ningún texto en el
  árbol de vistas). La bienvenida usa `src/ui/rise.tsx` (con «reducir movimiento», vista quieta; si no, `withTiming`) y
  el aviso de «No llegamos al servidor» aparece sin animación.

## Entorno local

- Si nvm va delante de mise en el `PATH`, pnpm corre con otro Node. Comprobar `node --version` en el proyecto.

## Siguiente tarea

1. Spec 002: 50 de 51. El botón de Google (T046 y T047) está en `main` (PR #20); solo falta lo que el
   propietario mira en un móvil (T049, `checklists/manual.md`). El diálogo de Google no se ha probado en ningún móvil.
2. En el emulador pasan los ocho flujos, con la foto, cerrar sesión y borrar la cuenta (`af28ffc`, ronda 51045140326).
3. PR #13 fusionada en `main` (`84dcb6b`): una fusión ya no cancela la CI de la anterior y, si falla Android, queda el
   registro de Gradle. La causa del fallo al descargar `foojay-resolver-convention` sigue sin conocerse.
4. Los ID de cliente de Google están creados (`specs/002-identidad-perfil/google.md`). El botón de Apple entra con la 009.
5. Spec 003 (`specs/003-visibilidad-cercania/`): 50 de 51, en tres pull requests que se fusionan en este orden:
   `feat/003-visibilidad` (PR #18, T001–T025), `feat/003-coincidir` (T026–T030) y `feat/003-cerca` (PR #19, T031–T049 y T051).
   - La ubicación sigue en segundo plano solo con «mientras se usa», medido en Android y en iPhone (`research.md`, D1).
   - Revisión de código con ocho fallos corregidos y de seguridad sin hallazgos. «Cerca» y el bloqueo pasan en el emulador
     (`39442f4`, ronda 51112561168).
   - Falta T050, la prueba del propietario con dos móviles (`checklists/manual.md`): no frena las fusiones, pero la spec no se
     cierra sin ella.
6. Propietario, de la 001: T020 (bienvenida en Android e iPhone con Expo Go), T044 (rendimiento en un Android de gama
   media) y T045 desde un ordenador sin nada instalado.
