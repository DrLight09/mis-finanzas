# Guía para rediseñar la interfaz

Estado de la app antes de un rediseño visual (2026-12-12): dónde vive cada cosa visual, qué se cambia en un solo sitio y qué sigue repartido. Todo lo de abajo está medido, no supuesto.

## Dónde cambiar la paleta

Todo color de marca sale de `:root` en `css/styles.css`:

- Colores base: `--bg --bg2 --bg3 --bg4 --border --border2 --text --text2 --text3 --accent --amber --blue --red --purple --nu-light`.
- **Canales para tintes**: `--accent-rgb --amber-rgb --blue-rgb --red-rgb --purple-rgb --nu-rgb` (formato `200,240,96`). Todo color con transparencia se escribe `rgba(var(--accent-rgb),.12)`; hay unos 580 usos. Cambiar un color base y su canal repinta toda la app, incluidos los tintes que pone JS en `.style.background`.
- Texto sobre relleno de color: `--on-accent` (sobre acento y ámbar) y `--on-color` (sobre rojo y azul).
- Marcas de terceros: `--spotify`, `--nequi`. Toasts: `--toast-fondo`, `--toast-ok/err/warn/info`. Tooltip: `--tooltip-fondo`, `--tooltip-borde`.
- Formas: `--radius`, `--radius-sm`.

**Hay dos copias del `:root`.** El `<style>` crítico de `index.html` (primer pintado: carga, login, PIN, toasts, antes de que llegue `styles.css`, que es asíncrono) debe tener el mismo `:root`. `tests/tokens-color.test.js` falla si se desfasan: copiar la línea de `styles.css` al `<head>`.

Reglas que vigilan las pruebas: cada `--x-rgb` coincide con su `--x`; no se escribe `rgba(200,240,96,…)` literal; no hay `style=""` nuevo (`tests/interfaz.test.js`); lo que está en el `<head>` y en `styles.css` no se contradice (`tests/critico-css.test.js`); el trinquete de `scripts/convenciones-css.js` impide subir los `!important` (41) y los hex fuera de `:root` (8).

## Orden para cambiar la paleta

1. Editar el `:root` de `css/styles.css` (color base y su canal) y copiarlo al `<head>` de `index.html`.
2. `npm test` (comprueba que canal y base coincidan).
3. `node scripts/pruebas-navegador.js`: axe revisa el contraste de 12 pantallas y 55 hojas con la paleta nueva. Es la red principal para un rediseño de color.
4. `npm run escenarios`: los 56 estados de Inicio y Análisis.
5. En celular, `PRUEBAS-AL-FINAL.md`.

## Lo que NO se cambia solo con el `:root`

- **Colores de datos**: las cuentas y personas guardan su color como hex (`#60b0f0`…, paletas en `js/modules/personas.js`, `js/modules/cuentas.js`, `js/core/cuentas-fuentes.js`). Es dato de la persona, no tema; `colorLegible()` los ajusta para que se lean. Un rediseño que cambie los colores base no los toca.
- **Íconos de marca** (Nu, Spotify, bancos en `cuentas.js`) llevan sus colores propios dentro del SVG.
- **Visibilidad por JS**: unos 246 `.style.display = …` conmutan bloques; funcionan igual con cualquier diseño, pero si se quiere que el CSS mande la visibilidad hay que pasarlos a `hidden` o a clases (ver pendientes).
- **Nombres de clase opacos**: 169 clases del tipo `ix-div-185`, `ix-button-272` o `ix-fs11-ctext3` (561 con prefijo `ix-`), nacidas al sacar estilos inline. Solo existen en `index.html` y `styles.css` (nunca en JS ni en pruebas), así que renombrarlas es un reemplazo de texto; se hace por pantalla al rediseñarla (ver más abajo y `docs/guia-de-renombres.md`).
- 41 `!important` y 8 hex sueltos (colores de la paleta elegible de cuentas y botones sobre blanco).

## Dónde vive el CSS

- `css/styles.css` (≈2 550 líneas): todo lo común y las pantallas; carga asíncrona (`js/core/async-css.js`).
- `css/pc.css`: solo escritorio (menú lateral, riel, ficha).
- `css/wrapped.css`: la historia anual; se enlaza al abrirla.
- `css/fa-subset.css` y la fuente: íconos Font Awesome recortados.
- Estilos que JS arma en tiempo de ejecución: solo valores calculados (anchos de barras, `--cuenta-rgb`, alturas por teclado) mediante variables CSS.

## Convivencia con el diseño viejo: capas CSS

Todo el CSS actual está dentro de `@layer legado { … }` (`css/styles.css`, `css/pc.css`, `css/wrapped.css`, el `<style>` crítico de `index.html` y las reglas de color de cada cuenta que inyecta `cuentas-fuentes.js`). El orden se declara una vez en el `<head>`: `@layer legado, nuevo;`.

- Una regla **sin capa** o dentro de `@layer nuevo { … }` le gana a cualquier regla de `legado`, sin subir la especificidad ni usar `!important` (comprobado en Chromium con `.header`). Se puede rediseñar una pantalla escribiendo CSS nuevo encima y, cuando esté lista, borrar sus reglas de `legado`.
- Cuidado: las declaraciones `!important` **invierten** el orden de capas. Los 41 `!important` de `legado` le ganan a CSS nuevo normal. Si el CSS nuevo choca con uno, hay que quitarlo en `legado` (no pelear con otro `!important`).
- Los estilos que pone JS con `.style.x = …` ganan a todo (salvo `!important`). Mientras existan, una pantalla rediseñada puede ver su `display` forzado desde JS (ver abajo).
- Un `<link>` nuevo al CSS del rediseño debe ir en `index.html` junto a los otros y entrar en `scripts/preparar-despliegue.js` (copia `css/` entera y lo minifica; el Service Worker lo precachea solo).
- Si el navegador no entiende `@layer` (anterior a Chrome 99 y Safari 15.4, 2022) pierde todos los estilos. Para el uso previsto (celulares actuales) no es problema; dejarlo dicho.

## Red de seguridad: capturas

`npm run capturas -- <carpeta>` guarda 28 capturas (14 pantallas, móvil y escritorio, datos sintéticos, reloj fijo; deterministas). `npm run capturas -- --comparar <A> <B>` lista las que difieren. Antes de tocar una pantalla, guardar la carpeta «antes»; un cambio que no debe verse (renombrar clases, mover reglas de capa) tiene que dar «capturas idénticas». Con esto se comprobó que envolver todo en `@layer legado` y minificar el build no cambian ni un píxel. No cubre hojas inferiores (sheets), login ni PIN: esas se revisan a mano.

## Cómo trabajar cada pantalla (orden recomendado)

1. `npm run capturas -- /tmp/antes` y abrir la pantalla en `index.html`.
2. Reescribir su HTML y su CSS nuevo (capa `nuevo` o sin capa), usando solo los tokens de `:root`.
3. En esa misma pantalla, y solo en ella: pasar a clases o a `hidden` los `.style.display = …` que la afectan (hay 246 en total; solo unos 25 fuerzan `'flex'`/`'block'`, que son los que pisan un `display` nuevo, y unos 90 son condicionales), y renombrar sus clases `ix-<etiqueta>-NNN` por función (169 en `index.html`; son los antiguos `style=""` extraídos: al reescribir la pantalla desaparecen).
4. Borrar de `legado` las reglas que ya no se usan (`grep -rn "<clase>" index.html js css` debe quedar vacío).
5. `npm run repintado` (tiempo de `refresh()` con 5 años y CPU frenada; referencia 63 a 146 ms): una pantalla rediseñada no debería subirlo. Si se agrega un cálculo que recorra todo el historial, pedirlo a través de `Periodo` (memorizado durante el repintado) y no recorrerlo por cuenta propia.
6. `npm test`, `node scripts/pruebas-navegador.js` (axe + 66 botones tocados de verdad), `npm run escenarios` y `npm run capturas -- --comparar` contra las pantallas que NO se tocaron (deben seguir idénticas).

Se decidió **no** hacer antes, de golpe, ni el renombrado de las 169 clases ni la conversión de los 246 `.style.display`: son paquetes de estilo que un rediseño total reescribe de todos modos, y un cambio masivo sin ver cada elemento da nombres mediocres y arriesga bugs que el rediseño heredaría.

## Cambiar el logo y la identidad

El logo está en estos sitios (verificados en el código); cambiar uno y olvidar otro deja la app a medias:

- `index.html` (`<head>`): `<title>`, `<meta name="theme-color">`, el favicon SVG incrustado como `data:` (primer `<link rel="icon">`), `icons/favicon-32.png`, `icons/icon-192.png` y `icons/apple-touch-icon.png`.
- `manifest.webmanifest`: `name`, `short_name`, `theme_color`, `background_color` (hoy `#0f0f0f`) y los tres íconos: `icons/icon-192.png`, `icons/icon-512.png` y `icons/icon-maskable-512.png` (el maskable necesita margen de seguridad alrededor del dibujo).
- Dentro de la app: `.fb-loading-logo-wrap` (carga), `.fb-logo` (login), `.pin-logo` (PIN) y `.menu-lateral-logo` (menú de escritorio). Las tres primeras se pintan antes de que cargue `styles.css`, así que su CSS vive en el `<style>` crítico del `<head>` (y debe coincidir con `styles.css`: `tests/critico-css.test.js`).
- Notificaciones push: `sw.js` y `scripts/notificaciones/run.js` usan `icons/icon-192.png`.
- Si cambia el color de fondo o de marca: actualizar `theme-color`, `background_color` del manifest y el `:root` (copiado al `<head>`).
- `icons/` se despliega entera y el Service Worker la precachea sola (`scripts/sellar-sw.js`); no hay que listar los archivos nuevos. Un ícono nuevo con otro nombre sí hay que enlazarlo en el `<head>` y en el manifest.
- Probar: instalar la app en el celular (el ícono del escritorio del teléfono lo cachea el sistema: desinstalar y reinstalar) y recibir una notificación de prueba.

## Mover elementos y agregar pantallas

La app no asume una estructura fija de pantallas; estas son las piezas que hay que tocar (verificadas):

1. **La pantalla:** una `<section id="screen-<nombre>">` en `index.html`; `showScreen('<nombre>')` (`js/core/navegacion.js`) la activa por ese id.
2. **Carga:** una pantalla que no aparece en `GROUPS` de `js/core/lazy-loader.js` carga de entrada desde `js/main.js`; si aparece, carga bajo demanda y muestra `.screen-loading`. Un módulo nuevo sigue `docs/plantilla-modulo.md` y se registra con `Events` (cada `data-action` escrito en una plantilla debe estar registrado y viceversa: lo exige `tests/convenciones.test.js`).
3. **Cómo se llega:** menú inferior, menú lateral de escritorio (`data-screen` en `index.html`), menú «Más» (`js/core/mas-menu.js`) y los botones `ir` de los consejos de Salud (`'pantalla'` o `'pantalla/detalle'`, resueltos por `_irADestino` en `js/modules/inicio.js`).
4. **Salud en pantalla propia:** el cálculo (`js/core/salud.js`, `Salud.puntaje`) es puro y no depende de dónde se pinte; solo hay que mover `renderHealthScore` y la tarjeta `#health-score-card` a la pantalla nueva y dejar en Inicio un resumen con un botón. Los escenarios de Inicio leen esa tarjeta por su selector (`leer` en `scripts/escenarios/verificar.js`): si cambia el selector, se actualiza ahí y las expectativas de `scripts/escenarios/lista.js` siguen valiendo.
5. **Pruebas que listan pantallas a mano:** `PANTALLAS` en `scripts/pruebas-navegador.js` y en `scripts/capturas-pantallas.js`; añadir la nueva para que axe, los botones tocados de verdad y las capturas la cubran. Quitar una pantalla del menú sin quitarla de esas listas da falsos fallos.
6. **Datos:** una pantalla nueva que guarde algo nuevo en el estado necesita su validación (`js/core/validar-estado.js`) y, si es una lista, su regla en `js/core/fusion.js`; sin eso la sincronización entre dispositivos puede perderla. Como no hay datos de nadie, se puede cambiar el modelo sin migrar.

## Pendiente (no bloquea empezar)

- Reescribir a mano los 79 comentarios que citan `auditoria-tecnica` (dejar solo el estado actual).
- Partir `wrapped.js` (ver `docs/pendientes-y-decisiones.md`).
- Bajar los 41 `!important` y los 8 hex sueltos a medida que cada pantalla se rediseñe.
