# Avisos en Android: crear Firebase

Lo hace el propietario una vez, gratis y sin tarjeta, en unos 10 minutos. Hasta entonces la app funciona igual, pero no llega
ningún aviso con la app cerrada.

1. Entra en <https://console.firebase.google.com> con la misma cuenta que creó el proyecto de Google «Miradas».
2. «Crear un proyecto» → **«Añadir Firebase a un proyecto de Google Cloud»** → elige **Miradas**. No vale el de Cuidacola.
3. Si te ofrece **Google Analytics, desactívalo**: Miradas no mide a nadie. Deja el plan gratuito, «Spark».
4. Dentro del proyecto, añade una app de **Android** con el paquete `app.miradas`. Descarga `google-services.json` y sáltate
   los demás pasos que te enseñe: ya están hechos.
5. En «Configuración del proyecto» → «Cuentas de servicio», pulsa **«Generar nueva clave privada»**. Se descarga otro archivo.
6. Deja los dos archivos en una carpeta tuya **fuera del proyecto** y di dónde están. **No pegues su contenido en el chat ni los
   subas a GitHub**: con el segundo, cualquiera podría mandar avisos en nombre de Miradas. Si se escapa, se anula en esa misma
   página.

## Qué se hace con ellos

- `google-services.json` va dentro de la app al compilar, con `GOOGLE_SERVICES_FILE=/ruta/google-services.json`.
- La clave de la cuenta de servicio es solo del servidor, en `FCM_SERVICE_ACCOUNT` de `.env`, en una línea.

Al publicar (009) conviene una cuenta de servicio que solo pueda mandar avisos («Administrador de la API de Firebase Cloud
Messaging»), y no la que crea Firebase, que puede más cosas.

## iPhone

Hace falta la cuenta de Apple Developer: se hace en la 009. Será una clave de avisos (APNs) en `APNS_KEY_ID` y
`APNS_PRIVATE_KEY`, que tampoco sale del servidor.
