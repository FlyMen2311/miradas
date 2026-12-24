# Comprobaciones de las pantallas de la 002

Revisión del código del 2026-12-22 (T049). «Código» es lo comprobado leyendo o con tests; «Móvil», lo que solo se ve en
un teléfono de verdad y está **pendiente del propietario**.

## Código

- [x] Cada pantalla que pide datos tiene cargando, error con reintento y éxito. Vacío: «Sin respuesta» en el perfil, y
  sin foto se ofrece ponerla.
- [x] Los errores no dependen del color, se anuncian al lector de pantalla y conservan lo escrito.
- [x] Botones, opciones y campos miden 56 puntos de alto o más.
- [x] Las pantallas se desplazan: con la letra grande no se corta nada por altura fija.
- [x] Contraste de 4,5 o más, también sobre las manchas del fondo (`contrast.test.ts`). Se han ajustado el texto suave,
  las manchas del modo oscuro y el borde de los campos, que casi no se veía.
- [x] Página `/borrar-cuenta`: idioma, etiquetas, foco visible, sin scripts, modo claro y oscuro.

## Móvil (Android y iPhone)

- [ ] TalkBack y VoiceOver: crear una cuenta entera sin mirar la pantalla.
- [x] Letra del sistema al máximo: ningún texto cortado ni botón fuera de alcance. En el emulador,
  2026-12-24.
- [x] Foto con la cámara; y con el permiso denegado, la explicación y el botón de los ajustes. En el emulador,
  2026-12-24; guardar la foto lo cubre `photo.yaml` con una de la galería.
- [ ] Registro completo en menos de 3 minutos (SC-001), con cronómetro.

## Entrar con Google (en Android, con la compilación de desarrollo)

- [ ] «Continuar con Google» con una cuenta nueva: llega a la fecha de nacimiento.
- [ ] Cerrar la ventana de Google: vuelve a la misma pantalla, sin error.
- [ ] Con un correo que ya tiene cuenta por código: lo explica, pide el código y después se puede entrar con Google.
