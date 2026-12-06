# Continuar: versión PC de Mis Finanzas

Para retomar en un chat nuevo. Estado al 2026-11-19, service worker v158 (+ Mesada rediseñada, se sube con el siguiente `subir.sh`). Detalle de cómo funciona: [`docs/version-pc.md`](./docs/version-pc.md); historial: [`docs/CHANGELOG.md`](./docs/CHANGELOG.md) (entradas «Versión PC, parte 1 a 13»).

## Qué se está haciendo

La versión de escritorio de la app (objetivo 1366×768): solo se **acomodan** las pantallas, con su estilo, componentes, botones y textos actuales. Un solo `index.html` y los mismos JS; el layout vive en `css/pc.css` (reglas dentro de `@media (min-width:900px)`) y en `js/core/disposicion-pc.js` (reparto de columnas). El rediseño visual (Liquid Glass u otro) va después, para PC y celular juntos.

Material de referencia que Sebas tiene (hay que volver a subirlo al chat nuevo). Solo existen DOS archivos: `Mis Finanzas PC — Prototipo.html` (prototipo, solo distribución; sus textos, botones, gráficas y datos de ejemplo NO son de la app) y `Mis Finanzas — Diseño de la versión PC.md` (decisiones: menú lateral con grupos, 1280/900 px, Ctrl K, etc.). No hay otras versiones ni otro resumen: cuando Sebas sube un archivo que ya subió antes o que tiene el mismo nombre, el chat le agrega al final un número o un código (`_1`, `_9e3bfe`…), así que `Mis_Finanzas_PC___Prototipo_9e3bfe.html` o `Mis_Finanzas___Diseño_de_la_versión_PC_1.md` son esos mismos dos archivos, la copia más reciente; si llegan varias, la de nombre con sufijo más nuevo (o la que Sebas diga) es la vigente. `Mis-Finanzas-PC-resumen.md` ya no existe. Si algo del prototipo no existe en la app, no se inventa: se le pregunta a Sebas.

## Cómo se trabaja (reglas de Sebas)

- Español, tuteo en los textos de la interfaz. Primero revisar el código real (manda sobre los `.md`); causa raíz antes del arreglo; cambios mínimos y quirúrgicos.
- Por pantalla: revisar la pantalla real, proponer el acomodo tomando del prototipo solo la distribución, y con su visto bueno implementar. Sobre Inicio, Cuentas y Gastos dijo «haz como lo veas mejor»: decide los detalles y documenta lo decidido.
- Sin estilos inline en código nuevo (clases en `css/styles.css`; en `pc.css` sin `!important` ni colores sueltos).
- Cada cambio se registra en `docs/CHANGELOG.md`; cada entrega deja `CONTINUAR.md` (en la raíz del repo) al día, con rutas del repo y qué falta.
- Validación: `npm test`, `npm run smoke` (incluye la FASE 5, ida y vuelta celular ↔ PC) y, al desplegar, `bash subir.sh` (sella `sw.js`, sube `VERSION`). Todo archivo nuevo entra solo al precaché con `npm run sellar`.

## Hecho

- **Estructura compartida** (parte 1): menú lateral (`aside.menu-lateral`, con grupos en PC completo y solo íconos entre 900 y 1279 px), cabecera y contenido en cuadrícula, hojas como ventanas modales de hasta 520 px, atajo Ctrl/Cmd + K, estado de sincronización en el pie del menú. Spotify y Mesada siguen los módulos activos.
- **Inicio**: columna principal (patrimonio, gastos y proyección lado a lado) + riel derecho (necesita atención, tarjetas, salud financiera), con envoltorios `inicio-patrimonio`, `inicio-gastos`, `inicio-salud`, `inicio-proyeccion`.
- **Cuentas**: lista | detalle | movimientos; selección por defecto en PC (se deshace al achicar si la persona no eligió otra); paneles por clase `panel-activo` y `data-panel-activo` en la pantalla.
- **Gastos**: resumen del mes arriba (3 tarjetas, solo PC), variables a la izquierda y fijos mensuales en el riel derecho, sin pestañas.
- **Cajas en PC** (regla transversal): la información va dentro de un cuadro sobre el fondo; ver `docs/version-pc.md` §11. Las pantallas que faltan deben hacerlo igual.
- **Buscador** (PC): el botón de la cabecera se ve como campo con «Ctrl K».
- **Personas** (excepción: como el prototipo): resumen + tarjetas por persona con saldo neto (préstamos − Yo debo, sin encargos) y etiquetas; la ficha (440 px) aparece al tocar y el resumen y las tarjetas siguen a la vista; nadie elegido al abrir; volver a tocar la cierra. En celular sigue la lista y la hoja, con el botón «Configuración» para volver y «Nueva persona» con el estilo del prototipo.
- **Análisis y Configuración**: dos columnas que fluyen (columnas CSS), una en 900–1279 px.
- **Encargos**: lista | detalle, como Cuentas y Prestado (selección por defecto en PC).
- **Alcancía**: lo de siempre a la izquierda y el progreso entre ciclos en el riel derecho.
- **Plata comprometida**: ingresos en cuadrícula (solo CSS).
- **Spotify**: costo, resumen, integrantes y estadísticas a la izquierda; historial en el riel derecho, en caja.
- **Mesada** (como el prototipo, PC y celular; parte 20 del CHANGELOG): tira de años en la cabecera (PC), título con selector de año (celular), resumen con tinte y «Pendiente», tarjetas con «Cuota 2026» encima del campo y meses en 4 columnas con monto; detalle de un mes con el estilo del prototipo. Sin ver en navegador real.
- **Tarjetas de crédito** (como el prototipo `TarjetaCredito/`, PC y celular; parte 21 del CHANGELOG): lista con «Agregar tarjeta» fijo arriba, detalle con tabla en PC y pantalla propia con «volver» en celular (ya no hay hoja `detalle-tc`). Sin la columna «Estado» del prototipo (la app no guarda ese dato). Sin ver en navegador real. Las hojas de compra/pagar/cargo/movimiento no se tocaron.
- **Marca y título**: logo + «Mis finanzas» arriba del menú lateral; la cabecera muestra el nombre de la sección (solo PC).
- **Prestado** (como el prototipo): resumen arriba; pestañas «Me deben · N / Yo debo · N» dentro de la caja de la lista, de medida fija, con una sola lista a la vez (400 px, siempre esa medida) y el detalle de la persona en el ancho restante; al tocar una pestaña se abre su primera persona; sin personas, la lista a todo el ancho. La tabla de movimientos del prototipo NO se hizo (se conserva la lista de la app).
- **Lista de cuentas**: fila compacta solo en PC; en celular, tarjetas de dos por fila (la última impar ya no ocupa todo el ancho).
- **Menú lateral**: «Inicio» marcado desde la carga.

## Falta, en este orden

1. **Revisar Mesada a mano** (1366×768, 1100, 800, 430, 360; cabecera a 900 px; hojas de Mesada: X, «Cancelar | Guardar» en fila, «Cerrar» en celular, Esc, confirmar al borrar). La convención de X/«Cancelar»/«Cerrar» está en `docs/guia-estilo-sheets.md` §2 ter y falta pasarla a las hojas de los demás módulos cuando se acomoden.
2. **Pantallas de utilidad que faltan**: Actividad reciente y Wrapped (Wrapped aún no está en el menú lateral; se decide con su pantalla).
3. Las pantallas sin distribución de PC conservan su columna de celular de 640 px centrada.

## Pendientes y avisos

- **Parte 17 y 18 sin ver en navegador real** (alto completo, Mesada, Tarjetas, Prestado en una caja, menú sin scroll). Tarjetas (antes de la parte 21) no traía los chips Todo/Compras/Pagos ni la tabla (la tabla ya está; los chips siguen sin hacerse); Mesada no tiene el 3.er resumen cuando no hay pendientes. La hoja `sheet-perfil-persona` quedó sin uso.

- **Por decidir con Sebas:** sumar o no los encargos al saldo neto de Personas (hoy no: son plata ajena); eliminar persona (no existe en la app); etiqueta «Mesada» (sin vínculo persona–mesada); tabla de movimientos en Prestado; Personas en celular con el diseño nuevo.

- **Nada se ha visto en un navegador real**: lo hecho se probó en jsdom (no dibuja). Primero revisar a mano a 1366×768 y redimensionando 1366 → 1100 → 800 → 430 → 360 → 1366 con una pantalla, una hoja y un formulario abiertos; ajustar espaciados y alturas de columnas.
- **`docs/changelog/` fue borrada** (Sebas creyó que era un error). El test «referencias a documentos» (`tests/convenciones.test.js`) falla hasta restaurarla (con `git restore` desde un commit anterior, o la Papelera) o hasta decidir quitar las ~50 citas `changelog/…` de comentarios y del test. No es del trabajo de PC.
- Cuentas de Inicio siguen en la misma cuadrícula de 3 columnas que Disponible/Prestado/CDTs (el prototipo las separa en una fila propia; exigiría tocar `renderCuentasInicio`).
- Íconos nuevos del menú lateral para Personas y Actividad reciente (no tenían en «Más»).
- Los cuadros (cajas) de PC están sin ver en un navegador real: revisar contraste entre `--bg2` y `--bg3` y los espaciados.

## Archivos del trabajo de PC

`css/pc.css`, `js/core/disposicion-pc.js` (nuevos; Mesada además toca `js/modules/mesada.js`, `tests/mesada.test.js` y `tests/fixtures/css-base.json`) · `index.html` (menú lateral, envoltorios de Inicio, ids y clases de los paneles de Cuentas y Gastos, `<link>` de `pc.css`, `<script>` de `disposicion-pc.js`) · `css/styles.css` (`panel-activo` de Cuentas y Gastos, lista de cuentas) · `js/modules/cuentas.js`, `js/modules/gastos.js`, `js/modules/prestado.js`, `js/modules/encargos.js`, `js/modules/personas.js`, `js/core/gastos-fijos-progress.js`, `js/core/refresh.js`, `js/core/eventos-base.js`, `js/core/navegacion.js`, `js/core/mas-menu.js`, `js/core/firebase-sync.js` · `scripts/smoke-browser.js` (FASE 5) · `docs/version-pc.md`, `docs/CHANGELOG.md`, `CONTINUAR.md` (raíz), `mapa-codigo.md` · `sw.js` (versión; lo sella `subir.sh`).

## Para empezar el chat nuevo

Sube el repo (index.html, css/, js/, docs/, scripts/, tests/, sw.js, package.json), el prototipo (`Mis Finanzas PC — Prototipo.html`) y el diseño (`Mis Finanzas — Diseño de la versión PC.md`), y escribe: «Sigue con la versión PC: lee CONTINUAR.md y docs/version-pc.md y toma la siguiente pantalla (Actividad reciente)».
