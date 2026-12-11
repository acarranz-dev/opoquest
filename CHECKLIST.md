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

## Fase 1 — [Funcionalidad principal]

> Una fase = un bloque de valor que el usuario pueda probar y ver funcionando.

- [ ] [Tarea]
- [ ] [Tarea]
- [ ] Probado por el usuario y aprobado

## Fase 2 — [Funcionalidad principal]

- [ ] [Tarea]
- [ ] [Tarea]
- [ ] Probado por el usuario y aprobado

> Duplicar el bloque de fase tantas veces como haga falta (Fase 3, 4, 5…).
> Cada fase nueva se acuerda con el usuario antes de añadirla.

## Deuda técnica conocida (no olvidar)

- [ ] **Seguridad**: validar todo lo que entra del usuario; no exponer claves
- [ ] **Copias / respaldo** de los datos, si el proyecto guarda datos
- [ ] **Pruebas**: definir una forma mínima de comprobar que nada se rompe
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

- Hecho: esqueleto copiado; 396 archivos del material ordenados en `material/` (verificados idénticos al original) y papeles personales en `_PERSONAL/`.
- Siguiente paso: que el usuario pruebe la portada publicada; después definir la Fase 1 (asistente profesor, chatbot, tests).
- Bloqueado por: decisión del usuario sobre el alcance de la app.

---

> **Cómo usar este archivo:**
> - Cada fase debe terminar con algo **que el usuario pueda probar y ver**.
> - Al completar una tarea, marcarla `[x]` en el mismo commit del cambio.
> - Si surge trabajo nuevo, añadirlo como tarea (o fase nueva) en vez de hacerlo
>   "de paso" sin dejar rastro.
> - Este archivo se actualiza **tras cada cambio**, no al final.
