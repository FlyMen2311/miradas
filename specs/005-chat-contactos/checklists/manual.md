# Comprobaciones a mano 005

«Código» es lo comprobado con tests o leyendo; «Emulador», lo recorrido en un Android virtual con la otra persona por la API
(T034); «Propietario», el repaso final, que se puede hacer con los emuladores.

## Código

- [x] Quien se queda recibe lo mismo si le deshacen el contacto, le bloquean, le denuncian o borran la cuenta
  (`chat-secrecy.integration.test.ts`).
- [x] Reintentar no repite un mensaje, aunque se perdiera la respuesta y no el mensaje (`chat-state.test.ts`,
  `chat-delivery.integration.test.ts`).
- [x] Contraste de 4,5 o más en los mensajes, la hora y el campo, en claro y en oscuro (`contrast.test.ts`).
- [x] Los botones miden 44 puntos o más, y lo que no se ha leído se dice con palabras, no solo con color.
- [x] Con «reducir movimiento» los mensajes salen ya en su sitio.

## Emulador

- [x] Escribir, recibir en menos de 2 segundos y leer: el número y la marca se van.
- [x] Sin conexión: el texto se queda, se reintenta y llega una vez.
- [x] 11 mensajes seguidos sin respuesta: el último no sale y dice por qué.
- [x] Enlace, emojis, árabe, una palabra muy larga y 1.001 caracteres.
- [ ] Deshacer el contacto desde los dos lados, y denunciar desde «Conversaciones terminadas».
- [x] Letra del sistema al máximo, pantalla corta con teclado y modo oscuro.

## Propietario

- [ ] El aspecto y los textos de la conversación, el aviso de seguridad y «Conversaciones terminadas», en claro y en oscuro.
- [ ] TalkBack: abrir, leer, escribir, deshacer, bloquear y denunciar sin ver la pantalla.
- [ ] Lo mismo en un iPhone real, antes de publicar (009).
