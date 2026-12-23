# Cómo comprobar la 006

Con el entorno local en marcha (`docs/instalacion.md`) y dos cuentas de prueba que encajan, Ana y Leo, con la segunda oportunidad
activada.

| Prueba | Qué se hace | Qué tiene que pasar |
| --- | --- | --- |
| Marcar | Coinciden y Ana marca a Leo desde «Cerca» | 2 toques. Leo no ve ni recibe nada distinto |
| Una sola marca | Se separan 15 minutos y vuelven a coincidir | Nadie recibe nada |
| Las dos | Leo también marca; se separan y vuelven a coincidir | Entre 15 y 19 minutos después de separarse, los dos ven «Os habéis vuelto a cruzar» |
| Seguir juntos | Se marcan los dos y no se separan | No llega nada |
| Hablar | Ana abre el aviso | Puede escribir a Leo, y él lo recibe |
| Arrepentirse | Vuelven a coincidir y Leo quita la marca antes del aviso | No le llega a ninguno |
| Apagar | Ana apaga la segunda oportunidad | Lo avisa antes; su lista queda vacía |
| Sin activar | Con ella apagada, Ana quiere marcar | Se explica y se activa ahí mismo |

Automático: `pnpm check` y, en el emulador, `apps/app/.maestro/run-e2e.sh`. Los minutos se acortan cambiando las fechas en la base
de datos de prueba, nunca con ajustes en el código.
