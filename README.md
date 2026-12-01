# YOU FEST · Entradas

Sistema gratis de entradas con QR para YOU FEST: se vende, se manda el QR por WhatsApp y en la puerta se escanea con el celular. Cada QR sirve **una sola vez**.

- **Sin usuarios ni contraseñas.** Cada celular se habilita una sola vez abriendo un link secreto.
  - **Link de organizadores:** vender, ver la lista y lo recaudado, anular entradas, buscar gente y dar ingreso a mano.
  - **Link de porteros:** solo escanear QR. No ven la lista, ni la plata, ni pueden dejar entrar a nadie a mano.
- **Cupo de 250 entradas** (se cambia en `config.js`).
- **Funciona sin señal:** si se corta internet en la puerta, sigue validando con la lista guardada en el celular y sube los ingresos cuando vuelve la conexión.
- **Hosting gratis** en GitHub Pages. Los datos se guardan en Firebase, también gratis.

> **Estado:** ya está todo configurado. Proyecto de Firebase `youfest-entradas` y página en **https://barbyfatuu.github.io/youfest-entradas/**. Los pasos 1 a 4 de abajo quedan como referencia, por si alguna vez hay que rehacerlo. Las claves de los links **no** están en este repo (es público): las tienen guardadas los organizadores.

---

## Qué hay en esta carpeta

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | La página. |
| `app.js` | Lógica de venta, puerta y lista. |
| `backend.js` | La conexión con Firebase. |
| `config.js` | **Lo único que tenés que editar:** los datos de tu proyecto de Firebase y el cupo. |
| `firestore.rules` | Reglas de seguridad de la base de datos (se copian en Firebase). |
| `sw.js` | Guarda la página en el celular para que abra sin señal. |
| `manifest.webmanifest`, `icon.svg` | Para poder agregarla a la pantalla de inicio como si fuera una app. |

---

## Paso 1 · Crear el proyecto de Firebase (una sola vez, ~10 min)

Hacelo desde una computadora, con la cuenta de Google de alguno de los organizadores.

1. Entrá a **https://console.firebase.google.com** → **Crear un proyecto** (*Create a project*).
   Nombre: `youfest-entradas`. Google Analytics: **no hace falta**, desactivalo.
2. **Activar el acceso anónimo** (es lo que evita que haya que loguearse):
   menú **Compilación → Authentication** (*Build → Authentication*) → **Comenzar** → pestaña **Método de acceso** (*Sign-in method*) → **Anónimo** (*Anonymous*) → **Habilitar** → **Guardar**.
3. **Crear la base de datos:**
   **Compilación → Firestore Database** → **Crear base de datos** → ubicación **`southamerica-east1 (São Paulo)`** (la más cercana a Buenos Aires) → **modo de producción** → **Crear**.
4. **Pegar las reglas de seguridad:**
   en Firestore, pestaña **Reglas** (*Rules*) → borrá todo lo que hay → pegá **todo** el contenido de `firestore.rules` → **Publicar**.
5. **Registrar la app web y copiar la configuración:**
   ⚙️ (arriba a la izquierda) → **Configuración del proyecto** → abajo, en **Tus apps**, tocá el ícono **`</>`** (Web) → apodo `youfest` → **no** tildes "Firebase Hosting" → **Registrar app**.
   Te muestra un bloque `const firebaseConfig = { apiKey: "...", ... }`. Copiá esos valores en **`config.js`**, reemplazando cada `PEGAR_ACA`.

> Los datos de `config.js` **no son secretos**: está bien que queden públicos en GitHub. Lo que protege los datos son las reglas del punto 4 y las claves de los links (paso 4 de esta guía).

---

## Paso 2 · Subir los archivos a GitHub (~5 min)

1. Creá una cuenta en **https://github.com** si no tienen.
2. Arriba a la derecha **+ → New repository**.
   Nombre: `youfest-entradas` · **Public** (GitHub Pages es gratis solo para repos públicos; no pasa nada porque en el código no hay datos de nadie) · **Create repository**.
3. En la página del repo vacío tocá **"uploading an existing file"**, arrastrá **todos los archivos de esta carpeta** (con `config.js` ya editado) y tocá **Commit changes**.

¿Preferís la terminal? Desde esta carpeta:

```bash
git init
git add .
git commit -m "Sistema de entradas YOU FEST"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/youfest-entradas.git
git push -u origin main
```

---

## Paso 3 · Publicar con GitHub Pages (~2 min)

1. En el repo: **Settings → Pages**.
2. **Source:** *Deploy from a branch* · **Branch:** `main` y carpeta `/ (root)` → **Save**.
3. Esperá 1 o 2 minutos y recargá: arriba aparece la dirección, del estilo
   **`https://TU_USUARIO.github.io/youfest-entradas/`**
4. En Firebase: **Authentication → Configuración** (*Settings*) → **Dominios autorizados** (*Authorized domains*) → **Agregar dominio** → `TU_USUARIO.github.io`.

---

## Paso 4 · Link de organizadores (una sola vez)

La clave de organizadores se crea a mano en Firebase, y **solo** ahí:

1. Inventá una clave larga: 28 letras y números al azar, sin símbolos. Por ejemplo, generala con un gestor de contraseñas.
2. Firebase → **Firestore Database → Datos** → **Iniciar colección** → ID **`adminKeys`** → ID del documento: **la clave** → un campo cualquiera (ej. `activa` = `si`) → **Guardar**.
3. El link es `https://TU_USUARIO.github.io/youfest-entradas/#admin-LA_CLAVE`. **No lo compartan con nadie más** y no lo suban a GitHub.

**Cambiar el link de organizadores** (si creen que se filtró): creen una clave nueva como arriba, abran el link nuevo en cada celular de ustedes y **después** borren el documento de la clave vieja en `adminKeys`. Todos los celulares que usaban la vieja quedan afuera.

## Paso 5 · Habilitar los celulares

- **Organizadores:** abran el link de organizadores **una vez** en cada celular que vaya a vender. Queda habilitado y la clave desaparece de la barra de direcciones. Después alcanza con entrar a la dirección normal o al ícono.
- **Porteros:** los links se crean en la pestaña **Accesos** (ver abajo). Mándenles el link y que lo abran **una vez antes de la fiesta, con internet**.
- **Ícono en la pantalla de inicio** (recomendado): en iPhone, Safari → Compartir → *Agregar a inicio*. En Android, Chrome → ⋮ → *Agregar a la pantalla principal*.

---

## Cómo se usa

**Vender** (organizadores): cargan nombre, usuario de la web, DNI, WhatsApp, cómo pagó y el monto, y se genera la entrada con su QR. Después:

- **Enviar imagen:** abre WhatsApp (u otra app) con la imagen lista para mandar. En las computadoras la descarga.
- **Abrir chat de WhatsApp:** abre el chat con el número cargado y un mensaje con el código.

Con transferencia, no deja generar el QR hasta que confirmen que la plata ya está acreditada. No alcanza con una captura del comprobante, porque se pueden falsificar.

**Puerta:** tocan **Escanear QR**, apuntan la cámara al código y aparece el resultado en pantalla completa:

| Pantalla | Significa |
| --- | --- |
| 🟩 **ADELANTE** | Entrada válida. Queda marcada como usada. |
| 🟥 **YA INGRESÓ** | Ese QR ya se usó (muestra la hora). No pasa. |
| 🟥 **NO VÁLIDA** | No es una entrada de YOU FEST. |
| 🟧 **ANULADA** | La organización la anuló. |
| 🟧 **NO ENCONTRADA** | Sin señal y la entrada no estaba en la lista descargada (por ejemplo, la vendieron durante el corte). Que la revise un organizador. |

Si la cámara en vivo no funciona en algún celular, la página abre la cámara para sacar una foto del QR.

**Lista** (organizadores): buscador, anular entradas (libera el cupo), deshacer un ingreso marcado por error y **Descargar lista (CSV)** para abrir en Excel o Google Sheets.

**Accesos** (organizadores):

- **Crear link nuevo:** genera un link de porteros y lo copia. Le pueden poner un nombre, por ejemplo "Puerta principal".
- **Desactivar:** corta ese link. Los celulares que lo usaban dejan de escanear al instante. La próxima vez que abran la página con internet, se borra la lista de entradas que tenían guardada.
- **Bloquear a todos los porteros:** desactiva todos los links juntos. **Úsenlo cuando termine la fiesta.** Para la próxima, creen un link nuevo.

---

## Antes de la fiesta (checklist)

- [ ] **Prueba completa:** vendan una entrada de prueba, mándenla a otro celular, escanéenla con el celular de un portero (tiene que dar ADELANTE y, la segunda vez, YA INGRESÓ).
- [ ] **Prueba sin señal:** con el celular del portero en modo avión, escaneen otra entrada de prueba. Después saquen el modo avión y fíjense que aparezca como "Entró" en la Lista.
- [ ] **Borrar las pruebas antes de vender en serio:** en Firestore, borren las colecciones `tickets`, `checkins` y `meta`. **No borren** `adminKeys`, `doorKeys` ni `sessions`.
- [ ] El día de la fiesta, cada portero abre la página **con internet antes de que abran las puertas**. Abajo del botón tiene que decir "…sigue validando con las N entradas descargadas a las HH:MM".
- [ ] Bajen el CSV como último respaldo.
- [ ] Si hay mala señal, mejor **un solo celular** escaneando. Sin internet, cada celular solo ve sus propios escaneos.
- [ ] **Después de la fiesta:** Accesos → **Bloquear a todos los porteros**.

---

## Cambiar cosas

- **Cupo:** editá `CUPO` en `config.js` y subilo de nuevo a GitHub. El contador real está en Firestore, en `meta/cupo` (campo `count`).
- **Actualizar la página:** editá el archivo en GitHub (lápiz ✏️ → *Commit changes*). Los celulares toman la versión nueva la próxima vez que la abran con internet. Si cambiás `sw.js`, subí también el número de `CACHE` (por ejemplo, `youfest-v2`).

---

## Límites y seguridad

- **Gratis:** el plan gratuito de Firebase (Spark) permite 50.000 lecturas y 20.000 escrituras por día. Una fiesta de 250 personas usa una fracción mínima.
- **Quién puede hacer qué:** lo controlan las reglas de Firestore, no solo la página. Un portero no puede crear, ver en pantalla ni anular entradas, y nadie puede marcar dos veces el mismo QR.
- **Si alguien encuentra este repositorio o la página:** no puede ver entradas, ingresos ni links. El código es público, pero no contiene claves ni datos de nadie. Sin un link válido, Firebase rechaza cualquier lectura o escritura, y la página solo muestra "Acceso privado".
- **Un portero bloqueado:** no puede leer ni marcar nada desde el momento en que se desactiva su link. Si en ese momento tiene el celular sin señal, la lista guardada se borra cuando vuelve a abrir la página con internet.
- **Lo que el sistema no puede impedir:** que un portero deje pasar a alguien sin escanear. Eso depende de la gente que pongan en la puerta.
- **Sin señal y con varios porteros:** si alguien comparte una captura de su QR y entran por dos puertas distintas mientras no hay internet, pasan los dos. Cuando vuelve la conexión, la página avisa con el nombre de la persona.

## Problemas comunes

| Problema | Solución |
| --- | --- |
| "Falta configurar Firebase" | `config.js` todavía tiene `PEGAR_ACA`. Pegá los datos (Paso 1.5) y volvé a subirlo. |
| "No se pudo conectar" | Revisá internet y que el acceso **Anónimo** esté habilitado (Paso 1.2). |
| "Link inválido o desactivado" | Ese link fue desactivado o está mal copiado (distingue mayúsculas). Creen uno nuevo en Accesos. |
| "Acceso desactivado" | Ese celular usaba un link que se desactivó. Para volver a habilitarlo, abrí un link nuevo. |
| No se dibuja el QR / no lee | La primera vez la página necesita internet para bajar el lector. Abrila con señal. |
| La cámara no abre | Dale permiso de cámara al navegador. En iPhone, usá Safari. |
| Cambié algo y no se ve | Cerrá y abrí la página con internet. Si no aparece, en el navegador borrá los datos del sitio y volvé a abrir el link correspondiente. |
