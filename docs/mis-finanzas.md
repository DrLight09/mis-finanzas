# Mis Finanzas

## Qué es

**Mis Finanzas** es una aplicación web personal para llevar el control completo de las finanzas propias: cuentas, gastos, préstamos entre personas cercanas, suscripciones compartidas, dinero encargado por terceros, ahorros, deudas de tarjeta de crédito y la mensualidad que dan los papás. No es una app genérica de presupuesto — está construida a la medida de la vida financiera real de una sola persona, incluyendo relaciones de dinero con familia y amigos que una app de finanzas normal no contempla (mesadas, encargos de plata para guardar, préstamos informales, gastos compartidos con roommates o familiares vía Spotify).

Es un proyecto de un solo desarrollador, para uso personal, pensado para mantenerse y crecer durante años — no un producto para terceros.

## Cómo está construida

- **JavaScript vanilla, sin frameworks ni build step.** `index.html` es la carcasa (HTML, CSP y carga de scripts) y no contiene ningún bloque `<script>` inline; el código vive en `js/core/` y `js/modules/`, y los estilos en `css/`.
- **Firebase / Firestore** para sincronización en la nube entre dispositivos, con **IndexedDB** como caché local.
- **Desplegada en GitHub Pages.**
- **Estado global (`S`)**: un objeto central que se sincroniza bidireccionalmente con Firestore y contiene todos los datos de la app — cuentas, movimientos, préstamos, encargos, tarjetas, mesadas, Spotify, personas, etc. Todo el HTML se re-renderiza a partir de `S`.
- **Sin backend propio**: toda la lógica de negocio (cálculos, validaciones, reversión de movimientos) vive en el cliente.
- **Un archivo por dominio, con carga lazy:** cada pantalla tiene su propio archivo en `js/modules/` (módulos ES nativos; el despliegue los empaqueta con esbuild, ver `docs/rendimiento-arranque.md`; el puente global de `js/core/puente.js` deja sus nombres en `window` para lo que no se puede importar), con un despachador de eventos centralizado en `js/core/events.js` que reemplaza los `onclick` inline. Los 11 módulos de pantalla son grupos lazy (`js/core/lazy-loader.js`, `Loader.GROUPS`) que cargan bajo demanda al entrar a cada pantalla, con `Loader.ensureAll()` precargando los 11 en paralelo en segundo plano tras el primer dato real. `js/core/calc-helpers.js` expone un puñado de funciones puras de Mesada/TC/Préstamos/Spotify para que Inicio ("Necesita atención") no tenga que cargar esos módulos completos. Ver "Estructura de archivos" más abajo para el archivo de cada uno, y [`changelog/infraestructura-seguridad.md`](./changelog/infraestructura-seguridad.md) para el detalle de esa modularización; [`auditoria-tecnica.md`](./auditoria-tecnica.md) solo lista lo que sigue pendiente.

## Estructura de archivos — `js/core/`

Ver también "Estructura de archivos — `js/modules/`" y "Otros archivos" más abajo.

Todos viven en `js/core/` salvo que se indique lo contrario. Desde M6 **todos son módulos ES**: `js/main.js` (un solo `<script type="module">` en `index.html`) los importa en el orden de siempre, y cada archivo importa de forma explícita lo que usa de los que cargan antes (solo hacia atrás: así el orden de evaluación es el de `main.js` y no hay ciclos). Lo que no se puede importar (los módulos lazy, que cargan con `import()`; o una función que carga después y solo se llama al ejecutar) se llama por nombre suelto a través del **puente global** (`js/core/puente.js`: cada módulo deja sus funciones, constantes y clases en `window`; las `let` que otro archivo lee, con accesor). `umbrales.js`, `reglas.js`, `salud.js` y `plan-deudas.js` (lógica pura que también carga Node: notificaciones y tests) no importan el puente ni tocan `window`; `js/core/globales-logica.js` los deja en `window` dentro de la app. «módulo» = módulo ES de la app; «módulo (fuera)» = módulo ES que no pasa por `main.js` (Firebase, PIN…).

**Arranque y sincronización con Firebase**

| Archivo | Tipo | Qué hace |
|---|---|---|
| `firebase-init.js` | módulo | Inicializa Firebase (config, Auth, Firestore con caché offline multi-pestaña) y escucha `onAuthStateChanged` para arrancar la app o mostrar el login. Expone en `window._firebase` lo que usa el resto (incluido `runTransaction`, para leer el documento directo del servidor — ver `firebase-sync.js` — y `popupResolver`, que los popups de login/reautenticación reciben como tercer argumento). Auth usa `initializeAuth()`: con sesión previa (marca `mf_auth_hint` en `localStorage`, que mantiene `_onAuthState`) arranca SIN el iframe/gapi de Firebase Auth; sin marca, con el resolver precargado. |
| `firebase-sync.js` | módulo | Guardado en Firestore con debounce, detección de "sin cambios" (`_firebaseSaveToCloud`) y control de revisión: el documento lleva `rev` y el guardado es una transacción que solo se acepta si la nube sigue en la revisión que este dispositivo vio (si no, se carga la versión de la nube y lo local queda en `localStorage.mf_conflicto`; ver CHANGELOG 2026-11-06), carga inicial de datos, `onSnapshot` para sync entre dispositivos, indicador de estado de sync. **Regla que no se debe romper:** `_dataLoaded` (que habilita todo guardado) solo pasa a `true` con un payload leído bien (`_cargaConfiable`) o tras verificar contra el servidor que el documento no existe (`_verificarSinDocumento`); "sin documento" del listener nunca se cree tal cual, ni siquiera con `fromCache=false`. Mientras no haya confianza la app queda en modo lectura (ver `CHANGELOG.md`, sección "Arranque"). Al pasar a segundo plano (`visibilitychange`/`pagehide`) fuerza el guardado pendiente en vez de esperar el debounce (`_firebaseFlushSave`). |
| `historia.js` | módulo | Contrato de «historia» (M-02, etapa 1): `Historia.ubicar(id)` encuentra el registro de plata en `S` y dice su rama y su clave de borrado; el borrado genérico (`movimientos.js`) decide con eso y no con atributos del DOM. |
| `nube-rev.js` | módulo | La escritura con revisión de `usuarios/{uid}/data/finanzas` (M-20): `escribirConBase` lee la `rev` de la nube dentro de una transacción y solo escribe si sigue siendo la `base`; si no, devuelve el conflicto. Pura (sin `window`); la usa `firebase-sync.js` y la prueban `tests/nube-rev.test.js` (nube en memoria) y `tests-nube/` (Emulador de Firestore real, `npm run nube`). |
| `invariantes.js` | módulo | Registro único de comprobaciones de integridad (M-19): cada dueño del dato registra su regla (`saldos-libro` y `espejo-libro` en `cuentas-fuentes.js`, `personas` en `personas-core.js`, `clase` en `persistencia.js`, `estructura` e `ids-repetidos` en `validar-estado.js`). `Invariantes.verificar()` las corre todas (tarjeta «Integridad de tus datos» en Configuración) y `vigilar()` solo las baratas, desde `save()`. Pura, sin DOM; la deja global `globales-logica.js`. |
| `validar-estado.js` | módulo | Comprueba la forma del estado antes de escribir en la nube (listas, números finitos); lo importa `firebase-sync.js`. Pura. |
| `fusion.js` | módulo | Fusión de tres vías del estado (base, local, remoto), pura. La importa `firebase-sync.js` para unir los cambios de dos dispositivos que tocaron cosas distintas. Ver CHANGELOG 2026-11-20. |
| `respaldos.js` | módulo | Respaldos automáticos (sin `<script>` propio: lo importa `firebase-sync.js`). Ids, poda, copia del documento a la nube antes de pisarlo, almacén IndexedDB, fusión nube+dispositivo y lectura; todo lo externo entra por parámetros. Ver `respaldos-automaticos.md`. |
| `pin-bio.js` | módulo | Bloqueo con PIN de 4 dígitos (también con el teclado del PC) + biometría opcional local, sin passkey (WebAuthn/Face ID/huella) entre el login y la carga real de datos; además confirma con el PIN las acciones destructivas (`window._pinVerificar`, vía `pedirPinAntesDe()` de `js/core/utilidades-ui.js`). |
| `bootstrap.js` | módulo | Arranque mínimo: fecha del header, autosave silencioso cada 60s. |
| `async-css.js` | módulo | Activa el CSS de Font Awesome/Google Fonts (cargado con `media="print"` para no bloquear el render) una vez que termina de descargar. |

**Núcleo de estado y utilidades transversales**

| Archivo | Tipo | Qué hace |
|---|---|---|
| `el núcleo` | módulo | El corazón de la app: objeto de estado global `S`, `save()`, `refresh()` base, `escHtml()`, formateo de dinero (`fmtInput`, `parseMoney`), **el libro de movimientos** (`Libro`, la puerta única de saldos `sumarFuente`/`descontarFuente`/`ajustarSaldoCuenta`; ver `libro-de-movimientos.md`), la versión del esquema (`aplicarMigraciones`) y el resto de helpers puros que usa toda la app. |
| `events.js` | módulo | Despachador centralizado de clicks (`Events.on`/`attr`/`registerAll`) — reemplaza los `onclick` inline bloqueados por la CSP; un solo listener delegado en `document` para toda la app. |
| `html-tag.js` | módulo | Primitivo `` html`` `` que escapa por defecto cualquier valor interpolado — migración gradual, módulo por módulo, para cerrar de raíz el bug recurrente de `.innerHTML` sin escapar. |
| `calc-helpers.js` | módulo | Funciones de cálculo puras de Mesada, Tarjetas de Crédito, Préstamos (`getDeudorSaldo`) y Spotify (`spotifyPersonaPagadaVigente`) que Inicio necesita (para "Necesita atención"/salud financiera) en el primer render, sin tener que cargar esos módulos lazy completos. Los módulos de origen ya no las definen y las usan como globales: **todo test que cargue uno de ellos y las use tiene que cargar también `calc-helpers.js`** (ver `tests/README.md`). |
| `fuentes-filtro.js` | módulo | `FuentesFiltro`: decide qué cuentas se ofrecen cuando la plata SALE (saldo mínimo por flujo: $1 general, $50 Spotify, > $0 pagar TC con efectivo ≥ $1.000; TC solo con cupo disponible), `hayUtilizable` (¿hay de dónde sacar plata?) y `esTC` / `puedeRecibir` / `receptoras` (destinos que nunca pueden ser una TC). Carga después de `calc-helpers.js`. |
| `color-picker.js` | módulo | Un solo helper (`marcarColorSeleccionado`) para los selectores de color circulares, compartido por Cuentas, TC y Prestado. |
| `split.js` | módulo | Motor genérico de "split de fuentes": Mesada, MovEnc y Usar Parte comparten la misma lógica para dividir un monto entre varias cuentas. En todos los sheets que lo usan, ÷ solo se activa si el sheet ofrece al menos dos cuentas y no admite más filas que cuentas ofrecidas (`splitCuentasValidas`); la misma cuenta no se repite entre filas. |
| `diferencial.js` | módulo | Motor genérico de "margen dijo vs. real" (diferencia entre lo que correspondía y lo que realmente costó/se recibió), usado por 5 sheets distintos de varios módulos. |
| `wait-for.js` | módulo | `waitFor(checkFn, callback, opts)`: reintenta hasta que una condición se cumpla, en vez de que cada consumidor reimplemente su propio `setInterval` + contador. Un solo archivo para todos (antes había una copia aparte para los módulos de Firebase/PIN, mientras convivían scripts clásicos y módulos). |
| `ui.js` | módulo | `Ui`: registro único de ganchos del ciclo de vida de la interfaz. `Ui.hoja(id, fn, {fase})` (al abrir una hoja; `antes` puede devolver `false` para cancelarla), `Ui.pantalla(nombre, fn)`, `Ui.en(evento, fn)` / `Ui.emitir(evento)` para eventos libres (`modulos`, `atencion`, `persona-editada`, `fuente-alerta`). Misma key = reemplaza; cada gancho en su try/catch. Reemplaza a `hookGlobal()` y a los `openSheet = function(){…}`. Ver «Ganchos de hojas y pantallas» en arquitectura-archivos.md. |
| `cuenta-efectos.js` | módulo | `registrarMovimientoEspejo()`/`borrarMovimientoEspejo()`: el movimiento espejo en el historial de una cuenta (siempre en `S.movimientos`, con `fuente`). No toca saldos. |
| `periodo.js` | módulo | Definición única de "cuánto entró y salió en un mes" (`Periodo`): ingresos, gastos, rendimientos y balance, para Inicio, Análisis, Wrapped y el cierre de mes. |
| `nu-calc.js` | módulo | Cálculo puro de Nu: intereses de cajitas por tramos de tasa EA y CDTs (`calcC`, `calcCDT`, `nuTotal`). Sin DOM. |
| `movimientos.js` | módulo | `abrirDetalleMovimiento()`/`eliminarMovimiento()` — detalle y borrado de cualquier movimiento desde el feed general o el historial de una cuenta; transversal, no pertenece a un solo dominio. |
| `busqueda-global.js` | módulo | Buscador global sobre gastos, cajitas, cuentas, notas de encargos, movimientos y personas (una sola entrada por persona; deudores, «yo debo» e integrantes de Spotify se encuentran por el nombre de la persona) — transversal por naturaleza, no pertenece a un módulo. |
| `lazy-loader.js` | módulo | Motor de carga bajo demanda por pantalla (`Loader.ensure()`): descarga el JS de una pantalla recién cuando el usuario entra a ella, en vez de cargar todo de entrada. |

**Sheets, navegación y UI genérica**

| Archivo | Tipo | Qué hace |
|---|---|---|
| `navegacion.js` | módulo | Pila de hojas (`openSheet`/`closeSheet`) y `showScreen()` con carga lazy; lo que cada hoja/pantalla hace al abrirse lo registran los módulos con `Ui.hoja`/`Ui.pantalla`. |
| `modulos-activos.js` | módulo | `applyModulos()`: refleja `S.modulos` (Spotify, Mesada, saldo inicial) en la UI y emite `Ui 'modulos'`. |
| `eventos-base.js` | módulo | Eventos del esqueleto (nav inferior, botón +, diálogos) y enlace `data-s-bind` → `S`. |
| `sheet-behavior.js` | módulo | Gesto de cierre hacia abajo de un sheet y del menú «Más» (swipe-to-close) y panel de diagnóstico `#sheetdebug`. |
| `sheet-teclado.js` | módulo | Motor de sheets + teclado en celular: sube el sheet sobre el teclado con `translate`, muestra el campo enfocado y expone `focusSheetField`. Ver `docs/sheets-teclado.md`. |
| `wrapped-gate.js` | módulo | Decide si Wrapped está disponible en este momento (solo durante la ventana de enero, ver `wrapped.md`): muestra/oculta la tarjeta `#wrapped-promo` y le avisa a `Loader.ensureAll()` que no precargue el grupo lazy `wrapped` fuera de esa ventana, sin descargar el módulo real solo para saber si mostrarlo. |
| `mas-menu.js` | módulo | Abrir/cerrar el menú "Más", navegación desde sus ítems, y mostrar/ocultar Spotify/Mesada en ese menú según los módulos activos. |
| `gastos-fijos-progress.js` | módulo | Barra de progreso de "gastos fijos pagados este mes" en el panel de Gastos. |
| `sw-registro.js` | módulo | Registra `sw.js` (scope `./`), muestra el aviso «Actualizar» cuando hay una versión esperando y recarga una sola vez tras `SKIP_WAITING`. |
| `saldos-ocultos.js` | módulo | Ocultar/mostrar saldos (blur) con el botón del ojo; recuerda la elección en localStorage. |
| `arranque-ui.js` | módulo | Render de salud financiera/proyección/presupuestos tras cada `refresh()`, fade-in de la app, role/aria-label de las pantallas. |
| `formularios-ui.js` | módulo | Validación de montos grandes/negativos y foco automático del primer campo al abrir una hoja. |
| `personas-init.js` | módulo | Inicializa `_inyectarPersonaSheets()` una vez que los datos cargan. |

**Inputs y validación**

| Archivo | Tipo | Qué hace |
|---|---|---|
| `money-input.js` | módulo | Auto-formateo al escribir de los inputs de plata: `.money-input` (miles con puntos y decimales opcionales tras la coma) y `.miles-input` (enteros). Motor único `_montoFormatear`; el texto del campo es el valor, el cursor se mueve libre. |

## Estructura de archivos — `js/modules/`

Todos son módulos ES. Lo que varía es **cuándo** carga cada uno:

- **Eager** (3 de 15): tienen su `import` en `js/main.js`, cargan siempre, desde el arranque.
- **Lazy** (12 de 15): no están en `js/main.js` — `js/core/lazy-loader.js` los carga con `import()` bajo demanda, recién cuando el usuario entra a esa pantalla (`Loader.GROUPS`).

| Archivo | Carga | Qué hace |
|---|---|---|
| `inicio.js` | eager | Dashboard: patrimonio total, salud financiera, proyección, "Necesita atención" (`renderAttencion`), alerta de gasto alto. |
| `gastos.js` | eager | Gastos variables, con o sin tarjeta de crédito, con split de fuentes. |
| `personas.js` | eager | Sistema unificado de identidad (`S.personas`): colores, avatares, edición global compartida por Spotify/Encargos/Deudores/"Me deben". |
| `cuentas.js` | lazy (`cuentas`) | Nequi, efectivo, cajitas, cuentas personalizadas; también Nu (tasa/interés) y CDT. |
| `tarjetas-credito.js` | lazy (`tarjetas`) | Deuda de TC, pagos, fechas de corte, detalle de cada movimiento cargado. |
| `prestado.js` | lazy (`prestamos`) | Préstamos "Me deben"/"Yo debo", incluida su integración con Personas. |
| `encargos.js` | lazy (`encargos`) | Dinero que un tercero encarga guardar, separado de cualquier interés propio que genere. |
| `mesada.js` | lazy (`mesada`) | Mensualidad de papá y mamá, pagos parciales y deuda pendiente. |
| `spotify.js` | lazy (`spotify`) | Suscripción compartida: cobro a integrantes, pago al servicio, ganancia/pérdida del administrador. |
| `alcancia.js` | lazy (`alcancia`) | Ahorro tipo piggy-bank con desglose por origen del depósito. |
| `plata-comprometida.js` | lazy (`comprometida`) | Dinero ya destinado a un gasto futuro, para no contarlo como libre en el patrimonio. |
| `analisis.js` | lazy (`analisis`) | Vista consolidada: balance del mes, patrimonio, proyección, categorías, presupuestos. |
| `wrapped.js` | lazy (`wrapped`) | Resumen narrativo de mes/año. |
| `configuracion.js` | lazy (`config`) | Ajustes, exportar CSV, import/export de backup JSON (incluye la validación de estructura del backup, `_validarEstructuraJSON`). |
| `actividad-reciente.js` | lazy (`historial`) | Feed "Actividad reciente" — de solo lectura, como Inicio. |


## Otros archivos (raíz del proyecto)

| Archivo | Qué hace |
|---|---|
| `css/styles.css` | Hoja de estilos de toda la app. |
| `css/fa-subset.css` | Subconjunto de Font Awesome autoalojado (solo los íconos usados). |
| `sw.js` | Service Worker (PWA offline). **Precaché atómico por versión**: `install` baja TODO lo desplegable (`PRECACHE`) a la caché `mis-finanzas-v-<BUILD>` (si un archivo falla, la versión nueva no se instala y sigue la anterior) y `fetch` sirve la app SOLO de esa caché (`servirDeLaVersion`); `cacheFirst` para fuentes, `networkFirst` para el SDK de Firebase (`gstatic.com/firebasejs`). **Firestore, Identity Toolkit y SecureToken no pasan por el SW** (el canal de escucha es un stream largo: cachearlo fallaba con `Cache.put() ... network error`). Toda escritura en caché va por `guardarEnCache()`, con `.catch`. **No hay número de versión a mano**: en el repo `BUILD = 'dev'` y `PRECACHE = []`; el despliegue (`npm run build` → `dist/`, job `deploy` de `.github/workflows/ci.yml`) los sella con la huella del contenido (`scripts/sellar-sw.js`). |
| `scripts/` | Herramientas de desarrollo (no se despliegan): `generar-mapa.js` (genera `mapa-codigo.md`), `smoke-browser.js` (prueba de humo con jsdom), `equivalencia.js` (compara ingresos, gastos y patrimonio por mes sobre un backup real), `conciliacion.js` y `notificaciones/`. (Los verificadores de la conversión de estilos, `paso5/`, se retiraron el 2026-10-24 y no se conservan: solo servían con la versión «antes» de cada archivo, que tampoco se guardó. La guardia permanente es `tests/interfaz.test.js`.) |
| `tests/` | Pruebas con el test runner nativo de Node (`npm test`, ver `tests/README.md`). `interfaz.test.js` vigila que los archivos ya convertidos no vuelvan a tener `style=""`. |

---

## Principios que se repiten en toda la app

Aunque cada módulo se documenta por separado, hay reglas de diseño que atraviesan todos ellos:

- **Los movimientos financieros son siempre la fuente de verdad.** Ningún estado visual (un botón, un badge, un flag) debe guardar información propia — todo se deriva de los movimientos ya registrados. Esto evita que la interfaz se desincronice de la plata real.
- **El saldo de cada cuenta es siempre la suma de su libro (`S.libro`).** Todo cambio de saldo pasa por `sumarFuente`/`descontarFuente`/`ajustarSaldoCuenta`, que dejan su entrada con `origen`; nadie escribe `c.saldo` directamente. `save()` verifica la regla. Ver [`libro-de-movimientos.md`](./libro-de-movimientos.md).
- **El historial de TODAS las cuentas vive en una sola lista (`S.movimientos`, con `fuente`).** Ninguna cuenta tiene lista propia.
- **Todo dinero que se mueve por una acción de un módulo dentro de una cuenta (Nequi, efectivo, cajita, cuenta personalizada) deja un "movimiento espejo" visible en el historial de esa cuenta**, marcado como automático y protegido contra borrado directo desde ahí — solo se puede deshacer desde el módulo que lo originó. Así ninguna plata "aparece de la nada" en el historial de una cuenta.
- **Los selectores de "de dónde sale la plata" solo ofrecen lo utilizable:** cuentas con saldo suficiente para el flujo y tarjetas de crédito con cupo disponible (el cupo es obligatorio al crear una TC). Los selectores donde la plata *entra* nunca se filtran por saldo. La regla vive en `js/core/fuentes-filtro.js`; ningún módulo debe reimplementarla.
- **Las tarjetas de crédito nunca son un destino válido para dinero que entra** (mesadas, cobros de Spotify, encargos, préstamos que devuelven plata). Tiene sentido pagar *con* una TC porque genera deuda, pero no existe forma de "guardar" plata ajena o propia dentro de una TC.
- **Eliminar un registro siempre revierte exactamente los efectos de ese registro**, ni más ni menos — incluyendo casos donde la plata terminó repartida entre varias cuentas distintas a lo largo del tiempo (splits, abonos parciales, pagos adelantados).
- **Las decisiones que afectan dinero de otra persona (deudas, encargos, mesadas) requieren una acción explícita del usuario**, nunca se infieren automáticamente de un monto o una fecha.
- **El Sistema de Personas (`S.personas`) unifica la identidad** de las personas con las que hay relaciones financieras (familia, amigos) a través de los distintos módulos (Spotify, Encargos, "Me deben", Deudores), en vez de que cada módulo tenga su propio registro de nombres sueltos y desconectados entre sí.

## Módulos de la aplicación

| Pantalla | Qué hace |
|---|---|
| **Inicio** | Dashboard general: patrimonio total, alertas de "Necesita atención", resumen de plata comprometida |
| **Cuentas** | Saldos y movimientos de Nequi, efectivo, cajitas y cuentas personalizadas |
| **Gastos** | Registro de gastos variables, con o sin tarjeta de crédito |
| **Tarjetas de crédito** | Deuda de TC, pagos, fechas de corte y detalle de cada movimiento cargado |
| **Préstamos → Me deben** | Plata que otras personas te deben a ti |
| **Préstamos → Yo debo** | Plata que tú le debes a otras personas (`S.misDeudas`) |
| **Encargos** | Dinero que un tercero te encarga guardar (separa el capital ajeno de cualquier interés propio que genere) |
| **Mesada** | Mensualidad de papá y mamá, mes a mes, con manejo de pagos parciales y deuda pendiente |
| **Spotify** | Suscripción compartida: cobro a integrantes, pago al servicio, cálculo de ganancia/pérdida del administrador |
| **Alcancía** | Ahorro tipo "piggy bank" con distintos tipos de depósito y desglose por origen |
| **Plata Comprometida** | Dinero ya destinado a un gasto futuro (fijo o con fecha de pago), para no contarlo como libre en el patrimonio |
| **Análisis financiero** | Vista consolidada: ingresos, patrimonio real, proyección a 3/6/12 meses, salud financiera |
| **Wrapped** | Resumen narrativo de mes/año ("Tu resumen"): ahorro, gasto, patrimonio — solo datos inequívocamente propios |
| **Personas** | Sistema unificado de identidad, compartido por Spotify, Encargos, Deudores y "Me deben" |

## Estado de la documentación

Cada módulo se documenta en su propio `.md`, siguiendo la estructura definida en [`plantilla-modulo.md`](./plantilla-modulo.md). El historial de bugs corregidos de todos los módulos vive en un solo [`CHANGELOG.md`](./CHANGELOG.md) compartido, para que el documento de cada módulo se mantenga enfocado en cómo funciona hoy y no crezca indefinidamente con historia ya resuelta.

**Documentados (14 de 14 módulos):** Inicio (`inicio.md`), Cuentas (`cuentas.md`), Gastos (`gastos.md`), Tarjetas de crédito (`tarjetas-credito.md`), Préstamos — Me deben / Yo debo, un solo doc para los dos flujos (`prestado.md`), Encargos (`encargos.md`), Mesada (`mesada.md`), Spotify (`spotify.md`), Alcancía (`alcancia.md`), Plata Comprometida (`plata-comprometida.md`), Análisis financiero (`analisis-financiero.md`), Wrapped (`wrapped.md`), Personas (`personas.md`).

**Infraestructura transversal documentada:** Libro de movimientos (`libro-de-movimientos.md`): saldo de cada cuenta como suma de sus entradas, puerta única de saldos e historial único de cuentas.

**Sub-documentos de Inicio** (no son módulos de la tabla de arriba, pero tampoco caben dentro de `inicio.md` porque cada uno tiene su propia lógica de cálculo extensa, compartida con Análisis financiero): [`salud-financiera.md`](./salud-financiera.md) (`health-score-card`) y [`proyeccion-financiera.md`](./proyeccion-financiera.md) (`proyeccion-card`).

**Documentación de proyecto (no son módulos):**

| Archivo | Qué es |
|---|---|
| `plantilla-modulo.md` | La guía de estructura que siguen todos los `.md` de módulo — ver más arriba. |
| `guia-estilo-sheets.md` | Orden estándar de campos e inventario de sheets de toda la app. |
| `auditoria-tecnica.md` | Hallazgos técnicos **pendientes** de seguridad, arquitectura o rendimiento — lo ya resuelto vive en `changelog/infraestructura-seguridad.md`. |
| `CHANGELOG.md` | Historial de bugs corregidos y limpieza de código de todos los módulos, en un solo archivo compartido. |

`configuracion.js` y `actividad-reciente.js` (pantallas de utilidad/infraestructura, no un dominio financiero propio) tienen su propio documento: [`configuracion.md`](./configuracion.md) y [`actividad-reciente.md`](./actividad-reciente.md).
