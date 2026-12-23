# Plan 008: Avisos

**Rama**: `008-avisos` | **Fecha**: 2026-12-24 | **Spec**: [spec.md](spec.md)

Estado: aprobado por el propietario el 2026-12-24, con la excepción de D2 (Google y Apple reparten los avisos).

## Resumen

Cuando ocurre algo, el servidor deja un aviso pendiente junto a lo que anuncia, sin nombres ni textos. Cada 2 segundos mira los que
tocan, comprueba otra vez que esa persona puede verlo y que lo quiere, y lo envía a sus móviles por Google o por Apple. La app
registra el móvil al dar permiso, abre la pantalla que toca y deja elegir qué avisa. Los porqués están en
[research.md](research.md), los datos en [data-model.md](data-model.md) y la API en
[contracts/notices.openapi.yaml](contracts/notices.openapi.yaml).

## Contexto técnico

- **Lenguaje y base**: los de las specs anteriores.
- **Dependencias nuevas**: `expo-notifications` en la app (MIT), que en Android trae Firebase Cloud Messaging. Ninguna en el servidor.
- **Datos**: tres tablas y dos columnas. Ningún servicio nuevo que arrancar.
- **Servicios de fuera**: FCM de Google y APNs de Apple, gratuitos.
- **Pruebas**: Vitest; Testcontainers; un FCM y un APNs de mentira, locales; Maestro.
- **Permisos nuevos**: ninguno; el de avisos ya se pedía para «visible».

## Comprobación de la constitución

| Principio | Cómo se cumple |
| --- | --- |
| I. La spec va primero | Spec aprobada el 2026-12-23. Este plan y sus tareas entran en `main` antes que el código. |
| II. Seguridad | Ningún aviso dice quién ni dónde; la coincidencia espera a la separación; no se avisa de rechazos ni bloqueos; se comprueba otra vez antes de salir. Cada regla, un test que falla si se rompe. |
| III. Privacidad | Lo mínimo sale y sin nombres. El identificador del móvil se borra con la sesión y no va a los registros. **Atención**: Google puede tratarlo fuera de la UE (D2). |
| IV. Hexagonal | Módulo nuevo `notices` con sus reglas en `domain/`. Quién ve a quién sigue donde estaba. |
| V. Pruebas | Reglas con test antes; servicios reales; cada historia P1, de extremo a extremo. |
| VI. Contratos | `/v1` aditivo. Una app antigua no registra su móvil y sigue igual. |
| VII. Bonito y sencillo | Tocar un aviso abre lo suyo; tres interruptores en el perfil. |
| VIII. Solo móvil | Mismo código; cada sistema con su servicio. |
| IX. No construir antes | Sin cola, sin proveedor intermedio y sin librería de servidor. |
| X. Reproducible | Versiones fijadas; la CI no necesita credenciales. |
| XI. Causa | Un fallo pasajero se repite porque lo dice el protocolo, no para tapar un error. |

Repetida después del diseño: una excepción en III, explicada en «Complejidad justificada».

## Estructura

```text
apps/api/src/modules/notices/
  domain/                       clases, vida de cada una, cuándo esperar
  application/                  preparar, enviar lo que toca, registrar el móvil, preferencias
  adapters/                     tablas, rutas, FCM, APNs, revisión cada 2 segundos
apps/api/src/modules/{encounters,chat,moderation}/   dejan el aviso pendiente al guardar
apps/app/src/features/notices/  permiso, registro, abrir desde el aviso, quitar los leídos, preferencias
packages/api-client/            cliente generado
```

## Fases

1. Servidor: tablas, registro del móvil, preferencias, envío a FCM y APNs, y los seis avisos. Primera pull request: sin móviles
   registrados no envía nada.
2. App: permiso explicado, registro, abrir desde el aviso y quitar los leídos (historias 1, 2 y 4), con las preferencias
   (historia 3). Segunda pull request: nadie recibe avisos que no pueda apagar.
3. Emulador de extremo a extremo con Firebase de verdad, accesibilidad, revisión de código y de seguridad.

## Lo que hace falta del propietario

- **Antes de la fase 3**: un proyecto de Firebase, gratuito, con la app `app.miradas`. Los pasos estarán en `firebase.md`. Hasta
  entonces se avanza con el servicio de mentira.
- **En la 009**: la cuenta de Apple Developer, para los avisos en iPhone, y que la política de privacidad cuente lo de Google y Apple.

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| Un aviso delata a quien se tiene al lado | Espera a la separación y no dice de quién es (D5) |
| Sale un aviso de alguien ya bloqueado | Se comprueba justo antes de enviarlo (D3) |
| El móvil avisa a la cuenta anterior | El identificador es único y cambia de sesión (modelo de datos) |
| Google o Apple no contestan | Se repite con espera hasta que caduca; la app sigue igual (D9) |
| Marcas que cierran apps también frenan los avisos | Prioridad alta; se mide en la prueba con móviles reales |

## Complejidad justificada

| Excepción | Por qué | Alternativa descartada |
| --- | --- | --- |
| El identificador del móvil puede tratarse fuera de la UE | Android e iPhone solo entregan avisos con la app cerrada por Google y Apple | No tener avisos |
| Un pendiente por aviso en la base de datos | Sobrevive a un reinicio y permite comprobar antes de salir | Enviarlo dentro de la petición |
