# Receta del estilo

Lo necesario para que la próxima clase parezca del mismo sitio que «El segundo antes de responder». Los datos son de diciembre de 2026: antes de producir, comprueba precios y modelos.

**Estado:** faltan las clases 2 a 5 de «Conocerte de verdad» y las 3 a 5 de «Inteligencia emocional». Están resumidas en el [índice](README.md).

## Voces (ElevenLabs, `eleven_v4`)

| Voz | `voice_id` | Tono |
| --- | --- | --- |
| Narración | `pN4aFdNIp2mvGfTwy1Oj` | Íntima, sin prisa, como el principio de una película |
| Dani | `3nShTcrliYQyNpVzUwha` | Llega sin aliento, se defiende, acaba hablando con sinceridad |
| Álex | `QsTDFJEiyr4lxTvPVk8E` | Dolor debajo del enfado; después, calma vulnerable |

- La intención va entre corchetes y en inglés delante de cada frase: `[quiet, intimate]`, `[hurt and indignant, raising the voice]`, `[softly, sincere, tired]`, `[long pause]`.
- Un personaje, una toma con todas sus frases. La narración, en cuatro bloques.
- La voz ya llega con tiempos por palabra: no hace falta transcribirla. Las indicaciones entre corchetes los desplazan; `python3 pausas.py <voz> …` los ajusta a los silencios reales.
- **Transcribir cuesta**, unos 5,5 créditos por segundo de audio. Solo para salir de dudas con una toma concreta.

## Personajes

| Quién | Cómo es |
| --- | --- |
| Álex | Brote de fieltro verde azulado, dos hojas verdes en la cabeza |
| Dani | Brote amarillo, margarita blanca, bufanda color óxido, bolso marrón |
| Secundarios | Coral con flor rosa, lavanda con espiga, azul con una hoja, crema con margarita |

Sin género marcado en el texto. La cara y la voz de Ainara no se imitan nunca.

## Imágenes

Una hoja de cuatro fotogramas cuesta lo mismo que una imagen suelta: pide siempre la hoja. Se usó `gpt-image-2.5-sunburst` en modo edición, 4K, calidad media, 16:9, con una imagen de `scripts/video/recursos/img/e1/` como referencia.

Esqueleto de la petición:

> A 2x2 grid of four consecutive stop-motion animation frames, edge to edge: four equal 16:9 panels, no borders, no gutters, no margins, no text. Every panel is the same locked-off medium close-up of [personaje de la referencia], [lugar]. The character is framed in the [right] half of each panel, facing [left]. Same framing, same background, same warm light in all panels; only face, arms and leaves move. Subtle, honest feature-film acting, visible wool fibres, shallow depth of field.
> Panel 1 (top left): … Panel 2 (top right): … Panel 3 (bottom left): … Panel 4 (bottom right): …

- Una acción por panel, con la boca y las cejas descritas.
- Deja vacía la mitad donde irá el texto.
- Corta la hoja en cuatro, recorta 3 o 4 píxeles por borde para quitar las juntas y guarda en WebP a 1920×1080.
- `caras.py` crea el parpadeo y la boca cerrada sin gastar créditos. Las coordenadas de cada cara se anotan a mano en el propio archivo.

## Montaje

- Luz cálida de vela contra verde oscuro. Rojo solo para lo que quema: el pecho, la tetera.
- Barras de cine cuando hay historia; pantalla completa cuando se explica.
- Cuando alguien habla, la pose cambia con la palabra que la provoca.
- Un efecto por idea. El rebobinado, el latido y el silencio funcionan porque no se repiten.
- Los textos aparecen cuando la voz los dice y no tapan una cara.
- Silencios reales en los ejercicios.

## Lo que cuesta una clase

La misma hoja de imagen (`gpt-image-2.5-sunburst`, 4K, calidad media) cuesta 418 créditos en ElevenLabs y 1,25 en Higgsfield. **Las imágenes se hacen en Higgsfield y las voces en ElevenLabs.** El modelo es el mismo, así que el estilo no cambia.

| Partida | Clase 1 (todo en ElevenLabs) | Clase 2 |
| --- | --- | --- |
| Imágenes | 12 hojas, 5.016 créditos | 10 hojas, 12,5 créditos de Higgsfield |
| Voces | 3.800 créditos | 3.091 créditos de ElevenLabs |
| Transcripciones | — | 1.628 créditos, evitables: `pausas.py` hace ese trabajo gratis |
| Efectos | 72 créditos | 0: `recursos/sintesis.py` los crea con código |
| Guion, montaje, animación y subtítulos | 0 | 0 |

Una clase como esta debería costar unos 3.100 créditos de ElevenLabs y 12 de Higgsfield. A 29 de diciembre de 2026 quedaban unos 8.200 en ElevenLabs, que se renuevan el 22 de enero (122.769 al mes).

**Para no gastar de más:** guion cerrado antes de grabar, porque cada cambio de texto se paga otra vez. Una hoja de prueba antes de pedir las demás. Nada de vídeo generado: una hoja con cuatro poses y el motor propio dan más control por mucho menos.
