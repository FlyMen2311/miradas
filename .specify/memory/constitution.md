# Constitución de Miradas

Miradas ayuda a conocer a alguien con quien acabas de coincidir (en un café, un concierto, un gimnasio, un tren) sin
tener que abordarle en ese momento. Estos principios mandan sobre cualquier spec, plan o línea de código. Lo que está
en **DEBE** no se negocia sin enmienda.

## Principios

### I. La spec va primero
Ninguna funcionalidad se implementa sin `spec.md` aprobada por el propietario del producto, seguida de `plan.md` y
`tasks.md`. Una spec cada vez. La spec describe qué y por qué; el plan, cómo.

- La aprobación es de cada spec y de cada plan, y queda escrita en su «Estado». Una autorización general no vale.
- La spec, el plan y las tareas DEBEN estar en `main` antes que su código, en otra pull request. La CI lo comprueba.
- Entre las tareas y la primera línea de código se pasa `/speckit-analyze`.
- Solo se salta la spec lo que no cambia el comportamiento, los datos ni el contrato: erratas, formato, dependencias
  sin efecto visible y arreglos que devuelven al código lo que la spec ya dice. En la duda, pasa por la spec.

### II. La seguridad de las personas es sagrada
Esta app junta a desconocidos que están físicamente cerca. Mal hecha, sirve para acosar o seguir a alguien.

- Nadie es visible sin activarlo, y la visibilidad DEBE caducar sola. Ocultarse es inmediato y está siempre a mano.
- NUNCA se muestra ni se devuelve por la API la posición, la distancia, la dirección ni el lugar de otra persona.
- Coincidir DEBE exigir un rato juntos, no solo pasar cerca, y resistir posiciones falseadas.
- Nadie puede escribir a nadie hasta que los dos quieran.
- Un rechazo no se comunica: quien mira solo sabe que no hay respuesta.
- Bloquear y denunciar DEBEN estar a un toque en cada pantalla donde aparezca otra persona. Bloquear corta en los dos
  sentidos y no avisa.
- Solo mayores de 18 años.

### III. Privacidad desde el diseño
- RGPD: mínimo de datos, borrado de cuenta desde la app, datos en la UE. La orientación que revela a quién se busca es
  dato especialmente protegido: exige consentimiento explícito.
- Las posiciones DEBEN borrarse en minutos y no guardarse en copias ni registros. Se conserva que hubo una
  coincidencia, no dónde.
- Las fotos se guardan sin metadatos. Autorización comprobada en el servidor en cada recurso.
- Ni secretos ni datos personales en el repositorio, en los registros o en las direcciones.

### IV. Hexagonal donde hay reglas, simple donde no
- Backend: monolito modular, un módulo por contexto de negocio.
- Los módulos con reglas DEBEN usar `domain/` + `application/` (puertos y casos de uso) + `adapters/`. El dominio solo
  importa dominio; `application/`, solo `domain/` y `application/`. La CI lo comprueba.
- Los CRUD sin reglas pueden ser controlador + repositorio. Pasan a hexagonal cuando aparece la primera regla.
- Quién puede ver a quién se decide en un solo sitio.

### V. Se prueba lo que puede hacer daño
- Dominio y casos de uso: test antes del código.
- Persistencia y proveedores: integración contra servicios reales en contenedor.
- Cada historia P1 DEBE tener un test de extremo a extremo. Cada regla del principio II, uno que falle si se rompe.
- `main` siempre en verde. Las migraciones ya fusionadas no se editan.

### VI. Contratos compatibles
Las apps instaladas no se actualizan a la vez que el servidor. La API es versionada (`/v1`), descrita en OpenAPI, y el
cliente se genera de ese contrato. Lo que entra se valida con su esquema; una imagen, por su contenido.

### VII. Bonito y sencillo
- Una acción principal por pantalla. Enviar una mirada: 3 toques como máximo desde que se abre la app.
- Colores, letras y espacios salen de los tokens de diseño; nada suelto, salvo las ilustraciones.
- Accesibilidad WCAG 2.2 AA: contraste, objetivos táctiles de 44 pt, lector de pantalla y movimiento reducido.
- Toda pantalla define sus estados: cargando, vacío, error y éxito.
- Textos en archivos de traducción desde la primera pantalla (español primero).

### VIII. Solo móvil, un código
Android e iOS salen de la misma app. No hay versión web. Toda función DEBE comprobarse en los dos sistemas; si uno no la
permite igual, la spec lo dice.

### IX. No construir antes de necesitarlo
Sin microservicios, colas, caché ni dependencias nuevas hasta que una spec lo exija y el plan lo justifique.
Cada pieza del stack se elige por lo que necesita Miradas; otros proyectos se consultan, no se toman de molde.

### X. Reproducible
Versiones fijadas (herramientas, dependencias, imágenes, acciones de GitHub por su hash). Todo el entorno del servidor
arranca con una orden.

### XI. La causa, no el síntoma
Todo fallo se reproduce, se identifica su causa y se corrige ahí, con la protección que impide que vuelva. Silenciar,
reintentar o rodear un error no es corregirlo.

## Stack
Elegido por lo que pide Miradas: ubicación en segundo plano, posiciones que duran minutos, tiempo real y un solo
lenguaje en la app y el servidor. Cambiar una pieza o añadir otra pide una spec y un plan; cada pieza entra con la spec
que la necesita, no antes.

- **App:** Expo, React Native y Expo Router (Android e iOS); Reanimated; Tailwind con Uniwind; i18next.
- **API:** NestJS sobre Fastify, en TypeScript; Better Auth; Zod y OpenAPI con cliente generado; WebSockets para el
  tiempo real.
- **Datos:** PostgreSQL con Drizzle. Las posiciones, en Valkey con caducidad, nunca en PostgreSQL ni en copias. Fotos
  en un almacén compatible con S3.
- **Pruebas:** Vitest, Testcontainers y Maestro.
- **Herramientas:** monorepo con pnpm, mise, Docker Compose, Biome y GitHub Actions.

## Flujo y puertas de calidad
- `main` siempre desplegable: ramas cortas, pull request pequeña, CI en verde, squash y el sí del propietario
  (`docs/git.md`).
- `pnpm check` en verde: formato, documentos de las specs, tipos, reglas de arquitectura, tests y build.
- Revisión de seguridad, como tarea propia, en toda spec que toque identidad, ubicación, visibilidad o mensajes.
- Documentación y specs en español. Código, nombres y commits en inglés.

## Gobierno
La constitución prevalece. Enmendarla requiere una pull request propia, motivo, aprobación del propietario del producto y
subida de versión (mayor: se quita o cambia un principio; menor: se añade; parche: redacción).

Cada plan dice cómo cumple los principios que le tocan. Si el código incumple uno, se corrige el código o se enmienda la
constitución; mientras tanto queda escrito en `HANDOFF.md`.

**Versión**: 1.1.0 | **Ratificada**: 2026-12-21 | **Última enmienda**: 2026-12-21
