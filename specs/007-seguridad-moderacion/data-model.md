# Modelo de datos 007

En PostgreSQL. Las reglas están en `domain/`; aquí, lo que se guarda y quién lo borra. «Persona» se borra con su cuenta;
«cuenta que pudo irse» queda vacía y conserva la huella, como en la 003.

## `report`: cambia

| Campo nuevo | Tipo | Regla |
| --- | --- | --- |
| `state` | texto | `open`, `dismissed` o `acted`. Las que ya existen empiezan en `open` |
| `decided_at` | fecha | Vacía mientras está abierta |
| `answer_seen` | sí o no | Si quien denunció ya ha leído la respuesta |
| `notified` | texto | `no`, `new` o `late`: qué correo de aviso se ha enviado. También en `appeal` y `age_check` |

Se sigue borrando al año. Índice por (`state`, `created_at`).

## `restriction`: quién no puede usar la app con normalidad

| Campo | Tipo | Regla |
| --- | --- | --- |
| `person` | persona | Clave: una por persona |
| `kind` | texto | `hidden` o `suspended` |
| `until` | fecha | Vacía si no tiene fin; solo con `suspended` de 7 días tiene fecha |
| `why` | texto | La norma: `underage`, `impersonation`, `harassment`, `photo`, `name` u `other` |

`suspended` sustituye a `hidden`, nunca al revés. Una con fecha pasada no cuenta y la borra la limpieza diaria.

## `measure`: qué se decidió y por qué

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid | Clave |
| `person` | cuenta que pudo irse, con huella | A quién |
| `kind` | texto | `photo_removed`, `name_removed`, `warning`, `week`, `forever` o `age_check` |
| `rule` | texto | La norma incumplida |
| `note` | texto, 500 | La explicación que lee la persona |
| `automatic` | sí o no | Si la detectó una máquina |
| `created_at`, `seen_at` | fecha | Cuándo se decidió y cuándo la leyó |
| `annulled_at` | fecha | Si se aceptó la reclamación: deja de ser antecedente |
| `expires_at` | fecha | Cuándo se borra. Vacía en las de `forever` mientras exista la cuenta |

Se borra 1 año después; las de `forever`, 1 año después de borrarse la cuenta.

## `appeal`: una reclamación por medida

| Campo | Tipo | Regla |
| --- | --- | --- |
| `measure` | medida | Clave: solo una. Se borra con ella |
| `text` | texto, 1000 | Obligatorio |
| `created_at` | fecha | Hasta 6 meses después de la medida |
| `accepted`, `answer`, `answered_at` | sí o no, texto, fecha | Vacíos hasta que se responde |

## `photo_candidate`: una foto sin publicar

| Campo | Tipo | Regla |
| --- | --- | --- |
| `person` | persona | Clave: una nueva sustituye a la anterior |
| `object_key`, `width`, `height`, `bytes` | como `photo` | Al borrarse la fila, la imagen va a la cola de borrado, salvo que pase a `photo` |
| `state` | texto | `checking`, `review` o `rejected` |
| `reason` | texto | `nudity`, `violence` o `no_face`, si se rechazó o es dudosa |
| `created_at` | fecha | Las rechazadas se borran a los 30 días |
| `id` | uuid | Nuevo con cada foto: la dirección de la página de moderación no dice de quién es, ni una decisión cae sobre la siguiente |
| `final` | sí o no | La rechazó una persona: no se vuelve a pedir revisión |
| `review_at` | fecha | Desde cuándo espera a una persona. Avisa a las 72 horas |

La migración pasa las filas de `photo` a `photo_candidate` en `checking`: las de antes también se comprueban (FR-012).

## `age_check`: demostrar la edad

| Campo | Tipo | Regla |
| --- | --- | --- |
| `person` | persona | Clave |
| `state` | texto | `asked`, `sent` o `proved` |
| `document_key`, `selfie_key` | texto | Solo en `sent`; al salir de él van a la cola de borrado |
| `sent_at` | fecha | Cuándo se envió. La lista avisa a las 72 horas |
| `expires_at` | fecha | 14 días después de pedirla o de enviarla. Si caduca sin enviar nada, se borra la cuenta, con el rechazo de la 002; si estaba enviada y nadie la miró, se borran las imágenes y se vuelve a pedir |

## `moderator` y `moderation_session`
`moderator`: la persona, su clave TOTP cifrada, y el último código usado, que no vale dos veces. `moderation_session`: la
huella del identificador, quién y hasta cuándo (8 horas). El código de un uso vive 2 minutos en Valkey, como huella.

## `moderation_log`: anotaciones
Quién, qué (`opened`, `decided`, `answered`, `age_seen`, `kept`), sobre qué denuncia o medida, y cuándo. Sin textos ni
nombres. No se puede cambiar. Se borra al año.

## `kept_evidence`: prueba conservada

La imagen o los mensajes, cifrados, de qué denuncia, quién la conservó, y cuándo y con qué referencia se comunicó. No la borra
ninguna limpieza (D9).

## `profile`: cambia

`rules_version` y `rules_at`: qué normas aceptó y cuándo.
