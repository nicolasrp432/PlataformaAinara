# Vídeos de Mitra

Dos familias, un mismo mundo visual: fieltro animado, tipografía Fraunces que aparece cuando la voz dice cada palabra y pantallas reales de la plataforma.

| | Explicativos | Clases y VSL |
| --- | --- | --- |
| Para qué | Quitar la duda «¿por qué hago esto?» justo donde aparece | Enseñar una idea a fondo, o presentar Mitra |
| Duración | Menos de un minuto | VSL 1:33 · clases de 5:30 a 7:07 |
| Estructura | Gancho, de dónde sale, cómo se usa aquí, qué no promete, una frase | Historia, ideas, ejercicio con silencios reales, recuerdo y práctica |

## Dónde está cada uno

| Vídeo | Lugar |
| --- | --- |
| [VSL](vsl.md) | Portada, primera pantalla |
| [Momentos](momentos.md) | `/momento` |
| [Diario](diario.md) | `/reflexion` |
| [Rueda](rueda.md) | `/rueda-de-la-vida` |
| [Entrenador](entrenador.md) | `/entrenador` |
| [Mi mapa](mapa.md) | `/mi-mapa` |
| [Academia](academia.md) | `/library` |
| [Círculos](comunidad.md) | `/taberna` |
| [Clase 1: Por qué no te ves como crees](conocerte-1.md) | Formación «Conocerte de verdad» (borrador) |
| [Clase 1: El segundo antes de responder](emocional-1.md) | Formación «Inteligencia emocional en la práctica» (borrador) |
| [Clase 2: «Estoy mal» no es una emoción](emocional-2.md) | La misma formación (borrador). Solo en el depósito privado |

Los siete explicativos se ven también en la portada y juntos en `/como-funciona`. En cada herramienta son un botón discreto, «Por qué esta herramienta»: quien vuelve a diario no tiene que apartarlos.

## Reglas de contenido

- Cada dato lleva su fuente en el guion, en pantalla y junto al reproductor.
- Se dice el tamaño real. «El efecto medio es pequeño. Pero existe» vale más que una promesa.
- Si un estudio se discute, se dice. El de las medias de Nisbett y Wilson se presenta así.
- La Rueda de la Vida no se presenta como herramienta científica: lo que tiene respaldo es revisar el progreso.
- Nada de terapia ni de curas. Cuando algo puede doler, el vídeo da permiso para parar.
- No se imita la cara ni la voz de Ainara. La narración es una voz sintética y el único retrato es el que ya usa la web.

## Formación «Conocerte de verdad»

1. **Por qué no te ves como crees.** Producida. Medias, Delfos, Johari, Vazire y «qué» en lugar de «por qué».
2. **El cuerpo se entera antes.** Señales físicas de una emoción, y sus límites.
3. **Lo que haces en piloto automático.** Situación, reacción y lo que consigues con ella.
4. **Qué te importa de verdad.** Valores propios frente a lo que se espera de ti.
5. **Pedir la mirada de otros.** Cómo preguntar, a quién y qué hacer con la respuesta.

Se carga como borrador con `scripts/013_seed_conocerte.sql`, a mano. Publicarla es una decisión de administración.

## Formación «Inteligencia emocional en la práctica»

1. **El segundo antes de responder.** Producida. Una discusión que se rebobina, el puente de Dutton y Aron, señal, historia e impulso, y la misma cena con más margen.
2. **«Estoy mal» no es una emoción.** [Producida](emocional-2.md). Dani intenta ayudar tres veces y falla, el origen de la palabra nostalgia, arañas, y por qué el nombre se escribe a lápiz.
3. **Bajar el volumen, no apagarlo.** Regular sin esconder.
4. **Pedir sin exigir.** Del reproche a la petición.
5. **Volver después de una discusión.** Reparar.

Se carga como borrador con `scripts/014_seed_inteligencia_emocional.sql`, a mano. Dani y Álex, la cocina y sus voces sirven para las cinco clases.

### Cómo está hecha

Voces, personajes, peticiones de imagen y coste, en la [receta del estilo](estilo.md).

- **Stop-motion de verdad.** Cada plano son cuatro fotogramas de una misma cámara fija (`recursos/img/e1/`). El motor corta de uno a otro con la voz.
- **Parpadeo y boca.** Las versiones `b` (ojos cerrados) y `m` (boca cerrada) están retocadas sobre el propio fotograma. La boca sigue las sílabas de cada palabra.
- **Diálogo.** Cada voz es una toma aparte (`voz` y `quien` en el guion). `mezcla.mjs` nivela frase a frase: la escena puede susurrar sin que se pierda.
- **Barras de cine** en la historia; pantalla completa en la explicación.
- **`film.musica`** calla la música en el rebobinado, en el instante y en el límite final.

## Producir o cambiar un vídeo

```bash
cd scripts/video && npm install
node producir.mjs diario --hoja      # dos fotogramas por escena, para revisar
node producir.mjs diario             # vídeo, mezcla y subtítulos en salida/
node publicar.mjs --subir diario     # versión web y subida a Cloudflare (ver «Alojamiento»)
node exportar.mjs                    # capítulos de la portada y estos storyboards
```

- `guiones/*.json`: lo que se dice, escena a escena, y las fuentes.
- `escenas/*.js`: el storyboard ejecutable. Cada escena describe su imagen y la dibuja.
- `recursos/`: ilustraciones, voz con tiempos por palabra, música y efectos.
- `motor.js` dibuja cada fotograma a partir del tiempo, así que el resultado es siempre el mismo.
- `mezcla.mjs` aparta la música cuando alguien habla y deja el total cerca de −15,5 LUFS.

Cambiar un texto en pantalla o un color no cuesta nada: se vuelve a producir. Cambiar lo que dice la voz exige grabarla otra vez y sacar los tiempos por palabra.

## Alojamiento

Los vídeos se guardan en un depósito **privado** de Cloudflare R2. La dirección es siempre `/videos/<id>.mp4`: `app/videos/[file]/route.ts` comprueba quién la pide y redirige a un enlace firmado.

- **Portada y herramientas:** los ve cualquiera.
- **Clases:** el mismo candado que la clase. Sin cuenta, 401; sin acceso, 403. El equipo ve también los borradores.
- **El enlace caduca** entre 6 y 12 horas después. Compartirlo no sirve de mucho; copiar la dirección de Mitra, de nada.
- **Hasta dónde llega:** ninguna web impide que alguien con acceso grabe su pantalla o guarde el archivo mientras lo ve. Esto evita que lo vea quien no ha pagado.
- **Por qué R2 y no Stream:** 10 GB y todo el tráfico entran en la parte gratuita. Stream cuesta 5 $ al mes por cada 1.000 minutos guardados y 1 $ por cada 1.000 vistos, y su ventaja, adaptar la calidad a la conexión, se nota poco en vídeos de 5 a 8 minutos por debajo de 1 Mb/s. Con muchas horas de vídeo o público con mala conexión, merece revisarlo.
- **Lo que sigue en Stream:** los testimonios de la comunidad, que llegan del móvil en cualquier formato y hay que convertir.

Portadas (`.webp`) y los subtítulos de los vídeos ya publicados siguen en `public/videos/`. Los subtítulos de las clases nuevas van también a R2: son el texto completo de una clase de pago.

Mientras un MP4 siga en `public/videos/`, Next.js sirve ese archivo y no pasa por el candado. Se quitan cuando los del depósito están comprobados.

### Puesta en marcha

**Hecho el 28 de diciembre de 2026:** depósito `mitra-videos-eu` en Europa occidental, sin acceso público; los diez vídeos y sus subtítulos, subidos y con la misma huella que los originales; y la regla CORS para subir desde el panel, solo desde `https://v0-plataforma-ainara.vercel.app`:

```json
[{ "AllowedOrigins": ["https://v0-plataforma-ainara.vercel.app"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
```

Si la web cambia de dominio, hay que añadirlo a esa regla o el panel no podrá subir.

**Falta:**

1. En R2, «Manage API Tokens»: crear una clave con permiso «Object Read & Write», limitada a ese depósito. Es la de la web; no sirve la de administración que se usó para subir los vídeos.
2. En Vercel, para Production y Preview: `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID` y `R2_SECRET_ACCESS_KEY`. Volver a desplegar.
3. Quitar los MP4 de `public/videos/` y comprobar cada uno en la web.

`VIDEO_UPLOAD_TOKEN` (una contraseña inventada de 32 caracteres o más) solo hace falta para publicar desde la consola: `MITRA_URL=https://TU-DOMINIO node publicar.mjs --subir <id> …`.

Desde el panel, las clases se suben en MP4 (H.264): R2 guarda el archivo tal cual, no lo convierte.
