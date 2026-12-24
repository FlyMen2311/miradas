# Investigación 008: Avisos

## D1. Quién reparte los avisos

**Decisión**: el servidor habla directamente con Google (FCM, API HTTP v1) para Android y con Apple (APNs) para iPhone. La app usa
`expo-notifications` 58.1.12 (MIT) y su `getDevicePushTokenAsync`, que da el identificador propio de cada sistema.

**Por qué**: es el único camino para que un aviso llegue con la app cerrada. El servicio de Expo sería una tercera empresa por la
que pasaría lo mismo. En iPhone se evita además meter el SDK de Firebase.

**Descartado**: servicio de Expo (otra empresa con los datos); OneSignal y parecidos (más empresas y coste); mantener una conexión
propia abierta (gasta batería y Android la corta).

**Sin dependencias en el servidor**: Google pide un JWT firmado con RS256 y Apple uno con ES256 sobre HTTP/2. Node trae las dos
cosas. `firebase-admin` añade decenas de paquetes para una sola llamada.

## D2. Qué ve Google o Apple

**Decisión**: cada envío lleva el identificador del móvil, un texto fijo («Tienes un mensaje nuevo»), qué pantalla abrir y, en un
mensaje, el identificador de la conversación, que fuera de nuestro servidor no dice nada. Ni nombres ni textos (FR-004).

**Lo que no se puede evitar**: Google y Apple saben que ese móvil usa Miradas y qué clase de aviso recibe, y FCM es un servicio
global: [Google puede tratar esos identificadores fuera de la UE](https://firebase.google.com/support/privacy). Nuestros datos
siguen en la UE. Hay que decirlo en la política de privacidad (009) y lo tiene que revisar el asesor. Quien no da permiso de
avisos no envía ningún identificador.

**Al cerrar sesión** la app pide a Firebase que olvide el identificador, y el servidor borra el suyo con la sesión.

## D3. Cuándo se prepara un aviso

**Decisión**: una tabla `notice` de pendientes. Se escribe en la misma transacción que lo que anuncia, con a quién, de qué clase, a
qué se refiere y desde cuándo puede salir. Una revisión cada 2 segundos toma los que tocan, comprueba otra vez y los envía.

**Por qué**: si el servidor se reinicia no se pierde nada, y 2 segundos dejan margen para los 10 de SC-001. La segunda
comprobación (FR-007) usa las reglas que ya deciden quién ve a quién (`cards.isAllowed`): lo bloqueado, oculto, caducado o ya leído
no sale.

**Dónde se deja**: en triggers de la base de datos, como los borrados de la 006: una mirada, una pareja o un mensaje nacen por varias
vías y ninguna puede olvidarse.

**Descartado**: enviar en el momento, dentro de la petición (si Google tarda, tarda quien escribe; si falla, se pierde); una cola
aparte (principio IX: PostgreSQL basta, con `for update skip locked` para varias copias).

## D4. Una mirada para «Cuando nos separemos»

**Decisión**: el pendiente nace con la hora de llegada de la mirada. Si al tocarle la mirada todavía espera, se pospone a su nueva
hora. Así el aviso nunca se adelanta (FR-005) y la regla de esperar sigue en un solo sitio, `move-looks`.

## D5. La coincidencia

**Decisión**: cada coincidencia nueva deja un pendiente para cada una de las dos, para 15 minutos después. Cada minuto se mira
quiénes siguen juntas y a esas se les vuelve a contar desde cero, como en la 006. El que sale cuenta por todas las que esa persona
tiene sin ver y separadas. Sin saberlo (Valkey caído), espera.

- **Vista**: verla en «Cerca» borra su pendiente.
- **Agrupar**: después de uno, el siguiente espera al menos una hora. En una fiesta no suena por cada persona.
- **Límite conocido**: si me separo de una persona mientras otra nueva sigue a mi lado, llega el aviso de la primera. No dice de
  quién es, y dentro de «Cerca» están las dos, como ahora.

## D6. Un solo aviso por conversación

**Decisión**: etiqueta por conversación o por clase (`tag` y `collapse_key` en Android, `apns-collapse-id` en iPhone): el nuevo
sustituye al anterior, también si el móvil estaba apagado. La vida del envío (`ttl`) es lo que le queda a lo que anuncia. FCM
guarda como mucho 4 grupos distintos para un móvil apagado, así que en ese caso los mensajes se agrupan todos en uno.

## D7. Retirar un aviso ya leído

**Decisión**: al leer una conversación o abrir una lista, la app quita sus avisos en ese móvil. El servidor sabe cuáles habían salido
y manda un envío silencioso que los quita de los demás. En iPhone los silenciosos no están garantizados: se quita al abrir la app.

## D8. El permiso

**Decisión**: una pantalla propia antes, la primera vez que la persona se hace visible o recibe algo. En Android es el mismo permiso
que ya pide el aviso fijo de «visible»: se pregunta una sola vez, con la explicación nueva. Si dice que no, solo se vuelve a ofrecer
en el perfil, que lleva a los ajustes del móvil.

**Canales de Android**: miradas, mensajes, coincidencias y cuenta. Se ven también en los ajustes del móvil.

## D9. Probarlo sin Google ni Apple

**Decisión**: las direcciones de FCM y APNs son configurables, y en los tests las sustituye un servidor local que comprueba la firma
y contesta lo que contestan ellos, errores incluidos. La CI no necesita credenciales. Con el proyecto de Firebase del propietario
se prueba de verdad en el emulador, que ya tiene los servicios de Google.

**Credenciales**: la cuenta de servicio va en `FCM_SERVICE_ACCOUNT`, solo en el servidor. `google-services.json` se pasa al compilar
desde fuera del repositorio. Sin ellas todo funciona y no hay avisos.

**Identificador que ya no vale**: con `UNREGISTERED` (FCM) o `410` (APNs) se borra. Los fallos pasajeros se repiten con más espera
cada vez, hasta que lo anunciado caduca.
