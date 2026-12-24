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
  por HTTP a la API local (`apps/app/plugins/with-e2e-build.js`).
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
5. Spec 003 (`specs/003-visibilidad-cercania/`): 50 de 51 y todo su código en `main` (PR #18, #21 y #19, `40b012f`).
   - La ubicación sigue en segundo plano solo con «mientras se usa», medido en Android y en iPhone (`research.md`, D1).
   - Revisión de código con ocho fallos corregidos y de seguridad sin hallazgos. «Cerca» y el bloqueo pasan en el emulador
     (`95daec0`, ronda 51162017170).
   - Falta T050, la prueba del propietario con dos móviles (`checklists/manual.md`): sin ella la spec no se cierra. Los dos
     móviles tienen que llegar a la misma API, que hoy solo corre en local.
   - La versión de pruebas de la CI apaga GWP-ASan por un fallo de Hermes en x86_64 (meta/hermes#2225): quitarlo cuando se
     corrija.
   - El 2026-12-22, con dos emuladores en Windows contra el servidor de prueba (`docs/prueba-moviles.md`, rama
     `chore/field-test`): registro, visible, coincidir a los 6 minutos, quitar, deshacer, ocultarse y denunciar, bien. Del
     bloqueo directo solo se abrió el aviso. La posición era puesta a mano: no sustituye a T050.
   - Texto por mejorar: al quitar a la única persona, «Cerca» dice «Todavía no hay nadie».
6. Spec 004 (`specs/004-miradas/`): las 35 tareas hechas y en `main` (PR #23 el servidor y #25 la app), con el recorrido
   de la CI pasado también en local. Comprobado el 2026-12-23: 243 tests de la API, 120 de la app,
   tipos, formato y arquitectura, y el recorrido con dos emuladores (`checklists/manual.md`). Falta el repaso del propietario.
   El hook que impide empujar a `main` ya mira a dónde va cada push y no la rama (PR #24, fusionada).
   El rediseño y el logotipo «El guiño» están en `main` (PR #26, 2026-12-23).
   Spec 005 (`specs/005-chat-contactos/`): en `main` (PR #30 y #31), con la CI en verde. Falta el repaso del propietario
   (`checklists/manual.md`).
   Cambio de la 003 (seguir visible al cerrar la app en Android): programado en `feat/003-seguir-visible`, T052 a T059. Falta la
   CI, el permiso del propietario para fusionarlo y su prueba en móviles reales (marcas que cierran apps y batería).
   - Spec 005 (chat) en `main` (PR #28 a #31). El cambio de la 003, seguir visible en Android al cerrar la app, también (PR #32).
   - **Spec 006** (`specs/006-segunda-oportunidad/`), segunda oportunidad: spec y plan aprobados el 2026-12-23. El
     servidor (PR #34) y la app (PR #35) están en `main` con la CI en verde y las 26 tareas hechas. Falta el repaso del
     propietario (`checklists/manual.md`).
   - **Diseño** (`feat/diseno-cuidado`): la foto manda, un solo botón fuerte por pantalla y la barra de «visible» en una línea
     (`docs/diseno.md`, Composición). Comprobado en un emulador en claro, en oscuro y con la letra al máximo.
     En `main` (PR #36) con la CI en verde, recorrido incluido.
   - **Spec 007** (`specs/007-seguridad-moderacion/`), seguridad y moderación: entera en `main` (PR #37 a #40) con la CI en
     verde, recorrido incluido. Lo que queda para el propietario está en `checklists/manual.md`: textos y asesor legal, quién
     modera, y medir el acierto del filtro con `measure-filter`. 530 tests de la API y 175 de la app.
     `docs/proteccion-menores.md` es un borrador hasta que lo confirme el asesor legal.
   - **Spec 008** (`specs/008-avisos/`), avisos: spec y plan aprobados (2026-12-24), 31 tareas. Servidor hecho (T001 a
     T018) en `main` (PR #42). App en `main` (PR #43), con todos los
     recorridos y la CI en verde (2026-12-24). Solo queda T027.
     T027 espera los dos archivos de Firebase del propietario (`specs/008-avisos/firebase.md`), que no van en el repositorio.
     El propietario ha pedido hacerlo al final (2026-12-24): no volver a pedirlo hasta que lo demás esté terminado.
     El propietario aprobó fusionar cada pull request cuando esté entera en verde.
   - **Pulido** (2026-12-24): la primera tanda está en `main` (PR #44, aprobada por el propietario): bordes difuminados,
     «Miradas» vacía, «Mirar a…», «¿Cuánto rato?», registro con progreso y apertura; reglas en `docs/diseno.md`.
     La segunda está en `feat/pulido-2`: aire en los botones de dos líneas y vista previa de la foto. Con la letra
     al máximo se ha mirado toda la app menos «Avisos» y moderación, ya vistas en sus specs. **Falta** su pull request y el
     permiso del propietario para fusionarla.
   - Fallos de la 003 y la 008 corregidos en `feat/pulido-2` (2026-12-24): al cerrar la app estando visible se ejecutaba la
     limpieza de cerrar sesión, que daba de baja el móvil de los avisos y podía dejar «Un momento» al reabrir; y un aviso tocado
     mientras se cerraba abría «Cerca». Reproducidos, corregidos y con su paso en `run-e2e.sh` (`docs/arquitectura.md`).
   - Lo que solo pueden probar personas y móviles de verdad está reunido en `docs/pruebas-finales.md`.
   - El propietario ha pedido (2026-12-24) pulir y terminar todo antes del lanzamiento: la 009 y Firebase, lo último.
     No empezar la spec 009 hasta que lo diga.
7. Propietario, de la 001: T020 (bienvenida en Android e iPhone con Expo Go), T044 (rendimiento en un Android de gama
   media) y T045 desde un ordenador sin nada instalado.
