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
- El aviso de «No llegamos al servidor» aparece sin animación: en el emulador de la CI su fundido de entrada se quedaba
  en opacidad 0 (hueco vacío en la captura, ningún texto en el árbol de vistas).

## Entorno local

- Si nvm va delante de mise en el `PATH`, pnpm corre con otro Node. Comprobar `node --version` en el proyecto.

## Siguiente tarea

1. PR #4 abierta (https://github.com/FlyMen2311/miradas/pull/4): dejar la CI en verde; si algo falla, la causa.
   Ya pasan todos los trabajos salvo e2e (historia 2). Con la CI en verde: activar la protección de `main` en GitHub
   (aprobado por el propietario) y actualizar `docs/git.md`, que aún dice que el repositorio es privado.
2. T042: en una rama de prueba que no se fusiona, romper cada comprobación y anotar el resultado en `manual.md`.
3. Propietario: T020 (bienvenida en Android e iPhone con Expo Go), T044 (rendimiento en un Android de gama media) y
   T045 desde un ordenador sin nada instalado (con cachés tardó 85 s).
4. Los requisitos de las tiendas ya están en `docs/roadmap.md`, por spec.
