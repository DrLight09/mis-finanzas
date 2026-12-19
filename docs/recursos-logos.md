# Logos de entidades

**Fuente única:** `recursos/logos-fuente/<marca>/` — `marca.json` (nombre, color, producto, emisor, categoria; opcionales `id`, `nombreCuenta`, `subcuentas`), `isotipo.svg` y, si hay, `logo|imagotipo-claro.svg` y `-oscuro.svg`.
**Todo lo demás se genera** con `node scripts/logos-componer.js` (no se edita a mano):

| Salida | Para qué | Quién la pide |
|---|---|---|
| `img/entidades/<marca>.svg` | Símbolos `cuadro` (**el logo con su fondo: lo predeterminado de una cuenta**), `isotipo` (solo el símbolo, toma el color de la cuenta), `claro` y `oscuro` (cuadros de la marca; `oscuro` solo si difiere). | La app, **solo de las marcas que una cuenta usa**. |
| `img/entidades/_selector.svg` | El `cuadro` de todas las marcas en un archivo. | Solo el selector de «Nueva cuenta» y la Bienvenida (una petición). |
| `js/core/catalogo-entidades.js` | `ENTIDADES`: los presets (nombre, color, producto, emisor, logo). | `iconos-cuenta.js` (selector, Bienvenida). |
| `img/entidades/catalogo.json` | Los mismos datos, de referencia. | Nadie en producción. |

**El `cuadro`:** sale del cuadro `claro`/`oscuro` de la marca (`marca.json` → `"cuadro":"claro"`; por defecto `oscuro`). Si solo hay isotipo se arma: fondo `fondo` (o `color`) y el isotipo centrado con la `tinta` que contraste (`"tinta"` para forzarla). Los logos de varios colores llevan `"fondo":"#ffffff"`.

**Cómo se usa:** una imagen SVG que apunta a `img/entidades/<marca>.svg#<símbolo>` (`logoSvg('marca/símbolo')`). El CSS llega al logo solo así (no con `<img>` ni máscaras) mediante `--logo-forma`, `--logo-fondo`, `--logo-detalle`; sin ellas se ven los colores de la marca. Un isotipo que no es cuadrado se centra en un viewBox cuadrado al componer.

**La cuenta guarda su apariencia:** `icono` (id del preset), `logo` (`marca/símbolo`) y `emisor`, copiados al crearla (`aparienciaDePreset`). Pintarla (`renderIconoCustom`) y calcular su 4x1000 no consultan el catálogo; el catálogo solo se usa para ofrecer presets.

**Service worker:** `img/entidades/` no está en el precaché. El SW guarda cada logo al verlo en la caché `mis-finanzas-logos` (sobrevive entre versiones; se refresca en segundo plano). Un deploy no vuelve a bajarlos y solo se bajan los que la persona usa. Límite: sin red y sin haber visto antes ese logo, el recuadro sale vacío.

**Para agregar una marca:** carpeta nueva en `recursos/logos-fuente/` con `marca.json` + `isotipo.svg` (y cuadros claro/oscuro si hay), y `node scripts/logos-componer.js`. No se toca código. Una prueba (`tests/cuentas.test.js`) verifica archivos, catálogo, peso (≤ 16 KB por marca), que no traigan `<image>`, `<script>` ni `<style>`, y que todo preset se dibuje en el selector.
Los genéricos sin marca (Efectivo, Ahorro, Otra) siguen en `iconos-cuenta.js`; pasarán a la biblioteca de iconos.

## Biblioteca de iconos genéricos

`recursos/iconos/<id>.svg` (24×24, trazo `currentColor`) + `iconos.json` (nombre, categoría, palabras; el orden del JSON es el del selector) → `node scripts/iconos-componer.js` genera **una sola sprite** `img/iconos.svg` y `js/core/catalogo-iconos.js` (`ICONOS_BIBLIOTECA`). Se pinta con `glifoSvg(id)`. Es una sola sprite (no un archivo por icono) porque son pequeños (~10 KB los 41) y se usan en toda la app; por eso SÍ va en el precaché, a diferencia de los logos. **Los ids son estables**: la cuenta guarda `glifo:'casa'`; nunca se renombran ni se borran. Agregar uno: archivo + entrada en `iconos.json` + el script.

## Apariencia de la cuenta

El selector de «Nueva cuenta» / «Editar cuenta» tiene tres pestañas: **Logos** (marca con su fondo o solo el símbolo, «Estilo»), **Iconos** (biblioteca, con el color de la cuenta) e **Iniciales** (1 o 2 caracteres; vacío = las del nombre). La cuenta guarda **uno** de `logo` | `glifo` | `iniciales`, más `icono` (el preset) y `emisor`. El `emisor` es del banco, no de cómo se dibuja: al editar solo cambia si se elige otro preset. `renderIconoCustom` pinta en este orden: `glifo`, `iniciales`, `logo`, icono genérico, iniciales del nombre.

**Pendiente:** logos de Banco Popular y MOVii (el único material que hay del Popular son imágenes trazadas con bordes pixelados; hace falta el SVG oficial).

**Notas al integrar un SVG nuevo:** `logos-componer.js` quita `<title>`/`<metadata>`, pasa las reglas de `<style>` (`.st0{fill:…}` de Illustrator) a atributos y antepone la marca a los `id` (varias marcas viajan juntas en `_selector.svg`). Una marca con una sola versión de cuadro puede llamarse `logo-claro.svg` o `logo-oscuro.svg`. `cuadro` apunta con `<use>` al símbolo claro/oscuro en vez de copiarlo, así cada archivo pesa lo justo.
