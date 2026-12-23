# Investigación 007: Seguridad y moderación

## D1. El filtro de fotos corre en nuestro servidor

**Decisión**: tres modelos abiertos dentro de la API, con `onnxruntime-web` (MIT) en su versión WebAssembly:

- Desnudos: `Falconsai/nsfw_image_detection` (Apache-2.0), en ONNX de 8 bits, 87 MB.
- Violencia y armas: la parte de imagen de `google/siglip-base-patch16-224` (Apache-2.0), en ONNX de 8 bits, 95 MB. Compara la
  foto con frases ya convertidas a números, que se guardan en el repositorio; el modelo de texto no llega al servidor.
- Que haya una cara: YuNet, de OpenCV Zoo (MIT), 0,2 MB.

**Medido el 2026-12-23** en el ordenador de desarrollo, con un solo hilo: 0,6 segundos los desnudos, 0,6 la violencia y 0,05 la
cara. Con los de desnudos y cara el proceso ocupa unos 480 MB; con los tres se calculan unos 600. El de desnudos carga en la
imagen Alpine de la API sin red. Con cinco fotos de Wikipedia, SigLIP puso primero la frase correcta en las cinco y YuNet vio la
cara en los tres retratos. Es una prueba de que funciona, no una medida de acierto.

**Por qué**: FR-013 prohíbe enviar fotos a otras empresas, y las licencias permiten una app comercial.

**Comprobado el 2026-12-23 en la imagen de Docker y sin red**: de 1,2 a 3 segundos por foto con los tres modelos y unos 460 MB. Van en un
hilo aparte, así que la API sigue contestando mientras tanto.

**Descartado**: `onnxruntime-node`, que ocupa 307 MB y no publica versión para Alpine; CLIP de OpenAI, cuya ficha desaconseja
usarlo en productos; NudeNet, por su licencia; un servicio externo, por FR-013.

**Límites**:

- El 98 % de acierto del de desnudos lo publica su autor. SC-006 se mide antes de abrir la app, con un conjunto que elige quien
  lo mida; sus imágenes no entran en el repositorio.
- No reconoce material de abuso de menores ya fichado: exige un servicio autorizado y lo decide el asesor (D9).
- La foto de las pruebas de extremo a extremo es una silueta y YuNet no ve una cara en ella (0,03 de 1). Se cambia por un
  retrato dibujado para el proyecto que sí la tenga.

## D2. Cuándo se publica una foto
**Decisión**: tres resultados. **Publicada** si hay una cara clara y las dos puntuaciones de peligro son bajas;
**rechazada** si no hay ninguna cara o una puntuación es muy alta; **en revisión** todo lo demás. Los límites viven en
`domain/photo-verdict.ts` y se ajustan con la medida de SC-006.
La foto nueva va a una tabla aparte, `photo_candidate`, y solo pasa a `photo` al aprobarse. Así todo lo que hoy lee `photo`
sigue igual, nadie puede ver una foto sin comprobar por olvido, y la anterior se queda hasta que la nueva la sustituye.

**Descartado**: una columna de estado en `photo`: cada lectura tendría que acordarse de mirarla.

Las comprobaciones van de una en una, en segundo plano, y se retoman si el servidor se reinicia.

## D3. Entrar a moderar

**Hallazgo**: el complemento de dos pasos de Better Auth no se aplica por sí solo a quien entra con un código por correo o con
Google, que son nuestras formas de entrar.

**Decisión**: páginas hechas en el servidor, sin JavaScript, como «Borrar tu cuenta» (002). El perfil de quien modera, y solo el
suyo, enseña un código de un uso que dura 2 minutos. Se escribe en una página neutra, `/entrar`, junto con el de una app de
autenticación (TOTP, `otpauth`, MIT). La página dice lo mismo ante cualquier código y no menciona la moderación. Todo lo de
`/moderacion` contesta «no existe» sin esa sesión, que dura 8 horas y no sirve para la app.

Autorizar a alguien es un comando en el servidor, no una pantalla: nadie puede ascender a nadie desde la web.

**Descartado**: un enlace con la clave dentro (principio III: sin secretos en las direcciones); una llave de acceso, que exige
JavaScript en la página; una aplicación web aparte, que habría que desplegar y mantener.

## D4. Quién puede hacer qué, en un solo sitio

**Decisión**: una tabla `restriction`, con una fila por persona oculta o suspendida, y una sola pieza que la lee, `Standing`:

- La puerta de la sesión la consulta en cada petición. Suspendida: solo estado, reclamar, borrar la cuenta y salir. Oculta:
  además leer y cambiar el perfil, pero no hacerse visible, mirar, marcar ni escribir.
- `can-meet.ts` la recibe como un dato más de cada persona: quien tiene restricción no se cruza con nadie.
- Al empezar se borra su posición de Valkey y se cierra su conexión del chat.

Suspender ejecuta además lo mismo que borrar la cuenta en lo que comparte con otros: coincidencias, miradas, marcas,
conversaciones. Ocultar no borra nada. Un test compara lo que reciben los demás en los dos casos (SC-004).

## D5. Ocultar antes de revisar

**Decisión**: se decide en la misma transacción que guarda la denuncia: motivo `underage`, o la tercera persona distinta en 30
días con denuncias sin descartar. Se cuentan cuentas que todavía existen; todas las borradas valen por una. Quien ya demostró su
edad no se vuelve a ocultar por ese motivo.

## D6. Textos

**Decisión**: una lista de palabras y patrones en el repositorio, en `domain/`, que compara sin tildes, mayúsculas ni letras
cambiadas por números. Un nombre que coincide se rechaza. Un mensaje se entrega con `covered: true` solo a quien lo recibe; se
calcula al entregarlo y no se guarda (FR-014).

**Descartado**: un modelo de lenguaje: más memoria y decisiones difíciles de explicar en una reclamación.

## D7. Medidas y reclamaciones

**Decisión**: cada decisión crea una `measure`, con la norma y su texto. La app pregunta por su estado al abrirse y cuando el
servidor le contesta `SUSPENDED` o `UNDER_REVIEW`. La primera decisión gana: resolver exige que la denuncia siga abierta.
Quien modera no ve las denuncias en las que es parte.

## D8. Demostrar la edad
**Decisión**: dos imágenes, limpias de metadatos y cifradas con la misma pieza que ya guarda el permiso de Apple, en el
almacén de fotos. Solo las abre la página de moderación. Un disparador de la base de datos las pone en la cola de borrado al
decidir, al caducar a los 14 días o al borrar la cuenta.

## D9. Abuso de menores

**Decisión**: una acción aparte en la página de moderación, «Conservar y comunicar»: suspende, retira la foto y guarda la prueba
cifrada, fuera de los borrados automáticos, hasta que se anote que se ha comunicado. El procedimiento va en
`docs/proteccion-menores.md`. **A quién se comunica, cuánto se guarda y si puede guardarse lo confirma el asesor legal antes de
abrir la app**: hasta entonces la acción está hecha, pero el procedimiento es un borrador.

## D10. Normas y contacto

**Decisión**: tres páginas del servidor que se leen sin cuenta, `/normas`, `/proteccion-menores` y `/contacto`, abiertas también
desde el perfil. Las normas tienen versión; el servidor guarda cuál aceptó cada persona y no deja publicar nada sin la actual.
