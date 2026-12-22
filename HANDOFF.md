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

1. Spec 002 en `main` (`e8258a7`, pull request #14) con el registro por correo; hechas 48 de 51 (`tasks.md`). Faltan T046 y
   T047, el botón de Google, en una rama y una pull request nuevas, y lo de T049 que se mira en un móvil
   (`checklists/manual.md`).
2. En el emulador pasan los ocho flujos, con la foto, cerrar sesión y borrar la cuenta (`af28ffc`, ronda 51045140326).
3. PR #13 fusionada en `main` (`84dcb6b`): una fusión ya no cancela la CI de la anterior y, si falla Android, queda el
   registro de Gradle. La causa del fallo al descargar `foojay-resolver-convention` sigue sin conocerse.
4. `react-native-nitro-google-signin` no compila sin el ID de cliente de iOS: se instala cuando estén los tres ID.
   T046 y T047 necesitan un proyecto de Google Cloud propio de Miradas (el de Cuidacola enseñaría su nombre al entrar;
   los pasos están en `specs/002-identidad-perfil/google.md`). El botón de Apple entra con la 009.
5. Spec 003 (`specs/003-visibilidad-cercania/`), en tres ramas apiladas, una por pull request:
   - `feat/003-visibilidad` (PR #18): hacerse visible. Falta T004, la comprobación fija en iOS, según lo que mida la PR #17
     (de usar y tirar: al acabar se cierra y se borra `test/003-location-probe`; si falla por el permiso, se para y se consulta
     al propietario).
   - `feat/003-coincidir`: T026–T030, sin subir.
   - `feat/003-cerca`: T031–T044, sin subir. El flujo de T045 está escrito (`second-person.mjs`, `nearby.yaml`, `block.yaml`) y
     aún no se ha ejecutado en el emulador. Hechas también T046–T049 y T051 (revisión de código, con ocho fallos corregidos, y de
     seguridad, sin hallazgos). T050 es del propietario.
   Comprobado el 2026-12-22 en `feat/003-cerca`: tipos, formato, arquitectura, 108 tests de la app y los de la API en verde.
   Al fusionar una con squash, la siguiente se pone sobre `main`.
6. Propietario, de la 001: T020 (bienvenida en Android e iPhone con Expo Go), T044 (rendimiento en un Android de gama
   media) y T045 desde un ordenador sin nada instalado.
