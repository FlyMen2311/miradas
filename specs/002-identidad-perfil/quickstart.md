# Cómo comprobar la 002

## Preparar
- Lo de `docs/instalacion.md`. `docker compose up --wait` arranca además el almacén de fotos y el buzón de pruebas.
- Los códigos de correo se leen en el buzón de pruebas (Mailpit), en el navegador.
- Google: con sus ID de cliente en `.env` y una compilación de desarrollo. Apple se comprueba en la 009.

## Comprobaciones
| Qué | Cómo | Se espera |
| --- | --- | --- |
| Cuenta por correo | Crear cuenta, poner el correo, escribir el código | Entra en el registro |
| Volver a entrar | Cerrar sesión, «Ya tengo cuenta», mismo correo | La misma cuenta |
| Menor de 18 | Fecha de hace 17 años | No sigue; con el mismo correo, tampoco |
| Registro | Responder todo y poner foto | Perfil completo, menos de 3 minutos |
| Consentimiento | Retirarlo en el perfil | La respuesta desaparece y la cuenta queda incompleta |
| Foto sin metadatos | Subir una foto con ubicación y mirar el objeto guardado | Sin metadatos |
| Cuenta ajena | Pedir `/v1/me` sin sesión o con la de otro | 401, o solo lo propio |
| Borrado en la app | Borrar y confirmar | Sin filas ni foto; el mismo correo empieza de cero |
| Borrado en la web | Abrir `/borrar-cuenta`, correo y código | Igual |
| Plazos | Pruebas de integración con el reloj adelantado | 7 días, 1 año, 2 años con aviso |

Automático: `pnpm check` y la CI (extremo a extremo del registro por correo y del borrado).
