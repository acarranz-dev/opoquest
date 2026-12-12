# CHECKLIST.md

Plan de construcción por fases. Marcar `[x]` al completar y commitear.

> **Plantilla genérica.** Sirve para cualquier proyecto. Al empezar uno nuevo:
> rellenar las fases con las funcionalidades reales acordadas con el usuario y
> borrar los corchetes de ejemplo. No añadir fases sin acordarlas antes.

## Fase 0 — Base del proyecto

- [x] Inicializar repositorio git (privado en GitHub: acarranz-dev/opoquest)
- [x] Crear `CLAUDE.md`, `MEMORY.md`, `CHECKLIST.md`
- [x] Copiar y ordenar el material de estudio en `material/` por unidades (+ `INDEX.md`)
- [ ] Confirmar con el usuario **qué hace** el producto (alcance)
- [x] Elegir las tecnologías con el usuario (explicadas en lenguaje llano) y
      anotarlas en `MEMORY.md` con su porqué
- [x] Crear la estructura inicial del proyecto (Next.js + Tailwind, portada)
- [x] `.gitignore` (excluye `material/` y `_PERSONAL/`); `.env.example` cuando haya claves
- [x] Verificar que el proyecto compila (`npm run build`)
- [x] Proyecto en Vercel enlazado (despliega solo con cada push a `main`)
- [ ] Probado por el usuario y aprobado

## Fase 1 — Ingesta del material

- [x] Base de datos Postgres (Neon) creada y conectada (local + Vercel): `opoquest-db`, Frankfurt, plan gratuito
- [x] Esquema inicial con Drizzle (`documents`, `chunks`)
- [x] Script de ingesta: recorre `material/`, PDF/DOCX/TXT/MD, texto por página/sección, hash, marca `needs_ocr` (cargado: 303 docs, 5.966 fragmentos, 49 sin texto, 0 errores; recarga sin cambios = 0 reprocesados)
- [x] Pantalla que lista documentos y deja ver sus fragmentos (`/material`, `/material/[id]`; compila, falta probar con datos)
- [x] Psicotècnics: sin OCR; ficha del test aptitudinal + banco propio de preguntas
- [x] Probado por el usuario y aprobado
- [x] Web protegida con contraseña (`APP_PASSWORD`)

## Fase 2 — Estructura de temas

- [x] Página `/configuracio`: enllaçar amb Claude (clau xifrada) + triar models
- [ ] Enlazar la clave real (cuenta del amigo en console.anthropic.com)
- [x] Esqueleto fijo del temario (`src/lib/syllabus.ts`): 4 bloques, 39 temas, 234 documentos enlazados (`npm run estructura -- --seed`)
- [x] Generador IA: resumen, subtemas y conceptos con fragmentos de origen (`npm run estructura -- --topic CODI | --all`, o botón en la web). Estimado: ~7,60 $ con Opus 5.5
- [x] Tema de prueba PE-T09 generado desde Claude Code (suscripción, sin coste de API): 8 subtemas, 47 conceptos
- [ ] Revisar PE-T09 en `/temari` y decidir si se generan los demás igual
- [x] Generar el resto de temas: PG-T00–T04 y PE-T01–T21 con estructura (contrastada con las preguntas de examen de cada tema)
- [ ] Estructura de ACTIC 1–8 y Psicotècnics 1, 2, 4 (pendiente; PSI-3 y PSI-5 son escaneados, a mano)
- [x] Pantalla `/temari` + editor por tema (editar, reordenar, añadir/borrar, marcar revisado; citas a la página del PDF)
- [ ] Probado por el usuario y aprobado

## Fase 3 — Ejercicios y tests (prioridad)

- [ ] Importar exámenes reales (01/20, 01/24) con sus plantillas, ligados a temas y conceptos
- [x] Generar preguntas tipo test por tema (4 opciones, explicación, fragmento y conceptos) desde `/tests/[id]`, por tandas de 10 que recorren el material del tema (`src/lib/exercises.ts`). Probado con PE-T09
- [ ] Otros tipos de ejercicio (completar, desarrollo, caso)
- [x] Botón "Aquesta pregunta està malament" (la pregunta no vuelve a salir)
- [ ] Filtro de calidad automático (segunda revisión de la IA)
- [x] Hacer tests por tema y guardar cada respuesta (acierto, tiempo, fecha) — `/tests`
- [ ] Tests por concepto y mezclados
- [ ] Probado por el usuario y aprobado

## Fase 4 — Conceptos y fallos recurrentes

- [ ] Nivel por concepto
- [x] Detección de fallos recurrentes por pregunta (fallada 2+ veces); los tests del tema repiten lo fallado (hasta 1/3 del test)
- [x] "Els meus errors" (`/errors`) + test "solo mis errores" (global y por tema)
- [ ] Refuerzo: más preguntas, más fáciles, con explicación; generación de nuevas desde los fallos
- [ ] Probado por el usuario y aprobado

## Fase 5 — Plan de estudio en el tiempo (adelantada, 2026-12-11)

- [x] Pantalla `/pla`: fecha de examen + horas/semana + días de estudio
- [x] Reparto con reglas (`src/lib/planner.ts`): peso por tamaño del material, último 20 % de días para repaso y simulacros
- [x] La IA (modelo "Generar contingut") decide orden y prioridad de los temas y escribe la estrategia (`src/lib/plan.ts`); sin clave, solo reglas
- [x] Vista "Avui" (temas y subtemas del día), calendario por semanas, marcar hecho
- [x] Ajustes: cambiar fecha/horas/días (mantiene lo hecho), "Reorganitzar des d'avui", plan nuevo
- [ ] Test diagnóstico (necesita las preguntas de la Fase 3)
- [ ] Ajustes finos: reordenar a mano, posponer un día, marcar tema como sabido
- [x] Modo local Windows + IA con suscripción (Claude Code) probado: plan con IA en 24 s
- [ ] Probar en el portátil del amigo
- [ ] Probado por el usuario y aprobado

## Fase 6 — Apuntes y profesor

- [ ] Apuntes por tema con citas, marcando lo externo
- [ ] Chat profesor por tema que recuerda los conceptos fallados
- [ ] Probado por el usuario y aprobado

## Fase 7 — Repasos, simulacros y panel

- [ ] Repasos espaciados (1, 3, 7, 14, 30 días) y estados de tema
- [ ] Simulacro semanal con formato real
- [ ] Informe semanal del profesor
- [ ] Panel de progreso
- [ ] Probado por el usuario y aprobado

## Deuda técnica conocida (no olvidar)

- [ ] **Seguridad**: validar todo lo que entra del usuario; no exponer claves (web ya con contraseña)
- [ ] **Copias / respaldo** de los datos, si el proyecto guarda datos
- [ ] **Pruebas**: definir una forma mínima de comprobar que nada se rompe
      (prompt de revisión externa en Factory: `docs/PROMPT_FACTORY.md`, pendiente de pasar)
- [ ] **Errores**: qué ve el usuario cuando algo falla (mensajes claros, no
      pantallas en blanco)
- [ ] [Otra deuda detectada durante el desarrollo]

## Fase final — Publicación

- [ ] Elegir dónde y cómo se publica (anotarlo en `MEMORY.md`)
- [ ] Publicar una primera versión
- [ ] Configurar las claves reales (APIs, base de datos…) en el entorno de
      producción, nunca en el código
- [ ] Probar el flujo completo ya publicado

## Estado de las sesiones

> En sesiones largas, añadir aquí un bloque por día para poder retomar el hilo.

### Estado 2026-12-11

- Hecho: web publicada en https://opoquest.vercel.app (repo privado acarranz-dev/opoquest + Vercel enlazado). Antes: esqueleto copiado; 396 archivos del material ordenados en `material/` (verificados idénticos al original) y papeles personales en `_PERSONAL/`.
- Siguiente paso: plan aprobado (`docs/ARQUITECTURA.md`). Empezar Fase 1: crear BD Neon y script de ingesta.
- Bloqueado por: falta enlazar la clave de API (de momento, la cuenta del usuario) en `/configuracio` para lanzar la generación de la Fase 2.

---

> **Cómo usar este archivo:**
> - Cada fase debe terminar con algo **que el usuario pueda probar y ver**.
> - Al completar una tarea, marcarla `[x]` en el mismo commit del cambio.
> - Si surge trabajo nuevo, añadirlo como tarea (o fase nueva) en vez de hacerlo
>   "de paso" sin dejar rastro.
> - Este archivo se actualiza **tras cada cambio**, no al final.
