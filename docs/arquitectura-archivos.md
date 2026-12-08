# Arquitectura de archivos — mis-finanzas

Reglas y advertencias **escritas a mano** sobre cómo se reparte el código entre archivos. Complementa a [`mapa-codigo.md`](./mapa-codigo.md), que es **generado** y responde "¿en qué archivo vive esta función?".

Aquí no va comportamiento de negocio (eso es de cada `modulo.md`) ni bugs corregidos (eso es de `CHANGELOG.md` y de `docs/changelog/`: el primero trae las entradas recientes y un índice; el resto del historial está por tema, un archivo por módulo, y por fecha).

---

## 1. Cómo usar el mapa

- **Buscar una función:** `mapa-codigo.md` §4 (índice inverso, nombre → archivo).
- **Regenerarlo:** `node scripts/generar-mapa.js` desde la raíz del repo. Hay que correrlo cada vez que se agrega, mueve o borra una función o un archivo de `js/`.
- **Verificar en CI:** `node scripts/generar-mapa.js --check` sale con código 1 si el mapa está desactualizado.
- **El mapa dice qué archivo mirar, no qué hace la función.** Si el mapa y el código discrepan, manda el código.

---

## 2. Cómo carga cada archivo

Fuente de verdad: `js/main.js` (los `import` de carga inmediata, en orden), y `Loader.GROUPS` en `js/core/lazy-loader.js`. `mapa-codigo.md` §1 lo resume.

- **De entrada:** un `import` en `js/main.js` (módulo ES). El orden de `main.js` es el orden de carga y de evaluación: un archivo solo puede importar de los que van ANTES (un test lo vigila). Para llamar algo de un archivo que carga después, o de un módulo lazy, se usa el nombre suelto con guardia `typeof` (puente global). Cuatro archivos de lógica pura (`umbrales`, `reglas`, `salud`, `plan-deudas`) no importan el puente ni tocan `window`, para que Node también los cargue (`require` de un módulo ES, Node 20.19+/22.12+); `js/core/globales-logica.js` los expone en `window` dentro de la app.
- **Archivo nuevo:** `export` en lo que otros usan, `import { … } from './x.js';` (UNA línea, solo de archivos que cargan antes), y `exponerGlobales({ … })` con sus funciones (al principio) y constantes (al final); luego su línea en `main.js` o su grupo en `Loader.GROUPS`. `npm run lint` y `tests/modulos-es.test.js` avisan de lo que falte.
- **Lazy:** listado en `Loader.GROUPS`. Se descarga la primera vez que se entra a esa pantalla, o en segundo plano por `Loader.ensureAll()` tras `appDataLoaded`. `ensureAll()` **no** precarga:
  - `wrapped` fuera de su ventana de enero.
  - `mesada` ni `spotify` si su toggle de Configuración → "Módulos activos" está apagado (`S.modulos.<x> === false`).
  - `ensureAll()` **sí** debe seguir precargando `cuentas` y `prestamos` — ver §4.

---

## 3. Una función "de un módulo" puede vivir en el núcleo

Es la trampa más frecuente al buscar una función.

- **`js/core/personas-core.js`** — `Personas`: la tabla única de personas (`S.personas`), sus invariantes (`verificar`) y las relaciones de los módulos (Préstamos, Encargos, Spotify) declaradas en el núcleo con su colección, `saldo`, `resumen` y `pantalla`; de ahí salen la lista, el perfil, la búsqueda y la posición neta de Personas. Está en el núcleo para que no dependa de qué módulo lazy ya cargó. Carga justo después de `estado.js`. Ver [`personas.md`](./personas.md).
- **`js/core/calc-helpers.js`** — funciones puras (solo `S`/`MC`, sin DOM) de Mesada, Tarjetas de crédito, Préstamos y Spotify que Inicio necesita en el primer render sin cargar esos módulos completos. `mesada.js`, `tarjetas-credito.js`, `prestado.js` y `spotify.js` **ya no las definen**; las usan como globales.
- **`js/core/umbrales.js`** — los límites de «qué es sano» (fondo de 3/6 meses, 1,5×/3× de deuda de tarjeta, gasto sobre ingreso, runway, racha de déficit, hero, Atención, Proyección), congelados y en un solo sitio; solo los lee `inicio.js`. Carga de entrada, antes de `periodo.js`/`inicio.js`. **Todo test que cargue `inicio.js` tiene que cargar también `umbrales.js`.** La ventana de «meses recientes» del ingreso/gasto típicos (`VENTANA_REFERENCIA_MESES`) vive en `periodo.js`, a propósito: es cálculo puro y se carga solo en muchas pruebas.
  - Si se mueve una función acá: todo test que cargue el archivo de origen y la use tiene que cargar también `calc-helpers.js`. En modo `permissive` la omisión no falla: da resultados en silencio.
- **`js/core/huella.js`** y **`js/core/cierre.js`** — cierre de períodos, etapa 1, solo lectura (`docs/cierre-de-periodos.md`). **Se cargan bajo demanda** (grupo `cierre` del Loader, fuera de la precarga de `ensureAll()`): los módulos registran sus sondas con `registrarSonda` (`js/core/persistencia.js`), que las deja en cola hasta que `huella.js` exista. `huella.js` es el registro de sondas que miden lo que no puede cambiar si se reorganiza el almacenamiento; los módulos con historia registran la suya al cargarse (`tarjetas-credito.js`, `encargos.js`, `alcancia.js`, `wrapped.js`). `cierre.js` describe las fuentes de historia, calcula la vista previa del cierre y mide el tamaño. Un módulo nuevo con historia propia se integra registrando una sonda y una fuente, sin tocar estos archivos.
- **`js/core/fecha.js`** — `Fecha`: la única forma de trabajar con fechas (hoy, mes, sumarDias, diasEntre, nombreMes…), en hora local y sin `toISOString()`. Carga ANTES del núcleo, que delega aquí `hoy()`, `mesActual()`, `_fechaSafe()` y `MC`. En tests, `loadApp()` lo precarga solo. `salud.js`/`reglas.js` (los carga también el push en Node) y `respaldos.js` (módulo ES) no dependen de él a propósito. `tests/fecha.test.js` corre en varios husos horarios y prohíbe `toISOString().slice`, `getMonth()+1…padStart` y `86400000` sueltos.
- **El núcleo (`js/core/estado.js` … `refresh.js`)** — el estado `S`, `save()`, el cálculo y el snapshot de patrimonio (`calcPatrimonioTotal`, `snapshotPatrimonio`), la deuda de TC propia (`calcDeudaTcPropia` y sus auxiliares), `getIngresosFijosMes`, los helpers que deciden qué es ingreso/gasto real (`_esEntradaEspejoNoIngreso`, `_esGastoVarNoReal`) y los saldos de fuentes (`getSaldoFuente`).
- Al revés también pasa: `calcHealthScore` vive en `inicio.js`, no en un archivo de "salud financiera".

---

## 4. Módulos lazy que alimentan cálculos globales

El núcleo y Inicio llaman a lo que viva en un módulo lazy **siempre con guard `typeof`** y un valor de respaldo, para no romper si el archivo todavía no cargó. **Hoy no queda ninguno que alimente el patrimonio:** `calcC`, `calcCDT`, `calcRendimientoCDTsMes` y `nuTotal` viven en `js/core/nu-calc.js`, y `Deudas`, `totalPrestadoPendiente` y `totalMisDeudasPendiente` en `js/core/calc-helpers.js` (los dos de entrada); antes estaban en `cuentas.js` y `prestado.js`, de ahí esta sección. La regla sigue valiendo para cualquier cálculo nuevo.

- `snapshotPatrimonio()` **no graba** el punto del historial hasta que `calcC`, `calcCDT` y `Deudas` existan (`_patrimonioDependenciasListas`): sin ese guard, un snapshot tomado antes de que carguen grabaría un patrimonio artificialmente bajo de forma permanente.
- **Regla práctica:** un archivo de entrada que llame a una función de un módulo lazy la llama con guard `typeof`. Si es un cálculo que Inicio necesita en el primer render, la solución es moverlo a `calc-helpers.js`, no forzar la carga del módulo.

## 5. Convención de nombres

- **Idioma por capa:** lo técnico en inglés (`render`, `state`, `loader`, `hook`); el vocabulario del dominio en español (`mesada`, `encargo`, `cajita`); un nombre = verbo técnico + sustantivo de dominio (`getSaldoFuente`). Prueba rápida: «¿lo ve o lo nombra el usuario en la app?» → español; «¿es mecánica interna?» → inglés.
- **Un concepto, una palabra.** El vocabulario oficial y los sinónimos que no se usan están en [`glosario-dominio.md`](./glosario-dominio.md); un término de dominio nuevo se agrega ahí antes de usarlo.
- **Sin abreviaturas opacas** (`ctc`, `prtc`, `mpp`, `gv`, `gf`, `cp`, `enc`…): se escriben completas. Las oficiales (`tc`, `cdt`, `ea`…) están en el glosario.
- **Archivos:** `kebab-case`, minúsculas, sin `_` ni tildes. Los de dominio en español (`tarjetas-credito.js`), los técnicos en inglés (`lazy-loader.js`), los mixtos «tema + rol» (`nu-calc.js`, `personas-init.js`). Excepciones: `README.md`, `CHANGELOG.md`.
- **Valores guardados:** los de formato fijo se escriben una sola vez, en `snake_case`, como constante en `js/core/estado.js` (`TIPO_PAGO_COMPLETO`, `TIPO_ALCANCIA`, y `esAbonoDeDeuda()` para el «abono o pago completo»). No se repiten como texto suelto: `tests/convenciones.test.js` lo vigila. Un valor nuevo con varios usos se agrega ahí y a esa prueba.
- **Acciones de `data-action`:** `modulo:accion`. La misma prueba comprueba que toda acción que escribe una plantilla (o `index.html`) esté registrada con `Events.on` / `Events.registerAll`, y que toda registrada se use: así un renombre hecho solo de un lado falla en los tests y no en la pantalla.
- **Cómo se renombra y qué se decidió no tocar:** [`guia-de-renombres.md`](./guia-de-renombres.md).
- **Ids del HTML:** los de los sheets llevan el nombre completo del flujo como prefijo (`mesadaPago…`, `mesadaPagoPendiente…`, `agregarDinero…`, `nuMovimiento…`), sin abreviaturas.
- **Carpetas:** plural si agrupan elementos del mismo tipo (`modules`, `docs`, `scripts`, `tests`); singular si son un concepto único (`core`, `support`, `css`, `js`).
- **No se cambia por uniformar:** un nombre existente solo cambia si rompe el formato o confunde de verdad. Las claves de datos, ids del HTML y clases CSS no se renombran sin una razón de producto.
- **Cómo se hace cumplir:** `tests/convenciones.test.js` (formato de archivos, abreviaturas que no pueden crecer y glosario al día). Si una abreviatura baja, `node scripts/convenciones.js --actualizar` registra la mejora.

## Piezas de pantalla únicas (en el núcleo)

Lo que se repite en varios módulos vive una sola vez en el núcleo; un módulo nuevo NO arma el suyo (lo vigila `tests/estados-vacios.test.js`).

| Pieza | Para qué | Notas |
|---|---|---|
| `confirmarEliminar({titulo, objeto, detalle, irreversible, etiqueta, verbo})` | Todo «¿Eliminar…?» (también «Borrar» y «Deshacer») | Arma «¿Eliminar `objeto`? `detalle` Esta acción no se puede deshacer.» y el botón rojo. `irreversible:false` cuando se puede volver a registrar. Texto **sin** `escHtml`: `dialogo()` pinta con `textContent` y `escHtml` mostraría «&amp;». Tampoco admite markup ni iconos. Los saltos de línea (`\n\n`) sí se respetan. |
| `avisarNoSePuede(titulo, motivo)` | La acción está bloqueada y se explica por qué | Un solo botón «Entendido». |
| `dialogo(titulo, msg, btn, peligro)` | Confirmaciones que no son eliminar (cerrar sesión, quitar PIN, importar) | El color del botón sale de las clases `dialog-ok-peligro` / `dialog-ok-normal`, no de estilos en línea. |
| `emptyState(icono, título, texto, etiquetaBotón, {action,args}, {compacto})` | Lista o pantalla sin registros (con icono, título y botón opcional) | Las partes vacías no se dibujan. `compacto` para dentro de una tarjeta. |
| `emptyInline(texto, {centro, grande, clase})` | Una línea de aviso dentro de una tarjeta o historial («Sin movimientos aún») | El texto se escapa aquí. Dentro de `html```…` se envuelve con `raw()`. |

**Hojas (sheets).** Las ~48 hojas de `index.html` viven dentro de `<script type="text/html" id="hojas-plantilla">` (texto inerte: no cuestan elementos al leer la página) y `js/core/hojas.js` las inserta en el mismo lugar y orden antes de que corra cualquier módulo que las toque. Una hoja nueva se escribe dentro de ese bloque, nunca fuera (`tests/hojas.test.js`), y sin etiquetas de script dentro.

Quedan como están a propósito: la tarjeta-invitación de Inicio (`ix-cuentas-vacio`, lleva su botón ×) y los bloques estáticos de `index.html` (alcancía sin iniciar, personas) que se muestran u ocultan.

## Ganchos de hojas y pantallas (`js/core/ui.js`)

Un módulo que necesita reaccionar a «se abrió la hoja X» o «se mostró la pantalla Y» **se registra en `Ui`**; nunca reasigna `openSheet`/`showScreen` ni envuelve una función con `const _orig = X; X = function(){…}` (un test, `tests/ui.test.js`, lo prohíbe).

| Necesidad | API |
|---|---|
| Preparar una hoja antes de abrirla (o cancelarla devolviendo `false`) | `Ui.hoja('id', fn, { key })` |
| Hacer algo cuando la hoja ya está abierta (enfocar, pintar) | `Ui.hoja('id', fn, { fase: 'despues', key })` (`'*'` = cualquier hoja) |
| Reaccionar a una pantalla | `Ui.pantalla('nombre', fn, { key })` |
| Eventos de dominio | `Ui.en('modulos' \| 'atencion' \| 'persona-editada' \| 'fuente-alerta', fn, { key })`; quien los origina llama `Ui.emitir(evento, …)` |

Reglas: toda key es única y registrar otra vez la misma la **reemplaza** (un módulo lazy cargado dos veces no duplica); cada gancho corre en su propio try/catch. Cuando una función base necesita lógica de otro módulo que SÍ siempre carga con ella (p. ej. Personas dentro de Spotify/Encargos), esa lógica vive **dentro de la función base** (o en un helper llamado explícitamente), no como parche encima.


## Tipos (JSDoc + `tsc --checkJs`)

`npm run tipos` revisa con TypeScript (sin compilar nada, `noEmit`) los archivos que lista `tsconfig.json`: la lógica pura (`umbrales`, `reglas`, `salud`, `plan-deudas`), `payload-codec`, `fusion`, `validar-estado`, `respaldos`, `fecha`, `wait-for` y `puente`. También corre dentro de `npm test` (`tests/tipos.test.js`), así que lo cubren `subir.sh` y el CI. Lo que esos archivos leen del global sin importarlo se declara en `js/tipos-globales.d.ts`.

Para sumar un archivo: añadirlo a `include` en `tsconfig.json` y corregir lo que avise. Los que dependen de `estado.js` (casi todos los demás) aún no se pueden sumar: leen `S` y decenas de funciones por el puente global, y TypeScript no las ve hasta que sean imports. Los JSDoc (`@param`, `@typedef`) afinan la revisión pero no son obligatorios.

## Decisiones descartadas (no reabrir sin un motivo nuevo)

- **Llevar a cero las referencias sueltas entre módulos y borrar `puente.js`.** `npm run acoplamiento` deja 28 referencias a 8 nombres y todas tienen razón: núcleo hacia módulos lazy (`Huella`, `Loader`: no se pueden importar de forma estática), `configuracion` hacia `Cierre` (lazy a lazy; el grupo `cierre` solo baja con `ensure`) y `salud.js` (lógica pura que también carga Node). Medido (2026-12-06): quitar TODAS las llamadas a `exponerGlobales`/`exponerVariables` y volver a empaquetar solo baja el JS de 341 a 332 KB gzip (−2,6 %) y deja `main.js` igual (87 KB), así que no hay ganancia de rendimiento que justifique el costo: unas 200 comprobaciones `typeof X` que darían falso en silencio, variables que `personas.js` lee por nombre (`window[varName]`), los scripts de navegador que llaman a globales y las pruebas de `tests/modulos-es.test.js`. El único ciclo real, `cuentas-fuentes` con `nu-calc` y `fuentes-filtro`, exigiría mover `getSaldoFuente` y `opcionesCuenta` (importadas por 14 módulos y 12 archivos de prueba) sin ninguna mejora visible.
- **Unir los contenedores de datos de deudas en un único `S.deudas` con `sentido`.** Lo que costaba mantener eran las reglas duplicadas (perdón, extra, abonos, borrado con reversión) y eso ya está unificado en un solo motor. Los datos de «Me deben» y «Yo debo» siguen aparte porque sus reglas de protección de borrado y sus tarjetas difieren; juntarlos sumaría `if (sentido)` por todo el código.
- **Cambiar de bundler, WebCrypto para el PIN, hojas fuera del HTML por rendimiento:** ver `docs/rendimiento-arranque.md`.

