# Revisión estructural de Mis Finanzas

> Documento de análisis y guía de implementación. **No se modificó nada del proyecto**: todo se leyó sobre una copia descomprimida en una carpeta temporal. Las dos mediciones que se mencionan (empaquetado con esbuild y carga del codec en Node) se hicieron también fuera del proyecto.
>
> Fecha de la revisión: 2026-12-01. **Actualizado el mismo día** con el zip `cambios-saldos`: la sección A (estado tras tus cambios) y el Anexo B (pendientes heredados) reemplazan a `pendientes.md` y `MEJORAS-NUEVAS.md`. Las secciones 0 a 6 son la revisión estructural original y siguen vigentes; sus mediciones (1 058 nombres, 433 guardas, 54 tests) son de la primera copia, y A.5 anota lo que cambió.

---

## A. Actualización 2026-12-01: estado tras tus cambios y reemplazo de `pendientes.md` y `MEJORAS-NUEVAS.md`

Esta sección y el **Anexo B** (al final) hacen que este archivo sea el único documento de pendientes: puedes borrar `pendientes.md` y `MEJORAS-NUEVAS.md` (ver «Qué borrar» en B.9). Lo demás del documento (M-01..M-21) es la revisión estructural original y **sigue vigente**: los cambios nuevos no tocaron su fondo (ver A.5).

### A.1 Respuesta corta a lo que preguntaste

Dijiste que solo faltaban «archivar personas» y «editar persona desde todos los módulos». Contrastado con el código del último zip (`cambios-saldos`):

- **Archivar personas: está hecho y funciona en lo principal, pero la reapertura automática NO funciona en la app real** (hallazgo de la segunda verificación, A.4 punto 1), y quedan más cabos (A.4). El que más pesa: **Spotify no tiene «sacar del plan sin borrar»**, y como pertenecer al plan impide archivar, quien está en Spotify no se puede archivar nunca sin borrarlo del plan.
- **Editar persona desde todos los módulos: hecho a medias.** Existe la hoja global «Editar persona» (nombre, color, apodo, notas) y la abren Personas y «Me deben». **«Yo debo» y «Encargos» siguen con su hoja propia** que cambia nombre (y color) de la persona; Spotify no edita a la persona (la cambia por el selector); Tarjetas, Mesada y Alcancía no tienen atajo.
- **No eran solo esos dos, y una de mis afirmaciones era demasiado optimista** (la reapertura automática, A.4 punto 1). Seguían abiertos, además: pruebas de Yo debo y del reparto en `_plan*` (P2, ya casi cubierto), tolerancias de Encargos (P5), archivar un encargo terminado (P4), tarjetas canceladas en cero (R4), `scripts/equivalencia.js` fuera de `package.json` (V4), el resto de guardas `typeof` (V1/V2), y todo lo de producto, pruebas manuales y decisiones tuyas que estaba en `pendientes.md` (ahora en el Anexo B).

### A.2 Qué ejecuté para comprobarlo

Sobre una copia aparte (no toqué tu proyecto): el zip `cambios.zip` + el zip `cambios-saldos` encima de lo anterior, más los archivos sueltos de la raíz, `npm ci`.

| Comprobación | Resultado |
|---|---|
| `node --test` (suite completa) | **1 370 de 1 370** |
| `npm run lint` | 0 errores, 18 avisos (igual que antes) |
| `npm run tipos` (`tsc`) | limpio |
| `npm run archivar` (Chromium real) | OK |
| `npm run buscador` (Chromium real) | OK |
| `npm run saldos` (Chromium real) | OK, 30 comprobaciones |

**No ejecuté:** `npm run navegador`, `npm run escenarios`, ni nada en un teléfono o con Firebase real. El zip `cambios-saldos` solo trae 55 archivos; lo que no cambió respecto a `cambios.zip` (buscador, CSV, Alcancía, Plata comprometida, gastos fijos, etc.) lo verifiqué leyendo el código de la copia fusionada.

### A.3 Estado de cada punto de `MEJORAS-NUEVAS.md`

Leyenda: **Hecho** = lo vi en el código y funciona como se pedía; **Parcial** = hecho pero con algo que falta; **Abierto** = no se hizo.

| Punto | Estado | Evidencia o lo que falta |
|---|---|---|
| **B1** orden de resultados del buscador | Hecho | `busqueda.js`: mejor coincidencia primero y, a igualdad, lo más reciente (`sort` estable); «Ver más» por grupo |
| **B2** buscar por monto, fecha y más entidades | Parcial | Monto (mín. 3 cifras; Alcancía **no** se encuentra por monto a propósito), fecha ISO parcial (`2026`, `2026-03`), gastos fijos e ingresos fijos. **Falta:** tarjetas de crédito, mesada, categorías, y mes en texto («marzo») |
| **B3** rendimiento por tecla | Hecho | debounce (`ESPERA_MS`) y función pura en `busqueda.js` |
| **B4** abrir el registro con carga perezosa | Hecho | `busqueda-global.js` espera `Loader.ensure(pantalla)` en vez de un `setTimeout` fijo |
| **B5** teclado y lectores de pantalla | Hecho | overlay con `role="dialog"`, `aria-modal`, `aria-label`; resultados como `<button role="option">` dentro de `role="listbox"`; flechas, Enter y Esc |
| **B6** pruebas del buscador | Hecho | `busqueda.js` es una función pura, `tests/busqueda.test.js` y `scripts/pruebas-buscador.js` |
| **B7** menores | Sin cambio | el overlay sigue usando `style=` inline (depende de la excepción de CSP ya documentada) |
| **E1** CSV solo de gastos | Hecho | `filasLibro` exporta todo el libro: «movimientos-cuentas-<fecha>.csv» |
| **E2** nombre del CSV engañoso | Hecho | `gastos-historial-<fecha>.csv` |
| **E3** inyección de fórmulas | Hecho | `escaparFormula` antepone `'` solo a texto (los montos numéricos no se tocan); `tests/exportar-csv.test.js` |
| **E4** `revokeObjectURL` inmediato | Hecho | se libera a los 10 s |
| **Archivar** (Personas, Prestado, Encargos) | Parcial | regla de cero y listas con «Ver archivados»: hecho. **Reapertura automática: no se ejecuta en la app real** (A.4 punto 1) |
| **Archivar** Spotify | Abierto | no hay «sacar del plan» sin borrar |
| **Archivar** Encargo terminado (P4) | Abierto | un encargo solo se oculta si su **persona** está archivada; un encargo en cero de una persona activa sigue en la lista para siempre y la única salida es eliminarlo |
| **Archivar** Tarjetas / R4 | Abierto | `estado: cancelada` solo cambia el distintivo; una tarjeta cancelada y en cero queda en la lista |
| **Editar** persona desde todos los módulos | Parcial | ver A.4 |
| **R1** pago de gasto fijo con fecha de otro mes | Hecho | el pago guarda `mesCubre` y el borrado lo usa (`gastos.js` ~l. 627–629, `movimientos.js` ~l. 746); datos viejos sin el campo caen al mes de la fecha |
| **R2** monto distinto al pagar un fijo | Hecho | `pgf-monto` es un campo editable, precargado con el monto fijo |
| **R3** bloqueo del PIN por reloj | Sin acción | límite aceptado (el PIN es un candado de pantalla) |
| **R5** avisos de presupuesto solo por dispositivo | Sin acción | menor |
| **S1** el log de Actions escribía nombres y montos | Hecho | `run.js` imprime solo `usuario <uid corto>: N item(s)` y conteos de tokens, ya no el texto del aviso |
| **S2** el cron se apaga a los 60 días | Hecho, no verificable aquí | `notificaciones.yml` termina con `gh workflow enable` diario (con `actions: write` solo ahí). Que GitHub cuente ese «enable» como actividad y reinicie el plazo es un truco conocido pero **no documentado oficialmente**: compruébalo a los ~60 días o cuenta con un commit ocasional. Si el workflow ya se hubiera desactivado, este paso no puede correr para reactivarlo |
| **S3** «borrar todo» sin copia previa | Hecho | `configuracion.js` ofrece descargar el JSON antes de borrar |
| **S4, S5** Alcancía y Spotify | Sin cambio | notas de diseño, no tareas |
| **P1** abono de «Me deben» mayor que el saldo | Hecho | `_errAbonoExcedeSaldo` se usa tanto en `_planAbonoNormal` como en `_planAbonoEncargo` («Solo te debe X…») y manda el exceso a «¿Pagaron de más?». Con prueba de regresión en `scripts/pruebas-saldos.js` (abono de 500 000 sobre 100 000, 1 peso de más, deuda ya saldada) |
| **P2** pruebas de `_plan*` | Casi hecho | `scripts/pruebas-saldos.js` (`npm run saldos`, Chromium real, en `ci.yml` y `subir.sh`) llama a `_planMovimiento` para abono, pago completo, perdón, préstamo mayor que la cuenta y extra sin monto. **Falta:** abono de Yo debo mayor que el saldo (`_planMovimientoMiDeuda`), reparto que no suma, abono desde encargo mayor que lo libre. Y esas pruebas corren en navegador, no en `npm test`: `tests/prestamos.test.js` sigue evitando las `_plan*` |
| **P3** borrar saldo inicial o entrada deja el encargo en negativo | Hecho | `encargoQuedariaNegativo` en `calc-helpers.js`, usado al borrar; `tests/saldos-no-negativos.test.js` (6 pruebas) y `npm run saldos` |
| **P4** archivar un encargo | Abierto | ver arriba |
| **P5** tolerancias distintas en Encargos | Abierto | `confirmarMovimientoEncargo` sigue con `0.5` fijo en el modo split y cero tolerancia en el modo simple |
| **P6** código triplicado de saldo por cuenta | Hecho | `encargoSaldosPorCuenta` en `calc-helpers.js`, incluye negativos |
| **P7** voseo («dejalo») | Hecho | «déjalo en $0…» |
| **T1** texto de «Tendencia en construcción» | Abierto | `inicio.js` ~l. 709 sigue diciendo «Vuelve en unos días…» sin decir cuándo estará lista |
| **U1** resto de `typeof parseMoney` | Casi | queda 1 aparición, en `formulario.js` l. 62 |
| **U4** tope y vista previa del CDT | Hecho | `0 < tasa <= 100` y la vista previa usa 9,25 solo si el campo está vacío (lo mismo que al guardar), ya no inventa valor para texto inválido |
| **V1** guardas `typeof` muertas | Parcial | con el mismo patrón de búsqueda, **481 → 299** (−182). Quedan sobre todo `wrapped.js` (26), `plata-comprometida.js` (13), `inicio.js` (8) y `alcancia.js` (7). Falta separar las legítimas (módulos lazy) de las muertas |
| **V2** lecturas `window.X` redundantes | Abierto | las asignaciones `window.X =` siguen en 164 (sin cambio); hay 26 lecturas `window.toast/fmt/closeSheet/save/refresh/sumarFuente/descontarFuente`. No repetí el análisis de cuáles son redundantes |
| **V3** fallback que borra la compra equivocada | Hecho | `tcBuscarCompraPorId`: solo por id, sin emparejar por descripción y monto; `tests/tarjetas-buscar-compra.test.js` |
| **V4** `scripts/equivalencia.js` | Abierto | sigue sin entrada en `package.json` ni en el CI |

### A.4 Archivar y editar persona: revisión de lo hecho

**Lo que está bien hecho (no tocar):**
- La regla vive en un solo sitio: cada relación declara `pendiente(registros)` dentro de `personas-core.js` y `Personas.pendientes(id)` las junta. Un módulo nuevo que registre su relación **no puede olvidarse** de la regla de «solo en cero».
- «Me deben» y «Yo debo» (saldo ≠ 0), «Encargos» (plata guardada) y «Spotify» (pertenecer al plan) impiden archivar y el diálogo dice qué falta.
- Las listas de Prestado (las dos direcciones) y Encargos ocultan a la persona archivada **solo si está en cero**, con «Ver archivados (N)» y marca «Archivada»: plata nunca se esconde.
- `Personas.reabrirConPendientes` reutiliza `restaurar`, así que respeta la regla de nombre duplicado. **Pero hoy no se ejecuta en la app real** (ver el punto 1 de abajo).
- Aunque la reapertura falle, la red de seguridad central sí funciona: las listas de Prestado y Encargos ocultan solo a quien está en cero, así que **una cifra nunca se esconde**.
- Pruebas: `tests/personas-core.test.js` (tabla de casos) y `scripts/pruebas-archivar.js`, que corre en Chromium real y ya está en `ci.yml` y `subir.sh`. Cubren la regla de cero y las listas; **no** cubren la reapertura por los caminos reales (punto 1 de abajo).

**Lo que mejoraría o falta (de más a menos importante):**
1. **La reapertura automática nunca se ejecuta en la app real (hallazgo de la segunda verificación).** `reabrirConPendientes` solo se llama desde `setEstado` (`estado.js`), y `setEstado` solo lo usan `conEstadoAislado` (un estado temporal de comparación) y los tests. Los caminos reales **no pasan por `setEstado`**: cargar (`persistencia.js` `load()`), importar o restaurar (`configuracion.js` ~l. 392) y fusionar con la nube (`firebase-sync.js` ~l. 279 y ~848) reemplazan el contenido de `S` en el sitio con `Object.assign` y llaman solo a `Libro.hidratar`. Efecto: una archivada que recibe plata por otro dispositivo o por una importación **sigue archivada** (fuera de los selectores y de la lista de Personas) aunque sus préstamos sigan visibles en Prestado. Además `tests/personas-core.test.js` y `scripts/pruebas-archivar.js` pasan porque llaman a `reabrirConPendientes` o `setEstado` a mano: **prueban la función, no que la app la use**. Arreglo: llamar a `Personas.reabrirConPendientes(S)` justo después de cada `Libro.hidratar(S)` de esos tres sitios (o moverlo a una función única «después de cargar el estado»), y una prueba que importe un respaldo con una archivada con saldo y compruebe que queda activa. Prioridad Media: no esconde dinero, pero la regla 4 no se cumple.
2. **Una archivada puede volver a tener plata sin salir de «archivada» ni siquiera con un solo dispositivo (comprobado en el código y con el estado en Chromium; no pulsé los botones).** Archivas a Ana (en cero), abres «Ver archivados» en Prestado, tocas su fila y le registras un préstamo: no hay ningún bloqueo ni aviso (`prestado.js` solo mira `archivada` al pintar la lista). Resultado (comprobado añadiendo el movimiento al estado en Chromium): Ana con saldo, `archivada: true`, fuera de los selectores y de la lista de Personas, pero visible en Prestado. Es el mismo defecto del punto 1, solo que por el uso normal. Arreglo conjunto de los puntos 1 y 2: una sola función «esta persona recibió movimiento» que llame a `Personas.restaurar` (o, al abrir el detalle de una archivada, avisar «está archivada: restáurala para registrarle algo»), y `Personas.verificar` que marque «archivada con pendientes» (hoy devuelve vacío en ese caso).
3. **Crear una persona con el nombre de una archivada abre un duplicado y bloquea la restauración (reproducido).** `buscarPorNombre` mira solo a las activas a propósito («un nombre de una persona archivada se puede volver a usar»). Si luego la vieja Ana recibe plata, `restaurar` devuelve `duplicado` y `reabrirConPendientes` no puede reabrirla: quedan dos «Ana» y la vieja atrapada como archivada con saldo. Con el cero obligatorio al archivar es poco probable, pero se combina con los puntos 1 y 2. Propuesta: al crear con el nombre de una archivada, preguntar «Ya existe Ana (archivada): ¿restaurarla?».
4. **`conEstadoAislado` ya no es inocuo.** Como `reabrirConPendientes` está en `setEstado`, y `conEstadoAislado` (usado por `huella.js` y `cierre.js`) llama a `setEstado(copia)` y luego a `setEstado(original)`, **hoy es el único camino en que la reapertura corre en la app real**: durante un cierre de períodos o una huella puede reabrir en silencio, en memoria y sin guardar, personas del estado real. Mover la llamada fuera de `setEstado` (punto 1) arregla esto también y deja a `conEstadoAislado` con su contrato de «no cambia nada».
5. **Spotify sin «sacar del plan».** Hoy la única forma de quitar a alguien del plan es borrar al integrante, y eso pierde su historial de pagos. Propuesta: un estado `activo` (o fecha de salida) en el integrante, con la misma regla (sin período pendiente); `pendiente` de la relación `spotify` cuenta solo integrantes activos. Mientras no exista, **las personas del plan no se pueden archivar**.
6. **La reapertura automática, aunque se ejecutara, no avisa ni guarda.** Habría que mostrar «Ana volvió a Personas porque tiene un saldo pendiente» (la regla 4 de `MEJORAS-NUEVAS` pedía «automático y explícito»).
7. **Archivar solo se puede desde la ficha de Personas.** El plan pedía también el botón en el detalle de la deuda y del encargo. Es cómodo, no un defecto.
8. **Mesada no declara `pendiente`.** Una persona vinculada a Papá o Mamá se puede archivar aunque haya una mesada por pagar. Si la mesada pendiente cuenta como plata, falta su regla; si no, anotarlo en `docs/mesada.md`.
9. **Buscador y personas archivadas** (punto 5 de `MEJORAS-NUEVAS`, que había dejado fuera). Hoy el buscador **omite a la persona archivada** (`busqueda.js`, «las archivadas no salen») pero **sí encuentra sus movimientos** de Yo debo (y el resto de registros por su texto), así que el resultado es inconsistente: encuentras «Mov. · Ana» y no a Ana. Recomendación: **mostrar a las archivadas en la búsqueda, marcadas «Persona archivada» y después de las activas**, igual que ya se hace con las cuentas («Cuenta archivada»). Razón: archivar sirve para ordenar las listas, y buscar es justo la forma de encontrar algo viejo; esconderlo ahí lo vuelve inalcanzable salvo entrando a «Ver archivadas». **No lo haría una opción en Ajustes**: añade una configuración más, hay que mantenerla en pruebas y casi nadie la cambiaría. Esfuerzo mínimo (quitar el `return` y añadir la etiqueta y el orden) más una prueba en `tests/busqueda.test.js`. Verifiqué el código de la búsqueda de personas y el de Yo debo; no ejecuté el caso.
10. **Tarjetas** no usan personas, así que no entran en esta regla: sigue pendiente la decisión de R4 (archivar una tarjeta cancelada y en cero).

**Editar persona: lo que hay y lo que falta**

| Dónde | Qué pasa hoy |
|---|---|
| Personas (ficha) | hoja global: nombre, color, apodo, notas |
| Me deben | abre la misma hoja global (`editarDeudorActual` → `abrirEditarPersonaGlobal`) |
| Yo debo | **hoja propia** (`guardarEditarMiDeuda`): nombre, color y la tasa E.A. de la deuda; llama a `Personas.editar` |
| Encargos | **hoja propia** (`guardarEditarEncargo`): nombre de la persona y nota del encargo |
| Spotify | no edita a la persona: cambia de persona con el selector |
| Tarjetas, Mesada, Alcancía | sin atajo |

Lo que propuse en `MEJORAS-NUEVAS` (§3) y sigue vigente: una sola hoja «Editar persona»; las hojas de Yo debo y Encargos editan **solo lo suyo** (tasa; nota) y llevan un botón «Editar persona» que abre la global. Hecho el atajo, se retira el campo nombre/color de esas hojas. Esfuerzo bajo (2 hojas). Con eso queda un solo punto de validación de nombre duplicado y se acaba el efecto sorpresa de que editar un encargo renombre a la persona en toda la app.

### A.5 Efecto sobre las mejoras M-01..M-21

Ninguna de las 21 cambió de fondo. Lo que se movió:

| Mejora | Cambio observado |
|---|---|
| M-02 puente global | guardas `typeof` 481 → 299 con el mismo patrón; `exponerGlobales` pasa de 1 058 a 1 071 nombres y de 67 a 68 archivos (crece por las funciones nuevas: el trinquete que no deja subir ese número, propuesto en M-02, sigue sin existir) |
| M-05 tests y `tsc` | 54 → 56 archivos de test; 1 370 pruebas |
| M-06 Firebase | **sin cambio**: la config sigue en `firebase-init.js` y `notificaciones-push.js`, y `index.html` sigue cargando el SDK compat. (En `pendientes.md` la marca «hecho» de §5.3 significa «verificado», no «resuelto»: ver B.0) |
| M-13 archivos gigantes | **sin partir**: `wrapped.js` 4 292 → 4 280, `encargos.js` 3 464 → 3 477, `prestado.js` 2 931 → 2 944 líneas (las dos últimas crecen por archivar) |
| M-19 `mapa-codigo.md` | sin cambio (sigue versionado solo porque ya estaba rastreado) |
| M-20 CI | `ci.yml` suma `npm run archivar`; `subir.sh` también |

Las pruebas nuevas de navegador (`archivar`, `buscador`, `saldos`) reutilizan `scripts/lib/navegador.js`, que es la dirección correcta: el arnés único de B.3 (8.5, punto 5) solo falta para `pruebas-navegador.js`.

---

## 0. Alcance y método

**Qué se revisó:** `index.html` (5 074 líneas), `js/` (63 archivos en `core/`, 16 en `modules/`, `main.js`; ≈ 41 000 líneas), `css/`, `sw.js`, `manifest`, `firestore.rules`, `scripts/`, `tests/` (≈ 16 800 líneas), `.github/`, `docs/`, `package.json`, `tsconfig.json`, `eslint.config.js`, `subir.sh`, `.gitignore` y `mapa-codigo.md`.

**Cómo:** lectura completa de la infraestructura (`main.js`, `puente.js`, `lazy-loader.js`, `events.js`, `refresh.js`, `cuenta-efectos.js`, `split.js`, `diferencial.js`, cabeceras de `firebase-init/sync`, `pin-bio`, SW, CI, scripts de build/lint/test) y lectura dirigida del resto con búsquedas (conteos, comparación de funciones equivalentes entre módulos, tamaños). **No leí línea por línea los 41 000 líneas de código**; los módulos grandes (`wrapped`, `encargos`, `prestado`, `cuentas`, `nu`, `spotify`) los analicé por estructura, nombres de funciones y fragmentos comparados. Donde una afirmación depende de algo que no verifiqué a fondo, lo digo con «parece» o «verificar».

**Qué no se ejecutó en la primera revisión:** la suite de tests, los humos ni Playwright (en la actualización de la sección A sí se ejecutaron: ver A.2). Los números de la app (líneas, conteos) salen de búsquedas sobre el código; los de peso salen de la medición descrita en §6.

**Qué no venía en los adjuntos:** `icons/`, `.nvmrc`, `functions/` y los `.md` de la raíz ignorados por git (`pendientes.md`, etc.). Lo que dependa de ellos queda marcado.

---

## 1. Veredicto

La app está **mucho mejor construida de lo habitual en un proyecto personal**, y eso conviene decirlo antes de criticar:

- Dominio bien pensado: **libro de movimientos con puerta única** (`sumarFuente/descontarFuente`), saldo derivado en centavos, reversiones en vez de borrados, fusión de 3 vías entre dispositivos, cierre de períodos, protección por antigüedad.
- Ya existen los mecanismos generales correctos: `Events` (delegación por `data-action`), `Refresh.registrar`, `Ui.hoja/pantalla/en`, `Formulario`, `Fecha`, `Reglas` (compartida con el push), `Personas` como tabla única, `Libro.origen`, `Reversibles`.
- Disciplina de calidad rara: 54 archivos de test, humos en jsdom, pruebas en navegador real con axe, 56 escenarios generados, trinquetes de convenciones y CSS, ESLint de globales, CI que bloquea el despliegue.

**El diagnóstico principal en una frase:** el proyecto migró la *sintaxis* a módulos ES, pero no la *semántica*. Sigue siendo, en la práctica, un único ámbito global de scripts clásicos con `import`/`export` por encima.

Casi todo lo que hoy es incómodo es un síntoma de eso:

| Síntoma | Dato medido |
|---|---|
| Se publican nombres en `window` con `exponerGlobales` | **1 058** nombres, **455** con prefijo `_` («privado», pero llamado desde otros archivos) |
| Guardas defensivas `typeof X === 'function'` | **433**, incluidas 22 de `toast` (que carga de entrada) |
| El orden de `main.js` es contrato, y un test lo vigila | 60 `import` ordenados a mano |
| Existe `calc-helpers.js` solo para que Inicio no dependa de módulos lazy | 20 funciones de Mesada/TC/Préstamos/Spotify viven en el núcleo |
| Los tests no cargan los módulos reales: quitan `import`/`export` con regex y los concatenan en un `vm` | `scripts/modulos-a-clasico.js`; 39 archivos de test usan `loadApp` |
| `tsc --checkJs` cubre solo 13 archivos | la doc dice que el resto «no se puede sumar hasta que sean imports» |
| La carga «lazy» precarga todo en segundo plano | `ensureAll()` baja los 13 grupos (salvo `cierre`, Wrapped fuera de enero y los módulos apagados) tras `appDataLoaded` |

Segundo hallazgo grande: **tres representaciones del mismo dinero** (libro, espejo en `S.movimientos`, registro del módulo) y un historial de cuenta que se **reconstruye al leer** desde 6+ fuentes (§4, M-11).

Tercero: **el código de sesión y sincronización** (`firebase-init`, `firebase-sync`, `pin-bio`) conserva la forma de los antiguos scripts inline: estado compartido por ~40 banderas en `window`, arranque coordinado con reintentos y temporizadores de 5 s y 8 s.

Lo demás son duplicidades concretas (entrar/sacar de una cuenta, «operaciones posteriores», Me deben/Yo debo gemelos, pickers de fuente), cuatro archivos gigantes, un `index.html` con la mitad de su peso en hojas, y documentación que ya se desfasó del código.

**No recomiendo** migrar a un framework, cambiar de backend ni fragmentar el documento de Firestore ahora (ver §5).

---

## 2. Resumen priorizado

Esfuerzo: **XS** (< 1 h), **S** (horas), **M** (1–3 días), **L** (semanas, por pasos), **XL** (varias semanas).

| # | Mejora | Prioridad | Esfuerzo | Depende de |
|---|---|---|---|---|
| M-01 | Paso de build con esbuild (minificar, empaquetar, nombres con hash) | **Alta — hacer primero** | M | — |
| M-02 | Cerrar la migración a módulos ES: eliminar el puente global | **Crítica (estructural)** | L | M-01 recomendado |
| M-03 | Decidir qué carga lazy de verdad y qué no | **Alta** | M | M-01 |
| M-04 | Capa de sesión y sincronización con arranque explícito | **Alta** | L | — (mejor tras M-05) |
| M-05 | Tests sobre los módulos reales y `tsc` más amplio | **Alta** | L | M-02 |
| M-06 | Un solo SDK de Firebase y una sola config | Media | S | — |
| M-07 | `entrarEnCuenta` / `sacarDeCuenta`: puerta única con espejo | Media-Alta | S | — |
| M-08 | Protección por antigüedad: un mecanismo y un cálculo | Media | M | — |
| M-09 | Me deben / Yo debo: dejar de mantener dos implementaciones | Media | M-L | M-05 |
| M-10 | Partes, splits y previews: terminar de unificar | Media | M | — |
| M-11 | Libro ↔ espejo ↔ registro de módulo: evaluar derivar el historial del libro | **Evaluar (alto potencial)** | XL | M-02, M-05 |
| M-12 | Selectores de fuente/destino compartidos | Media-Baja | M | — |
| M-13 | Dividir los archivos gigantes en carpetas por módulo | Media-Alta | L | M-02 |
| M-14 | Reorganizar `core/` por responsabilidad y fusionar microarchivos | Media | M | M-02 |
| M-15 | El HTML de cada módulo viaja con el módulo | Media | L | M-01, M-03 |
| M-16 | CSS por componente y CSS crítico generado | Media | M | M-01 |
| M-17 | Documentación y comentarios: referencias rotas, obsoletas, historia fuera del código | Media | M | — |
| M-18 | Utilidades locales que duplican las del núcleo y renombres accidentales | Baja | S | — |
| M-19 | Un solo codec de payload y `mapa-codigo.md` bien ubicado | Baja (rápido) | XS | — |
| M-20 | CI y Dependabot | Baja | S | M-01 |
| M-21 | Payload de Firestore como `Bytes` | Opcional | S | — |

---

## 3. Hoja de ruta sugerida

**Fase 0 — Limpieza barata (1–2 días).** M-19, M-17 (solo lo roto y lo falso), M-18, M-06.

**Fase 1 — Cimientos (3–5 días).** M-01 con el código actual sin tocar. Da peso, hashes de caché y la base para todo lo demás. Es aditivo: `dist/` cambia, las fuentes no.

**Fase 2 — La migración de fondo (semanas, módulo por módulo, con tests en verde en cada paso).** M-02 junto con M-05 y M-03. Después, M-14 (reorganizar `core/`), porque con imports reales mover archivos deja de ser peligroso.

**Fase 3 — Sesión y datos críticos.** M-04, con los tests ya apuntando a módulos reales.

**Fase 4 — Duplicidades de dominio.** M-07, M-08, M-10, M-12, y después M-09 y M-13.

**Fase 5 — Decisiones con prototipo.** M-11 (hacer primero un *spike* con Mesada), M-15, M-16.

Cada fase deja la app funcionando y desplegable; ninguna exige migrar datos.

---

## 4. Detalle de cada mejora

---

### M-01 · Paso de build con esbuild (minificar, empaquetar, nombres con hash)

**Situación actual**
- `docs/auditoria-tecnica.md` lista como pendiente «Minificar JS (~120 KiB)» y «Cache TTL de GitHub Pages: limitación estructural, no un bug», y justifica no tener bundler porque «GitHub Pages sirve los archivos tal cual se suben».
- Esa razón ya no aplica: **el despliegue ya pasa por un build** (`scripts/preparar-despliegue.js` copia a `dist/` y `sellar-sw.js` sella el SW; el job `deploy` de `ci.yml` publica `dist/` con *GitHub Actions*, no desde la rama).
- Hoy se sirven 2,42 MB de JS sin minificar (**706 KB gzip**) en ≈ 80 archivos sueltos, con TTL de 10 min.
- El `<style>` crítico de `index.html` se mantiene copiado a mano «a propósito» para no tener una segunda fuente de verdad (líneas 118–298).

**Medición real** (esbuild sobre el código actual, sin modificarlo; solo tamaño, no se probó el comportamiento):

| | Sin minificar | Minificado y empaquetado |
|---|---|---|
| Todo (núcleo + 16 módulos + huella/cierre) | 2 418 KB / **706 KB gzip** | 973 KB / **294 KB gzip** |
| Solo lo que arranca (`main.js` y su grafo) | — | 300 KB / **98 KB gzip** |

Es decir, **−60 % de bytes de red** con una herramienta de un solo archivo de configuración, y el código fuente actual ya es empaquetable tal cual (los `import` resuelven).

**Mejora propuesta**
1. Añadir `esbuild` como devDependency y un `scripts/build.js` que reemplace la copia de `preparar-despliegue.js`:
   - JS: `entry = js/main.js` (+ los módulos lazy que se mantengan como puntos de entrada de `import()`), `--bundle --splitting --format=esm --minify --entry-names=[dir]/[name]-[hash]`; marcar como externas las URL de `gstatic.com`.
   - CSS: empaquetar y minificar `css/*` con hash.
   - Reescribir `index.html` en `dist/` con los nombres con hash (una plantilla simple).
   - `sellar-sw.js` ya enumera `dist/`: seguirá funcionando; con nombres hasheados la huella cambia sola.
2. Cambiar en `lazy-loader.js` el `import(url)` por una tabla con rutas literales (`wrapped: () => import('../modules/wrapped.js')`): esbuild no puede seguir un `import()` con URL calculada.
3. **Las fuentes no cambian**: en desarrollo sigue sirviéndose `js/` sin empaquetar (los módulos ES funcionan directo), y los tests siguen apuntando al código fuente.
4. Generar el CSS crítico en el build (ver M-16): al desaparecer la copia manual, desaparece el argumento de la «segunda fuente de verdad».

**Justificación**
- Resuelve de una vez las dos pendientes de rendimiento de la auditoría (minificar y caché), porque un nombre con hash se puede cachear sin riesgo.
- Es el primer paso de todo lo demás y no tiene riesgo para el código de la app.

**Impacto y alcance:** `scripts/preparar-despliegue.js`, `scripts/sellar-sw.js`, `.github/workflows/ci.yml` (el paso «Armar dist/»), `package.json`, `lazy-loader.js`; `index.html` solo como plantilla. Los tests `sesion-y-despliegue.test.js` / `sw.test.js` que validan el sellado deberán ajustarse.

**Prioridad: Alta, hacer primero.** Bajo riesgo, beneficio inmediato y medible, y destraba M-03, M-15 y M-16.

---

### M-02 · Cerrar la migración a módulos ES: eliminar el puente global

**Situación actual**
- `js/core/puente.js` publica en `window` todo lo que cada archivo exporta (`exponerGlobales`: **1 058 nombres**). Los archivos *además* se importan unos a otros de forma explícita (p. ej. `calc-helpers.js` es importado por 20 archivos), de modo que cada módulo hace **dos** cosas para lo mismo: importa lo que necesita y publica lo que ofrece.
- Para llamar «hacia adelante» o a un módulo lazy se usa el nombre suelto con `typeof`: **433** guardas. Varias son ruido (22 `typeof toast === 'function'` en el núcleo, aunque `toast` carga de entrada).
- El orden de `main.js` es contrato: «un archivo solo puede importar de los que van ANTES (un test lo vigila)». Con módulos ES reales el motor resuelve el orden por el grafo; aquí se mantiene a mano.
- 455 de los 1 058 nombres publicados empiezan con `_` y se llaman desde otros archivos (p. ej. `_cuentaOperacionesPosteriores`, `_tcOperacionesPosteriores`, `_origenLibro*`): el guion bajo no comunica nada.
- Toda la infraestructura de prueba parte de la premisa «todos los nombres de nivel superior son únicos, así que unir los archivos en un solo ámbito da el mismo comportamiento» (`scripts/modulos-a-clasico.js`).
- Consecuencias sobre el diseño: `calc-helpers.js` existe solo porque los módulos lazy no se pueden importar (`arquitectura-archivos.md` §3–4); `globales-logica.js` y `bootstrap.js` existen por el mismo motivo; `jsdom` necesita un gancho `window.__cargarModulo` porque no soporta `import()`.

**Mejora propuesta** (incremental, módulo por módulo, con la suite en verde en cada paso)
1. Elegir un módulo (p. ej. `mesada.js`) y quitarle `exponerGlobales`. Correr `npm run lint`: el `no-undef` de ESLint ya existente marca **exactamente** los consumidores que dependían del global; cada uno recibe su `import`.
2. Donde aparezca un ciclo real («hacia adelante»), resolverlo con los registros que **ya existen** (`Refresh.registrar`, `Ui.en/hoja/pantalla`, `Events.on`, `Loader`) en vez de nombres sueltos; es el mismo patrón que ya se usa y que `docs/arquitectura-archivos.md` prescribe.
3. Borrar las guardas `typeof` que apuntan a código de carga inmediata. Las que apunten a un módulo realmente lazy pasan a `await Loader.cargar('x')` o a un `import()` literal.
4. Renombrar al exportar: nombres públicos sin `_`; el `_` queda para lo privado del archivo (que ya no necesita exportarse).
5. Dejar **una** superficie global intencional y documentada para depuración y pruebas de navegador (por ejemplo `window.__mf = { S, Libro, … }`). Verificar qué usan hoy `scripts/pruebas-*.js`, `smoke-*.js` y `escenarios/*` por nombre global; probablemente se pasen a esa superficie.
6. Al final: borrar `puente.js`, `globales-logica.js`, `modulos-a-clasico.js` (y `PRELUDIO`), el gancho `__cargarModulo`, el modo `permissive` de `load-app.js` y el test de orden de `main.js` (ya no hace falta: el orden lo da el grafo).

**Justificación**
- Un `import` faltante pasa a ser **un error en el momento**, no un `undefined` silencioso (hoy `permissive` convierte lo no definido en no-op; `arquitectura-archivos.md` advierte que «la omisión no falla: da resultados en silencio»).
- Desbloquea la comprobación de tipos del resto de la app (M-05), la reorganización de carpetas sin miedo (M-14) y la partición de archivos grandes (M-13).
- Reduce ~430 guardas, ~1 000 nombres publicados a mano, varios archivos de infraestructura y varias convenciones que hoy se vigilan con tests.
- Mejora la legibilidad: leer el encabezado de un módulo dice de qué depende (hoy hay que adivinarlo por los `typeof`).

**Impacto y alcance:** todos los archivos de `js/`; `tests/support/*`, `scripts/modulos-a-clasico.js`, `scripts/lint-globales.js` (concatena todo en `.lint/todo.js` por la misma razón; con imports reales ESLint puede analizar archivo por archivo), `scripts/jsdom-modulos.js`, `scripts/smoke-*.js`, `tests/modulos-es.test.js`, `tests/secuencias-modulos.test.js`, `tests/convenciones.test.js` (partes).

**Riesgos y cómo acotarlos**
- Efectos de carga que dependen del orden (registros con `Events.registerAll`, `Ui.hoja`, los «parches» de `navegacion.js` sobre `gastos.js` que menciona la cabecera de `main.js`): hacerlos explícitos con un `registrar()` exportado que `main.js` invoca en orden; no depender de efectos colaterales al importar.
- Ciclos: ESM tolera ciclos solo si no se usan valores en tiempo de carga. Si un ciclo aparece, es una señal de que falta un registro, no de que haya que volver al global.
- Hacerlo por capas: primero hojas del grafo (lógica pura, `fecha`, `umbrales`), luego núcleo, luego módulos.

**Prioridad: Crítica.** Es la mejora estructural con mayor retorno; casi todo el resto del informe es más barato y más seguro después de ella.

---

### M-03 · Decidir qué carga lazy de verdad y qué no

**Situación actual**
- `Loader.GROUPS` define 13 grupos. `ensureAll()` los baja **todos** en `requestIdleCallback` tras `appDataLoaded` (excepto `cierre`, `wrapped` fuera de enero y `mesada`/`spotify` con el módulo apagado). O sea: tras unos segundos, la persona ya descargó casi todo.
- El costo de ese esquema es alto y permanente: guardas `typeof`, `calc-helpers.js`, la bandera `_appFullyLoaded` (Inicio no puede comparar su «huella de atención» hasta que termine la precarga), `refresh()` + `applyModulos()` extra al final de la precarga, y HTML de cada pantalla/hoja duplicado como estático en `index.html` para que exista antes de cargar el módulo.
- El encabezado de `lazy-loader.js` sigue diciendo «Piloto: alcancia y comprometida… el resto de las pantallas sigue cargando de entrada», que ya no es cierto.
- Con la medición de M-01: **todo** minificado pesa 294 KB gzip; lo que arranca, 98 KB.

**Mejora propuesta**
- Tras M-01 y M-02, **decidir por módulo con datos**: si un módulo pesa poco y se usa casi siempre, va en el bundle principal (sin `Loader`, sin guardas). Solo se mantiene lazy lo que cumpla las dos condiciones: pesa mucho **y** se usa rara vez.
- Candidatos claros a seguir lazy: `wrapped` (235 KB sin minificar, solo enero), `cierre`/`huella`, y posiblemente `analisis` y `configuracion`. Candidatos a ir de entrada: `cuentas`/`nu`, `prestado`, `encargos` (dominio central, imprescindible para el cálculo de patrimonio y Atención).
- Para los lazy que queden: un único contrato `await Loader.cargar(grupo)`; sin `ensureAll()` (si de verdad es lazy, no se precarga todo).

**Justificación:** hoy la app paga el costo de complejidad del lazy-loading sin obtener su beneficio. Una carga mejor no necesita un `Loader` de 330 líneas para 13 grupos.

**Impacto y alcance:** `lazy-loader.js`, `calc-helpers.js` (sus funciones vuelven a su módulo de dominio), `navegacion.js`, `inicio.js`, `refresh.js`, `index.html` (menos HTML duplicado), `tests/secuencias-modulos.test.js`.

**Prioridad: Alta**, pero **después** de M-01 (para medir) y en paralelo con M-02.

---

### M-04 · Capa de sesión y sincronización con arranque explícito

**Situación actual**
- `firebase-init.js`, `firebase-sync.js` y `pin-bio.js` se cargan como `<script type="module" async>` aparte de `main.js` («sin garantía de orden», dicen sus propios comentarios). Como no se puede asumir quién llega primero, se coordinan con banderas y temporizadores:
  - `onAuthStateChanged` llama a `window._pinGate` si existe; si no, marca `window._pendingPinGate = true` y arma un temporizador de **5 s** que arranca la app sin PIN.
  - El botón de login se habilita con un temporizador de **8 s** si `authgate` no se registró.
  - `waitFor` reintenta registros de `Events` y de `refresh`.
- El estado compartido de la sincronización vive en `window`: `_firebaseUser`, `_dataLoaded` (24 usos fuera del propio archivo), `_lastSavedPayload`, `_lastSavedAt`, `_revNube`, `_revEnVuelo`, `_firebaseSaveTimer`, `_firebaseCacheFallbackTimer`, `_syncConfirmTimer`, `_ultimaEscrituraPropia`, `_baseAntesDeEscribir`… **187 referencias a `window`** solo en `firebase-sync.js`.
- `firebase-sync.js` (1 306 líneas) conserva la indentación y el estilo de un script inline pegado dentro de un módulo; mezcla en un archivo: estado de sync en pantalla, escritura con debounce y revisiones, resolución de conflictos y fusión, copias de seguridad previas, lectura inicial, cierre de mes, inicio/cierre de sesión y borrado de cuenta con su overlay.
- `pin-bio.js` (600 líneas) es una IIFE con un SHA-256 escrito a mano, su estado en variables del cierre y sus puntos de entrada en `window._pin*`. Sus marcadores `INICIO-PIN-PURO` / `FIN-PIN-PURO` (líneas 42 y 103) sugieren que las pruebas extraen ese trozo por texto en lugar de importarlo (no verifiqué la prueba línea por línea).
- Es **el camino crítico de los datos** (leer, fusionar, escribir, no pisar) y es, a la vez, el que menos sigue las convenciones del resto de la app.

**Mejora propuesta**
1. Estructura (se **mueve** código, no se reescribe la lógica; está muy probada):

```
js/core/sesion/
  firebase.js       # init (config única, M-06), expone { auth, db, … } como exports, no window
  auth.js           # onAuthStateChanged → Promise "sesionLista"; signIn / signOut / borrarCuenta
  pin.js            # puro: hash, sal, bloqueo por intentos (importable en Node)
  pin-ui.js         # pantalla de PIN y biometría
  nube.js           # leer/escribir, rev, conflictos, fusión, respaldos previos
  nube-estado.js    # UN objeto `Sync.estado` en vez de ~40 window._*
  sync-ui.js        # punto de estado, overlay de eliminar cuenta
```

2. Arranque secuencial y explícito en `main.js` (o `arranque.js`):

```js
const usuario = await Auth.sesionLista();        // sin timeouts: o hay usuario o hay login
if (!usuario) return mostrarLogin();
await Pin.desbloquear(usuario);                  // pantalla de PIN si corresponde
await Nube.cargar();                             // estado + fusión
iniciarApp();                                    // refresh, Loader…
```

   Los temporizadores de 5 s y 8 s desaparecen: dejan de ser necesarios cuando el orden lo da el código y no la carrera entre scripts.
3. Mantener `modulepreload` de los módulos del SDK en `index.html` para que el arranque no se alargue (ya está).
4. Sustituir las banderas `window._*` por `Sync.estado` (solo lectura desde fuera) y funciones públicas (`Sync.guardar()`, `Sync.vaciar()`); los módulos que hoy leen `window._dataLoaded` o llaman `window._firebaseSaveToCloud` usan la API.

**Justificación:** quita una clase de bugs (carrera entre scripts asíncronos, de la que el propio código documenta un caso real: `window.Events` vs `typeof Events`), baja el riesgo de la parte más delicada, y la hace testeable en Node sin vm ni stubs de `window`.

**Impacto y alcance:** `js/core/firebase-init.js`, `firebase-sync.js`, `pin-bio.js`, `persistencia.js` (consulta `window._dataLoaded` y `_firebaseLoadData`), `bootstrap.js` (autosave de 60 s), `lazy-loader.js` (escucha `appDataLoaded`), `index.html` (scripts y botones `authgate`), tests `sesion-y-despliegue`, `respaldos`, `fusion*`, `almacenamiento-bloqueado`.

**Prioridad: Alta.** No es la primera cosa por hacer (M-01 y M-02 reducen su riesgo), pero es la zona donde un error cuesta datos.

*Nota sobre el PIN:* es un bloqueo de pantalla (4 dígitos, hash con sal en `localStorage`), no una barrera criptográfica; cualquiera con acceso al almacenamiento del navegador puede probar los 10 000 casos sin conexión. Está bien para su propósito, pero la documentación y los textos de la UI deberían decir «bloqueo de pantalla» y no sugerir protección de los datos.

---

### M-05 · Tests sobre los módulos reales y `tsc` más amplio

**Situación actual**
- Los tests unitarios corren el código *transformado*: `tests/support/load-app.js` quita los `import`/`export` con regex y evalúa los archivos concatenados en un contexto `vm`. Los humos de jsdom hacen lo mismo con scripts clásicos. El grafo de módulos real solo lo ejerce la parte de navegador (`npm run navegador`, `saldos`, `escenarios`).
- Consecuencias ya documentadas: modo `permissive` que silencia globales no definidas; el aviso «todo test que cargue `inicio.js` tiene que cargar también `umbrales.js`/`calc-helpers.js`»; tests que cargan archivos en el orden de producción a mano.
- `tsconfig.json` revisa solo 13 archivos (los de lógica pura y sync). `docs/arquitectura-archivos.md` lo explica: el resto «leen `S` y decenas de funciones por el puente global, y TypeScript no las ve hasta que sean imports».

**Mejora propuesta**
- Con M-02, los tests importan los módulos reales (`import`/`require` de ESM; el proyecto ya exige Node ≥ 20.19 y ya hace `require` de `reglas.js`), con jsdom o los stubs existentes instalados como globales *antes* de importar. Se eliminan `modulos-a-clasico`, `permissive` y `PRELUDIO`.
- Ampliar `tsconfig.json` por capas: primero `core/` (estado, libro, patrimonio, periodo), después los módulos con más lógica (`prestado`, `encargos`, `mesada`). `strict: false` se mantiene; el valor está en que los nombres se resuelvan.
- Definir el tipo de `S` (`@typedef` o un `.d.ts`) en un solo lugar: es la entidad que casi todo lee.

**Justificación:** el test deja de probar «una versión equivalente» y pasa a probar el código que realmente se carga. Los errores de importación, ciclos y orden de evaluación se ven en CI en lugar de en el navegador de la persona.

**Impacto y alcance:** `tests/support/*`, los 39 tests que usan `loadApp`, `scripts/smoke-*.js`, `scripts/jsdom-modulos.js`, `tsconfig.json`, `tests/tipos.test.js`.

**Prioridad: Alta** (depende de M-02; se hace al mismo ritmo).

---

### M-06 · Un solo SDK de Firebase y una sola configuración

**Situación actual**
- Se cargan **dos SDK distintos** de Firebase 11.1.0: el modular (`firebase-app/auth/firestore.js`, por `modulepreload`) y el *compat* (`firebase-app-compat.js` + `firebase-messaging-compat.js`, dos `<script defer>` al final de `index.html`, líneas 5065–5066). El *compat* se usa **solo** en `activarNotificaciones()` (`notificaciones-push.js:136`), que a su vez crea una segunda app llamada `'messaging'`. Se descarga en cada arranque aunque la persona nunca active las notificaciones.
- El comentario de `notificaciones-push.js` lo justifica («dos SDKs distintos corriendo en paralelo a propósito»), pero ese es el costo que el SDK modular ya evita: `getMessaging` / `getToken` / `deleteToken` existen en `firebase-messaging.js`.
- La configuración de Firebase está escrita **dos veces**: `firebaseConfig` en `firebase-init.js` y `_FCM_CONFIG` en `notificaciones-push.js` (apiKey, projectId, appId…).
- La cabecera de `notificaciones-push.js` aún habla de «la Cloud Function programada `chequeoDiarioNotificaciones` (`functions/index.js`)», que ya no existe: el envío lo hace `scripts/notificaciones/run.js` desde GitHub Actions.

**Mejora propuesta**
1. Crear `js/core/sesion/config-firebase.js` con la configuración (y la clave VAPID) y que lo importen `firebase-init.js` y `notificaciones-push.js` (y, si conviene, el runner reuse la misma constante).
2. En `activarNotificaciones()`, importar de forma **dinámica** `firebase-messaging.js` (el CSP ya permite `gstatic.com`), reutilizar la app principal y llamar `getToken(messaging, { vapidKey, serviceWorkerRegistration })`; el reintento con `deleteToken(messaging)` se mantiene.
3. Quitar los dos `<script>` *compat* y el segundo `initializeApp(..., 'messaging')`.
4. El SW **no cambia**: ya recibe los avisos con el evento `push` nativo sin SDK.

**Justificación:** menos descarga en el arranque (dos scripts que hoy se bajan en cada carga y casi nunca se usan), una sola instancia, una sola copia de la configuración, y se elimina la dependencia del global `firebase`.

**Impacto y alcance:** `index.html`, `notificaciones-push.js`, `firebase-init.js`, `tests/notificaciones-push.test.js`, CSP (sin cambios).

**Prioridad: Media.** Bajo riesgo si se prueba la activación real en un dispositivo (el flujo `push service error` tiene un reintento especial).

---

### M-07 · `entrarEnCuenta` / `sacarDeCuenta`: puerta única con espejo

**Situación actual**
- Existen `registrarMovimientoEspejo`/`borrarMovimientoEspejo` (núcleo) y la puerta del libro (`sumarFuente`/`descontarFuente`), pero cada módulo escribe el par «crear espejo + sumar saldo» y su inverso por su cuenta:
  - `_mesadaEntrar` (`mesada.js:215`) y `_cobroEntrar` (`cobros.js:53`) son **literalmente la misma función** salvo la etiqueta de origen y la fábrica de libro; `_mesadaSacar` / `_cobroSacar` también.
  - Hay variantes en `prestado.js` (6 llamadas a `registrarMovimientoEspejo`, 14 a `sumarFuente/descontarFuente`), `spotify.js`, `alcancia.js`, `encargos.js` (15) y `plata-comprometida.js` (18).
- `docs/libro-de-movimientos.md` regla 8: «Crear el registro del módulo antes de aplicar el saldo, para que la entrada pueda apuntar a su id». Es una regla de orden que cada módulo tiene que recordar.

**Mejora propuesta** en `cuenta-efectos.js`:

```js
// entrarEnCuenta → crea el espejo, suma al libro apuntando a su id; devuelve el id del espejo
export function entrarEnCuenta({ cuenta, monto, fecha, desc, origen, libro, clase, extra }) {
  const id = registrarMovimientoEspejo({ cuenta, flujo: 'entrada', monto, fecha, desc, origen, clase, extra });
  sumarFuente(cuenta, monto, libro(id || undefined));
  return id;
}
// sacarDeCuenta → inverso; `descontar:false` solo borra el espejo (caso mesadaRevertirAbono)
export function sacarDeCuenta({ cuenta, monto, movimientoId, libro, descontar = true }) { … }
```

Luego `_mesadaEntrar`, `_cobroEntrar` y sus pares quedan como una línea o desaparecen; el resto de módulos migra cuando se toquen.

**Justificación:** el orden «espejo primero, libro después» queda impuesto por el código y no por la memoria de cada autor; menos superficie para un descuadre; menos código repetido.

**Impacto y alcance:** `cuenta-efectos.js`, `cobros.js`, `mesada.js`, luego `prestado.js`, `spotify.js`, `alcancia.js`, `encargos.js`, `plata-comprometida.js`, `gastos.js`. Tests: `tests/libro.test.js`, `consistencia-libro.test.js`, `secuencias-libro.test.js` y `ida-y-vuelta*.test.js` ya cubren el comportamiento.

**Prioridad: Media-Alta.** Poco riesgo y muy mecánica; además prepara M-11.

---

### M-08 · Protección por antigüedad: un mecanismo y un cálculo

**Situación actual**
- La regla «un movimiento viejo con operaciones posteriores en las mismas cuentas pide más confirmación» está implementada con **dos caminos de integración** y **cuatro cálculos** de «operaciones posteriores»:
  - Camino A: `Reversibles.registrar/proteger` (solo se registran tipos en `movimientos.js`; lo invoca `gastos.js:597` y `movimientos.js:657`).
  - Camino B: llamar directamente a `nivelAntiguedadMovimiento(fecha, operaciones, modulo)` (`prestado.js:831` y `:2301`, y los módulos de mesada y tarjetas).
  - Cálculos: `_cuentaOperacionesPosteriores` (`movimientos.js:487`), `_deudaOperacionesPosteriores` (`prestado.js:191`), `mesadaOperacionesPosteriores` (`mesada.js:425`), `_tcOperacionesPosteriores` (`tarjetas-credito.js:150`). Los tres primeros **parecen** contar lo mismo («movimientos posteriores a esta fecha que tocaron alguna de las mismas cuentas») sobre estructuras distintas (verificar equivalencia exacta antes de unificar).
- `plata-comprometida.js:1735` ya tiene que elegir a mano cuál de los cálculos llamar según el tipo.

**Mejora propuesta**
1. Un solo cálculo sobre el **libro**, que ya es la única lista de cambios por cuenta: `Libro.operacionesPosteriores({ cuentas, fecha, excluirRef })` (contar entradas del libro con `cuenta ∈ cuentas`, `fecha > fecha` y `origen.ref !== excluirRef`). Verificar que da los mismos números que los cuatro actuales (hay tests de cada módulo; se añade una prueba de equivalencia mientras convivan).
2. Un solo camino: registrar en `Reversibles` los tipos de Me deben, Yo debo, Mesada, Spotify y TC (cada uno aporta solo `proteccion()` que devuelve `{ fecha, cuentas | operaciones, … }`), y que los módulos llamen `Reversibles.proteger(tipo, ref)`.
3. Las TC (`tc.deuda`, que no es cuenta del libro) conservan su propio conteo: documentarlo como excepción.

**Justificación:** una regla de negocio con tres implementaciones puede divergir (y su documento, `proteccion-antiguedad-movimientos.md`, es el que hay que mantener sincronizado). Con un solo cálculo, cambiar el criterio es cambiarlo una vez.

**Impacto y alcance:** `dialogos.js`, `movimientos.js`, `prestado.js`, `mesada.js`, `spotify.js`, `tarjetas-credito.js`, `plata-comprometida.js`; `docs/proteccion-antiguedad-movimientos.md`.

**Prioridad: Media.**

---

### M-09 · Me deben / Yo debo: dejar de mantener dos implementaciones

**Situación actual**
- `prestado.js` (2 931 líneas, 119 funciones) implementa **dos veces** casi el mismo ciclo, una por sentido de la deuda:

| Me deben | Yo debo |
|---|---|
| `abrirDeudor`, `volverDeudores` | `abrirMiDeuda`, `volverMisDeudas` |
| `_planMovimiento` / `_aplicarMovimiento` | `_planMovimientoMiDeuda` / `_aplicarMovimientoMiDeuda` |
| `_revertirMovimientoDeudor` (+ `Impl`) | `_revertirMovimientoMiDeuda` (+ `Impl`) |
| `eliminarMovimientoDeudor` | `eliminarMovimientoMiDeuda` |
| `editarDeudorActual` | `editarMiDeudaActual` / `guardarEditarMiDeuda` |
| `eliminarDeudorActual` | `eliminarMiDeuda` |
| `_updatePrestSplitResumen` | `_updateMisDeudasSplitResumen` |
| `toggleExtraSection`, `toggleMovimientoPerdon` | `toggleMisDeudasExtra`, `toggleMisDeudasPerdon` |

- El propio núcleo ya trata ambas como una sola cosa: `Deudas.lista('favor' | 'contra')` en `calc-helpers.js`.
- `index.html` también parece duplicarlas: un panel y hojas para cada sentido (`sheet-registrar-movimiento` para Me deben frente a `sheet-mov-mi-deuda` y `sheet-editar-mi-deuda` para Yo debo; verificar el reparto exacto).

**Mejora propuesta**
- Una operación parametrizada por **sentido** (`'favor' | 'contra'`) con una tabla de diferencias (nombres de tipos de movimiento `prestamo/abono` vs `recibido/pago`, signo del libro, textos). Mantener el patrón `_plan…/_aplicar…` (que ya separa decisión de efecto y es lo más testeable de `prestado.js`) como estándar.
- Hacerlo **después** de M-05 y con una prueba de caracterización por cada par: ejecutar la misma secuencia en las dos versiones y comparar el estado resultante antes de borrar una.

**Justificación:** hoy una corrección de reglas (p. ej. perdón, pago de más, TC) se hace dos veces y puede quedar en una sola. Es probablemente el origen de la mayor parte de las 119 funciones del archivo.

**Riesgo:** las dos direcciones **no son simétricas en todo** (perdón, «extra», préstamo con TC, pago con tarjeta solo en un lado); por eso la tabla de diferencias es el diseño, no un detalle. Si al trazarla resultan más diferencias que coincidencias, quedarse con las dos y extraer solo lo común.

**Impacto y alcance:** `prestado.js`, `calc-helpers.js` (`Deudas`), `index.html` (paneles y hojas), `docs/prestado.md`, `tests/prestamos.test.js`, `yo-debo-eliminar.test.js`, `fusion-prestamos.test.js`.

**Prioridad: Media.** Gran ahorro de código si resulta viable, pero con riesgo de reglas.

---

### M-10 · Partes, splits y previews: terminar de unificar

**Situación actual**
- Los motores genéricos **ya existen** (`split.js`, `diferencial.js`) y se usan en 7 módulos. Su cabecera lo dice: la lógica estaba «triplicada» y se unificó. Pero la migración quedó a medias:
  - Los módulos mantienen envoltorios con el nombre antiguo «para no tocar el HTML» (`_compraConTcMiSplitToggle`, `_usarParteMiSplitToggle`, `_moverEncargoSplitToggle`, `_movimientoEncargoMiaToggle`, …).
  - Siguen existiendo versiones propias de «lista editable de partes con cuenta y monto»: `prestado.js` tiene `extAddParte/extDelParte/extSetTipo/extSetMonto/extSetCuenta/extSetDesc/extSetQuien/extRenderPartes/extResumenPartes`, que **parece** un clon de `diffRenderPartes` + `splitAgregarRow`; también `_miaLeerCuentas/_miaResumenLado` (encargos) y `_alcanciaSplitPreview`.
  - Hay ≈ 20 funciones `actualizar*Preview` / `*Hint` que calculan «cómo quedaría el saldo» cada una a su manera.

**Mejora propuesta**
1. Verificar la equivalencia de `ext*` (Me deben) con `diffRenderPartes`/`splitAgregarRow`; si lo es, migrar y borrar.
2. Un helper `previewSaldos({ cuentas:[{fuente, delta}] })` que devuelva `{ nuevoSaldo, queda negativo, texto }` y que usen todos los `actualizar*Preview`. Hoy cada uno reimplementa «saldo actual ± monto» y el aviso de saldo insuficiente (la regla «nunca negativo» está además vigilada por `npm run saldos`).
3. Registrar cada widget con datos (`Split.montar(hojaId, config)`) y eliminar los envoltorios con nombre histórico, cambiando de una vez los `data-action` y su registro (el test de convenciones ya garantiza que ambos lados cambien juntos).

**Justificación:** menos código por hoja, comportamiento idéntico entre hojas (mínimo de 2 filas, validación, mensajes), y menos lugares donde un cambio de regla se olvida.

**Impacto y alcance:** `split.js`, `diferencial.js`, `encargos.js`, `prestado.js`, `mesada.js`, `alcancia.js`, `spotify.js`, `gastos.js`; `index.html` (acciones), `docs/guia-estilo-sheets.md`.

**Prioridad: Media.**

---

### M-11 · Libro ↔ espejo ↔ registro de módulo: evaluar derivar el historial del libro

> **Esta es una propuesta de diseño para decidir con un prototipo, no una instrucción de ejecutar.** La incluyo porque es la pregunta estructural más grande del dominio y porque ahora, sin datos de usuarios, es el momento más barato de planteársela.

**Situación actual**
Un mismo hecho de dinero (p. ej. un abono de mesada) deja hasta **tres** rastros:
1. El registro del módulo (`S.mesadas…`, `deudor.movimientos`, `S.gastosVar`, `tc.compras/pagos`…), que es la fuente para ingresos/gastos/clase (`Periodo`).
2. Una fila-espejo en `S.movimientos` (`_secundario`, `_esEspejo`, `_origenSeccion`), que alimenta el historial de la cuenta.
3. Una o más patas en `S.libro`, que son el saldo.

Y el historial de una cuenta se **reconstruye al leer** en `getMovimientosCuenta` (`cuentas.js:741` en adelante): junta `S.movimientos`, `S.gastosVar`, `deudores`/`misDeudas`, cobros de Spotify y abonos pendientes, transferencias… (≈ 10 `movimientos.push` distintos), y para etiquetar el origen recurre a heurísticas sobre texto (`/encargo/i.test(g.nota)`, `g._esPagoTC ? …`). Esa función ya se unificó una vez para todos los tipos de cuenta (hay una «prueba dorada» en el changelog), pero lo que queda sigue leyendo de varias fuentes.

El propio diseño lo reconoce: `diseno-saldo-derivado-y-cierre.md` §5: «Cada módulo que mueve plata deja una fila en su espejo y patas en el libro. **Hoy nada comprueba que coincidan.**» Y el historial de errores lo muestra: en el changelog hay **23 líneas** que mencionan espejos junto a correcciones, duplicados o descuadres (p. ej. los arreglos de doble conteo y los regex de respaldo de `_esEntradaEspejoNoIngreso` y `_esGastoVarNoReal`).

**Mejora propuesta (a evaluar)**
- Hacer que el **libro sea la única fuente del historial de cuentas**: cada entrada ya tiene `cuenta`, `monto`, `fecha`, `origen.modulo` y `origen.ref`. Añadir `clase` y los campos de presentación mínimos (`desc`, categoría) a la entrada, o resolverlos con un registro por módulo (`Libro.describir('mesada', ref) → { desc, cat, nota, etiqueta }`).
- Con eso `getMovimientosCuenta` se reduce a «entradas del libro de esas cuentas, ordenadas y enriquecidas por el describidor del módulo de origen», y se pueden eliminar `registrarMovimientoEspejo`, `borrarMovimientoEspejo`, las banderas `_secundario/_esEspejo/_origenSeccion`, `_esEntradaEspejoNoIngreso`, `verificarEspejo` y la familia de pruebas que vigilan que espejo y libro coincidan.
- `S.movimientos` queda solo con lo que la persona escribe directamente (entrada, salida, transferencia, apertura) o desaparece si eso pasa a ser entradas del libro con `tipo: 'manual'`.

**Cómo decidirlo**
1. *Spike* con **Mesada** (el caso más simple: una llamada a `registrarMovimientoEspejo`, un origen): derivar el historial de las cuentas afectadas desde el libro y comparar, con la prueba dorada, contra el actual.
2. Medir: líneas eliminadas, tamaño del documento guardado (cada espejo es un registro más en el payload), y si `Periodo` puede seguir leyendo de los registros de módulo sin tocarlo.
3. Decidir con esa evidencia si se generaliza.

**Justificación a favor:** un solo lugar que describe «qué pasó con el dinero» elimina una clase entera de descuadres y de pruebas de consistencia; reduce el tamaño del documento (menos filas redundantes) y simplifica `cierre`.
**En contra:** `Periodo` y Wrapped leen de los registros de módulo (no del libro), de modo que el módulo seguiría siendo necesario para *clasificar*; el cambio toca todos los módulos que mueven plata, y `clase`/descripción dentro del libro rompe la regla 7 («el libro no clasifica»), que habría que revisar a propósito.

**Impacto y alcance:** `cuentas-fuentes.js` (Libro), `cuenta-efectos.js`, `cuentas.js`, `movimientos.js`, `persistencia.js`, `huella.js`/`cierre.js`, `fusion.js`, `libro-de-movimientos.md`, y de forma transversal todos los módulos con dinero; casi todos los tests de consistencia. Subir `SCHEMA_BASE` (no hay datos que migrar).

**Prioridad: Evaluar, con alto potencial.** No empezar antes de M-02 y M-05; sí hacer M-07 antes (la puerta única lo prepara).

---

### M-12 · Selectores de fuente/destino compartidos

**Situación actual**
Existe `poblarFuente(selectId, required, incluirTC)` en `cuentas-fuentes.js`, pero cada flujo arma sus opciones por su cuenta: `_tcPoblarSelectCajita`, `_plataComprometidaPoblarCuentas/Personas/TC`, `_poblarDestinoMesada`, `_moverEncargoGetFuentesOptions`, `_usarParteFuentes`, `_miaLeerCuentas`, `_alcanciaOrigenOptsHtml`, `_trPodarSelect` (transferir), `_spotifyExtraOpts`. En `index.html` hay 54 `<select>` y 49 campos con `money-input`.

**Mejora propuesta**
Un único `Selector.fuente({ id, tipo: 'origen' | 'destino', conSaldoMinimo?, incluirTC?, incluirCajitas?, excluir?, valor? })` que devuelva o pueble las opciones (con su badge y saldo, ya existentes), con las reglas de «solo cuentas con saldo suficiente» en un solo lugar. Las variantes pasan opciones, no código.

**Justificación:** «¿qué cuentas se ofrecen para pagar X?» es una regla de producto que hoy puede responder distinto según la hoja.

**Impacto y alcance:** `cuentas-fuentes.js` (`poblarFuente`), `fuentes-filtro.js`, y las hojas que arman sus listas (módulos arriba).

**Prioridad: Media-Baja.** Útil, pero conviene hacerla junto con M-10 y M-15 para tocar cada hoja una sola vez.

---

### M-13 · Dividir los archivos gigantes en carpetas por módulo

**Situación actual**

| Archivo | Líneas | Qué mezcla |
|---|---|---|
| `wrapped.js` | 4 292 (235 KB) | cálculo puro de estadísticas (L100–800, 2113–2430), banco de frases y textos (L894–1600), gráficos SVG y animaciones (L1602–1760), **CSS dentro de una cadena JS** (`_wrappedInyectarEstilos`, L1764–1909), `_wrappedBuildSlides` (**≈ 730 líneas en una sola función**, L3137–3865), navegación del carrusel y panel de depuración |
| `encargos.js` | 3 464 | lista, detalle, partes, y 6+ flujos (movimiento, usar parte, traspaso, mover entre cuentas, transferencia, compra con TC), cada uno con su `abrir/…Preview/confirmar` |
| `prestado.js` | 2 931 | Me deben, Yo debo (M-09), «extra», préstamo con TC, grupos de movimientos |
| `cuentas.js` + `nu.js` | 1 850 + 1 572 | cuentas, historial, filtros, apertura, transferir, y Nu/cajitas/CDT; viven en el mismo grupo lazy y un test comprueba que «ningún test carga `cuentas.js` sin `nu.js`» (es un solo módulo partido en dos) |

Proporción aproximada de líneas de comentario en los archivos grandes: 11 % (`wrapped`, `encargos`), 16 % (`prestado`) y 34 % (`firebase-sync.js`, 444 de 1 306).

**Mejora propuesta**
Una carpeta por módulo con separación **dominio / pantalla / hojas**. Ejemplo para Wrapped:

```
js/modules/wrapped/
  index.js          # registro con Loader/Events, punto de entrada
  datos.js          # cálculo puro  S → datos      (sin DOM; importable en Node)
  textos.js         # banco de frases y copy
  graficos.js       # SVG y animaciones
  slides.js         # _wrappedBuildSlides troceado en una función por slide
  carrusel.js       # navegación y gestos
  depuracion.js     # panel de debug (solo si ?wrapped_debug)
  wrapped.css       # sale de la cadena JS; entra por el build (M-16)
```

Para `encargos/`: `lista.js`, `detalle.js`, `partes.js`, `flujos/{movimiento,usar-parte,traspaso,mover,transferencia,compra-tc}.js`, `dominio.js` (los `_plan/_aplicar`). Para `cuentas/`: `cuentas.js`, `historial.js`, `apertura.js`, `transferir.js`, `nu/…`.

**Justificación:** hoy abrir `encargos.js` para tocar «Traspaso» obliga a cargar 3 400 líneas en la cabeza; con carpetas, cada flujo es un archivo de 150–400 líneas con su preview y su confirmación. La lógica pura (`datos.js`, `dominio.js`) pasa a ser testeable sin DOM, y `Periodo` y Wrapped podrían compartir sus cálculos en lugar de reimplementar (hay `_wrappedEntradasIngreso`, `_wrappedItemsRealesPeriodo` junto a `Periodo`).

**Impacto y alcance:** esos cuatro archivos, `lazy-loader.js` (rutas), `mapa-codigo.md` (se regenera), `docs/*.md` de cada módulo (la sección 8 de la plantilla solo trata de nombres), `tests/*` que cargan por ruta, `scripts/generar-mapa.js` (que hoy asume `js/core` y `js/modules` planos).

**Prioridad: Media-Alta**, **después de M-02**. Dividir antes de cerrar los globales obliga a mantener todos los nombres publicados en cada archivo nuevo.

---

### M-14 · Reorganizar `core/` por responsabilidad y fusionar microarchivos

**Situación actual**
`js/core/` tiene **63 archivos planos**, de los cuales varios son diminutos y solo existen por el orden de carga o por el puente: `puente.js` (22 líneas), `globales-logica.js` (11), `personas-init.js` (20), `bootstrap.js` (26), `color-picker.js` (22), `wait-for.js` (46), `async-css.js` (47), `modulos-activos.js` (45), `gastos-fijos-progress.js` (52), `arranque-ui.js` (61), `formularios-ui.js` (68), `mas-menu.js` (76). `calc-helpers.js` agrupa 20 funciones sin relación entre sí (Mesada, TC, Préstamos, Spotify) porque Inicio las necesitaba antes de cargar esos módulos (M-03).

**Mejora propuesta**
Tras M-02/M-03 (cuando el orden ya no importa), agrupar por responsabilidad:

```
js/core/
  dominio/    estado, libro (cuentas-fuentes), patrimonio, periodo, ingresos, cobros, nu-calc, cuenta-efectos, personas-core, persistencia
  logica/     umbrales, reglas, salud, plan-deudas, fecha, resumen-datos   (puro: carga en Node)
  sesion/     (M-04) firebase, auth, nube, pin, respaldos, fusion, payload-codec, validar-estado, huella, cierre
  ui/         dialogos, ui, navegacion, sheet-behavior, formulario, money-input, events, refresh, html-tag, utilidades-ui, reordenable, …
```

- Fusionar: `bootstrap.js` + `arranque-ui.js` → `ui/arranque.js`; `personas-init.js` → `modules/personas`; `globales-logica.js` y `puente.js` desaparecen con M-02; las funciones de `calc-helpers.js` vuelven al módulo de su dominio.
- `logica/` es una frontera real: lo único que Node (push, tests) puede cargar sin navegador. Un test que verifique que nada ahí toca `window` o `document` ya existe en forma parcial (`modulos-es.test.js`).

**Justificación:** una carpeta con 63 archivos no comunica la arquitectura; las que propone el informe sí. Y mover archivos con imports reales es mecánico y seguro; con el puente es riesgoso.

**Impacto y alcance:** todos los `import` relativos (ajustables con una sola pasada), `generar-mapa.js`, `tsconfig.json`, `sellar-sw.js`, tests, docs.

**Prioridad: Media.**

---

### M-15 · El HTML de cada módulo viaja con el módulo

**Situación actual**
- `index.html` tiene 5 074 líneas; **desde la línea 2538 hasta el final (≈ 2 500 líneas, la mitad del archivo) son 48 hojas (`overlay > sheet`)**, todas estáticas aunque su módulo sea lazy. Hay dos patrones distintos para lo mismo: hojas estáticas en `index.html` **y** hojas inyectadas por JS (`_inyectarAlcanciaSheets` en alcancia, `_injectSheet` en plata-comprometida, `_inyectarPersonaSheets` en personas).
- Para los módulos lazy hubo que «copiar el HTML a index.html» solo para que existiera el ítem del menú (comentario de `lazy-loader.js` sobre Plata comprometida).
- Además, las hojas de «Tarjeta de crédito» aparecen **después** de las etiquetas `<script>` (líneas 4849–5060), es decir, el HTML está en dos zonas separadas.
- `<head>` incluye ≈ 60 líneas de comentario histórico sobre la CSP.

**Mejora propuesta**
- Cada módulo tiene su `vista.html` (pantalla + hojas) junto a su código. El build (M-01, `--loader:.html=text`) lo incluye como cadena en el chunk del módulo, y el módulo la monta una vez (`montarVista()`, idempotente, como ya hacen las tres funciones de inyección) antes de su primer uso.
- `index.html` queda como **carcasa**: cabecera, navegación, contenedores vacíos y las hojas realmente transversales (diálogo, toast, PIN, login). La navegación (botones del menú «Más», pestañas) sigue estática para que exista el punto de entrada.
- Las hojas que dos módulos comparten (p. ej. selección de persona, que hoy inyecta `personas.js` y usan Encargos/Préstamos/Spotify) las monta quien las ofrece, y los demás la pueden requerir (`Personas.montar()`).

**Justificación:** un solo patrón para hojas; `index.html` deja de ser el cuello de botella de cada cambio (hoy casi cada módulo lo toca); el HTML de un módulo se carga cuando su módulo se carga (si sigue lazy); los tests de interfaz que revisan IDs pueden revisar el HTML del módulo en lugar del documento entero.

**Riesgos:** `tests/support/html-clasico.js`, los humos de jsdom y `tests/interfaz.test.js`/`ids.test.js` trabajan sobre `index.html` completo; habría que ensamblarlo desde las vistas para probar (un `scripts/ensamblar-html.js` que use la misma lista que el build). Los cambios de CSP y los `data-action` ya están protegidos por tests.

**Impacto y alcance:** `index.html`, los 16 módulos, `lazy-loader.js`, `scripts/*`, tests de HTML, `docs/guia-estilo-sheets.md`.

**Prioridad: Media.** Gran mejora de organización, pero con coste real en el arnés de pruebas; hacerlo tras M-01 y M-03.

---

### M-16 · CSS por componente y CSS crítico generado

**Situación actual**
- `styles.css`: 2 517 líneas, 228 KB, organizado **cronológicamente**, no por componente: secciones `MEJORAS v2`, `MEJORAS UX MÓVIL`, `MEJORAS EXTRA`, `PULIDO DE DISEÑO GLOBAL`, `MEJORAS UX (dashboard…)` y luego una larga serie «**Paso 5, tanda N**» por módulo (Inicio, Cuentas, Nu, Alcancía, TC, Encargos, Personas, Plata comprometida…). Son capas de una migración (estilos en línea → clases) que quedó como estructura final.
- No es un CSS redundante: de 2 224 reglas hay 2 189 selectores únicos y solo 23 repetidos (la mitad son `from`/`to` de animaciones). Pero `:root`, `.screen.active`, `.overlay` y `.sheet` se declaran 2–3 veces y su resultado depende del orden en el archivo.
- 39 `!important` en `styles.css`; `pc.css` (352 líneas) redefine por ID lo mismo que `styles.css` para escritorio (`#screen-spotify.active`, `#screen-gastos.active`, `.menu-lateral` ×3).
- El bloque crítico inline de `index.html` es una copia a mano de parte de `styles.css`; su comentario sigue diciendo que `styles.css` pesa «49 KB» (hoy 228 KB).
- Un trinquete (`convenciones-css.js` + `tests/fixtures/css-base.json`) impide que crezcan abreviaturas, `!important` y hex sueltos; es buena práctica y conviene conservarlo.

**Mejora propuesta**
```
css/
  base/          tokens (:root), reset, tipografía
  componentes/   sheet, overlay, toast, dialogo, tarjeta, boton, campo, lista…
  modulos/       inicio, cuentas, nu, alcancia, tarjetas, encargos, personas, wrapped (+ pc por módulo)
  critico.css    la ÚNICA fuente del CSS crítico
```
El build concatena y minifica; el CSS crítico se inyecta en `index.html` **desde `critico.css`** y no se repite en `styles.css`; los estilos de un módulo lazy salen con su chunk. `pc.css` se reparte en cada módulo/componente con `@media (min-width: …)`.

**Justificación:** cambiar el estilo de «Encargos» pasa a ser tocar `modulos/encargos.css`; se elimina la copia a mano y su comentario obsoleto; el orden de cascada deja de ser accidental.

**Impacto y alcance:** `css/*`, `index.html`, `scripts/convenciones-css.js` (cambiar la fuente), `tests/critico-css.test.js`, `tests/interfaz.test.js`, el build (M-01), `wrapped.js` (su CSS embebido sale, M-13).

**Prioridad: Media.** Más cómodo después de M-01; no urgente si no se va a tocar mucho el diseño.

---

### M-17 · Documentación y comentarios: referencias rotas, obsoletas, historia fuera del código

**Situación actual (verificado)**
- `tests/README.md` describe «Esquema 9», `registrarMovEspejo()`/`borrarMovEspejo()` (hoy `registrarMovimientoEspejo`) y el arnés «de `<script defer>` clásicos»; el esquema vigente es 12 y los archivos son módulos ES.
- `docs/libro-de-movimientos.md` §4 dice que `c.saldo` «se guarda como dato de lectura rápida», lo contrario de su propia regla §3.1 y de `diseno-saldo-derivado-y-cierre.md` («no se guarda nunca»).
- `notificaciones-push.js` cita una Cloud Function `functions/index.js` que ya no existe (ver M-06).
- `lazy-loader.js` (encabezado): «Piloto: alcancia y comprometida».
- `index.html`: «css/styles.css completo (49 KB)».
- Varios docs enlazan `pendientes.md` (`diseno-saldo-derivado-y-cierre.md`, `cierre-de-periodos.md`, `CHANGELOG.md`), pero `.gitignore` tiene `/*.md`: ese archivo **no está en el repositorio**.
- `docs/arquitectura-archivos.md` enlaza `./mapa-codigo.md` desde `docs/`, pero el generador escribe `mapa-codigo.md` en la **raíz** (ver M-19).
- ≈ **6 900 de 41 000 líneas de JS (≈ 17 %) son comentarios**, y una parte importante narra historia («QUÉ CAMBIÓ EN ESTA MIGRACIÓN», «Paso 5 tanda 14», «TEST (2026-08-15…) tercer intento», ~60 líneas de CSP con la crónica de 4 intentos). Esa información pertenece al historial de git y a `docs/changelog/`.

**Mejora propuesta**
1. Política de comentarios: el código explica **por qué** y el **contrato**; la crónica va a `docs/changelog/` y se borra del código. Recortar primero los encabezados más largos (`events.js`, `split.js`, `diferencial.js`, `lazy-loader.js`, `firebase-init.js`, `index.html`).
2. Un test de «enlaces y rutas»: que cada `[texto](./archivo.md)` de `docs/` y cada ruta citada entre comillas en comentarios (`js/…`, `scripts/…`) exista. El proyecto ya tiene `convenciones.test.js`; es una regla más. Lo roto de arriba lo habría detectado.
3. Corregir las cinco discrepancias listadas.
4. Fusionar `CHANGELOG.md` (820 líneas) con el índice y mantener un solo sitio de historia: hoy hay `docs/CHANGELOG.md` y 25 archivos en `docs/changelog/`.

**Justificación:** la documentación es un activo de este proyecto (hay guía de renombres, glosario, plantilla, un `.md` por módulo); cada afirmación falsa le resta confianza al resto.

**Impacto y alcance:** `docs/*`, `tests/README.md`, cabeceras de `js/` e `index.html`.

**Prioridad: Media.** Lo roto (puntos 3 y 2) es de Fase 0.

---

### M-18 · Utilidades locales que duplican las del núcleo y renombres accidentales

**Situación actual (todo verificado por búsqueda)**
- `wrapped.js:291` define `escHtml2`, un envoltorio de `escHtml` con un respaldo propio (existe por si el núcleo no cargó; con M-02 sobra).
- `spotify.js:216` `spotifySumarDias` solo llama a `Fecha.sumarDias`; `alcancia.js` define `_diasDesde` y `_fmtTiempo`, y `wrapped.js` `_wrappedMesKaNombre` / `_wrappedFmtFechaLarga`: **verificar** si equivalen a `Fecha.diasEntre` / `Fecha.nombreMes`, porque `arquitectura-archivos.md` establece «`Fecha`: la única forma de trabajar con fechas» y `tests/fecha.test.js` solo prohíbe patrones concretos (`toISOString().slice`, `86400000`).
- Variable con nombre equivocado: en `cuentas.js:814–817` y `movimientos.js:742` el parámetro de `g.splits.forEach(spotify => …)` es una parte de gasto dividido, no tiene que ver con Spotify (huella de un renombre masivo de `s` → `spotify`); está bien funcionalmente pero engaña a quien lee.
- `getMovimientosCuenta` usa `_idx` y construye etiquetas por regex de texto (relacionado con M-11).

**Mejora propuesta:** sustituir cada duplicado por el helper del núcleo y renombrar los parámetros; añadir al test de convenciones una búsqueda del patrón `forEach\(spotify\s*=>` y de reimplementaciones obvias (`new Date(...).getMonth()`…) para que un renombre masivo no vuelva a dejar basura.

**Prioridad: Baja** (pero es de Fase 0: son cambios pequeños y seguros).

---

### M-19 · Un solo codec de payload y `mapa-codigo.md` bien ubicado

**Situación actual**
1. `scripts/notificaciones/payload-codec.js` es una «copia adaptada a Node/CommonJS» de `js/core/payload-codec.js` (zlib en lugar de `CompressionStream`). Es la misma situación que el propio proyecto ya resolvió para las reglas del push («YA NO tiene su propia copia… derivó una vez»). **Verifiqué que `js/core/payload-codec.js` carga y funciona sin cambios en Node 22** (`gz1:` ↔ texto, ida y vuelta correcta), porque Node ≥ 18 trae `CompressionStream`, `Blob`, `Response` y `btoa/atob` globales; el proyecto exige Node ≥ 20.19.
2. `scripts/generar-mapa.js` escribe `mapa-codigo.md` en la **raíz** y `subir.sh` y el CI (`node scripts/generar-mapa.js --check`) esperan que esté en el repositorio, pero `.gitignore` contiene `/*.md`: un archivo `.md` en la raíz **no se versiona** a menos que se haya añadido a la fuerza (`git add -f`) alguna vez. En un clon limpio el chequeo del CI diría «desactualizado o no existe». Además los documentos de `docs/` lo enlazan como `./mapa-codigo.md`, es decir, esperan `docs/mapa-codigo.md`.

**Mejora propuesta**
1. Que `run.js` importe el codec de `js/core/` (como ya hace con `reglas.js`, vía `require` de ESM o `import()`), y borrar la copia.
2. Mover la salida a `docs/mapa-codigo.md` (`generar-mapa.js`, `subir.sh`, `ci.yml`, `convenciones.test.js` línea 134) y dejar de depender de la excepción de `.gitignore`.

**Prioridad: Baja, pero rápida (XS).**

---

### M-20 · CI y Dependabot

**Situación actual**
- El job `ci` es **una cadena secuencial**: instalar → tests → 3 humos → Chromium → navegador → saldos → escenarios → coherencia → mapa. `subir.sh` repite casi toda esa orquestación en bash (414 líneas) con paralelización y heartbeats propios.
- `dependabot.yml` solo vigila `github-actions`; no vigila `npm` en la raíz ni en `scripts/notificaciones/` (donde está `firebase-admin` y se maneja la clave de servicio).
- `tsc` solo cubre 13 archivos (M-05).

**Mejora propuesta**
- Dividir `ci` en dos jobs paralelos (`unitarios` | `navegador`) con `cache` de npm y de los binarios de Playwright; el job de `deploy` depende de ambos.
- Un `npm run verificar` en Node que haga la orquestación y que usen tanto `subir.sh` (queda de envoltorio fino) como el CI: así se mantiene un solo orden de pasos.
- Añadir los ecosistemas `npm` (`/` y `/scripts/notificaciones`) a Dependabot, con agrupación por semana.

**Prioridad: Baja.**

---

### M-21 · Payload de Firestore como `Bytes` (opcional)

**Situación actual:** el estado se guarda como UN campo `payload` string = `'gz1:' + base64(gzip(JSON))` en un documento de 1 MiB. Base64 infla el tamaño ≈ 33 %; el tope de la regla es `payload.size() < 950000` caracteres.

**Mejora propuesta:** guardar `payload` como `Bytes` de Firestore (`Bytes.fromUint8Array`), con la regla `d.payload is bytes && d.payload.size() < 950000`. Se gana ≈ 33 % de capacidad útil y se ahorra codificar/decodificar base64 (que en móvil cuesta CPU). Verificar con el emulador y mantener la lectura del formato anterior mientras convivan. *(La sintaxis de la regla para `bytes` no la probé; confirmarla en el emulador.)*

**Prioridad: Opcional.** No hay urgencia: el diseño de cierre de períodos (etapa 2 ya implementada) y el aviso a los 500 KB cubren el crecimiento esperado hasta ≈ 2028.

---

## 5. Lo que está bien y no conviene tocar

Cuestioné estas decisiones y concluí que son **correctas**; cambiarlas sería hacer cambios por hacerlos.

1. **Todo el estado en un documento de Firestore.** Es simple, atómico (`runTransaction`), permite la fusión de 3 vías y el cierre de períodos ya mitiga el crecimiento. Fragmentar por año añade transacciones múltiples, sincronización entre dispositivos y versiones por archivo; `cierre-de-periodos.md` ya lo comparó y lo difirió con buenos argumentos. Revisar solo cuando el medidor de tamaño lo pida (M-21 gana margen).
2. **No migrar a un framework** (React/Vue/Svelte). La app ya tiene un modelo mínimo de vistas: plantillas `html\`\`` con escapado, `Events` delegado, `Refresh.registrar` por pantalla y `Ui.hoja`. Los problemas reales son de **dominio duplicado** y de **grafo de módulos**, que un framework no arregla; y reescribir ≈ 45 000 líneas probadas supondría perder la cobertura de 16 800 líneas de tests.
3. **Libro con puerta única, saldo derivado en centavos, reversiones, fusión por unión.** Es el núcleo bien resuelto del proyecto. M-07 y M-11 lo refuerzan, no lo sustituyen.
4. **`Events` (delegación por `data-action`)**, `Refresh`, `Ui`, `Formulario`, `Fecha`, `Reglas`, `Personas` como tabla única: son exactamente los mecanismos generales que pedía el encargo; hay que *usarlos más* (M-10, M-12), no reemplazarlos.
5. **Trinquetes y pruebas de convenciones** (abreviaturas, `!important`, hex, nombres, `data-action` ↔ `Events.on`), ESLint de globales, axe en navegador real, escenarios generados con la fecha de hoy, `npm run saldos`. Son baratos, impiden regresiones y encajan con el estilo del proyecto.
6. **CSP sin `unsafe-inline` en `script-src`**, handlers sin `on*` inline, escapado con `html\`\``. La excepción de `style-src 'unsafe-inline'` está documentada y justificada en `auditoria-tecnica.md`.
7. **Service Worker con precaché atómico sellado por huella** y sin `skipWaiting` automático: evita mezclar versiones en una pestaña. M-01 se apoya en él.
8. **Despliegue por GitHub Actions desde `dist/`** (no desde la rama): ya es la base que hace natural M-01.
9. **Un `.md` por módulo con la `plantilla-modulo.md`** (objetivo, reglas que no se rompen, modelo de datos, decisiones): es buena práctica y vale la pena mantenerla (M-17 solo corrige lo desactualizado).

---

## 6. Apéndice: mediciones y evidencia

**Tamaños (sobre el código adjunto):**

| Medida | Valor |
|---|---|
| JS total (`core` + `modules` + `main`), sin minificar | 2 417 933 B (≈ 2,3 MB) |
| …comprimido con gzip | 706 011 B |
| Mismo código, empaquetado y minificado con esbuild | 972 955 B / **293 590 B gzip** |
| Solo el grafo de `main.js` (lo que arranca), minificado | 300 389 B / **97 565 B gzip** |
| `css/styles.css` + `pc.css` (gzip) | 50 858 B |
| `index.html` (gzip) | 58 348 B |

**Conteos sobre el código:**

| Medida | Valor |
|---|---|
| Nombres publicados con `exponerGlobales` | 1 058 (455 con prefijo `_`) |
| Líneas `export` | 1 187 |
| Guardas `typeof … === 'function'/'object'/'undefined'` | 433 |
| `window.` en `firebase-sync.js` / `pin-bio.js` | 187 / 64 |
| Llamadas a `save()` o `saveAndRefresh()` | 145 (61 como par `save();refresh()`) |
| Hojas (`overlay`) en `index.html` / líneas que ocupan | 48 / ≈ 2 500 (de 5 074) |
| Reglas CSS / selectores únicos / repetidos | 2 224 / 2 189 / 23 (`styles.css`) |
| Líneas de comentario en JS (estimación por patrón) | ≈ 6 900 de 41 000 |
| Archivos `*.test.js` / líneas | 54 / ≈ 16 800 |

**Comparaciones concretas (para guiar M-07/M-08/M-09):**

- `_mesadaEntrar` (`mesada.js:215`) ≡ `_cobroEntrar` (`cobros.js:53`) y `_mesadaSacar` (`:224`) ≡ `_cobroSacar` (`:61`), salvo etiqueta y fábrica de libro.
- «Operaciones posteriores»: `movimientos.js:487`, `prestado.js:191`, `mesada.js:425`, `tarjetas-credito.js:150`.
- Pares Me deben / Yo debo en `prestado.js`: ver tabla de M-09.
- Historial de cuenta ensamblado desde 6+ fuentes: `cuentas.js:741–~930`.

**Qué haría falta confirmar antes de ejecutar** (no pude verificarlo con lo adjunto):
- Qué globales usan por nombre `scripts/pruebas-navegador.js`, `pruebas-saldos.js` y `escenarios/*` (condiciona el diseño de la superficie de depuración de M-02).
- El comportamiento real de la app empaquetada (solo medí tamaño, no ejecuté la app resultante).
- Si `mapa-codigo.md` está efectivamente versionado hoy (`git ls-files`).
- Las pruebas que dependen de `index.html` completo (alcance real de M-15).

---

## Anexo B. Pendientes heredados de `pendientes.md` y `MEJORAS-NUEVAS.md` (lo que sigue abierto)

Aquí está **todo lo que seguía vigente** en los dos archivos, sin lo ya resuelto. Reglas: lo hecho se borra de aquí y queda en `docs/CHANGELOG.md`; si algo contradice el código, manda el código. Etiquetas: **bug** (hace algo mal), **diseño** (hay una opción mejor), **robustez** (puede fallar), **deuda** (orden o docs). Prioridad: Alta = riesgo de pérdida o falsedad de datos; Media = mejora clara; Baja = pulido.

### B.0 Cómo leer las marcas de `pendientes.md`

En ese archivo la marca de estado de cada punto significa «**confirmado en el código**», no «hecho». Por eso puntos como «M6 puente global», «`tsc` solo 11 archivos» o «una sola config de Firebase» aparecían con la marca de confirmado y siguen **abiertos**: están como M-02, M-05 y M-06 de este documento. Un punto está hecho solo si lo dice el texto («hecho», «resuelto») o figura en A.3.

### B.1 Código y diseño abierto

| Qué | Tipo / prioridad | Detalle |
|---|---|---|
| **Fusión: invariantes de la app completa** | robustez, **Alta** | Hecho para cuentas, ingresos, retiros, transferencias, gastos, Alcancía y Préstamos (`tests/fusion-app-completa.test.js`, `tests/fusion-prestamos.test.js`; las tarjetas se reconstruyen en cada refresh). **Falta** para Personas (incluido «A archiva, B abona»), Encargos y cierres. Dos instancias de la app con datos sintéticos, operaciones aleatorias en cada una, fusión y luego `Libro.verificarEspejo`, `Personas.verificar` y `validarEstado` deben pasar. Falta también fijar con un test el camino «sin base» (dispositivo nuevo: carga la nube y lo local queda como copia). Se deja a propósito: `catsVar`/`catsFijo` renombradas distinto en dos lados dejan los dos nombres |
| **Validar al importar** | diseño, Media | `_validarEstructuraJSON` comprueba tipos, ids, cajitas con cuenta y versión, pero no avisa de puntos de historial con fecha futura ni de meses con «sin explicar» sobre el umbral (`Periodo.conciliar`), ni dice qué fecha cubre el respaldo. Propuesta: avisar sin bloquear |
| **Rutas de escritura a la nube** | robustez, Baja | El guardado normal va por `runTransaction` con `rev`. Quedan `setDoc` en el arranque sin base, en `forzar` (importar y restaurar, a propósito pisa a otro dispositivo) y sin red. Sin acción, salvo que el test de fusión también cubra `forzar` |
| **Límite conocido de «borrar todo»** | robustez, Baja | Un dispositivo que estaba sin red con cambios sin enviar puede reponerlos al reconectar: esa cola es del SDK de Firestore. Solo se cierra quitando la escritura a ciegas sin red, que es una decisión de producto |
| **Tamaño del documento** | decisión, Baja | ~64 KB por año, ~320 KB comprimidos a 5 años: cabe ~16 años. No hace falta particionar. Medir con datos reales (`JSON.stringify(S).length`) cuando lleve un año de uso y activar el plan B solo si aparece el aviso de 800 KB |
| **Salud vs cierres mensuales** | diseño, Baja | `Salud.mesesCayendo(S.patrimonioCierres…)` alimenta una regla de atención y el puntaje usa el historial de 90 días: pueden diferir. No reproduje una contradicción visible. Que ambas lean la misma fuente o que Salud degrade a «Atención» cuando la regla dispare |
| **Puntaje de Salud sin datos** | diseño, Baja | Con saldo inicial y sin ingresos ni gastos, Salud calcula 55 junto al consejo neutro: un número sin datos puede leerse como veredicto. Decidir si con `sinBase` se oculta el puntaje |
| **Recomendaciones de Salud sin comprobar** | diseño, Baja | Que «Considera poner algo en un CDT» (si existe) lleve a la cuenta Nu, que «Deuda: sin deudas propias» no sugiera endeudarse, y que los pilares no repitan lo que dicen las recomendaciones |
| **Textos** | texto, Baja | Recorrer los avisos con una búsqueda de `\d+ (días|meses|semanas)` por plurales. Mensaje de «Tendencia en construcción»: decir cuándo estará lista («faltan 24 días») y revisar si el historial se reinicia con una importación o «borrar datos» (T1) |
| **Tendencia mensual: «Deuda TC»** | UX, Baja | El patrimonio resta la deuda total de las tarjetas, incluida la ajena (encargos o préstamos pagados con la tarjeta), cuya contrapartida está en cuentas o «Me deben»: es coherente, pero se lee como «debo 5 M». Texto propuesto: «Deuda TC total X: Y tuya y Z de encargos/préstamos» y mostrar ese desglose en Tarjetas |
| **Reversión por tipo: contrato común** | diseño, Media | `Reversibles` unifica solo la protección por antigüedad. Contrato `{ plan, aplicar, revertir }` por módulo, con la regla de oro («eliminar el principal lo deshace todo») como test genérico; migrar de a un módulo (Spotify, Tarjetas y Alcancía primero). Relacionado con M-07, M-09 y M-11 |
| **Secuencias aleatorias: lo que queda** | pruebas, Media | `tests/secuencias-*.test.js` cubren gastos, ingresos, cuentas, fijos, tarjeta, Préstamos, Encargos (7 escenarios), Alcancía y Mesada con las funciones reales. Falta la mesada pagada con plata de un encargo y las compras de encargo con tarjeta en la mezcla. Los datos sintéticos solo generan gastos, ingresos, cuentas y fijos |
| **Cierre: cáscaras y dispositivo atrasado** | diseño | Las «cáscaras» de entidades cerradas (la tarjeta, el encargo o la deuda en sí) no se borran (decisión del dueño: borrar una tarjeta o encargo cerrado también quita su nombre y su cupo). Un dispositivo atrasado que trae registros de meses cerrados solo se avisa, no se corrige solo |
| **Paginación** | robustez, Media | Solo la lista de movimientos de una cuenta pagina. Faltan Gastos, el detalle de Encargos y Actividad reciente (tope fijo sin «Mostrar más»). Medir antes: importar un backup de 5 años (`datos-sinteticos.js`) y cronometrar el repintado; si da menos de ~100 ms, bajar prioridad. Aparte: no repintar lo que no cambió (una firma barata por parte en `Refresh`) |
| **CLS de `#health-score-card`** | robustez, Baja | La prueba de navegador no mide `layout-shift`. Añadir un `PerformanceObserver` con CPU 4x y Slow 4G y confirmar cuántos consejos devuelve `calcHealthScore()` |
| **Contraste y tema claro** | deuda, Baja | axe tiene el contraste desactivado a propósito (se retoma con M9/M10). Decidir si hace falta tema claro (`prefers-color-scheme`); hoy solo hay oscuro |
| **Estilos M9 y M10** | deuda, Baja | Estilos dinámicos desde JS a `hidden`/clases de estado y `@layer` en vez de orden cronológico. Fragilidades: `[style*="min-height"]:empty` depende de un `style` inline; los `display:none` que JS conmuta con `style.display=''` deben seguir inline (si pasan a clase, hay que cambiar también el JS que los muestra). Decisión de CSP (2026-10-24): se mantiene `'unsafe-inline'` en `style-src`; reabrir solo si se endurece (hash por bloque `<style>`, mover el CSS inyectado de `wrapped.js` a `css/`, helper `aplicarEstilosDinamicos`) |
| **Wrapped, CDT y Proyección** | producto, Baja | «Ofrecer, no imponer» el Wrapped si el año fue malo (decisión tuya: preguntar o solo cambiar el tono, que ya lo hace); liquidación anticipada de CDT (`calcCDT` no la modela, depende de Nu); rango por mes natural; `S.mesadas = { papa, mama, anio }` en una sola llave (opcional) |
| **Archivos enormes** | deuda, Media | Criterio del dueño: se parte si mejora la app. `_wrappedBuildSlides` ocupa más de 1 100 líneas (≈ 86 diapositivas); en `encargos.js` y `prestado.js` el corte natural es por flujo y va junto al contrato común de arriba. Mi recomendación (ver M-13): Wrapped data-driven ahora; partir por subtema solo bajo demanda |
| **Modo estricto del arnés** | pruebas, Baja | `load-app.js` con `permissive` convierte cualquier global inexistente en función vacía, que escondió el código roto de `mesada`: no usar `permissive` en pruebas nuevas |
| **Respaldos** | producto | Vista previa y eliminar un respaldo ya están hechos. No se hizo «Eliminar varios». Nota de seguridad: la regla `delete` de `firestore.rules` no limita por nombre, así que la única barrera contra borrar `finanzas` es la guarda del cliente en `borrarRespaldo`; si quieres cerrarla, restringir `delete` a ids `respaldo-…` en las reglas |

### B.2 Cosas de `MEJORAS-NUEVAS.md` que no son tareas pero conviene recordar

- **Editar registros (movimientos, abonos, gastos):** en Préstamos los movimientos tienen «Eliminar» pero no «Editar» (para corregir un monto hay que borrar y volver a crear). Es coherente con el libro (editar un monto sería «revertir y reaplicar»). Propuesta si se decide: empezar por campos que no tocan el libro (fecha, nota, etiqueta) y dejar el monto para una segunda fase, con un solo registro en el historial. Test: editar nota o fecha no cambia ningún saldo (`Libro.verificar()` en cero) y la fusión no pierde el renombre de uno ni la nota del otro.
- **Áreas sin revisar a fondo:** Wrapped completo (la segunda pasada solo recorrió sus puntos de dinero), el detalle interno de Mesada y los ciclos de Spotify. Gastos fijos automáticos: no vi registro automático al llegar la fecha (no es seguro que falte). Presupuestos por categoría: cobertura de pruebas sin revisar. Importar CSV del banco no existe: decisión de producto.
- **Deshacer:** existe en Spotify, Cuentas y Alcancía pero no uno común; hoy es «Eliminar» con confirmación.
- **Alcancía:** la ofuscación (XOR de un byte) es discreción visual, no protege frente a quien abra el JSON. Al borrar un depósito, `Math.max(0, …)` recorta a cero en silencio si las dos copias del saldo ya difirieran (la sonda `registrarSonda('alcancia')` lo cubre en parte); `_alcanciaDecode` devuelve 0 ante texto corrupto.
- **Spotify:** el período es de 30 días exactos (documentado), así que la fecha de próximo pago se corre ~5 días al año frente al cobro real; conviene que se pueda ajustar visiblemente.
- **PIN y presupuestos:** el bloqueo por intentos usa el reloj del teléfono (aceptado); los avisos de presupuesto se guardan por dispositivo.
- **Lo que revisé y está bien (no tocar):** entrada de dinero (`money-input`, 12 dígitos, sin negativos ni notación científica), doble toque (las hojas se cierran en el mismo instante), días y fechas absurdas (día 1–31, un fijo del 31 en febrero), fechas por `fecha.js` (sin el clásico «el día se corre»), Service Worker sin `skipWaiting` automático, CSP sin `unsafe-inline` en `script-src`, escapado en `innerHTML` (11 asignaciones revisadas por muestreo, más `tipsHtml` de Inicio seguido hasta el final), reglas de Firestore vs rutas de la app, lógica de reglas compartida entre la app y el push.

### B.3 Pruebas y arnés

- **Integrar los 56 escenarios de Inicio:** ya están en `scripts/escenarios/`, `npm run escenarios` y `escenarios:coherencia`, y corren en `ci.yml`. Quedan: (1) **un solo arnés de navegador** (`pruebas-navegador.js` y los escenarios repiten el servidor estático y el bloqueo de Firebase; `archivar`, `buscador` y `saldos` ya usan `scripts/lib/navegador.js`); (2) el arnés usa `S`, `refresh`, `Loader`, `aplicarMigraciones`, `Salud`, `Periodo` como globales: **se romperá cuando se quiten (M-02)**, solución: un gancho de pruebas `window.__mf = { S, refresh, … }` que el puente no pueda llevarse; (3) las expectativas son textos de la interfaz, así que cada cambio de redacción obliga a tocar `lista.js` (déjalo dicho en `docs/escenarios-inicio.md`); (4) no cubren avisos de Plata comprometida, combinaciones de avisos ni sincronización con Firebase.
- **Emulador de Firestore** para reglas y conflictos de `rev`: lo decides tú; las reglas actuales las revisé a ojo (owner-only, `hasOnly` por documento, tope de 950 000 en `payload`) y las 8 pruebas del simulador dieron lo esperado.
- **Fuzz de fusión** (20 000 casos, 0 altas perdidas, 0 ids duplicados) corrió con script propio; si quieres, se convierte en test (≈ 40 líneas).

### B.4 Pruebas manuales que solo puedes hacer tú

Nada de lo de abajo se ha visto en un navegador ni en un teléfono. **Hazlas en una cuenta de prueba, no en la real** (importar reemplaza todo). Datos: `node scripts/generar-datos-prueba.js` crea `datos-prueba.json` (≈ 33 meses sintéticos). **Antes, descarga un respaldo.**

**Despliegue y nube**
1. Despliegue **nuevo** (commit nuevo o Actions → *Run workflow*), nunca «Re-run». Si repite «Found 0 artifact(s)», pasar el log del paso «Subir dist/».
2. Abrir la app en PC y celular, recargar hasta que salga «Actualizar» y probar un recorrido normal.
3. Publicar la versión actual de `firestore.rules` en la consola; luego guardar un gasto, recargar y hacer un respaldo en la nube.
4. Dos pestañas (y dos dispositivos reales): fusión, botón «Actualizar» en ambas y «borrar todos los datos» desde una (la otra debe avisar y recargar vacía).
5. Avisos push con la app cerrada en el celular (instalada); el evento `push` nativo no se pudo probar en teléfono real.
6. **No** exigir `ci` como regla de protección de `main` (`subir.sh` hace push directo y GitHub rechazaría tus propios push).
7. Teclado: recargar en el celular y comprobar que ya no se abre el teclado numérico solo. Si `subir.sh` dice que no pudo instalar Chromium, correr `npx playwright install chromium`.
8. Comprobar la visibilidad del repo (si es público, los logs de Actions los lee cualquiera; S1 ya no escribe contenido personal, pero conviene saberlo).

**Saldo derivado y datos**
9. Los saldos de Cuentas, Inicio y Patrimonio coinciden con los de antes; recargar y siguen iguales; crear cuenta con saldo inicial y una cajita; registrar, editar y borrar gasto, ingreso, transferencia, pago de tarjeta y abono de préstamo y ver que cada saldo vuelve al valor anterior.
10. Editar una cuenta (nombre, color, icono) y mover plata entre cuentas: sin «NaN», vacío ni saldo en 0 raro.
11. Cajitas de Nu: los intereses del mes se materializan y el saldo cuadra.
12. Exportar un JSON (no debe traer `saldo` en cuentas ni cajitas) y reimportarlo; importar un respaldo **viejo** (con `saldo` guardado): saldos iguales y, si hacía falta, un ajuste «Saldo importado».
13. Con **dos dispositivos** y movimientos distintos sin sincronizar: al sincronizar el saldo suma ambos sin duplicar. Lo mismo con rendimientos de la misma cajita Nu en el mismo mes, con depósitos de Alcancía distintos, con la eliminación del MISMO depósito (baja una vez) y con la eliminación del MISMO gasto (no devuelve de más).
14. Configuración: «Tamaño de tus datos» dice «de 940 KB»; provocar un error (`Promise.reject(new Error('prueba'))`) y verlo en «Errores recientes» con «Copiar» y «Limpiar»; Análisis dice «se mantuvo igual» y «Aún sin gastos este mes».

**Cierre de períodos** (con `datos-prueba.json`; con datos reales no aparece hasta ~oct 2028)
15. Aparece la tarjeta «Cierre de períodos»; el botón muestra resumen, aviso de Wrapped sin guardar, descarga de respaldo, y pide PIN si existe; al terminar sale «Períodos cerrados … guardados en la nube».
16. Antes y después NO cambian: saldos de cada cuenta y cajita, patrimonio, deuda de cada tarjeta y préstamo, totales de Inicio y Análisis. Gastos filtrado a un mes cerrado muestra «Mes cerrado»; editar o borrar ahí se bloquea; Cuentas muestra «Saldo anterior»; el CSV trae «Resumen del mes cerrado»; repetir el botón no cambia nada; importar el respaldo previo en otra cuenta recupera el detalle.
17. Con dos dispositivos: cerrar en A; en B (sin sincronizar) crear un gasto con fecha de mes cerrado y sincronizar: aviso «Llegaron N registro(s) de meses ya cerrados» y alerta en Configuración con «Ya los revisé».

**Respaldos**
18. Importar JSON: el diálogo lista «ahora X, en el archivo Y»; Respaldos → «Ver» (sin PIN, no cambia nada) y «Restaurar» (mismo resumen antes del PIN); un respaldo viejo se ve con el saldo correcto; «Eliminar» borra de nube y equipo, advierte si es el único «previo» y no pide PIN. Confirmar que las reglas desplegadas son las del repo.

**Módulos**
19. Eliminar desde una cuenta (saldo inicial, ingreso, retiro, transferencia, gasto): un solo diálogo y el saldo vuelve; repetir en cuenta personalizada y en cajita. Gasto dividido entre 2 cuentas: aparece en las dos y borrarlo desde una devuelve ambas.
20. Plata comprometida: recibir un ingreso con destinos y sobrante y eliminarlo, también con un adelanto hecho.
21. Nu: crear cajita sin y con tasa, retirar con saldo 0, Chequeo rápido, letras en el campo de tasa; todos los botones responden. Sheets con ids renombrados: Registrar pago de Mesada, Pago de lo pendiente, Agregar dinero, movimiento de Nu.
22. Encargos: «Compra con TC» y eliminarla (la cuenta destino vuelve exacta, baja la deuda de la tarjeta, desaparece la fila); igual con diferencial; transferencia entre encargos eliminada desde un lado desaparece en el otro.
23. Gastos fijos: pagar con fecha del mes pasado y eliminar (vuelve a pendiente y se puede volver a pagar); pagar con tarjeta y eliminar; pagar la tarjeta desde una cuenta y eliminar.
24. Spotify (agregar integrante, marcar pago, costo, historial), Tarjetas (compra y pago) y Alcancía (depósito desde una y varias cuentas): eliminar deshace. Consola sin `[clase]` ni «El libro no cuadra».
25. **Nuevo:** archivar a una persona con deuda (debe avisar y no archivar), en cero (sale de Préstamos y Encargos con «Ver archivados»), y luego darle un préstamo desde otro dispositivo (debe reaparecer). Buscador: orden por más reciente, búsqueda por monto y por fecha, teclado (flechas, Enter, Esc), y abrir un resultado de Préstamos o Encargos con la red lenta.
26. Con un backup real, código anterior y nuevo: `node scripts/equivalencia.js <backup>` y luego `--comparar … --tol=1`.
27. Con datos reales, confirmar que Análisis de un mes con CDT no muestra «sin explicar» (se corrigió el generador de escenarios, no la app; ver B.7).

### B.5 Decisiones tuyas (no son tareas hasta que decidas)

| Decisión | Opciones y recomendación |
|---|---|
| Partir los archivos enormes | Criterio del dueño: se parte si mejora la app. Ver M-13 |
| Minificar / bundler | M-01 lo recomienda como paso de despliegue, sin cambiar cómo se escribe el código |
| Tema claro | Hoy solo oscuro |
| Wrapped «ofrecer, no imponer», CDT anticipado, mes natural | B.1 |
| Spotify «sacar del plan» y archivar encargo/tarjeta | A.3 y A.4; recomendación: mismo contrato «solo en cero» |
| Importar CSV del banco, deshacer común, editar registros | B.2: producto |

Descartadas (no reabrir sin motivo nuevo): cifrar de extremo a extremo y el PIN (el PIN es un candado de pantalla, la nube no se cifra y las notificaciones del servidor siguen funcionando); libro único sin espejo; renombrar los campos guardados (ya hecho en el esquema 12).

### B.6 Reglas de trabajo y del repo (para no repetir el análisis)

- **Criterio del dueño:** lo que importa es que el resultado sea excelente, no el riesgo ni cuánto haya que reformar (nadie la usa todavía). Justificar un riesgo con «vale la pena si la estructura mejora».
- **Bug vs diseño:** distinguirlos siempre; ante un bug, causa raíz, prueba que falle con el código anterior, arreglo mínimo y entrada en el CHANGELOG. **Validar cada prueba rompiendo a propósito el código** (ha encontrado 7 bugs reales).
- **Antes de afirmar algo del código, leerlo:** los `.md` envejecen.
- **Descartes ya razonados:** libro de patas de caja (no partida doble); las tarjetas de crédito no son cuenta del libro (su deuda se deriva); no hay `Libro.mover`; Spotify conserva su lista de hechos además del espejo; sin framework de UI; un solo documento en Firestore.
- **Interfaz:** tuteo; sin símbolos de texto como íconos (`→ ← ✓ ⚠`: palabras o SVG); sin estilos inline en código nuevo (clases en `css/styles.css`).
- **Convenciones que comprueban las pruebas:** nada de abreviaturas (`dif` → `diferencia`; ver `scripts/convenciones.js`); archivos nuevos en kebab-case; todo `.md` citado desde el código debe existir en `docs/`; un módulo solo importa archivos que `js/main.js` carga antes y expone sus exports con `exponerGlobales`; toda función pura nueva de `core` va en la lista de `tsconfig.json` y debe pasar `checkJs`; `mapa-codigo.md` se regenera con `node scripts/generar-mapa.js`; cada cambio lleva su entrada en `docs/CHANGELOG.md` (y en `docs/changelog/<tema>.md` si el código la cita).
- **Trucos del arnés** (`tests/support/`): `loadApp([...archivos], { permissive: true })`; al sandbox le faltan `WeakMap`, `TextEncoder/Decoder`, `btoa/atob`; `assert.deepEqual` falla entre realms de `vm` (comparar con `JSON.stringify`); `createFakeDom` necesita TODOS los ids que lee el código; `save()` anota una foto del patrimonio (excluir `patrimonioCierres`/`patrimonioHistorial` al comparar); la protección por antigüedad bloquea pagos viejos con operaciones posteriores (desactivarla con `S.config.proteccionAntiguedad` en secuencias).
- **Preparar el entorno de pruebas:** descomprimir los zips, copiar los archivos sueltos a la raíz (`eslint_config.js` → `eslint.config.js`), `npm ci` y `node --test`. Sin `npm ci` fallan por dependencias (jsdom, eslint, acorn, `dist/`) unas 14 suites: no es el código. Confirmado de nuevo con este zip: con `npm ci`, 1 370 de 1 370.

### B.7 Diagnósticos ya cerrados (para no reabrirlos)

- **«Sin explicar» de $124 mil en `hero-04` y `salud-09`:** no era un fallo de la app. Era el interés del CDT de 15 M en el historial sintético del generador de escenarios; se corrigió el generador (`coherenciaHistorial`). Qué NO hacer: subir el umbral a un porcentaje del patrimonio (taparía un error real); `umbrales.js` queda en `minimo: 30000`.
- **Pocos datos / saldo inicial:** reproducido, ya se comporta bien (balance del mes = 0 y consejo neutro). La caída de «−$2.000.000 en dos días» no se pudo reproducir; si vuelve, anotar los pasos exactos.
- **Copia de un conflicto sin fusión:** resuelto (el aviso sale después de guardar la copia y dice dónde quedó).
- **Campos guardados con abreviaturas:** ya renombrados (esquema 12). `docs/CHANGELOG.md` parte 5 (~l. 501–509) todavía dice que se dejaron a propósito: añadir una línea que remita a la parte 8 para que nadie la lea como estado actual.

### B.8 Documentación y limpieza

- `docs/auditoria-tecnica.md` **sigue en el repo** (decisión tuya). Unas 97 líneas de comentarios en `index.html`, `js/` y `css/` lo citan con números de hallazgo que ya no existen en el archivo: cambiarlas por `docs/changelog/infraestructura-seguridad.md` o quitarlas. Su contenido útil está en este documento (M-17, B.1).
- Los `.md` de la raíz (git los ignora con `/*.md`) que este documento reemplaza: `MEJORAS-APP.md`, `mejoras-mis-finanzas.md`, `mejoras.md`, `pendientes-mejora-12.md`, `propuesta-renombres.md`, `CONTINUAR1.md` (traspaso histórico de octubre 2026, mucho ya no es cierto), `revision-estructural-mis-finanzas.md` y sus dos adendas, y ahora también `pendientes.md` y `MEJORAS-NUEVAS.md`.
- Documentos que citan cosas que ya no existen: `docs/changelog/mesada.md` l. 36 y 117 (historia: dejar); `docs/libro-de-movimientos.md` §3 regla 1 y §4 (`c.saldo` ya no se guarda: actualizar). **Al borrar `pendientes.md`** hay que cambiar sus citas en `docs/diseno-saldo-derivado-y-cierre.md` (l. 3, 55, 90) y `docs/cierre-de-periodos.md` (l. 9), que apuntan a «`pendientes.md` §…».
- Deuda menor: 18 avisos `no-unused-vars` (revisar a mano, a veces señalan lógica a medias); las acciones de `ci.yml` van por etiqueta (`@v6`), no por SHA (Dependabot lo compensa).

### B.9 Qué borrar

Con las secciones A y B de este documento puedes borrar **`pendientes.md` y `MEJORAS-NUEVAS.md`** sin perder nada vigente: lo hecho está en A.3, lo abierto en A.1, A.4 y B.1, las pruebas tuyas en B.4, las decisiones en B.5 y las reglas de trabajo en B.6. Antes de borrar `pendientes.md`, cambia las cuatro citas de B.8. La lista de «ya resuelto con evidencia» (§12 de `pendientes.md`) no se trasladó porque no es trabajo pendiente: está en `docs/CHANGELOG.md`.

---

*Fin del documento.*
