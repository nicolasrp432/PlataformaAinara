# Vídeos de Mitra

Dos familias, un mismo mundo visual: fieltro animado, tipografía Fraunces que aparece cuando la voz dice cada palabra y pantallas reales de la plataforma.

| | Explicativos | Clases y VSL |
| --- | --- | --- |
| Para qué | Quitar la duda «¿por qué hago esto?» justo donde aparece | Enseñar una idea a fondo, o presentar Mitra |
| Duración | Menos de un minuto | VSL 1:33 · clase 5:30 |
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

La segunda formación sería **Inteligencia emocional en la práctica**: notar, nombrar, regular, pedir y reparar. Comparte personajes y recursos, así que cuesta menos.

## Producir o cambiar un vídeo

```bash
cd scripts/video && npm install
node producir.mjs diario --hoja      # dos fotogramas por escena, para revisar
node producir.mjs diario             # vídeo, mezcla y subtítulos en salida/
node publicar.mjs diario             # versión web en public/videos/
node exportar.mjs                    # capítulos de la portada y estos storyboards
```

- `guiones/*.json`: lo que se dice, escena a escena, y las fuentes.
- `escenas/*.js`: el storyboard ejecutable. Cada escena describe su imagen y la dibuja.
- `recursos/`: ilustraciones, voz con tiempos por palabra, música y efectos.
- `motor.js` dibuja cada fotograma a partir del tiempo, así que el resultado es siempre el mismo.
- `mezcla.mjs` aparta la música cuando alguien habla y deja el total cerca de −15,5 LUFS.

Cambiar un texto en pantalla o un color no cuesta nada: se vuelve a producir. Cambiar lo que dice la voz exige grabarla otra vez y sacar los tiempos por palabra.

## Alojamiento

Los archivos viven en `public/videos/`. Si el tráfico crece, súbelos a un almacenamiento con CDN y define `NEXT_PUBLIC_VIDEO_BASE` con su dirección; no hay que tocar el código. Los subtítulos y las portadas se siguen sirviendo desde la web.
