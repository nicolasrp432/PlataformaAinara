-- Formación «Inteligencia emocional en la práctica» en BORRADOR.
-- Ejecutar a mano en el editor SQL de Supabase. No publica nada: revísala en
-- Administración → Formaciones y publícala desde allí. Se puede repetir: si ya
-- existe la formación, no hace nada.
BEGIN;
DO $$
DECLARE
  course uuid; first_module uuid; second_module uuid; lesson uuid; quiz uuid; question uuid;
  item jsonb; option jsonb; qi int := 0; oi int;
BEGIN
  IF EXISTS (SELECT 1 FROM public.formations WHERE slug = 'inteligencia-emocional-en-la-practica') THEN
    RAISE NOTICE 'La formación ya existe: no se toca nada.';
    RETURN;
  END IF;

  INSERT INTO public.formations (title, slug, description, long_description, thumbnail_url, difficulty,
    duration_minutes, is_published, is_featured, is_premium, xp_reward, price, sort_order)
  VALUES ('Inteligencia emocional en la práctica', 'inteligencia-emocional-en-la-practica',
    'Notar, nombrar, regular, pedir y reparar: cinco habilidades que se entrenan en escenas de todos los días.',
    'Cinco clases que parten de una escena cotidiana y la vuelven a rodar con un poco más de margen. Cada una dice qué se sabe, hasta dónde llega y termina en una práctica corta. No sustituye a la terapia.',
    '/videos/emocional-1.webp', 'beginner', 45, false, false, true, 300, 0, 1)
  RETURNING id INTO course;

  INSERT INTO public.modules (formation_id, title, slug, description, sort_order, is_published)
  VALUES (course, 'Antes de responder', 'ie-antes', 'Notar lo que pasa y ponerle nombre.', 1, false)
  RETURNING id INTO first_module;
  INSERT INTO public.modules (formation_id, title, slug, description, sort_order, is_published)
  VALUES (course, 'Con los demás', 'ie-demas', 'Regular, pedir y reparar.', 2, false)
  RETURNING id INTO second_module;

  INSERT INTO public.lessons (module_id, title, slug, description, content_type, video_url, duration_seconds,
    sort_order, xp_reward, is_free, is_published, resources, transcript)
  VALUES (first_module, 'El segundo antes de responder', 'ie-segundo-antes',
    'Una cena fría, un puente colgante y una tetera. Qué pasa entre lo que ocurre y lo que contestas, y cómo ganar un poco de margen.',
    'video', '/videos/emocional-1.mp4', 427, 1, 50, true, false,
    $json$[{"title": "Salovey y Mayer (1990), Imagination, Cognition and Personality", "url": "https://doi.org/10.2190/DUGG-P24E-52WK-6CDG", "type": "link"}, {"title": "Lo que John Mayer dice de las promesas de los libros populares (1999), Salon", "url": "https://www.salon.com/1999/06/28/emotional", "type": "link"}, {"title": "Mattingly y Kraiger (2019), ¿se puede entrenar? Human Resource Management Review", "url": "https://digitalcommons.memphis.edu/facpubs/11930", "type": "link"}, {"title": "Dutton y Aron (1974), el estudio del puente", "url": "https://doi.org/10.1037/h0037031", "type": "link"}, {"title": "Gross y Levenson (1997), esconder lo que sientes", "url": "https://pubmed.ncbi.nlm.nih.gov/9103721/", "type": "link"}, {"title": "Quote Investigator: «entre el estímulo y la respuesta»", "url": "https://quoteinvestigator.com/2018/02/18/response/", "type": "link"}, {"title": "Fincham y otros (2023), respiración y estrés. Scientific Reports", "url": "https://doi.org/10.1038/s41598-022-27247-y", "type": "link"}]$json$::jsonb, $texto$### La cena

Las diez menos cuarto. La cena lleva una hora fría.

**Dani:** ¡Ya estoy! Perdona, perdona, el metro se ha…

**Álex:** ¿Otra vez tarde? De verdad, te da igual.

**Dani:** ¿Que me da igual? ¡Si llevo todo el día corriendo!

**Álex:** Pues cena tú. A mí se me ha quitado el hambre.

Ha durado menos de veinte segundos. Y nadie en esa cocina quería que acabara así. Pero ahí dentro ha pasado algo que no se ve. Vamos a volver atrás. Aquí. Justo aquí. Entre la puerta que se abre, y la primera palabra. Dura un instante. Y casi siempre decide lo que viene después. Esto es Inteligencia emocional en la práctica. Y esta primera clase trata solo de ese instante. Qué pasa dentro, por qué nos confunde, y cómo notarlo a tiempo.

### Qué es, y qué no

Empecemos por la palabra. En 1990, dos psicólogos, Peter Salovey y John Mayer, describieron la inteligencia emocional como algo muy concreto: percibir las emociones, las tuyas y las de los demás, distinguirlas, y usar esa información para pensar y para actuar. Cinco años después, un libro de Daniel Goleman la hizo famosa en todo el mundo. Y con la fama llegaron las promesas: que podía pesar tanto como el cociente intelectual, o más. El propio Mayer aclaró que su trabajo nunca dijo eso. Así que nada de superpoderes. Lo que sí sabemos es que se entrena. Al reunir cincuenta y ocho estudios, quienes recibieron formación mejoraron. De forma moderada. Pero mejoraron.

### El puente

Y se empieza por notar lo que sientes. Parece fácil. Hasta que cruzas un puente. Canadá, años setenta. Un puente colgante, estrecho, a setenta metros sobre el río. Se mueve con cada paso. Allí, una entrevistadora hace unas preguntas a los hombres que cruzan, y les deja su teléfono. De los dieciocho que lo aceptaron, la llamaron nueve. En otro puente, bajo y firme, llamaron dos de dieciséis. La explicación de los investigadores fue esta: el corazón iba deprisa por la altura, y algunos lo leyeron como atracción. Es un estudio famoso, pequeño, y muy discutido. Nadie les midió el pulso. Así que no lo tomes como una prueba. Tómalo como una pregunta. ¿Cuántas veces has sentido algo en el cuerpo, y le has puesto el nombre equivocado?

### Dentro del instante

Volvamos a la cocina. Esta vez, despacio. Primero llega la señal. Se encoge el estómago. Se aprieta la mandíbula. Sube el calor a la cara. El cuerpo ya está respondiendo, y Álex todavía no se ha dado cuenta. Después, la historia. La cabeza rellena lo que falta: «seguro que estaba tan a gusto por ahí». «Le da igual». Nadie ha dicho eso. Pero suena a verdad. Y al final, el impulso. Atacar. Callarse. Marcharse. Señal. Historia. Impulso. Van tan juntas que parecen una sola cosa. Y mientras lo parezcan, deciden por ti.

### Esconder no es calmar

Entonces, ¿me lo trago? Tampoco. En 1997, James Gross y Robert Levenson pusieron películas a ciento ochenta mujeres. Unas tristes, otras divertidas. A la mitad les pidieron que no se les notara nada. Por fuera, calma. Por dentro, su cuerpo se activó más. Es una tetera con la tapa sujeta. Parece tranquila. Hasta que salta.

### Ensanchar el instante

Quizá conoces esta frase: entre el estímulo y la respuesta hay un espacio. Suele llevar la firma de Viktor Frankl. Pero nadie la ha encontrado en sus libros. La hizo popular Stephen Covey, que la leyó en un libro, y no recordaba en cuál. No sabemos quién la escribió. Pero ese espacio se puede ensanchar. Con tres pasos. Notar. ¿Qué está pasando en mi cuerpo? Nombrar. ¿Qué siento, y qué historia me estoy contando? Y elegir. ¿Qué quiero que pase ahora? Si va demasiado rápido, suelta el aire despacio. No es magia: los ensayos encuentran que practicar la respiración baja un poco el estrés. Solo un poco. Pero siempre la llevas encima.

### Otra vez, distinto

Misma cocina. Misma hora. Mismo retraso.

**Dani:** ¡Ya estoy! Perdona, perdona, el metro se ha…

Notar: la mandíbula. Nombrar: esto es enfado. Y debajo, un poco de miedo a no importar. Elegir.

**Álex:** Hola. Oye, me he enfadado. Llevo una hora esperando, y ya me había contado que te daba igual.

**Dani:** No me da igual. Se me ha ido el día. Tenía que haberte avisado.

**Álex:** Sí. Con un mensaje me basta.

**Dani:** Hecho. ¿Cenamos?

Fíjate. El enfado sigue ahí. El retraso, también. Lo que ha cambiado es quién conduce. Y un límite importante. Esto sirve para una cena fría. Si en casa hay miedo, el problema no es cómo respiras. Pide ayuda.

### Practica conmigo

Ahora tú. Busca una escena reciente, pequeña, en la que respondieras demasiado rápido. Y párala justo antes. ¿Dónde lo notaste? La garganta, el pecho, el estómago, las manos. ¿Qué historia te contaste? Empieza así: «me dije que…» Y ahora, respira conmigo. Coge aire. Y suéltalo, muy despacio. Otra vez. Dentro. Y fuera. Si hubieras tenido un segundo más, ¿qué habrías elegido?

### Para llevarte

Para llevarte. Tu cuerpo suele avisar antes que tus palabras. La historia que te cuentas no es un hecho. Y esconder lo que sientes no lo apaga. Tu práctica de esta semana: tres veces, cuando notes la señal, abre Momentos, y apunta dónde la sientes y cómo la llamas. Nada más. Sin arreglar nada. En la próxima clase buscaremos las palabras. Porque «estoy mal» no es una emoción. Nos vemos allí.$texto$);

  INSERT INTO public.lessons (module_id, title, slug, description, content_type, transcript, duration_seconds,
    sort_order, xp_reward, is_free, is_published)
  VALUES (first_module, 'Tres señales esta semana', 'ie-tres-senales',
    'La práctica de la semana: notar la señal y ponerle nombre.', 'text',
    $md$## Tu práctica de esta semana

Tres veces, cuando notes la señal, abre Momentos. No hace falta que sea un enfado grande: vale un nudo pequeño.

### Cada vez, apunta dos cosas

- **¿Dónde la siento?** Garganta, pecho, estómago, manos, mandíbula.
- **¿Cómo la llamo?** Con la palabra que mejor encaje, aunque no sea perfecta.

### Y nada más

Sin arreglar nada. Esta semana solo entrenas el primer paso: darte cuenta.

### Si una vez tienes un segundo más

Suelta el aire despacio y pregúntate: «¿Qué historia me estoy contando?». La historia puede ser cierta. Pero todavía no es un hecho.

Esto sirve para roces de todos los días. Si en casa hay miedo, el problema no es cómo respiras: pide ayuda. En «Necesito ayuda» tienes por dónde empezar.$md$,
    300, 2, 50, false, false);

  INSERT INTO public.lessons (module_id, title, slug, description, content_type, duration_seconds,
    sort_order, xp_reward, is_free, is_published)
  VALUES (first_module, 'Comprueba lo que te llevas', 'ie-comprueba',
    'Tres preguntas para recuperar la clase de memoria.', 'quiz', 120, 3, 25, false, false)
  RETURNING id INTO lesson;
  INSERT INTO public.quizzes (lesson_id, title, description, passing_score, xp_reward)
  VALUES (lesson, 'Comprueba lo que te llevas', 'Responde sin volver al vídeo. Puedes repetirlo.', 60, 50)
  RETURNING id INTO quiz;
  FOR item IN SELECT value FROM jsonb_array_elements($json$[
    {"q":"En el puente alto, ¿cómo explicaron los investigadores las llamadas?","why":"El corazón iba deprisa por la altura y algunos lo leyeron como atracción. Es un estudio pequeño y discutido: nadie les midió el pulso.","o":["Confundieron la altura con atracción.","El puente les daba confianza.","Tenían más tiempo libre."]},
    {"q":"¿Qué tres cosas caben en el instante antes de responder?","why":"Primero la señal del cuerpo, después la historia que te cuentas y al final el impulso. Van tan juntas que parecen una sola.","o":["Señal, historia e impulso.","Causa, culpa y castigo.","Calma, silencio y olvido."]},
    {"q":"En el estudio de las películas, ¿qué pasó al esconder lo que sentían?","why":"Por fuera se notaba menos, pero el cuerpo se activó más. Esconder no es calmar.","o":["Su cuerpo se activó más.","Se calmaron antes.","No cambió nada."]}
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
    (first_module, '«Estoy mal» no es una emoción', 'ie-nombrar', 'Encontrar la palabra justa, y por qué ayuda.', 'video', 4, 50, false, false),
    (second_module, 'Bajar el volumen, no apagarlo', 'ie-regular', 'Regular sin esconder: qué funciona, cuándo y cuánto.', 'video', 1, 50, false, false),
    (second_module, 'Pedir sin exigir', 'ie-pedir', 'Pasar del reproche a una petición que se pueda responder.', 'video', 2, 50, false, false),
    (second_module, 'Volver después de una discusión', 'ie-reparar', 'Reparar: qué decir, cuándo y qué hacer si la otra persona no quiere.', 'video', 3, 50, false, false);
END $$;
COMMIT;
