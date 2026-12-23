# Comprobaciones a mano 007

«Código» es lo comprobado con tests o leyendo; «Emulador», lo recorrido en un Android virtual con las otras personas por la API;
«Propietario», lo que solo puede hacer quien lleva la app.

## Código

- [x] Suspendida, oculta o sin aceptar las normas: qué rutas contestan que no, una a una (`standing.integration.test.ts`).
- [x] Una suspensión y una cuenta borrada se ven igual desde fuera (`moderation-silence.integration.test.ts`).
- [x] Las fotos de antes de la 007 pasan a comprobarse y no se pierde ninguna (`database.integration.test.ts`).
- [x] El filtro funciona en la imagen de Docker y sin red. Si su hilo muere, la API sigue en pie (`photo-checker.test.ts`).
- [x] Un mensaje tapado no se guarda como tal ni lo sabe quien lo envía (`chat.integration.test.ts`).

## Emulador

- [x] Aceptar las normas, un nombre rechazado, un mensaje tapado, una suspensión, su reclamación y la respuesta.
- [x] Foto en revisión y rechazada. «Comprobándose» dura alrededor de un segundo y usa el mismo panel: no se ha llegado a ver.
- [x] Demostrar la edad con dos imágenes inventadas. Después de enviarlas no queda ninguna copia en el móvil.
- [x] Letra del sistema al máximo, pantalla corta y modo oscuro.

## Propietario

- [ ] El aspecto y los textos de las pantallas nuevas, en claro y en oscuro.
- [ ] TalkBack: leer una suspensión, reclamar y abrir un mensaje tapado sin ver la pantalla.
- [ ] Resolver una denuncia de principio a fin en menos de 2 minutos (SC-002).
- [ ] 5 personas encuentran las normas y el contacto en menos de 30 segundos (SC-007).
- [ ] Medir el acierto del filtro con un conjunto de fotos de prueba (SC-006), con `measure-filter`.
- [ ] Decidir quién revisa las denuncias graves en 24 horas, también en vacaciones (SC-001).
- [ ] Que el asesor legal revise las normas, los textos de las medidas y `docs/proteccion-menores.md`.
