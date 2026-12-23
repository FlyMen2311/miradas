# Spec 008: Avisos

**Rama**: `008-avisos` · **Fecha**: 2026-12-23

Estado: borrador, pendiente de aprobación del propietario.

**Objetivo**: guardar el móvil y enterarse de lo que importa. Hoy una mirada, un mensaje o una coincidencia solo se ven al abrir
la app, y muchas caducan sin que nadie las lea.

## Clarifications

### Session 2026-12-23

- Q: ¿Qué se lee en la pantalla bloqueada? → A: Solo que hay algo nuevo, sin nombre ni texto.
- Q: ¿Cuándo se avisa de una coincidencia? → A: Cuando ya se han separado, unos 15 minutos después.

## Historias de usuario

### 1. Enterarme de que me miran o me escriben (P1)

Tengo la app cerrada. Quiero saber que alguien me ha mirado, que ha querido también o que me ha escrito.

**Por qué primero**: una mirada dura poco y un mensaje sin respuesta enfría la conversación.

**Prueba independiente**: con la app cerrada y el móvil bloqueado, recibir una mirada, una mirada mutua y un mensaje de cuentas de
prueba, y tocar cada aviso.

1. **Dado** que tengo la app cerrada, **cuando** me llega una mirada, **entonces** recibo un aviso, y al tocarlo veo las miradas
   por responder.
2. **Dado** que alguien acepta mi mirada, **entonces** recibo un aviso, y al tocarlo veo «Os habéis mirado».
3. **Dado** que me escriben, **entonces** recibo un aviso, y al tocarlo se abre esa conversación.
4. **Dado** que me escriben varias veces seguidas, **entonces** hay un solo aviso por conversación, no uno por mensaje.
5. **Dado** que los dos nos marcamos y nos hemos vuelto a cruzar, **entonces** nos avisa a los dos a la vez, cuando ya nos
   hemos separado, igual que dentro de la app (006).
6. **Dada** una mirada para «Cuando nos separemos», **entonces** el aviso llega cuando llega la mirada, nunca antes.
7. **Dado** que tengo la app abierta, **entonces** no aparece el aviso del móvil: ya lo veo dentro.
8. **Dado** cualquier aviso, **entonces** leo solo que hay algo nuevo, como «Alguien te ha mirado» o «Tienes un mensaje nuevo»,
   sin nombre, foto ni texto, también con el móvil desbloqueado.

### 2. Saber que he coincidido con alguien (P1)

Voy con el móvil en el bolsillo y soy visible. Quiero enterarme de que ha aparecido alguien en «Cerca» antes de que caduque.

**Por qué ahora**: es para lo que sirve la app, y dura 24 horas.

**Prueba independiente**: coincidir con dos cuentas de prueba con la app cerrada, y mirar cuántos avisos llegan, cuándo y qué
dicen.

1. **Dado** que he coincidido con alguien, **entonces** recibo «Has coincidido con alguien», sin nombre, foto, edad ni lugar.
2. **Dado** que la otra persona sigue a mi lado, **entonces** el aviso espera: llega entre 15 y 19 minutos después de
   separarnos, como en la segunda oportunidad (006).
3. **Dado** que coincido con varias personas en un rato, **entonces** recibo un solo aviso, no uno por persona.
4. **Dado** que ya he visto a esa persona en «Cerca», o que ya no está ahí, **entonces** no me avisa de ella.
5. **Dado** que toco el aviso, **entonces** se abre «Cerca».
6. **Dado** que dejo de ser visible o cierro la app sin que se sepa si nos hemos separado, **entonces** cuenta como separarnos.

### 3. Decidir qué me avisa (P1)

No quiero que el móvil suene por todo, ni que otra persona lea en mi pantalla que uso Miradas.

**Por qué ahora**: un aviso que no se puede apagar acaba con la app desinstalada.

**Prueba independiente**: apagar cada tipo por separado y comprobar que ese deja de llegar y los demás siguen; negar el permiso y
usar la app entera.

1. **Dado** que todavía no he dado permiso, **cuando** hay algo de lo que avisarme por primera vez o me hago visible,
   **entonces** la app me explica para qué sirve antes de que pregunte el móvil.
2. **Dado** que digo que no, **entonces** la app funciona igual y no vuelve a insistir; puedo activarlo desde mi perfil.
3. **Dado** mi perfil, **entonces** puedo encender o apagar por separado: miradas, mensajes y coincidencias.
4. **Dado** que tengo los avisos bloqueados en los ajustes del móvil, **cuando** intento encenderlos, **entonces** la app me
   lo dice y me lleva a esos ajustes.
5. **Dado** que cierro sesión o borro mi cuenta, **entonces** ese móvil deja de recibir avisos al momento.

### 4. Enterarme de lo que pasa con mi cuenta (P2)

Me han suspendido, han contestado a mi reclamación o me piden demostrar mi edad, y hay un plazo.

**Por qué después**: ya se ve al abrir la app (007), pero un plazo de 7 días puede pasar sin que nadie la abra.

**Prueba independiente**: aplicar cada medida a una cuenta de prueba con la app cerrada y tocar el aviso.

1. **Dada** una medida, una respuesta a mi reclamación o la petición de demostrar mi edad, **entonces** recibo «Hay novedades
   sobre tu cuenta», sin decir cuál, y al tocarlo leo la explicación.
2. **Dado** que me quedan 2 días para demostrar mi edad y no lo he hecho, **entonces** recibo un recordatorio, uno solo.
3. **Dado** que mi foto se publica o se rechaza después de esperar a una persona, **entonces** recibo el mismo aviso.

## Casos límite

- Me bloquean, me denuncian, deshacen el contacto o borran la cuenta antes de que yo lea el aviso: al tocarlo se abre la lista,
  sin decir qué ha pasado. Si el aviso aún no había salido, no sale.
- Una mirada caduca, la dejan pasar o alguien quita su marca: no hay aviso de ninguna clase. Un rechazo no se comunica.
- El móvil está apagado o sin conexión: al volver llega lo que siga vigente; lo caducado no llega.
- Uso la cuenta en dos móviles: avisa en los dos, y al leerlo en uno desaparece del otro en cuanto tenga conexión.
- En el mismo móvil entra otra cuenta: solo recibe los avisos de la que está abierta.
- Estoy oculto o suspendido: solo recibo los avisos de mi cuenta, ninguno de otras personas.
- Quien envía no sabe si el aviso ha llegado, si está apagado ni si se ha tocado.
- El servicio que reparte los avisos falla: la app sigue funcionando y todo se ve al abrirla.

## Requisitos

- **FR-001**: DEBE avisar, con la app cerrada o en segundo plano, de: mirada recibida, mirada mutua, mensaje, segunda
  oportunidad, coincidencia y novedades de la propia cuenta.
- **FR-002**: un aviso NUNCA DEBE decir ni permitir deducir la posición, la distancia, la dirección ni el lugar de nadie.
- **FR-003**: el aviso de coincidencia DEBE esperar a que las dos personas se hayan separado, omitir quién es y cuántas personas
  son, y agrupar las de un mismo rato en uno.
- **FR-004**: ningún aviso DEBE llevar nombre, foto, texto de un mensaje, correo, orientación ni motivo de una medida, ni a la vista
  ni en lo que pasa por los servicios de Google y Apple.
- **FR-005**: un aviso NO DEBE adelantar nada que la app todavía no enseñe, como una mirada que espera a la separación.
- **FR-006**: NO DEBE haber avisos de miradas caducadas o rechazadas, marcas, bloqueos, denuncias ni contactos deshechos.
- **FR-007**: antes de enviar cada aviso, el servidor DEBE volver a comprobar que quien lo recibe puede ver eso.
- **FR-008**: DEBE haber un solo aviso vivo por conversación y uno por cada otro tipo; el nuevo sustituye al anterior.
- **FR-009**: tocar un aviso DEBE abrir lo que anuncia en un toque, también con la app cerrada del todo.
- **FR-010**: el permiso DEBE pedirse con una explicación propia antes, una vez, y negarlo NO DEBE quitar ninguna función.
- **FR-011**: miradas (con mutuas y segunda oportunidad), mensajes y coincidencias DEBEN poder apagarse por separado en el
  perfil. Los de la propia cuenta solo se apagan en los ajustes del móvil.
- **FR-012**: lo que identifica a un móvil para avisarle es un dato personal: DEBE borrarse al cerrar sesión, al borrar la cuenta
  y cuando el móvil deja de aceptarlo, y no aparecer en los registros.
- **FR-013**: el aviso fijo de «visible» (003) DEBE seguir igual y no confundirse con estos.
- **FR-014**: los avisos NO DEBEN usarse para publicidad ni para pedir a nadie que vuelva a la app.

## Entidades

- **Móvil que recibe avisos**: de quién es, a dónde se le envía y desde cuándo. Se borra con la sesión.
- **Preferencias de avisos**: qué tipos quiere cada persona. Encendidos de entrada para quien da permiso.
- **Aviso pendiente**: a quién, de qué tipo y desde cuándo; sin el contenido. Se borra al enviarse o al caducar.

## Criterios de éxito

- **SC-001**: el 95 % de los avisos de miradas y mensajes llega en menos de 10 segundos a un móvil con conexión.
- **SC-002**: tocar un aviso lleva a su pantalla en menos de 3 segundos.
- **SC-003**: en una prueba con todos los tipos, ningún aviso contiene un dato que FR-002 a FR-004 prohíben.
- **SC-004**: 10 mensajes seguidos dejan un solo aviso en la pantalla.
- **SC-005**: tras cerrar sesión, no llega ninguno de 20 avisos enviados a esa cuenta.
- **SC-006**: en las pantallas nuevas no hay fallos de contraste ni objetivos táctiles de menos de 44 puntos.

## Fuera de alcance

- Avisos por correo, salvo los que ya existen; contestar desde el propio aviso; elegir el sonido.
- Horas de silencio propias: ya las tiene el móvil, y de noche es cuando más se coincide.
- El número sobre el icono de la app.

## Supuestos

- Para los avisos hace falta Firebase, de Google, gratuito, con una cuenta del propietario. En iPhone hace falta además la cuenta de
  Apple Developer: se deja preparado y se prueba con ella en la 009, como el botón de Apple.
- La app ya pide permiso de avisos en Android al hacerse visible, para el aviso fijo. Es el mismo permiso: se pregunta una vez.
- La spec se construye cuando la 007 está en `main`.
