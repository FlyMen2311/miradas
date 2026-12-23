# Comprobaciones a mano 006

«Código» es lo comprobado con tests o leyendo; «Emulador», lo recorrido en un Android virtual con la otra persona por la API
(T025); «Propietario», el repaso final.

## Código

- [x] A quien marcan recibe lo mismo antes, durante y después, y marcar responde igual tenga lo que tenga la otra persona
  (`marks-secrecy.integration.test.ts`).
- [x] Con una sola marca, siguiendo juntos o con uno oculto no se avisa a nadie (`reunion.integration.test.ts`).
- [x] Quitar la marca, apagarla, bloquear o denunciar antes del aviso lo anula para los dos.
- [x] 20 marcas como máximo y ninguna tras apagarla, también con dos móviles a la vez (`marks.integration.test.ts`).

## Emulador

- [ ] Marcar en 2 toques, activándola ahí mismo; quitar la marca desde la tarjeta y desde el perfil.
- [ ] «Os habéis vuelto a cruzar» se abre sola, deja escribir y bloquear.
- [ ] Sin conexión, y con 20 marcas ya puestas: dice por qué no se ha marcado.
- [ ] Letra del sistema al máximo, pantalla corta y modo oscuro.

## Propietario

- [ ] El aspecto y los textos de marcar, la lista del perfil y el aviso, en claro y en oscuro.
- [ ] TalkBack: marcar, quitar, apagar, bloquear y denunciar sin ver la pantalla.
- [ ] Preguntar a 5 personas si entienden que la otra persona no lo sabrá (SC-006).
- [ ] Volver a coincidir de verdad con dos móviles, junto con la prueba de la 003 (T050).
