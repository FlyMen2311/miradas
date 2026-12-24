# Pruebas finales con personas y móviles

Lo que el emulador no puede decir. Se hace cuando el resto esté terminado, antes de la spec 009, con dos Android y dos
cuentas que encajen. Cada punto dice de qué spec sale, para marcarlo en su `checklists/manual.md`.

## 1. En casa, con un móvil (unos 30 minutos)

- [ ] Crear una cuenta con cronómetro: menos de 3 minutos (002).
- [ ] «Continuar con Google» con una cuenta nueva, cerrando su ventana, y con un correo que ya entró con código (002).
- [ ] Abrir la app: la bienvenida se ve en menos de 3 segundos, y las animaciones y el carrusel van fluidos (001, 003).
- [ ] Con TalkBack y sin mirar: crear la cuenta, hacerse visible, mirar, responder, escribir, bloquear, denunciar, marcar y
  cambiar un interruptor de «Avisos» (002 a 008).
- [ ] Leer con calma los textos y mirar el aspecto, en claro y en oscuro (004 a 008).

## 2. En la calle, con dos móviles (una tarde)

- [ ] 10 minutos juntos con los móviles bloqueados, en un bar, en la calle y en un tren con «Voy de viaje»: los dos salen en
  «Cerca» como mucho 2 minutos después de cumplir los 5 (003).
- [ ] Cruzarse 10 veces sin pararse: nadie aparece (003).
- [ ] Alejarse más de 300 metros: la app se oculta sola y lo explica. Con «Voy de viaje», no (003).
- [ ] «Cuando nos separemos»: la mirada llega entre 15 y 19 minutos después de separarse (004).
- [ ] Marcarse los dos en secreto y volver a coincidir (006).

## 3. Batería (dejarlo solo)

- [ ] 1 hora visible con el móvil bloqueado: menos del 5 % (003).
- [ ] Cerrar la app desde las recientes: sigue visible 1 hora sin cortes, y «Ocultarme» funciona en la notificación. Mejor en
  un Xiaomi, un Samsung o un Huawei, que cierran apps (003).
- [ ] Quieto, el mismo móvil gasta menos batería que con la versión anterior a ese cambio (003).
- [ ] Una noche entera con el ahorro de batería: los avisos llegan (008, necesita Firebase).

## 4. Con otras personas

- [ ] 5 personas entienden que quien marcas en secreto no se entera (006).
- [ ] 5 personas encuentran las normas y el contacto en menos de 30 segundos (007).

## 5. Decisiones del propietario

- [ ] Con qué fotos de prueba, que se puedan usar legalmente, se mide el acierto del filtro (007, `measure-filter`).
- [ ] Quién revisa las denuncias graves en 24 horas, también en vacaciones (007).
- [ ] Que el asesor legal revise las normas, los textos de las medidas y `docs/proteccion-menores.md` (007).

## Al final, con las cuentas

- [ ] Firebase: cada aviso con la app cerrada, también después de cerrarla desde las recientes estando visible (008, T027).
- [ ] iPhone: todo lo anterior, con la cuenta de Apple Developer (009).
