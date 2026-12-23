# Comprobaciones a mano 004

«Código» es lo comprobado con tests o leyendo; «Emuladores», lo recorrido con dos Android virtuales (T034); «Propietario»,
el repaso final, que se puede hacer con los emuladores.

## Código

- [x] Quien mira recibe lo mismo si no la han abierto, la han visto, la han dejado pasar, ha caducado o le habían quitado
  (`looks-secrecy.integration.test.ts`, SC-003).
- [x] El límite de 5 no se salta con dos móviles a la vez ni se recupera bloqueando (`looks.integration.test.ts`).
- [x] Contraste de 4,5 o más en el menú y en el número de miradas nuevas, en claro y en oscuro (`contrast.test.ts`).
- [x] El menú mide 44 puntos de alto o más, y los botones, 56.
- [x] Con «reducir movimiento» no hay ondas ni burbujas, y las dos fotos salen ya juntas.

## Emuladores

Recorrido el 2026-12-23 con dos Android virtuales. Las coincidencias se escribieron en la base de datos de prueba; coincidir es
de la 003.

- [x] Mirar con «Ahora» en 2 toques, y que a la otra persona le salga en menos de 10 segundos (2,7).
- [x] Dejar pasar y deshacer: quien mira sigue leyendo «Enviada».
- [x] Aceptar: los dos ven «Os habéis mirado», y a quien miró se le abre sola (7,5 segundos).
- [x] Miradas cruzadas: «Os habéis mirado» sin aceptar.
- [x] La sexta mirada en 24 horas no sale y dice cuándo se podrá.
- [x] Sin conexión: lo dice, y al reintentar solo se gasta una.
- [x] Bloquear desde «Miradas»: desaparece para los dos.
- [x] «Desaparecer de Cerca»: se van las pendientes y sigue con quien ya te has mirado.
- [x] Letra del sistema al máximo: el menú y las pantallas nuevas se leen y se alcanzan.

## Propietario

- [ ] El aspecto y los textos de «Mirar», «Miradas» y «Os habéis mirado», en claro y en oscuro.
- [ ] TalkBack: mirar, responder, bloquear y denunciar sin ver la pantalla.
- [ ] «Cuando nos separemos» con dos móviles de verdad: llega entre 15 y 19 minutos después de separarse.
- [ ] Lo mismo en un iPhone real, antes de publicar (009).
