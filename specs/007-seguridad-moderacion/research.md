# Investigación 007: Seguridad y moderación

## D1. El filtro de fotos corre en nuestro servidor

**Decisión**: dos modelos abiertos dentro de la API, con `onnxruntime-web` (MIT) en su versión WebAssembly:

- Desnudos: `Falconsai/nsfw_image_detection` (Apache-2.0), convertido a ONNX de 8 bits, 87 MB.
- Que haya una cara: YuNet, de OpenCV Zoo (MIT), 0,2 MB.

**Medido el 2026-12-23** en el ordenador de desarrollo, con un solo hilo: 0,6 segundos por foto para los desnudos y 0,05 para la
cara; el proceso pasa de 70 a unos 480 MB de memoria. El modelo de desnudos carga en la misma imagen Alpine de la API, sin red.

**Por qué**: FR-013 prohíbe enviar fotos a otras empresas, y las dos licencias permiten una app comercial.

**Descartado**: `onnxruntime-node`, que ocupa 307 MB y no publica versión para Alpine; un servicio externo, por FR-013.

**Límites que hay que cubrir**:

- El 98 % de acierto lo publica su autor, sin comprobar por terceros. SC-006 se mide antes de abrir la app.
- El modelo solo distingue desnudos. La violencia no la detecta: hace falta otro modelo o que esas fotos las pare la moderación.
- No reconoce material de abuso de menores ya conocido; eso exige un servicio autorizado y lo decide el asesor (FR-016).
- La foto de las pruebas de extremo a extremo es una silueta y YuNet no ve ninguna cara en ella (0,03 de 1): con este filtro
  no se publicaría. Las pruebas necesitan otra imagen, de una cara inventada y con licencia.

## D2. El segundo paso de quien modera

**Hallazgo**: el complemento de dos pasos de Better Auth no se aplica por sí solo a quien entra con un código por correo o con
Google, que son nuestras formas de entrar. Hay que exigirlo en el servidor, en cada petición de moderación.
