# Decisiones técnicas 006

## D1. La pareja es la misma que la de «Os habéis mirado»

**Decisión**: al llegar el aviso se crea una fila en `mutual`, con una columna `again` que dice que viene de una segunda
oportunidad. La app cambia el título; todo lo demás es igual.

**Por qué**: FR-013 pide las mismas reglas que en la 005. Con la misma fila, el chat, deshacer, bloquear, denunciar y borrar la
cuenta ya funcionan y ya están probados. Es una sola fila para los dos, así que les llega a la vez (SC-003).

**Descartado**: una tabla de avisos propia que apunte a un chat. Repetiría todo lo que ya hace `mutual`.

## D2. Cuándo es una coincidencia nueva

**Decisión**: la 003 anota la coincidencia cada vez que dos personas completan 5 minutos juntas, y la renueva mientras siguen
así. Al anotarla se mira la anterior: si no hay, o es de hace 20 minutos o más, es una coincidencia nueva.

**Por qué**: juntas, la renovación llega cada 5 o 6 minutos. Si se separan 15 minutos y vuelven a completar 5, han pasado al
menos 20. Una separación de menos de 10 minutos casi nunca llega a esa cifra; entre 10 y 15 puede contar o no, según en qué
momento del ciclo se fueron. La hora anterior sale de cuándo caduca la fila de `coincidence`, que ya existe: no se guarda nada
más.

**Consecuencia aceptada**: «Desaparecer de Cerca» borra las coincidencias. Quien lo use, se haga visible otra vez y complete otros
5 minutos con la misma persona cuenta como que ha vuelto a coincidir, aunque no se hubieran separado. Hace falta que los dos se
hubieran marcado.

**Descartado**: guardar en la marca cuándo estuvieron juntos por última vez (FR-012 no lo permite), o exigir 24 horas entre las
dos coincidencias (quien coincide cada tarde a la misma hora se quedaría fuera).

## D3. El aviso espera a que se separen

**Decisión**: al volver a coincidir se crea una fila en `reunion` con la hora a la que llega, 15 minutos después. La revisión de
cada minuto de la 004 la aplaza mientras siguen juntos, hasta 24 horas. Al cumplirse, comprueba otra vez que siguen encajando y
crea la pareja. Si ya no encajan, borra `reunion` y conserva las marcas.

**Por qué**: es la regla de «Cuando nos separemos», ya probada, con su misma precisión: entre 15 y 19 minutos después. Si Valkey
no responde, se supone que siguen juntos.

**Límite**: el de la 004. Con el servidor parado más de 15 minutos, podría llegar con las dos personas aún juntas.

## D4. Los borrados los hace la base de datos

**Decisión**: disparadores que borran las marcas al apagar la segunda oportunidad, al quitar de «Cerca», al bloquear y al formarse
una pareja. Borrar una marca borra la `reunion` de esos dos. La limpieza por caducidad no toca una marca con una `reunion`
pendiente.

**Por qué**: denunciar ya bloquea, y borrar la cuenta ya borra en cascada, así que quedan cubiertas todas las vías de FR-009.
Deshacer el contacto también: para tenerlo hubo una pareja, y al formarse se borraron las marcas.

**Consecuencia**: si alguien quita a una persona de «Cerca» y pulsa «Deshacer», la marca no vuelve. La app lo muestra sin marca.

**Descartado**: hacerlo en cada caso de uso; es fácil olvidar una vía.

## D5. El máximo de 20 y activar

**Decisión**: marcar bloquea la fila de preferencias de quien marca, comprueba que la segunda oportunidad está activada, cuenta sus
marcas vivas y escribe. Apagar bloquea la misma fila.

**Por qué**: con dos móviles a la vez no se pasa de 20, y no puede quedar una marca escrita después de apagarla.

## D6. Que nadie lo note

**Decisión**: `marked` solo dice si quien pregunta ha marcado. Marcar a alguien con la opción apagada responde igual que a
cualquiera. La lista enseña a los marcados aunque hayan dejado de encajar, para no revelar que han cambiado lo que buscan. Un test
recorre todas las respuestas de una persona antes y después de que la marquen, y tienen que ser idénticas.

**Límite**: quien bloquea o borra su cuenta desaparece de la lista de quien le marcó, igual que hoy desaparece de «Cerca». No se
puede distinguir una cosa de la otra.

## D7. Dónde se marca

**Decisión**: un botón en la tarjeta de «Cerca» abre una hoja que lo explica y confirma: 2 toques. Si está apagada, la misma hoja
ofrece activarla y marcar. La lista está en el perfil, junto a la opción.

**Por qué**: SC-001 pide 2 toques, y «Mirar» tiene que seguir siendo la acción principal de la tarjeta.

## D8. Los textos que ya existen

**Decisión**: el texto de la segunda oportunidad en el registro y en el perfil cambia en la misma pull request que la app (FR-014):
deja de decir «llegará más adelante» y dice que solo cuenta cuando los dos sois visibles. Al apagarla, la app avisa antes de
borrar las marcas.
