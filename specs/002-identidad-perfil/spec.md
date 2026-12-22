# Spec 002: Identidad y perfil

**Rama**: `002-identidad-perfil` · **Fecha**: 2026-12-22

Estado: borrador, pendiente de aprobación del propietario.

**Objetivo**: que una persona adulta pueda abrir su cuenta en Miradas, decir a quién quiere conocer y tener un perfil con
nombre y foto; y que pueda cerrar sesión o borrarlo todo cuando quiera. Sin esto no hay nadie a quien cruzarse (003).

## Historias de usuario

### 1. Abrir una cuenta (P1)

Quien instala Miradas entra con la cuenta que ya tiene (Google o Apple) o con su correo, sin inventar otra contraseña.

**Por qué primero**: todo lo demás necesita saber quién es quién.

**Prueba independiente**: desde la bienvenida, crear una cuenta con cada una de las tres formas.

1. **Dada** la bienvenida, **cuando** toco «Crear cuenta», **entonces** puedo elegir entre Google, Apple y correo
   electrónico; en Android y en iPhone aparecen las tres.
2. **Dado** que elijo Google o Apple, **cuando** acepto en su pantalla, **entonces** vuelvo a Miradas con la cuenta
   creada y sigo con el registro.
3. **Dado** que elijo correo, **cuando** escribo mi dirección, **entonces** recibo un código de un solo uso y, al
   escribirlo, la cuenta queda creada.
4. **Dado** que cancelo en la pantalla de Google o de Apple, o el código es incorrecto o ha caducado, **cuando** vuelvo,
   **entonces** leo qué ha pasado y puedo intentarlo de nuevo, sin perder lo que había escrito.
5. **Dado** «Ya tengo cuenta», **cuando** entro con la misma forma que usé al registrarme, **entonces** llego a mi
   cuenta, no a una nueva.

### 2. Solo mayores de 18 (P1)

**Prueba independiente**: intentar registrarse con una fecha de nacimiento de alguien de 17 años, con cada forma de
entrar.

1. **Dado** el registro, **cuando** llega el paso de la edad, **entonces** se me pide la fecha de nacimiento, se entre
   como se entre.
2. **Dada** una fecha de alguien menor de 18 años, **cuando** la confirmo, **entonces** no puedo seguir, leo por qué y la
   cuenta a medio crear se borra.
3. **Dada** una fecha ya confirmada, **cuando** quiero cambiarla después, **entonces** no puedo hacerlo desde la app.

[NEEDS CLARIFICATION: ¿basta con que la persona declare su fecha de nacimiento, o hay que verificar la edad con un
documento o un servicio externo?]

### 3. Decir quién soy y a quién quiero conocer (P1)

Al registrarse, Miradas hace sus preguntas, una por pantalla, y se pueden cambiar después desde el perfil.

**Prueba independiente**: completar el registro y después cambiar cada respuesta desde el perfil.

1. **Dado** el registro, **cuando** respondo, **entonces** se me pregunta, en este orden: mi nombre, cómo me identifico,
   a quién quiero conocer, entre qué edades, y si activo la segunda oportunidad.
2. **Dada** la pregunta de a quién quiero conocer, **cuando** llego a ella, **entonces** primero leo que esa respuesta
   revela mi orientación, que es un dato especialmente protegido, y la doy solo si marco mi consentimiento explícito.
3. **Dado** que no doy ese consentimiento, **cuando** sigo, **entonces** no puedo terminar el registro, y se me explica
   que sin esa respuesta Miradas no puede mostrarme a nadie.
4. **Dada** la pregunta de las edades, **cuando** elijo, **entonces** el mínimo nunca baja de 18 y el máximo no es menor
   que el mínimo.
5. **Dada** la segunda oportunidad, **cuando** llego a ella, **entonces** leo en una frase qué es, que llegará más
   adelante y que podré cambiarlo cuando quiera; de partida está desactivada.
6. **Dado** el perfil, **cuando** cambio cualquier respuesta, **entonces** el cambio se guarda y se nota en lo que se me
   muestre después.
7. **Dado** que retiro el consentimiento de la orientación desde el perfil, **cuando** lo confirmo, **entonces** esa
   respuesta se borra y dejo de ser visible para nadie hasta que la vuelva a dar.

[NEEDS CLARIFICATION: ¿qué opciones hay para «cómo me identifico» y «a quién quiero conocer»?]

### 4. Nacionalidades (P2)

Decisión 5 del roadmap: cada persona declara la suya y puede elegir con qué nacionalidades quiere encontrarse.

[NEEDS CLARIFICATION: el asesor legal aún no ha revisado si filtrar por nacionalidad cabe en el RGPD, en las normas de
las tiendas y en la ley contra la discriminación. ¿La 002 ya pregunta la nacionalidad propia y la preferencia, o se
deja todo para después de esa revisión?]

1. **Dado** el perfil, **cuando** declaro mi nacionalidad, **entonces** puedo elegir una o ninguna; no es obligatoria.
2. **Dada** la preferencia, **cuando** la elijo, **entonces** puedo marcar varias o todas, y de partida son todas.
3. **Dado** que alguien me excluye por nacionalidad, **cuando** uso la app, **entonces** no tengo forma de saberlo.
4. **Dado** que no declaro mi nacionalidad, **cuando** otros filtran, **entonces** solo me pueden ver quienes no filtran.
5. En ningún momento se pregunta ni se deduce el origen étnico.

### 5. Mi foto (P1)

**Prueba independiente**: subir una foto hecha con el móvil y comprobar que la guardada no lleva metadatos.

1. **Dado** el registro, **cuando** llego a la foto, **entonces** puedo hacerla con la cámara o elegirla de la galería,
   recortarla y verla antes de guardarla.
2. **Dada** una foto con ubicación u otros datos del móvil, **cuando** la guardo, **entonces** se guarda sin ninguno de
   esos datos.
3. **Dado** un archivo que no es una imagen, o es demasiado grande, **cuando** lo elijo, **entonces** se rechaza con un
   mensaje claro.
4. **Dado** el perfil, **cuando** cambio la foto, **entonces** la anterior se borra.
5. **Dado** que no doy permiso a la cámara o a la galería, **cuando** vuelvo, **entonces** se me explica cómo darlo y
   puedo usar la otra opción.

### 6. Cerrar sesión (P2)

1. **Dado** el perfil, **cuando** cierro sesión, **entonces** vuelvo a la bienvenida, y en ese móvil ya no se puede
   entrar en mi cuenta sin volver a identificarse.
2. **Dada** la sesión abierta, **cuando** cierro la app y la vuelvo a abrir, **entonces** sigo dentro.

### 7. Borrar mi cuenta (P1)

Requisito de las dos tiendas y del RGPD.

**Prueba independiente**: borrar una cuenta desde la app y otra desde la página web, y comprobar que no queda nada.

1. **Dado** el perfil, **cuando** elijo borrar la cuenta, **entonces** leo qué se borra y que no se puede deshacer, y
   tengo que confirmarlo.
2. **Dado** que lo confirmo, **cuando** termina, **entonces** mi perfil, mi foto, mis respuestas y mi sesión desaparecen
   en ese momento, y vuelvo a la bienvenida.
3. **Dado** que no tengo la app, **cuando** abro la página de borrado de Miradas e indico mi correo, **entonces** recibo
   un código y, al escribirlo y confirmar, la cuenta se borra igual que desde la app.
4. **Dado** que me registré con Apple y oculté mi correo, **cuando** uso la página, **entonces** sé qué correo poner (el
   que Apple me reenvía) o cómo borrarla desde la app.
5. **Dada** una cuenta borrada, **cuando** vuelvo a entrar con la misma forma, **entonces** empiezo una cuenta nueva,
   sin nada de la anterior.

## Casos límite

- Se pierde la conexión a mitad del registro: lo ya respondido no se pierde y se puede seguir al volver.
- Se cierra la app a mitad del registro: al abrirla se sigue donde se dejó; una cuenta sin registro terminado no es
  visible para nadie.
- El mismo correo con dos formas de entrar (por ejemplo, Google y correo): no se crean dos cuentas sin que la persona lo
  sepa (ver Supuestos).
- Apple solo da el nombre la primera vez: si no llega, se pide en el registro como a todos.
- Se pide muchas veces un código de correo: hay un límite, y quien lo alcanza lee cuándo puede volver a pedirlo.
- Pantallas pequeñas (360 puntos), letra grande y lector de pantalla en todas las pantallas nuevas.

## Requisitos

- **FR-001**: DEBE poder abrirse una cuenta con Google, con Apple y con un código de un solo uso enviado al correo, en
  Android y en iOS.
- **FR-002**: la edad DEBE comprobarse igual sea cual sea la forma de entrar; nadie menor de 18 años termina el registro
  ni conserva datos.
- **FR-003**: el registro DEBE preguntar nombre, cómo se identifica, a quién quiere conocer, edades, segunda oportunidad
  y foto; todo se cambia después desde el perfil, salvo la fecha de nacimiento.
- **FR-004**: la respuesta de a quién quiere conocer DEBE darse con consentimiento explícito, que se guarda con su fecha
  y se puede retirar; al retirarlo la respuesta se borra.
- **FR-005**: la foto DEBE guardarse sin metadatos y validarse por su contenido, no por su nombre ni su tipo declarado.
- **FR-006**: solo la propia persona DEBE poder leer y cambiar su perfil y sus preferencias, comprobado en el servidor en
  cada petición.
- **FR-007**: DEBE poder borrarse la cuenta desde la app y desde una página web, con confirmación; el borrado es
  inmediato para todo lo que la persona ve, y completo en las copias en un plazo máximo de 30 días.
- **FR-008**: DEBE poder cerrarse la sesión, y la sesión cerrada deja de valer también en el servidor.
- **FR-009**: una cuenta sin registro terminado NO DEBE ser visible para nadie ni guardarse más de 7 días.
- **FR-010**: los textos DEBEN estar en el archivo de traducción en español; cada pantalla define sus estados de
  cargando, vacío, error y éxito, y cumple WCAG 2.2 AA.
- **FR-011**: los permisos de cámara y galería DEBEN pedirse solo al ir a usarlos, con una frase que explique para qué.
  Ningún otro permiso nuevo.
- **FR-012**: ningún dato personal (correo, nombre, fecha, foto, respuestas) DEBE aparecer en los registros del servidor
  ni en las direcciones.
- **FR-013**: los intentos de entrada y de petición de códigos DEBEN estar limitados para frenar abusos.

## Entidades

- **Cuenta**: una persona; sus formas de entrar (Google, Apple, correo) y sus sesiones abiertas.
- **Perfil**: nombre, fecha de nacimiento, cómo se identifica, foto.
- **Preferencias**: a quién quiere conocer (con su consentimiento y fecha), edades, segunda oportunidad; y las
  nacionalidades, según la decisión de la historia 4.
- **Foto**: la imagen limpia de metadatos, de una sola persona dueña.

## Criterios de éxito

- **SC-001**: una persona termina el registro completo en menos de 3 minutos.
- **SC-002**: con cada una de las tres formas de entrar se crea la cuenta y se vuelve a entrar en ella, en Android y en
  iPhone.
- **SC-003**: ninguna fecha de nacimiento de menor de 18 años termina un registro, con ninguna forma de entrar.
- **SC-004**: ninguna foto guardada conserva ubicación ni otros metadatos del móvil.
- **SC-005**: una cuenta borrada no aparece en ningún sitio visible justo después, y tampoco en las copias pasados 30
  días.
- **SC-006**: nadie puede leer ni cambiar el perfil de otra persona, aunque pida directamente sus datos.
- **SC-007**: en las pantallas nuevas no hay ningún fallo de contraste ni objetivo táctil de menos de 44 puntos.

## Fuera de alcance

- Ver a otras personas, hacerse visible y coincidir (003). El perfil de otros no se muestra aún en ninguna parte.
- El funcionamiento de la segunda oportunidad (006): aquí solo se guarda la elección.
- Moderar fotos, denunciar y bloquear (007).
- Varias fotos, biografía u otros datos del perfil.
- Verificar la identidad con un documento, salvo que la historia 2 lo decida.
- Otros idiomas además del español.

## Supuestos y dependencias

- Formas de entrar: decisión 10 del roadmap. Apple exige «Iniciar sesión con Apple» si se ofrece Google (norma 4.8).
- El correo entra con un código de un solo uso, sin contraseña: no hay contraseñas que olvidar ni que robar.
- Si el correo de Google o Apple coincide con el de una cuenta de correo ya existente, se ofrece unir las dos tras
  comprobar el código enviado a ese correo; nunca se unen solas.
- La página de borrado es una sola página web para cumplir con las tiendas; no es una versión web de la app (principio
  VIII).
- Hace falta, antes de implementar: el dominio `miradas.app` (para enviar correos y la página de borrado), un proyecto
  de Google Cloud con su cliente OAuth y la cuenta de Apple Developer («Iniciar sesión con Apple»). Lista en el roadmap.
- Los textos de consentimiento, privacidad y borrado los revisa el asesor legal antes de abrir la app a nadie (009).
- La clasificación de edad de adultos en las tiendas se hace al publicar (009).
- Cómo se construye lo decide el plan, con el stack de la constitución.
