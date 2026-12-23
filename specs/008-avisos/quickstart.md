# Comprobar la 008

Con lo de siempre arrancado (`docs/instalacion.md`). Sin credenciales, los envíos van al servidor de mentira de los tests.

| Qué | Cómo | Qué se espera |
| --- | --- | --- |
| Servidor | `pnpm --filter @miradas/api test` | Todo pasa, sin credenciales |
| Mirada | Con la app cerrada, Ana mira a Leo | «Alguien te ha mirado» en menos de 10 s; al tocarlo, «Por responder» |
| Diez mensajes | Ana escribe 10 veces a Leo | Un solo aviso; al tocarlo, la conversación |
| Coincidencia | Leo y Ana coinciden y siguen juntos; luego Ana se va | Nada mientras siguen; a los 15 a 19 minutos, un aviso sin nombre |
| Apagar | Leo apaga «Mensajes» en el perfil | Deja de llegar ese; los demás siguen |
| Bloquear a tiempo | Leo bloquea a Ana antes de que salga su aviso | No sale nada |
| Cerrar sesión | Leo sale y Ana le escribe | No llega nada; `phone` está vacía |

Para probarlo con Google hacen falta la cuenta de servicio en `FCM_SERVICE_ACCOUNT` y `google-services.json` al compilar.
