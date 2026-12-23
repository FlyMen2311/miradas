# Protección de menores: qué hacer

**Borrador.** No se puede abrir la app hasta que el asesor legal confirme los puntos marcados con «Por confirmar».

Para quien modera. Lo que se cuenta al público está en la página `/proteccion-menores` del servidor.

## Si ves abuso o explotación de menores

1. No descargues, copies ni reenvíes nada, tampoco para enseñárselo a otra persona del equipo.
2. En la denuncia, marca la casilla y toca «Conservar y comunicar». La cuenta queda suspendida, la foto se retira y la prueba se
   guarda cifrada. A la persona no se le dice el motivo.
3. Si hay un menor en peligro ahora, llama al 112.
4. Comunícalo a las autoridades el mismo día. **Por confirmar**: a quién y por qué vía.
5. En «Pruebas por comunicar», escribe la referencia que te den. Hasta entonces, la prueba sigue en la lista.

No uses «Conservar y comunicar» para nada más. Si alguien parece menor y no hay abuso, pide que demuestre su edad.

## Entregar la prueba

Solo la lee quien administra el servidor, con el identificador que sale en la lista:

```sh
node dist/modules/moderation/evidence.js <identificador> > prueba.json
```

Lleva la cuenta denunciada (nombre, fecha de nacimiento, correo y alta), las denuncias con los mensajes adjuntos y la foto en
base64. No dice quién denunció. Entrégala por la vía que indiquen las autoridades y borra el archivo después.

## Cuánto se guarda

Ninguna limpieza automática la borra, ni tampoco que la persona borre su cuenta. La base de datos no deja borrarla hasta que se
anota que se ha comunicado. **Por confirmar**: si puede guardarse, cuánto tiempo y quién la borra después.

## Persona de contacto

**Por confirmar**: nombre y correo de quien responde a las autoridades y a las tiendas. Google Play lo pide en su declaración de
seguridad infantil.
