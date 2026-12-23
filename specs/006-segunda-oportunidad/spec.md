# Spec 006: Segunda oportunidad

**Rama**: `006-segunda-oportunidad` · **Fecha**: 2026-12-23

Estado: borrador, pendiente de aprobación del propietario.

**Objetivo**: que quien coincidió con alguien y no se atrevió a mirarle pueda guardarse esa posibilidad en secreto. Si la otra
persona hizo lo mismo y vuelven a coincidir, lo saben las dos a la vez. Si no, no lo sabe nadie.

**En qué se diferencia de una mirada (004)**: la mirada le llega a la otra persona, que decide. Marcar no le llega nunca: solo
sale a la luz si las dos se marcaron y además vuelven a coincidir.

## Clarifications

### Session 2026-12-23

- Q: ¿Cuándo se reconoce que dos personas que se marcaron han vuelto a coincidir? → A: Solo cuando las dos se han hecho
  visibles. Sin ubicación en segundo plano aparte. Cambia la decisión 7 de la hoja de ruta.
- Q: ¿Qué pasa al abrir el aviso? → A: Ya pueden hablar; las dos lo quisieron al marcarse.
- Q: ¿Cuánto dura una marca? → A: 90 días.

## Historias de usuario

### 1. Marcar a alguien en secreto (P1)

Hemos coincidido y me ha gustado, pero hoy no me atrevo a mirarle. Quiero que, si a esa persona le pasó lo mismo, haya otra
ocasión.

**Por qué primero**: sin marcar no hay nada que avisar.

**Prueba independiente**: con dos cuentas que han coincidido, marcar desde una y comprobar que la otra no recibe ni ve nada
distinto en ninguna pantalla ni respuesta del servidor.

1. **Dado** que tengo activada la segunda oportunidad, **cuando** veo a alguien en «Cerca», **entonces** puedo marcarle con un
   toque y otro para confirmar, y leo que no lo sabrá salvo que también me marque y volvamos a coincidir.
2. **Dado** que no la tengo activada, **cuando** quiero marcar a alguien, **entonces** leo en una frase qué es y puedo activarla
   ahí mismo.
3. **Dado** que he marcado a alguien, **cuando** vuelvo a su tarjeta, **entonces** veo que le he marcado y puedo quitar la marca.
4. **Dado** que alguien me ha marcado, **entonces** nada en la app ni en el servidor me lo dice, ni siquiera como un número.
5. **Dado** que he marcado a alguien que no tiene activada la segunda oportunidad, **entonces** veo lo mismo que con cualquier
   otra persona: la app no me dice que la tiene apagada.

### 2. Volver a coincidir (P1)

Nos marcamos los dos y hoy hemos vuelto a coincidir. Quiero enterarme.

**Por qué ahora**: es lo que da sentido a marcar.

**Prueba independiente**: con dos cuentas que se han marcado, volver a coincidir, separarse y comprobar que las dos reciben lo
mismo a la vez; repetir con una sola marca y comprobar que no pasa nada.

1. **Dado** que nos marcamos los dos, **cuando** volvemos a coincidir y después nos separamos, **entonces** los dos leemos a la
   vez que nos hemos vuelto a cruzar y que los dos nos marcamos.
2. **Dado** ese aviso, **entonces** no dice dónde, a qué hora ni a qué distancia, y no llega mientras seguimos en el mismo sitio.
3. **Dado** que solo marcó uno, **cuando** volvemos a coincidir, **entonces** nadie recibe nada.
4. **Dado** ese aviso, **cuando** lo abro, **entonces** podemos hablar igual que si nos hubiéramos mirado los dos, y esa
   persona queda en «Miradas».
5. **Dado** que nos marcamos los dos, **cuando** estamos en el mismo sitio y alguno no se ha hecho visible, **entonces** no cuenta
   como volver a coincidir. La app lo explica al marcar.

### 3. Tener el control (P1)

Quiero ver a quién he marcado, cambiar de idea y apagarlo todo cuando quiera.

**Por qué ahora**: es una lista secreta de personas; quien la tiene debe poder vaciarla.

**Prueba independiente**: marcar a dos personas, quitar una, apagar la segunda oportunidad y comprobar que no queda ninguna
marca guardada.

1. **Dado** mi perfil, **cuando** abro la segunda oportunidad, **entonces** veo a quién he marcado, solo con el nombre y cuándo
   caduca, y puedo quitar cada una.
2. **Dado** que apago la segunda oportunidad, **cuando** lo confirmo, **entonces** se borran todas mis marcas y la app me lo ha
   dicho antes.
3. **Dada** una marca, **cuando** pasan 90 días, **entonces** se borra sola, sin avisar a nadie.
4. **Dada** la lista, **cuando** toco a alguien, **entonces** puedo bloquearle y denunciarle.

## Casos límite

- Nos miramos los dos (004) antes de volver a coincidir: ya podemos hablar, así que las marcas se borran sin avisar de nada.
- Uno marca cuando el otro ya le había marcado y siguen en «Cerca»: no pasa nada hasta que vuelvan a coincidir otra vez.
- Seguimos juntos horas, por ejemplo en un viaje: es la misma coincidencia, no una nueva.
- Trabajamos en el mismo sitio y coincidimos cada día: la segunda coincidencia ya cuenta, y el aviso sale una sola vez.
- Bloqueo, denuncio, quito de «Cerca» o deshago el contacto con alguien a quien marqué: mi marca se borra. Con un bloqueo o una
  denuncia, se borra también la suya, sin que lo note.
- Uno cambia lo que busca o su edad deja de encajar antes de volver a coincidir: no se avisa.
- Uno se oculta justo después de coincidir: el aviso llega igual cuando se hayan separado.
- Uno quita la marca, apaga la segunda oportunidad, bloquea o denuncia después de volver a coincidir y antes del aviso: no le
  llega a ninguno de los dos, y nadie sabe por qué. Si en ese rato solo caduca la marca, el aviso llega igual.
- Uno borra su cuenta: sus marcas y las que otros le hicieron desaparecen, sin avisar.
- Sin conexión al marcar o al quitar la marca: la app dice que no se ha guardado y deja reintentar.
- Llego al máximo de marcas: la app me lo dice y me deja quitar una.

## Requisitos

- **FR-001**: solo DEBE poder marcar quien tiene activada la segunda oportunidad, que de partida está apagada (002, FR-003).
- **FR-002**: solo se DEBE poder marcar a alguien que se tiene en «Cerca», es decir, con quien se ha coincidido en las últimas 24
  horas. El servidor lo comprueba.
- **FR-003**: ninguna pantalla, aviso, número ni respuesta del servidor DEBE permitir saber que alguien ha marcado a otra
  persona, ni que tiene apagada la segunda oportunidad, hasta que se cumpla FR-004.
- **FR-004**: el aviso DEBE llegar solo si los dos tienen la segunda oportunidad activada, los dos se han marcado, han vuelto a
  coincidir después de la última de las dos marcas y siguen encajando (003).
- **FR-005**: volver a coincidir DEBE ser una coincidencia nueva, con los dos visibles, con el mismo rato juntos que en la 003
  y después de haberse separado de la anterior. La app NO DEBE pedir otro permiso de ubicación para esto.
- **FR-006**: el aviso DEBE llegar a los dos a la vez, tras 15 minutos sin estar en el mismo sitio, y como tarde a las 24 horas,
  igual que «Cuando nos separemos» (004, FR-003).
- **FR-007**: el aviso NO DEBE decir dónde, cuándo ni a qué distancia se han cruzado.
- **FR-008**: DEBE haber un máximo de 20 marcas vivas por persona, contadas en el servidor.
- **FR-009**: cada marca DEBE caducar sola a los 90 días, y quitarla, apagar la segunda oportunidad, bloquear, denunciar,
  quitar de «Cerca» o deshacer el contacto DEBEN borrarla del servidor.
- **FR-010**: la lista de personas marcadas DEBE mostrar solo el nombre y la fecha en que caduca, nunca la foto ni cuándo se
  coincidió.
- **FR-011**: bloquear y denunciar DEBEN estar a un toque en el aviso y en la lista de personas marcadas.
- **FR-012**: del aviso y de la marca DEBE quedar guardado solo quién marcó a quién y hasta cuándo. Ni posición ni lugar.
- **FR-013**: desde que llega el aviso, los dos DEBEN poder hablar con las mismas reglas que quienes se han mirado (005), y sus
  marcas se borran.
- **FR-014**: el texto que explica la segunda oportunidad en el registro y en el perfil DEBE dejar de decir que llegará más
  adelante, y DEBE decir que solo cuenta cuando los dos sois visibles.

## Entidades

- **Marca**: quién marcó a quién y hasta cuándo vale. Como mucho una por persona en cada sentido. Solo la ve quien la hizo.
- **Segunda oportunidad cumplida**: las dos personas y desde cuándo se puede ver. Existe solo si las dos se marcaron y han vuelto
  a coincidir.

## Criterios de éxito

- **SC-001**: desde «Cerca», marcar a alguien cuesta 2 toques.
- **SC-002**: lo que recibe una persona es idéntico tanto si la han marcado como si no, en todas las respuestas del servidor.
- **SC-003**: el 100 % de los avisos llega a los dos con menos de 1 minuto de diferencia, y ninguno mientras siguen en el mismo
  sitio, salvo el límite de 24 horas.
- **SC-004**: con una sola marca, ninguna de las dos personas recibe un aviso en ningún caso.
- **SC-005**: 5 segundos después de apagar la segunda oportunidad con conexión, no queda ninguna marca de esa persona.
- **SC-006**: en una prueba con 5 personas, todas explican con sus palabras que marcar no avisa a la otra persona.

## Fuera de alcance

- Avisar con la app cerrada (008): en esta spec se ve al abrir la app.
- Marcar a alguien con quien no se ha coincidido, o buscar por nombre.
- Repetir una segunda oportunidad ya cumplida.
- Reconocer a la otra persona sin que las dos se hayan hecho visibles.

## Supuestos y dependencias

- «Coincidir», «encajar» y «el mismo sitio» son los de la 003.
- Quien marca puede sospechar que no es mutuo si vuelve a ver a esa persona en «Cerca» y no recibe nada. No se puede evitar del
  todo, pero la app nunca lo confirma: también puede ser que la otra persona lo tenga apagado o que no toque todavía.
- Marcar y mirar son compatibles: se puede mirar a alguien a quien se ha marcado.
- Depende de la 003 (coincidir), la 004 (mirarse) y la 005 (hablar).
