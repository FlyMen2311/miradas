# Spec 007: Seguridad y moderación

**Rama**: `007-seguridad-moderacion` · **Fecha**: 2026-12-23

Estado: borrador, pendiente de aprobación del propietario.

**Objetivo**: que una denuncia sirva para algo. Alguien la lee pronto, puede apartar a quien hace daño y se lo explica, y las
fotos y los textos inadecuados se paran antes de que los vea nadie. Bloquear y denunciar ya existen (003 a 006). Sin esta
spec la app no se abre a nadie.

## Clarifications

### Session 2026-12-23

- Q: ¿Qué pasa con la persona denunciada mientras nadie ha revisado la denuncia? → A: Se oculta solo si es grave: una
  denuncia por menor de edad, o 3 personas distintas en 30 días.
- Q: ¿Quién decide si una foto se publica? → A: Un filtro en nuestro servidor; las dudosas esperan a que las mire la moderación.
- Q: ¿Cómo demuestra su edad quien ha sido denunciado? → A: Con un documento en el que solo se vean la foto y la fecha de
  nacimiento, y un selfie. Lo mira la moderación y se borra al decidir.

## Historias de usuario

### 1. Revisar las denuncias (P1)

Soy quien modera. Quiero ver lo que se ha denunciado, lo más grave primero, y decidir con lo justo a la vista.

**Por qué primero**: hoy las denuncias se guardan y nadie puede leerlas.

**Prueba independiente**: con denuncias de prueba de cada motivo, entrar como moderador, ver el orden, resolver una de cada
forma y comprobar que una cuenta normal no puede entrar.

1. **Dadas** varias denuncias sin resolver, **cuando** entro en la página de moderación, **entonces** las veo agrupadas por
   persona denunciada, primero las de menor de edad, después las de acoso y luego por antigüedad, con las horas que llevan.
2. **Dada** una denuncia, **cuando** la abro, **entonces** veo el motivo, el texto, los mensajes que la acompañan, la foto, el
   nombre y la edad de la persona denunciada y sus medidas anteriores, y nada más: ni correos, ni posiciones, ni a quién busca,
   ni otras conversaciones.
3. **Dada** una denuncia abierta, **cuando** decido, **entonces** puedo descartarla, retirar la foto o el nombre, avisar,
   suspender 7 días, suspender para siempre o pedir que se compruebe la edad, siempre con un motivo.
4. **Dado** que no soy moderador, **cuando** intento entrar, **entonces** no veo nada, ni siquiera que esa página existe.
5. **Dado** que abro una denuncia o decido sobre ella, **entonces** queda anotado quién lo hizo, qué y cuándo.
6. **Dada** una denuncia nueva, **entonces** me llega un correo que dice que hay algo por revisar, sin datos de nadie.

### 2. Dejar fuera a quien hace daño (P1)

Me han denunciado con razón. No puedo seguir usando la app, pero sé por qué y qué puedo hacer.

**Por qué ahora**: revisar sin poder apartar a nadie no protege.

**Prueba independiente**: suspender una cuenta de prueba que está visible y con conversaciones abiertas, y mirar qué ven ella y
las demás.

1. **Dado** que me suspenden, **entonces** en segundos dejo de ser visible, desaparezco de «Cerca», de las miradas y de las
   conversaciones de los demás, y no puedo mirar, marcar ni escribir.
2. **Dado** que me han suspendido, **cuando** abro la app, **entonces** leo qué norma he incumplido, hasta cuándo dura y cómo
   reclamar. No leo quién me denunció ni nada que permita adivinarlo.
3. **Dado** que me han suspendido, **entonces** todavía puedo reclamar, borrar mi cuenta y cerrar sesión.
4. **Dada** una suspensión de 7 días, **cuando** termina, **entonces** vuelvo a usar la app sin hacer nada más, y sin ser
   visible hasta que yo lo active.
5. **Dado** que me han suspendido para siempre, **cuando** borro la cuenta e intento abrir otra con el mismo correo, Google o
   Apple, **entonces** no puedo.
6. **Dado** que suspenden a alguien con quien hablo, **entonces** veo lo mismo que si hubiera borrado su cuenta.
7. **Dado** que recibo un aviso sin suspensión, **cuando** abro la app, **entonces** lo leo una vez y sigo usándola.
8. **Dado** que me denuncian por parecer menor, o me denuncian 3 personas distintas en 30 días, **entonces** quedo oculto hasta
   que se revise: dejo de ser visible y no puedo mirar, marcar ni escribir. Leo que mi perfil está en revisión y por qué norma.
9. **Dado** que estaba oculto y la denuncia se descarta, **entonces** recupero todo como estaba, también mis conversaciones.
10. **Dada** cualquier otra denuncia, **entonces** sigo usando la app y no sé nada hasta que haya una medida.

### 3. Que lo inadecuado no llegue a verse (P1)

Abro la app y no quiero encontrarme una foto sexual ni un insulto.

**Por qué ahora**: las dos tiendas lo exigen, y Apple pide desde octubre de 2026 impedir de forma activa las imágenes íntimas
sin consentimiento, también las hechas con IA.

**Prueba independiente**: subir fotos de prueba sin contenido real (los conjuntos de prueba del propio filtro) y nombres y
mensajes de una lista, y comprobar qué ven los demás.

1. **Dado** que subo una foto, **entonces** nadie más la ve hasta que ha pasado la comprobación, y mientras tanto leo que se
   está comprobando. Si es claramente correcta, se publica sola.
2. **Dada** una foto con desnudos, violencia o sin ninguna cara, **entonces** no se publica, leo por qué y puedo elegir otra o
   pedir que la mire una persona.
3. **Dado** un nombre con insultos, contenido sexual, un teléfono o una dirección web, **entonces** no se guarda y leo por qué.
4. **Dado** un mensaje con amenazas, insultos graves o contenido sexual explícito, **cuando** lo recibo, **entonces** aparece
   tapado, puedo verlo si quiero y tengo «Denunciar» al lado. A quien lo escribe no se le dice.
5. **Dada** una foto dudosa, **entonces** espera a la moderación, que la publica o la rechaza. Mientras tanto sigue a la
   vista mi foto anterior, si la tenía, y puedo elegir otra.

### 4. Reclamar (P2)

Creo que se han equivocado conmigo. Quiero que alguien lo vuelva a mirar.

**Por qué ahora**: apartar a alguien por error también hace daño, y quien se equivoca tiene que poder corregirlo.

**Prueba independiente**: reclamar una suspensión de prueba, aceptarla y rechazar otra.

1. **Dado** que me han retirado una foto, avisado o suspendido, **cuando** reclamo, **entonces** escribo mi explicación una vez
   por medida y leo cuándo tendré respuesta.
2. **Dada** una reclamación aceptada, **entonces** la medida se quita al momento, no cuenta como antecedente y se me dice.
3. **Dada** una reclamación rechazada, **entonces** leo el motivo y que la decisión es definitiva.

### 5. Comprobar la edad de quien ha sido denunciado (P2)

Me han denunciado por parecer menor. Tengo 24 años y quiero demostrarlo sin regalar mis datos.

**Por qué ahora**: la 002 se conforma con la fecha declarada y dejó esta comprobación para aquí.

**Prueba independiente**: pedir la comprobación a una cuenta de prueba con imágenes inventadas, aprobarla y rechazar otra.

1. **Dado** que me la piden, **entonces** sigo oculto hasta que se resuelva, y leo por qué, qué se me pide (el documento tapado
   y un selfie) y cuándo se borra.
2. **Dado** que demuestro que soy mayor de edad, **entonces** vuelvo a usar la app y nadie puede volver a pedírmelo por una
   denuncia de edad.
3. **Dado** que soy menor, o no respondo en 14 días, **entonces** se borra mi cuenta igual que en la 002, con el mismo rechazo
   durante 1 año.
4. **Dado** que ya se ha decidido, **entonces** lo que envié se borra en ese momento.
5. **Dado** que voy a enviarlo, **entonces** veo un ejemplo de cómo tapar el nombre, el número y todo lo demás del documento. Si
   se ve algo de más, la moderación puede pedirme otra imagen y la anterior se borra.

### 6. Saber que ha servido y dónde quejarse (P2)

He denunciado a alguien. Quiero saber que no ha caído en saco roto.

**Por qué ahora**: las dos tiendas piden un contacto a la vista, y denunciar sin respuesta desanima a hacerlo.

**Prueba independiente**: denunciar, resolver y leer la respuesta; encontrar las normas y el contacto desde el perfil y desde
la web sin tener cuenta.

1. **Dado** que se resuelve mi denuncia, **cuando** abro la app, **entonces** leo que se ha revisado y si se ha tomado alguna
   medida, sin decir cuál. La persona sigue bloqueada para mí en los dos casos.
2. **Dado** que abro mi perfil, **entonces** llego en 2 toques a las normas y al contacto para quejas.
3. **Dado** que no tengo cuenta, **entonces** encuentro en la web las normas, las que protegen a los menores y el contacto.
4. **Dado** que abro una cuenta nueva, **entonces** acepto las normas antes de publicar nada; si cambian, vuelvo a aceptarlas.

## Casos límite

- Muchas personas se ponen de acuerdo para denunciar a alguien: pueden ocultarla hasta la revisión, pero ninguna suspensión se
  decide sin una persona, y descartar las denuncias la devuelve como estaba.
- Tres denuncias de la misma persona, o de cuentas que ya no existen, cuentan como una.
- Quien está oculto tenía conversaciones: los demás las siguen viendo igual y no reciben respuesta. Nada les dice que está
  oculto.
- La persona denunciada borra su cuenta antes de la revisión: la denuncia se puede resolver y el rechazo se aplica a su huella.
- Quien denuncia borra su cuenta: la denuncia sigue en pie, sin decir de quién era.
- Alguien denuncia sin parar a gente que no ha hecho nada: se le puede avisar o suspender como a cualquiera.
- La comprobación automática no responde: la foto espera sin publicarse; el nombre y los mensajes siguen funcionando.
- Una foto o un mensaje parece mostrar abuso de menores: no se publica o se retira, la revisión es urgente, y quien
  modera suspende al momento, conserva la prueba y lo comunica a las autoridades (FR-016).
- Dos moderadores abren la misma denuncia: solo cuenta la primera decisión y el segundo lo lee.
- Quien modera es la persona denunciada o quien denuncia: no puede resolverla.
- Una suspensión llega mientras escribo un mensaje: no se envía y leo el motivo de la suspensión.

## Requisitos

- **FR-001**: DEBE haber una página de moderación, fuera de la app, solo para las personas que el propietario autorice, con un
  segundo paso además de la contraseña o el código del correo.
- **FR-002**: la moderación DEBE ver solo lo que necesita para decidir (historia 1, punto 2). NO DEBE poder ver posiciones,
  sitios, a quién busca alguien ni conversaciones no denunciadas.
- **FR-003**: cada acceso a una denuncia y cada decisión DEBEN quedar anotados 1 año, con quién, qué y cuándo.
- **FR-004**: una denuncia por menor de edad o por acoso DEBE revisarse en 24 horas, y las demás, y las fotos dudosas, en
  72. Pasado ese tiempo sale destacada y se vuelve a avisar por correo.
- **FR-005**: las medidas DEBEN ser: descartar, retirar la foto o el nombre, avisar, suspender 7 días, suspender para siempre y
  pedir que se compruebe la edad.
- **FR-006**: una suspensión DEBE surtir efecto en todos los móviles de esa persona y ante los demás en menos de 10 segundos.
  Se comprueba en el servidor en cada petición.
- **FR-007**: lo que ven los demás de una persona suspendida DEBE ser idéntico a una cuenta borrada, también en las respuestas
  del servidor.
- **FR-008**: toda medida DEBE explicarse a quien la recibe: norma incumplida, qué medida es, cuánto dura, si la detectó una
  máquina y cómo reclamar. NO DEBE decir quién denunció, cuándo ni en qué conversación.
- **FR-009**: quien está suspendido DEBE poder reclamar, borrar su cuenta y cerrar sesión, y nada más. Quien está
  oculto puede además leer sus conversaciones, cambiar su perfil y enviar lo que se le pida.
- **FR-010**: suspender para siempre DEBE impedir abrir otra cuenta con el mismo correo, Google o Apple. Si borra la cuenta,
  dura 1 año más, con la misma huella cifrada de la 003.
- **FR-011**: una denuncia por menor de edad, o 3 de personas distintas en 30 días, DEBE ocultar a la persona hasta la
  revisión, que entonces es urgente (24 horas). Una denuncia ya descartada no vuelve a contar. Ocultar no borra nada.
- **FR-012**: una foto NO DEBE verla nadie más que su dueño hasta pasar la comprobación. Las que ya existen se comprueban antes
  de abrir la app.
- **FR-013**: la comprobación automática NO DEBE enviar fotos, nombres ni mensajes a otras empresas.
- **FR-014**: un mensaje tapado NO DEBE guardarse aparte ni avisar a la moderación: solo se revisa si alguien lo denuncia.
- **FR-015**: se DEBE poder reclamar cada medida una vez, durante 6 meses, con respuesta en 7 días. DEBE decidirla una persona,
  nunca una máquina.
- **FR-016**: DEBE haber normas públicas que prohíban el abuso y la explotación de menores, y un procedimiento escrito para
  conservar la prueba y comunicarlo a las autoridades, con una persona de contacto.
- **FR-017**: solo DEBE pedirse el documento tapado y un selfie. Lo enviado para demostrar la edad DEBE guardarse cifrado,
  verlo solo la moderación, y borrarse al decidir o a los 14 días. Solo queda que se comprobó y cuándo.
- **FR-018**: las normas y el contacto para quejas DEBEN estar en el perfil y en una página web que se lee sin cuenta.
- **FR-019**: DEBEN aceptarse las normas al abrir la cuenta. Quien ya la tenga las acepta la próxima vez que abra la app.
- **FR-020**: quien denuncia DEBE saber que su denuncia se ha resuelto y si hubo medida, sin decir cuál.
- **FR-021**: nada de esto DEBE aparecer en los registros del servidor ni en los correos: ni nombres, ni textos, ni motivos.

## Entidades

- **Denuncia** (003 y 005): pasa a tener estado, quién la resolvió, cuándo y con qué decisión. Se sigue borrando al año.
- **Medida**: a quién, cuál, por qué norma, desde cuándo, hasta cuándo y si se ha anulado.
- **Reclamación**: de qué medida, el texto, la respuesta y cuándo.
- **Moderador**: una persona autorizada por el propietario.
- **Anotación**: qué hizo un moderador y cuándo.
- **Comprobación de edad**: en qué estado está y cuándo caduca; las imágenes, solo mientras se decide.
- **Ocultación**: a quién, desde cuándo y por qué denuncias; termina con la revisión.
- **Foto** (002): pasa a tener estado: comprobándose, publicada, en revisión o rechazada.

## Criterios de éxito

- **SC-001**: el 95 % de las denuncias de menor de edad o acoso se resuelve en 24 horas.
- **SC-002**: una denuncia normal se resuelve en menos de 2 minutos desde que se abre.
- **SC-003**: 10 segundos después de suspender a alguien visible, ninguna otra persona lo ve en ninguna pantalla.
- **SC-004**: lo que recibe una persona es idéntico si a la otra la han suspendido o si ha borrado su cuenta.
- **SC-005**: el 95 % de las fotos correctas se publica en menos de 1 minuto.
- **SC-006**: de un conjunto de prueba, se para al menos el 95 % de las fotos con desnudos y como mucho el 5 % de las correctas.
- **SC-007**: en una prueba con 5 personas, todas encuentran las normas y el contacto en menos de 30 segundos.
- **SC-008**: en las pantallas nuevas no hay fallos de contraste ni objetivos táctiles de menos de 44 puntos.

## Fuera de alcance

- Pedir la identidad o la edad a todo el mundo al abrir la cuenta.
- Leer conversaciones que nadie ha denunciado.
- Avisar en el móvil de una medida o de una respuesta con la app cerrada (008): se ve al abrirla.
- Enviar fotos por el chat.
- Redactar los textos legales definitivos (009): aquí se escriben las normas en lenguaje claro.

## Supuestos y dependencias

- Al principio modera el propietario, y puede autorizar a más personas.
- Los plazos de 24 y 72 horas cuentan todos los días. Antes de abrir la app hay que decidir quién cubre las vacaciones.
- Hacen falta una dirección de correo para quejas y el dominio (009). Hasta entonces, las de prueba.
- El asesor legal revisa antes de abrir: las normas, el texto de cada medida, el procedimiento de FR-016 y la comprobación de
  edad.
- La explicación de cada medida y la respuesta a quien denuncia siguen el Reglamento de Servicios Digitales de la UE, que las
  pide también a empresas pequeñas.
- Ninguna comprobación automática acierta siempre: por eso existen denunciar y reclamar.
- Depende de la 002 (cuenta, foto y rechazo a menores), la 003 (bloquear, denunciar y la huella) y la 005 (mensajes que
  acompañan a la denuncia).
