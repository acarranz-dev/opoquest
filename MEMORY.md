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
- **Dónde está publicado:** Vercel, proyecto `opoquest` (equipo andreucarranzagibert-4737's projects); despliega solo con cada push a `main`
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
| Base de datos | [por decidir / no hace falta] | | por decidir |
| APIs externas | [por decidir / ninguna] | | por decidir |
| Dónde se publica | Vercel enlazado a GitHub | Despliegue automático en cada push | montado |

> ⚠️ Antes de escribir código, **confirmar estas elecciones con el usuario** y
> explicarle en lenguaje llano qué implica cada una.

## Cómo se arranca y se prueba

> Comandos exactos, para no redescubrirlos cada sesión. El servidor de
> desarrollo **lo arranca siempre el usuario a mano**.

- Instalar dependencias: `npm install`
- Arrancar en local: `npm run dev` → se ve en `http://localhost:3000`
- Probar que nada se ha roto: `npm run lint && npm run build`

## Decisiones tomadas

> Formato de cada entrada: fecha, decisión y **el porqué**. Las decisiones
> anuladas no se borran: se marcan como ANULADAS con la fecha del cambio, para
> que quede el rastro de por qué se cambió de rumbo.

- **2026-12-11** — Se usa el esqueleto propio (CLAUDE/MEMORY/CHECKLIST) y no OpenSpec. Motivo: OpenSpec duplica lo que ya cubre la plantilla y añade papeleo para un proyecto de una persona.
- **2026-12-11** — El material de estudio (copiado de `Escritorio/OPOS AGENT RURAL`, que se conserva como original) se ordena en `material/` por unidades de estudio: `00_CONVOCATORIA`, `01_TEMARI` (guía oficial completa, parte general, parte específica, ACTIC, psicotècnics), `02_EXAMENS`, `03_DERIVATS`, `_DUPLICATS`. Índice en `material/INDEX.md`; reparto archivo a archivo en `scripts/plan_organitzacio.json`. Motivo: que la futura app pueda leer el material por unidad.
- **2026-12-11** — Cada tema se divide en `oficial/` (extracto de la guía oficial), `apunts/` (academia) y `presentacions/` (diapositivas/resúmenes). Los duplicados exactos se apartan a `_DUPLICATS/`, no se borran.
- **2026-12-11** — Stack: Next.js 16 + Tailwind 4, publicado en Vercel desde un repo privado de GitHub. Motivo: mismo stack que los otros proyectos del usuario.
- **2026-12-11** — Textos de la web en catalán (provisional, pendiente de confirmar). Motivo: el temario y el examen son en catalán.
- **2026-12-11** — Los documentos personales (`Papers`) van a `_PERSONAL/`, fuera del material: nunca en la app ni en git.

## Gotchas / particularidades técnicas

> Cosas que costaron descubrir y que no se deducen del código: límites de
> servicios externos, comportamientos raros, errores ya resueltos y cómo,
> workarounds y su razón de existir. Si algo hizo perder una hora, va aquí para
> no perderla dos veces.

- ⚠️ La guía oficial completa (`01_TEMARI/00_GUIA_OFICIAL_COMPLETA`, 608 pág.) es la fuente principal del temario. Algunos temas tienen versión más nueva: Específica T02 (2025) y General T03 (2026); conviven en `oficial/`.
- ⚠️ Los exámenes de la convocatoria 02/09 son de **agent major** (otra categoría), no de escala básica.
- ⚠️ `material/` pesa ~507 MB de PDFs: no debe ir a git (añadir a `.gitignore` cuando se inicialice el repo).

## Deuda conocida

> Cosas que se dejaron a medias o simplificadas a propósito, y por qué.

- ⚠️ [Qué falta y por qué se pospuso]

## Pendiente de decidir (preguntar al usuario)

- ¿Idioma de la web: catalán o castellano?
- Qué hace exactamente la app (asistente profesor, chatbot, tests…) y con qué tecnologías.
