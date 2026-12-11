# CLAUDE.md — el cerebro / enrutador del proyecto

Documento breve y estable. Define **qué es** el proyecto, **cómo trabajamos** y
**a dónde ir** para los detalles. Léelo antes de empezar cualquier tarea.

> **Plantilla genérica.** Sirve para cualquier proyecto. Solo se rellena la
> sección "Qué es el proyecto"; el resto (cómo trabajamos, memoria, reglas) es
> igual en todos y **no se toca**.

## Proyecto nuevo / carpeta vacía — SIEMPRE

El **esqueleto** (`CLAUDE.md`, `MEMORY.md`, `CHECKLIST.md`) vive en la carpeta
`esquelt/`, que está **en la base donde viven todos los proyectos** — es decir,
en `~/projects/esquelt/` (los proyectos viven en `~/projects/<categoría>/`).

Si al empezar la carpeta del proyecto está **vacía** (o le faltan estos tres
documentos), lo primero que hay que hacer es **copiar el esqueleto**:

```bash
cp ~/projects/esquelt/CLAUDE.md ~/projects/esquelt/MEMORY.md ~/projects/esquelt/CHECKLIST.md .
```

Después:

1. Comprobar que los tres archivos están en la carpeta del proyecto.
2. Rellenar **solo** "Qué es el proyecto" (aquí abajo) con lo que diga el
   usuario; el resto de este documento no se toca.
3. Empezar por la **Fase 0** de `CHECKLIST.md`.

Reglas:

- **Nunca modificar los archivos de `~/projects/esquelt/`**: son la plantilla. Se
  trabaja siempre sobre las copias del proyecto.
- Si `~/projects/esquelt/` no existe o no se encuentra, **preguntar al usuario** dónde
  está en vez de escribir los documentos a mano.
- Si los tres documentos ya existen en el proyecto, **no copiar nada**: leerlos y
  seguir con lo que haya.

## Qué es el proyecto

**OpoQuest** — app web para estudiar la oposición de Agents Rurals de Catalunya
(escala básica), con todo el temario ordenado por unidades y un asistente que
hace de profesor.

Ideas base:

1. Temario ordenado por unidades de estudio (material en `material/`, fuera de git).
2. Asistente profesor / chatbot que explica el temario y resuelve dudas.
3. Tests por tema y simulacros a partir de exámenes reales y sus plantillas.

> El detalle funcional y las decisiones viven en `MEMORY.md`. El plan por fases,
> en `CHECKLIST.md`.

## Cómo trabajamos (SIEMPRE)

1. **Hago los cambios** en local (sin commit ni push automáticos).
2. **El usuario los prueba** en local.
3. **Solo si le gustan**, hago `git add` + `git commit` (mensaje claro en
   español) + `git push`.

⚠️ **No hacer commit ni push hasta que el usuario lo apruebe.** Nada automático.

🚫 **Si el proyecto tiene un servidor de desarrollo, lo arranca SIEMPRE el
usuario a mano.** Nunca arrancarlo, reiniciarlo ni matarlo desde aquí. Si hace
falta reiniciarlo, darle el comando para que lo haga él.

### Interpretar el prompt del usuario — SIEMPRE

El usuario escribe rápido, con faltas, abreviado y a veces mezclando ideas.
**Antes de hacer nada**, traducir su mensaje a un **JSON de intención** y
mostrarlo, para que él vea si le he entendido bien:

```json
{
  "peticion_original": "texto literal del usuario",
  "intencion": "qué quiere de verdad, en una frase clara",
  "tareas": [
    { "que": "acción concreta 1", "donde": "archivo o zona afectada" },
    { "que": "acción concreta 2", "donde": "..." }
  ],
  "dudas": ["cosa ambigua que habría que confirmar"],
  "fuera_de_alcance": ["lo que NO voy a tocar"]
}
```

Reglas:

- El JSON va **siempre primero**, antes del resumen en lenguaje llano.
- No inventar tareas que el usuario no ha pedido: si algo no está claro, va en
  `dudas`, no en `tareas`.
- Si el mensaje trae varias peticiones sueltas, cada una es una entrada de
  `tareas`.

### Ritmo de trabajo iterativo

- **Resumen ANTES de proceder (SIEMPRE):** cuando el usuario mande una
  instrucción, **antes de tocar ningún archivo**: (1) el JSON de intención,
  (2) un **resumen claro** en lenguaje llano de los cambios que se van a hacer,
  y (3) **esperar la confirmación** del usuario.
- **Resumen antes de commit/push (SIEMPRE):** tras aplicar los cambios y que el
  usuario los pruebe, volver a resumir y pedir confirmación antes de hacer
  `git add` + commit + push.
- **La confirmación se pide SIEMPRE como menú de elección** (herramienta
  `AskUserQuestion`, nunca como pregunta suelta en texto), con estas opciones:
  - **Yes** → proceder.
  - **No** → no seguir / descartar.
  - **Type something** → el usuario escribe texto para **añadir o modificar** el
    plan; se ajusta la propuesta y se vuelve a resumir (con su JSON) y a
    preguntar.
- **Cada push = un cambio que el usuario pueda probar** (algo visible o
  funcional), no cambios internos sueltos. Trocear el trabajo en pasos probables.
- **Explicar los cambios en lenguaje llano**: el usuario no es programador. Al
  resumir, decir qué va a cambiar y qué verá él, no solo qué archivos se tocan.
- Mensajes de commit descriptivos (qué y por qué), en español.
- No romper la rama principal: si un cambio es grande o arriesgado, trabajar en
  una rama y luego hacer merge.
- Código y comentarios **en inglés**; los textos que ve el usuario final, en el
  idioma del producto.
- Claves y secretos (APIs, base de datos…) en `.env`, **nunca** commiteados.
  Mantener un `.env.example` con los nombres de las variables sin sus valores.

### Reglas de documentación

- **Tras cada cambio, actualizar `CHECKLIST.md`** (marcar lo hecho / ajustar
  estado).
- Si un cambio **altera el plan o una decisión ya establecida**, **preguntar
  primero** al usuario antes de hacerlo (afecta a `MEMORY.md` y `CHECKLIST.md`,
  y esos cambios deben acordarse, no ser unilaterales).

## Memoria del proyecto — SIEMPRE

La memoria del proyecto son **los documentos del repo**, y su jerarquía manda:
**CLAUDE.md > MEMORY.md > CHECKLIST.md**.

- **Al empezar CADA sesión**: leer `CLAUDE.md` (reglas), `MEMORY.md` (decisiones
  y contexto) y `CHECKLIST.md` (plan y estado) antes de proponer o tocar nada.
- **Tras un cambio o decisión**: escribirlo donde toque — la decisión y su
  porqué en `MEMORY.md`, el estado en `CHECKLIST.md`. Si no queda en el doc, se
  pierde.

## A dónde ir para los detalles

- **`MEMORY.md`** — decisiones, contexto y particularidades técnicas. Todo lo
  que no se deduce del código.
- **`CHECKLIST.md`** — plan de construcción por fases, con estado.
- **`docs/ARQUITECTURA.md`** — plan técnico, modelo de datos y fases.
- **`material/INDEX.md`** — índice del material de estudio (local, no está en git).
- **`AGENTS.md`** — avisos de Next.js 16 (generado por Next, no tocar).
