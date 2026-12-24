# Comprobaciones a mano 003

Revisión del código del 2026-12-22 (T046, T047 y T049). «Código» es lo comprobado con tests, con la pila local o leyendo;
«Móviles», lo que solo se ve con dos teléfonos de verdad y está **pendiente del propietario** (T050).

## Código

- [x] Carga: 1.000 personas visibles, 200 en el mismo sitio y coincidiendo todas con todas. El 95 % de las posiciones se
  contesta en 55 ms y «Cerca» en 30 ms; el límite es 200 ms.
- [x] Cada pantalla nueva tiene cargando, vacío, error con reintento y éxito; los errores se anuncian al lector de pantalla.
- [x] Botones, opciones y campos miden 56 puntos de alto o más (SC-008).
- [x] Contraste de 4,5 o más, también en la barra de quien es visible (`contrast.test.ts`).
- [x] En «Cerca» se pasa de una persona a otra con botones; el lector solo encuentra la tarjeta del centro, y con
  «reducir movimiento» no hay carrusel.
- [x] Ninguna respuesta lleva la posición, la distancia, el sitio, la hora ni el identificador de otra persona (SC-005).

## Móviles (dos cuentas que encajen)

- [x] Hacerse visible en 3 toques como máximo, con el permiso ya dado (SC-001). Son 2: «Hacerme visible» y el
  tiempo; 3 la primera vez, con la pregunta de los avisos.
- [ ] 10 minutos juntos en un sitio real, con los móviles bloqueados: los dos aparecen en «Cerca» antes de 2 minutos tras
  cumplir los 5. Repetirlo en un bar, en la calle y en un tren con «Voy de viaje» (SC-003).
- [ ] Cruzarse por la calle sin pararse, 10 veces: nadie aparece (SC-004).
- [ ] Alejarse más de 300 metros: la app se oculta sola y lo explica. Con «Voy de viaje», no.
- [ ] 1 hora visible con el móvil bloqueado en uno de gama media: menos del 5 % de batería (SC-007).
- [ ] Android, cerrar la app desde las recientes: 1 hora visible sin cortes, y «Ocultarme» en la notificación. Probarlo en
  marcas que cierran apps, como Xiaomi, Samsung o Huawei (SC-010).
- [ ] En el mismo móvil y quieto, gasta menos batería que antes del cambio (SC-010).
- [ ] TalkBack: hacerse visible, ver «Cerca», quitar, bloquear y denunciar sin mirar la pantalla.
- [x] Letra del sistema al máximo: ningún texto cortado ni botón fuera de alcance. En el emulador,
  2026-12-24: «Cerca», «¿Cuánto rato?», bloquear y denunciar.
- [ ] El carrusel con el movimiento activado: va fluido y las tarjetas de los lados se ven inclinadas.
- [ ] Lo mismo en un iPhone real, antes de publicar (009).
