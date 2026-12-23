# Rediseño UI/UX Mitra — propuesta pantalla por pantalla

Estado: fase 1 (propuesta) + fase 2 (aplicación, ver "Qué se aplicó").
Principio rector: **menos cromo, más contenido**. Cada pantalla tiene una sola acción
dominante, jerarquía tipográfica clara y color usado con intención (verde bosque = tinta y
estructura, oro = progreso y acción, marfil = lienzo).

## Referencias y qué se toma de cada una

| Referencia | Qué se toma | Dónde se aplica |
|---|---|---|
| **Linear** | Navegación densa pero silenciosa, estados activos sutiles (no bloques de color), atajos | Sidebar |
| **MasterClass / Apple TV+** | Escenario oscuro para el vídeo, texto editorial debajo, nada compite con la imagen | Visor de clases |
| **Coursera / Udemy (reproductor)** | Temario lateral colapsable, módulo actual abierto, progreso por módulo | Temario del visor |
| **Skool** | Comunidad pegada a la clase, no en otra pantalla | Pestañas bajo el vídeo |
| **Headspace / Calm** | Espacio en blanco, radios generosos, un solo CTA por vista | Hoy, Academia |
| **Stripe Dashboard** | Hairlines de 1px en vez de sombras pesadas, microcopy sobrio | Tarjetas y paneles |
| **Notion** | Tabs subrayadas en lugar de "pills" | Pestañas del visor |

### Fuentes consultadas (22-12-2026)

La tabla anterior se escribió de memoria. Esto es lo contrastado después con una búsqueda:

- **Headspace**, [Behind the Design (Apple)](https://developer.apple.com/news/?id=fkfnhq8u), leído completo: pasaron de
  cuatro pestañas temáticas a una pantalla "Today" y un "Explore" con todo el catálogo. Respalda Hoy + Explorar y
  quitar de Hoy los accesos que repiten el menú.
- **Linear**, [How we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui) y
  [Behind the latest design refresh](https://linear.app/now/behind-the-latest-design-refresh), solo resumen del
  buscador: la navegación retrocede y la tarea queda en foco.
- **Contenido bajo el vídeo**, [comunidad de Gainsight](https://communities.gainsight.com/ideas/improve-ux-for-multi-content-lessons-that-start-with-a-video-29961):
  hay alumnos que creen que la clase es solo vídeo. Respalda limitar su altura para que asome el título.
- **Sin confirmar**: no se encontró material oficial sobre los reproductores de MasterClass, Coursera, Udemy
  ni Calm. Sus filas son criterio de diseño, no hallazgos.

## Sistema (se mantiene la paleta, se endurece su uso)

- **Tokens nuevos**: `forest` (tinta/estructura, antes `#193f38` repetido en +30 archivos),
  `forest-soft`, `stage` (fondo del escenario de vídeo), `hairline` (borde de 1px cálido).
- **Superficies**: una sola elevación (hairline + sombra casi imperceptible). Se acabaron las
  tarjetas dentro de tarjetas.
- **Radios**: 12 (controles) · 20 (tarjetas) · 28 (escenario). Nada intermedio.
- **Movimiento**: 150–200 ms, `ease-out`, solo `opacity/transform`; `prefers-reduced-motion` ya respetado.
- **Tipografía**: Fraunces solo en títulos de página/clase; todo lo demás Jakarta, con micro-etiquetas
  en mayúsculas solo para metadatos.

## Pantallas

### 1. Visor de clases (rediseño completo) — prioridad máxima
```
┌──────────────────────────────────────────────────────────────┐
│ ‹  Curso · Módulo 2                      ◔ 4/12   Temario ▸ │  barra 52px, sin borde pesado
├──────────────────────────────────────────────┬───────────────┤
│  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │ TEMARIO       │
│  ▓▓▓▓▓▓▓  ESCENARIO OSCURO (vídeo)  ▓▓▓▓▓▓▓▓ │ ◔ 33%         │
│  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │ ▾ 1 Raíces    │
├──────────────────────────────────────────────┤   ✓ Clase 1   │
│ MÓDULO 2 · SER                               │   ✓ Clase 2   │
│ Título de la clase (serif)                   │ ▸ 2 Cuerpo    │
│ 12 min · +30 XP        [‹ Anterior][Siguiente ›]            │
│ ─────────────────────────────────────────    │               │
│ Resumen · Comunidad 4 · Asistente · Recursos │               │
└──────────────────────────────────────────────┴───────────────┘
```
- Vídeo sobre **escenario oscuro** a todo el ancho; el contenido deja de competir con él.
- **Modo enfoque**: el temario se pliega (botón en la barra) y el vídeo gana ancho.
- Título y acciones **junto al vídeo** (anterior / completar / siguiente) — adiós a la barra fija
  inferior en escritorio; en móvil se conserva, más baja y translúcida.
- Pestañas **subrayadas** (Resumen · Comunidad · Asistente · Recursos). "Sobre esta clase" deja de ser
  una tarjeta suelta y pasa a ser Resumen.
- Temario: acordeón por módulo, módulo actual abierto, contador `2/5` por módulo, fila actual con
  marca dorada lateral (no un bloque dorado macizo), candado discreto.
- Cabecera: migas "Curso › Módulo", anillo de progreso numérico en lugar de barra + texto.

### 2. Detalle de formación
- Cabecera con **una** acción (Retomar/Continuar) y progreso en una línea.
- Temario con la misma gramática que el visor (numeración, estados, candado) → coherencia.
- Fuera hex sueltos; todo con tokens.

### 3. Academia (biblioteca)
- Rejilla de portadas más limpia: título + progreso fino, metadatos al hover.
- "Continuar" arriba y único; filtros como chips discretos. *(propuesta; ver pendientes)*

### 4. Hoy (dashboard)
- Un bloque héroe "Tu siguiente paso" (retomar clase o práctica del día), debajo racha/rueda en tira.
- Reducir de N tarjetas iguales a 1 principal + 3 secundarias. *(propuesta; ver pendientes)*

### 5. Navegación
- **Sidebar escritorio**: estado activo = fondo marfil + marca dorada de 2px + tinta bosque
  (en lugar de bloque verde macizo); sin tagline; utilidades (buscar, mensajes, avisos) en una fila de
  iconos; tarjeta de nivel más compacta.
- **Móvil**: dock con estado activo ligero (icono dorado + etiqueta bosque), sin pastilla verde;
  top-bar sin borde.

### 6. Comunidad / Diario / Mi mapa / Rueda (aplicado en la ronda 4)
- **Diario**: editor a la izquierda como pieza principal; calendario e historial en columna derecha con rejilla explícita (antes dependía de la colocación automática de CSS grid); navegador de fecha serif; historial en filas ligeras y filtros en píldoras.
- **Comunidad**: cabecera sin banner verde, tipografía editorial, una acción primaria.
- **Mi mapa**: tarjetas neutras con filas en lugar de tarjetas dentro de tarjetas; solo "Mi evolución" mantiene fondo oscuro.
- **Rueda**: cabecera sin bloque de color; controles con hairline.
- Mentoría sigue sin cambios estructurales.

## Qué se aplicó en esta ronda
1. Tokens (`forest`, `stage`, `hairline`) y utilidades en `globals.css`.
2. Visor de clases rediseñado (layout, escenario, pestañas, temario, modo enfoque).
3. Detalle de formación tokenizado y afinado.
4. Sidebar y dock móvil con nuevo estado activo.
5. Academia (héroe "Retomar" con portada, tarjetas con hairline, filtros subrayados) y Hoy (accesos neutros con icono, mismas superficies).

## Pendientes recomendados (siguiente ronda)
- (Hecho) Academia y Hoy aplicados en la segunda ronda.
- Sustituir los `#193f38`/`#dee5da` restantes (≈30 archivos) por tokens.
- Medir con usuarios reales el modo enfoque antes de hacerlo por defecto.

## Segunda pasada: estructura (22-12-2026)

Problema común: todo se mostraba a la vez y con el mismo peso.

- **Diario**: tres vistas (Mi día, Momentos, Historial). Las anclas `#momentos`, `#patrones` y `#today-editor` siguen funcionando.
- **Comunidad**: conversaciones en el centro y círculos en columna lateral (fila deslizable en móvil). El editor ocupa una línea hasta que se usa.
- **Mi mapa**: la rueda real de la persona abre la pantalla; debajo, cuatro exploraciones; la carta natal queda como opcional.
- **Rueda**: quien vuelve ve primero su evolución y su paso semanal. Al valorar, tira de ocho áreas y puntuación en una fila.
- **Mentoría**: reserva, cómo trabajamos, solicitudes. El asistente se despliega solo si hace falta.
- **Hoy**: el curso en marcha sube a la primera pantalla y desaparecen los accesos que repetían el menú.
- **Academia, portada**: clase en marcha a gran formato, después cursos y al final prácticas. Buscador y filtros
  aparecen con más de seis cursos.
- **Academia, ficha de curso**: cabecera inmersiva con el mismo fondo que el visor; temario y descripción en dos columnas.

## Tercera pasada: la rueda primero, menos texto y administración (23-12-2026)

- **Rueda de la vida**: si ya hay una rueda, es lo primero que se ve, también en móvil; las áreas, el paso y los
  cambios van debajo. Sin rueda se enseña un ejemplo y «Crea tu primera rueda en dos minutos». Valorar es un modo aparte.
- **Días de práctica al mes** (sustituye a la racha): cuentan los días distintos en que se practicó, sin exigir que sean
  seguidos, así que saltarse uno no borra nada (`lib/practice-days.ts`, `components/ui/practice-month.tsx`). Suman clases,
  diario, rueda, Círculos, momentos, ensayos, autoconocimiento y retos intentados; elegir una intención, no. Si una lectura
  falla no se muestra cifra. La insignia de siete días cuenta desde el principio y no se pierde. `profiles.streak_days`
  se sigue calculando en la base, pero ya no se enseña.
- **Vídeos por herramienta**: tarjeta con fotograma, duración y título en vez de un enlace de texto
  (`components/video/why-video.tsx`). El reproductor no cambia.
- **Hoy**: tras la primera pantalla quedan tres bloques: el camino de hoy (tres pasos), la semana y lo que se está cuidando.
- **Progreso**: gráficas propias, sin librería, con etiquetas directas y texto para lector de pantalla.
- **Perfiles**: misma cabecera en el propio y el público; «Resumen» es la pestaña inicial.
- **Administración**: el resumen empieza por «Pendiente de ti». Cabeceras, pestañas, estados vacíos y gráficas
  compartidos en `components/admin/{page-header,empty,charts}.tsx`.
- **Portadas sin imagen**: ilustración de fieltro sobre un fondo claro, estable por curso.

## El día cambia a medianoche de cada persona (23-12-2026)

- **Regla**: diario, reto, rutina, semana, mes y días de práctica usan la fecha local. Todo sale de `lib/local-day.ts`
  (fechas `AAAA-MM-DD` e instantes, probado en 11 zonas durante un año con sus cambios de hora). No uses
  `toISOString().slice(0, 10)` para saber qué día es: usa `getToday()` y `getZone()` de `lib/zone.ts`.
- **De dónde sale la zona**: el navegador la guarda en la cookie `mitra-zone`. En la primera visita se usa la de la conexión
  y, si falta, Europe/Madrid. No se guarda en el perfil.
- **Cruzar la medianoche**: la página pasa sola al día nuevo en menos de un minuto. Si hay una entrada a medias, espera; se
  puede guardar en su día hasta las 3:00.
- **Base**: `migrations/20261223150000_local_days.sql`. Acepta solo fechas que son hoy en algún lugar del mundo y premia
  cada fecha una vez, así que cambiar de zona no suma XP. Sin ella la web funciona, pero en España no se puede elegir
  reto ni recibir los XP del diario entre las 0:00 y la 1:00 (2:00 en verano).
- **Siguen igual a propósito**: el tema semanal de los Círculos (común a todos, en UTC), el aviso de la frase diaria, la
  agenda de mentoría (hora de quien la ofrece), los informes de administración (Madrid) y `profiles.streak_days`.

## Entrar, crear cuenta e icono (23-12-2026)

- **Una sola pantalla de alta**: la portada abría un panel propio que se había quedado atrás respecto a `/register`. Ahora
  sus botones llevan a `/register`. Las cinco pantallas de acceso comparten `components/auth/{auth-layout,auth-field,auth-notice}.tsx`.
- **Alta**: nombre, email y contraseña. Se quitó «Repite la contraseña»: se puede ver lo escrito y recuperarla.
- **Errores**: siempre en español y desde `lib/auth-errors.ts`. No enseñes `error.message` de Supabase.
- **Email ya registrado**: con la confirmación activada, Supabase responde como si fuera nuevo y no envía correo.
  `isExistingAccount` lo detecta.
- **Enlaces de confirmación**: solo abren sesión en el navegador donde se hizo el alta. En otro navegador, y siempre en los
  reenviados, confirman la cuenta y llevan a `/login?confirmado=1`. La pantalla de espera permite entrar sin volver a escribir nada.
- **Portada con sesión**: `app/_landing/signup-link.tsx` mira si existe la cookie de sesión y cambia los botones a «Ir a mi
  espacio». Es solo visual: el acceso lo decide el middleware.
- **Cookies**: el aviso no sale en las pantallas de acceso, porque en el móvil tapaba el botón.
- **Icono**: `node scripts/build-icons.mjs`. Si cambia el dibujo, sube `ICONS` en `app/manifest.ts`; los de `app/` llevan
  huella automática. La app instalada abre `/dashboard`.
- **Campos de texto**: un único aro de foco, pegado al borde, en toda la plataforma.
