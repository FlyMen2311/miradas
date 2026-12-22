# Investigación 002

Comprobado el 2026-12-22 en el registro de npm, GitHub, Docker Hub y la documentación oficial.

## D1. Better Auth montado en Fastify
- **Decisión**: ruta comodín `/v1/auth/*` en la instancia de Fastify, como dice su guía; adaptador de Drizzle.
- **Alternativa**: `@thallesp/nestjs-better-auth`: una capa de terceros que no aporta lo que necesitamos.

## D2. Google y Apple con el token nativo
- **Decisión**: la app obtiene el token de identidad del sistema y la API lo verifica (`signIn.social` con `idToken`).
  Google: `react-native-nitro-google-signin` (MIT, usa Credential Manager). Apple en iPhone:
  `expo-apple-authentication`. Apple no se ofrece en Android: solo iría por web y exige un servidor público con HTTPS.
- **Por qué no `@react-native-google-signin`**: la versión gratuita usa en Android el SDK antiguo, que Google da por
  obsoleto; la moderna es de pago.
- **Riesgo**: la librería elegida es más joven. Queda detrás de un único archivo de la app para poder cambiarla.
- Apple da el correo solo la primera vez, y su secreto de servidor es un JWT que caduca a los seis meses como máximo: se
  genera al arrancar con la clave `.p8`.

## D3. No unir cuentas solo
- **Decisión**: `disableImplicitLinking: true`. Si Google o Apple traen un correo que ya tiene cuenta, se rechaza
  (`account_not_linked`); la app ofrece entrar con el código de ese correo y entonces unir (`linkSocial`).
- Al revés (código de correo sobre una cuenta creada con Google) se entra en esa cuenta: el código demuestra que el
  correo es suyo y no crea una segunda.

## D4. Código por correo
- 6 cifras, 10 minutos, 5 intentos, guardado como hash. Un envío por minuto y cinco por hora por dirección, además del
  límite por IP de Better Auth guardado en la base de datos (FR-013).

## D5. Edad y bloqueo
- Mayor de edad si la fecha UTC de hoy alcanza su 18 cumpleaños (UTC va por detrás de España: nunca admite antes).
  Nacidos el 29 de febrero: cuentan el 1 de marzo.
- Menor: se borra la cuenta y se guarda HMAC-SHA256 (con clave del servidor) de cada forma de entrar y del correo,
  durante 1 año. Se consulta antes de crear una cuenta.

## D6. Revocar Apple al borrar
- Apple espera que al borrar una cuenta se revoquen sus tokens (TN3194). Better Auth no lo hace con el token nativo: la
  app manda el código de autorización, la API guarda el token de refresco cifrado y lo revoca al borrar.

## D7. Fotos
- La app reduce la foto antes de subirla. La API la abre con `sharp` (manda el contenido, no el nombre), limita los
  píxeles, la gira según su orientación y la guarda como JPEG nuevo, sin metadatos.
- **Almacén**: RustFS 1.1.0 (Apache-2.0). MinIO está archivado en GitHub y es AGPL. RustFS es joven: el código solo
  habla S3, así que se puede cambiar de almacén sin tocarlo.
- En Android 13 o superior la galería no pide permiso; la cámara sí.

## D8. Correo
- SMTP con `nodemailer`. El proveedor real, en la UE, se elige al desplegar (009). Para que Apple reenvíe a sus correos
  ocultos hay que registrar el dominio remitente en Apple.

## D9. Limpiezas diarias
- Una tarea dentro de la API, con un bloqueo de PostgreSQL para que no corra dos veces: registros sin terminar (7 días),
  bloqueos caducados (1 año), aviso y borrado por inactividad (2 años) y objetos de almacén pendientes de borrar.
- **Alternativa**: colas o un programador externo: principio IX.
- Las copias de seguridad llegan con la 009 y deben caducar en 30 días o menos (FR-007).

## D10. Pruebas
- Extremo a extremo (Maestro): registro por correo leyendo el código de Mailpit, edad, preguntas, foto y borrado.
- Google y Apple no se automatizan: integración en la API con un verificador de tokens de prueba, y comprobación a mano.

## D11. Probar en móviles
- Con los módulos de Google y Apple, verlos exige una compilación de desarrollo. En iPhone sin Mac: EAS Build y cuenta
  de Apple Developer. Expo Go sigue sirviendo para todo lo demás.
