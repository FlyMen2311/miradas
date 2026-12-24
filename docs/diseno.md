# Diseño: Brisa

Elegido por el propietario el 2026-12-21 entre diez direcciones. Lienzo con las 12 pantallas de Brisa, en claro y en
oscuro, que se pueden tocar: https://claude.ai/artifact/X2XK3msLFqscMH2Cfo13TA (filas D y D2).

La idea: menta y cristal. Manchas de color suaves que se mueven detrás de todo, paneles translúcidos encima y las fotos
de las personas como protagonistas. La app sigue el modo claro u oscuro del móvil.

## Tokens

Los valores viven en un único sitio del código (principio VII). Esta tabla es la referencia; si cambian, cambian aquí
primero.

| Token          | Claro                         | Oscuro                        | Uso                                                |
| -------------- | ----------------------------- | ----------------------------- | -------------------------------------------------- |
| `fondo`        | `#EEF7F3`                     | `#061513`                     | Fondo de la pantalla                               |
| `texto`        | `#0B2621`                     | `#ECFFF8`                     | Texto principal                                    |
| `texto-suave`  | `#425D56`                     | `#BCD8D0`                     | Texto secundario e iconos del menú sin marcar      |
| `acento`       | `#0A9A79`                     | `#5EE6C1`                     | Aros, puntos, interruptores. Nunca texto en claro  |
| `acento-texto` | `#087A60`                     | `#5EE6C1`                     | Enlaces y texto en color de acento                 |
| `boton`        | `#0B2621`                     | `#5EE6C1`                     | Botón principal                                    |
| `boton-texto`  | `#FFFFFF`                     | `#04211B`                     | Texto del botón principal                          |
| `aviso`        | `#FF5C7A`                     | `#FF5C7A`                     | Contador de miradas nuevas                         |
| `aviso-texto`  | `#0B2621`                     | `#0B2621`                     | Número sobre `aviso`                               |
| `sobre-foto`   | `#FFFFFF`                     | `#FFFFFF`                     | Nombre y edad sobre una foto                       |
| `velo`         | `#041411` al 66 %             | `#041411` al 66 %             | Oscurece el pie de la foto bajo el nombre          |
| `marcado`      | `#0A9A79` al 16 %             | `#5EE6C1` al 18 %             | Sección actual del menú y botón pequeño            |
| `mancha-1/2/3` | `#7DF0CF` `#9CCBFF` `#C9F59E` | `#095344` `#1A4985` `#26521D` | Manchas del fondo                                  |

Contraste comprobado (WCAG 2.2 AA), claro y oscuro: texto 14,6 y 18,0; texto suave 6,6 y 12,3; acento como texto 4,9 y
12,1; botón 16,0 y 11,0. El acento claro `#0A9A79` da 3,3 sobre el fondo: solo para elementos que no son texto.
El texto y el texto suave dan 4,5 o más también sobre el centro de las manchas, y el nombre, sobre una foto blanca; lo mide
`contrast.test.ts`.

**Cristal**: fondo blanco al 55 % (oscuro: al 7 %), desenfoque de 22 y saturación 1,6, borde interior de 1 punto blanco
al 85 % (oscuro: al 12 %) y sombra suave. Sobre una foto, el panel sube al 84 % (oscuro: `#061513` al 78 %) para que el
texto se lea. Donde el sistema no desenfoca, se usa el color sólido equivalente.

**Letra**: Plus Jakarta Sans. Títulos en 800 con interletraje −0,035 em, de 48 puntos en la bienvenida, 34 en cada
pantalla, 28 en el nombre sobre la foto y 22 dentro de ella; texto de 16 puntos; nada por debajo de 13.

**Formas**: botones de 56 a 58 puntos de alto con radio 22; tarjetas de foto con radio 30 a 34; paneles con radio 24 a
34. Objetivos táctiles de 44 puntos como mínimo.

## Movimiento

- Manchas del fondo: deriva lenta, de 14 a 19 segundos.
- Entradas: subir y enfocar (0,55 a 0,7 s, curva suave al final), escalonadas 80 ms.
- Botones: se hunden un poco bajo el dedo y vuelven con rebote.
- Logotipo: empieza con los dos ojos abiertos y cierra el derecho. Al abrir la app, una vez, y deja paso a la pantalla; en
  la bienvenida y donde no hay nadie, cada pocos segundos. Salen ondas de él mientras eres visible.
- «Cerca»: carrusel con profundidad; la tarjeta del centro delante y las de los lados inclinadas y algo borrosas.
- Enviar mirada: ondas que salen de la foto.
- Os habéis mirado: las dos fotos llegan desde los lados, se juntan y salen burbujas de colores.
- Chat: el mensaje nuevo sube un poco (0,18 s). Los propios, en el color del botón y a la derecha; los otros, a la izquierda.
- Menú (Cerca, Miradas y Perfil): cada sección con su icono; una burbuja marca la actual y se desliza con rebote al
  cambiar. El número de miradas nuevas salta al cambiar. Su letra crece hasta 1,5 veces,
  porque son tres en una fila; el lector de pantalla dice la sección y cuántas miradas nuevas hay.
- Con «reducir movimiento» activado no se mueve nada: todo aparece ya en su sitio.

## Logotipo

**El guiño**, elegido por el propietario el 2026-12-23 entre catorce: una cara que sonríe y guiña el ojo derecho. Verde
`#C9F59E` con trazos `#0B2621`, igual en claro y en oscuro (`logo` y `logo-tinta`). En la app lo dibuja
`src/ui/logo.tsx`; los iconos y la pantalla de carga están en `apps/app/assets/`. En un solo color, solo los trazos.
Antes de publicar (009) hay que comprobar que no choca con una marca registrada: hay apps de citas llamadas «Wink».

## Composición

- **Calma**: un solo botón oscuro por pantalla, el de lo que se viene a hacer. Lo secundario, en cristal; lo que se usa poco,
  solo con palabras (`quiet`). El menú y la barra de «visible» no compiten con él.
- **Persona**: la foto, vertical (4:5) y a todo el ancho. El nombre y la edad van en blanco directamente sobre ella, a 28
  puntos, con el pie de la foto oscurecido (`velo`); las flechas y «1 de 4», arriba y también sobre la foto. En una lista,
  foto redonda, con aro de color solo si hay algo nuevo.
- **Lo que se pregunta, primero**: la respuesta va justo debajo del título («¿Cuánto rato?»: los tres tiempos, en grande y en
  fila). Las opciones y las explicaciones, después.
- **Elegir una forma de hacer algo** («Mirar a…»): tarjetas con icono, nombre y su explicación dentro (`option-button.tsx`). La
  habitual, en oscuro. Con la foto de la persona, «Bloquear» y «Denunciar» a la vista.
- **Bordes**: lo que sigue más allá se difumina en 28 puntos bajo la hora y sobre el menú, solo si hay algo escondido
  (`edge-fade.tsx`). Una barra de arriba o de abajo llega hasta el borde de la pantalla (`bar-background.tsx`).
- **Vacío**: una sola invitación con un botón, no un apartado por cada cosa que falta.
- **Registro**: una marca por pregunta, arriba, con las hechas y la actual en oscuro (`progress.tsx`).
- **Visible**: una línea bajo la pantalla, con un punto que late, los minutos que quedan y «Ocultarme» al lado.
- **Deshacer**: lo que se puede deshacer sale encima del menú, a la vista esté donde esté la pantalla, y se va a los 30 segundos.
- **Acciones**: una sola principal por persona, en un botón ancho con icono. Quitar, Marcar, Bloquear y Denunciar, siempre a
  la vista en botones redondos con su nombre debajo; en una lista, sin el nombre, que lo dice el lector de pantalla.
- **Pantallas con menú**: el contenido empieza arriba, sin un panel que lo envuelva todo. Las que piden algo sí lo llevan.
- **Iconos**: Lucide (licencia ISC), importados de uno en uno para que la app no cargue los dos mil.

- **Lo que decide la moderación**: ocupa toda la pantalla, de una cosa en una, y dice primero qué pasa, después por qué y al final
  qué se puede hacer. Sin rojo ni iconos de alarma: quien lo lee ya está preocupado.
- **Estados de algo propio**, con título y una frase: en un panel de cristal si van sueltos en la pantalla (la foto que se
  comprueba); con el fondo de «marcado» si ya están dentro de un panel (la reclamación enviada).

## Pantallas

Bienvenida; registro en tres pasos (a quién conocer y edades, nacionalidades, segunda oportunidad); hacerse visible;
Cerca; perfil, con mirada a una foto o a una respuesta concreta; mirada enviada; Miradas; os habéis mirado; chat;
preferencias. Cada spec construye las suyas y añade los estados vacío, cargando y error, que el lienzo no muestra.

## Interruptores

`ui/toggle.tsx`, para algo que se enciende o se apaga y se guarda al tocarlo. Toda la fila se toca, con el nombre y una línea que
dice qué cambia. Encendido se distingue por el lado y por el relleno, no solo por el color. Para elegir entre opciones y
confirmar después, `ui/choice.tsx`.

## Fotos

Las del lienzo son de Pexels, con su licencia, y solo para las maquetas. No entran en el repositorio ni en la app.
