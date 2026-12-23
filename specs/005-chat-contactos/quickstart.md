# Cómo comprobar la 005

## Preparar
Lo de `docs/instalacion.md` y dos cuentas que se hayan mirado. Con un solo móvil, la segunda persona es el script de las pruebas.

## Comprobaciones
| Qué | Cómo | Se espera |
| --- | --- | --- |
| Escribir | «Miradas», tocar a la persona y enviar | 1 toque para abrirla; el otro lo ve en menos de 2 segundos |
| Sin conexión | Enviar en modo avión, quitarlo y reintentar | No se pierde el texto y llega una sola vez |
| Sin leer | Recibir un mensaje con la conversación cerrada | Número en el menú y marca en la lista; se van al leerlo |
| Leído | Leer y no contestar | Quien escribió no nota nada |
| Dos móviles | La misma cuenta en los dos | Mismos mensajes y orden; leído en uno, leído en el otro |
| Límites | 11 mensajes sin respuesta | El último no se envía y dice por qué |
| Texto | Enlace, emojis, árabe, palabra muy larga, 1.001 caracteres | Se ve entero, el enlace no se toca y el último no se envía |
| Deshacer | «Deshacer contacto» | Desaparece para los dos; al otro le queda el nombre en «Conversaciones terminadas» |
| Los cuatro finales | Deshacer, bloquear, denunciar y borrar la cuenta | Quien se queda ve lo mismo en los cuatro |
| Denunciar | Con la conversación abierta y terminada | Avisa de los mensajes; quedan guardados con la denuncia |
| Plazos | Adelantar 7 días, y después 1 año, en la base de datos de prueba | A los 7 días solo quedan los mensajes de la denuncia; al año, ninguno |
| Accesibilidad | TalkBack, letra al máximo, pantalla corta con teclado y movimiento reducido | Todo se puede hacer |

Automático: `pnpm check` y la CI (escribir, leer y terminar en el emulador).
