# Investigación 003

## D1. Ubicación con el móvil bloqueado
**Decisión**: `expo-location` 58 con `startLocationUpdatesAsync` y `expo-task-manager`, empezado siempre con la app abierta y
solo con el permiso «mientras se usa la app». En Android, un servicio en primer plano con notificación fija
(`killServiceOnDestroy`: cerrar la app a la fuerza lo termina). En iPhone, modo `location` y el indicador del sistema
(`showsBackgroundLocationIndicator`), sin pausas automáticas.

**Por qué**: Android mantiene el acceso con la pantalla apagada si el servicio empezó con la app visible
([permisos](https://developer.android.com/develop/sensors-and-location/location/permissions)). El código de
`expo-location` 58.0.24 solo exige ese permiso en los dos sistemas.

La documentación de Expo dice que en iPhone hace falta «siempre»; su código y la medida de abajo dicen que no.

**Medido en Android** (emulador de la CI, 2026-12-22), solo con «mientras se usa la app» y sin el permiso de notificaciones: 4
posiciones en 130 s con la pantalla apagada y ninguna tras cerrar la app a la fuerza. Falta en un móvil de verdad (T050).

**Medido en iPhone** (simulador de la CI, iOS 26, 2026-12-22), solo con «mientras se usa la app»: 49 posiciones en los dos
minutos con otra app delante y ninguna tras cerrarla. El simulador no se puede bloquear desde la CI: falta un iPhone de
verdad con la pantalla apagada, antes de publicar (009). La CI comprueba en cada cambio que la app conserva el modo `location`
y que no pide «siempre».

**Descartado**: permiso «siempre» (pide más de lo que hace falta); Bluetooth entre móviles (más preciso en interiores, pero
iPhone lo limita en segundo plano y pide otro permiso).

## D2. Lo que se envía y cada cuánto
Una posición cada 30 s como mucho: latitud, longitud, precisión y si el sistema la marca como simulada. Va en el cuerpo de la
petición, nunca en la dirección. No se guarda en el móvil ni se reenvía si falla. Cuenta la hora del servidor.

## D3. Notificación en Android
Se pide el permiso de notificaciones (Android 13 o más) con `PermissionsAndroid`, sin librería nueva. Si se niega, el servicio
funciona igual y Android lo enseña en su lista de apps activas
([documentación](https://developer.android.com/develop/ui/views/notifications/notification-permission)); la app lo explica.

## D4. La sesión con el móvil bloqueado
`expo-secure-store` guarda en iPhone con acceso solo desbloqueado. Al hacerse visible, la app deja en memoria la sesión, el fin
y el punto de partida, y la tarea los usa de ahí. Si el sistema reinicia la tarea sin esa memoria, para: queda oculto. No se rebaja la protección de lo guardado.

## D5. Posiciones en Valkey
**Decisión**: Valkey 9.2.2 sin disco (`--save "" --appendonly no`, sin volumen) y el cliente `iovalkey` 0.4.0. Si se cae o se
reinicia, todos quedan ocultos: falla hacia el lado seguro. Cada operación que toca varias claves es un script atómico, para
que una posición que llega tarde no reaparezca después de ocultarse.

**Descartado**: `ioredis` (lo mantiene Redis, sin compromiso con Valkey); `valkey-glide` (oficial, pero con binario nativo que
aquí no aporta); PostgreSQL con PostGIS (lo prohíbe la constitución).

## D6. Cuándo coinciden dos personas
Al llegar una posición fiable de A:
1. Se descarta si es simulada, si su precisión es peor que 65 m o si implica más de 100 m/s desde la última fiable. Una
   simulada, o dos saltos imposibles seguidos, impiden además coincidir durante 10 minutos y borran el rato acumulado. Un
   salto suelto es normal en interiores y solo se descarta.
2. Se buscan personas visibles a 50 m o menos con posición de hace menos de 90 s, las 200 más cercanas.
3. Con cada una se anota desde cuándo están juntas. Si pasan 3 minutos sin verse juntas, se empieza de cero.
4. A los 5 minutos se mira en PostgreSQL si pueden coincidir (D7). Si pueden, se crea o renueva la coincidencia. En todo caso
   el rato vuelve a empezar: así se renueva cada 5 minutos, sin escribir en cada posición.

Los números están en un solo archivo del dominio y se ajustan con pruebas reales.

**Límite conocido**: un móvil manipulado que diga siempre el mismo sitio falso no se detecta. Tiene que pasar allí 5 minutos
visible y solo ve a quien encaja. Comprobar que la app es la auténtica (Play Integrity, App Attest) se valora en la 007.
Tampoco se detecta si se oculta y se hace visible otra vez antes de cada salto: al ocultarse se borra su última posición, como
pide la spec, y no queda con qué comparar. En cada sitio tiene que pasar igualmente los 5 minutos. Las dos cosas, en la 007.

## D7. Quién puede ver a quién, en un solo sitio
Una función del dominio, `canMeet`: las dos cuentas completas, cada una busca lo que es la otra, las edades caben y no hay
bloqueo. La usan la creación de la coincidencia, la lista de «Cerca» y la foto. La lista vuelve a comprobarlo cada vez, así que
un cambio de preferencias se nota al momento.

## D8. Que nada delate cuándo ni dónde
- Las tarjetas se ordenan por un identificador aleatorio, no por hora, y se dan de 20 en 20.
- La API nunca devuelve el identificador de la otra persona ni cuándo acaba la coincidencia.
- Bloqueada, incompatible, caducada o inexistente dan la misma respuesta: 404.
- La foto se sirve con `no-store`.

## D9. Denunciar a quien desaparece
Quien acosa podría tocar «Desaparecer de Cerca» justo antes de que le denuncien. Cada tarjeta lleva un vale cifrado
(AES-256-GCM, 25 horas) que solo sirve a quien lo recibió para bloquear o denunciar a esa persona, aunque la coincidencia ya no
exista. No guarda nada nuevo en el servidor. Lleva también, cifrada, la huella del correo, para que tampoco sirva borrar la cuenta.

## D10. Bloqueos y denuncias tras borrar la cuenta
Se guarda desde el principio la huella del correo del bloqueado o denunciado, con la clave que ya usa la 002. Al borrarse su
cuenta por cualquier vía, un disparador de la base de datos pone el plazo de 1 año. Al hacerse visible, una cuenta nueva con la
misma huella recupera sus bloqueos y denuncias antes de poder coincidir con nadie. Además, los bloqueos se miran también por
la huella, por si se bloquea con una tarjeta antigua a quien ya ha vuelto. La huella no cambia, porque en la 002 el
correo tampoco.

## D11. Irse del sitio
Lo decide el móvil: dos posiciones fiables seguidas a más de 300 m, descontada la precisión. Deja de enviar, pide ocultarse al
servidor y explica por qué al abrir la app. Sin conexión no se envía nada, así que tampoco se coincide.

## D12. Actualizar «Cerca»
Se pide al abrir la pantalla, al volver a la app y cada 30 s mientras se mira. Los WebSockets esperan al chat (005).

## D13. Tiendas
Google pide declarar el servicio de ubicación, con un vídeo
([requisitos](https://support.google.com/googleplay/android-developer/answer/13392821)), y puede exigir también la declaración
de ubicación en segundo plano. Se hace en la 009; aquí queda el aviso previo que piden.

## D14. Pruebas en el emulador
La segunda persona es un script que usa la API. La posición se pone con `adb emu geo fix`, porque la de Maestro sale marcada
como simulada y el servidor la rechaza, como debe. El flujo espera los 5 minutos de verdad: no hay ningún atajo que pueda
llegar a producción.

## D15. Seguir visible en Android al cerrar la app (2026-12-23)
**Decisión**: el servicio en primer plano deja de pararse al quitar la app de las recientes (`killServiceOnDestroy: false`), con el
mismo permiso «mientras se usa la app». Sustituye a esa parte de D1. En iPhone no cambia nada.
**Medido** (2026-12-23, emulador con Android 14): 11 minutos después de quitarla de las recientes, el mismo proceso seguía vivo y
había dado 23 posiciones, una cada 30 segundos. La memoria de la app no se pierde mientras viva el servicio, así que no hace
falta guardar nada más en el móvil. Falta medirlo en móviles reales, sobre todo de marcas que cierran apps (SC-010).
**Quién la para**: cada posición mira primero si ha pasado la hora, si el servidor la da por oculta y si se ha alejado 300 metros.
Además, un temporizador y una alarma del sistema la paran a la hora de fin aunque no llegue ninguna posición. La alarma sola llegó
75 segundos tarde: las exactas piden otro permiso.
**Si Android mata el proceso**: medido, vuelve a levantar el servicio con su notificación y el código de la app no llega a cargarse,
así que diría «Eres visible» sin serlo. El módulo propio retira el servicio nada más nacer un proceso nuevo. Nadie vuelve a ser
visible solo, y al abrir la app se explica.
**Descartado**: permiso «siempre»; arrancar al encender el móvil.

## D16. «Ocultarme» en la notificación
**Problema**: `expo-location` 58.0.24 no admite botones en su notificación.
**Decisión**: un módulo propio pequeño, solo para Android, que añade el botón a esa misma notificación. Al tocarlo se para el
servicio en el momento y una tarea sin pantalla avisa al servidor; sin conexión, vale lo de siempre: deja de enviar y el servidor
lo aplica al volver la conexión o al acabar el tiempo.
**Medido**: funciona con la app cerrada. El sistema puede tardar 10 segundos en mostrar la notificación, y el botón se ve al
desplegarla.
**Descartado**: `expo-notifications`, que pondría una segunda notificación; modificar `expo-location`, que se rompería en cada
actualización.

## D17. Menos batería estando quieto
**Decisión**: tras 5 minutos sin moverse más que el error de la señal, se pide la posición cada 60 segundos en vez de cada 30. Al
primer movimiento mayor, vuelve a 30.
**Por qué 60 y no más**: para coincidir, la posición del otro tiene que ser de hace menos de 90 segundos (D6).
**Medido**: `expo-location` rechaza cualquier cambio con la app en segundo plano, pero el sistema lo permite. Lo hace el módulo
propio, que cambia el intervalo del servicio en marcha sin pararlo.
