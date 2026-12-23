# Cómo comprobar la 007

Con el entorno local en marcha (`docs/instalacion.md`), tres cuentas de prueba que encajan, Ana, Leo y Eva, y una cuarta, Mar,
autorizada para moderar con el comando que se añade a `docs/instalacion.md`.

| Prueba | Qué se hace | Qué tiene que pasar |
| --- | --- | --- |
| Entrar a moderar | Mar pide un código en su perfil y lo escribe en `/entrar` con el de su app de autenticación | Ve la lista. Ana no tiene ese botón y `/moderacion` le dice que no existe |
| Denuncia normal | Ana denuncia a Leo por acoso | Leo sigue igual. Mar la ve con su motivo y sus mensajes, sin correos ni sitios |
| Denuncia grave | Eva denuncia a Leo por parecer menor | Leo queda oculto en segundos y lee que está en revisión |
| Descartar | Mar la descarta | Leo recupera sus conversaciones. Eva lee que se ha revisado |
| Suspender 7 días | Mar suspende a Leo | Lee la norma y hasta cuándo; los demás ven lo mismo que si se hubiera ido |
| Reclamar | Leo reclama y Mar acepta | Vuelve al momento |
| Para siempre | Leo borra la cuenta y prueba el mismo correo | No puede abrir otra |
| Edad | Mar la pide, Leo envía dos imágenes inventadas y Mar aprueba | Leo vuelve; las imágenes ya no están en el almacén |
| Foto clara | Ana sube el retrato de prueba | Publicada en menos de 1 minuto |
| Foto sin cara | Ana sube la silueta | Rechazada, con el motivo y «Pedir que la mire una persona» |
| Mensaje | Leo escribe un insulto de la lista de prueba | Ana lo ve tapado; a Leo no se le dice |
| Normas | Se abren desde el perfil y sin cuenta | 2 toques; las tres páginas se leen |
Automático: `pnpm check` y, en el emulador, `apps/app/.maestro/run-e2e.sh`. Los plazos se acortan cambiando las fechas en la
base de datos de prueba, nunca con ajustes en el código. El acierto del filtro (SC-006) se mide aparte, con un comando que
recibe una carpeta de imágenes y solo escribe los porcentajes.
