-- Formación «Conocerte de verdad» en BORRADOR.
-- Ejecutar a mano en el editor SQL de Supabase. No publica nada: revísala en
-- Administración → Formaciones y publícala desde allí. Se puede repetir: si ya
-- existe la formación, no hace nada.
BEGIN;
DO $$
DECLARE
  course uuid; first_module uuid; second_module uuid; lesson uuid; quiz uuid; question uuid;
  item jsonb; option jsonb; qi int := 0; oi int;
BEGIN
  IF EXISTS (SELECT 1 FROM public.formations WHERE slug = 'conocerte-de-verdad') THEN
    RAISE NOTICE 'La formación ya existe: no se toca nada.';
    RETURN;
  END IF;

  INSERT INTO public.formations (title, slug, description, long_description, thumbnail_url, difficulty,
    duration_minutes, is_published, is_featured, is_premium, xp_reward, price, sort_order)
  VALUES ('Conocerte de verdad', 'conocerte-de-verdad',
    'Por qué cuesta tanto verse, qué ven mejor los demás y una pregunta para empezar a mirarte con más claridad.',
    'Cinco clases cortas para mirarte con más precisión y menos juicio. Cada una parte de una investigación, dice hasta dónde llega y termina en una práctica que cabe en tu día.',
    '/videos/conocerte-1.webp', 'beginner', 40, false, false, true, 300, 0, 0)
  RETURNING id INTO course;

  INSERT INTO public.modules (formation_id, title, slug, description, sort_order, is_published)
  VALUES (course, 'Verte con más claridad', 'cv-verte', 'Tu primera explicación es una hipótesis.', 1, false)
  RETURNING id INTO first_module;
  INSERT INTO public.modules (formation_id, title, slug, description, sort_order, is_published)
  VALUES (course, 'Llevarlo a tu vida', 'cv-vida', 'Del cuerpo a los valores, y de los valores a un gesto.', 2, false)
  RETURNING id INTO second_module;

  INSERT INTO public.lessons (module_id, title, slug, description, content_type, video_url, duration_seconds,
    sort_order, xp_reward, is_free, is_published, resources, transcript)
  VALUES (first_module, 'Por qué no te ves como crees', 'cv-por-que-no-te-ves',
    'Cuatro pares de medias idénticos, una frase en Delfos y una ventana de cuatro cristales. Al final, un ejercicio de tres preguntas.',
    'video', '/videos/conocerte-1.mp4', 330, 1, 50, true, false,
    $json$[{"title": "Nisbett y Wilson (1977), Psychological Review", "url": "https://doi.org/10.1037/0033-295X.84.3.231", "type": "link"}, {"title": "Revisión crítica del caso de las medias (2025), Philosophy", "url": "https://www.cambridge.org/core/journals/philosophy/article/telling-just-what-we-know-revisiting-nisbett-and-wilsons-stocking-case/2FCDD5A2BEB58FADD86122E80910A705", "type": "link"}, {"title": "Conócete a ti mismo: origen y sentido", "url": "https://en.wikipedia.org/wiki/Know_thyself", "type": "link"}, {"title": "Luft e Ingham (1955), ventana de Johari", "url": "https://www.ebsco.com/research-starters/social-sciences-and-humanities/johari-window", "type": "link"}, {"title": "Vazire (2010), Journal of Personality and Social Psychology", "url": "https://doi.org/10.1037/a0017908", "type": "link"}, {"title": "Eurich (2018), Harvard Business Review", "url": "https://carleton.ca/leader/knowledge-hub/wp-content/uploads/Eurich_What-Self-Awareness-Really-Is-and-How-to-Cultivate-it.pdf", "type": "link"}]$json$::jsonb, $texto$### Cuatro pares de medias

Un centro comercial. Una mesa. Cuatro pares de medias. A quien pasa por allí le hacen una pregunta sencilla: ¿cuál es de mejor calidad? La gente toca, compara, y elige. Y el que más eligen es el último, el de la derecha. Cuando les preguntan por qué, nadie duda. Que si el tejido. Que si el tacto. Que si el acabado. Solo hay un detalle. Los cuatro pares… eran idénticos. Lo contaron dos psicólogos, Nisbett y Wilson, en 1977. Y cuando sugerían que quizá había influido la posición, casi todo el mundo lo negaba. No mentían. Creían de verdad en su explicación. Quédate con esa idea, porque es el principio de esta clase. A veces, la persona que peor te explica… eres tú. Esto es Conocerte de verdad. Y en esta primera clase vas a ver por qué cuesta tanto verse, qué parte de ti ven mejor los demás, y una pregunta para empezar a mirarte con más claridad.

### Una frase en Delfos

La idea es antigua. Hace unos dos mil quinientos años, en el templo de Apolo, en Delfos, había una frase grabada: conócete a ti mismo. Hoy la leemos como una invitación a mirar hacia dentro. Pero su sentido original era más terrenal. Venía a decir: conoce tus límites. Recuerda que eres humano. Es una versión más humilde. Y más útil. Conocerte no es descubrir un tesoro escondido. Es saber qué te mueve, dónde acabas, y qué no ves.

### Rellenamos los huecos

Volvamos a las medias. ¿Qué pasó ahí? Vemos el resultado de lo que decidimos, pero no siempre el proceso. Y como el silencio incomoda, rellenamos el hueco con una razón que suena bien. Piensa en tu última discusión. «Me enfadé porque llegó tarde». Puede ser. O puede que llevaras tres noches durmiendo mal. O que, por un momento, sintieras que no importabas. Aquel estudio todavía se debate, y no significa que no sepas nada de ti. Significa algo más amable: que tu primera explicación es una hipótesis. No una sentencia.

### La ventana de Johari

Para ordenar esto nos sirve un dibujo. En 1955, Joseph Luft y Harrington Ingham imaginaron a cada persona como una ventana de cuatro cristales. Juntaron sus nombres, Joe y Harry, y la llamaron Johari. El primer cristal es lo que tú sabes, y los demás también. Lo abierto. El segundo, lo que tú sabes, y no cuentas. Lo oculto. El tercero, lo que los demás ven, y tú no. El punto ciego. Y el cuarto, lo que nadie ha visto todavía. Lo desconocido. No es un test. Es un mapa para hacerte dos preguntas. ¿Qué no estoy contando? ¿Y qué no estoy viendo?

### ¿Quién te conoce mejor?

Entonces, ¿quién te conoce mejor? ¿Tú, o quienes te rodean? La psicóloga Simine Vazire lo estudió, y la respuesta es: depende. Lo que pasa por dentro, como la ansiedad o la tristeza, lo sueles conocer mejor tú. Pero en lo que se nota por fuera, o en lo que nos cuesta admitir, quienes te conocen bien a menudo aciertan más. Por eso, conocerte a solas tiene un techo. Necesitas las dos miradas. La de dentro, y la de fuera.

### Cambia una palabra

Y mirar hacia dentro, ¿cómo se hace? Casi siempre empezamos igual. ¿Por qué soy así? ¿Por qué siempre me pasa lo mismo? La psicóloga Tasha Eurich, cuyo equipo ha estudiado a casi cinco mil personas, propone cambiar una palabra. En lugar de «por qué», pregunta «qué». «¿Por qué me enfado siempre?» te lleva a buscar culpables. «¿Qué sentí justo antes?» te lleva a un momento concreto. «¿Por qué no soy capaz?» te encierra. «¿Qué necesitaría para intentarlo?» te abre una puerta. Es una recomendación práctica, no una ley. Pruébala, y quédate con lo que te sirva.

### Practica conmigo

Vamos a hacerlo ahora. Solo necesitas un recuerdo de esta semana. Algo pequeño, que te molestara un poco. No elijas lo más doloroso. Primera pregunta. ¿Qué pasó? Solo los hechos, como si lo hubiera grabado una cámara. Segunda. ¿Qué sentí, y dónde lo noté? Ponle un nombre. Y la tercera. ¿Qué necesitaba en ese momento? Si ha aparecido algo que no esperabas, acabas de abrir un poco la ventana.

### Para llevarte

Recapitulemos. Tu primera explicación es una hipótesis. Hay una parte de ti que ves mejor tú, y otra que ven mejor los demás. Y la pregunta que más ayuda no suele ser «por qué», sino «qué». Tu práctica de esta semana es sencilla. Registra tres momentos en tu diario, con esas tres preguntas. Y pregúntale a alguien de confianza: ¿qué ves en mí, que quizá yo no veo? Escucha. Y di solo gracias. En la próxima clase bajaremos al cuerpo, que suele enterarse antes que la cabeza. Nos vemos allí.$texto$);

  INSERT INTO public.lessons (module_id, title, slug, description, content_type, transcript, duration_seconds,
    sort_order, xp_reward, is_free, is_published)
  VALUES (first_module, 'Tres momentos, tres preguntas', 'cv-tres-momentos',
    'La práctica de la semana: cambiar «por qué» por «qué».', 'text',
    $md$## Tu práctica de esta semana

Elige tres momentos pequeños. No los más dolorosos: algo que te molestara un poco o que te alegrara más de lo esperado.

### Para cada uno, responde

- **¿Qué pasó?** Solo los hechos, como si lo hubiera grabado una cámara.
- **¿Qué sentí, y dónde lo noté?** Ponle un nombre.
- **¿Qué necesitaba en ese momento?**

### Y una pregunta para otra persona

Elige a alguien de confianza y pregúntale: «¿Qué ves en mí, que quizá yo no veo?». Escucha y da las gracias. No tienes que estar de acuerdo.

Si al hacerlo aparece algo que te sobrepasa, para. Puedes hablarlo con alguien o buscar apoyo profesional.$md$,
    300, 2, 50, false, false);

  INSERT INTO public.lessons (module_id, title, slug, description, content_type, duration_seconds,
    sort_order, xp_reward, is_free, is_published)
  VALUES (first_module, 'Comprueba lo que te llevas', 'cv-comprueba',
    'Tres preguntas para recuperar la clase de memoria.', 'quiz', 120, 3, 25, false, false)
  RETURNING id INTO lesson;
  INSERT INTO public.quizzes (lesson_id, title, description, passing_score, xp_reward)
  VALUES (lesson, 'Comprueba lo que te llevas', 'Responde sin volver al vídeo. Puedes repetirlo.', 60, 50)
  RETURNING id INTO quiz;
  FOR item IN SELECT value FROM jsonb_array_elements($json$[
    {"q":"En el experimento de las medias, ¿qué diferencia había entre los cuatro pares?","why":"Eran idénticos. La gente explicó su elección con razones que sonaban bien, pero que no podían ser la causa.","o":["Ninguna: eran idénticos.","El último tenía mejor tejido.","El primero era más caro."]},
    {"q":"En la ventana de Johari, ¿qué es el punto ciego?","why":"Es el cristal que los demás ven y tú no. Por eso conocerte a solas tiene un techo.","o":["Lo que los demás ven en ti y tú no.","Lo que sabes de ti y no cuentas.","Lo que nadie ha visto todavía."]},
    {"q":"¿Cuál de estas preguntas te lleva a un momento concreto?","why":"Las preguntas con «qué» apuntan a hechos y necesidades. Es una recomendación práctica, no una ley.","o":["¿Qué sentí justo antes?","¿Por qué me enfado siempre?","¿Por qué no soy capaz?"]}
  ]$json$::jsonb) LOOP
    INSERT INTO public.quiz_questions (quiz_id, question, type, explanation, sort_order)
    VALUES (quiz, item->>'q', 'multiple_choice', item->>'why', qi) RETURNING id INTO question;
    qi := qi + 1; oi := 0;
    FOR option IN SELECT value FROM jsonb_array_elements(item->'o') LOOP
      -- La correcta es la primera; se reparte de sitio para que no se adivine.
      INSERT INTO public.quiz_options (question_id, option_text, is_correct, sort_order)
      VALUES (question, option #>> '{}', oi = 0, (oi + qi) % 3);
      oi := oi + 1;
    END LOOP;
  END LOOP;

  -- Guion de las cuatro clases siguientes, sin vídeo todavía.
  INSERT INTO public.lessons (module_id, title, slug, description, content_type, sort_order, xp_reward, is_free, is_published)
  VALUES
    (second_module, 'El cuerpo se entera antes', 'cv-cuerpo', 'Leer las señales físicas de una emoción sin sacar conclusiones de más.', 'video', 1, 50, false, false),
    (second_module, 'Lo que haces en piloto automático', 'cv-automatico', 'Reconocer un patrón: situación, reacción y lo que consigues con ella.', 'video', 2, 50, false, false),
    (second_module, 'Qué te importa de verdad', 'cv-valores', 'Distinguir lo que valoras de lo que se espera de ti.', 'video', 3, 50, false, false),
    (second_module, 'Pedir la mirada de otros', 'cv-otros', 'Cómo preguntar, a quién y qué hacer con lo que te digan.', 'video', 4, 50, false, false);
END $$;
COMMIT;
