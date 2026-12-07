# Verificador de migraciones · web

Versión web del detector, para que los compañeros revisen una migración sin
instalar nada. Se pega la ficha del personaje y el análisis se hace **en el
navegador**. Lo único que se envía al servidor es el nombre interno, el nombre
externo, la clase y las fechas de tres logros (Nivel 10, Nivel 80 y ¡Arre!),
para no registrar dos veces la misma ficha y avisar de posibles duplicados.

**Publicada en:** <https://migrationsentinel.vercel.app/> (principal) y
<https://kevinmoth.github.io/MigrationSentinel/> (respaldo estático).

Cada push a `main` publica esta carpeta en los dos sitios: Vercel mediante el
proyecto conectado al repositorio, y GitHub Pages mediante
`.github/workflows/pages.yml` (origen «GitHub Actions»).

## Cómo se usa

1. Abrir la página de la migración.
2. `Ctrl` + `A` y después `Ctrl` + `C` (copiar toda la página).
3. Pegar en el cuadro de la web.
4. «Analizar personaje».

El parser tolera que el pegado traiga saltos de línea de más: líneas en blanco
entre una etiqueta y su valor, o la fecha de un logro en la línea siguiente.

### Formatos aceptados

Se aceptan las dos variantes del panel:

- **Formateada**: los logros ya traen su nombre y el oro aparece como
  «7934 de oro, 71 de plata y 58 de cobre».
- **Sin formatear**: la clase viene en inglés (`SHAMAN`), el oro en cobre
  (`79347158`) y la tabla de logros solo tiene `# ID Fecha Enlace Opciones`.

La segunda se convierte al vuelo: la clase, raza y género se traducen a su
forma española, el cobre se pasa a oro y el nombre de cada logro se saca del
catálogo por su ID. El resultado es exactamente el mismo perfil que con la
ficha formateada. La prueba `pruebas/prueba_formatos.js` compara ambos casos.

El resultado es el mismo expediente que genera la herramienta local:

- **Pruebas** (≥ 80%): contradicciones con las normas del juego.
- **Indicios** (50-79%): señales a revisar.
- **Anomalías** (< 50%): se anotan aunque sean frecuentes.

Y arriba, el estado que la propia página declara de la migración
(por ejemplo, «cancelada porque no cumple los requisitos»).

## Las cuatro vistas

| Vista | Qué muestra |
|---|---|
| **Perfil** | La ficha completa y visual: identidad (PJ remoto, reino de origen, servidor, locale, build, género, fecha de extracción), contadores con su icono, **profesiones primarias y secundarias** (con el rango de equitación: Aprendiz, Oficial, Experto o Artesano), **curva de logros por mes** (pulsando un mes se amplía con un fundido al detalle diario de ese mes, con una barra por día; al pulsar un día se listan sus logros con icono, nombre e ID, y una cabecera permite volver a los meses; el día abierto deja su cifra en naranja en el eje y las flechas **←** / **→**, **Inicio** y **Fin** recorren los días con logros), barras de reputaciones (con las exaltadas marcadas), habilidades, emblemas, monturas, hechizos y la **bitácora de la migración**. La **entrega de objetos** de la bitácora se muestra con icono, ID, nombre y cantidad, agrupada por fecha. El nombre va en el color de la clase y con su **icono SVG** al lado. Pulsando el **PJ remoto** o el **servidor** se copia ese dato. Es la pestaña que queda seleccionada al analizar. En el bloque **Plantillas**, bajo los datos, están los botones de copiado: la **fila de trabajo para Excel** (nombre externo, clase, raza, servidor, fecha del logro **Nivel 10** y nombre interno en Thalassa, separados por tabuladores) y los mensajes de reclamación **normal**, **aceptada** y **rechazada** para el foro. |
| **Logros** | Todos los logros en tabla, con buscador y ordenables por **ID** o **fecha** (por fecha por defecto), los que el motor usa como referencia resaltados y los que aparecen en un hallazgo marcados en rojo. La fecha se muestra en formato ISO (**2026-02-22**) dentro de una pastilla cálida, con cifras tabulares para que se lea de un vistazo. Los filtros de raid y mazmorra (**ICC**, **ToC**, **Ulduar**, **Halion**, **Mazmorra**, **PvP**) se combinan con el buscador. La misma curva de logros por mes se puede ampliar con un fundido al detalle diario pulsando un mes y, dentro del mes, pulsar un día para ver la lista de logros conseguidos; desde esa lista, **Ver en la tabla** pone la fecha en el buscador y baja hasta las filas de ese día. El icono abre la ficha del logro en Wowhead. |
| **Objetos** | Todos los objetos en tabla, con buscador y filtros (**BoE**, en un hallazgo, ilvl 277, ilvl 258, de banda, cancelados), el origen de cada pieza y el estado que marca la propia página. La columna **ilvl** ordena de mayor a menor (y al revés al volver a pulsarla). Si un objeto no trae nombre (no está en la BD), se muestra su **ID enlazado a Wowhead** con un icono de reserva. El icono abre la ficha del objeto en Wowhead. |
| **Resumen** | Veredicto, hallazgos por bloques y los datos básicos del personaje. |

Las monedas de la sección de emblemas, las monturas y los hechizos que no traen nombre también se muestran por su **ID** y enlazan a su ficha de Wowhead.

## Armería externa

Cuando la ficha viene de **Warmane** o de **Aura**, en la esquina superior
derecha, justo debajo de la versión, aparece un botón con el icono de la
armería. Lleva al perfil del **PJ remoto** en la armería del servidor de
origen:

- **Warmane**: `https://armory.warmane.com/search/<nombre>`
- **Aura**: `https://armeria.wowaura.com/personaje?name=<nombre>`

Se reconoce por el servidor o el reino de origen (`logon.warmane.com`,
`usa.wowaura.com`, `wow.wowaura.com`, `Aura 3.3.5`…). Si no hay nombre remoto
o el servidor no es ninguno de los dos, el botón no se muestra. Al cargar una
ficha aparece con una pequeña animación desde arriba.

## Cómo publicarla

La interfaz sigue siendo estática y todo el análisis se hace en el navegador,
pero el despliegue ya incluye una capa de funciones para las próximas mejoras
que necesiten servidor.

| Destino | URL | Uso |
|---|---|---|
| **Vercel** | <https://migrationsentinel.vercel.app/> | Producción y backend |
| **GitHub Pages** | <https://kevinmoth.github.io/MigrationSentinel/> | Respaldo estático |

- **Vercel**: proyecto `migrationsentinel`, conectado a este repositorio. Cada
  push a `main` crea un despliegue de producción. `vercel.json` publica
  `web/` como sitio estático (`outputDirectory: web`) y las funciones de
  `api/` quedan expuestas en `/api/*`. `api/salud.js` es la comprobación
  mínima del backend (`/api/salud`) y `api/migraciones.js` registra las fichas
  analizadas (`POST /api/migraciones`). Los datos viven en una base Neon
  (`migraciones-db`) conectada al proyecto. Los perfiles de jugadores,
  catálogos y scripts no viajan al despliegue gracias a `.vercelignore`.
- **GitHub Pages**: `.github/workflows/pages.yml` sigue publicando `web/` en
  cada push a `main`, sin depender de Vercel.
- **Prueba local**: doble clic en `index.html` (funciona el pegado; el botón
  «Cargar ejemplo» solo funciona con servidor).
- **Servidor local**: `python -m http.server 8765` dentro de esta carpeta y
  abrir `http://localhost:8765`. Para probar también las funciones de `api/`,
  usar `vercel dev` desde la raíz del repositorio. En Windows, `vercel dev`
  necesita el **Modo para desarrolladores** activado (el CLI crea enlaces
  simbólicos); si no está disponible, usar WSL o probar las funciones contra
  el despliegue de Vercel.
- **Otro hosting estático**: al ser rutas relativas, la carpeta `web/` funciona
  igual en la raíz o en un subdirectorio.

## Duplicados

Al terminar cada análisis la web envía los seis datos que identifican la ficha
a `POST /api/migraciones`. El servidor calcula una huella con los seis campos y
no inserta otra fila si ya existe una idéntica. Después busca fichas guardadas
de la **misma clase** que coincidan en **al menos dos** de las tres fechas de
logro (Nivel 10, Nivel 80 y ¡Arre!), de modo que un personaje renombrado sigue
apareciendo.

El resultado se muestra siempre al final de la barra de pestañas:

- **«Comprobando…»**: se está consultando el registro.
- **«Sin coincidencias»** en verde: la ficha quedó guardada (o ya estaba) y
  ninguna otra coincide en dos fechas.
- **«Coincidencias N»** en rojo: hay N fichas con fechas coincidentes; al
  pulsarlo se abre el modal con los nombres y las fechas que coinciden.
- **«Sin fechas para comparar»** en amarillo: a la ficha le faltan dos de las
  tres fechas de logro, así que no se puede comparar por fechas.
- **«Sin comprobar»** en naranja: la API no respondió, así que la ficha no se
  guardó ni se comparó.

Cuando hay resultado (verde, amarillo o rojo), el modal indica además si la
ficha se guardó **como nueva** o si **ya estaba registrada** y no se duplicó. El
análisis local nunca se bloquea por un fallo del registro.

Tanto la web de Vercel como el respaldo de GitHub Pages usan la misma API:
Pages no tiene base de datos propia, pero llama a
`https://migrationsentinel.vercel.app/api/migraciones` (CORS limitado a ese
origen). En local y con `file://` no se envía nada.

La tabla se crea (o se actualiza sin borrar datos) con:

```bash
vercel env run -- node scripts/crear_tabla_migraciones.js
```

### Carga masiva de fichas antiguas

`scripts/importar_perfiles.js` lee una carpeta de JSON antiguos (el volcado de
la ficha completa) y extrae solo los seis campos del registro:

- `personaje.nombreServidor` → nombre interno
- `personaje.nombreRemoto` → nombre externo
- `personaje.clase` → clase (normalizada: `PALADIN` → `Paladín`, `SHAMAN` → `Chamán`)
- logro `6` → fecha del Nivel 10
- logro `13` → fecha del Nivel 80
- logro `891` → fecha de ¡Arre!

Las fechas `DD-MM-YYYY` se convierten a `YYYY-MM-DD`; un «Ver Logro» se guarda
como `NULL`. Las fichas idénticas se omiten por su huella.

```bash
# Simulación: lee y resume, sin tocar la base
node scripts/importar_perfiles.js "C:\ruta\a\los\json"

# Importación real
vercel env run -- node scripts/importar_perfiles.js "C:\ruta\a\los\json" --aplicar
```

La primera carga histórica quedó con **1253 fichas únicas** de 1264 archivos
(11 duplicadas exactas) y 45 fichas sin ninguna de las tres fechas.

## Qué comprueba

- **Metas de logros**: cada meta contra sus componentes reales
  (`4608` exige las cinco alas de ICC 25, etc.).
- **Metas fechadas antes que su último componente**.
- **Escaleras**: niveles, emblemas, misiones, fragmentos, reputaciones, oro.
- **Reputaciones**: «5/10 Exaltado» contra las reputaciones actuales.
- **Muertes con honor (HK)**: la escalera de 1 a 100.000, en los dos sentidos.
- **Emblematic** frente al primer emblema y al nivel 80.
- **Algalon** sin los Guardianes de Ulduar.
- **Doble especialización** antes del nivel 40.
- **Metas de ICC** sin sus alas; botín 277 sin 25HC.
- **Objetos de banda**: «posee X sin el logro que lo respalde», con la
  dificultad y el jefe según la base 3.3.5.
- **Equipo de la Cruzada 25HC** sin logros de la Cruzada.
- **Acumulación de objetos BoE**: 20 o más BoE épicos de nivel 80 → «posible
  migración banco» (80 %); 12-19 → 45 %; 8-11 → 25 %.
- **Fechas imposibles**: anteriores al 3.0.2 o posteriores a la extracción.

No incluye la comparación entre perfiles (detección de clones): esa parte
sigue en la herramienta local.

## Estructura

```
index.html          interfaz
estilos.css         estilos (paleta y tipografías de aprenderust.dev)
fuentes.css         @font-face de Fira Sans, Alfa Slab One y Fira Mono
fuentes/            los woff2, para que funcione sin internet
motor.js            parser del texto pegado + reglas
app.js              pintado del expediente
animaciones.js      entrada del título con SplitType y anime.js
datos.js            catálogo de metas, fuentes de objetos y nombres (generado)
iconos.js           nombres de icono y mapa de logros (generado)
iconos-ids.js       ids de objetos y hechizos (generado, se carga bajo demanda)
objetos.js          nombres de objetos para la entrega de la bitácora (generado, bajo demanda)
iconos-ui.js        utilidades para pintar iconos
iconos-habilidades.js  iconos de las habilidades y profesiones
filtros-logros.js   ids de los logros de ICC, ToC, Ulduar, Halion, Mazmorra y PvP
iconos/             5.657 iconos 3.3.5 en JPG de 56x56
iconos/clases/      iconos SVG de las diez clases, junto al nombre del personaje
cursores/           cursores del juego (guantelete e interactuar, 32x32)
logo.gif            logo animado (120x120)
favicon.png         icono de la pestaña
ejemplo.txt         una ficha de ejemplo para probar
vendor/             librerías locales (SplitType 0.3.4 y anime.js 4.5.0, MIT)
```

## Iconos

Los objetos, logros, hechizos, monturas, emblemas, habilidades, clases y razas
llevan su icono 3.3.5. Son **5.657 ficheros de 56×56** (9,7 MB) dentro de `web/iconos/`,
así que la web funciona sin conexión y no depende de ningún CDN.

El origen es doble:

- **La BD local** (`item_db.json`, `spell_db.json`, `icons/`) es la fuente de
  verdad del mapa id → icono. Aporta 5.272 iconos.
- **Wowhead** (`nether.wowhead.com/tooltip`) aporta el icono de los 371
  logros que la BD local no trae, porque `achievement_db.json` solo guarda el
  nombre. Se cachean en `logros_iconos.json` para no depender de la red.

Los iconos que Wowhead no conoce (los emblemas de mazmorra y banda `3838-3843`
y el Emblemático `4785`, propios del servidor) llevan un icono representativo
de su familia; se asignan en `scripts/completar_iconos_logros.py`.

### Habilidades

La tarjeta se pinta en bloques, cada uno con su separador: **Clase** (árboles de
talentos y Ganzúa), **Profesiones** (incluidas cocina, pesca, primeros auxilios y
equitación), **Armas y armaduras**, **Idiomas** y **Otras**.

La tabla trae skill lines (`?skill=NNN`), no hechizos, y los iconos de hechizos
no las cubren. Se resuelven por tres vías: el `entry: NNN` de «Equitación con
entry: 34091» (que sí es un hechizo real), el enlace `?skill=NNN`, y el nombre de
la habilidad. Para lo que no tiene skill line con arte propio se usa el icono de
3.3.5 que mejor lo representa: cada arma con su arma (`inv_sword_04`,
`inv_axe_04`, `inv_weapon_shortblade_77`…), cada armadura con una pieza, y cada
idioma con el emblema de la raza que lo habla (`achievement_character_orc_male`
para el orco, `_human_male` para el común, etc.).

El icono canónico de cada profesión sale de los hechizos de profesión del
propio cliente 3.3.5:

| Skill line | Profesión | Icono |
|---|---|---|
| 164 | Herrería | `Trade_BlackSmithing` |
| 165 | Peletería | `INV_Misc_ArmorKit_17` |
| 171 | Alquimia | `Trade_Alchemy` |
| 182 | Herboristería | `Trade_Herbalism` |
| 186 | Minería | `Trade_Mining` |
| 197 | Sastrería | `Trade_Tailoring` |
| 202 | Ingeniería | `Trade_Engineering` |
| 333 | Encantamiento | `Trade_Engraving` |
| 393 | Desollar | `INV_Misc_Pelt_Wolf_01` |
| 755 | Joyería | `INV_Misc_Gem_01` |
| 773 | Inscripción | `INV_Misc_Note_01` |

### Regenerar los iconos

```powershell
python scripts/descargar_iconos.py     # copia de la BD local + descarga lo que falte
python scripts/completar_iconos_logros.py  # iconos de los logros propios del servidor
python scripts/generar_iconos.py       # iconos.js + iconos-ids.js
node pruebas/prueba_iconos.js          # comprueba que todo cuadra
```

`iconos.js` (188 KB) lleva los nombres de icono y el mapa de logros, y se
carga siempre. `iconos-ids.js` (579 KB) lleva los ids de objetos y hechizos
—que son más de cien mil—: se adelanta en segundo plano a los 1,6 s y, si aún
no ha llegado al analizar, se espera antes de pintar para que la ficha se
pinte una sola vez. `objetos.js` (1,6 MB) lleva los nombres de los objetos y
solo se descarga cuando la bitácora trae una entrega; los nombres se rellenan
en su sitio, sin rehacer la vista.

## Animaciones

La primera animación es la entrada del título. `vendor/split-type.min.js` es
**SplitType 0.3.4** (MIT) y `vendor/anime.min.js` es **anime.js 4.5.0** (MIT),
servidos desde el propio repo para no depender de ningún CDN. `animaciones.js`
divide «MigrationSentinel» una sola vez con SplitType y coreografía la entrada
con anime.js: las letras suben desde una máscara con un muelle, el degradado
naranja se reparte por letra (`char-acento`) para que el acento siga igual
después del split, el acento recibe un pulso de brillo y una banda de luz
recorre después la palabra completa. Se repite sola cada **12 s**, salvo con la
pestaña oculta, con `prefers-reduced-motion` o mientras se escribe en un campo.
Cada repetición lanza una línea de tiempo nueva sin volver a tocar el DOM. La
división deja el texto accesible en `aria-label` y el barrido se hace con una
copia oculta a lectores de pantalla que se elimina al terminar.

La entrada de la ficha al analizar usa solo opacidad y un desplazamiento de
7 px, escalonada en menos de medio segundo. La rejilla pasa de 44/56 a 15/85
en 320 ms y el panel del resultado entra con un fundido; si la disposición es
de una columna y la ficha queda por debajo, el desplazamiento es suave. Para
que no se entrecorte, el mapa de iconos se carga antes de pintar y el reparto
inicial se pinta antes de estrecharse: así no hay un segundo repintado ni un
salto al recibir la plantilla de la extensión.

## Cursor

Toda la web usa los cursores de WoW: el guantelete (`cursores/guantelete.png`) como
puntero normal y el de interactuar, el guantelete con la tuerquita
(`cursores/interactuar.png`), al pasar por botones, pestañas, filtros y enlaces. Los
dos son de 32×32 con el punto activo en la punta del dedo (`1 1`). El arte es de
Blizzard y llega desde el pack CraftCursors (Slackcraft); va dentro del repo para que
no dependa de ningún CDN. Al escribir en la ficha o en un buscador se recupera la
barra de texto del sistema.

## Actualizar los datos

`datos.js` se genera desde los catálogos de la herramienta local
(`logros_wotlk.json`, `objetos_fuente.json`, `nombres_logros.json`,
`boe_epicos.json`). Si se amplía el catálogo, volver a generarlo en vez de
editarlo a mano.

```powershell
python scripts/generar_boe.py         # boe_epicos.json desde la CSV de BoE
python scripts/generar_datos_web.py   # datos.js desde todos los catálogos
python scripts/generar_objetos_web.py # objetos.js desde bd_objetos/objetos_wow_3355.csv
```

## Límites

- El logro de ala exige completar el ala entera: un objeto de un jefe
  intermedio no la demuestra, por eso pesa poco.
- Las tiendas y la subasta permiten tener objetos sin haber pisado la banda.
- Los logros de la Cruzada son condicionales (no por jefe), así que su
  ausencia solo pesa cuando hay muchas piezas de 258.
- Los BoE se compran en la subasta: un personaje con 20+ BoE puede ser un banco
  legítimo, no un falsificador. La regla los marca como motivo de rechazo por
  política, no como prueba de logros falsos.
