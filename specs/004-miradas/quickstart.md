# Cómo comprobar la 004

## Preparar
Lo de `docs/instalacion.md` y dos cuentas completas que encajen y hayan coincidido. Con un solo móvil, la segunda persona es el
script de las pruebas.

## Comprobaciones
| Qué | Cómo | Se espera |
| --- | --- | --- |
| Mirar | En «Cerca», «Mirar» y «Ahora» | 2 toques; «Enviada»; a la otra persona le sale en menos de 10 segundos |
| Al separarse | «Cuando nos separemos», y uno se oculta | Llega entre 15 y 19 minutos después; quien mira no nota nada |
| Dejar pasar | Dejarla pasar y deshacer | Quien mira sigue leyendo «Enviada» |
| Quitada antes | Quitar a alguien y que esa persona te mire | No te llega; ella lee «Enviada» |
| Aceptar | Aceptarla | Los dos ven «Os habéis mirado» |
| Cruzadas | Los dos eligen «Ahora» | «Os habéis mirado» sin aceptar |
| Límite | Mirar a una sexta persona en 24 horas | No deja y dice cuándo |
| Reintentar | Sin conexión, y después con ella | Una sola mirada, una sola gastada |
| Bloquear o denunciar | Desde recibidas, enviadas y «Os habéis mirado» | Desaparece para los dos |
| Desaparecer | «Desaparecer de Cerca» con miradas pendientes | Se van las pendientes; siguen con quien ya te has mirado |
| Borrar la cuenta | Uno la borra | Desaparece del otro |
| Accesibilidad | TalkBack, letra al máximo y movimiento reducido | Todo se puede hacer y nada se mueve |

Automático: `pnpm check` y la CI (mirar, responder y «Os habéis mirado» en el emulador).
