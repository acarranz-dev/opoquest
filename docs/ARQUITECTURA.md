# Arquitectura de OpoQuest

Plan técnico aprobado el 2026-12-11. Las decisiones y su porqué viven en
`MEMORY.md`; el estado de cada fase, en `CHECKLIST.md`.

## Qué hace la app

1. **Ingesta**: recorre una carpeta raíz configurable (`material/` por defecto)
   y todas sus subcarpetas. Acepta PDF, DOCX, TXT y Markdown. Guarda referencia
   al original, extrae el texto y registra de qué archivo y qué página/sección
   sale cada fragmento. OCR preparado (no activo) para escaneos.
2. **Estructura de temas**: la IA propone materias → temas → subtemas, cada uno
   con título, resumen, conceptos clave y documentos de origen. El usuario la
   **revisa y corrige** antes de generar nada más.
3. **Apuntes y ejercicios** por tema, basados solo en el temario. Lo que se
   complemente con conocimiento externo se marca. Cada ejercicio guarda
   respuesta, explicación, fragmentos que lo justifican y conceptos.
4. **Profesor (chatbot)** ligado a un tema, con citas al material. Si el
   temario no cubre algo, lo dice y da una respuesta marcada como externa.
   Recuerda los conceptos que el usuario falla.
5. **Registro de resultados**: cada respuesta con tema, pregunta, opción, acierto,
   tiempo y fecha. Estadísticas por tema y por concepto.
6. **Cuestionarios adaptativos**: más preguntas (y más fáciles, con explicación)
   de lo que se falla; repaso espaciado y mezclado de lo dominado.
7. **Panel personal**: dominados, débiles, próximos repasos.

## Cómo avanza el alumno

Aprobado el 2026-12-11. **Prioridades del usuario:** (1) generación de tests y
ejercicios, (2) reparto del temario en el tiempo, (3) retener conceptos y fallos
recurrentes. **Regla de oro: el alumno siempre puede ajustar** lo que propone la app.

### Principio

Un **motor con reglas** (determinista, sin coste) decide qué toca cada día, qué se
repasa y cuándo un tema está dominado. **La IA enseña**: genera apuntes y
ejercicios, explica fallos, hace de profesor y escribe un informe semanal.

### 1. Punto de partida

- El alumno indica **fecha de examen** y **horas por semana**.
- **Test diagnóstico**: 2–3 preguntas por tema, de exámenes reales (01/20, 01/24)
  → nivel inicial por tema.

### 2. Reparto del temario en el tiempo

- La app reparte los temas hasta la fecha del examen, dejando las últimas
  semanas para repaso general y simulacros.
- Peso de cada tema = tamaño del tema + peso en el examen + debilidad detectada.
- Si el alumno se atrasa o adelanta, el plan se recalcula y se le avisa.
- **Ajustable**: cambiar fecha u horas, reordenar temas, fijar un tema para hoy,
  saltar o posponer un día, marcar un tema como ya sabido o "quiero repasarlo".

### 3. Estados de cada tema

```
Sense començar → Estudiant → Après → Dominat
                               ↘ A reforçar (si falla en los repasos)
```

1. **Estudiar**: apuntes del tema con citas al PDF.
2. **Comprobar**: mini-test de 5–8 preguntas. ≥70 % → *Après*. Si no, se muestran
   los conceptos fallados con su explicación y acceso al profesor.
3. **Repasar**: el tema vuelve a los 1, 3, 7, 14 y 30 días. Todos superados →
   *Dominat* (solo mantenimiento esporádico). Fallo → vuelve al intervalo corto y
   pasa a *A reforçar*.
- El alumno puede cambiar el estado a mano (p. ej. "ya lo sé" o "repasarlo").

### 4. Conceptos y fallos recurrentes

- Cada pregunta está etiquetada con uno o varios conceptos. El nivel se guarda
  **por concepto** (aciertos recientes ponderados) además de por tema.
- **Fallo recurrente** = un concepto fallado 2+ veces en sus últimos intentos.
  Entonces: más preguntas de ese concepto, de dificultad más baja, con una
  explicación intercalada; cuando se acierta seguido, vuelve la dificultad normal.
- Lista visible "**Els meus errors**": conceptos con fallos recurrentes, la
  pregunta que se falló, la respuesta elegida y la explicación con su cita.
- Si se agotan las preguntas de un concepto débil, la IA genera nuevas a partir
  de los fallos (siempre desde el temario y pasando el filtro de calidad).

### 5. Tests y ejercicios (prioridad 1)

- Tipos: test tipo oposición (4 opciones), completar, desarrollo corto y caso
  práctico. Cada uno con respuesta, explicación, fragmento que lo justifica,
  conceptos y dificultad (1–3).
- Origen: exámenes reales importados + generados por la IA por tema.
- Filtro de calidad antes de publicar: una sola respuesta correcta, sin
  ambigüedad, justificada en el fragmento citado, sin conocimiento externo.
- El alumno puede **reportar una pregunta** (mal planteada o respuesta dudosa):
  queda retirada y se revisa.
- Tests a demanda: por tema, por concepto, "solo mis errores", mezclado o
  simulacro completo (80 preguntas con tiempo).

### 6. Sesión diaria "Avui"

En el tiempo disponible del día: ~50 % tema nuevo o en curso, ~30 % repasos que
tocan, ~20 % conceptos débiles, más un bloque fijo de psicotècnics (~10 min).
Proporciones ajustables por el alumno.

### 7. Cada semana

- **Simulacro** con formato real.
- **Informe del profesor (IA)**: dominado, débil, ritmo frente al plan y
  ajustes recomendados (el alumno decide si los aplica).

### 8. Panel

Mapa de temas con su estado, % de acierto por tema y concepto, errores
recurrentes, evolución de los simulacros y próximos repasos.

## Piezas

```
material/  ──(1) ingesta: script local──►  Postgres
                                            │
                         (2) estructura IA ─┤◄── revisión del usuario (app)
                         (3) apuntes + ejercicios IA + filtro de calidad
                                            │
                           Next.js en Vercel ◄── usuario
                           ├─ apuntes con citas
                           ├─ profesor por tema (Claude API)
                           ├─ tests adaptativos
                           └─ panel de progreso
```

| Pieza | Tecnología | Nota |
|---|---|---|
| Web + servidor | Next.js 16 (App Router) + Tailwind 4, TypeScript | Ya montado |
| Base de datos | Postgres (Neon, vía Vercel) + Drizzle ORM | Accesible desde local (ingesta) y desde Vercel (app) |
| Ingesta | Script Node/TypeScript que se ejecuta **en local** | El material (~507 MB) no sale del ordenador; solo el texto va a la BD |
| IA | Claude API con el SDK oficial `@anthropic-ai/sdk` | Modelo configurable por variable de entorno |
| Login | Ninguno de momento (un solo usuario) | El modelo de datos ya lleva `user_id` para añadirlo después |

### Ingesta

- PDF: texto por página. DOCX: texto por sección (títulos). TXT/MD: por sección
  (títulos Markdown) o por bloques.
- Cada fragmento (`chunk`) guarda documento, página o sección, orden y texto.
- Se calcula un hash por archivo: si no cambia, no se reprocesa; los duplicados
  exactos se detectan solos.
- Un PDF sin texto extraíble se marca `needs_ocr`. El OCR se hará más adelante
  (Claude lee PDFs escaneados como imagen) sin cambiar el modelo de datos.
- Se excluyen `_DUPLICATS/` y cualquier cosa fuera de la carpeta raíz.

### IA en tiempo de ejecución

- Dos papeles, cada uno con su variable de entorno:
  - `AI_MODEL_CONTENT`: dividir temas, generar apuntes/ejercicios, filtro de calidad.
  - `AI_MODEL_TUTOR`: el profesor (chat).
- Recomendación: `claude-opus-5-5` en los dos. Alternativa barata para el chat:
  `claude-haiku-5-5`. **Pendiente de decisión del usuario.**
- El profesor recibe el material completo del tema como documentos con citas
  activadas (cabe en el contexto de 1M tokens) y en caché, así que cada mensaje
  solo paga el material a precio de caché. No hace falta búsqueda vectorial al
  principio.
- La generación masiva puede ir por la API de lotes (mitad de precio).
- Las preguntas generadas pasan una segunda revisión de la IA (ambigüedad,
  respuesta correcta única, justificación en el fragmento citado) antes de
  publicarse.

## Modelo de datos

| Tabla | Campos clave |
|---|---|
| `documents` | id, path (relativo a la raíz), kind (pdf/docx/txt/md), sha256, bytes, pages, status (ok/needs_ocr/error), ingested_at |
| `chunks` | id, document_id, page / section, ordinal, text, char_count |
| `subjects` | id, title, ordinal |
| `topics` | id, subject_id, parent_id (subtemas), title, summary, ordinal, status (proposed/reviewed) |
| `topic_sources` | topic_id, document_id / chunk_id |
| `concepts` | id, topic_id, name, description |
| `notes` | id, topic_id, markdown, has_external_content, generated_with, created_at |
| `exercises` | id, topic_id, type (test/desarrollo/caso/completar), statement, options, answer, explanation, difficulty, source_chunk_ids, quality_status, origin (generated/real_exam) |
| `exercise_concepts` | exercise_id, concept_id |
| `users` | id, name, exam_date, hours_per_week, session_mix (un solo usuario de momento) |
| `attempts` | id, user_id, exercise_id, topic_id, chosen, correct, time_ms, created_at |
| `concept_mastery` | user_id, concept_id, mastery, recent_fails, last_seen, next_review |
| `topic_progress` | user_id, topic_id, state (sense_començar/estudiant/apres/dominat/a_reforcar), review_step, next_review, manual_override |
| `study_plan` | user_id, date, topic_id, kind (nou/repas/reforç/psico/simulacre), minutes, done |
| `exercise_reports` | user_id, exercise_id, reason, created_at |
| `chat_threads` / `chat_messages` | por usuario y tema; mensajes con citas |

## Fases

Cada fase acaba con algo que se pueda probar.

1. **Ingesta** — BD + script de ingesta + pantalla de documentos y fragmentos. ✅
2. **Estructura de temas** — propuesta de la IA (temas, subtemas, conceptos) + pantalla de revisión/corrección.
3. **Ejercicios y tests** — importar exámenes reales + generación por tema con filtro de calidad + hacer tests y guardar cada respuesta por concepto.
4. **Conceptos y errores** — nivel por concepto, fallos recurrentes, "Els meus errors", tests de refuerzo.
5. **Plan en el tiempo** — fecha de examen, diagnóstico, reparto del temario, pantalla "Avui", ajustes del alumno.
6. **Apuntes + profesor** — apuntes con citas y chat por tema.
7. **Repasos espaciados, simulacros, informe semanal y panel**.
