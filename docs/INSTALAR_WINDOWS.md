# OpoQuest en tu portátil (Windows)

OpoQuest funciona **en tu ordenador**. Tu plan, tu progreso y el temario se guardan en tu PC, en la carpeta `OpoQuest\dades`. La IA usa **tu suscripción de Claude** (plan Pro), así que no hay que pagar nada aparte.

Se hace **una sola vez** y lleva unos 20 minutos.

---

## 1. Cuenta de Claude

1. Entra en **https://claude.ai** y créate una cuenta.
2. Contrata el **plan Pro**.

## 2. Instalar los programas (solo la primera vez)

1. **Node.js**: descárgalo de https://nodejs.org (botón **LTS**) e instálalo con todas las opciones por defecto.
2. **Git**: descárgalo de https://git-scm.com/download/win e instálalo con todas las opciones por defecto.
3. **Claude Code**:
   1. Abre el menú Inicio, escribe **PowerShell** y ábrelo.
   2. Pega esto y pulsa Enter:
      ```
      irm https://claude.ai/install.ps1 | iex
      ```
   3. Cierra PowerShell y vuelve a abrirlo.
   4. Escribe `claude` y pulsa Enter.
   5. Elige **«Claude account with subscription»** y entra con tu cuenta en el navegador.
   6. Cuando ponga que ya está, cierra PowerShell.

## 3. Descargar OpoQuest

**Opción A (recomendada, se actualiza sola).** Te habrán dado acceso al proyecto en GitHub.

1. Abre PowerShell y pega:
   ```
   cd $HOME\Documents
   git clone https://github.com/acarranz-dev/opoquest.git OpoQuest
   ```
2. Si te pide iniciar sesión en GitHub, hazlo.

**Opción B.** Te han pasado la carpeta `OpoQuest` en un ZIP: descomprímela en **Documentos**.

## 4. El temario

Te pasarán un archivo llamado **`temari.json.gz`** (por USB o Drive).

1. Crea una carpeta **`dades`** dentro de `Documentos\OpoQuest`.
2. Pon el archivo dentro.

Queda así: `Documentos\OpoQuest\dades\temari.json.gz`.

> Este archivo lleva el texto de los apuntes: es solo para ti, no lo compartas.

## 5. Arrancar

1. Abre la carpeta `Documentos\OpoQuest` y haz **doble clic en `OpoQuest.bat`**.
   - La primera vez tarda unos minutos porque instala y prepara todo.
   - Después se abre sola en el navegador: **http://localhost:3000**.
   - **No cierres la ventana negra** mientras estudias. Para salir, ciérrala.
2. La primera vez te pedirá **enlazar Claude**. Pulsa **«Comprovar i enllaçar»**.
3. Ve a **El meu pla d'estudi**:
   1. Pon la **fecha del examen**, las **horas por semana** y los **días** que estudias.
   2. Deja marcada la casilla de la IA.
   3. Pulsa **«Crear el meu pla»**. Tarda menos de un minuto.

Truco: haz clic derecho en `OpoQuest.bat` → *Enviar a* → *Escritorio (crear acceso directo)*.

## Si algo falla

- **«Falta Node.js»**: repite el paso 2.1 y vuelve a abrir OpoQuest.
- **«Claude Code no està instal·lat»** o **«no té la sessió iniciada»**: repite el paso 2.3.
- **«Has arribat al límit d'ús»**: el plan Pro tiene un límite que se renueva cada pocas horas. Espera y vuelve a probar.
- **Cualquier otro error**: haz una foto de la ventana negra y envíala.

## Copia de seguridad

Todo lo tuyo está en `Documentos\OpoQuest\dades`. Si copias esa carpeta, tienes una copia de seguridad de todo.
