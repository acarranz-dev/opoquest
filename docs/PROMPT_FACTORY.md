# Prompt para revisar OpoQuest en Factory (Droid)

Copiar todo el bloque y pegarlo en Factory. Devuelve un informe de bugs; las
correcciones se revisan después con Claude Code.

```
Eres un revisor de código y tester. Proyecto: OpoQuest (repo acarranz-dev/opoquest, rama main).

## Qué es
App web para estudiar la oposición de Agents Rurals de Catalunya (escala básica).
Stack: Next.js 16 (App Router, cacheComponents activado) + React 19 + Tailwind 4 + TypeScript,
Drizzle ORM sobre Postgres (Neon) en la web, o PGlite en modo local (OPOQUEST_LOCAL=1).
La IA es Claude: por la API (@anthropic-ai/sdk) o por la CLI `claude -p` en modo local.
La interfaz está en catalán. El código y los comentarios, en inglés.

Pantallas: /material, /temari (estructura de temas editable), /pla (plan de estudio),
/tests (tests por tema), /errors (fallos recurrentes), /configuracio (clave de Claude y modelos).

Antes de empezar, lee CLAUDE.md, MEMORY.md (decisiones y «gotchas»), CHECKLIST.md,
docs/ARQUITECTURA.md y AGENTS.md. En Next 16, middleware.ts se llama proxy.ts. Antes de usar
cualquier API de Next, mira node_modules/next/dist/docs/.

## Qué NO tienes
- La carpeta material/ (PDFs, fuera de git), los archivos .env ni dades/. No pidas claves ni las inventes.
- Sin clave de Claude no se puede generar contenido con IA: simula o marca esas partes como «no probable».

## Tarea
1. `npm install`, `npm run lint` y `npm run build`. Informa de cualquier error con su salida literal.
2. Revisa el código buscando bugs reales, sobre todo en:
   - src/lib/exercises.ts (generación de preguntas y selección del test: hasta 1/3 de falladas,
     luego nuevas, luego las respondidas hace más tiempo)
   - la lógica de «fallo recurrente»: pregunta fallada 2+ veces y fallada la última vez;
     sale de la lista al acertarla
   - src/lib/planner.ts y src/lib/plan.ts (reparto de días; el último 20 % es para repaso)
   - src/proxy.ts (Basic Auth: tiene que fallar cerrado con 503 si falta la contraseña en producción)
   - cifrado de la clave (AES-256-GCM con APP_ENCRYPTION_KEY) y validación de lo que entra del usuario
   - páginas que leen la BD sin <Suspense> ni loading.tsx (con cacheComponents rompen el build)
3. Si puedes, levanta la app en modo local con PGlite y una BD vacía. Comprueba que cada pantalla
   carga sin pantalla en blanco y que los estados vacíos muestran un mensaje claro.
4. Si hace falta, escribe tests mínimos para planner.ts y para la selección de preguntas.

## Reglas
- NO hagas commit, push ni PR. NO cambies MEMORY.md, CHECKLIST.md ni CLAUDE.md.
- No cambies decisiones de diseño. Si crees que una está mal, explícalo en el informe.
- No toques .env ni subas secretos.

## Entrega
Un informe en castellano y en lenguaje llano (el dueño no es programador) con:
1. Resultado de lint, build y tests.
2. Bugs encontrados, del más grave al menos grave: archivo:línea, qué pasa, cómo reproducirlo
   y la corrección propuesta (en diff, sin aplicarla).
3. Lo que no se pudo probar y por qué.
```
