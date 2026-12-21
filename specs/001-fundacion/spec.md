# Spec 001: Fundación

**Rama**: `001-fundacion` · **Fecha**: 2026-12-21

Estado: aprobada por el propietario el 2026-12-21.

**Objetivo**: que exista una app que se abre en un Android y en un iPhone con el diseño Brisa, habla con su servidor, y
en la que cada cambio se comprueba solo. Todo lo demás se construye encima.

## Historias de usuario

### 1. Abrir la app (P1)

Quien instala Miradas entiende en una pantalla para qué sirve.

**Por qué primero**: fija el diseño en código y demuestra que los dos sistemas funcionan desde el primer día.

**Prueba independiente**: instalar la app en un Android y en un iPhone y abrirla.

1. **Dada** la app recién instalada, **cuando** la abro, **entonces** veo el nombre, una frase que explica la idea y los
   botones «Crear cuenta» y «Ya tengo cuenta».
2. **Dado** un botón de la bienvenida, **cuando** lo toco, **entonces** leo que esa parte aún no está disponible.
3. **Dado** un móvil con la letra grande, con lector de pantalla o con movimiento reducido, **cuando** abro la app,
   **entonces** todo se lee, se anuncia y se puede tocar, y con movimiento reducido nada se mueve.
4. **Dado** un móvil en modo oscuro, **cuando** abro la app, **entonces** la veo en Brisa oscuro; en modo claro, en Brisa
   claro, y cambia sola si cambio el modo con la app abierta.

### 2. Saber si el servicio funciona (P1)

**Prueba independiente**: apagar el servidor y abrir la app.

1. **Dado** el servidor apagado o un móvil sin conexión, **cuando** abro la app, **entonces** veo un aviso claro y un
   botón para reintentar.
2. **Dado** ese aviso, **cuando** vuelve la conexión y reintento, **entonces** desaparece.

### 3. Arrancar el proyecto con una orden (P1)

1. **Dado** un ordenador con las herramientas indicadas, **cuando** quien desarrolla sigue la guía de instalación,
   **entonces** el servidor y sus datos arrancan con una sola orden.
2. **Dado** Cuidacola en marcha en el mismo ordenador, **cuando** arranca Miradas, **entonces** los dos funcionan a la vez.

### 4. Que nada se rompa en silencio (P2)

1. **Dada** una propuesta de cambio, **cuando** se abre, **entonces** se comprueban solos el formato, los tipos, las reglas
   de arquitectura, los tests, los secretos y que las dos apps se pueden construir.
2. **Dado** un cambio que incumple la arquitectura o llega sin spec aprobada, **cuando** se comprueba, **entonces** se rechaza
   y dice por qué.

## Casos límite

- El servidor responde, pero su base de datos no: cuenta como servicio no disponible.
- El servidor tarda: a los 10 segundos la app deja de esperar y muestra el aviso.
- Pantallas pequeñas (360 puntos de ancho): nada se corta ni se solapa.

## Requisitos

- **FR-001**: la app DEBE funcionar en Android y en iOS con el mismo código, en vertical. Sin versión web.
- **FR-002**: la bienvenida DEBE usar solo los tokens de Brisa (`docs/diseno.md`), en sus versiones clara y oscura,
  definidos en un único sitio del código.
- **FR-003**: los textos DEBEN estar en un archivo de traducción, en español.
- **FR-004**: el servidor DEBE decir si está sano, y no estarlo cuando no llega a sus datos.
- **FR-005**: la app DEBE avisar cuando no puede hablar con el servidor y permitir reintentar.
- **FR-006**: el entorno local DEBE arrancar con una orden, sin chocar con el de Cuidacola.
- **FR-007**: cada propuesta de cambio DEBE pasar las comprobaciones de la historia 4 antes de integrarse.
- **FR-008**: una guía DEBE explicar cómo instalar, arrancar y ver la app en un móvil de verdad.
- **FR-009**: la app NO DEBE pedir ningún permiso del móvil todavía.
- **FR-010**: la bienvenida DEBE tener el fondo con manchas en movimiento y los paneles de cristal de Brisa; donde el
  móvil no pueda desenfocar, se usa el color sólido de `docs/diseno.md`.

## Criterios de éxito

- **SC-001**: desde una copia limpia, el servidor está en marcha en menos de 10 minutos siguiendo la guía.
- **SC-002**: la bienvenida aparece en menos de 3 segundos en un Android de gama media.
- **SC-003**: en las pantallas no hay ningún fallo de contraste ni objetivo táctil de menos de 44 puntos.
- **SC-004**: un cambio que rompe a propósito cada una de las comprobaciones es rechazado.
- **SC-005**: las animaciones de la bienvenida van a 60 imágenes por segundo en un Android de gama media.

## Fuera de alcance

Cuentas, perfiles, ubicación, avisos y publicación en las tiendas.

## Supuestos y dependencias

- El diseño es Brisa, elegido el 2026-12-21: tokens y movimiento en `docs/diseno.md`, pantallas en el lienzo
  (https://claude.ai/artifact/X2XK3msLFqscMH2Cfo13TA, filas D y D2).
- La constitución y el roadmap se aprueban antes.
- Probar en un iPhone real exige un Mac o un servicio de construcción en la nube, y una cuenta de Apple Developer. Hasta
  tenerlos, la historia 1 queda comprobada solo en Android y así constará en las tareas.
- El stack es el de la constitución 1.1.0, elegido para Miradas; el plan fija versiones y estructura.
