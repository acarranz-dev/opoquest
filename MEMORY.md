# MEMORY.md

Memoria del proyecto: decisiones, contexto y particularidades técnicas que **no
se deducen del código**. Actualizar cuando se tome o cambie una decisión
relevante. Para el resumen de qué es y cómo trabajamos, ver `CLAUDE.md`. Para el
plan, `CHECKLIST.md`.

> **Plantilla genérica.** Sirve para cualquier proyecto. Rellenar los corchetes
> y borrar los ejemplos. Las secciones se mantienen aunque estén vacías: si una
> no aplica, poner "no aplica" y por qué.

## Dónde vive el proyecto

- **Carpeta:** `~/projects/opoquest/`
- **Repo:** `https://github.com/acarranz-dev/opoquest` (privado), rama **`main`**
- **Dónde está publicado:** https://opoquest.vercel.app — Vercel, proyecto `opoquest` (equipo andreucarranzagibert-4737's projects); despliega solo con cada push a `main`
- Sin commitear (recrear en cada máquina): `.env`, `node_modules/`, `.next/`,
  **`material/`** (PDFs, ~507 MB; original en `Escritorio/OPOS AGENT RURAL`) y
  **`_PERSONAL/`** (documentos personales).

## Contexto

- **Producto:** OpoQuest — app para estudiar la oposición de Agents Rurals de Catalunya, con un asistente que hace de profesor (chatbot, tests…). Detalle por definir.
- **Fecha inicio:** 2026-12-11.
- **Para quién es:** opositores a Agents Rurals de Catalunya (escala básica).
- **Qué NO es:** [límites del proyecto, para no crecer sin control].

## Visión funcional

- [Funcionalidad clave y cómo debe comportarse]
- [Funcionalidad clave y cómo debe comportarse]

## Tecnologías elegidas

> Rellenar en la Fase 0, cuando se decida el stack con el usuario. Anotar
> también el **porqué** de cada elección.

| Pieza | Tecnología | Por qué | Estado |
|-------|-----------|---------|--------|
| Interfaz (lo que se ve) | Next.js 16 + React 19 + Tailwind 4 (TypeScript) | Es lo que usa el usuario en sus otras webs y encaja directo con Vercel | montado (portada) |
| Lógica / servidor | Next.js (rutas de servidor) | Mismo proyecto, sin servidor aparte | por montar |
| Base de datos | Postgres (Neon vía Vercel) + Drizzle ORM — recurso `opoquest-db`, Frankfurt, plan gratuito | La ingesta corre en local y la app en Vercel: las dos necesitan la misma BD | montado |
| APIs externas | Claude API (`@anthropic-ai/sdk`), pago por uso en console.anthropic.com. Clave enlazada desde `/configuracio` (cifrada en la BD); modelos elegibles allí | Una suscripción de claude.ai no sirve para la API; los planes Max/Team traen créditos de API enlazables a la consola | montado (falta clave) |
| Dónde se publica | Vercel enlazado a GitHub | Despliegue automático en cada push | montado |

> ⚠️ Antes de escribir código, **confirmar estas elecciones con el usuario** y
> explicarle en lenguaje llano qué implica cada una.

## Cómo se arranca y se prueba

> Comandos exactos, para no redescubrirlos cada sesión. El servidor de
> desarrollo **lo arranca siempre el usuario a mano**.

- Instalar dependencias: `npm install`
- Variables: `npx vercel env pull .env.local` (trae `DATABASE_URL`); plantilla en `.env.example`
- Crear/actualizar tablas: `npm run db:push` · Cargar material: `npm run ingest` (`-- --dry-run` para probar sin BD)
- Arrancar en local: `npm run dev` → se ve en `http://localhost:3000`
- Probar que nada se ha roto: `npm run lint && npm run build`

## Decisiones tomadas

> Formato de cada entrada: fecha, decisión y **el porqué**. Las decisiones
> anuladas no se borran: se marcan como ANULADAS con la fecha del cambio, para
> que quede el rastro de por qué se cambió de rumbo.

- **2026-12-11** — Se usa el esqueleto propio (CLAUDE/MEMORY/CHECKLIST) y no OpenSpec. Motivo: OpenSpec duplica lo que ya cubre la plantilla y añade papeleo para un proyecto de una persona.
- **2026-12-11** — El material de estudio (copiado de `Escritorio/OPOS AGENT RURAL`, que se conserva como original) se ordena en `material/` por unidades de estudio: `00_CONVOCATORIA`, `01_TEMARI` (guía oficial completa, parte general, parte específica, ACTIC, psicotècnics), `02_EXAMENS`, `03_DERIVATS`, `_DUPLICATS`. Índice en `material/INDEX.md`; reparto archivo a archivo en `scripts/plan_organitzacio.json`. Motivo: que la futura app pueda leer el material por unidad.
- **2026-12-11** — Cada tema se divide en `oficial/` (extracto de la guía oficial), `apunts/` (academia) y `presentacions/` (diapositivas/resúmenes). Los duplicados exactos se apartan a `_DUPLICATS/`, no se borran.
- **2026-12-11** — Vercel: el conector MCP de Vercel da 403 al crear/listar proyectos; se usa la CLI (`npx vercel`), que sí tiene sesión. `vercel link` crea `.env.local` con un token OIDC (ignorado por git).
- **2026-12-11** — Stack: Next.js 16 + Tailwind 4, publicado en Vercel desde un repo privado de GitHub. Motivo: mismo stack que los otros proyectos del usuario.
- **2026-12-11** — Textos de la web en catalán (provisional, pendiente de confirmar). Motivo: el temario y el examen son en catalán.
- **2026-12-11** — Plan técnico aprobado: ver `docs/ARQUITECTURA.md` (ingesta → estructura revisada por el usuario → apuntes → ejercicios con filtro de calidad → tests → profesor → adaptativo). Motivo: especificación del usuario.
- **2026-12-11** — Un solo usuario de momento, sin login; las tablas ya llevan `user_id`. Motivo: decisión del usuario.
- **2026-12-11** — La ingesta es un script local (el material no sale del ordenador; solo el texto va a la BD). Motivo: 507 MB de PDFs, no caben ni deben ir a Vercel.
- **2026-12-11** — El profesor usa el material completo del tema como contexto (con citas y caché), sin búsqueda vectorial al principio. Motivo: más simple y fiable; un tema cabe en el contexto.
- **2026-12-11** — No se hace OCR de los psicotècnics escaneados (decisión del usuario). En su lugar: ficha de estructura del test aptitudinal (`material/01_TEMARI/PSICOTECNICS/00_ORIENTACIONS/estructura_test_aptitudinal.md`) y banco propio de 29 preguntas con solución (`material/03_DERIVATS/psicotecnics_propis/banc_psicotecnics.md`). Motivo: no existe modelo oficial gratuito; el material comercial no se puede copiar.
- **2026-12-11** — Modelo de progreso del alumno aprobado (ver `docs/ARQUITECTURA.md` → "Cómo avanza el alumno"): motor de reglas decide el día a día, la IA enseña; estados de tema con repasos a 1/3/7/14/30 días; seguimiento por concepto; plan atado a fecha de examen. Prioridades del usuario: generar tests y ejercicios, repartir el temario en el tiempo, retener conceptos y fallos recurrentes. **El alumno siempre puede ajustar** lo que propone la app. Las fases se reordenan para poner los ejercicios primero.
- **2026-12-11** — Toda la web va protegida con contraseña (HTTP Basic Auth en `src/proxy.ts`; usuario `APP_USER` y contraseña `APP_PASSWORD`, elegidos por el usuario, en Vercel production+preview y en `.env.local`). Si falta en producción, la web devuelve 503 (falla cerrada). Motivo: `/material` muestra el texto de apuntes con derechos de autor y la web era pública.
- **2026-12-11** — La IA se paga por API (consola de Anthropic), no con la suscripción de claude.ai (no está permitido usarla en apps). La cuenta la crea un amigo del usuario; la clave se pega en `/configuracio` ("Enllaçar amb Claude"), se valida (acceso a modelos + petición mínima a Haiku) y se guarda cifrada con AES-256-GCM (`APP_ENCRYPTION_KEY`) en la tabla `settings`. Motivo: que se pueda enlazar desde la web sin dar a la app permisos sobre Vercel.
- **2026-12-11** — Modelos por defecto: contenido `claude-opus-5-5`, profesor `claude-haiku-5-5` (mezcla calidad/coste); cambiables en `/configuracio`. Estimación: ~15–20 $ una vez + 1–3 $/mes.
- **2026-12-11** — Estructura del temario: el esqueleto (bloques, temas y qué documentos forman cada uno) es fijo en `src/lib/syllabus.ts`; la IA solo propone título, resumen, subtemas y conceptos a partir de la guía oficial del tema (si hay varias versiones, la más nueva). Motivo: que una mala pasada de la IA no desordene los temas. ACTIC se agrupa por "Tema N" de los manuales; Psicotècnics por aptitud.
- **2026-12-11** — De momento se usa la cuenta de Anthropic del usuario ("simularem amb el meu compte"); más adelante, la del amigo.
- **2026-12-11** — Mientras no haya clave de API, la estructura de cada tema la genera Claude Code con la suscripción del usuario: `npm run estructura -- --dump CODI fitxer` saca el material, se escribe la propuesta en JSON y se carga con `--import CODI fitxer.json`. Mismo formato que la IA de la web.
- **2026-12-11** — Plan de estudio (Fase 5) adelantado a los tests, a petición del usuario ("primero pondrá cuándo es el examen y debe preparar un plan de estudio"). Reparto de días con **reglas** (`src/lib/planner.ts`, gratis y fiable) y la **IA** decide orden + prioridad (alta/normal/baixa) de cada tema y escribe la estrategia (`src/lib/plan.ts`). Tablas `study_plans` (solo se guarda el último) y `plan_sessions`. Sin clave de API el plan se hace solo con reglas.
- **2026-12-11** — Los documentos personales (`Papers`) van a `_PERSONAL/`, fuera del material: nunca en la app ni en git.
- **2026-12-12** — El alumno pide que **su copia local (Windows) sea la principal** y que Claude haga de tutor: se construyen aquí los tests por tema, los fallos recurrentes y (después) el chat tutor. Aún sin commit/push.
- **2026-12-12** — Tests: preguntas tipo test de 4 opciones generadas por la IA por tandas de 10 (`src/lib/exercises.ts`), sin esperar a la estructura de conceptos (se etiquetan con conceptos si existen). Cada tanda lee ~40.000 caracteres del material, empezando por el primer fragmento que aún no tiene preguntas, para recorrer todo el tema. Tablas `exercises` y `attempts`. **Fallo recurrente** = pregunta fallada 2+ veces y fallada la última vez; un error sale de la lista al acertarlo. Un test de tema incluye hasta 1/3 de preguntas falladas, luego nuevas, luego las respondidas hace más tiempo. Motivo: pedido del usuario; simple y probable.

## Gotchas / particularidades técnicas

> Cosas que costaron descubrir y que no se deducen del código: límites de
> servicios externos, comportamientos raros, errores ya resueltos y cómo,
> workarounds y su razón de existir. Si algo hizo perder una hora, va aquí para
> no perderla dos veces.

- ⚠️ La guía oficial completa (`01_TEMARI/00_GUIA_OFICIAL_COMPLETA`, 608 pág.) es la fuente principal del temario. Algunos temas tienen versión más nueva: Específica T02 (2025) y General T03 (2026); conviven en `oficial/`.
- ⚠️ En `.vercelignore` las rutas sin `/` delante afectan a cualquier carpeta con ese nombre: `material/` excluía también `src/app/material/` (404 en producción). Usar `/material/`.
- ⚠️ Cambiar una variable en Vercel: `vercel env update NOMBRE entorno` (`env rm` pide confirmación humana). Los cambios solo se aplican tras un nuevo despliegue.
- ⚠️ PSI-3 (memòria) y PSI-5 (administrativa) no tienen texto (escaneados): la IA no los puede estructurar; se rellenan a mano en `/temari`.
- ⚠️ Al editar el temario se conservan los ids de subtemas y conceptos (las preguntas futuras se enlazan a conceptos): no reemplazar en bloque.
- ⚠️ Si se pierde o cambia `APP_ENCRYPTION_KEY`, la clave de Claude guardada deja de poder descifrarse: hay que volver a enlazarla.
- ⚠️ En Next 16 `middleware.ts` se llama `proxy.ts` (función `proxy`).
- ⚠️ Next 16.5 viene con `cacheComponents` activado: toda página que lea la BD necesita un `<Suspense>` o un `loading.tsx` encima, o el build falla ("blocking-prerender-dynamic"). Leer `node_modules/next/dist/docs/` antes de usar APIs de Next.
- ⚠️ 49 PDFs no tienen texto extraíble (marcados `needs_ocr`): casi todos psicotècnics (memoria, administratives, raonament), más `T06/apunts/Tema 6 PROTECCIÓ DELS ANIMALS 2.pdf` y una hoja de mates. Quedan para la fase de OCR.
- ⚠️ El material cargado son ~6,7 millones de caracteres (≈1,8 M tokens) en 5.966 fragmentos: útil para estimar costes de IA.
- ⚠️ `vercel integration add neon` sobrescribe `.env.local` con muchas variables (incluidas claves AWS de Neon): `.env*` está en `.gitignore`, no se sube nunca.
- ⚠️ La ingesta tarda ~2 min contra la BD (~75 s en seco) en procesar todo; si un archivo no cambia (mismo sha256) no se reprocesa.
- ⚠️ Los exámenes de la convocatoria 02/09 son de **agent major** (otra categoría), no de escala básica.
- ⚠️ `material/` pesa ~507 MB de PDFs: no debe ir a git (añadir a `.gitignore` cuando se inicialice el repo).
- ⚠️ `OpoQuest.bat` solo recompila si cambia el commit (`git pull`): con cambios locales sin commit hay que hacer `npm run build` a mano (con `OPOQUEST_LOCAL=1`) con la app cerrada.
- ⚠️ PGlite admite un solo proceso: no abrir `dades/db` (scripts, migraciones) mientras la app está abierta.
- ⚠️ Si se carga `temari.json.gz` sobre una BD con temas, hay que vaciar antes los temas; eso borra en cascada las preguntas y respuestas (`exercises`, `attempts`): exportarlas antes.

## Deuda conocida

> Cosas que se dejaron a medias o simplificadas a propósito, y por qué.

- ⚠️ [Qué falta y por qué se pospuso]

## Pendiente de decidir (preguntar al usuario)

- ¿Idioma de la web: catalán o castellano?
- Si el amigo coge plan Max (créditos de API incluidos) o paga la API directamente.
- **2026-12-11** — Cambio: el amigo usa la app **en su portátil Windows (modo local)** con su **suscripción Pro** vía Claude Code (`claude -p`), no API. `OPOQUEST_LOCAL=1` → BD PGlite en `dades/db`, sin contraseña, IA por `src/lib/claude-cli.ts`. Arranque: `OpoQuest.bat`. Temario: `npm run local:export` → `dades/temari.json.gz` (nunca a git) que carga `npm run local:setup`. Al cambiar el esquema: `npx drizzle-kit generate` (migraciones en `drizzle/`). Guía: `docs/INSTALAR_WINDOWS.md`. La web de Vercel sigue igual.
