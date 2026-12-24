# Comprobaciones a mano 008

«Código» es lo comprobado con tests o leyendo; «Emulador», lo recorrido en un Android virtual; «Firebase», lo que espera a
`firebase.md`; «Propietario», lo que solo puede hacer quien lleva la app.

## Código

- [x] Nada de lo que sale hacia Google o Apple lleva nombres, textos ni correos (`notices.integration.test.ts`).
- [x] Un aviso cuyo motivo ya no existe no se envía, y se retira si ya se había enviado.
- [x] La app no se da de alta en Google hasta que se da el permiso (`plugins/with-quiet-push.js`).

## Emulador

- [x] La explicación antes del permiso, negarla y darla después desde el perfil.
- [x] Los tres interruptores, y que se conservan.
- [x] Tocar un aviso con la app cerrada y en segundo plano.
- [ ] Letra del sistema al máximo, pantalla corta y modo oscuro.

## Firebase

- [ ] Cada aviso con la app cerrada, y los tiempos de SC-001, SC-002 y SC-004.
- [ ] 10 mensajes seguidos dejan un solo aviso, y leerlos lo quita.
- [ ] Al cerrar sesión no llega ninguno más.

## Propietario

- [ ] El aspecto y los textos de la explicación, los ajustes y los avisos, en claro y en oscuro.
- [ ] TalkBack: encender y apagar un interruptor sin ver la pantalla.
- [ ] Un móvil de verdad toda una noche, con la batería en ahorro.
- [ ] iPhone: con la cuenta de Apple Developer (009).
