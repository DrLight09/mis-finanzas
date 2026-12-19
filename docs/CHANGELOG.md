# Historial de cambios de Mis Finanzas

Aquí quedan las entradas más recientes (de la v117 en adelante, por fecha y versión del Service Worker). El resto del historial está en `docs/changelog/`:

- **Por tema** (qué cambió en cada módulo y por qué; el código cita estos archivos en sus comentarios):
  - [Arranque](changelog/arranque.md)
  - [Infraestructura / seguridad](changelog/infraestructura-seguridad.md)
  - [Sheets / UI](changelog/sheets-ui.md)
  - [Libro de movimientos](changelog/libro-de-movimientos.md)
  - [Cuentas](changelog/cuentas.md)
  - [Gastos](changelog/gastos.md)
  - [Inicio](changelog/inicio.md)
  - [Análisis financiero](changelog/analisis-financiero.md)
  - [Patrimonio y cálculos globales](changelog/patrimonio-y-calculos-globales.md)
  - [Salud financiera](changelog/salud-financiera.md)
  - [Proyección financiera](changelog/proyeccion-financiera.md)
  - [Prestado](changelog/prestado.md)
  - [Préstamos](changelog/prestamos.md)
  - [Encargos](changelog/encargos.md)
  - [Mesada](changelog/mesada.md)
  - [Spotify](changelog/spotify.md)
  - [Tarjetas de crédito](changelog/tarjetas-credito.md)
  - [Plata comprometida](changelog/plata-comprometida.md)
  - [Protección por antigüedad de movimientos](changelog/proteccion-antiguedad-movimientos.md)
  - [Wrapped](changelog/wrapped.md)
  - [Actividad reciente](changelog/actividad-reciente.md)
  - [Personas](changelog/personas.md)
  - [Configuración](changelog/configuracion.md)
  - [Lista de mejoras de octubre 2026](changelog/lista-de-mejoras-de-octubre-2026.md)
- **Por fecha** (v85 a v116, 1 al 10 de noviembre de 2026): [cronologico-2026-11.md](changelog/cronologico-2026-11.md).

Regla: una entrada nueva va **aquí, arriba**; cuando haya más de unas diez, las más antiguas se pasan a `docs/changelog/` (por tema si hablan de un módulo, por fecha si no).

---




## 2026-12-19 · 4x1000 en los demás flujos de salida

- Cobran 4x1000 (si está activo y según el tope/exenta de la cuenta) y lo devuelven al eliminar el movimiento: pago de tarjeta, Me deben (prestar), Yo debo (pagar), Spotify, encargos («yo puse» y préstamo del faltante), alcancía (depósito desde una cuenta, como retiro a efectivo) y plata comprometida (gasto pagado desde una cajita). La validación de saldo suma el 4x1000 para no dejar la cuenta en negativo.
- `Plata.devolverGmfDe(origenLibro)`: devuelve el 4x1000 que el libro tenga con ese origen (cobro y exento) sin que el módulo guarde nada en su registro; es idempotente (cuenta el neto por cuenta).
- `npm run gmf-flujos` (scripts/pruebas-gmf-flujos.js): comprueba en la página real préstamo, deuda propia y tarjeta (cobra, devuelve, el libro cuadra).

## 2026-12-19 · Cuentas: hoja «Configurar cuenta» y bolsillos para cualquier cuenta

- Rinde (EA %), «Paga», 4x1000 (calcular, tipo, cuenta exenta, varios titulares, el banco asume) salían sueltos en el detalle de las cuentas que no son de ahorro. Ahora viven en la hoja «Configurar cuenta» (engranaje en la cabecera, también en la pantalla de cajitas; Efectivo no lo muestra). Cada cambio se guarda al instante.
- Bolsillos: `subcuentas` es de cada cuenta, no de la marca. «Tiene bolsillos» se ofrece al crear cualquier cuenta (menos Efectivo; el preset solo marca el valor por defecto: hoy solo Nu) y se cambia después en «Configurar cuenta». Activarlo exige saldo 0; quitarlo, que no queden cajitas. Cambia entre la pantalla simple y la de cajitas.

## 2026-12-19 · Logos: 7 marcas nuevas y reemplazo de Lulo, Nequi y BBVA

- Entran Banco Agrario, Dale!, Itaú, Mercado Pago, Plata, RappiPay y Ualá (18 marcas). Lulo, Nequi y BBVA usan ahora los SVG oficiales de la persona.
- Nequi y BBVA ya no arman su fondo: usan su cuadro propio. Se borra `_logos.html` (hoja de prueba manual del Nu, nada la usaba).
- `logos-componer.js`: aísla `id` y clases por marca (Mercado Pago salía con los colores de Nequi en `_selector.svg`), convierte `<style>` en atributos, admite marcas con una sola versión de cuadro y `cuadro` como `<use>` del símbolo claro/oscuro.
- `scripts/escenarios/escenarios.js` (pasos de `subir.sh`): los 56 escenarios fallaban al importarse porque el generador seguía en el modelo viejo (esquema 12, `tipo`, cuenta `ahorro`) y la app ya está en `SCHEMA_BASE` 14 con `producto` y `subcuentas`. Ahora lee la versión de `js/core/persistencia.js` y usa el modelo actual; `npm run escenarios`: 56 ok.
- Pendientes: Banco Popular y MOVii.

## 2026-12-18 — Cuentas: logo con fondo, biblioteca de iconos y selector de apariencia

- Una marca se ve por defecto con su logo y su fondo (símbolo `cuadro`): el del cuadro claro/oscuro de la marca o, si solo hay isotipo, uno armado con `fondo`/`tinta` de `marca.json`. El isotipo suelto queda como «Solo símbolo».
- Biblioteca de 41 iconos genéricos en una sola sprite (`img/iconos.svg`, `scripts/iconos-componer.js`, ids estables).
- «Nueva cuenta» / «Editar cuenta»: pestañas Logos · Iconos · Iniciales. La cuenta guarda `logo` | `glifo` | `iniciales`; el `emisor` (4x1000) no cambia por cambiar el dibujo.
- Probado: `npm test` (1593), lint, tipos y el panel renderizado en Chromium a 390 px. NO probado: teléfono real ni flujo completo en la app con Firebase.

## 2026-12-18 — Logos: un solo sistema, la cuenta guarda su logo, caché propia

- Arreglado: en «Nueva cuenta» (selector, vista previa y fila de ícono) Nu, AV Villas, Banco de Bogotá, Banco de Occidente y Lulo salían vacíos (pintaban `ic.svg`, que las marcas con logo no tienen). Ahora `iconoPresetHtml`.
- Quitado el sistema viejo (`js/core/logos.js`, carpetas `.webp`, `tests/logos.test.js`, `preparar-logo.js`): estaba sin cargar y dejaba 5 pruebas en rojo.
- Los 6 logos que vivían como SVG dentro de `iconos-cuenta.js` (Nequi, Bancolombia, Daviplata, BBVA, Davivienda, Caja Social) pasaron a `recursos/logos-fuente/`. `iconos-cuenta.js` bajó de 23 KB a 6 KB (JS publicado: 1918 KB → 1902 KB).
- `scripts/logos-componer.js` genera además `_selector.svg` y `js/core/catalogo-entidades.js`: `marca.json` es la única fuente (antes se copiaba a mano a `ICONOS_CUENTA` y los colores ya diferían).
- La cuenta guarda `logo` y `emisor` al crearse o editarse; pintarla y el 4x1000 ya no dependen del catálogo.
- El service worker no precachea `img/entidades/`: los guarda al verlos (`mis-finanzas-logos`).
- Probado: `npm test` (1586), `npm run lint`, `npm run tipos`, build (precaché sin logos, logos en dist/), selector y cuentas renderizados en Chromium. NO probado: teléfono real, modo sin conexión con el service worker real, Firebase.

## 2026-12-18 — Logos de entidades: un archivo SVG por marca

SVG nuevos (Nu, AV Villas, Banco de Bogotá, Banco de Occidente, Lulo) compuestos en `img/entidades/<marca>.svg` con símbolos `isotipo`/`claro`/`oscuro` y variables CSS (`scripts/logos-componer.js`). El preset de Nu deja de llevar el SVG dentro del JS. Ver `docs/recursos-logos.md`.

## 2026-12-18 — 4x1000 en gastos

Gasto desde una cuenta, dividido y pago de gasto fijo: valida monto + cobro, cobra y guarda `gasto.gmf`; eliminar el gasto devuelve el cobro. Con tarjeta de crédito no se cobra.

## 2026-12-17 — 4x1000 en «Retirar»

El retiro paga 4x1000 como salida a un tercero (aviso en la vista previa, valida monto + cobro) y eliminarlo devuelve el cobro.

## 2026-12-17 — 4x1000: aviso en «Mover plata»

Al transferir, la vista previa muestra el cobro (`Plata.vistaGmf`), el total que sale y si queda dentro del tope exento.

## 2026-12-17 — 4x1000: eliminar una transferencia devuelve el cobro

La reversión de una transferencia no vuelve a cobrar (`sinGmf`) y `Plata.devolverGmf` devuelve el cobro y libera lo exento del tope.

## 2026-12-17 — 4x1000 conectado a «Mover plata»

`S.gmf` (`activo`, `esquema`, `cuentaMarcada`; apagado por defecto) y por cuenta `producto`, `titularidadCompartida`, `bancoAsumeGmf`, editables en el detalle de la cuenta. `Plata.transferir` calcula el cobro (misma entidad: no; otra: sí, salvo tope exento del mes, que se lee de `libro[].gmf`) y valida monto + cobro. Solo este flujo: los demás (gastos, retiros, pagos de tarjeta, préstamos, Spotify, encargos) aún no.

## 2026-12-17 — Rendimiento sin cajitas: sin pago doble entre dispositivos

Cada abono lleva un id fijo (`rend:cuenta:mes` para pago mensual, `rend:cuenta:día` para diario), así dos dispositivos que liquidan lo mismo quedan en uno al unir los datos. Los intereses del mes de estas cuentas se leen del libro (ya no se guarda `rendimientos` para ellas).

## 2026-12-17 — Rendimiento en cuentas sin cajitas

`cuenta.rinde` = tasa EA y pago mensual o diario. Interés diario sobre el saldo de cierre reconstruido desde el libro; se liquida al cargar la app. Cambiar la tasa no es retroactivo.

## 2026-12-17 — Disponible: rendimiento propio y opción de ocultarlo

Solo en cuentas con cajitas: `usaDisponible` (apagado por defecto; no se oculta con plata adentro), `tasaDisponible`, `fechaDisponible` y `rendimientos`; reusa `calcC`. Arreglado: como origen, `cuenta:ID` de una cuenta con cajitas ofrecía el total de la cuenta y no solo el disponible.

## 2026-12-17 — Cuentas con cajitas: saldo disponible

Toda cuenta tiene saldo propio; el total de una cuenta con cajitas = disponible + cajitas + CDT (`ahorroTotal`). La pantalla muestra «Disponible: $X · Mover» cuando hay plata, y «Mover plata» ofrece «Cuenta (disponible)». El disponible no genera rendimiento (llega con las tasas, fase 4 del plan de rendimiento).

## 2026-12-17 — Cuentas: `producto` reemplaza a `tipo`

`cuenta.producto` (ahorros, deposito, corriente, efectivo) y `cuenta.subcuentas`; `emisor` en el catálogo; esquema 14. Además: cálculo del 4x1000 (`js/core/gmf.js`, sin conectar) y catálogo de logos (`js/core/logos.js`).

## 2026-12-16 — Fase 1A de Cuentas: `cajita` pasa a `subcuenta` por dentro

Identificadores, `S.subcuentas`, fuente `subcuenta:ID`, ids y clases; `nu-calc.js` → `rendimiento.js` y `nu.js` → `subcuentas.js`. `SCHEMA_BASE` = 13 (no importa datos anteriores). El texto visible sigue diciendo «cajita» (fase 3). Pendiente: prefijo CSS `nu-`.
Probado: `npm test` (solo fallan las 2 de iconos, por no venir `icons/` en el zip). NO probado: navegador real, teléfono, Firebase.

## 2026-12-16 — Mover plata en Nu: selector «¿A qué cajita?»

Dentro de una cuenta de ahorro (Nu), si hay más de una cajita, el desplegable de «Mover plata» se cambia por un botón con el nombre y el saldo que abre la hoja «¿A qué cajita?» (cuadrícula de 2 columnas, la elegida resaltada con ✓). El `<select>` sigue siendo la fuente de verdad y solo se oculta, así que el resto de la lógica no cambió. Las demás cuentas y la pestaña Transferir siguen con el desplegable (decisión A). Con una sola cajita tampoco aparece.

Probado: npm test 1568, lint, tipos, smoke, navegador (axe), teclado, foco, escenarios, arranque y capturas en celular y PC. NO probado: celular real, iOS, hoja con muchas cajitas (10).

## 2026-12-16 — Chequeo rápido: estado en vivo

Cada cajita del Chequeo rápido muestra, mientras escribes, «Cuadra con lo calculado» o «Tienes $X más/menos de lo calculado» (se compara con el total esperado, encargos incluidos). Solo informa: el aviso de diferencia grande al guardar sigue igual.

Probado: npm test 1568, lint, capturas en celular y PC (diferencia). NO probado: el caso «Cuadra» con saldo real (las cajitas de prueba valían $0), celular real.

## 2026-12-16 — Cuentas: revisión de detalles (selector, header, radios, carga, teclado)

1) Inicio → cuenta: el botón mandaba el identificador «cuenta:[object Object]» (se pasaba el objeto en vez del id), por eso no abría la cuenta tocada (en PC quedaba Efectivo; en celular no abría nada). Corregido en js/core/refresh.js; la fila elegida se marca antes de pintar el detalle y el detalle entra con una animación corta de opacidad (respeta «reducir movimiento»). Hover y fila seleccionada en PC ahora tienen la misma geometría (antes la seleccionada tenía margen y relleno propios). 2) En PC el título, «Ordenar» y la lista van en una sola tarjeta, como el prototipo. 3) Radios de las tarjetas de Cuentas reducidos (24/22/20/18/16 → 18/16/14/14/12). 4) Ordenar en PC: el asa quedaba como celda de una rejilla que ya no existía y empujaba todo a la esquina; ahora va fija a la izquierda y las filas siguen en columna. 5) Header móvil: Inicio era la única pantalla con título de 28 px; ahora todas usan la misma regla. 6) `.sec-fila` solo la usa Cuentas; el margen grande salía de sumar el de la clase (18 px) y el del título (14 px): quedó uno solo. 7) Teclado y sheets (sheet-teclado.js): cuando el teclado se cierra sin pasar por otro campo (p. ej. al tocar el botón del selector de íconos) se suelta el espacio reservado, y tras cada foco se vuelve a medir 5 veces (120 a 1600 ms) además de los avisos del navegador, por si el aviso llega tarde o no llega. 8) «Registrar saldo inicial» ya con el diseño del prototipo (fase 4D). 9) Carga de una pantalla: se empieza a bajar su código al acercar el cursor o el dedo al botón del menú, y si aún así falta se muestra un esqueleto con la forma de la pantalla (3 columnas en PC) en vez del texto «Cargando…».

Probado: npm test 1568, lint, tipos, acoplamiento, smoke, navegador (axe), teclado (PC), foco, escenarios, arranque, repintado y capturas/mediciones en celular y PC. NO probado: el punto 7 en un celular real (no se puede reproducir aquí; si falla de nuevo se puede activar el panel con #sheetdebug en la URL para ver qué mide), iOS.

## 2026-12-16 — Cuentas fase 4D: diálogos, estados vacíos y hojas restantes

Todos los diálogos de confirmación de la app (archivar, eliminar, avisos) pasan al estilo del prototipo: tarjeta centrada, botones en pastilla apilados, acción de peligro en salmón. Los avisos de un solo botón («No se puede archivar…») ya no muestran «Cancelar». Cuenta archivada: banner ámbar con botón «Reactivar» ancho. Cuenta nueva: «Registrar saldo inicial» como fila con ícono y los movimientos vacíos dentro de su tarjeta. Pantalla de la cajita con el orden del prototipo (acciones dentro de la tarjeta, Meta y CDTs como filas con ícono, nombre al final). Meta vacía con ícono de meta y botón verde. Chequeo rápido (filas con el valor a la derecha) y Cambio de tasa con X, parejas y botones en una fila en PC.

Probado: npm test 1568, lint, tipos, acoplamiento, smoke, navegador (axe), teclado, foco, escenarios, arranque y capturas en celular y PC. NO probado: celular real, iOS; la hoja de Chequeo rápido con cajitas reales (en las capturas no había cajitas aptas) ni el Cambio de tasa en pantalla; el estado «Cuadra / diferencia» en vivo del Chequeo del prototipo no se hizo (es lógica nueva).

## 2026-12-16 — Cuentas fase 4C: encargos en la cuenta, sin resultados

En el detalle de una cuenta (no de ahorro) los encargos pasan a una fila compacta «Encargos en esta cuenta · N personas · total» que abre una hoja con cada persona y su saldo; tocar una persona abre su encargo como antes. El texto «Sin resultados para esos filtros» queda más legible. «Solo Efectivo» ya funcionaba como el prototipo (sin botón Ordenar con una sola cuenta). Los encargos dentro de cuentas de ahorro (por cajita, con intereses) no cambian.

Probado: npm test 1568, lint, tipos, smoke, navegador (axe), teclado, foco, escenarios, arranque y capturas en celular y PC. NO probado: celular real, iOS.

## 2026-12-16 — Cuentas fase 4B: modo Ordenar

En el modo Ordenar las cuentas son fichas sueltas con el asa de arrastre a la izquierda (antes tapaba el saldo) y «Listo» va en verde. Solo CSS; el arrastre y los botones subir/bajar no cambian. La pantalla de cuentas archivadas ya coincidía con el prototipo y no se tocó.

Probado: npm test 1568, navegador (axe), teclado, foco, arranque y capturas en celular. NO probado: arrastre con el dedo en un celular real, iOS.

## 2026-12-16 — Cuentas fase 4A: movimientos agrupados por día

La lista de movimientos de la cuenta (y de las cajitas) ahora lleva un encabezado por día («14 nov», con año si no es el actual) y una ficha con ícono a la izquierda (sale en rojo, entra en verde, transferencia y apertura en azul). La fecha sale de la fila porque ya está en el encabezado, pero la búsqueda por fecha sigue funcionando. `filaMovimiento` (compartida) ganó un parámetro opcional `icono`; Gastos y Encargos no lo usan y quedan igual.

Probado: npm test 1568, lint, tipos, acoplamiento, smoke, navegador (axe), teclado, foco, escenarios, arranque, repintado y capturas en celular y PC. NO probado: celular real, iOS.

## 2026-12-16 — Cuentas fase 3D: hojas de CDT y Meta

Crear CDT, Cobrar/Cerrar CDT y Meta de ahorro con el estilo del prototipo: monto grande con «$», tasa y retefuente y fechas en parejas, resumen en verde, X en PC y botones en una fila (regla de hojas). Los ids y la lógica no cambian.

Probado: npm test 1568, lint, tipos, smoke, navegador (axe), teclado, foco, escenarios, arranque y capturas en celular y PC. NO probado: celular real, iOS.

## 2026-12-16 — Cuentas fase 3C: Saldo inicial y detalle del movimiento

«Corregir saldo inicial» con la fila del saldo actual, el campo grande y la vista previa; el detalle del movimiento con etiqueta de color, monto grande, «Registrado desde», caja Antes/Después y el botón «Eliminar movimiento» (nuevo, solo si la fila de la lista también lo tenía; usa la misma confirmación de siempre). Se quitaron 3 clases viejas.

Probado: npm test 1568, lint, tipos, acoplamiento, smoke, navegador (axe), teclado, foco, escenarios, arranque, repintado y capturas en celular y PC. NO probado: celular real, iOS.

## 2026-12-16 — Cuentas fase 3B: Nueva y Editar cuenta

La hoja (la misma para crear y editar) ahora tiene: vista previa de la cuenta arriba (ícono, nombre y «Saldo»/«Ahorro» en vivo), fila «Ícono» que despliega la lista y se recoge al elegir, nombre, saldo inicial, fila «Color» con su punto que despliega los colores, e interruptor «cuenta de ahorro» con su explicación. X arriba a la derecha y botones en fila a la derecha en PC (regla de §2 ter). Misma lógica de siempre (presets, tipos, nombres repetidos).

Probado: npm test 1568, lint, tipos, smoke, navegador (axe), teclado, foco; capturas móvil y PC de crear y editar. NO probado: teléfono real; el selector de ícono sigue en rejilla (el prototipo lo abre como lista).

## 2026-12-16 — Regla de botones del pie de hoja en PC

Una sola regla para toda hoja con formulario: en PC, «Cancelar» y la acción principal van en una fila a la derecha (`.sheet-acciones`, píldoras de 44 px), no uno por fila. Se generalizó la de Mesada con el estilo del rediseño y se aplicó a Mover plata y Editar saldo inicial. En celular no cambia. Documentada en docs/guia-estilo-sheets.md §2 ter.

Probado: npm test, navegador, teclado y foco; captura PC de Mover plata. NO probado: PC real. Las demás hojas se pasan a la regla al rediseñar su módulo.

## 2026-12-16 — Cuentas fase 3A: «Mover plata», una sola ventana

Agregar, Retirar y Transferir (y los «Entró/Salió» de Nu y el menú +) pasan a UNA ventana con pestañas: monto grande, vista previa, cuenta de origen/destino con saldo, descripción, fecha y «Más opciones» (saldo inicial, extraordinario, nota). Cambiar de pestaña conserva monto, fecha y nota. En PC, dos columnas. Se borraron las 5 hojas viejas (agregar-dinero, menú agregar, restar-dinero, nu-movimiento, transferir) y su código. La lógica queda en tres funciones sin DOM (moverAgregar, moverRetirar, moverTransferir) y la ventana solo lee los campos. Desde Nu, Agregar/Retirar se limitan a las cajitas de esa cuenta.

Probado: npm test 1568 (tests de agregar, retirar, transferir y Nu reescritos para la ventana nueva), lint, tipos, acoplamiento, smoke, navegador, teclado, foco, escenarios, arranque, repintado; transferencia real de punta a punta en móvil y PC con capturas. NO probado: teléfono real. Pendiente de la fase 3: Nueva/Editar cuenta, Saldo inicial, detalle del movimiento y hojas de CDT/meta.

## 2026-12-16 — Cuentas fase 2b: pantallas de Meta y CDTs de la cajita

Meta con tarjeta teñida, barra y estadísticas en DM Sans, chip de aportes y caja de saldo mínimo; botones Editar/Eliminar meta en píldora. CDTs con tarjeta sin borde, tarjeta roja si venció, celdas Apertura/Vence, Cobrar/Cerrar CDT en píldora y «Agregar otro CDT» punteado. «Esperado hoy» ahora sale redondeado.

Probado: npm test 1567, lint, tipos, acoplamiento, smoke, navegador, teclado, foco, escenarios, arranque; capturas móvil y PC de Meta y CDTs. NO probado: hojas Crear/Cobrar/Cerrar CDT y Configurar meta (siguen con estilo viejo; van con la fase 3), teléfono real.

## 2026-12-15 — Cuentas fase 2: ahorro (Nu), cajitas y pantalla de cajita

Tarjeta de ahorro teñida con total, intereses estimados y pastilla «Tasa EA %» en una fila; barra Agregar/Retirar/Transferir dentro de la tarjeta; «Cajitas» en una tarjeta con contador, «Chequeo rápido» en píldora y filas con icono, «+$/día», chips de CDT/Meta y monto. Pantalla de cajita con tarjeta teñida, nombre editable, barra de acciones y tarjetas de Meta y CDTs.

Probado: npm test 1567, lint, tipos, acoplamiento, smoke, navegador, teclado, foco, escenarios, arranque, repintado; capturas en móvil y PC. NO probado: Meta/CDT (subpantallas) restilizadas, teléfono real.

## 2026-12-15 — Cuentas fase 1: lista, tarjeta principal y movimientos

- Lista: una tarjeta con filas (logo, nombre, saldo, flecha), «Agregar cuenta» punteado y «Cuentas archivadas» en tarjeta; en PC la cuenta abierta se resalta con su color.
- Cuenta (Nequi, Efectivo, bancos y personalizadas): tarjeta principal teñida con el color de la cuenta, barra única «Agregar · Retirar · Transferir» (los botones de Nu y cajitas también dicen ahora Agregar / Retirar / Transferir), «Saldo disponible» en Efectivo, cabecera con botones neutros y saldo inicial en fila.
- Movimientos: búsqueda en píldora, filtros como píldoras y filas sin caja con separador.
- PC: columnas 300 · 370 (en cuadro) · resto.
- Falta (fases siguientes): Nu y cajitas, hojas de Mover plata, Nueva y Editar cuenta, Ordenar, Archivadas, encargos dentro de la cuenta, detalle del movimiento con «Eliminar» y movimientos agrupados por día.
- Probado: build, suite completa, lint, tipos, smoke, navegador, teclado, foco, escenarios, arranque, repintado, capturas PC y celular. NO probado: teléfono real, iOS, Firebase real.

## 2026-12-15 — Bienvenida: Cuentas, Seguridad con interruptores, tarjetas editables y esqueleto de PC

- Cuentas: cada tarjeta tiene cabecera (logo, nombre con puntos suspensivos, quitar) y los campos debajo; la tasa de Ahorro comparte fila con el saldo, así que ninguna tarjeta crece.
- Seguridad: interruptores para candado, huella y notificaciones (la huella pide primero el candado; las notificaciones activas no se apagan desde la app). Eventos `seguridadcambio` al activar o desactivar.
- Déjalo listo: la fila de tarjeta abre su edición y lleva flecha.
- Esqueleto de Inicio en PC: mismas 3 columnas y alturas que la pantalla cargada; el celular no cambia.
- Probado: build, suite completa, lint, tipos, smoke, navegador, teclado, foco, escenarios, arranque, capturas PC y celular. NO probado: teléfono real, iOS, huella real, Firebase real.

## 2026-12-15 — Bienvenida: Déjalo listo, Seguridad y Todo listo

- Déjalo listo: bloques compactos en 2 columnas en PC, scroll lejos de «Omitir», Mesada en una sola fila, tarjetas con cupo y deuda, menos espacio entre filas.
- Seguridad: PIN y notificaciones muestran «Activado» al instante (evento `seguridadcambio`).
- Todo listo en PC: chulo grande centrado y resumen en 4 tarjetas.
- Probado: build, suite completa, navegador, escenarios, capturas PC y celular. NO probado: teléfono real, iOS, Firebase real.

## 2026-12-15 — Eliminar cuenta sin popup bloqueado, panel de Salud animado y barra de ejemplo

- Eliminar cuenta: si Firebase pide acceso reciente, la ventana de Google se abre ANTES de borrar nada (antes se abría después de borrar datos y esperar la red, y el navegador la bloqueaba con auth/popup-blocked; la cuenta quedaba sin datos pero con sesión y, al volver a entrar, no salía la bienvenida). Si se bloquea o se cierra, no se borra nada y el aviso lo dice.
- El texto «INTERNAL ASSERTION FAILED: Pending promise was never set» viene de la ventana de acceso con Google, no del almacenamiento de Firestore: se anota pero ya no muestra el aviso de «almacenamiento dañado».
- PC: el panel de Salud también anima su salida (desliza y el fondo se aclara), y al cerrarlo Inicio no repite su animación de entrada (el panel estaba encima).
- Logos, iconos, menú, cabecera y barra de abajo no se seleccionan ni se arrastran a otra pestaña.
- «Barra de abajo» (Bienvenida y Configuración): tarjetas con dibujo, círculo de elección y vista previa «Así queda» como el prototipo.

Probado: npm test, build, lint, tipos y verificación automática de la animación de salida en PC. NO probado: eliminar cuenta con Google real, celular real, iOS, GitHub Pages.

## 2026-12-15 — Bienvenida con iconos y sin «Iconos de cuentas»

- Se elimina la opción «Iconos de cuentas» (logos o dibujos) de Configuración, la Bienvenida y el resumen final: siempre se ven los logos. Se borra `_iconoGenerico` y su lectura de `S.apariencia.iconosCuentas` (un valor viejo guardado se ignora).
- Bienvenida en PC como el prototipo: panel izquierdo de 260 con la marca y los 8 pasos (chulo en los hechos), contenido centrado de 940 y tarjetas en 2 o 3 columnas, «Omitir» arriba a la derecha y pie con «Volver» / «Importar un respaldo» a la izquierda y el botón principal a la derecha.
- Iconos en cajas de color en cada fila (cómo funciona, secciones, déjalo listo, seguridad); marca de 64 al empezar y chulo al terminar en celular; botón de volver circular. Cuentas: fichas con «+» para las que faltan y, abajo, las ya elegidas con su saldo y una equis para quitarlas.
- Pilar «Deuda» de Salud: ahora se muestra siempre en el detalle (antes se ocultaba sin deuda propia y la tarjeta de PC sí lo mostraba).
- Prototipo al día: sin la opción de iconos (Bienvenida y su resumen, celular y PC) y sin el tablero «Cuentas · con iconos».

Probado: npm test, build, lint, tipos, acoplamiento, smoke, navegador, teclado, foco, escenarios, arranque, repintado y recorrido automático de los 8 pasos en celular (390) y PC (1351×624). NO probado: celular real, iOS, Firebase real, GitHub Pages.

## 2026-12-15 — Inicio en PC según el prototipo

- Tres columnas (patrimonio y cuentas · gastos, tarjetas y proyección · avisos y salud), con separación menor y filas compactas.
- Gastos, tarjetas, salud y proyección tienen tarjeta propia de PC; celular no cambia de diseño.
- «Ver detalle» de Salud abre un panel a la derecha (se cierra con X, Escape o clic afuera); ya no hay botón de volver en PC. «Ver en Análisis» muestra la proyección en tres columnas.
- «Registrar» es un panel en la esquina, sin X. Buscador de la cabecera menos blanco y menú lateral según la guía §12.
- El cuadro de CDTs solo aparece si hay algún CDT. Sin datos, la tarjeta de patrimonio sale gris.
- Celular: en el detalle de la proyección, la línea de deuda de tarjetas queda después del cuadro de 30 días.

Probado: npm test, build, lint, tipos, acoplamiento, smoke, navegador, teclado, foco, escenarios, arranque, repintado y capturas en PC (1000 y 1366, sin datos, con datos y con muchas cuentas). NO probado: celular real, iOS, Firebase real, GitHub Pages.

## 2026-12-14 — Bienvenida de primer uso

- Nueva pantalla de 8 pasos (celular y PC): presentación, apariencia, cuentas con su saldo, secciones, «Déjalo listo» (tarjetas, prestado, encargos, mesada y Spotify con los formularios de siempre), seguridad y resumen. Sale sola solo si no hay datos; se repite desde Configuración → «Ver la bienvenida».
- Secciones ocultables en un solo registro (`js/core/secciones.js`): se suman Tarjetas, Encargos, Plata comprometida y Alcancía. Una sección con datos no se puede ocultar.
- Apariencia (`js/core/apariencia.js`): iconos de cuentas (logos o genéricos) y barra con «+» al centro o botón flotante.
- Claves nuevas en `S`: `apariencia`, `bienvenidaVista`, `bienvenidaPendiente` (clasificadas en `cierre.js`).
- Prototipo al día: paso «Déjalo listo» y elección de iconos; se quitan las propuestas.

Probado: npm test, build, lint, tipos, acoplamiento, smoke, navegador, teclado, foco, escenarios, arranque, repintado y recorrido automático en celular y PC. NO probado: celular real, iOS, Firebase real, GitHub Pages, huella y notificaciones reales.

## 2026-12-14 — Inicio: Efectivo, iconos de cuentas y esqueleto de la barra

- La fórmula del patrimonio dice «Efectivo» cuando es la única cuenta.
- Icono de Efectivo: el billete del prototipo. Los demás iconos de la app quedan pendientes de unificar con el prototipo.
- El catálogo de iconos pasa a `js/core/iconos-cuenta.js` (antes en `cuentas.js`, que carga después): Inicio ya no muestra «EF» antes del icono.
- La barra de abajo tiene esqueleto mientras carga. La regla anterior apuntaba a `.nav` (la barra es `.bottom-nav`) y nunca se aplicaba.
- Se borra la clave sin uso `invitacionCuentasOculta`.
- Prototipo: el tablero «sin cuentas (omitió el paso)» pasa a «solo Efectivo»; no puede haber cero cuentas.

Probado: npm test, lint, tipos, smoke, navegador, teclado, foco, arranque, escenarios y capturas en celular. NO probado: celular real, iOS, Firebase real, GitHub Pages.

## 2026-12-14 — Inicio: hojas «Registrar» y «Más opciones»

- Las dos son rejillas de mosaicos con botón de cerrar; «Registrar» usa los iconos del prototipo.
- «Más» deja de ser un menú aparte y pasa a ser una hoja como las demás (`#sheet-mas`): gana foco dentro de la hoja, Escape, fondo inactivo y sus opciones son botones que funcionan con teclado y lector de pantalla. Se borra el código propio del menú viejo (gesto, estilos y la opción de Alcancía que se inyectaba y nunca llegaba a usarse).

Probado: npm test, lint, tipos, smoke, navegador (incluye tocar una opción de «Más»), teclado, foco, arranque, escenarios y capturas en celular y PC. NO probado: celular real (en especial el gesto de arrastrar para cerrar), iOS, Firebase real, GitHub Pages.

## 2026-12-14 — Inicio en celular: gastos, tarjetas, salud, proyección y esqueleto

- «Gastos del mes» y «Tarjetas» son dos medias tarjetas. Gastos compara con el mes anterior a la misma fecha (`Periodo.gastoHastaDia`); sin mes anterior, muestra fijos y variables.
- Tarjetas resume deuda, uso y cupo disponible. En Inicio solo queda el aviso de lo que le falta a la cajita; las líneas «cubre la deuda» y «Vincula una cajita» ya no salen ahí (el detalle de cada tarjeta lo sigue mostrando).
- Salud: resumen en Inicio y detalle en pantalla propia (`screen-salud`, con botón volver). Se quita «Excelente / Regular / Necesita atención»: el único veredicto es el estado.
- Proyección: un mensaje en Inicio; el detalle completo pasa al principio de Análisis, con los próximos 30 días en cifras.
- Esqueleto de carga con la forma del Inicio nuevo (guía §8, lienzo de Inicio).
- Títulos largos ya no empujan los botones de la cabecera en celular.
- Escenarios financieros: `verificar.js` lee las clases nuevas de los avisos (con las viejas fallaban desde el cambio anterior) y dos casos de puntaje ya no esperan «Regular» ni «Necesita atención».

Probado: npm test (1561), lint, tipos, smoke, navegador, teclado, foco, arranque, escenarios (56) y capturas a 360 px, 390 px y PC con datos de ejemplo. NO probado: celular real, iOS, Firebase real, GitHub Pages. En PC el detalle de Salud todavía abre como pantalla (el panel lateral va con la etapa de PC).

## 2026-12-13 — Inicio en celular: cabecera, barra, patrimonio, avisos y cuentas
Probado: `npm test` (1561), lint, tipos, smoke, navegador, teclado, foco, capturas con datos de ejemplo. NO probado: teléfono real, iOS, Firebase real.
- Cabecera con el nombre de la sección; «Más» arriba y «+» al centro de la barra (celular).
- Tarjeta de patrimonio con franja Disponible / Prestado / CDTs y tono según la situación.
- «Necesita atención» en una tarjeta, con contador y tope; cuentas en filas (se abren al tocarlas). Se quitó la invitación «Agrega tu banco…»: con solo Efectivo hay un botón «Agregar cuenta».

## 2026-12-13 — Arranque: pantallas nuevas
Probado: `npm test` (1561), lint, tipos, smoke, navegador, teclado, foco y arranque en Chromium (repo y `dist/`), capturas en celular y PC. NO probado: teléfono real, iOS, Firebase real, huella real, GitHub Pages.
- Carga, inicio de sesión, PIN, huella (dentro del teclado), «¿Olvidaste el PIN?» y aviso de versión con el diseño del prototipo; PC en dos columnas.
- CSS de arranque solo en el `<head>` de `index.html`.
- «¿Olvidaste el PIN?» usa el diálogo común. Sus botones ahora se cablean en `dialogos.js` al cargar (antes, con la app: en la pantalla del PIN no habrían respondido). Prueba: `tests/dialogos.test.js`.
- Botón «Reintentar» si la carga se demora; textos propios al cerrar sesión y borrar datos.

## 2026-12-13 — Arranque: logo nuevo y orden en el código
Probado: `npm test` (1559), lint, tipos, smoke, navegador y arranque en Chromium, build y arranque desde `dist/`. NO probado: teléfono real, iOS, Firebase real (entrar y salir con Google), huella en un sensor real ni GitHub Pages.
- Logo «M que sube» en pestaña, carga, login, PIN, menú lateral de PC e iconos de la app. Sale de `scripts/generar-iconos.js` (`npm run iconos`).
- `pin-bio.js` se partió: `pin-seguridad.js` (hash, bloqueo, almacenamiento), `pin-huella.js` (WebAuthn) y `pin-bio.js` (pantalla y flujo).
- `pantallas-arranque.js` es el único que muestra u oculta la carga y el login.
- Pruebas nuevas: «Olvidé el PIN» y el logo.
- Corregido: con PIN puesto, si su código tardaba más de 5 s se mostraban los datos sin pedirlo; sin PIN y con red muy lenta, la carga podía quedarse para siempre.
- `guia-rediseno.md` une la guía de diseño v3 y la guía técnica.

## 2026-12-12 — Fusión aleatoria de dominio, recomendaciones de Salud, arnés único y CSS de Wrapped

Probado (entorno de Claude): 1 552 pruebas en verde, `lint` 0 errores, `tsc` limpio, `build`, `smoke`, `smoke:wrapped`, `navegador` (axe, también con `APP_ROOT=dist`), `arranque` (con `dist/`), `integridad` y los 56 escenarios con su control negativo. NO probado: celular real, Firebase real, `npm run nube`, el primer pintado de Wrapped en un celular con red lenta.

- **Fusión:** `tests/fusion-aleatoria-dominio.test.js` (nuevo). `fusion-propiedades.test.js` ya cubría libro aditivo, etiquetas y claves naturales; esta cubre lo que faltaba, con un oráculo escrito aparte de la implementación: baja contra edición (regla 3), personas repuestas (regla 8), alcancía recalculada y reversiones concurrentes. Validada rompiendo `fusion.js` de 4 maneras (las 4 se detectan).
- **Salud:** el consejo «ponerlos en un CDT» ya no sale con racha de déficit ni con el mes en curso en déficit (antes salía con 3 meses seguidos gastando de más). Su destino lo calcula `inicio.js` (`rutaAhorro`); `salud.js` ya no usa `cuentasAhorro`/`fuenteDeCuenta` (se quitaron de `js/tipos-globales.d.ts`). Los consejos llevan `pilar` cuando el pilar repite su texto palabra por palabra; la tarjeta deja a ese pilar solo con el semáforo. `scripts/escenarios/verificar.js` lee tres regiones nuevas (`consejos`, `consejosIr`, `pilaresTitulos`) y `lista.js` las afirma.
- **Arnés de navegador:** `scripts/pruebas-navegador.js` usa `scripts/lib/navegador.js` (servidor y bloqueo de red propios eliminados). `pruebas-arranque.js` conserva el suyo a propósito (necesita el `firebase-sync.js` real).
- **Medición:** `npm run medir:documento` (`scripts/medir-documento.js`): 5 años sintéticos = 320 KiB comprimidos, 31 % del límite de 1 MiB. Con `npm run navegador`, 7 360 filas se arman en 11 a 14 ms y se pintan en 13 a 31 ms.
- **Wrapped:** su CSS pasó de una cadena JS a `css/wrapped.css`, enlazado con `<link>` por `_wrappedInyectarEstilos`. `tests/interfaz.test.js` y `tests/cierre-wrapped.test.js` leen el archivo nuevo; `wrapped-line-path`, `wrapped-mensual-svg` y `wrapped-mes-dot` son anclas de JS sin estilo (`sinCss`).
- **Preparación para el rediseño:** (1) todo tinte de marca pasó de `rgba(200,240,96,.12)` literal a `rgba(var(--accent-rgb),.12)` (580 usos en CSS, JS e `index.html`; canales `--accent-rgb`, `--amber-rgb`, `--blue-rgb`, `--red-rgb`, `--purple-rgb`, `--nu-rgb` en `:root`): cambiar la paleta es cambiar `:root`. Comprobado en Chromium: al cambiar solo `--accent-rgb` cambian el tinte del CSS y el que pone JS. (2) Hex sueltos fuera de `:root`: 56 a 8 (tokens `--on-accent`, `--on-color`, `--spotify`, `--nequi`, `--toast-*`; trinquete bajado). (3) Los 7 SVG de `actividad-reciente.js` y el degradado de `analisis.js` usan `var(--…)`. (4) El `:root` crítico de `index.html` pasó a ser idéntico al de `styles.css` (antes era un subconjunto: sin los canales, el login y los toasts habrían perdido sus tintes hasta que cargara el CSS). (5) `tests/tokens-color.test.js` (nuevo) vigila canal contra base, que no vuelvan los rgba literales y que los dos `:root` coincidan. (6) `docs/guia-rediseno.md` (nuevo): dónde vive cada cosa visual y qué no se cambia solo con `:root`.
- **Repintado más rápido (`Periodo.conMemoria`):** con 5 años de datos y la CPU 4× más lenta en Chromium, `refresh()` tardaba 211 a 318 ms y ahora 63 a 146 ms (perfil de CPU: el bucle de `gastosPorMes`, `retirosManuales`, `umbralCompraGrande` y `pagosFijos` se repetía decenas de veces por repintado). Mientras corre `refresh()` esas cuatro funciones se calculan una vez por estado y opciones y devuelven siempre una copia. La memoria se vacía al terminar (también si falla), tras la normalización `refresh-datos` y en cada `save()`. `tests/periodo-memoria.test.js` (10 casos): cifras idénticas con y sin memoria en 3 historiales (con compra grande y retiros manuales), copias independientes, nada viejo al terminar, invalidación por `save()`, anidado y dos estados distintos; validada rompiendo la implementación de 4 maneras. Las 28 capturas y los 56 escenarios no cambian. Medible con `npm run repintado` (`scripts/medir-repintado.js`). NO medido en celular real.
- **Capas CSS y capturas:** todo el CSS pasó a `@layer legado` (hojas, `<style>` crítico y reglas de color por cuenta); `@layer legado, nuevo;` se declara en el `<head>`. Un CSS nuevo, sin capa o en `nuevo`, gana sin `!important` (comprobado en Chromium). `tests/critico-css.test.js` entiende la capa. Se quitaron 8 reglas CSS sin uso (`ix-button-033`, `ix-button-155`, `ix-div-283` a `288`). Nueva herramienta `npm run capturas` (`scripts/capturas-pantallas.js`): 28 capturas deterministas y comparación píxel a píxel; las capturas con y sin capa, y con el build minificado, son idénticas.

## 2026-12-11 · Arranque: Inicio se pinta con la copia local mientras el servidor confirma

Probado: suite completa (1537 pruebas, 0 fallos), `npm run lint`, `npm run tipos`, `npm run build`, `npm run smoke`, `npm run navegador` y la prueba nueva `npm run arranque` (Chromium real con el `firebase-sync.js` verdadero contra un Firestore simulado: con copia, sin conexión y sin copia); las pruebas nuevas se comprobaron contra el código anterior y contra tres mutaciones y fallan como deben. NO probado: en el celular con datos reales, ni el LCP real (hay que repetir Lighthouse con una cuenta con datos; con la cuenta vacía no hay copia que mostrar).

- **Decisión del dueño (2026-12-11): sí a pintar con la caché.** Reemplaza la decisión de la fase 23 («sin caché primero»; ver la entrada más abajo y `docs/rendimiento-arranque.md`). Con un payload bien leído en la copia de este dispositivo, Inicio se ve ya; el esqueleto gris y la pantalla de carga quedan para quien no tiene copia.
- **Candados:** la app sigue inerte y sin guardar (`_dataLoaded=false`) hasta que el servidor confirma, con una barra fina (`body.sincronizando-nube`). Lo que iba tras una carga confirmada (oyentes, vencimientos de CDT, snapshot diario, resumen de cierre, `appDataLoaded`) sigue ocurriendo tras la confirmación (`_cerrarPrimeraCarga`), no antes. Sin conexión se habilita a los 5 s con la copia; si el servidor responde sin documento o falla el canal, modo lectura y la app vuelve a aceptar toques.
- **Arreglo de paso:** tras una primera carga en modo lectura, al llegar la confirmación ahora también corren el snapshot diario de patrimonio y el resumen de cierre de mes (antes quedaban para la apertura siguiente).
- `arranque-ui.js`: `terminarEsqueletoInicio(mantenerInerte)` y el global nuevo `liberarAppInerte`. `firebase-sync.js`: `_initAppUI` se separa en `_pintarApp` (pinta) y los oyentes. `scripts/pruebas-arranque.js` entra en `ci.yml`.

## 2026-12-11 · Estilos armados por JS pasan a clases, y la guardia de estilos vale para todo `js/`

Probado: suite completa (1533 pruebas, 0 fallos), `npm run lint`, `npm run tipos`, `npm run smoke` y `npm run navegador` (axe en 12 pantallas y 55 hojas, 66 botones tocados en Chromium real); las tres guardias nuevas se comprobaron rompiéndolas a propósito. NO probado: el aspecto en el celular de los botones «De una cajita / De la tarjeta» y del balance de Plata comprometida, ni del tooltip de las barras de Análisis, el chip del perfil en Encargos y el «Cargando…» de pantalla (el CSS es el mismo texto de antes, ahora en clases).

- `plata-comprometida.js`: los botones de origen usaban `style.cssText += …` en cada cambio (el texto de estilo crecía sin límite); ahora llevan una sola clase de estado (`is-origen-cajita`, `is-origen-tarjeta`, `is-origen-inactivo`). El balance usa `is-exceso`, `is-libre`, `is-asignado` e `is-sin-comprometer`.
- `encargos.js` (chip del perfil → `.encargo-perfil-chip`), `analisis.js` (tooltip de barras → `.analisis-barra-tooltip`) y `navegacion.js` (`.screen-loading`, que ya tenía la clase pero no la regla) dejan de poner estilos con `cssText`.
- Los tooltips de Análisis, Inicio y barras comparten ahora las variables `--tooltip-fondo` y `--tooltip-borde`: los colores hex fuera de `:root` bajan de 60 a 56 (trinquete actualizado).
- `tests/interfaz.test.js`: tres guardias nuevas que valen para TODO `js/` (antes solo miraban la lista CONVERTIDOS): sin `style=""` estático, sin `.style.cssText` (salvo el panel de diagnóstico de `sheet-behavior.js`), y las clases de estado existen en `css/styles.css`.

## 2026-12-11 · Corrección: la herramienta del Paso 5 no está en ningún tag (solo documentación)

Probado: `convenciones`, `interfaz`, `finanzas` y `sesion-y-despliegue` sin fallos nuevos frente a los archivos originales (2 fallan igual en ambos por falta de `npm ci` en el entorno). NO probado: suite completa.

Sin cambios de código. `docs/mis-finanzas.md`, `docs/guia-estilo-sheets.md` y `tests/README.md` decían que `scripts/paso5/` se conserva en el tag `paso5-cerrado`. Ese tag no existe (ni en GitHub ni en local) y la carpeta nunca estuvo en un commit. Ahora dicen que no se conserva. No hace falta: todos los archivos con estilos convertidos están vigilados por `tests/interfaz.test.js` y lo que queda inline es `display:none` que JS conmuta o valores calculados. Tampoco se conserva la foto «antes» de aquella conversión (esquema 9, sin uso).

## 2026-12-10 · Lighthouse de arranque: lectura de las tres corridas (solo documentación)

Sin cambios de código. Se registró en `pendientes-y-decisiones.md` («Rendimiento de arranque») la lectura de las tres corridas del 10-dic: móvil 56 y 51, escritorio 69; el LCP depende de que lleguen la sesión y la escucha de Firestore, el mayor costo de CPU es evaluar `firebase-init.js`, y la fila de CLS de `#health-score-card` se reemplazó porque el único cambio de diseño medido fue `#inicio-gastos` (0,044). Las palancas quedaron ordenadas allí.

## 2026-12-10 · CDT cerrado antes de vencer, año de Mesada fuera de los datos y «Eliminar varios» respaldos

Probado: suite completa (1 530 pruebas), `lint` y `tsc` limpios; cada cambio fallaría si se quita su pieza clave (comprobado rompiendo a propósito la protección del respaldo más reciente). NO probado en pantalla ni en celular.
- **CDT antes de vencer (`nu.js`, `index.html`):** «Cerrar CDT» ya no acredita el rendimiento teórico (`calcCDT`) con un diálogo. Abre el mismo sheet que «Cobrar CDT vencido», en modo anticipado: pide el valor real que depositó el banco (muchos CDT no se pueden cerrar antes; los que sí, pagan menos por penalización, o menos que el capital si se venden en el mercado). Antes de vencer SÍ se acepta un valor menor al capital, con un aviso rojo de cuánto se pierde; ya vencido sigue sin aceptarse. La confirmación dice cuánto difiere del estimado. Pruebas en `tests/cuentas.test.js` (5).
- **Año visible de Mesada (`calc-helpers.js`, `mesada.js`, `eventos-base.js`, `persistencia.js`, `estado.js`, `cierre.js`):** `S.mesadaAnio` era estado de pantalla guardado como dato: mirar otro año dejaba el estado «sucio» (un guardado de más, y con dos dispositivos un posible «Se combinaron tus cambios») y el año del PC aparecía también en el celular. Ahora es `mesadaAnioVista()` / `mesadaFijarAnioVista()`, solo en la pestaña (arranca en el año actual). Los respaldos y documentos viejos que traen la llave se limpian al cargar; `cierre.js` la clasifica como `meta` obsoleta. Se descartó mover el año a `S.mesadas.anio`: seguiría sincronizándose.
- **«Eliminar varios» respaldos (`configuracion.js`, `styles.css`):** en la lista de respaldos, con 2 o más, el botón «Eliminar varios» pasa a casillas; el más reciente no se puede marcar (se conserva siempre); una sola confirmación que dice cuántos son y de dónde; borra uno por uno y, si alguno falla, sigue con los demás y dice cuántos se borraron; advierte si lo marcado son todos los respaldos «previos» (los de antes de importar o restaurar). Rehúsa mientras hay una importación o restauración. Pruebas en `tests/respaldos.test.js` (3).

## 2026-12-09 · Textos de Inicio: tendencia en construcción y deuda de tarjeta; revisión de plurales y del puntaje de Salud

Probado: suite completa, `lint` y `tsc` limpios; 2 pruebas nuevas en `tests/finanzas.test.js`. NO probado en pantalla.
- «Tendencia en construcción» (`inicio.js`) ya no dice «Vuelve en unos días»: dice «Estará lista en N día(s)», con los días que faltan para `UMBRALES.proyeccion.diasMinimos` y el plural correcto.
- «Deuda TC» de la tendencia: si hay deuda ajena (encargos o préstamos pagados con tarjeta) dice «Deuda TC total X: Y tuya y Z de encargos y préstamos (ya descontada del patrimonio)»; sin ajena, «Deuda TC: X (ya descontada del patrimonio)». Antes era «Deuda TC: X (propia Y) ya descontada…», que se leía como «debo X».
- Revisión de plurales (búsqueda de cantidad + días/meses/semanas/movimientos en `js/`): no hay ningún «1 días» posible. Los textos con cantidad variable ya tienen plural (`día${…}`) o su umbral es de 2 o más (racha de déficit, días de la lista de pagos, día más movido ≥ 3).
- Historial y reinicios: «borrar todo» devuelve el estado a su valor inicial (historial vacío, así que vuelve «Tendencia en construcción», lo esperado) e importar o restaurar trae el historial del archivo (si el archivo no lo trae queda vacío). No hay un reinicio inesperado.
- Puntaje de Salud sin datos: ya estaba resuelto en la tarjeta de Inicio: con `sinBase` no se pinta el anillo ni el número (solo el estado, los consejos y los pilares en ámbar o rojo, o el bloque «Todavía no hay datos suficientes»); el puntaje no se muestra en ningún otro sitio. Se cierra la fila.

## 2026-12-09 · `deleteGastoVar` unificado con el tipo `gasto` del contrato de eliminar

Probado: suite completa, `lint` 0 errores, `tsc` limpio; las pruebas de ida y vuelta de gastos (`tests/cuentas.test.js`) y las secuencias fallan si se quita la devolución del gasto (comprobado en el borrado genérico, que comparte código). NO probado: celular real.
- `gastos.js`: `deleteGastoVar` ya no tiene flujo propio: conserva solo el aviso de que un gasto generado desde otra sección se borra allí, y llama a `Reversibles.eliminar('gasto', id, { movimientoId: id, desdeGastos: true })`. Se borró su copia de la reversión, de la simulación y de la medición del historial de patrimonio, y los imports que quedaron sin uso.
- `movimientos.js`: el tipo `gasto` sirve a las dos pantallas (historial de una cuenta y lista de Gastos): `buscar` lo encuentra directo en `S.gastosVar`; con `desdeGastos` la confirmación y el aviso conservan sus textos («Eliminar gasto», «Gasto eliminado»). Misma protección por antigüedad y misma simulación exacta que antes.
- Dos diferencias a favor: si el gasto ya no existe dice «Este gasto ya se eliminó» (antes pedía confirmar y no hacía nada), y la reversión de compra/pago de tarjeta espera a que carguen las Tarjetas (antes asumía que ya estaban).
- Pruebas nuevas en `tests/cuentas.test.js`: una sola pregunta con su texto y su aviso, doble borrado sin efecto, y gasto de otra sección bloqueado.

## 2026-12-09 · Revisión de los avisos `no-unused-vars` (19 → 17)

Probado: suite completa, `lint` 0 errores (17 avisos), `tsc` limpio.
- Se revisaron los 19 a mano. Dos eran cálculo desperdiciado y se quitaron: `refresh.js` calculaba en cada refresco el interés diario de todas las cajitas (`interesesDe`, que llama a `calcC` por cajita) y no usaba el resultado; `encargos.js` llamaba a `_getEncargoSaldoPorCuenta` en el desglose por cuenta sin usar el resultado (el desglose se arma desde `mapRaw`).
- Los 17 restantes son restos inofensivos, ninguno es lógica a medias: variables de desestructurar que no se usan (`normales`, `d`, `db/doc/setDoc`, `anioK`, `movimientos`, `y`, `svgH`), valores de color calculados y no aplicados (`colorOrigen` en la vista previa de transferir, `color` de «Encargos en esta cuenta», `diffCol` del tooltip de Análisis, `tipo` del chip de «llega pronto», que siempre usa la clase ámbar), el `cambiado` de marcar pagos en Plata comprometida y exportaciones `let` sin consumidor visible para el lint (`gastoTab`, `spotifyDestinoPago`, `spotifyDestinoNombre`). Se dejan: quitarlos no cambia nada visible y toca 10 archivos.

## 2026-12-09 · Secuencias aleatorias: compra de encargo con tarjeta y mesada con plata de un encargo

Probado: `tests/secuencias-modulos.test.js` (8 semillas × 120 pasos); fallan las 8 si se quita a propósito la reversión de la deuda de la tarjeta (`encargos.js`) o la de la salida del encargo en la mesada (`mesada.js`). Solo pruebas, sin cambios en la app.
- Dos operaciones nuevas en la mezcla: «encargo: compra pagada con tarjeta» (la plata del encargo llega a una cuenta y sube la deuda de la tarjeta) y «mesada: pago con plata que ya estaba guardada en un encargo». Se crean, se borran en orden cualquiera y entre medias de las demás.
- Además del saldo, el libro, el historial de cada cuenta y el espejo, ahora se vigila tras cada paso la deuda de la tarjeta contra un modelo, y al final que vuelva a 0 y que no quede ningún cargo de encargo en su historial.
- Misma limitación de siempre: la creación en Encargos se arma a mano replicando lo que escribe el formulario (lee el DOM); la eliminación y el pago de mesada usan las funciones reales.

## 2026-12-09 · Validar al importar: avisos que no bloquean

Probado: `tests/avisos-respaldo.test.js` (5 pruebas), `lint` y `tsc` limpios. NO probado en pantalla.
- `configuracion.js`: `_avisosDelRespaldo(data)` revisa un respaldo antes de importarlo o restaurarlo y `_textoImpacto` los añade al diálogo bajo «Avisos (no impiden continuar)»: (1) puntos del historial de patrimonio con fecha futura (reloj mal puesto al guardar) y (2) meses, de los últimos 36, cuyo cambio de patrimonio queda sin explicar por encima del umbral de la conciliación (`UMBRALES.conciliacion.minimo`, vía `Periodo.conciliar` sobre el propio respaldo). La fecha que cubre el respaldo ya la daba la línea «Movimientos de X a Y».
- No bloquea nada y nunca lanza: un respaldo viejo o raro simplemente no trae avisos. La validación de estructura (`_validarEstructuraJSON`) no cambia. El resumen lo usan Importar JSON, Restaurar respaldo y Ver respaldo.

## 2026-12-09 · Reversión por tipo: el borrado genérico de movimientos.js al contrato común

Probado: suite completa, `lint` 0 errores, `tsc` limpio; las secuencias aleatorias y las pruebas de cuentas fallan (19) si se quita a propósito la devolución de un gasto y de una salida manual. NO probado: celular real ni `npm run reversibles` (Chromium).
- `movimientos.js`: `eliminarMovimientoDe` conserva sus pasos previos (releer la nube, «ya se eliminó», fila secundaria que se borra desde su sección dueña, préstamo/abono hacia Préstamos) y desde la protección en adelante llama a `Reversibles.eliminar`. Los tipos `transferencia`, `salida_manual`, `ingreso`/`apertura`/`entrada` y `gasto` declaran ahora `buscar`, `simular`, `confirmacion`, `revertir`, `terminar` y `aviso` además de su protección. Antes ese flujo estaba escrito a mano en la función, con una cadena de `if` por tipo.
- Misma regla de seguridad de antes: si mientras se confirmaba el movimiento ya lo borró otro clic, otra pestaña u otro dispositivo, `revertir` no toca nada (revertir dos veces duplicaría la plata). Si Tarjetas no carga o la transferencia no se puede revertir, se aborta sin dejar nada a medias.
- Con esto todos los tipos con borrado de plata pasan por el mismo contrato: `PENDIENTES_DE_MIGRAR` queda vacío en `tests/reversibles-contrato.test.js`.
- Sin cambios: `deleteGastoVar` (gastos.js) sigue siendo la ruta de borrado de un gasto desde la pantalla de Gastos; solo comparte con este flujo la protección por antigüedad (`Reversibles.proteger('gasto', …)`). Unificarla es el siguiente paso si se quiere un único camino para los gastos.

## 2026-12-09 · Reversión por tipo: Encargos y Mesada al contrato común

Probado: suite completa, `lint` 0 errores, `tsc` limpio; las pruebas de ida y vuelta existentes de Encargos y Mesada fallan si se quita un paso de la reversión (comprobado rompiendo a propósito la deuda de la TC y el borrado del pago de mesada). NO probado: celular real ni `npm run reversibles` (Chromium).
- `encargos.js`: `deleteMovimientoEncargo` ya no tiene flujo propio; declara `encargo-movimiento` y `encargo-saldo-inicial`. `buscar` redirige una porción de una salida dividida a la que lleva los efectos (antes era una llamada recursiva); `validar` conserva, antes de cualquier pregunta, los dos impedimentos de siempre (la salida viene de Mesada; el encargo, o el otro de una transferencia, quedaría en negativo); en «viejo» sigue el diálogo «Movimiento antiguo» propio; el aviso de la simulación exacta sigue contando como confirmación. Cuerpo de la reversión sin cambios.
- `mesada.js`: `eliminarMesadaPago` y `deshacerPendienteMesada` declaran `mesada-pago` y `mesada-abono`. Mismos textos y misma protección (solo si el pago toca una cuenta o encargo; en «viejo» el diálogo genérico de movimiento viejo).
- Si el registro ya no existe ahora avisa («Este movimiento ya se eliminó», «Este registro ya se eliminó», «Este abono ya se deshizo»); antes salía sin decir nada. Las funciones devuelven `{ ok, motivo }`; los llamadores no usan el valor.
- Contrato (`utilidades-ui.js`): gancho `validar` (impedimentos propios, antes de la protección) y `simular` puede devolver `confirmado: true` (la persona ya aceptó en el aviso; no se repite la confirmación normal). Deudas no lo usa y no cambia.
- Pruebas: doble borrado en Encargos y en Mesada, y los dos ganchos en `tests/reversibles-contrato.test.js`. Solo queda por migrar el borrado genérico de `movimientos.js`.

## 2026-12-09 · Reversión por tipo: Me deben / Yo debo al contrato común

Probado: 1 508 pruebas, `lint` 0 errores, `tsc` limpio; las pruebas nuevas fallan si se quita la reversión del movimiento. NO probado: celular real ni `npm run reversibles` (Chromium).
- `prestado.js`: `_eliminarMovimientoDeuda` ya no tiene flujo propio; los tipos `deuda-favor` y `deuda-contra` (un solo registro, `ctx.sentido`) pasan por `Reversibles.eliminar`. Mismo orden y mismos textos: protección solo si toca una cuenta real → simulación exacta en el libro → confirmación que dice cómo cambia la deuda → reversión (Alcancía, cuentas, espejos, grupos, integridad, historial de patrimonio) → guardar. En «viejo» sigue siendo UNA sola confirmación, la normal con el aviso de antigüedad (se pasa como `dialogo` de la protección). Ahora, si el movimiento ya no existe, dice «Este movimiento ya se eliminó» (antes salía sin avisar).
- Contrato (`utilidades-ui.js`): dos ganchos opcionales, `simular` (comprobación exacta en el libro, solo si no hubo confirmación de «viejo») y `revertir` que devuelve `false` para abortar antes de tocar nada (Alcancía sin cargar): `{ ok:false, motivo:'no-revertido' }`, sin guardar ni avisar.
- Las funciones `eliminarMovimientoDeudor` y `eliminarMovimientoMiDeuda` ahora devuelven `{ ok, motivo }`; los llamadores (`movimientos.js`, Alcancía) no usan el valor.
- Pruebas: `tests/reversibles-deudas.test.js` (abono, perdón, pago de Yo debo, doble borrado, cancelar, viejo, simulación rechazada) y los ganchos nuevos en `tests/reversibles-contrato.test.js`; la guarda del contrato acepta varios tipos por registro. Quedan por migrar: Encargos, Mesada y el borrado genérico.

## 2026-12-09 · Reversión por tipo: Spotify (cobro, pago y abono) al contrato común

Probado: 1 501 pruebas, `lint` 0 errores, `tsc` limpio; las 5 pruebas nuevas de Spotify fallan si se rompe a propósito la reversión del cobro. NO probado: celular real; `npm run reversibles` (Chromium) no se pudo correr en este entorno.
- `spotify.js`: `deleteSpotifyHistorial` y `deshacerAbonoPendienteSpotify` ya no tienen flujo propio; declaran los tipos `spotify-historial` (cobro o pago) y `spotify-abono` y pasan por `Reversibles.eliminar`. Se busca por `id` (antes por posición en la lista, que cambia si llega un cambio de otro dispositivo mientras se confirma): si ya no existe dice «Este movimiento ya se eliminó» / «Este abono ya se deshizo». Se borró `_borrarSpotifyHistorial` (su cuerpo es el `revertir`).
- Sin cambios de comportamiento: la protección por antigüedad sigue solo en el pago (el cobro no la tiene), con los mismos textos y una sola confirmación.
- La suscripción de un integrante (`deleteSpotify`) no mueve plata ni libro y se queda aparte, sin contrato.
- Pruebas: `tests/reversibles-contrato.test.js` (cobro, pago, abono, eliminar dos veces/cancelar, bloqueo por antigüedad, con las funciones reales). Quedan por migrar: Me deben / Yo debo, Encargos, Mesada y el borrado genérico.

## 2026-12-09 · Tras las pruebas 43 y 39: Esc, hojas apiladas, arrastre con teclado y borrado en dos pestañas

Probado: 1 495 pruebas, `lint` 0 errores, `tsc` limpio. NO probado: celular real ni navegador (en este entorno no hay Chromium: `teclado`, `arrastre`, `foco` y `navegador` no se corrieron).
- **Esc (`eventos-base.js`):** solo cerraba hojas con botón X (6 de 53). Ahora cierra la hoja de arriba, tomada de las abiertas en el DOM: pulsa su X o su botón con `data-close-sheet` (así hace su propia limpieza) o, si no, `closeSheet`. El foco vuelve al botón que la abrió (`closeSheet`).
- **«Nueva persona» sobre «¿A quién le debes?» (`personas.js`):** el selector se cerraba a mano al abrir «Nueva persona», que solo volvía con «Volver». Ahora ambas van por `openSheet`/`closeSheet`: «Nueva persona» queda apilada y cerrarla por fondo, arrastre, Esc o «Volver» deja ver el selector (con lo escrito). Al crear la persona se cierran las dos.
- **Arrastre con teclado abierto (`sheet-behavior.js`):** la hoja no se movía hasta soltar el dedo y arrastrar arriba/abajo la dejaba sin cerrar. Ahora el arrastre desde el agarre cierra el teclado y, pasados 14 px, la hoja sigue al dedo como siempre; a lo que baja el dedo se le resta lo que la hoja baja sola con el teclado (`posicionConTeclado`), para que no se adelante. Subir y volver a bajar no pierde el gesto.
- **Borrar el mismo movimiento en dos pestañas (`movimientos.js`, `firebase-sync.js`):** la segunda pestaña actuaba con datos viejos. `eliminarMovimientoDe` relee la nube sin el freno de 3 s (`_refrescarDesdeServidor({ forzar: true })`, que ahora espera a que se aplique) antes de decidir; si ya no existe dice «Este movimiento ya se eliminó». Además, si lo «fusionado» es idéntico a la nube (el mismo borrado en ambos lados) ya no se avisa «Se combinaron tus cambios» ni se vuelve a guardar: era lo que hacía repetirse el aviso.
- **Hoja pequeña tapada por el teclado en la app instalada (`sheet-teclado.js`):** el motor aprende la altura de la barra del navegador (`sheetKb.barra`, en localStorage, compartido con la pestaña del navegador) y se la resta al ascenso del sheet. En la app instalada no hay barra, pero se aplicaba igual el valor aprendido en el navegador: el teclado tapaba el pie del sheet (y a veces no pasaba la primera vez, antes de que se guardara). Ahora, si la app está instalada (`display-mode` standalone/fullscreen/minimal-ui o `navigator.standalone`), `barra` es 0 y no se lee ni se aprende. NO probado en celular real.
- Pruebas: `tests/hojas-cierre.test.js` (guardas de los cuatro arreglos).

## 2026-12-09 · Reversión por tipo: contrato común de eliminar

- `Reversibles` (js/core/utilidades-ui.js) ya no solo protege por antigüedad: un tipo que declara `revertir` se elimina con `Reversibles.eliminar(tipo, id, ctx)`, un solo flujo (buscar → protección → confirmación → revertir → terminar → aviso) que devuelve `{ ok }` o `{ ok:false, motivo:'no-existe'|'bloqueado'|'cancelado' }`. `proteger` ahora indica el `motivo` cuando dice que no.
- Migrados: **Tarjetas** (`tc-compra`, `tc-pago`; `eliminarCompraTC` y `eliminarPagoTC` quedan como envoltorios) y **Alcancía** (`alcancia-deposito`; `window.alcanciaEliminarDeposito`). El comportamiento visible no cambia; ya no hay dos copias del mismo esqueleto «proteger, confirmar, deshacer, guardar, repintar».
- Nuevo `tests/reversibles-contrato.test.js` (13 pruebas): el flujo con tipos de mentira (orden, ya no existe, cancelado, «viejo» con una sola confirmación, bloqueado, tipo sin `revertir`), la regla de oro de Tarjetas con las funciones reales (compra y pago: deuda, saldos, gastos espejo y libro como estaban), y guardas: todo tipo con `revertir` declara `confirmacion` y `buscar`, y está anotado en `COBERTURA`. Validé quitando la devolución de plata del pago y renombrando la `confirmacion` de Alcancía: fallan.
- `npm run reversibles` (en el CI): Chromium real, bundle publicado, Tarjetas cargada bajo demanda; toca el botón de eliminar, cancela y confirma el diálogo.
- `tests/convenciones.test.js`: `Reversibles.eliminar` cuenta como confirmar en «toda función de borrado pide confirmación».

## 2026-12-09 · Fusión: Personas (corrección), Encargos y cierres (pruebas)

- **Bug de diseño encontrado al escribir las pruebas:** si un dispositivo borra una persona sin relaciones y otro le presta o le encarga algo a la vez, la fusión aplicaba el borrado y el registro nuevo quedaba apuntando a una persona que no existe (I1 «persona-inexistente»), con plata asignada a nadie. Ahora `fusion.js` (regla 8, `reponerPersonasReferenciadas`) repone a la persona desde el lado que aún la tenía. Recorre todo el estado buscando `personaId`, así que cubre préstamos, encargos, Spotify, márgenes y mesada.
- Nuevo `tests/fusion-personas.test.js` (30 pruebas): «A archiva y B presta» (la persona se reabre con `hidratarEstado`), persona borrada y usada a la vez, una referencia ya rota no se inventa, renombrar + archivar conviven, camino «sin base» (se unen las altas sin duplicar ids), y una mezcla aleatoria de 20 semillas (crear, archivar, borrar, prestar) fusionada en los dos sentidos. Validé rompiendo la regla 8: fallan 4 pruebas.
- **Encargos y cierres en la fusión (pruebas, sin cambios de código):** `tests/fusion-encargos.test.js` (los 7 escenarios de Encargos, ahora en `tests/support/escenarios-encargos.js`, que comparte con `tests/ida-y-vuelta-encargos.test.js`) comprueba que dos dispositivos que eliminan el mismo movimiento devuelven la plata una sola vez (sin la deduplicación de reversiones fallan 6 de 9) y que eliminar y registrar a la vez conviven. `tests/fusion-cierre.test.js` comprueba que un dispositivo que cierra y otro atrasado que registra gastos (uno de un mes cerrado) fusionan con saldos exactos, y que dos cierres simultáneos del mismo corte dejan una entrada por cuenta (con ids al azar fallaba: el id fijo `cierre-<corte>-<cuenta>` es lo que lo sostiene).
- Se fijan dos límites conocidos que la fusión NO arregla pero la integridad (M-19) delata: dos personas con el mismo nombre creadas a la vez (I3) y dos filas «Me deben» de la misma persona creadas a la vez (I4). La plata no se pierde en ningún caso.

## 2026-12-08 · M-20: pruebas contra el Emulador de Firestore

- Nuevo `js/core/nube-rev.js` (`revDe`, `escribirConBase`): la transacción de guardado con `rev` salió de `_escribirNube` a un módulo puro, sin cambiar su comportamiento. Así las pruebas ejercitan el código de producción y no una copia.
- Nuevo `tests-nube/` con `reglas.nube.js` (`firestore.rules`: solo el dueño, forma exacta del documento, topes de payload, 100 ítems de índice y 50 tokens) y `sincronizacion.nube.js` (conflicto entre dos dispositivos, guardados simultáneos, reintento sobre la revisión nueva, documento viejo sin `rev`, rechazo de las reglas dentro de la transacción). `npm run nube` arranca el emulador con `firebase emulators:exec` (Java 11+; `firebase-tools` se baja con `npx`, no es dependencia) y las corre.
- `tests/nube-rev.test.js` prueba la misma lógica con una nube en memoria dentro de `node --test` (la validé invirtiendo la comparación de `rev`: 3 pruebas fallan).
- CI: job `nube` aparte, con `continue-on-error`, que no frena el despliegue. Dependencia nueva: `@firebase/rules-unit-testing`; `firebase.json` declara el emulador de Firestore (127.0.0.1:8080).
- **Las pruebas de `tests-nube/` no se vieron correr** donde se escribieron: el entorno no pudo bajar el emulador. Se comprobó la sintaxis y la lógica de `escribirConBase` en memoria; el primer resultado real es el del job `nube` en GitHub o `npm run nube` en el PC de Sebas.

## 2026-12-08 — M-18: fondo inerte y foco contenido en las hojas

- **Antes:** las hojas ya eran `role="dialog"` `aria-modal`, el foco entraba a la hoja al abrir y volvía al botón de origen al cerrar (eso ya existía), pero con una hoja abierta **Tab podía salir hacia el fondo** (cabecera, pantalla, barra de navegación) y un lector de pantalla podía leerlo.
- **Ahora:** `_sheetFondoInerte()` (`js/core/navegacion.js`) pone `inert` en el fondo mientras haya una hoja abierta: cabecera, menú lateral, búsqueda, pantalla, barra de navegación, el menú «Más» y las hojas que quedaron «al fondo» de la pila (la de arriba sigue interactiva; al cerrarla, la de abajo vuelve). Se llama desde `openSheet` y `closeSheet` (en `closeSheet`, ANTES de devolver el foco al origen) y, para las hojas que se abren con `classList` sin pasar por `openSheet` (algunas de Personas y Plata comprometida), lo dispara un `MutationObserver` de la clase de cada hoja (`bindOverlay` en `sheet-behavior.js`).
- **Decisiones:** se calcula del DOM (hojas con `.open`), no de `_sheetStack`, porque hay hojas que no pasan por `openSheet`. Quedan FUERA del inerte `#toast-container` (los avisos deben anunciarse con la hoja abierta), el diálogo propio y `#del-account-overlay`; esos viven dentro de `.app`, por eso no se hace inerte `.app` entero. Solo se quita el `inert` que puso esta función: el que pone `arranque-ui.js` mientras carga no se toca. No hay trampa de foco con envoltura propia: con todo lo demás inerte, Tab sale de la hoja al navegador y vuelve a entrar por ella.
- **Pruebas:** `npm run foco` (nuevo, en `ci.yml`): hoja simple, Tab ×40 sin caer en el fondo, regreso del foco al botón, pila de dos hojas, hojas con `classList`, avisos y diálogo fuera del inerte, y que no se quita un `inert` ajeno; validado rompiendo a propósito `_sheetFondoInerte` y el observador (ambos hacen fallar la prueba). Sin regresión en `navegador` (axe, 55 hojas, 66 botones), `teclado`, `smoke`, `arrastre` ni en las 1432 pruebas unitarias.
- **Sin probar:** lector de pantalla real (TalkBack/VoiceOver) y teclado físico en el celular.

## 2026-12-08 — M-02 cerrado: la etapa 3 se descarta con motivo

- Revisados los lectores de historia (`getMovimientosCuenta`, los normalizadores de Actividad reciente, la búsqueda): producen filas de formas distintas (con signo y saldo corrido por cuenta, por tipo de ítem, o de índice), así que una capacidad `historia.leer` común no se compartiría y no hay dos consumidores iguales. No se tocó código. Motivo y condición para reabrir en `docs/pendientes-y-decisiones.md`.

## 2026-12-08 — M-02 etapa 2: el detalle de un movimiento lee el registro de `Historia`

- `abrirDetalleMovimiento` tenía su propia búsqueda del registro (40 líneas con una rama por lista: encargos, préstamos, tarjetas, gastos, movimientos, transferencias, y otra más para el encargo del sobrante del diferencial). Ahora usa `Historia.ubicar(id)`; `Historia` suma las ramas `tc-compra`, `tc-pago` y `tc-movimiento` y devuelve `padre` (el encargo, deudor, tarjeta o ciclo de Spotify que contiene al registro). La fila del libro (Mesada, Ingresos fijos) sigue sin info rica, como antes.
- Efecto visible: ninguno esperado; la nota, el diferencial, el reparto por cuentas y el resto del detalle salen del mismo registro. Un id de compra o pago de tarjeta ahora se reconoce (el borrado genérico dice «se elimina desde la sección donde se creó» en vez de «ya se eliminó»).
- **Lo que el detalle sigue leyendo de la fila** (`data-movimiento-*`, `data-cuenta-key`): saldo antes y después, el signo del monto respecto a la cuenta que se está mirando y las otras cuentas implicadas. No son datos del registro sino de la vista de esa cuenta; para quitarlos hay que mover ese cálculo a cada dominio (etapa 3, `docs/pendientes-y-decisiones.md`).
- **Pruebas:** `tests/historia.test.js` (5): `padre` y las ramas de tarjeta, y el detalle abierto desde Préstamos, Encargos y Tarjetas muestra la nota del registro (validada anulando `Historia` en el detalle). Antes ningún test abría el detalle. Suite 1432.

## 2026-12-08 — M-02 etapa 1: contrato de «historia» (`js/core/historia.js`) y borrado sin confiar en el DOM

- **Antes:** `eliminarMovimientoDe` decidía qué revertir por los atributos que la vista dejaba en la fila (`data-movimiento-tipo`, `-fuente`, `-destino`, `-monto`, `-fecha`) y solo volvía a ubicar el registro en `S` para el detalle: si una vista rotulaba mal una fila, el borrado revertía otra rama o un monto de respaldo. Además, tres funciones (`eliminarMovimientoDe`, `_movimientoExiste`, el buscador del dueño de filas) enumeraban las colecciones por su cuenta.
- **Ahora:** `Historia.ubicar(id)` es el único que sabe en qué colección vive un registro (movimientos, filas propias del libro, encargos, préstamos, gastos, Spotify y sus abonos, transferencias) y devuelve `{ rama, registro, tipoBorrado }`; `Historia.existe(id)`. `eliminarMovimientoDe({ movimientoId })` solo recibe el id y todo lo demás (rama, cuenta, monto, fecha) sale de `S`. La vista (`_eliminarMovimientoImpl`) solo pasa el id.
- **Cambios de comportamiento (intencionales):** un id que ya no existe avisa «Este movimiento ya se eliminó» en todos los tipos (antes los préstamos decían «No se encontró…»); un registro que el borrado genérico no maneja (Spotify, un movimiento de encargo sin fila espejo) avisa «se elimina desde la sección donde se creó» en lugar de decir «eliminado» sin hacer nada; los préstamos con cualquier tipo distinto de `prestamo` se tratan como abono. Se eliminó `_movimientoExiste` (la reemplaza `Historia.existe`) y los respaldos de monto/fuente/fecha del DOM.
- **Sin tocar todavía:** el detalle de un movimiento (`abrirDetalleMovimiento`), el historial de cuenta, el feed y la búsqueda siguen leyendo sus fuentes y los `data-movimiento-*` de la vista (ya no los usa el borrado). Son las etapas 2 y 3 (`docs/pendientes-y-decisiones.md`).
- **Pruebas:** `tests/historia.test.js` (4: ubicar por rama, borrado con una fila que miente en tipo, monto y cuentas devuelve lo real a la cuenta real, entradas y transferencias, id inexistente y Spotify; validadas con la mutación «confiar en el tipo del DOM», que las rompe). Suite completa 1431 de 1431; `smoke`, `saldos`, `archivar` e `integridad` en Chromium. `tests/support/load-app.js` precarga `historia.js`.

## 2026-12-08 — M-19: registro único de invariantes, visible en la app

- **Antes:** cada comprobación de integridad (`Libro.verificar`, `Libro.verificarEspejo`, `Personas.verificar`, `movimientosSinClase`, `validarEstado`) vivía por su lado; `save()` avisaba solo de dos y nada se veía en la app.
- **Ahora:** `js/core/invariantes.js` (pura, sin DOM) es el registro. Contrato: `{ id, titulo, gravedad: 'grave'|'aviso', ayuda, vigilar?, verificar(estado) → problemas }`. Cada archivo dueño registra la suya: `saldos-libro` y `espejo-libro` (cuentas-fuentes), `personas` (personas-core), `clase` (persistencia), `estructura` e `ids-repetidos` (validar-estado). `Invariantes.verificar()` corre todas; `Invariantes.vigilar()` solo las marcadas `vigilar` (personas, clase), y `save()` la llama en lugar de los dos bloques sueltos (mismo aviso único por sesión en consola, ahora con prefijo `[integridad]`; desaparecen `window._personasViolaciones` y `window._movimientosSinClase`, que nadie leía). Una regla que lanza error no tumba a las demás ni a `save()`.
- **Pantalla:** Configuración → «Integridad de tus datos»: resumen («Todo en orden» o N graves y avisos), qué significa cada regla rota y los primeros problemas, «Revisar de nuevo» y «Copiar para reportar». Solo lee; no corrige nada a ciegas.
- **Pruebas:** `tests/invariantes.test.js` (11: contrato, error aislado, vigilar una vez, reglas de cuentas/personas/clase/estructura, `save()` vigila; validadas rompiendo el código a propósito) y `npm run integridad` (Chromium real contra `dist/`; ya está en `ci.yml`). `tests/support/nucleo-estado.js` y los arneses de `respaldos` y `sesion-y-despliegue` cargan el archivo nuevo.
- **Sin probar:** la tarjeta en el celular real. Una regla nueva se registra en el archivo dueño del dato, con su prueba.

## 2026-12-08 — Anexo B de la revisión de arquitectura consolidado en `docs/pendientes-y-decisiones.md`

- Se cruzó el anexo B de `revision-arquitectura-mis-finanzas.md` con `docs/`: casi todo el trabajo pendiente solo aparecía como historia. Nuevo `docs/pendientes-y-decisiones.md` (abiertos, notas, arnés, pruebas manuales, decisiones, reglas, diagnósticos cerrados y limpieza). Con él, ese informe ya se puede borrar.
- Limpieza: `libro-de-movimientos.md` §4 ya no dice que `c.saldo` se guarda (es derivado); nota en la parte 5 sobre las abreviaturas.

## 2026-12-07 — Tras probar en el celular: cerrar sesión sin red, login sin amague, hojas que se arrastran, huella sin rojo

Probado: 1 418 pruebas, `lint` 0 errores, `tsc` limpio, y contra `dist/` `navegador`, `smoke`, `smoke:cierre`, `teclado` y la nueva `arrastre` (toques táctiles reales sobre las 52 hojas; con mutación comprobada para los dos arreglos de hojas y para cerrar sesión). NO probado: celular real.
- **Cerrar sesión sin conexión** (`firebase-sync.js`): el guardado final esperaba para siempre y la pantalla de carga no se iba. Ahora, sin red avisa «Sin conexión…» y no cierra; con red mala, el guardado tiene tope de 15 s y se libera la pantalla (no se cierra la sesión sin guardado confirmado).
- **Login:** sin marca de sesión (`mf_auth_hint`), `firebase-init.js` muestra el login de una vez, sin pasar por «cargando» (era el «amague»). Si se cierra la ventana de Google y se vuelve a la app, a los 4 s sin sesión (`MARGEN_TRAS_REGRESO_MS`) regresa sola al botón; «Cancelar» queda como respaldo (Firebase tarda 8 a 18 s en notar el cierre).
- **Hojas arrastrables (`sheet-behavior.js`):** (1) toda `.overlay` añadida después (las que inyectan Personas, Plata comprometida…) recibe el gesto por `MutationObserver`; «Editar persona» no lo tenía. (2) Con el teclado abierto, un arrastre desde el agarre cierra el teclado y, si se suelta pasado el umbral de cierre o con empujón, también la hoja (antes solo el teclado y había que arrastrar otra vez). Prueba `npm run arrastre` (no está en `subir.sh`): en el cuerpo de una hoja solo cuenta como fallo si el toque NO cayó sobre un campo (el navegador imanta el toque al campo cercano, medido con el evento real).
- **Huella (`pin-bio.js`):** la huella que la app pide sola al abrir y no se completa (`NotAllowedError`) ya no pinta «Intenta de nuevo» en rojo; solo el toque en el botón lo hace.

## 2026-12-07 — Código muerto de Plata comprometida y borrado genérico sin DOM

Probado: 1 412 pruebas, `lint` 0 errores, `navegador` (axe, 66 botones) y `escenarios` (56). NO probado: celular real (abrir Plata comprometida desde «Más», borrar un movimiento desde el historial de una cuenta y desde la pantalla de su módulo (Gastos, Préstamos…; Actividad reciente NO permite borrar)).
- **`plata-comprometida.js`:** se borran `_injectScreen` y `_injectMasItem`: eran no-op (su guard por id siempre encuentra el HTML estático de `index.html`) y eran una segunda copia del markup. Se corrigen los comentarios que decían lo contrario.
- **`core/movimientos.js`:** `_eliminarMovimientoImpl(btn)` queda como adaptador que lee los `data-movimiento-*` de la fila y llama a la nueva `eliminarMovimientoDe({ movimientoId, tipo, fuenteOrigen, fuenteDestino, monto, fecha })`, que contiene toda la lógica y no toca el DOM (se puede llamar desde búsqueda, detalle o pruebas). Comportamiento idéntico. `tests/convenciones.test.js` registra el adaptador como ayudante revisado.

## 2026-12-07 — Huella sin hoja sobre la app abierta, y hojas fuera del HTML inicial

Probado: 1 412 pruebas (`node --test`; 2 de la huella y 4 de `tests/hojas.test.js` nuevas, las de la huella con mutación comprobada: fallan con el `pin-bio.js` anterior), `lint` 0 errores, `tsc` limpio, y contra `dist/` `navegador` (axe: 12 pantallas y 55 hojas, 66 botones), `saldos`, `buscador`, `archivar`, `smoke`, `smoke:wrapped`, `smoke:cierre`, `escenarios` (56) y `teclado`. El DOM resultante tras insertar las hojas es idéntico al anterior (comparado con jsdom, sin espacios ni comentarios). Medido con Chromium, CPU 20×, solo HTML+CSS: elementos 3 108 a 1 466 y `DOMContentLoaded` 1 325 a 629 ms (mediana de 5). NO probado: celular real (la hoja de la huella de Android, el arranque instalado como PWA, Lighthouse).
- **Huella (`js/core/pin-bio.js`):** la petición de huella ya entregada al sistema no se puede retirar por código en Android (la hoja sale aunque se aborte la señal). Con 3 dígitos escritos, el botón de la huella y el último dígito de inmediato, el PIN se completaba justo cuando salía la hoja y esta quedaba sobre la app abierta. Ahora: (1) tocar el botón descarta lo escrito a medias; (2) el primer dígito cancela la huella que espera (antes lo hacía el último); (3) la huella automática no sale si ya se empezó a escribir; (4) tras cancelar una huella ya pedida, el PIN espera `MARGEN_TRAS_HUELLA_MS` (800 ms) antes de entrar, para que una hoja que aún aparezca salga con la pantalla del PIN a la vista; (5) si se borra un dígito durante la espera, no se envía.
- **Hojas (`index.html`, `js/core/hojas.js`, `js/main.js`):** las 48 hojas (130 KB de 304 KB) pasan a un `<script type="text/html" id="hojas-plantilla">`: el navegador no construye sus elementos al leer la página. `hojas.js` (segundo en `main.js`, antes de cualquier módulo que las toque) las inserta en el mismo lugar y orden al empezar el JS. Ningún módulo ni hoja cambió. `tests/support/html-clasico.js` expande la plantilla para las pruebas que cargan módulos sueltos.

## 2026-12-05 — subir.sh: ya no repite lo que ya pasó, y reintenta solo

Problema: en una PC lenta las pruebas en navegador fallan a veces por lentitud, y al repetir `subir.sh` todo corría de nuevo desde cero (hasta 6 intentos). Ahora (subir.sh es local, no entra al repositorio):
- **Memoria de pasos aprobados:** cada paso (y cada archivo de test en modo en fila) que pasa se guarda con una huella de los archivos (sin mapa-codigo.md) en `node_modules/.cache/subir-verificado/`. Si repites sin cambiar nada, solo se corre lo que faltaba. `VERIFICAR_DESDE_CERO=1` la ignora; se guardan las 5 huellas más recientes.
- **Reintento automático** de cada paso de navegador (2 veces), de los tests (1) y de cada archivo de test en modo en fila (1).
- **Más paciencia en el navegador** (scripts/lib/navegador.js): 60 s por acción y para arrancar la app (antes 30 s y 20 s; `ESPERA_MS=120000` para más), y el buscador 45 s/20 s.

- Probado: lógica de memoria y reintento con un paso de mentira (falla 2 veces, pasa a la 3.ª, se omite en la 2.ª pasada, huella nueva al cambiar un archivo), `bash -n`, 1385 pruebas, smoke, buscador, archivar. NO probado: subir.sh completo en tu PC con Git Bash (aquí no hay repositorio con remoto).

## 2026-12-07 — Tras probar en el celular: huella con PIN completo, «Cancelar» del inicio y menos trabajo al arrancar

Prueba real de las fases 27 a 32. Todo bien salvo tres cosas, más lo que mostró el Lighthouse.

- **Huella pedida con el PIN ya completo (`pin-bio.js`).** Escribiendo el 4.º dígito e inmediatamente tocando el botón de la huella, la app entraba por el PIN y luego salía la hoja de la huella: entre el 4.º dígito y la validación hay 80 ms y en ese hueco la huella todavía arrancaba. Abortarla después no siempre cierra la hoja del sistema en Android. Ahora hay una marca `_envioPendiente` y `_pinBioTrigger` no pide la huella con el PIN completo.
- **El login tardaba varios segundos en volver tras cerrar el popup (`firebase-sync.js`, `index.html`).** Firebase sondea la ventana cada 8 s para notar que se cerró; al mostrar yo la pantalla de carga desde el primer toque (fase31), la espera se volvió visible. Ahora, pasados 3 s sin sesión, la pantalla de carga ofrece «Cancelar», que vuelve al login de inmediato (`_cancelarInicioSesion`). Cada toque es un «intento» numerado: el intento viejo que falla tarde (p. ej. `cancelled-popup-request`) no deshace el nuevo ni muestra aviso. Hallazgo en Chromium real: `Events` bloquea el elemento mientras la promesa del handler siga pendiente y `_firebaseSignIn` esperaba al popup, así que tras cancelar el botón de Google seguía sin responder; ahora el handler vuelve de inmediato y el popup sigue por su cuenta (`_completarSignIn`). `firebase-init.js` oculta el botón cuando llega la sesión. Clase nueva `.cancelar-inicio-sesion` (la convención prohíbe prefijos abreviados como `fb-`).
- **Lectura de geometría innecesaria al arrancar (`sheet-teclado.js`).** `LOG('entorno '+entorno()…)` evaluaba sus argumentos aunque la depuración estuviera apagada: `entorno()` lee `innerHeight`/`outerHeight` justo después de escribir en `<html>`, lo que forzaba un recálculo completo de estilos y layout en cada arranque solo para un mensaje de depuración. Con CPU 20× más lenta era la función de la app con más tiempo propio (321 ms). Protegida con `if(window.SHEET_KB_DEBUG)`: recálculos de estilo −23 % (941 a 727 ms, 3 corridas cada una) y layout −10 %, unos 310 ms menos en conjunto a 20×. Un intento anterior (fase28) de este mismo cambio se descartó porque con CPU 4× el ruido lo tapaba.
- Pruebas: `tests/sesion-concurrencia.test.js` ahora tiene 19. Probado: 1 406 pruebas, `lint`, `tsc`, y contra `dist/`: `navegador`, `smoke`, `smoke:cierre`, `teclado`; y un recorrido en Chromium real del flujo de «Cancelar» (visible a los 3 s, vuelve al login, el reintento funciona).
- NO probado: el comportamiento real de Firebase al cerrar el popup en celular (se simuló con un popup que nunca resuelve).

## 2026-12-06 — La huella y el PIN salen antes (arranque adelantado)

Pregunta de uso: la huella tardaba en aparecer. Había dos demoras: un retraso fijo de 400 ms tras abrir la pantalla del PIN, y que esa pantalla (y con ella la huella) solo se abría cuando Firebase terminaba de cargar y restaurar la sesión (segundos en un celular lento).

- **`js/core/pin-bio.js`:** el disparo de la huella pasó de 400 a 50 ms (que el PIN alcance a pintarse). Nuevo arranque adelantado (`_prearrancarPin`): si la última vez hubo sesión (marca `mf_auth_hint`, que ya deja `firebase-init.js`) y hay PIN, la pantalla del PIN y la huella salen al cargar la página, sin esperar a Firebase. No se muestra ningún dato: la app arranca cuando el PIN/huella gana Y Firebase confirma la sesión. Casos cubiertos: desbloquear antes de la confirmación (queda en pantalla de carga y `_pinGate()` lanza la app una sola vez), confirmación antes de desbloquear (la pantalla no se reinicia: se conserva lo escrito y la huella en marcha), y Firebase sin sesión (`_pinPrearranqueAbortar()` quita el PIN y cancela la huella).
- **`js/core/firebase-init.js`:** en la rama «sin usuario» llama a `window._pinPrearranqueAbortar` si existe.
- Hallazgo al probar en Chromium real: la pantalla de carga (capa 99999) empieza visible y tapaba al PIN (99998); el arranque adelantado la oculta. Las pruebas ahora parten de la carga visible, como el `index.html`.
- Pruebas: `tests/sesion-concurrencia.test.js` (14). Probado: 1 401 pruebas, `lint`, `tsc`, `navegador`, `smoke`, `smoke:cierre`, y un recorrido en Chromium real con marca + PIN y sin sesión válida (PIN a los ~0,7 s con la carga oculta; al resolver Firebase queda solo el login, sin errores). NO probado: con Firebase y sesión reales ni en celular (ahí el beneficio es de segundos); en iOS la huella puede exigir un toque del usuario (igual que antes, al ser disparada sin gesto).

## 2026-12-06 — Dos carreras al iniciar: segundo popup de Google y huella pedida tras el PIN

Reportado en uso real. Ambos eran el mismo tipo de error: algo que sigue vivo después de que otra vía ya ganó.

- **Entrar con Google (`js/core/firebase-sync.js`, `_firebaseSignIn`).** Cuando el popup termina, la promesa de `signInWithPopup` ya resolvió (así que el bloqueo por elemento de `Events` suelta el botón) pero `window._firebaseUser` solo se fija en `onAuthStateChanged`, que en un celular lento puede tardar segundos; en ese rato la pantalla de login seguía visible y tocable y un toque más abría otra ventana de Google. Ahora hay una marca propia (`_signInEnCurso`) y, desde el primer toque, se muestra la pantalla de carga en lugar de la de login; si el popup se cierra o falla se vuelve a la de login y se puede reintentar, y si en 20 s no llega la sesión se libera todo.
- **PIN + huella (`js/core/pin-bio.js`).** La petición WebAuthn (`credentials.get`, 60 s de espera) nunca se cancelaba: al entrar con el PIN el sistema seguía pidiendo la huella ya dentro de la app y, si terminaba, volvía a ejecutar `_alDesbloquear()` y `_launchApp()` (la app se lanzaba dos veces). Ahora la huella usa un `AbortController` (`_cancelarBio`), se cancela al ocultar la pantalla del PIN o abrir otro modo, el disparo automático de los 400 ms también se cancela (antes arrancaba la huella aunque ya se hubiera escrito el PIN antes de que venciera), y `_alDesbloquear` es idempotente (si la pantalla ya no está abierta, no hace nada). Un fallo real de la huella sigue mostrando «Intenta de nuevo»; una cancelación a propósito no.
- Pruebas nuevas: `tests/sesion-concurrencia.test.js` (8): login (un solo popup, restauración tras cancelar, sin sesión previa) y PIN/huella (PIN con la huella esperando, PIN antes del disparo automático, huella gana, fallo real). Las dos del PIN fallan con el código anterior.
- Probado: 1 395 pruebas, `lint`, `tsc`, y contra `dist/`: `navegador`, `smoke`, `smoke:cierre`. NO probado en celular real: que el diálogo del sistema de la huella se cierre al abortar depende del navegador (en Chrome Android sí cancela el diálogo; si alguno no lo cierra, su resultado tardío ya se ignora igual).

## 2026-12-06 — ESLint revisa también los nombres dentro de `typeof`

`eslint.config.js`: `no-undef` ahora es `['error', { typeof: true }]`. Antes `typeof Nombre === 'function'` no se revisaba: un nombre mal escrito o renombrado dejaba la función desactivada en silencio (hay unas 200 de estas guardas). Hoy no encontró ninguna rota (0 errores); queda como red para el futuro.

- También se midió si valía la pena eliminar el puente global: quitando todas las llamadas a `exponerGlobales` el JS empaquetado baja solo 341 a 332 KB gzip y `main.js` no cambia, así que se queda (ver `docs/arquitectura-archivos.md`).
- Probado: `lint` (0 errores) y la suite completa.

## 2026-12-06 — `subir.sh` no deja pasar dependencias

Con el `.gitignore` borrado por accidente, `git add -A` preparó `node_modules` y el commit se creó con miles de archivos. `subir.sh` ahora (1) se detiene antes de verificar si falta `.gitignore` o no ignora `node_modules`, y (2) tras `git add -A` se detiene si lo preparado incluye `node_modules/`, `dist/` o `.lint/`, o más de 500 archivos (`SUBIR_FORZAR=1` salta solo el límite de cantidad, nunca las carpetas); al salir se restaura el área de preparación como en cualquier cancelación. `subir.sh` está en `.gitignore` (es local, no se versiona): hay que copiarlo a mano al repo.

- Probado: las dos guardas aisladas en un repo temporal (sin `.gitignore`: corta; con él: sigue; `node_modules` forzado: corta; commit normal: sigue) y `bash -n`. NO probado: la corrida completa de `subir.sh` (hace push).

## 2026-12-06 — Precarga de los trozos de arranque

`scripts/preparar-despliegue.js` escribe en el `index.html` de `dist/` un `modulepreload` por cada trozo que `main.js` y `firebase-init.js` importan de forma estática (18). Quita un nivel de la cascada HTML, `main.js`, trozos que mostraba el Lighthouse. Medido en Chromium con red simulada (150 ms, 1,6 Mbps, CPU 4×): mediana de 8 461 ms a 7 524 ms (4 repeticiones). Prueba nueva en `tests/minificado.test.js`.

- Probado: 1 387 pruebas, `lint`, y contra `dist/`: `navegador`, `smoke`, `smoke:cierre`, `teclado`. NO probado en celular real; el Lighthouse del 12-06 (con sesión) no muestra las peticiones de Auth/Firestore y su TBT es ruido de la máquina; con una sesión sembrada el SDK empaquetado sí las hace (ver `docs/rendimiento-arranque.md`).

## 2026-12-06 — Firebase empaquetado en el despliegue (a partir del Lighthouse del 12-05)

El SDK de Firebase (`app`, `auth`, `firestore`) ya no se baja de `www.gstatic.com` en producción: `scripts/preparar-despliegue.js` lo resuelve con un plugin de esbuild a la dependencia `firebase` (11.1.0, devDependency fijada; el build falla si la versión de la URL en `firebase-init.js` y la de `package.json` no coinciden). El código fuente sigue importando de la URL, así que local y pruebas no cambian. En `index.html` se quitan los tres `modulepreload` y el `preconnect` a `www.gstatic.com`. Detalle, números del Lighthouse y descartes en `docs/rendimiento-arranque.md`.

- Corregidos textos que decían «no empaqueta / sin bundler» (`preparar-despliegue.js`, `package.json`, `docs/mis-finanzas.md`).
- Prueba nueva en `tests/minificado.test.js` (sin imports a gstatic, SDK dentro, index sin precargas); el criterio de tamaño excluye `firebase-init.js`.
- Probado: 1 386 pruebas, `lint`, `tsc`, y contra `dist/`: `navegador` (axe, 12 pantallas y 55 hojas), `buscador`, `archivar`, `smoke`, `smoke:wrapped`, `smoke:cierre`, `escenarios` (56), `teclado`; `saldos` contra el código normal. Chromium real con el `firebase-init.js` verdadero: `_firebase` con `auth` y `db`, sin errores y 0 peticiones a gstatic.
- NO probado (necesita celular y Firebase reales): inicio de sesión, sincronización, apertura sin conexión tras la instalación, y el efecto en LCP/TBT (medir en incógnito).

## 2026-12-05 — Despliegue: el JS se empaqueta (de ~90 archivos a 18 al arrancar)

`npm run build` ahora empaqueta con esbuild con *code-splitting* en vez de minificar archivo por archivo. Puntos de entrada (los que el navegador pide por URL): `js/main.js`, `js/core/firebase-init.js` y todos los módulos lazy de `Loader.GROUPS` (más `huella.js`, `cierre.js`). Lo compartido va a `js/chunks/chunk-*.js`, y cada módulo existe una sola vez (no se duplica estado). El arranque pasa de ~90 peticiones a GitHub Pages a 18 (main + 17 chunks, ~360 KB sin gzip); los lazy siguen cargando por su nombre de siempre, así que `lazy-loader.js` y el Service Worker no cambian. El repo de trabajo sigue modular: solo cambia `dist/`.

- Motivo: el Lighthouse del 5-dic en 4G lento mostraba ~90 peticiones en cascada. Corrige la decisión anterior de «no empaquetar» (que solo había medido peso, no peticiones). Vite sigue descartado.
- Pruebas ajustadas: `tests/minificado.test.js` y `tests/sw.test.js` (el PRECACHE se compara contra `dist`, no contra el repo).
- Probado: 1385 pruebas, lint, build, y contra el `dist` empaquetado en Chromium: navegador (axe), buscador, archivar, 56 escenarios, smoke, smoke:wrapped, smoke:cierre. `saldos` solo contra el código normal (importa archivos sueltos). NO probado: GitHub Pages real, celular real, el Service Worker actualizando una versión vieja en un teléfono con la app ya instalada.

## 2026-12-05 — Arranque: Inicio con esqueleto mientras llega el servidor

La pantalla de carga se quita en cuanto la app está lista para pintar y se ve Inicio con bloques grises brillantes donde irán las cifras (patrimonio, disponible, prestado, CDTs, fijos, variables, salud y proyección). Nunca se muestran números sin confirmar: la app queda inerte (`inert`) hasta que el servidor responde, y entonces el esqueleto se quita y se pinta con datos reales (decisión de Sebas: sin caché primero). Reemplaza el intento de esqueleto dentro de la pantalla de carga (fase21).

- Código: `mostrarEsqueletoInicio`/`terminarEsqueletoInicio` en `js/core/arranque-ui.js`, llamadas desde `_firebaseLoadData` y `_finishFirstLoad`; estilos `body.cargando-datos` en `css/styles.css`; respeta `prefers-reduced-motion`.
- Probado: 1385 pruebas, lint, tipos, build, captura en Chromium móvil (esqueleto, `inert` y su retiro). NO probado: Firebase real ni celular real (aquí Firebase está simulado).

## 2026-12-05 — Arranque: el SDK «compat» de Firebase ya no se baja al abrir la app

Lighthouse (Moto G Power, 4G lenta, 37 puntos): FCP 2,4 s, LCP 7,0 s, TBT 3,3 s. `firebase-app-compat` y `firebase-messaging-compat` (≈ 20 KiB y ≈ 300 ms de CPU) se cargaban con `defer` en cada arranque aunque solo sirven para activar notificaciones. Ahora `notificaciones-push.js` los baja la primera vez que se pulsa «Activar notificaciones» (`_cargarSdkMensajeria`: en orden, una sola vez, y reintenta si la descarga falló). Se quitaron los dos `<script>` de index.html.

Lo que NO es el problema (medido con 4x de CPU y 33 meses de datos): `refresh()` completo ≈ 225 ms; `sheet-teclado.js` ≈ 40 ms (el 1,4 s de Lighthouse es estilo/layout que se le atribuye); la precarga de módulos lazy no genera tareas largas. Lo grande es el SDK modular de Firebase (Firestore + Auth ≈ 2 s de CPU simulada) y que el primer pintado espera al servidor (decisión de diseño: no mostrar saldos de caché que luego cambian; hasta 5 s).

- Probado: 1385 pruebas (2 nuevas), lint, tipos, build, y Chromium: ya no hay `<script>` compat ni `window.firebase` al arrancar.
- NO probado: activar notificaciones en un celular real, Lighthouse real tras el cambio.

## 2026-12-05 — M-11 terminado: ya no queda ningún espejo (Yo debo, Me deben, Spotify)

`registrarMovimientoEspejo` y `borrarMovimientoEspejo` se borraron: ningún módulo copia ya sus movimientos en `S.movimientos`. Todo lo que un módulo mueve dentro de una cuenta pasa por `moverEnCuenta` (cuenta-efectos.js; `entrarEnCuenta` es su atajo de entrada), que deja `desc`, `etiqueta` y `fecha` en la pata del libro; el historial de la cuenta lo lee `Libro.filasPropias`.

- **Yo debo:** cada pata lleva como `ref` el id del movimiento de la deuda (no un id nuevo). La reversión usa `filaPropiaViva(cuenta, ref)` en lugar de «¿existe el espejo?»: no devuelve dos veces la plata, y un registro antiguo sin patas en el libro se revierte como antes.
- **Me deben (abonos y vía encargo):** igual, `ref` = id del abono. El extra guardado en una cuenta comparte ese `ref`, así que abono + extra a la misma cuenta salen como UNA fila por el total (antes lo hacía una lógica aparte con `_abonoId`/`_parteAbono`, ya borrada). Si el extra es plata nueva, su ingreso queda en un registro aparte sin cuenta (`_prestadoDirectamente`) para que Periodo lo cuente sin duplicar la fila de la cuenta. Un abono repartido en varias cuentas muestra en cada fila las otras en «otras cuentas», y el detalle del movimiento lista las partes («Del mismo movimiento») leyendo el libro.
- **Spotify:** el extra con cuenta destino deja su pata con ref propia (guardada en `_movimientoSecId` del cobro) y Periodo lo cuenta SIEMPRE desde el historial de Spotify (`h.extra`), con o sin cuenta. Actividad reciente ahora muestra «Extra de Spotify» como fila propia.
- **Encargos (margen, regalo) y Alcancía** no usaban el espejo: sus filas son el registro principal (un ingreso o una transferencia con su propio id), no una copia, así que se quedan como están.
- `_espejoLista` pasó a `cuentaRastreable` (ya no depende de que exista `S.movimientos`). Se quitó `_esEspejo`/`extra` del encabezado de cuenta-efectos.js; `_esEntradaEspejoNoIngreso` queda solo para leer filas antiguas.

- Probado: 1383 pruebas (prestamos, cuentas, nucleo, libro, yo-debo-eliminar reescritas para mirar el libro; nueva: abono con extra a la misma cuenta), lint, tipos, humo (+wrapped, +cierre), escenarios y coherencia, saldos, acoplamiento, navegador real (axe + 66 botones) y una prueba en Chromium de un «Me prestó» repartido en dos cuentas (fila por cuenta, con la otra en «otras cuentas», dueño encontrado, libro cuadra, revertir deja todo igual).
- NO probado: celular real, Firebase real, iOS, GitHub Pages.

## 2026-12-05 — M-11 paso 1: Mesada e Ingresos fijos ya no crean espejo en S.movimientos

`entrarEnCuenta` / `sacarDeCuenta` (cuenta-efectos.js), que usan Mesada y los cobros de Ingresos fijos, dejan la descripción (`desc`), la sección (`etiqueta`) y la fecha del movimiento en la propia entrada del libro. El historial de la cuenta (`getMovimientosCuenta`) lee esas filas con `Libro.filasPropias()`; borrar desde la cuenta las encuentra por `Libro.filaPropiaPorRef()` y sigue delegando en Mesada / Ingresos fijos. `Libro.verificarEspejo` acepta como vivo un `ref` que guarda `_movimientoSecId`. Efecto visible: ninguno (misma fila, mismo texto, mismo borrado); `S.movimientos` ya no crece con esas filas y no hay nada que excluir del ingreso. La fecha de la entrada del libro es ahora la del pago (antes: la de hoy), así que la simulación de reversión y el cierre ven el mes correcto.

- Probado: 1385 pruebas (pruebas de Mesada y cobros ahora miran el libro; mutación: si `filasPropias` no netea reversiones fallan 2), prueba dorada de secuencias, lint, tipos, humo, escenarios y coherencia, saldos, navegador, buscador, archivar, humo de cierre; en la app real (Chromium): un pago de Mesada aparece en la cuenta con su texto y etiqueta, tiene dueño para borrarse y el libro cuadra.
- NO probado: celular real; Firebase real; iOS.

## 2026-12-05 — M-11 (spike): el historial de cada cuenta ya coincide con el libro

Prueba dorada nueva dentro de `tests/secuencias-modulos.test.js`: tras CADA paso de las secuencias aleatorias que mezclan Préstamos (incluido el abono dividido y vía encargo), Encargos, Alcancía y Mesada, los montos del historial de cada cuenta (`getMovimientosCuenta`, que hoy parte de los espejos de `S.movimientos`) son EXACTAMENTE los del libro netos por registro (`origen.ref`, sin lo revertido). Medido: 1920 de 1920 comparaciones iguales. Con una mutación (que el historial se salte las filas de abono) la prueba falla en las 8 secuencias. Conclusión: en montos el libro ya basta para generar el historial; lo que le falta a las entradas del libro para sustituir a los espejos son los campos de presentación (descripción, etiqueta de origen, grupo, «otras cuentas» en abonos divididos y transferencias, fila oculta de Alcancía) y la protección de borrado desde la cuenta. No se cambió código de la app.

- Probado: 1385 pruebas, lint.
- NO probado: nada de la app cambió; no hay nada que probar en el celular.

## 2026-12-05 — Arranque sin esperas: se quitan los `waitFor` de lo que ya está garantizado

Desde fase14, `firebase-sync.js` y `pin-bio.js` cargan después de todo el núcleo, así que ya no tiene sentido esperar a que existan `Events`, `Refresh`, `_initEventListeners` o `_inyectarPersonaSheets`. Ahora se importan y se usan directo: el registro de eventos `authgate` (que habilita los botones de entrada) y `pin`, el hook de refresco del botón de PIN, `_initEventListeners()` tras autenticar y la inyección de hojas de personas. Se quitan los `waitFor` y las comprobaciones `typeof … === 'function'` correspondientes. Se conserva el de Alcancía (espera datos cargados, que sí son asíncronos) y los temporizadores de red de `firebase-sync` (5 s y 8 s: cubren que el SDK de Firebase no cargue o no haya internet). Se decidió NO pasar el SHA-256 del PIN a WebCrypto: el propio está verificado contra el de Node (incluidos los bordes de bloque), y hacerlo asíncrono obligaría a reescribir cada comprobación de PIN sin ganar seguridad real (4 dígitos son un candado de pantalla).

- Probado: 1385 pruebas (los arneses de PIN ahora simulan `Events` y `Refresh`), lint, tipos, humo, navegador (axe); en Chromium real (fuente y `dist/` minificado): `_authgateReady` verdadero, 0 botones de entrada bloqueados, eventos de PIN registrados, sin errores de consola.
- NO probado: Firebase real (login, sync), celular real, iOS.

## 2026-12-05 — Se acaban los cuatro nombres que solo existían por `window.X = …`

`closeMas` es ahora una función exportada de `mas-menu.js` (la importan Alcancía, Tarjetas y Plata comprometida, ya sin `typeof closeMas === 'function'`). `makeSwipeable` se publica como `Gestos.makeSwipeable` (exportado de `sheet-behavior.js`; lo importa Alcancía). `alcanciaEliminarDeposito` llega a `movimientos.js` por `Duenos.alcancia.eliminarDeposito` (Alcancía hace `registrarDueno('alcancia', …)`; sigue también en `window` para Events y las pruebas). `renderWrapped` se registra con `Ui.pantalla` dentro del propio archivo, sin buscarse por nombre. `npm run acoplamiento` ya no lista nombres sin definidor. Se quitó un `else` muerto en el click del menú de Alcancía (el menú «Más» siempre existe).

- Probado: 1385 pruebas, lint, tipos, humo, humo Wrapped, navegador (axe), teclado, saldos, buscador, archivar; en Chromium real: `closeMas` cierra el menú, `Gestos.makeSwipeable` y `Duenos.alcancia.eliminarDeposito` existen tras cargar Alcancía, sin errores de consola.
- NO probado: celular real (gesto de cierre de la hoja de Alcancía, borrar un depósito desde el historial de la cuenta), Firebase real, iOS.

## 2026-12-04 — Arranque: firebase-sync y pin-bio entran por main.js

`firebase-sync.js` y `pin-bio.js` eran `<script type="module" async>` sueltos en `index.html`: su orden frente a `main.js` no estaba garantizado y por eso usaban nombres «sueltos» y `waitFor`. Ahora los importa `main.js` al final (con todo el núcleo ya evaluado) y usan `import` explícito para lo que necesitan (Events, S, toast, dialogo, load, save, refresh, applyModulos, Loader, etc.). `firebase-init.js` sigue aparte y asíncrono (carga el SDK de Firebase; no depende de la app). `payload-codec`, `fusion`, `validar-estado` y `respaldos` (lógica pura que también usa Node) no van en `main.js`: las arrastra `firebase-sync`. Referencias sueltas entre archivos: 110 → 28 (8 nombres; 17 hacia módulos lazy a propósito). Se renombró la variable privada `_saveTimer` de firebase-sync a `_temporizadorGuardadoNube` (chocaba con la de utilidades-ui al unir los archivos en el lint). `scripts/lint-globales.js` declara las exportaciones de esas cuatro dependencias puras.

- Probado: 1385 pruebas, lint (0 errores), tipos, humo, humo Wrapped, navegador (axe), teclado, saldos, 56 escenarios, y un arranque real en Chromium (fuente y `dist/` minificado): `_firebaseSaveToCloud`, `pedirPinAntesDe`, `_firebaseSignOut` y `_abrirEliminarCuenta` quedan definidos y sin errores de consola.
- NO probado: Firebase real (sesión, login, sync), celular real, iOS, GitHub Pages. Cambia el orden de arranque: pruébalo primero.

## 2026-12-04 — M-09 (primer paso): un solo borrado de movimientos para «Me deben» y «Yo debo»

`eliminarMovimientoDeudor` y `eliminarMovimientoMiDeuda` eran dos copias del mismo flujo. Ahora ambas envuelven a `_eliminarMovimientoDeuda(sentido, ...)` en `prestado.js`, con una tabla `_SENTIDO_ELIMINAR` que solo guarda lo que de verdad cambia (qué es «subir la deuda», textos, qué se revierte y adónde se vuelve). Cambios visibles para el usuario: «Yo debo» ahora también muestra aviso de antigüedad dentro del mismo diálogo de confirmación (ya no hay un diálogo aparte), y avisa con un toast al terminar; el toast de «Me deben» dice «Pago eliminado» en vez de «Abono eliminado». Las reversiones (`_revertirMovimientoDeudor` / `_revertirMovimientoMiDeuda`) siguen separadas a propósito.

- Probado: 1385 pruebas, lint, tipos, humo, escenarios y su coherencia, saldos, navegador.
- NO probado: celular real, Firebase real, iOS.

## 2026-12-04 — Se quita la configuración de protección por antigüedad

Con el aviso exacto (fases 10 y 11), la antigüedad ya no bloquea borrados. `nivelAntiguedadMovimiento` solo pide confirmación pasados 90 días y mantiene el candado del cierre. Cuentas, Gastos, Préstamos, Encargos y Mesada ya no cuentan «operaciones posteriores» (se eliminaron `_deudaOperacionesPosteriores`, `mesadaOperacionesPosteriores` y el conteo en línea de Encargos). Tarjetas, Alcancía, Spotify y Plata comprometida conservan su criterio con umbrales fijos (2 y 5). Se eliminó `S.config.proteccionAntiguedad` del estado inicial y del respaldo de carga (si un dato viejo la trae, se borra).

- Probado: 1385 pruebas, lint, tipos, humo, escenarios, saldos, navegador. Pruebas ajustadas: `finanzas` (A3-2 ya no bloquea por 400 días), `cierre-ejecucion`, `secuencias-fijos-tc`, `mesada` (se quitó la del contador).
- NO probado: celular real, Firebase real, iOS.

## 2026-12-04 — El aviso exacto de reversión llega a Gastos, Préstamos, Encargos y Mesada

`confirmarSimulacionReversion(ref)` (movimientos.js) es el aviso único: simula en el libro y avisa solo si una cuenta quedaría en negativo. Lo usan el borrado genérico, Gastos, Préstamos (Me deben y Yo debo), Encargos y Mesada (con los ids espejo de cada pago). `Libro.simularReversion` acepta un id o una lista. Si el movimiento ya cae en el aviso por antigüedad, no se pregunta dos veces. Tarjetas, Alcancía y Spotify siguen con su propio chequeo.

- Probado: suite completa (1386), lint, tipos, humo, escenarios, saldos, navegador. Los arneses de `ida-y-vuelta-encargos` y `secuencias-modulos` ahora cargan `movimientos.js`.
- NO probado: celular real, Firebase real, iOS.

## 2026-12-04 — Eliminar un movimiento: se simula la reversión en el libro antes de avisar

Antes de eliminar, `Libro.simularReversion(ref)` quita del libro las entradas de ese movimiento y recorre las fechas: si alguna cuenta quedaría en negativo en una fecha en la que hoy no lo está, el aviso dice cuál cuenta, desde cuándo y cuánto. Se aplica en la ruta genérica de `movimientos.js` (transferencias, salidas, ingresos, gastos) además de la protección por antigüedad, que sigue igual por ahora. No cambia datos.

- Probado: pruebas nuevas `tests/libro-simulacion.test.js` (con mutación), suite completa, lint, tipos, humos, escenarios, saldos y navegador.
- NO probado: celular real, Firebase real, iOS.

## 2026-12-04 — El núcleo y los módulos lazy se hablan por eventos y por `Duenos`, sin nombres sueltos

**Probado (entorno de Claude): suite completa 1 382/1 382, lint 0 errores, `tsc`, humos (incluidos `smoke:cierre` y `smoke:wrapped`), `navegador` (también contra `dist/` minificado), `saldos`, `buscador`, `archivar`, 56 escenarios. NO probado: celular real, Firebase real (`firebase-sync.js` cambió 6 llamadas).**

- **Eventos `Ui` para lo que pide el núcleo a un módulo lazy:** `materializar-intereses` (cuentas-fuentes, firebase-sync), `vencimientos-cdt` (firebase-sync), `tasa-historial` (nu-calc), todos de `nu.js`; `abrir-transferir` (menú «+» de eventos-base, de `cuentas.js`); `mejoras-render` (arranque-ui, de `analisis.js` para Presupuestos).
- **`Duenos` entre módulos:** `gastos.js` (compra, borrado de compra y pago con tarjeta), `inicio.js` (`abrirCuenta`, `cambiarTabPrestamos`), `personas.js` (listas de Encargos y de «Yo debo»), `encargos.js` (cuenta abierta) y `prestado.js` (saldos de encargos) ya no nombran funciones de otro módulo. Se rompen así los dos ciclos que quedaban entre lazy (`encargos`↔`cuentas`, `prestado`↔`encargos`).
- **Resultado:** referencias sueltas 158 a 110 (24 nombres). Hacia módulos lazy quedan 17, todas por diseño: `Loader` (navegacion, firebase-sync), `Huella` (persistencia) y `Cierre` (configuracion), que bajan con `Loader.ensure('cierre')`. Hacia carga inmediata quedan 93 (firebase-sync, pin-bio, salud, `cuentas-fuentes` con `nu-calc`/`fuentes-filtro`, `navegacion` con `Loader`).
- Pruebas: `tests/modulos-es.test.js` vigila los eventos y la lista ampliada de `Duenos`; las pruebas que cargan `gastos.js`, `inicio.js`, `personas.js` o los módulos dueños cargan antes `movimientos.js`.

## 2026-12-04 — Imports estáticos entre módulos lazy (sin ciclos)

**Probado (entorno de Claude): suite completa 1 381/1 381, lint 0 errores, `tsc`, humos (incluido `smoke:cierre`: huella y cierre siguen cargando solo con `ensure('cierre')`), `navegador` (también contra `dist/` minificado), `saldos`, `buscador`, `archivar`, 56 escenarios. NO probado: celular real (orden y tiempo de carga de las pantallas lazy), Firebase real.**

- Un módulo lazy puede importar a otro lazy si no forman ciclo; el núcleo sigue sin poder. 38 nombres pasan a `import`: `nu.js` toma de `cuentas.js` lo que usa, `alcancia.js` de `prestado.js`, `mesada.js` y `cuentas.js` de `encargos.js`, `plata-comprometida.js` de `nu.js` y `tarjetas-credito.js`, `spotify.js` de `tarjetas-credito.js`, `wrapped.js` de `nu.js`, `encargos.js` de `prestado.js`/`spotify.js`, `cierre.js` de `huella.js`. Referencias sueltas hacia módulos lazy 177 a 65 (total 158, 41 nombres).
- Efecto en la carga: al cargar un grupo el navegador trae también los lazy que importa; `ensureAll()` ya los precargaba todos. El grupo `cierre` no se importa desde fuera (la prueba lo exige).
- Sin importar por ciclo real: `encargos.js` ↔ `cuentas.js` (`cuentaActual`, `renderDetalleCuenta`) y `prestado.js` ↔ `encargos.js` (`_getEncargoSaldo*`).
- `tests/modulos-es.test.js`: la regla «ningún import apunta a un lazy» pasa a «solo otro lazy lo importa, nunca el grupo `cierre` desde fuera», y hay una prueba nueva de ausencia de ciclos entre lazy.

## 2026-12-04 — `movimientos.js` deja de nombrar funciones de módulos lazy: registro `Duenos`

**Probado (entorno de Claude): suite completa 1 380/1 380, lint 0 errores, `tsc`, humos, `navegador`, `saldos`, `buscador`, `archivar`, 56 escenarios; las pruebas unitarias de borrado (`borrar-desde-la-cuenta`, `yo-debo-eliminar`, secuencias) corren sobre el código real. NO probado: borrar movimientos en el celular real (préstamo, abono, encargo, mesada, compra y pago de tarjeta), Firebase real.**

- `movimientos.js` exporta `Duenos` y `registrarDueno(sección, operaciones)`. Préstamos, Encargos, Mesada, Tarjetas de crédito y Cuentas se registran al cargar con las operaciones que el borrado necesita (`eliminarMovimientoDeudor`, `eliminarMovimientoMiDeuda`, `getEncargo`, `deleteMovimientoEncargo`, `mesadaAbonosDe`, `eliminarMesadaPago`, `tcEliminarCompraInterna`, `tcEliminarPagoInterna`, `_tcOperacionesPosteriores`, `getMovimientosCuenta`, `renderDetalleCuenta`, `cuentaActual()`). Referencias sueltas hacia módulos lazy 204 a 177 (total 270, 68 nombres).
- Sigue por el puente `alcanciaEliminarDeposito` (solo existe por `window.X =` dentro de una IIFE).
- `tests/modulos-es.test.js` vigila que `movimientos.js` no vuelva a nombrarlas y que cada módulo se registre; las pruebas que cargan esos módulos sueltos cargan antes `movimientos.js`.

## 2026-12-04 — El núcleo deja de llamar a las pantallas lazy; lint y tipos entran a `subir.sh` y al CI

**Probado (entorno de Claude): suite completa 1 378/1 378 (con `firestore.rules`), lint 0 errores, `tsc`, humos, `navegador`, `saldos`, `buscador`, `archivar`, 56 escenarios. NO probado: celular real, Firebase real.**

- `refresh()` ya no nombra 15 funciones de pantallas: Cuentas, Nu, Préstamos, Mesada, Spotify y Tarjetas se registran con `Refresh.registrar` al cargar (con `pantalla` donde solo cuentan activas) y Tarjetas normaliza datos por el evento `refresh-datos`. Referencias sueltas hacia módulos lazy 231 a 204.
- `tests/modulos-es.test.js` vigila que `refresh.js` y `modulos-activos.js` no vuelvan a nombrar esas funciones y que cada pantalla registre su id.
- `subir.sh` corre `npm run lint` y `npm run tipos` cuando cambia código; el CI también.

## 2026-12-04 — Cierre del puente global, pasos a y b: ciclos rotos y `main.js` derivado del grafo

**Probado (entorno de Claude): suite completa (1 375 de 1 376; la que falla necesita `firestore.rules`, que ese entorno no tenía), lint 0 errores, `tsc`, `navegador` (axe) también contra `dist/` minificado, `saldos`, `buscador`, `archivar`, `teclado`, `smoke:wrapped`, `smoke:cierre`, 56 escenarios. NO probado: celular real, Firebase real, iOS, GitHub Pages.**

- **`main.js` se ordena por dependencias** (orden topológico estable). Con eso 63 llamadas «hacia adelante» pasan a `import` real; referencias sueltas 498 a 324, nombres 126 a 83, de carga inmediata 267 a 93 (las que quedan: `firebase-sync`, `pin-bio`, `salud`, `cuentas-fuentes` ↔ `nu-calc`/`fuentes-filtro` y `navegacion` a `Loader`).
- **Ciclos rotos moviendo piezas pequeñas hacia abajo:** `iniciales`, `fmtInput`, `CLASES_MOVIMIENTO` y `_claseValida` a `estado.js`; `_saldoEncargosEnCuenta` a `calc-helpers.js`; la regla de la cuota de Mesada a `calc-helpers.js` (`cuotaMesadaDelAnio`; `Periodo.cuotaMesada` delega). `poblarCatSelect` escapa con `escHtml` y ya no necesita `html`.
- **El núcleo ya no llama a pantallas por nombre:** `refresh.js` emite `Ui.emitir('hero-estado', patrimonio)` y no pinta Gastos; `gastos.js` registra `renderGastosFijos`/`renderMesFiltros` con `Refresh.registrar` (solo con la pantalla activa); `inicio.js` registra `renderAttencion` (cada `refresh()` y al cambiar módulos) y `renderHeroEstado`.
- `tests/support/nucleo-estado.js` toma el orden de `js/main.js`; `tests/nucleo.test.js` carga `calc-helpers.js` donde el código ahora lo importa.

## 2026-12-04 — Cierre del puente global, paso 1: imports reales donde no cambian el orden de carga

**Probado: suite completa (1 376), lint, `tsc`, `navegador` (axe), `saldos`, `buscador`, `archivar`, `teclado`, humos y 56 escenarios. NO probado en celular.**

- 11 nombres sueltos en 8 archivos (`cierre`, `formularios-ui`, `configuracion`, `cuentas`, `encargos`, `nu`, `plata-comprometida`, `tarjetas-credito`) pasan a `import` real (de `cuentas-fuentes`, `registro-errores`, `sheet-teclado`). Referencias sueltas: 522 → 498; nombres distintos: 130 → 126. Sigue habiendo 0 ciclos.
- **Por qué solo eso:** la prueba de `modulos-es` exige que un `import` apunte a un archivo que carga ANTES en `main.js` (así el orden de evaluación es el de `main.js`). De las dependencias hacia archivos de carga inmediata, solo estas respetan esa regla sin tocar nada más. No se convirtieron: 72 nombres que llaman «hacia adelante» (el destino carga después), 14 dependencias que cerrarían un ciclo, los puntos de entrada `async` de `index.html` (`firebase-init`, `firebase-sync`, `pin-bio`, que importan solo módulos puros a propósito) y los 231 nombres de módulos lazy (un `import` estático los volvería a cargar de entrada).
- Siguiente paso (ver traspaso): romper las 14 dependencias cíclicas con registros, derivar el orden de `main.js` del grafo (orden topológico) para que las llamadas «hacia adelante» pasen a ser imports legales, y resolver las llamadas a módulos lazy con registros.

## 2026-12-03 — `npm run acoplamiento`: mide qué archivos se llaman sin importarse

`scripts/analizar-acoplamiento.js` (solo lee) cuenta las referencias «sueltas» entre archivos de `js/` (nombres que hoy resuelve `window`), a cuántos nombres distintos apuntan y si van a archivos de carga inmediata o lazy, lista los nombres que solo publica un `window.X = …` y calcula si habría ciclos si todos pasaran a `import`. Medición actual: 522 referencias a 130 nombres (291 hacia carga inmediata, 231 hacia módulos lazy); 0 ciclos con los `import` de hoy y **un ciclo de 37 archivos** si todos los nombres sueltos se volvieran `import`. Es la base para cerrar el puente global por capas (`docs/CHANGELOG.md`, revisión estructural).

## 2026-12-03 — Motor nuevo de sheets y teclado en celular (v16)

**Probado: suite completa, lint, `tsc`, `npm run teclado` (nuevo: la app real en un Chromium que emula un celular, con un teclado virtual SIMULADO que imita `navigator.virtualKeyboard`) y todas las pruebas de navegador. NO probado: un teclado real dentro de la app, iOS, tabletas ≥ 900 px. El motor v16 sí se probó en un Android 10 real con un laboratorio aparte.**

- **El teclado se dibuja encima y el layout nunca se achica** (`<meta viewport … interactive-widget=overlays-content>` + `virtualKeyboard.overlaysContent`). El sheet solo se mueve con `translate` (`--lift`), lo que queda tapado se compensa con `--pad`, y el alto del overlay y de `.app` es estable (`--ovh`, `--apph`), así que ya no brinca cuando la barra del navegador se esconde ni al cerrar el teclado. Reemplaza al motor anterior (alternaba entre modos y medía con `visualViewport`).
- `js/core/sheet-teclado.js` (nuevo) es el motor y expone `focusSheetField`, que conserva lo que ya hacía (reintenta si el sheet aún se arma, `{select:true}`, no cierra el teclado al pasar de un campo a otro) y sigue soltando el foco de un campo cuyo sheet se oculta con `classList`. `sheet-behavior.js` conserva solo el gesto de cierre y el panel `#sheetdebug` (ahora muestra la fuente del teclado, `--kb`, `--lift`, `--pad`, barra aprendida y ajuste).
- CSS: el bloque «Sheet y teclado: contrato» de `styles.css` se reemplazó; el fondo del overlay pasó a su `::before` (solo anima `opacity`) y se quitó el `backdrop-filter` de pantalla completa (estaba declarado dos veces). Con el teclado encima, el buscador global y los diálogos centrados (`#dialog-overlay`, `#del-account-overlay`) suben su `padding-bottom` con `--kb`.
- **En PC (≥ 900 px) el modo «teclado encima» no se activa**: Chrome de escritorio también expone `navigator.virtualKeyboard` y fijar el alto del overlay habría dejado los modales con el fondo corto al agrandar la ventana. Cubierto por `npm run teclado`.
- No se agregó `viewport-fit=cover` (la guía del paquete lo sugería): extiende la página bajo las muescas y exige zonas seguras en toda la app.
- `docs/sheets-teclado.md` (nuevo) describe el estado actual, las reglas, el diagnóstico y los límites; `guia-estilo-sheets.md` §4 apunta ahí. La prueba falla si se rompe el buscador o el ascenso del sheet (comprobado quitando cada regla a propósito).

## 2026-12-02 — Dependencias de desarrollo al día (ESLint 10, 0 vulnerabilidades)

**Probado: `npm ci` desde cero, `node --test` (1 376), lint (0 errores, mismos 18 avisos), `tsc`, `npm audit` (0) y esbuild instalado con `--ignore-scripts` (como en CI).**

- `npm audit fix` en la raíz: `cross-spawn` (crítica, inyección de comandos en Windows al lanzar `.bat`) y `ws` (alta, denegación de servicio) eran dependencias transitivas de ESLint y jsdom; ninguna llega a `dist/`.
- ESLint 9.39 → 10.16 (la 9.x quedó en mantenimiento). `engines.node` pasa a `^20.19.0 || ^22.13.0 || >=24`, lo que exige ESLint 10.
- `npm warn allow-scripts … esbuild (postinstall)`: es un aviso de npm 12; esbuild funciona sin ese script (el binario viene como dependencia opcional), así que no se aprueba.
- `scripts/notificaciones`: `npm audit fix` corrigió `node-forge`. Queda `uuid` (moderada: solo se explota si se le pasa un buffer propio, que ahí no ocurre); su arreglo exige subir `firebase-admin` a la 14, un cambio mayor que no se puede probar sin FCM real.

## 2026-12-02 — El despliegue minifica el código (esbuild, archivo por archivo)

**Probado: `node --test` (con `tests/minificado.test.js` nuevo), y contra el `dist/` minificado en Chromium real: `navegador` (axe, 66 botones), `saldos`, `buscador`, `archivar` y 56 escenarios. NO probado en GitHub Pages ni en celular.**

- `scripts/preparar-despliegue.js` minifica cada `.js` y `.css` de `dist/` con esbuild (devDependency): 2 600 KB → 1 274 KB sin gzip. No empaqueta: nombres de archivo, grafo de imports, `index.html`, manifest, cargador lazy y Service Worker quedan como estaban. Cada `.js` sale con su `.js.map` (se publica para leer errores de producción; `sellar-sw.js` lo excluye del precaché y de la huella).
- Se descartó Vite: obligaba a mover manifest e iconos, reescribir el HTML y el cargador lazy, y no se puede probar el despliegue real desde aquí; la ganancia extra (un solo paquete) es pequeña con el precaché del Service Worker.
- CI: el job `deploy` ahora corre `npm ci --ignore-scripts` antes de armar `dist/` (necesita esbuild).
- `scripts/pruebas-navegador.js` acepta `APP_ROOT=<carpeta>` para probar el `dist/` (ya lo aceptaban las otras pruebas de navegador).

## 2026-12-02 — Limpieza de código muerto y una sola rehidratación del estado

**Probado: `node --test` (1372), lint (0 errores, 18 avisos como antes), `tsc`, los tres humos, `npm run navegador` (Chromium real, axe incluido), `saldos`, `buscador`, `archivar`, 56 escenarios y su coherencia. NO probado en celular ni con Firebase real.**

- **Una persona archivada que recibía plata no se reabría en la app real.** La reapertura vivía dentro de `setEstado`, que solo usa `conEstadoAislado` (estados temporales); cargar, importar un respaldo y fusionar con la nube reemplazaban `S` sin pasar por ahí. Ahora `hidratarEstado(estado)` (`js/core/persistencia.js`) hace las dos cosas —derivar el saldo del libro y reabrir archivadas con saldo— y lo llaman los cuatro caminos reales (`load`, `_reemplazarDatos`, `_aplicarFusion`, `_applyCloudData`). `setEstado` ya no reabre nada en un estado temporal. `scripts/pruebas-archivar.js` comprobaba la reapertura con `setEstado` (por eso nunca avisó del fallo): ahora usa `hidratarEstado`. Pruebas nuevas en `tests/personas-core.test.js`.
- **`logCambio` eliminado.** Era un no-op definido en un módulo lazy; había 43 bloques que construían textos para un feed que ya lee `S`. Quitados con el analizador de sintaxis, y con ellos 5 variables que solo servían para el log.
- **`entrarEnCuenta`/`sacarDeCuenta`** (`js/core/cuenta-efectos.js`): Mesada e Ingresos fijos tenían la misma pareja espejo + entrada del libro copiada; ahora es una sola. Préstamos y Spotify no se tocaron (su libro apunta al id del movimiento y el orden varía; ver `docs/libro-de-movimientos.md` §7).
- **`S.transferencias`** declarada en el estado inicial (se creaba de forma perezosa en dos archivos).
- **Un solo códec del payload:** `scripts/notificaciones/run.js` carga `js/core/payload-codec.js` (la copia en CommonJS se borró). La prueba de paridad pasó a comprobar que el runner usa ese archivo y que la copia no existe.
- **`lazy-loader.js`:** de 330 a 135 líneas; los comentarios dicen cómo es hoy, no cómo se llegó.
- **Renombre:** la variable `spotify` en los repartos de gastos entre cuentas pasó a `parte` (`cuentas.js`, `movimientos.js`).

## 2026-11-30 — Pruebas que dependían del día en que se corrían

**Probado: suite completa con el reloj simulado en 6 fechas (30 nov desde las 7 p. m. hora Colombia, 31 dic, 1 ene, 28 feb 2027, 1 mar 2027 y 29 feb 2028): 1338 de 1338 en las cinco primeras; la sexta destapó `secuencias-libro` y quedó arreglada (16 de 16).**

- **El fallo reportado** («Análisis: gastos sin ingresos anotados… ventana corta de patrimonio», `c-red`): la prueba armaba el historial de patrimonio desde el día 1 del mes hasta «hoy» y esperaba «menos de 30 días de historia». El 30 y el 31 de cada mes ya son 30 días y la app, con razón, emite juicio. No era un fallo de la app. Ahora el historial arranca 10 días atrás, sea cual sea el día.
- **Fecha UTC:** varias pruebas calculaban «hoy» con `new Date().toISOString().slice(0, 10)` (UTC): en Colombia, pasadas las 7 p. m., ya es «mañana», y fallaba también «Saldo inicial gastado sin ingresos registrados» al cruzar el año. Ahora usan `tests/support/fechas.js` (`hoyLocal()`, `haceDias()`).
- **Fechas fijas que caducan:** `cuentas.test.js` («SEGURIDAD — un movimiento que ya no existe…», también en el código original) y `secuencias-libro.test.js` usaban `'2026-10-13'`; con el paso de los meses la protección por antigüedad bloquea o cambia los borrados y fallaban solas. También lo hacían mis pruebas nuevas de la sesión anterior (`yo-debo-eliminar`, `borrar-desde-la-cuenta`, `secuencias-modulos`), ya corregidas.
- **Protección:** prueba en `tests/convenciones.test.js` que prohíbe la fecha UTC en las pruebas (validada reponiéndola), y `npm run test:fecha` con `FAKE_NOW=…` (`scripts/reloj-falso.js`) para repetir la suite «como si hoy fuera otro día».

## 2026-11-29 — Auditoría de borrados: confirmaciones y filas bloqueadas en la cuenta

**Probado: `node --test` (1338), lint, `tsc`, 56 escenarios y `npm run navegador`. NO probado en celular.**

- **Por qué «Yo debo» no confirmaba:** `confirmarEliminar` es global, pero nada obliga a llamarla; cada función de borrado lo hace por su cuenta y `eliminarMovimientoMiDeuda` solo preguntaba si el movimiento era viejo. Auditados los borrados de `js/`: 25 confirman, 7 son ayudantes internos (se llaman después de confirmar) y 2 botones no confirmaban: **eliminar categoría** (Configuración) y **eliminar meta de una cajita** (Nu). Ya confirman. Prueba nueva en `tests/convenciones.test.js`: toda función de borrado debe confirmar o estar en la lista de ayudantes con el motivo (habría detectado el fallo original; validada quitando cada confirmación).
- **Filas bloqueadas en la cuenta (el mismo patrón que «Yo debo»), medido con un movimiento de cada sección:** estaban con candado Mesada, abonos de «Me deben», «Yo puse la plata» de Encargos y depósitos de Alcancía (y «Yo debo»). Ahora la cuenta ofrece borrarlas y se delega en la función de borrado de la sección dueña (`_duenoDeFilaSecundaria`, `js/core/movimientos.js`), que confirma y revierte todo. Con un índice por pintado: 5.000 filas secundarias pasan de 388 ms a 12 ms. Pruebas: `tests/borrar-desde-la-cuenta.test.js` (cada sección: aparece, se borra, saldo/sección/libro como antes, pide confirmación, «no» no borra; cada rama validada quitándola).
- **Sin verificar y aún con candado:** filas de Spotify, de cobros de ingresos fijos y de Tarjetas de crédito en el historial de la cuenta. No se probaron; si se quieren igual, es sumar su rama al índice.

## 2026-11-29 — Hallazgos de las pruebas manuales del bloque 1 (informe de pruebas)

**Probado: `node --test` (1328), lint 0 errores, `tsc` limpio, 56 escenarios y `npm run navegador` en Chromium real. NO probado en celular ni con Firebase real.**

- **`datos-prueba.json` no era la causa de los errores de Firestore.** Se validó con las mismas funciones de la app: `validarEstado` 0 graves y 0 leves, `Libro.verificar` y `verificarEspejo` correctos, y empaquetado para la nube pesa ~196 KB (límite 940 KB). Los errores son del almacén IndexedDB del SDK (`prefixPath` nulo, transacción abortada y, después, «INTERNAL ASSERTION FAILED» en cada operación siguiente): tras el primer fallo el cliente de Firestore no se recupera hasta recargar. `registro-errores.js` ahora avisa una vez por sesión con la causa y qué hacer.
- **«Yo debo»: confirmación al borrar (informe §8).** `eliminarMovimientoMiDeuda` solo preguntaba si el movimiento era viejo; ahora siempre confirma y dice cómo cambia la deuda (igual que «Me deben»).
- **«Yo debo»: bloqueado desde la cuenta (informe §9).** Sus filas eran «secundarias» (candado). Ahora se pueden borrar desde el historial de la cuenta: `movimientos.js` delega en `eliminarMovimientoMiDeuda(..., { desdeFeed: true })`, que revierte el movimiento principal completo y no salta al detalle de la deuda. Pruebas: `tests/yo-debo-eliminar.test.js` (validadas con mutación).
- **«Saldo disponible» se quedaba al reabrir el formulario de gasto (informe §1).** El texto solo lo escribía el `onchange`; al abrir, el selector se reinicia sin disparar ese evento. Ahora se vacía al abrir.
- **Pantalla antes que los datos (informe §4).** Con el primer dato de la caché local ya no se muestra la app ni se activa el guardado: se espera al servidor, con un plazo máximo de 5 s (sin conexión se muestra con la caché, como antes). Pruebas en `tests/sesion-y-despliegue.test.js`.
- **Sincronización al volver a la app (informe §2).** Solo se reaccionaba a pasar a segundo plano. Ahora, al volver a ser visible, recuperar red o restaurar la página, se lee el documento directo del servidor y pasa por el mismo manejador de cambios (`_alRecibirSnapshot`); no aplica nada que no sea más nuevo y agrupa eventos simultáneos (3 s).
- **Gastos lento (informe §5).** Medido con `datos-prueba.json` en Chromium: abría con «Todos» y pintaba 3000 filas (54.084 nodos, ~125 ms de HTML en PC). Ahora se dibujan por tandas de 100 (completando el día) con «Mostrar más»; los totales siguen contando todo. 10 ms y 1.921 nodos. Pruebas: `tests/gastos-paginacion.test.js`.
- **Foco en formularios (informe §7): solo diagnóstico.** No se pudo reproducir fuera del celular y no hay `user-select: none` en los campos. `js/core/diagnostico-foco.js` anota en «Errores recientes» cuándo un campo pierde el foco justo después de recibirlo o no lo recibe al tocarlo, con el estado de la hoja.
- **Aviso falso de «otro dispositivo» (informe §3): causa encontrada y reproducida con UN solo dispositivo.** `_ejecutarGuardado` no esperaba a que terminara el guardado anterior. Si la persona seguía editando mientras uno viajaba por la red (el primero del día, que además hace el respaldo diario, o una conexión lenta), el segundo salía calculado sobre la revisión vieja, chocaba con el primero de este mismo dispositivo y `_resolverConflicto` lo mostraba como «Otro dispositivo guardó al mismo tiempo / antes que tú». Arreglo: (1) los guardados hacen cola (`_colaDeGuardados`): el segundo serializa el estado ya actual sobre la revisión que dejó el primero; (2) si el documento en conflicto es una escritura de este mismo dispositivo (misma revisión y hora; p. ej. la red falló después de que el servidor aceptó el guardado), se da por guardado o se reintenta, sin avisar (`_esEscrituraPropia`). Pruebas en `tests/sesion-y-despliegue.test.js` con una nube simulada de transacciones optimistas con latencia; cada arreglo validado quitándolo.

## 2026-11-28 — Secuencias aleatorias: se añade Mesada

**Probado con Node (`node --test`, 1310 pruebas). Sin ver en navegador.**

- `tests/secuencias-modulos.test.js` suma tres operaciones de Mesada con las funciones reales (sin DOM): pago a una cuenta, pago dividido entre dos cuentas, y pago parcial («quedó debiendo») con un abono posterior del pendiente; se eliminan con `mesadaBorrarPago`. Al final exige que no quede ningún mes registrado.
- Validado con dos mutaciones (reversión de Mesada rota en el libro; `mesadaBorrarPago` que no deshace los abonos del pendiente): fallan las 8 semillas. Sin hallar fallos en el código.
- Queda fuera: mesada pagada con plata de un encargo y compras de encargo con tarjeta.

## 2026-11-28 — Secuencias aleatorias: se añade el abono a deudor vía encargo

**Probado con Node (`node --test`, 1310 pruebas). Sin ver en navegador.**

- `tests/secuencias-modulos.test.js` suma «abono vía encargo» (`_aplicarMovimiento` con `encargo`, revertido con `_revertirMovimientoDeudor`). `pendientes.md` decía que este caso «no mueve cuentas ni libro»: era falso, el dinero llega a una cuenta con su pata en el libro; solo la salida del encargo es un registro.
- Validado con dos mutaciones (reversión de Préstamos rota; reversión que no quita la salida del encargo): fallan las 8 semillas. Sin hallar fallos en el código.

## 2026-11-28 — Generador de escenarios: el historial incluye el interés del CDT acumulado hasta cada fecha

**Probado: `npm run escenarios:coherencia` (49 con conciliación, 0 fuera de umbral, 2 excepciones), `npm run escenarios` (56 de 56) y `node --test`. Herramienta de pruebas: no cambia la app.**

- `scripts/escenarios/escenarios.js`: `coherenciaHistorial` suma a cada punto pasado el interés neto del CDT hasta esa fecha (fórmula de la app, cargada de `js/core/nu-calc.js`). Antes los puntos pasados llevaban los intereses de hoy y Análisis dejaba sin explicar exactamente el del período.
- `hero-04` y `salud-09` salen de `EXCEPCIONES` (quedan `salud-07` y `proyeccion-04`, que prueban un historial incoherente a propósito).

## 2026-11-28 — `subir.sh` corre los escenarios de Inicio; `.gitignore` ignora los generados

- `subir.sh` (`paso_navegador`): tras «Navegador real» corre `npm run escenarios` (56 estados en Chromium), igual que el CI; si falla, la verificación falla. Sintaxis comprobada con `bash -n`; no ejecutado completo.
- `.gitignore`: añadida `/escenarios-generados/` (los `.json` se regeneran con la fecha de hoy) y quitada la línea repetida `/laboratorio-cajitas-nu.html`. (`.lint/` ya se ignora a sí misma.)

## 2026-11-28 — CI: la concurrencia ya no puede descartar un despliegue de main; escenarios en el CI; mapa-codigo.md al día

**Probado: YAML válido y cada paso nuevo corrido desde un checkout limpio. NO ejecutado en GitHub Actions.**

- `.github/workflows/ci.yml`: la concurrencia se movió del flujo a cada trabajo. Antes el grupo `pages` también cubría a `ci`, así que un push a otra rama o un pull request podía reemplazar la ejecución de `main` que estaba esperando y perder su despliegue sin aviso. Ahora `ci` tiene grupo por rama (cancela solo fuera de `main`) y `deploy` conserva `pages` sin cancelar.
- `ci` corre además `npm run escenarios` y `npm run escenarios:coherencia` después de las pruebas en navegador.
- `mapa-codigo.md` regenerado: la función nueva `_nombreTramo` (`inicio.js`) lo dejaba desactualizado y el paso «mapa-codigo.md al día» habría fallado.

## 2026-11-28 — Almacenamiento del navegador bloqueado ya no rompe «Ocultar saldos» ni «Necesita atención»

**Probado con Node (jsdom). Sin ver en navegador.**

- Con `localStorage` bloqueado o lleno (ventana privada, cookies desactivadas) `getItem/setItem` lanzan. Estaban sin `try` el `getItem` al cargar y el `setItem` al tocar el ojo en `saldos-ocultos.js`, y tres `setItem` de la bandera de «Necesita atención» en `inicio.js` (el clic lanzaba antes de actualizar el contador). Ahora, en esos casos, solo deja de recordarse la elección.
- Prueba nueva `tests/almacenamiento-bloqueado.test.js` (carga el módulo real con un `localStorage` que lanza y toca el botón; y vigila que `inicio.js` no tenga `setItem` sin `try`). Validada: sin los `try` fallan las dos pruebas.
- `pendientes.md` §14.3 corregido (eran 4 sitios, no 5; `firebase-sync.js` ya estaba protegido) y §14.5 cerrado (`tipsHtml` escapa todo).

## 2026-11-28 — Secuencias aleatorias que mezclan Préstamos, Encargos y Alcancía

**Probado con Node (`node --test`). Sin ver en navegador.**

- Prueba nueva `tests/secuencias-modulos.test.js`: crea y elimina en **orden aleatorio** (no en pila) préstamos, abonos (simples y divididos), «Yo puse la plata» y traspasos de encargos, y depósitos de alcancía sobre las mismas cuentas, y exige tras cada paso: saldo == modelo independiente, `Libro.verificar` y `Libro.verificarEspejo`. Al final elimina todo y exige saldos iniciales, libro neto 0 y ningún registro. 8 semillas × 120 pasos, sin hallar fallos en el código.
- **Validada con mutación:** si se rompe la reversión del libro de Alcancía, de Encargos o de Préstamos, las 8 semillas fallan.
- Límite conocido: la creación de Encargos y Alcancía se arma a mano replicando sus formularios (leen el DOM); la eliminación usa las funciones reales.
- `pendientes.md` §5.6 corregido: la cabecera decía «parcial» con todo el código ya hecho.

## 2026-11-28 — Escenarios de Inicio en el repo y diagnóstico de los «sin explicar» de Análisis

**Probado: `npm run escenarios` (56 de 56 en Chromium real, código 0) y `npm run escenarios:coherencia` (49 con conciliación, 0 fuera de umbral, 4 excepciones documentadas).**

- Se integró `escenarios-integracion` (`scripts/escenarios/`, `scripts/lib/navegador.js`, `docs/escenarios-inicio.md`) y se añadieron a `package.json` los comandos `escenarios`, `escenarios:coherencia` y `escenarios:generar`. Los `.json` de `escenarios-inicio.zip` no se versionan: `generar.js` los regenera con la fecha de hoy en `escenarios-generados/`.
- **Los $124.6 mil «sin explicar» de `hero-04` y `salud-09` no son un fallo de la app.** Reproducido: son exactamente el interés del mes anterior del CDT de 15 M; sin el CDT el «sin explicar» es 0. El historial sintético del generador usa el patrimonio de hoy (con esos intereses) en las fechas pasadas. Detalle y pendiente menor en `pendientes.md` §4.3.

## 2026-11-28 — Revisión de `pendientes.md` y del diseño del saldo derivado: lo que no era cierto, textos y emojis

**Probado con Node (`npm ci` + `node --test`: 1300 pruebas, lint 0 errores, `tsc` limpio). Sin ver en navegador.**

- **Verificado contra el código:** el saldo derivado, `Libro.verificarEspejo`, `Cierre.ejecutar` y la fusión por unión **sí existen y funcionan** como dicen `pendientes.md` §5.6 y `docs/diseno-saldo-derivado-y-cierre.md`. Lo que no era cierto: la copia de la raíz de ese diseño decía «sin código escrito» (es la versión del 2026-11-23, anterior a todo); `pendientes.md` §3.1 decía que `_fusionarConNube` llama a `Libro.recalcularSaldos` (borrada); `docs/proteccion-antiguedad-movimientos.md` citaba `_mesadaTieneCuentaAfectada` (hoy es `mesadaTieneCuentaAfectada`, en `mesada.js`); `package.json` decía que Pages sirve `index.html/js/css` (sirve `dist/`).
- **«Necesita atención»** (`inicio.js`): ahora lo rojo va antes que lo ámbar (orden estable: dentro de cada gravedad se conserva el orden de las reglas). Antes una tarjeta con el cupo agotado o un CDT vencido salía debajo de «Fulano te debe…» solo porque su regla se registra después.
- **«Tu ritmo cambió mucho entre períodos»** (`inicio.js`): ahora dice cuál tramo del historial fue el mejor y cuál el peor (`_nombreTramo`), no solo el rango.
- **Emojis visibles quitados:** `alcancia.js` (🔥 y 📈 en los mensajes de racha) y `reglas.js` (🎉 en el aviso de Wrapped, que además se envía como push). Regla del dueño: ningún emoji en la interfaz. Prueba nueva en `tests/convenciones.test.js` que falla si una cadena de `js/` lleva uno.
- **Pruebas nuevas** (validadas con mutación: sin el orden, sin el texto o con un emoji puesto de vuelta fallan): orden rojo/ámbar y texto del ritmo en `tests/finanzas.test.js`; emojis en `tests/convenciones.test.js`.

## 2026-11-25 — Eliminar un respaldo desde la app

**Probado solo con Node y un Firestore simulado; sin ver en navegador real ni contra las reglas reales.**
- `borrarRespaldo` (`js/core/respaldos.js`, expuesto como `_firebaseRespaldos.borrar`): borra UN respaldo de la nube, del equipo o de ambos. En la nube el índice y el documento se actualizan en una sola transacción (sin fila fantasma ni documento huérfano). Solo acepta ids `respaldo-…`: `finanzas`, el índice y ids raros lanzan sin tocar nada. Un id que ya no existe no es un error. No lanza por fallos de red: devuelve `{ ok, nube, equipo, errores }`.
- Botón «Eliminar» por fila (`eliminarRespaldo`, `configuracion.js`) con confirmación que dice de dónde se borra; advierte si es el único respaldo previo; se rehúsa durante una importación; si falla a medias lo dice y no finge éxito; repinta la lista al terminar.
- Pruebas: 7 de `borrarRespaldo` y 3 de pantalla en `tests/respaldos.test.js`.

---

## 2026-11-25 — Importar, restaurar y «Ver» un respaldo muestran qué cambia

**Probado solo con Node; sin ver en navegador real.**
- `js/core/resumen-datos.js` (nuevo, puro, cargado desde `main.js`): `resumirDatos(plano)` (conteos de cuentas, cajitas, movimientos, tarjetas, préstamos, encargos, personas y meses cerrados; saldo de cuentas y cajitas; esquema; rango de fechas) y `compararResumenes(actual, nuevo)`. Tolera entradas raras, campos que falten y esquemas viejos. El saldo es el guardado (respaldos viejos) o se deriva de su libro, como lo mostrará la app tras cargarlo.
- «Importar datos» y «Restaurar respaldo» (`configuracion.js`) muestran en su confirmación «ahora X, en el archivo/respaldo Y» (`_textoImpacto`); antes la persona confirmaba a ciegas.
- Nuevo botón «Ver» en cada respaldo (`verContenidoRespaldo`): resumen y comparación sin cargar, validar ni migrar nada y sin PIN; un respaldo ilegible avisa y no abre nada.
- Pruebas: `tests/resumen-datos.test.js` (4) y 2 casos nuevos más aserciones del diálogo en `tests/respaldos.test.js`. **Sigue pendiente** «Eliminar un respaldo» (§15.3 de `pendientes.md`).

---

## 2026-11-27 — Fusión de dos dispositivos con Préstamos («Me deben»)

**Probado solo con Node; sin ver en navegador real.** `tests/fusion-prestamos.test.js` (3): abonos distintos a la vez a dos cuentas; los DOS dispositivos revierten el MISMO abono; uno revierte y el otro abona. Con `_aplicarMovimiento` y `_revertirMovimientoDeudor` reales y el estado fusionado cargado en una app nueva: lo que debe la persona, el saldo de las cuentas, `Libro.verificar` y `Libro.verificarEspejo` coinciden con un modelo. **No encontró fallos** (la deuda y el estado de los grupos se derivan de los movimientos: no hay totales guardados que se pierdan); sin la deduplicación de reversiones concurrentes falla la reversión doble.

---

## 2026-11-27 — Bug de sincronización: dos depósitos a la vez en la alcancía perdían uno en el saldo mostrado

**Probado solo con Node; sin ver en navegador real.** Lo encontró un experimento de fusión con tarjetas y alcancía.
- **El bug:** `alcancia.saldoRegistrado` y `alcancia.depositos` son totales que cada depósito o eliminación actualiza EN SU SITIO. Con dos dispositivos que depositaban a la vez, la fusión conservaba los dos movimientos (bien) pero el total quedaba con el de UN solo dispositivo: depósitos de 50.000 y 20.000 daban saldo 50.000 y contador 1 (esperado: 70.000 y 2). El dinero de las cuentas sí quedaba bien; fallaba el saldo de la alcancía, que además la pantalla lee primero desde el texto cifrado `alcanciaSaldoOfuscado`.
- **Un primer arreglo era peor:** sumar los dos cambios sobre la base funciona para depósitos simultáneos, pero si los dos dispositivos eliminan el MISMO depósito lo restaría dos veces (saldo 100, depósito de 30 eliminado en ambos: daría 40 en vez de 70). Se descartó antes de entregarlo.
- **El arreglo** (`js/core/fusion.js`, `conciliarAlcancia`): el saldo y el contador se RECALCULAN desde los movimientos ya fusionados (que se unen bien por id). Solo si los tres estados (base, local, remoto) cumplen la invariante saldo == suma de sus movimientos y contador == cuántos son (el mismo diagnóstico que trae `alcancia.js`); si alguno ya venía incoherente no se toca y gana el local como antes. El texto cifrado se descarta cuando el total fusionado no es el de ninguno de los dos lados (el cifrado vive en `alcancia.js`: la pantalla cae al saldo en claro, que es lo que usa cuando no hay cifrado).
- **Pruebas:** 8 unitarias en `tests/fusion.test.js` (depósitos a la vez, eliminación doble del mismo depósito, eliminar uno y depositar otro, destapar en uno y depositar en otro, decimales, estado incoherente, sin alcancía en la base, texto cifrado) y 7 en `tests/fusion-app-completa.test.js` (6 semillas de depósitos a la vez y la eliminación doble con `alcanciaEliminarDeposito` real, comparando saldo, contador, movimientos, cuentas y espejo). Sin el arreglo fallan 11.
- **Revisado y sin bug:** la deuda de una tarjeta (`tcRecalcular` la reconstruye en cada refresh) y los demás totales guardados (una búsqueda de totales actualizados en su sitio solo encontró la alcancía).

---

## 2026-11-27 — Bug de sincronización: eliminar el mismo movimiento en dos dispositivos devolvía la plata dos veces

**Probado solo con Node; sin ver en navegador real.** Lo encontró la prueba nueva de fusión con estados completos (`tests/fusion-app-completa.test.js`).
- **El bug:** si dos dispositivos eliminaban el MISMO movimiento antes de sincronizar, cada uno anotaba su propia reversión en el libro (con ids distintos: `Libro.registrar` los genera con la hora y un contador) y `fusionarEstados` unía las dos listas: el movimiento desaparecía (bien) pero la plata se devolvía DOS veces. Con un gasto de 50.000 el saldo fusionado quedaba en 1.050.000 en vez de 1.000.000 y `Libro.verificarEspejo` marcaba una pata sin registro. Un guardado normal repetiría el error en la nube.
- **El arreglo** (`js/core/fusion.js`, `deduplicarReversionesConcurrentes`): dos reversiones NUEVAS (que no estaban en la base), una por lado, con la misma cuenta, monto, módulo y ref, son el mismo suceso y se queda una (la de menor id: el resultado no depende de qué lado es el local). Se emparejan de una en una; las reversiones de otro ref, monto, cuenta o módulo, las que ya estaban en la base y los movimientos normales no se tocan. Es una heurística consciente: dos reversiones idénticas e independientes del mismo ref a la vez son mucho menos probables que una eliminación doble.
- **Pruebas:** 6 unitarias en `tests/fusion.test.js` y `tests/fusion-app-completa.test.js` (12 semillas): dos dispositivos con la app real (ingreso, retiro, transferencia, gasto y su eliminación con `eliminarMovimiento`), algunos eliminando lo mismo, y el estado fusionado cargado en una app nueva se compara con un modelo de qué sigue vivo (saldos, libro, espejo, sin registros duplicados). Sin el arreglo fallan 11.
- **Límite conocido:** solo cubre reversiones de eliminaciones. Dos dispositivos que EDITAN a la vez el mismo saldo inicial siguen sumando las dos correcciones (cada una relativa a lo que vio).

---

## 2026-11-26 — Encargos: ida-y-vuelta con diferencial y transferencia entre encargos

**Probado solo con Node; sin ver en navegador real.** `tests/ida-y-vuelta-encargos.test.js` pasa de 4 a 7 escenarios: compra con tarjeta con margen para mí, compra con tarjeta con diferencial de intercambio («lo pagué yo») y transferencia entre encargos. **No encontraron fallos nuevos** (replican línea a línea lo que escriben `confirmarCompraConTC` y `diffAplicar`). Mutación: sin el arreglo de la reversión doble del destino fallan las 3 compras con tarjeta.

---

## 2026-11-26 — Bug: eliminar una «Compra con TC" de un encargo descontaba dos veces la plata del destino

**Probado solo con Node; sin ver en navegador real.** Detalle y causa raíz en `docs/changelog/encargos.md` (2026-11-26). Resumen: la plata que la compra metía en la cuenta destino se revertía por `_destino` y otra vez por su fila espejo de `S.movimientos`; la cuenta quedaba con menos plata de la que tenía. Arreglo en `deleteMovimientoEncargo` (`encargos.js`); escenario nuevo en `tests/ida-y-vuelta-encargos.test.js` (ahora 4: traspaso, «Yo puse la plata» simple y dividido, compra con tarjeta).

---

## 2026-11-26 — Las secuencias aleatorias incluyen saldo inicial y compras con tarjeta

**Probado solo con Node; sin ver en navegador real.** No encontró fallos nuevos.
- `tests/secuencias-libro.test.js`: además de ingreso, retiro, transferencia y gasto, ahora CREA y CORRIGE el saldo inicial de una cuenta (`registrarEntradaConApertura` con apertura + `abrirEditarApertura`/`confirmarEditarApertura`) y lo elimina con `eliminarMovimiento`; el modelo suma la diferencia al corregir. Validada con una mutación (corregir hacia abajo sumando en vez de restar: falla en 4 de las 8 semillas).
- `tests/secuencias-fijos-tc.test.js`: ahora incluye COMPRAS con tarjeta como gasto variable (`addGastoVar` con `tc:tc1`, fecha de este mes o del anterior): comprueba que la compra queda en la tarjeta, que la deuda sube y que eliminarla la devuelve.

---

## 2026-11-26 — Bug: pagar un gasto fijo con fecha de otro mes y eliminar el pago dejaba el gasto «pagado»

**Probado solo con Node; sin ver en navegador real.** Lo encontró la prueba de secuencias aleatorias de gastos fijos y tarjeta (`tests/secuencias-fijos-tc.test.js`).
- **El bug:** `confirmarPagarGastoFijo` marca el pago en `S.pagosGastosFijos` con la clave del mes ACTUAL (el mes que cubre), pero la fecha del pago puede ser de otro mes (la hoja deja elegirla). Al eliminar ese pago, `deleteGastoVar` y `eliminarMovimiento` desmarcaban con el mes de su FECHA: otra clave. Resultado: la plata se devolvía y el gasto se borraba, pero el gasto fijo seguía «pagado» este mes (no se podía volver a pagar: «Este gasto ya fue pagado este mes») y su monto seguía contando en los gastos fijos del mes.
- **El arreglo:** el pago guarda `mesCubre` (el mes que cubre) y las dos rutas de eliminación desmarcan `g.mesCubre || mesKey(g.fecha)`. Los pagos creados antes del campo siguen desmarcándose por la fecha, como antes (hay prueba).
- **Pruebas:** `tests/secuencias-fijos-tc.test.js`: 6 secuencias aleatorias de 120 pasos (pagar gasto fijo con cuenta o tarjeta, con fecha de este mes o del anterior; pagar la tarjeta desde una cuenta; eliminar cualquiera) comprobando tras cada paso saldos, deuda de la tarjeta, gastos fijos marcados como pagados, `Libro.verificar` y `Libro.verificarEspejo`; más una regresión y una de compatibilidad. Sin la corrección fallan 7 de las 8. La protección por antigüedad (que bloquea a propósito un pago viejo con varias operaciones posteriores) se desactiva en estas pruebas: tiene las suyas.

---

## 2026-11-26 — Secuencias aleatorias de crear y eliminar con las funciones reales

**Probado solo con Node; sin ver en navegador real.** `tests/secuencias-libro.test.js`: 8 semillas × 150 pasos de ingreso, retiro, transferencia y gasto variable, creados con `registrarEntradaConApertura`, `registrarSalida`, `confirmarTransferir` y `addGastoVar` (formularios simulados) y eliminados con `eliminarMovimiento` (la ruta de la pantalla, con su protección y su diálogo). Tras cada paso: saldo de cada cuenta == modelo independiente, `Libro.verificar` y `Libro.verificarEspejo`; al final, eliminar todo devuelve los saldos iniciales y deja el libro neto en 0 por cada ref. **No encontró ningún fallo.** Validada con una mutación (reversión de retiros con +1 centavo → la prueba falla en el primer retiro eliminado).

---

## 2026-11-25 — Fusión: listas por fecha sin duplicar el mismo día

**Probado solo con Node; sin ver en navegador real.**
- **Bug real:** `patrimonioHistorial` e `historialTasas` son listas sin `id` (una fila por `fecha`) y se fusionaban como conjuntos por su JSON: si dos dispositivos registraban el patrimonio (o cambiaban la tasa) del MISMO día con valores distintos, quedaban DOS filas para ese día.
- **Arreglo** (`js/core/fusion.js`): `CLAVES_NATURALES = { patrimonioHistorial: 'fecha', historialTasas: 'fecha' }`; esas listas se fusionan por esa clave (altas y bajas de tres vías como las listas con `id`). Si los dos tocaron el mismo día de forma distinta gana la fila de mayor texto JSON: no es «mejor», pero es la misma en los dos dispositivos (determinista). La lista queda ordenada por fecha, así que el último elemento es el más reciente (lo que lee el resto del código).
- **No se cambió a propósito:** los nombres de categorías (`catsVar`, `catsFijo`) renombrados de forma distinta en los dos lados siguen dejando los dos nombres; son etiquetas y no hay forma de saber cuál prefiere la persona.
- Pruebas: 3 casos nuevos en `tests/fusion.test.js` y las 300 secuencias de `tests/fusion-propiedades.test.js` ahora incluyen estas listas (conmutatividad, idempotencia, una fila por fecha, orden).

---

## 2026-11-24 — Coherencia espejo ↔ libro (`Libro.verificarEspejo`) y ida-y-vuelta de Préstamos

**Probado solo con Node; sin ver en navegador real.**
- `Libro.verificarEspejo(estado)` (`js/core/cuentas-fuentes.js`): cada pata del libro con `origen.ref` cuyo neto por (ref, cuenta) no sea 0 tiene que apuntar a un registro existente (`id` o clave de `pagosGastosFijos`, que es como se referencian los gastos fijos). Detecta un registro borrado sin revertir su plata.
- **El cierre la exige:** si el espejo y el libro estaban coherentes y el cierre los separaría (podar un registro dejando su pata, o al revés), aborta con `espejo-roto` sin escribir. Si ya venían incoherentes no se bloquea.
- `tests/consistencia-libro.test.js` (6) y `tests/ida-y-vuelta.test.js` (6 operaciones de Préstamos: aplicar → coherente; revertir → estado y saldos exactos, libro neto 0). Todas pasaron: Préstamos ya cumplía el contrato.
- `tests/ida-y-vuelta-encargos.test.js` (3: traspaso «Me lo regalaron» y «Yo puse la plata» simple y dividido, eliminados con `deleteMovimientoEncargo`) y `tests/ida-y-vuelta-alcancia.test.js` (3: depósito desde cuenta, directo y dividido, eliminados con `alcanciaEliminarDeposito`). También pasaron. Como crear estos movimientos lee el DOM, el estado de creación se arma replicando lo que escribe el código; las pruebas verifican que ELIMINAR revierte exactamente lo que la creación deja.

---

## 2026-11-23 — Cierre de períodos, etapa 2: motor, candado y pantalla de Configuración

**Probado solo con Node y datos sintéticos; sin ver en navegador real.** El botón aparece únicamente cuando hay algo cerrable (con datos reales, desde ~oct 2028).
- **Relectura y dispositivo atrasado:** tras cerrar se fuerza el guardado y se relee el documento del servidor (`Cierre.verificarGuardado`, `window._firebaseReleerEstado`); si no coincide, aviso con la salida (el respaldo). Tras fusionar, `Cierre.registrosDeMesesCerrados` detecta registros de meses ya cerrados que trajo un dispositivo atrasado y deja `S.cierre.revisar` (alerta en Configuración con «Ya los revisé»). `scripts/generar-datos-prueba.js` genera un respaldo sintético importable para probar el cierre a mano.
- **Pantalla:** tarjeta «Cierre de períodos» en Configuración (`renderCierrePeriodos`) y flujo `cerrarPeriodosAntiguos`: resumen → aviso de Wrapped sin guardar (hay que aceptarlo) → descarga del respaldo y confirmación → PIN → `Cierre.ejecutarCompleto` (espera las sondas bajo demanda) → mensaje claro por cada motivo de rechazo. Gastos muestra el resumen de un mes cerrado (`.mes-cerrado-aviso`); el CSV trae su resumen por categoría.
- `Cierre.ejecutar(corte, opciones)` (`js/core/cierre.js`): clona, calcula la huella con todas las sondas base, analiza el corte, aplica el cierre al clon y vuelve a calcular la huella; cualquier diferencia, error de sonda, sonda faltante o `componente-grande` lo detiene **sin escribir**. Exige la política de 24 meses salvo `forzar`. Repetirlo da `ya-cerrado`.
- Aplica: resumen congelado `S.resumenMeses` (los 10 campos de la sonda más `extraTotal`, `recurrenteTotal`, `ingresosExtra`, `ingresosSinExtra`, `gastosSinExtra`: los 10 no bastaban para que `Periodo` diera lo mismo); poda por componentes archivables; libro plegado en una entrada `cierre` por cuenta (en centavos enteros; saldo derivado idéntico); `S.cierre = {corte, ejecutadoEn}`.
- `Periodo` lee el resumen de un mes cerrado para totales y agregados (las listas devuelven lo que quede); sin resumen se comporta igual que antes (prueba).
- Candado en `nivelAntiguedadMovimiento`; «Saldo anterior» en el historial de cuentas; `resumenMeses` y `cierre` en la clasificación y en la validación al importar.
- `tests/cierre-ejecucion.test.js` (15): saldos, libro, huella y `Periodo` de todos los meses idénticos; lo abierto no se toca; entidad cerrada sí se poda; idempotente; cierres sucesivos; política; huella distinta, sonda faltante → nada escrito; respaldo anterior importable; operaciones posteriores; candado.

---

## 2026-11-23 — Fusión: prueba de propiedades y dos bugs que encontró

**Probado solo con Node; sin ver en navegador real.** `tests/fusion-propiedades.test.js`: 300 secuencias aleatorias (semilla fija) de dos dispositivos que parten de la misma base, con libro, listas con `id` y listas sin `id`. Exige: conmutativa, idempotente, base como un lado da el otro, saldo fusionado == base + Δ local + Δ remoto al centavo, sin ids duplicados y montos a centavos.
- **Bug 1 (no conmutativa):** una entrada de rendimiento que los dos dispositivos aumentan en el mismo mes cambia su `fecha` en ambos; ganaba la del «local», así que el resultado dependía del orden. Nueva regla `MAXIMOS` en `js/core/fusion.js`: si los dos cambiaron esa fecha, queda la mayor (solo para `libro.fecha`).
- **Bug 2 (residuos binarios):** la suma `base + Δlocal + Δremoto` de `ADITIVOS` dejaba montos como `0.30000000000000004`; ahora se redondea a centavos.

---

## 2026-11-23 — Arreglos rápidos de `pendientes.md` (tope de tamaño, errores no atrapados, textos de Análisis)

**Probado solo con Node; sin ver en navegador real.**
- **Tope de tamaño coherente con las reglas.** El cliente avisaba a 800.000 y bloqueaba a 1.000.000 caracteres, pero `firestore.rules` rechaza desde 950.000: entre 950.000 y 1.000.000 la escritura fallaba sin el mensaje «no caben». Ahora avisa a 760.000 y bloquea a 940.000 (`firebase-sync.js` y `Cierre.LIMITES`), y los mensajes usan la cifra real. Una prueba lee `firestore.rules` y exige que el límite del cliente quede por debajo.
- **Registro de errores no atrapados** (`js/core/registro-errores.js`, importado en `main.js` tras `puente` y `fecha`): guarda en este dispositivo los últimos 30 (`error` y `unhandledrejection`, sin repetidos seguidos) y Configuración los muestra en «Errores recientes» con «Copiar para reportar» y «Limpiar». Nada sale a ningún servidor.
- **Análisis:** «¿Por qué cambió tu patrimonio?» dice «se mantuvo igual» en vez de «subió $0»; la comparación de gastos dice «Aún sin gastos este mes» (antes «100% menos por ahora») e «Igual que el mes pasado» (antes «0% más»).

---

## 2026-11-23 — Saldo derivado del libro (paso 1 de `docs/diseno-saldo-derivado-y-cierre.md`)

El saldo de cuentas y cajitas **ya no se guarda**: es la suma de `S.libro`. **Probado solo con Node (vm); sin ver en navegador real.**
- `Libro` mantiene un índice por libro en centavos enteros (`registrar` lo actualiza; se reconstruye si el largo del libro cambia por fuera) y `Libro.hidratar(estado)` pone en cada cuenta/cajita un `saldo` accesora y no enumerable. Por eso ningún punto de serialización (guardado local, nube, `exportarJSON`, clones) lo incluye.
- `sumarFuente`, `descontarFuente` y `ajustarSaldoCuenta` solo registran en el libro. Asignar `saldo` a mano deja un ajuste `asignacion-directa` (y lanza con `Libro.estricto = true`).
- Se hidrata en `setEstado`, `load()`, al aplicar la nube y la fusión, al importar un respaldo y al crear cuentas/cajitas. Un respaldo viejo con `saldo` se conserva como ajuste «Saldo importado».
- Eliminado: `Libro.recalcularSaldos`, `_fijarSaldoReconciliado` y el aviso «el libro no cuadra» de `load()`.
- Pruebas: `tests/saldo-derivado.test.js` (8) y las de fusión y libro reescritas. `tests/support/load-app.js` expone `WeakMap` al sandbox.

---

## Versión PC, parte 21: Tarjetas de crédito como el prototipo (PC y celular)

Rediseño visual de la pantalla de Tarjetas siguiendo `TarjetaCredito/` (prototipo). **Sin ver en navegador real** (jsdom no dibuja): revisar a 1366×768, 1100, 800, 430 y 360.
- **Lista (`#tc-lista`)**: tarjeta con ícono de 18 px, botones de editar/borrar cuadrados, cajas «Deuda actual» y «Cupo disponible» con tinte y borde, barra «Usado» y botones `+ Compra` (contorno), `Pagar` (verde) y `Ver`. En PC no hay «Ver»: tocar la tarjeta la elige y queda con borde verde. `.tc-card-deuda` ya no existe.
- **Cabecera de la lista (`.tarjetas-cab`)**: en celular, título «Tarjetas de crédito» + «Agregar tarjeta» arriba de todo; en PC, etiqueta «Tarjetas» + «Agregar tarjeta de crédito» fijos arriba de la lista. Un solo botón (`#btn-nueva-tarjeta`); con 0 tarjetas se oculta por CSS con `data-vacio="si"` en `#screen-tarjetas` (se quitó el `mostrarSi`). Con 0 tarjetas el resumen también se oculta y el estado vacío ocupa todo el ancho (PC).
- **Detalle**: en PC, caja a la derecha con las dos cajas (deuda / este mes), cobertura con barra y pastilla, «+ Cargo especial» punteado y los movimientos como **tabla** (Fecha, Descripción, Detalle, Monto, borrar). En celular el detalle **ya no es hoja**: es una pantalla propia dentro de `#screen-tarjetas` con botón volver (`data-detalle-abierto="si"`, acción `tarjetas:cerrarDetalle`), igual que la ficha de Personas. Se quitó `#sheet-detalle-tc`; `abrirDetalleTCSheet` conserva su nombre y pinta en el panel (PC) o abre la pantalla (celular).
- **Columna «Estado» del prototipo: no se hizo** (la app no guarda ese dato). En su lugar, «Detalle» trae la categoría (compras), el origen «Desde …» (pagos) o el tipo (encargo, préstamo, pago de deuda). El saldo inicial y «Reduce deuda» van como etiqueta debajo de la descripción.
- **Filas**: una sola función `_tcFila` para PC y celular (cuadrícula CSS: tabla en PC, lista en celular). Fecha corta («8 nov»; con año si no es el actual). Se quitó el `style="cursor:pointer;"` del fragmento `_tcAttrs`.
- **Hojas** (pagar y cargo especial): sin cambios. Ajustes posteriores (mismo día): (1) estado vacío de Tarjetas en caja con fondo también en celular, centrado en PC; (2) «Sin movimientos registrados.» centrado, con línea bajo «Movimientos» (`.tc-mv-vacio`); (3) `sheet-mov-detalle` (compartida con los demás módulos): la cabecera (tipo, monto, descripción, fecha) va dentro de una caja (`.mdet-cab`), con X en PC y «Cerrar» solo en celular (`.sheet-cerrar-movil`); (5) `sheet-pagar-tc`: X en PC y «Confirmar pago» + «Cancelar» en una fila y más pequeños (`.sheet-acciones`); (4) `sheet-compra-tc`: botón «Registrar compra» verde (`btn-primary`, como «Pagar»), X en PC, «Registrar compra» + «Cancelar» en una fila y más pequeños en PC (`.sheet-acciones`), y Monto junto a Fecha en PC (`.sheet-par`; en celular la Fecha sube justo debajo del Monto).
- Pruebas: `smoke-browser.js` (FASE 4) comprueba ahora `data-vacio` en vez de la visibilidad del botón. `npm test`, `npm run lint`, `npm run tipos` y `npm run smoke` en verde.
- Archivos: `index.html`, `css/styles.css` (bloque `tc-*` reescrito), `css/pc.css` (bloque de Tarjetas), `js/modules/tarjetas-credito.js`, `scripts/smoke-browser.js`.



## Varias pestañas: «Actualizar» y «Borrar todos los datos»

- **«Actualizar» en la segunda pestaña no hacía nada:** la primera ya había activado la versión nueva, y esa versión ya no atiende el mensaje de activación. Ahora, si el worker ya no está «en espera», el botón recarga directamente; y si otra pestaña activó la versión, esta muestra el aviso (sin recargar sola, por si se está escribiendo). `js/core/sw-registro.js`, pruebas en `tests/sw-registro.test.js`.
- **Los datos borrados volvían:** al borrar todo en una pestaña, la otra (con datos) ignoraba la nube vacía y, al agregar algo, volvía a subir todo. Ahora, si llega un documento vacío (`{}`) más nuevo y no lo escribió este mismo dispositivo, la pestaña bloquea el guardado, avisa «Se borraron todos los datos desde otro dispositivo» y recarga, igual que la que borró. No guarda copia local: se pidió borrar todo, y también limpia los respaldos de ese equipo (los de la nube ya los borró quien borró). Cubre además la carrera en que el borrado y un guardado de esta pestaña caen en la misma revisión, y varias entregas del mismo borrado recargan una sola vez. Límite conocido: un dispositivo que estuvo sin red con cambios sin enviar puede reponerlos al reconectar (la cola de escritura del SDK no se puede cancelar desde la app). `js/core/firebase-sync.js` (`_adoptarBorradoRemoto`) y `configuracion.js` (`_borrandoTodo`); dos pruebas en `tests/sesion-y-despliegue.test.js`.

## Aviso de Node en el chequeo de notificaciones

- Se añadió `js/package.json` con `{ "type": "module" }`: todo lo de `js/` es módulo ES, y así Node deja de avisar `MODULE_TYPELESS_PACKAGE_JSON` (y de releer `umbrales.js` y los demás) en el Action de notificaciones.

## Reglas de Firestore probadas y más cortas

- `firestore.rules` se probó en la Zona de pruebas de reglas de la consola (8 casos: lectura propia, de otro usuario, sin sesión y de ruta ajena; escritura válida, con campo de más, con payload vacío y de tokens push) y todas dieron lo esperado. Se recortaron los comentarios a los que evitan errores; la lógica no cambió.

## Teclado que se abría al cargar

- Se quitó `autofocus` del campo de búsqueda y del monto de «Agregar dinero»: en el celular el navegador lo aplicaba al cargar y abría el teclado (el numérico, el del monto) unos segundos en cada recarga. Prueba nueva en `tests/convenciones.test.js`.

## Tipos con `tsc --checkJs`, imports de la lógica pura y limpieza

- Nuevo `npm run tipos` (TypeScript como herramienta de desarrollo, sin build): revisa los archivos de lógica pura y de sincronización listados en `tsconfig.json`. Corre también dentro de `npm test` (`tests/tipos.test.js`). `subir.sh` ahora ejecuta `npm ci` solo si falta TypeScript/jsdom o cambió `package-lock.json`. Encontró que `salud.js` usaba `cuentasAhorro`/`fuenteDeCuenta` sin declararlas; quedan en `js/tipos-globales.d.ts`.
- `gastos`, `inicio`, `analisis`, `wrapped` y `wrapped-gate` importan `UMBRALES`, `Salud`, `Reglas` y `PlanDeudas` en vez de leerlos del global.
- Se borró `diffHtmlBloque` (plantilla que nadie llamaba) de `diferencial.js`.

## Los cuatro archivos de lógica pura pasan a módulos ES

- `umbrales.js`, `reglas.js`, `salud.js` y `plan-deudas.js` ya no son `<script>` clásicos: son módulos ES (`export const …`), importados desde `js/main.js` antes que el resto. `reglas.js` y `salud.js` importan `UMBRALES` (y `Reglas`) en vez de buscarlos en el global o con `require`; se quitaron los `window.X = …` y los `module.exports` de cada uno.
- Siguen sin tocar `window` ni el puente, a propósito, para que Node los cargue sin navegador: el script de notificaciones (`scripts/notificaciones/checks.js`) y las pruebas hacen `require` de un módulo ES (Node 20.19+ / 22.12+, el `.nvmrc` es 22) y leen `{ Reglas }`, `{ Salud }`, `{ UMBRALES }`, `{ PlanDeudas }`. El nuevo `js/core/globales-logica.js` los deja en `window` dentro de la app.
- `index.html` ya no tiene ningún `<script>` clásico de la app (solo `main.js` y los módulos de Firebase/PIN). Prueba nueva en `tests/modulos-es.test.js`: esos cuatro no usan `window`/`require`/puente y `globales-logica.js` expone todos sus nombres después de ellos.
- Se quitó de `index.html` un comentario suelto («Sistema centralizado de eventos») que ya no describía nada, y las notas de `docs/` que hablaban de scripts clásicos.

## Limpieza tras M6: `waitFor` en un solo archivo y comentarios al día
- `wait-for-module.js` (la copia de `waitFor` para los módulos de Firebase y PIN, que existía mientras convivían scripts clásicos y módulos) se borró: `firebase-sync.js` y `pin-bio.js` importan de `wait-for.js`, que ahora sirve a todos.
- Unos 50 archivos tenían comentarios de cabecera que decían «clásico (`<script defer>`)» o «sin `type="module"`»: ahora dicen módulo ES y `js/main.js`. El comentario repetido del puente global se acortó.

## M6 completo: la app pasa de scripts clásicos a módulos ES nativos (sin bundler)
- **Qué cambió.** `index.html` ya no lista ~50 `<script defer>`: carga UN módulo, `js/main.js`, que importa el núcleo y las pantallas de carga inmediata en el mismo orden de siempre. Cada archivo exporta lo suyo e importa de forma explícita lo que usa de los archivos que cargan ANTES (~890 referencias). Los módulos de pantalla lazy se cargan con `import()` desde `Loader`. Las dependencias dejaron de ser implícitas: `npm run lint` ahora también revisa en modo módulo y `tests/modulos-es.test.js` vigila la estructura (imports de una línea que existen y exportan lo pedido, solo hacia atrás, sin ciclos, sin importar módulos lazy, nombres únicos, nada asigna un import).
- **Puente global (`js/core/puente.js`).** Lo que no se puede importar (módulos lazy; una llamada «hacia adelante» que solo ocurre al ejecutar; ~150 referencias) sigue llamándose por nombre suelto: cada módulo deja sus funciones (al principio, se hoistean) y constantes/clases (al final) en `window`; las `let` que otro archivo lee tienen accesor, para que nadie se quede con una copia vieja. Es lo que antes hacía el ámbito global de los scripts clásicos, ahora explícito y limitado.
- **`S`.** Es un `export let` (los importadores ven el valor actual) y el único reemplazo del estado completo (`conEstadoAislado`) pasa por `setEstado()`, que también mantiene `window.S`.
- **Excepciones.** `umbrales.js`, `reglas.js`, `salud.js` y `plan-deudas.js` siguen como `<script>` clásicos: son lógica pura que también carga Node con `require` (notificaciones y tests).
- **Herramientas.** `scripts/modulos-a-clasico.js` quita `import`/`export` para el arnés de tests (`loadApp`, vm), el lint y los humos de jsdom (que no ejecutan módulos): `scripts/jsdom-modulos.js` sirve `main.js` como su lista equivalente de scripts y el cargador lazy tiene un gancho `window.__cargarModulo` para esos humos. `tests/support/html-clasico.js` expande `main.js` para los tests que vigilan el orden. `generar-mapa.js` entiende `export` y `main.js`.
- **Verificado en Chromium real.** `npm run navegador` ahora también toca de verdad cada botón de cada pantalla y falla ante cualquier error de página o «No hay handler»; además se comparó el original (scripts clásicos) con la versión nueva con fecha y aleatoriedad fijas: 137 salidas idénticas (HTML de las 12 pantallas, las 56 hojas, resultado de tocar cada botón, cálculos de patrimonio y saldos tras movimientos), 0 errores de página en ambos.
- **Qué NO se pudo probar aquí:** el despliegue real en GitHub Pages (el Service Worker precachea `js/**`, así que incluye `main.js` y `puente.js` sin tocar nada), Firebase y un celular real.

## Código sin uso (hallado al medir M6 fase 2) y por qué M6 se detiene en el piloto
- Se midió el código para la fase 2 con un análisis estático: 1.143 nombres globales de nivel superior, 99 reasignados desde otros archivos (entre ellos `S`, que `persistencia.js` y `wrapped.js` reemplazan, y funciones parchadas como `html` y `nombreCuenta`). Pasar esos archivos a módulos ES cambia el significado de esas reasignaciones, y la ganancia principal (que una función inexistente falle al cargar) ya la da `npm run lint` en el CI. Por eso M6 se queda en el piloto (`fecha.js`) hasta que haya una razón concreta.
- Quitado por no tener ningún uso en la app: `pagoIdx`, `pagoDestino`, `PERSONA_COLORES_MIS_DEUDAS`, `getIngresosFijosMes`, `_calcPrestadoMeta` (su aviso «prestado de esta cajita» ya no existía en pantalla), `_textoRunway` (los tests ahora llaman `Reglas.textoRunway`) y `cobroRevertirTodos` (`eliminarIngresoFijo` hace lo mismo en línea, con el historial). Docs ajustados. El lint pasó de 33 a 26 avisos.

## M6 fase 1 (piloto): `fecha.js` pasa a módulo ES
- `js/core/fecha.js` exporta `Fecha` (`export const Fecha`) y se carga con `<script type="module">`; sigue en `window.Fecha` como «compat» para los scripts clásicos que lo leen por nombre (un módulo se ejecuta en el orden del documento junto con los `defer`, así que carga antes que `ingresos.js` igual que antes). Los módulos ES nuevos lo importan: `import { Fecha } from './fecha.js'`.
- Herramientas: `tests/support/load-app.js` quita el `export` al evaluar archivos migrados; los humos de jsdom (`scripts/jsdom-modulos.js`) sirven los módulos sin `import` como scripts clásicos, porque jsdom no ejecuta `type="module"`. Prueba nueva que fija el formato; `npm run navegador` (Chromium real) pasa con el módulo.
- Se midió qué más cabe en la fase 1: `umbrales.js` y `reglas.js` los lee también el script de notificaciones en Node con `require` (no se pueden pasar a ES sin tocar ese servidor), y `salud.js`, `periodo.js`, `nu-calc.js` y `html-tag.js` dependen de globales de otros archivos (`S`, `escHtml`, `mesKey`, `fuenteDeCuenta`…), así que migran con la fase 2 (estado), no antes.

## Despliegue: reintento cuando GitHub no lista el artefacto
- `deploy-pages` falló por tercera vez con «Found 0 artifact(s)» aunque el paso anterior sí subió `dist/`: es la demora de GitHub en listar el artefacto recién subido. Ahora el job espera 20 s antes de publicar y, si falla, espera 45 s y reintenta una vez en el mismo job (no vuelve a subir nada, así que no aparece el error de artefactos duplicados). Si fallan los dos intentos, el despliegue falla como antes.

## Avisos push con el evento nativo, sin el SDK de Firebase en el Service Worker (M4)
- `sw.js` ya no hace `importScripts` de Firebase desde gstatic ni repite la config: recibe el aviso con `addEventListener('push')`, lee el JSON de FCM (`data.title/body/link/icon`; también acepta `notification`) y muestra la notificación. Si la app está abierta y visible no muestra nada, igual que antes con el SDK. Si el aviso llega sin datos o con texto plano, muestra uno genérico (el navegador exige mostrar siempre uno).
- La CSP baja `worker-src` a `'self'`. La config de Firebase queda en dos archivos (`firebase-init.js`, `notificaciones-push.js`), vigilados por `tests/paridad.test.js`. El token FCM lo sigue pidiendo la página sobre este mismo service worker.
- Sin probar en un celular real: tests con un SW simulado. Prueba pendiente: activar avisos y recibir uno con la app cerrada.

## Limpieza de comentarios y docs que contaban historia (2026-11-21)
- `index.html`: se quitaron los bloques de comentario que narraban migraciones ("migrado a…", "retirado", "fusionados") y los de código ya sacado; quedó una nota corta sobre el orden de los `<script defer>`. Los `<script>` son exactamente los mismos.
- `js/`: se quitaron los comentarios sobre `import-validado.js` y otros archivos que ya no existen (`prestado-personas.js`, `deudores-personas.js`), la historia de Lighthouse en `lazy-loader.js` (queda la regla vigente) y las fechas entre paréntesis de unos 70 comentarios. El código no cambió.
- Docs: se quitaron versiones que se desactualizan solas (`mis-finanzas-v84` en `cierre-de-periodos.md`, que además decía esquema 9: ahora 12; «SW v112», «SW v150») y la nota de archivos fusionados de `prestado.md`. La historia vive solo en este CHANGELOG y en `docs/changelog/`.

## 2026-11-21 — El PIN se llama por lo que es: candado de pantalla (H5, opción A)
- Configuración: «PIN de acceso» pasa a «Candado de pantalla» y el texto dice que sirve para que nadie curiosee si toma tu teléfono y que no cifra los datos. Al crear el PIN: «Este PIN será el candado de pantalla de la app» (antes «protegerá el acceso»). Los botones «Activar / Cambiar / Quitar PIN» no cambian.
- `docs/configuracion.md` explica qué da y qué no da el PIN. Cifrado de extremo a extremo (opción B de la revisión) queda como decisión de producto pendiente: rompería las notificaciones del servidor.

## 2026-11-21 — Despliegue: redespliegue manual (`workflow_dispatch`)
- Un despliegue falló con «Found 0 artifact(s)» (el artefacto `github-pages` no apareció a tiempo) y al pulsar «Re-run failed jobs» falló con «Multiple artifacts named "github-pages"… Artifact count is 2»: la repetición queda en la misma ejecución y sube un segundo artefacto con el mismo nombre.
- Para reintentar sin ese problema: Actions → «CI y despliegue» → Run workflow (rama main), que crea una ejecución nueva, o un commit nuevo. El job `deploy` ahora también corre con `workflow_dispatch` (sigue exigiendo rama main y que `ci` pase).

## 2026-11-21 — Pruebas en navegador real (M14): `npm run navegador`
- `scripts/pruebas-navegador.js` abre la app en un Chromium de verdad (servidor local, sin red externa, estado sintético inyectado) y comprueba: (1) axe-core sin violaciones en 12 pantallas y 56 hojas; (2) las hojas son diálogos con nombre, el foco entra y vuelve, Tab/Shift+Tab no se escapan; (3) presupuesto de rendimiento con 5 años de datos (pintar la lista < 80 ms, < 4.000 nodos, hay «Mostrar más»); (4) cero errores de página.
- Los presupuestos son holgados a propósito (atrapan volver a pintar 7.000 filas, no un 20 % de ruido); `--lento` los triplica. Comprobado que falla de verdad: sin paginación da 281 ms y 123.175 nodos; sin `role="dialog"` falla en las 56 hojas.
- Nuevas dependencias de desarrollo: `playwright` y `axe-core`. El CI instala Chromium y corre la prueba. `subir.sh` también la corre (después de los humos, solo si cambió código de la app) e instala Chromium solo la primera vez; si no puede instalarlo (sin red) avisa y la omite, porque el CI la exige igual antes de desplegar.

## 2026-11-21 — Accesibilidad (H4): hojas como diálogos, foco y teclado
- Medido con axe-core en Chromium real: 12 pantallas y 56 hojas (sin contraste de color, que se deja para la reforma de estilos). Salieron 4 problemas: botones de editar/eliminar tarjeta sin nombre, dos casillas «Es saldo inicial» sin etiqueta, el área con scroll sin acceso por teclado, y el texto de carga fuera de una región. Todos corregidos; el resultado final es 0 violaciones.
- Hojas (`navegacion.js`): cada `.sheet` se declara `role="dialog"` + `aria-modal` y toma su nombre del `.sheet-title` (o de un `aria-label` propio, p. ej. el perfil de persona). Al abrir, el foco entra en la hoja si ningún campo lo tomó; al cerrar vuelve a quien lo tenía (no a un campo de texto, para no reabrir el teclado del celular). Se hace en código una vez, no en las ~150 hojas del HTML.
- Tab no se escapa de la hoja de arriba (`eventos-base.js`), salvo con el diálogo de confirmación abierto.
- Lo clicable que no es botón (`data-action` en div/span, `.action-card`) recibe `tabindex="0"` y, si no contiene otros interactivos, `role="button"`; Enter y Espacio lo activan. Un `MutationObserver` marca también lo que pintan los módulos después. Si no tiene texto (muestras de color) se le da un `aria-label`.
- `scripts/smoke-browser.js`: FASE 6 comprueba todo esto en la página real (diálogo, nombre, foco que entra y vuelve, teclado, elementos nuevos).

## 2026-11-20 — Lista de movimientos de una cuenta: paginación «Mostrar más» (H3)
- Medido en Chromium real con 5 años de datos sintéticos (3,1 MB, ~7.400 filas en una cuenta): pintar la lista tardaba ~300 ms en un PC y creaba ~123.000 nodos (≈ 17 por fila); en un celular serían varios segundos. Para comparar: serializar todo el estado al guardar cuesta ~8 ms y armar las filas (`getMovimientosCuenta`) ~10 ms: el costo estaba en el DOM, no en los datos.
- Ahora el detalle de una cuenta pinta 100 filas y un botón «Mostrar más (N restantes)» agrega otras 100. Cualquier cambio de filtro (búsqueda, tipo, fechas, limpiar) vuelve a la primera página. Resultado en la misma medición: ~7 ms y ~1.700 nodos.
- Solo aplica al detalle de una cuenta; la vista de cajitas de Nu sigue pintando todo (su refresco de filtros no repinta, y un botón así no funcionaría).
- Tests: `tests/movimientos-paginacion.test.js` (5).

## 2026-11-20 — Limpieza: código muerto y detalles
- Se borraron 4 funciones sin ningún llamador (el análisis estático y la búsqueda en js/, tests y index.html lo confirmaron): `spotifyCobradoDePersona`, `_misDeudasPickColor`, `renderMetaProgress` y `_rachaDeficitRelevante` (la regla vive en `Reglas.rachaDeficitRelevante`; la doc de Salud financiera se ajustó).
- Se quitó el chip «Mesada» del filtro de movimientos de una cuenta: filtraba por `tipo === 'mesada'`, un tipo que ningún movimiento tiene (los de Mesada son entradas), así que nunca aparecía.
- `manifest.webmanifest`: se agregaron `id`, `lang` y `description` (el `id` fija la identidad de la PWA aunque cambie la `start_url`).
- `scripts/notificaciones/package.json`: `engines.node >= 20.19`, igual que el proyecto.

## 2026-11-20 — Validador de forma del estado y dinero a centavos
- `js/core/validar-estado.js` (`validarEstado`, módulo puro): antes de escribir en la nube comprueba que las listas sean listas y que `monto`/`saldo`/`deuda` sean números finitos. Un NaN se guardaría como `null` sin avisar. Si hay un problema grave NO se escribe (la nube conserva el último estado bueno), el estado de sincronización pasa a error y se avisa una vez; los ids repetidos solo se dejan en consola (`window._validacionEstado`).
- Puerta única de saldos: todo monto que entra a un saldo o al libro se redondea a 2 decimales (`redondearCentavos`), también el saldo resultante. Evita residuos binarios (0,1 + 0,2) que se acumulaban contra el libro. Los pesos siguen en enteros.
- Tests: `tests/validar-estado.test.js` (8) y 1 en `tests/sesion-y-despliegue.test.js`.

## 2026-11-20 — Fusión de tres vías: dos dispositivos que cambian cosas distintas ya no se pisan
- Antes: si dos dispositivos o pestañas guardaban a la vez, ganaba el último y lo del otro se descartaba (quedaba solo una copia en Respaldos).
- Ahora `js/core/fusion.js` (`fusionarEstados(base, local, remoto)`, módulo puro) une los dos cambios cuando no tocan lo mismo. La base es el último estado de la nube que el dispositivo vio (`_lastSavedPayload`; `_baseAntesDeEscribir` si dos escribieron la misma revisión). Sin marcas de borrado ni horas por registro: lo que estaba en la base y falta en un lado se borró en ese lado.
- Reglas: objetos por clave; listas con `id` por registro (alta se conserva; baja sin tocar en el otro lado se borra; baja y editado se conserva lo editado); listas sin `id` como conjuntos; el monto de una entrada del libro que crece en el sitio (intereses) suma los dos aumentos; choque real sobre el mismo valor: gana el local.
- `Libro.recalcularSaldos(estado, base)` vuelve a dejar el saldo de cada cuenta igual a la suma del libro tras fusionar (solo donde la base ya cuadraba).
- Se usa en los tres caminos: guardado con la nube más nueva (`_resolverConflicto`), actualización en tiempo real con cambios sin guardar, y dos escrituras de la misma revisión. Tras fusionar se sube lo combinado. La copia en Respaldos (`conflicto`) se sigue guardando como seguro; si no hay base o falla la fusión, vale el comportamiento anterior (se carga la nube y lo local queda como copia).
- Corrección: el nombre de la función exportada es `fusionarEstados` porque `respaldos.js` ya exporta `fusionar` (dos importaciones con el mismo nombre habrían roto el módulo en el navegador); un test lo vigila.
- Tests: `tests/fusion.test.js` (18) y 3 de dos pestañas en `tests/sesion-y-despliegue.test.js`.

## 2026-11-20 — Dos pestañas ya no divergen en silencio (sync)
- Caso real: dos pestañas guardando a la vez terminaban con datos distintos, sin aviso y ambas en «Sincronizado»; luego la pestaña vieja, al guardar, reemplazaba los datos nuevos en la nube y en las demás.
- Causa probable: si la transacción de Firestore respondía «sin conexión» (también ocurre en línea, p. ej. en una pestaña secundaria), el guardado caía a `setDoc` sin comparar la revisión. Ahora primero lee la revisión directo del servidor (`getDocFromServer`) y compara; solo si de verdad no hay red se encola.
- El guardado usa la revisión sobre la que se serializó (no la de después de esperar): si llegó una versión nueva mientras tanto, el payload viejo no se escribe encima.
- El listener detecta dos escrituras con la misma revisión y distinta hora (otro escritor), aplica la de la nube y guarda copia de lo local como respaldo `conflicto`.
- Tests: 3 nuevos en `tests/sesion-y-despliegue.test.js`. Pendiente de confirmar en navegador real (ver LEEME).

## 2026-11-20 — Copia de conflicto recuperable, análisis estático, categorías escapadas, código muerto fuera

- **Copia del conflicto de sincronización (N1):** cuando otro dispositivo guarda antes, lo local descartado ahora se guarda como respaldo tipo `conflicto` en el almacén del equipo (IndexedDB, comprimido, sin el tope de ~5 MB de `localStorage`), y aparece en Configuración, en Respaldos, desde donde se restaura. Se conservan las 5 más recientes (`LIMITES.conflictos`). Último recurso: `localStorage` comprimido (`mf_conflicto`, ya legible con `_firebaseConflictoGuardado()`, que ahora es async). Antes la copia iba SIN comprimir a `localStorage`, nada en la app la leía, y en el camino de tiempo real el aviso estaba dentro del mismo `try` que el `setItem`: si fallaba por cupo no salía ni la copia ni el aviso. Ahora el aviso dice dónde quedó la copia o, si no se pudo guardar en ningún lado, lo dice claro. Cambios en `respaldos.js`, `firebase-sync.js`, `configuracion.js`; 5 tests nuevos en `tests/respaldos.test.js`.
- **`poblarCatSelect` (N2):** las categorías (texto libre) se pintan con `html```: con comillas el `value` se cortaba y el gasto se guardaba con otra categoría sin error. `tests/poblar-cat-select.test.js`.
- **Análisis estático (H1):** `scripts/lint-globales.js` + `eslint.config.js` (`npm run lint`; lo corre `npm test` vía `tests/lint-globales.test.js`, así que lo cubren `subir.sh` y el CI). Concatena los scripts clásicos en el orden de la página y busca nombres que no existen, duplicados y similares; cuenta como definido lo que algún archivo expone con `window.X = …`.
- **Código muerto con referencias rotas (H1):** fuera el registro `Reversibles` de tipo `'mesada'` y las dos ramas `'mesada'` de `eliminarMovimiento` (ningún movimiento se guarda con ese tipo; el de Mesada es una `entrada` y su protección vive en `mesada.js`), y `setNombre` de `diferencial.js` (llamaba a una función inexistente).

## 2026-11-19 — Despliegue por GitHub Actions, sello del Service Worker en el despliegue, reglas de Firestore en el repo

- **Despliegue:** `.github/workflows/ci.yml` corre tests, los tres humos y `generar-mapa.js --check`; en push a `main`, si pasó, el job `deploy` arma `dist/` (`scripts/preparar-despliegue.js` = `npm run build`: solo `index.html`, manifest, `css/`, `js/`, `icons/` y `sw.js`) y lo publica en Pages. Con tests rojos no se publica. Requiere Settings → Pages → Source = «GitHub Actions». Reemplaza `test.yml` y `mapa-codigo.yml`.
- **Service Worker:** ya no hay `VERSION` a mano ni sello en el repo. `sw.js` queda con `BUILD = 'dev'` y `PRECACHE = []`; el despliegue los escribe en `dist/sw.js`. Caché: `mis-finanzas-v-<BUILD>`. `subir.sh` ya no sella (se quitó `npm run sellar` / `sellar:check`; se usa `npm run build`). Los tests de `sw` ejercitan el `sw.js` ya construido.
- **`uid()`:** garantiza ids distintos dentro del mismo milisegundo (el sufijo avanza desde un punto al azar); mismo formato de 11 caracteres, que lee `diaCreacionMovimiento`. `tests/ids.test.js`.
- **Reglas de Firestore:** `firestore.rules` + `firebase.json` (forma de cada documento y tope de payload; acceso = solo el dueño). Despliegue manual: `npx firebase-tools deploy --only firestore:rules`. Sin probar en emulador.
- **Proceso:** `.nvmrc` (22), `engines` `>=20.19`, `subir.sh` con `npm ci`, lockfile para `scripts/notificaciones` y `npm ci` en su workflow.

## Mesada: aviso del mes, X y «Cancelar» en las hojas, confirmar al borrar (2026-11-19)

Prototipos: `MesadaRegistrar`, `MesadaRegistrarParcial`, `MesadaMesPagado` y `MovilMesadaRegistrar` (`mesada_ac27e3.zip`). Donde el prototipo y la app difieren se dejó la app, salvo lo de esta lista.

- **Aviso «Cubre …»** (hoja «Registrar pago»): ya no aparecía cuando la fecha cae en el mes que se paga (`mesadaAvisoMesPago` devuelve `''` en ese caso; es lo que cubren los tests); solo salía cuando los meses difieren, que es lo que se pidió. Lo que confundía era el texto: decía «este mes» (¿cuál?) y «el mes en que te la pagan». Ahora: «Corresponde a Feb 2026, pero se cuenta como ingreso de Nov 2026, el mes de la fecha de pago.» (siempre con el nombre del mes).
- **X y «Cancelar»** (convención en `docs/guia-estilo-sheets.md` §2 ter; hoy solo las hojas de Mesada): formularios: celular igual que antes; PC con X arriba a la derecha y «Cancelar» junto a «Guardar», sin ocupar todo el ancho (`.sheet-x`, `.sheet-acciones`). Detalle de un mes (solo informa): celular «Cerrar» en vez de «Cancelar»; PC sin botón de abajo, se cierra con X, Esc o tocando fuera. **Esc** es nuevo (`js/core/eventos-base.js`): cierra la hoja de arriba si trae X y no actúa con un diálogo abierto. Tocar fuera ya cerraba.
- **Borrar este registro** pide confirmación («Borrar registro», con el padre y el mes, y avisa si se resta de una cuenta o encargo). Si el pago es «viejo», la confirmación de antigüedad ya cuenta y no se pregunta dos veces. Test nuevo: si se rechaza, no se borra.
- **Detalle de un mes:** las líneas entre filas (Monto / Fecha / Destino) ahora son un gris un poco más oscuro que el fondo del bloque (`var(--bg2)` sobre `var(--bg3)`); antes eran casi del mismo tono (`var(--border)`) y no se veían. Con `var(--bg)` quedaban demasiado negras y se descartó.
- **Caja «Te está debiendo …»:** borde y esquinas como el prototipo (radio 12, relleno 12 × 14) y la casilla con borde ámbar (antes la casilla nativa gris): casilla propia de 18 px, ámbar al marcarla, con la palanca de foco visible.
- **Sin barra de arrastre en PC** (todas las hojas, no solo las de Mesada): `.sheet-handle` se oculta a partir de 900 px y la hoja gana 22 px de relleno arriba. La barra es para arrastrar con el dedo; en PC la hoja es un modal centrado que se cierra con X, Esc, tocando fuera o «Cancelar».
- **Pruebas:** `tests/mesada.test.js` (textos del aviso, borrar con confirmación aceptada y rechazada).
- **Sin ver en navegador real.** Revisar: X de las tres hojas a 1366 px, «Cancelar | Guardar» en fila, «Cerrar» en celular, Esc, líneas del detalle y casilla ámbar.
- **Pendiente de decidir:** el módulo de ingresos fijos (`cobros.js`) tiene un aviso con el mismo texto viejo («Cubre … pero cuenta como ingreso de este mes»). No se tocó por no ser de Mesada.

## Mesada: meses en 4 columnas y resumen de la tarjeta más corto (2026-11-19)

Según el prototipo nuevo (`mesada_1.zip`: `Mesada.dc.html` y `MovilMesada.dc.html`):

- **Meses en 4 columnas** (12 meses = 3 filas, sin hueco), en PC y celular. Celular: hueco de 7 px y casilla de 56 px de alto; PC: hueco de 8 px y 62 px. El texto bajo el mes no se corta ni desborda la casilla (puntos suspensivos), porque en pantallas angostas «debe $75.000» ya no cabía entero.
- **Resumen bajo el nombre:** queda solo «$1.410.000 recibidos (10/12)». Se quitaron « · $75.000 pendiente» y « · 1 sin pagar»: lo pendiente ya está en el cuadro «Pendiente» y cada casilla dice «debe …» o «sin pagar».
- **Cabecera de la tarjeta:** en celular el avatar y el texto se alinean arriba y hay 14 px antes de los meses; en PC siguen centrados. «Cuota 2026» sigue encima del campo (el prototipo nuevo también lo pone así); campo de 92 px.

## Menú lateral: icono de Spotify (2026-11-19)

El icono de Spotify del menú lateral (`#lateral-spotify`) pasó de la nota musical al logo de Spotify, **de contorno, sin relleno**, igual que los demás iconos del menú: círculo de radio 10 y tres ondas, viewBox 24, `stroke="currentColor"`, `stroke-width="1.7"`, extremos redondeados (los atributos los hereda del `<svg>`, como los otros). Se descartaron dos intentos: el SVG de icons8 (anillo fino y ondas pequeñas, borroso a 17 px) y un disco sólido con las ondas recortadas (se veía bien pero pesaba más que los iconos de línea). Con tres ondas dentro de un círculo de 17 px, a 1× las ondas se juntan un poco; a 2× (pantallas retina) se ven separadas. El menú lateral muestra los iconos a 17 × 17 px (`.menu-lateral-icono`, `css/pc.css`). Solo cambia el menú lateral de PC; el botón «Más» del celular tiene su propio icono de Spotify (20 × 20, viewBox 64) y no se tocó. Para volver a la nota musical: `<path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />`.

## Versión PC y celular, parte 20: Mesada como el prototipo (2026-11-19, SW v159)

Prototipos de referencia: `Mesada.dc.html` (PC), `MesadaMesPendiente.dc.html` (detalle de un mes) y `MovilMesada.dc.html` (celular). Los años, montos y nombres del prototipo son de ejemplo; la app usa los suyos.

- **Celular:** arriba, el título «Mesada de papás» (22 px) con el selector de año (‹ 2026 ›) en la misma fila, como `MovilMesada` (antes: un título pequeño en mayúsculas y una fila de flechas de 48 px aparte). Resumen con tinte (los valores también van en su color: verde, azul y ámbar): «Recibido este año» (verde) y «Meses pagados» (azul) lado a lado, y debajo «Pendiente» (ámbar, con etiqueta y el texto «Papá te debe …»). Tarjetas de Papá y Mamá apiladas: avatar redondo de 38 px, nombre, resumen, «CUOTA 2026» **encima del campo** de la cuota a la derecha (como en la versión anterior de la app; el prototipo la pone en línea, pero se prefirió conservarlo) y los meses en **3 columnas con el monto debajo** (antes eran puntos de 6 columnas sin monto; el monto, «debe …» y «sin pagar» solo se veían en PC).
- **PC:** el título (ya estaba) y ahora **la tira de años van en la cabecera**, junto al buscador, y la tira solo se ve con Mesada abierta (`.app:has(#screen-mesada.active)`, sin JS). La cuota sigue con «Cuota 2026» encima del campo, a la derecha del nombre; las cajas de Papá y Mamá tienen el relleno del prototipo (18 × 20) y los tres cuadros de resumen llevan los mismos tintes. Entre 900 y 1279 px la tira es más compacta y el buscador se angosta mientras Mesada está abierta, para que la cabecera no se desborde.
- **Detalle de un mes** (hoja `sheet-mesada-det`, PC y celular): los datos (monto, fecha, destino) van en un bloque con divisores entre filas; «Cuota esperada / Pendiente / Registrar pago de lo pendiente» en una caja ámbar con borde completo (antes, borde izquierdo grueso); botones de 44 px.
- **HTML/JS:** `#ms-pendiente-banner` deja de ser una `attn-card` (esa clase fuerza fondo y borde con `!important` y no se podía teñir como el prototipo): ahora es `.mesada-pendiente` con la etiqueta «Pendiente» y el texto en `#ms-pendiente-texto` (lo pinta `renderMesada`). `#anio-tira` pasó del `<div id="mesadaSection">` a la cabecera. El test «pantalla principal» lee el texto de `#ms-pendiente-texto`.
- **CSS:** la regla base de `.mes-dot` estaba duplicada en tres sitios (la última pisaba a las otras con `aspect-ratio:1`, 10 px y `min-height:36px`); queda una sola. Las cuadrículas, avatares y tintes usan `color-mix` con las variables de `:root` (se fueron 2 colores hex). Se quitaron `.ms-sec-top`, `.ms-mb9`, `.ms-mb10` y `.ms-banner`; las clases nuevas llevan prefijo `mesada-` (no `ms-`, que el trinquete cuenta como abreviatura). Trinquete actualizado (`node scripts/convenciones-css.js --actualizar`).
- **Se quitó una regla que no hacía nada:** en 900–1279 px había `#mesadaSection > .card:not(.ms-banner){grid-column:span 5}` con el comentario «Papá y Mamá una debajo de la otra»; span 5 de 10 columnas es lo mismo que en PC completo, así que siempre se vieron lado a lado. Se dejó el comportamiento real (lado a lado) y se corrigió `docs/version-pc.md`.
- **Se conserva** «Vincular persona» / «Quitar» (el prototipo no los muestra): quedan como enlace discreto bajo el resumen de cada padre.
- **Sin ver en navegador real** (jsdom no dibuja). Revisar a mano a 1366×768, 1100, 800, 430 y 360 px: tarjetas con cuota en línea (PC), casillas de 3 columnas en celular, tinte del resumen, cabecera a 900 px, hoja de detalle de un mes pendiente.
- **Pruebas:** `tests/mesada.test.js` (el banner se lee en `#ms-pendiente-texto`); trinquete de CSS actualizado. `sw.js` sin tocar: al desplegar, `bash subir.sh` sube `VERSION` y lo sella.

## Mesada: vínculo opcional con una persona (2026-11-19, SW v158)

- Papá y Mamá siguen siendo dos casillas fijas, pero cada una tiene un botón «Vincular persona» (y «Quitar»). Si se usa, guarda `S.mesadas.papa|mama.personaId` y la persona muestra «Mesada · Papá/Mamá» en su perfil (relación `mesada`, `unica`), no se puede eliminar y la misma persona no puede ser papá y mamá a la vez. Quien no usa la mesada no tiene que crear nada.

## Diferencial: el margen se lo lleva una persona (2026-11-19, SW v157)

- Cada parte del reparto del diferencial guarda `personaId` en vez de un nombre escrito a mano. En el formulario, la casilla de texto pasó a un botón «Elegir persona» que abre el selector compartido; cada parte con plata debe tener persona («Elige a quién se lleva cada parte»).
- El historial, el detalle del movimiento y los textos de intercambio leen `Personas.nombre(personaId)`: si renombrás a la persona, cambia en todas partes.
- Nueva relación `margenes` en el núcleo: el perfil de la persona muestra «Margen $X», no se puede eliminar (se archiva) y `Personas.verificar` revisa I1/I2 también ahí. No entra en la posición neta.
- La mesada no cambia: sus padres son categorías fijas.

## Wrapped: Spotify mostraba «undefined personas» (2026-11-19, SW v156)

- Al renombrar `personas` → `integrantes` en la fase 3, `_wrappedSuscripciones` siguió devolviendo `{ personas }` mientras el texto leía `.integrantes`: la tarjeta de suscripciones decía «entre undefined personas». Ahora devuelve `integrantes`. Prueba de guarda en `personas-core.test.js`.

## Personas: se quita «Fusionar» (2026-11-19, SW v155)

- Se eliminó la opción «Fusionar con otra persona…» (`Personas.fusionar`, `puedeFusionar`, `alFusionar` de cada relación, `_unirDeudas`, `_repuntarIds`, `_prestadoSoltarSeleccion` y sus pruebas). Nació de pensar que los módulos creaban personas duplicadas, algo que ya no ocurre: toda persona se crea con «Nueva persona» y los módulos solo la eligen. Un duplicado hoy sería un error del usuario, que lo resuelve con Eliminar (si no tiene relaciones) o Archivar.
- Se mantienen Archivar, Restaurar y Eliminar solo sin relaciones.

## Personas: texto del estado vacío (2026-11-19, SW v154)

- El estado vacío de Personas decía que las personas «se crean automáticamente cuando agregas un deudor o encargo». Era del modelo viejo: hoy toda persona se crea con «Nueva persona» (en Personas o desde el selector) y los módulos solo la eligen. Ahora el texto lo explica así.

## Personas: alias y notas, fase 5 (2026-11-18, SW v153)

- **`alias` y `notas` ya se escriben:** la hoja «Editar persona» tiene los campos «Apodo o alias» y «Notas» (opcionales; vacío los quita) y `Personas.editar` los acepta. El perfil los muestra arriba, el selector de personas también busca por alias y la búsqueda global ya los leía. Sirven para distinguir homónimos.
- **Decisión:** las partes del diferencial y los padres de la Mesada se quedan como texto libre (la recomendación del plan): no son personas a las que se les presta ni deben plata, y obligar a crear una persona por cada invitado de un gasto compartido añade más fricción que valor. Si algún día se quiere, `Personas.registrarRelacion` ya permite añadirlos sin tocar el núcleo.

## Personas: ciclo de vida, fase 4 (2026-11-18, SW v152)

- **Archivar y restaurar personas** (`Personas.archivar/restaurar`, campo `archivada`). Una archivada no sale en la lista (hay un enlace «Ver archivadas (n)»), ni en los selectores, ni en la búsqueda global; sus préstamos, encargos y movimientos no cambian. Su nombre se puede reutilizar (I3 pasa a valer solo entre las no archivadas) y restaurar avisa si otra persona lo tomó.
- **Eliminar solo sin relaciones** (`Personas.eliminar`, invariante I5): con préstamos, encargos o Spotify (aunque estén en cero) se rechaza con `tiene-relaciones` y el botón ni aparece; con historial se archiva.
- **Fusionar personas** (`Personas.fusionar/puedeFusionar`): lo del origen pasa al destino y el origen desaparece; queda el nombre y el color del destino. Cada relación declara qué hacer si las dos personas ya la tienen (`alFusionar`): dos «me deben» o dos «yo debo» se **unen** (suman movimientos y grupos y todas las referencias a la deuda que desaparece —`deudorId`, `_deudorId`, `miDeudaId`, `_deudaId`, destinos de Plata comprometida, compras de tarjeta— pasan a la que queda; el total pendiente no cambia); dos integrantes de Spotify **bloquean** la fusión antes de tocar nada. Un módulo nuevo sin `alFusionar` también bloquea.
- **Pantalla Personas:** el final del perfil trae Fusionar con otra persona…, Archivar/Restaurar y Eliminar (solo sin relaciones), cada uno con su confirmación. `prestado.js` suelta la deuda abierta tras una fusión (`_prestadoSoltarSeleccion`).
- **Dos lectores que se me escaparon en la fase 3** (`tarjetas-credito.js` y `encargos.js` leían `(Deudas.porId(...)||{}).nombre`, que ya no existe y mostraba vacío): corregidos, y un test nuevo busca ese patrón en `js/core` y `js/modules` para que no vuelva.
- **Pruebas:** `personas-core.test.js` cubre archivar/restaurar/eliminar, fusión (reasignar, unir deudas con sus referencias y total intacto, bloqueo por Spotify, destino archivado, un módulo nuevo con `alFusionar`) y los botones del perfil. Con el CSS real en el proyecto pasa la suite completa.

## Personas: una sola fuente de nombre y color, fase 3 (2026-11-18, SW v151)

- **Los módulos ya no guardan `nombre` ni `color` de la persona.** `S.deudores`, `S.misDeudas`, `S.encargos` y `S.spotify.integrantes` guardan solo `personaId`; todo lo que se muestra sale de `Personas.nombre(id)` / `Personas.color(id)` (Préstamos, Encargos, Spotify, Inicio, Cuentas, Alcancía, Actividad reciente, Mesada, Plata comprometida, Wrapped y búsqueda global). Renombrar a alguien cambia todos los módulos sin código de sincronización.
- **Editar el nombre desde Préstamos/Yo debo o desde un encargo** pasa por `Personas.editar` (rechaza el nombre de otra persona antes de tocar nada) en vez de escribir en el registro y en la persona.
- **Desaparecen los resolvedores duplicados:** `spotifyNombreDe`, `_wrappedNombrePersona`, `getPersona`, `getPersonaNombre`, `getPersonaColor`. `reglas.js` conserva `nombrePersona(S, id)`, función pura sobre `S`, porque también corre en Node (notificaciones push) sin el núcleo de la app. `getPersonaDatos` pasó a ser `_datosPersona`, ayudante local de `personas.js`.
- **Ramas «sin personaId» eliminadas:** auto-vincular deudas al abrir el perfil o editar, chip «Ver perfil» condicional, aviso «encargo sin persona», agrupación del Wrapped por nombre crudo y emparejamiento legado por nombre del historial de Spotify (ahora solo `spotifyId`). Agregar un integrante de Spotify exige elegir o crear una persona.
- **Renombres:** `S.spotify.personas` → `S.spotify.integrantes` (evita confundirlo con `S.personas`); en Plata comprometida, `destino.personaId` → `destino.deudorId` (guardaba el id de un deudor, no de una persona).
- **Invariante I2 definitiva:** `Personas.verificar` reporta `copia-guardada` si un registro de una relación vuelve a guardar `nombre` o `color`. Se quitó la bandera `copia` del registro de relaciones. El `nombre` de `spotify.historial` sigue siendo una foto del momento, a propósito.
- **Pruebas:** fixtures (`datos-sinteticos.js`, `finanzas.test.js`, `mesada.test.js`, `personas-core.test.js`) y `scripts/smoke-browser.js` ahora siembran personas en vez de copias; el test de renombrado comprueba que ningún registro guarda copia.

## Personas: núcleo único, fases 1 y 2 (2026-11-18, SW v150)

Fases 1 y 2 del plan [`personas-modelo-unico.md`](personas-modelo-unico.md) (queda ahí lo pendiente). **Sin migración de datos** (esquema sigue en 12): la app no tiene datos que conservar.

- **`Personas` en el núcleo** (`js/core/personas-core.js`, carga justo después de `estado.js`): lectura (`obtener`, `nombre`, `color`, `lista`, `buscarPorNombre`), `crear` sin duplicados, `editar` que deja iguales las copias de nombre y color, `verificar` (invariantes I1–I4) y `huerfanos`. Las cuatro relaciones (me deben, encargos, Spotify, yo debo) se declaran ahí con `registrarRelacion`, con su colección, si es única por persona, su `saldo`, su `resumen` y su `pantalla`. Está en el núcleo y no en el módulo lazy para que lista, perfil e integridad funcionen aunque el módulo no haya cargado. Un módulo puede volver a registrar su `id` y se mezcla con lo declarado.
- **`Personas.relaciones(id)`, `registros(id, relación)` y `posicionNeta(id)`.** La posición neta es *me debe − le debo*; el saldo de un encargo **no** entra (es plata suya que solo administras, mismo criterio de Préstamos e Inicio que ya documentaba la lista).
- **`encargoSaldo`, `encargoComprometido` y `encargoLibre`** pasan de `encargos.js` (lazy) a `calc-helpers.js` (núcleo): Personas calculaba el saldo de los encargos sin guard desde un módulo que podía no haber cargado.
- **La lista de Personas ya no omite gente.** Antes no listaba encargos ni integrantes de Spotify sin `personaId`, ni deudores cuyo `personaId` apuntaba a una persona borrada, y mostraba aparte los deudores «sin perfil». Ahora hay una fila por persona, y su texto (celular y PC), sus etiquetas y su saldo neto salen de las relaciones. Se borraron los dos bloques «sin perfil» y la acción `prestado-personas:abrirPerfilMiDeuda`, que solo usaban ellos. Una persona solo en Spotify ahora dice «Spotify» en celular en vez de «Sin actividad».
- **El perfil recorre las relaciones** (`_PERFIL_SECCIONES`): una sección por relación viva; una relación nueva sin sección propia sale con `_perfilSeccionGenerica` (etiqueta, registros, saldo y «ver módulo») sin tocar `personas.js`. Si la persona tiene más de una relación con saldo (por ejemplo «me deben» y «yo debo»), arriba aparece su **saldo neto**, que antes no se veía en ningún lado.
- **Spotify en el perfil** cuenta los cobros por `spotifyId` (el nombre solo para historial sin ese campo); antes comparaba por nombre y un renombre dejaba el total en cero.
- **Búsqueda global: una entrada por persona**, con sus relaciones («Préstamo · Encargo · Spotify · Le debo») y abre su perfil. Se quitaron las entradas por nombre de Préstamos, Yo debo y Spotify (eran el nombre copiado de la persona). Los movimientos y notas se siguen encontrando; el encargo se busca por su nota. De paso, la búsqueda de encargos mostraba siempre $0 (leía un campo `saldo` que no existe): ahora usa `encargoSaldo`.
- **Nombres repetidos.** «Nueva persona» ya no crea otra con el mismo nombre (desde un selector usa la existente, con aviso; desde la lista avisa) y «Editar persona» rechaza el nombre de otra persona.
- **Editar una persona** ya no recorre cuatro colecciones a mano: `Personas.editar` lo hace sobre las relaciones declaradas, así que un módulo nuevo no puede quedar desincronizado por olvido. Se quitó también la sincronización de color de «yo debo» que hacía `load()`.
- **`save()`** avisa una vez por sesión en consola si `Personas.verificar()` encuentra violaciones (`window._personasViolaciones`).
- **Pruebas:** `tests/personas-core.test.js` (lectura, crear, editar, cada invariante, relaciones nuevas y mezcla de registros, posición neta, lista, perfil, sección genérica, búsqueda y cableado). `tests/support/nucleo-estado.js` incluye el archivo nuevo en el orden de carga.
- **Pendiente de despliegue:** `BUILD` de `sw.js` no se pudo resellar (el adjunto no traía `css/` ni `icons/`); `PRECACHE` ya incluye el archivo nuevo y `VERSION` subió a v150. Correr `npm run sellar` antes de publicar. Tampoco se miró en el navegador con CSS reales (en especial el bloque «Saldo neto» del perfil, que reutiliza clases existentes).

---

## Correcciones de la revisión con escenarios de prueba (2026-11-15, SW v136)

- **Origen.** Se importaron 68 respaldos de prueba que dejan Inicio y Análisis en cada estado posible, se comprobó cada uno contra la app real (Chromium sin Firebase) y salieron tres problemas reales y uno de despliegue. Los escenarios y su generador viven fuera del repo (`escenarios-inicio.zip`); la lista completa de posibles mejoras que dejó la revisión está en `MEJORAS-APP.md`.
- **Aviso falso «Otro dispositivo guardó antes que tú» tras importar o restaurar.** *Causa (probable, sin confirmar en la app real):* `_reemplazarDatos` guarda y recarga; en esa recarga el `beforeunload` de la página vieja escribía `rev: _revNube + 1` con `setDoc` sin actualizar `_revNube`, y el guardado de arranque de la página nueva (`_checkCierreMes` marca el mes visto y guarda) chocaba con esa escritura: un conflicto contra sí misma, sin ningún otro dispositivo. *Arreglo:* `configuracion.js` marca `window._recargandoPorImport = true` y `_locallyModified = false` cuando el guardado forzado se confirmó; `utilidades-ui.js` sale del `beforeunload` si esa marca está puesta. Si el aviso persiste, mirar `window._revNube` y `localStorage.mf_conflicto` antes de seguir.
- **«¿Y si…?» (Análisis) no mostraba el punto de partida.** Con «gastara −20%» decía «Balance mensual típico: +$100.000 (+$600.000 frente a hoy)» sin decir cuál era el balance de hoy (−$500.000), y parecía que hoy fuera más alto que el simulado. Los números eran correctos; el texto no. Ahora, con algún deslizador movido, muestra el antes y el después («hoy −$500.000 → +$100.000 (+$600.000 al mes)» y «reservas: hoy 2,3 → 2,9 meses»); con todos en 0 solo dice la situación de hoy. Solo cambia `renderSimulador` (`analisis.js`); `Salud.simular` no se tocó. Que «frente a hoy» salga siempre a favor es correcto: los deslizadores solo permiten gastar menos, ingresar más o pagar deuda.
- **`sellar-sw.js` ignora los `.zip`.** Un `js/js.zip` dentro de `js/` (armado para compartir el código) entró al `PRECACHE`, dio 404 en GitHub Pages y, por ser el precaché atómico (`cache.addAll`), la versión nueva del Service Worker no se instalaba y nadie recibía «Actualizar». Ahora cualquier `*.zip` queda fuera de la lista y de la huella (con o sin zip el `BUILD` es el mismo).
- **Se corrigieron los datos de prueba, no la app:** en «¿Por qué cambió tu patrimonio?» salía «subió $0 … quedan $1.000.000 sin explicar» porque el historial de patrimonio sintético no coincidía con los ingresos y gastos del mismo escenario; la tarjeta hacía lo correcto (avisar de datos que no cuadran). Los escenarios ahora traen historial coherente y movimientos en el mes en curso.
- **Pendiente, anotado en `MEJORAS-APP.md` (no es bug de datos):** «subió $0» debería decir «se mantuvo» (`renderConciliacion`); «Comparación con el mes anterior» compara un mes en curso vacío contra un mes completo («100% menos por ahora»); Salud no lee los cierres mensuales (puede decir «Excelente» junto a «3 meses bajando»); el umbral de «sin explicar» ($30.000) no escala con el patrimonio.
- **Al desplegar:** subir `VERSION` a `mis-finanzas-v136`, correr `node scripts/sellar-sw.js` (cambian `analisis.js`, `configuracion.js` y `utilidades-ui.js`, así que el `BUILD` cambia) y `npm test`. Probar a mano: importar un respaldo y comprobar que tras recargar no sale el aviso de conflicto; Análisis → «¿Y si…?» moviendo «Gastara menos».

## Quitado el «Plan de salida de deudas» de Inicio (2026-11-17, SW v149)

Pedido de Sebas. Se eliminó la tarjeta y todo lo que solo existía para ella:

- **Inicio:** `<div id="plan-deudas-card">` (index.html), `renderPlanDeudas`, `planDeudasDatos`, `_balancePromedioReciente`, su `Refresh.registrar('inicio-plan-deudas')` y la acción `inicio:planEstrategia` (inicio.js); el id en la columna principal de `disposicion-pc.js` y sus reglas en `pc.css`; todas las clases `.inicio-plan*` de `styles.css`.
- **Estado y umbrales:** `S.planDeudasEstrategia` (también su clasificación en `cierre.js`) y `UMBRALES.deudas.metaMeses`.
- **Cálculo:** de `plan-deudas.js` salen `ordenar`, `construir`, `pagarConviene` y `pagoPosible`; también `mejorTasaAhorro()` de `nu-calc.js`, que solo usaba la tarjeta (comparar lo que rinde la cajita con lo que cuesta la deuda).
- **Pruebas:** se borran las pruebas de esas funciones y de la tarjeta (finanzas.test.js) y las dos aserciones de `mejorTasaAhorro` (cuentas.test.js).
- **Se conserva lo que se usa en otras partes:** `_deudasPropias` (inicio.js) y `PlanDeudas.tasaMensual` / `costoMensual` (`plan-deudas.js`), que Análisis usa para `m.costoDeuda` y de ahí Salud (ahorro de intereses); la tasa E.A. de tarjetas, personas y cuentas de ahorro; `calcLiquidez` y `Periodo.gastoPromedioPrevio`. El archivo y el global siguen llamándose `plan-deudas.js` / `PlanDeudas`.
- Documentación actualizada (version-pc.md, CONTINUAR.md, salud-financiera.md, analisis-financiero.md, tests/README.md). Las entradas históricas del CHANGELOG no se tocan.
- Al desplegar: `bash subir.sh`. Los datos guardados que traigan `planDeudasEstrategia` simplemente la ignoran.

## Versión PC, parte 19: años de Mesada y «Registrar gasto» fijo en Gastos (2026-11-17, SW v148)

- **Mesada:** el selector de año ‹ 2026 › (botones de 48 px) se reemplaza en PC por la tira de los 5 años del prototipo (`#anio-tira`, la pinta `renderMesada`; el año elegido resaltado en acento; tocar uno llama a `cambiarAnio` con la diferencia). Son los mismos 5 años que permite `cambiarAnio` (actual ±2). En celular sigue el selector de siempre.
- **Gastos:** el botón «Registrar gasto» (`#btn-gasto-var-arriba`, abre `abrirNuevoGastoVar`) va ahora en la misma fila que el filtro de meses (`.gastos-filtros`) y esa fila queda fija arriba de la lista (sticky): ya no hay que bajar hasta el final para registrar un gasto. En PC se esconde el botón de abajo. En celular todo igual.
- **Smoke:** FASE 5 comprueba la tira de años y el botón de arriba.

## Versión PC, parte 18: Mesada, Gastos y scroll por dentro (2026-11-17, SW v147)

Según el prototipo (copia subida como `…Prototipo_45daba.html`). Corrige la parte 17.

- **Scroll por dentro (como el prototipo):** las pantallas de columnas ya no crecen: ocupan exactamente el alto de la ventana (`height:100%`, antes `min-height:100%`) y cada caja hace scroll por su cuenta, con la barra oculta (Gastos, Prestado, Personas, Spotify, Encargos, Alcancía, Cuentas, Tarjetas; ver el bloque «scroll interno» de `pc.css`). Entre 900 y 1279 px, donde las columnas se apilan (Gastos, Spotify, Alcancía, Cuentas), la página vuelve a fluir y a hacer scroll.
- **Gastos:** el resumen (3 tarjetas) queda solo sobre la columna de variables, el riel de fijos mensuales ocupa toda la altura a su lado (también arriba, junto al resumen), y la lista de variables y los fijos hacen scroll dentro de su caja.
- **Mesada:** las cajas de Papá y Mamá vuelven a ser del alto de su contenido (en el prototipo no se estiran); resumen en una fila (con pendiente: tres cuadros; sin pendiente: dos mitades; `data-pendiente` de `#mesadaSection` lo pone `mesada.js`), Papá | Mamá lado a lado, meses en 3 columnas. Celular sin cambios.

## Versión PC, parte 17: menú sin scroll, Prestado en una caja, Mesada, Tarjetas, cajas a todo el alto y perfil de persona como pantalla (2026-11-17, SW v146)

Según el prototipo (copia subida como `…Prototipo_9e3bfe.html`).

- **Menú lateral sin scroll:** `.menu-lateral-nav` ya no hace scroll; ítems y títulos de grupo más compactos para que quepa en 768 px de alto.
- **Prestado (HTML reorganizado):** nuevo `#prestamos-columna` envuelve las pestañas y las dos listas (`deudoresView`, `misDeudasView`); los detalles (`deudorDetalle`, `miDeudaDetalle`) quedan después, fuera de la columna. En PC la columna es UNA caja (400 px; 320 entre 900 y 1279) con las pestañas Me deben / Yo debo adentro (mitades iguales, ya no se salen ni se estiran), el título de la lista a la izquierda y el botón de agregar a la derecha, y el detalle al lado. En celular el envoltorio no tiene estilos: todo igual.
- **Cajas a todo el alto:** en PC las pantallas con columnas (Prestado, Personas, Gastos, Cuentas, Spotify, Encargos, Alcancía, Mesada, Tarjetas) ocupan el alto de la ventana y las cajas llegan hasta abajo aunque tengan poco contenido (`min-height:100%` + `align-items:stretch`). Gastos pasa de flex a cuadrícula (variables | fijos).
- **Mesada:** año arriba a la izquierda, fila de resumen (recibido, meses pagados y pendiente si hay) y Papá | Mamá a todo el alto con los meses en cuadrícula de 3 columnas; cada casilla lleva una segunda línea (monto, «debe $X» o «sin pagar», clase `mesada-mes-detalle`, solo PC). Corrige el reparto anterior, que dejaba a Mamá a todo el ancho.
- **Tarjetas de crédito:** resumen arriba (Deuda total en TC y Cupo total con «N tarjetas»; nueva tarjeta `tc-cupo-card`) y debajo la lista de tarjetas (420 px) | panel «Compras y pagos · {tarjeta}» (`#tc-detalle`). La primera tarjeta queda elegida; tocarla (o «Ver») cambia el panel; `abrirDetalleTCSheet` pinta en el panel en PC y abre la hoja en celular. El panel reutiliza el contenido de la hoja (filas de la app): no se copiaron los chips Todo / Compras / Pagos ni la tabla del prototipo.
- **Perfil de persona en celular = pantalla** (antes hoja): se usa la misma ficha (`personas-ficha`) a pantalla completa con el botón «Personas» para volver (`personas:cerrarFicha`); la lista y el botón de Configuración se esconden mientras tanto. La hoja `sheet-perfil-persona` ya no se abre (queda inyectada sin uso: borrar en una limpieza).
- **Smoke:** FASE 5 comprueba la ficha en celular y el panel de Tarjetas en PC.

## Versión PC, parte 16: botones de Personas (2026-11-17, SW v145)

- «Nueva persona» toma el estilo del prototipo (clase `personas-boton-nueva`, reemplaza `ix-button-155`): caja neutra de borde fino; en PC, transparente con borde de 1,5 px.
- Celular: botón «Configuración» arriba de Personas (acción `personas:volverConfiguracion` → `showScreen('config')`; oculto en PC, que tiene el menú lateral).

## Versión PC, parte 15: Personas con una persona abierta (2026-11-17, SW v145)

- Según el prototipo actualizado (copia subida como `…Prototipo_1.html`): al abrir una persona el resumen y las tarjetas ya no desaparecen; quedan en la columna izquierda (resumen arriba, tarjetas en 2 columnas) y la ficha a la derecha, a toda la altura. Solo el estado sin personas oculta el resumen. Reemplaza lo dicho en la parte 13 («el resumen se oculta»).

## Versión PC, parte 14: pestañas de Prestado dentro de la caja, marca del menú y título por sección (2026-11-17, SW v145)

- **Prestado:** las pestañas Me deben / Yo debo pasan a ser la parte de arriba de la caja de la lista (mismo fondo y borde, como el prototipo) y tienen medida fija (136 px mínimo, alineadas a la izquierda): ya no se estiran. La columna de la lista conserva siempre su medida (400 px; 320 entre 900 y 1279), así que al pasar a una pestaña sin personas nada se mueve; antes colapsaba a una columna.
- **Menú lateral:** arriba, logo (cartera) y «Mis finanzas» (`menu-lateral-marca`); entre 900 y 1279 px solo el logo.
- **Cabecera:** en PC el título es el de la sección (`#hSeccion`, lo pone `titularSeccion` de `disposicion-pc.js` con `Ui.pantalla('*')`, tomando el `title` del ítem del menú; Wrapped = «Tu resumen»); en celular sigue «Mis finanzas» (`encabezado-app` / `encabezado-seccion`). La fecha de abajo no cambia.
- Smoke FASE 5: comprueba el título de la cabecera al cambiar de pantalla.

## Versión PC, parte 13: Personas como el prototipo y Prestado con pestañas (2026-11-17, SW v145)

- **Personas (excepción pedida por Sebas: aquí se hace como el prototipo, no solo se acomoda).** En PC (≥900 px) al abrir no hay nadie elegido: resumen arriba y una cuadrícula de tarjetas, una caja por persona (avatar, nombre, línea de relación, «Saldo neto» y etiquetas Préstamo / Encargo / Spotify / Le debo). Al tocar una tarjeta se abre su ficha a la derecha (440 px; 360 px entre 900 y 1279) y el resumen se oculta; volver a tocar la misma persona, o salir de la pantalla, cierra la ficha. Los bloques de la ficha (Préstamos, Encargos, Spotify, Le debo) pasan al tono neutro (`--bg3`) con título sin color. Sin personas solo se ve el estado vacío en caja. «Personas · N» y «Nueva persona» (el « persona» solo se ve en PC).
- **Saldo neto = préstamos − Yo debo.** El prototipo sumaba también los encargos; no se hizo: en la app el saldo de un encargo es plata ajena que solo administras (docs/encargos.md), y «Me deben» de Inicio y Prestado no lo cuenta. Rojo con «−» si yo debo, «Al día» si es 0. Las personas sin perfil vinculado (deudores / Yo debo sueltos) llevan la misma tarjeta.
- **Estructura:** `_renderListaPersonas` agrega por fila `personas-sub-pc` (relación), `personas-pie` (saldo neto y etiquetas), ocultos en celular (`styles.css`); `_sincronizarFichaPersonas` ya no abre la primera persona; nuevos `_cerrarFichaPersonas` y `_alternarPerfilPersona` (acción `personas:abrirPerfil`); `Ui.pantalla('*')` cierra la ficha al salir. `data-lista-vacia` de la pantalla oculta el resumen sin personas.
- **Prestado con pestañas en PC.** Resumen arriba; debajo, la lista de la pestaña activa (Me deben · N / Yo debo · N, 400 px; 320 entre 900 y 1279) y el detalle de la persona en el ancho restante. Ya no se ven las dos listas a la vez. `_mostrarPanelPrestamos` deriva la pestaña del panel (`data-tab-prestamos` de la pantalla) y repinta los botones, así abrir a alguien de Yo debo desde otro módulo cambia de pestaña. `cambiarTabPrestamos` abre en PC la primera persona de esa pestaña (`_abrirPersonaPorDefectoPrestamos(true)`: si la pestaña está vacía se queda en su lista vacía). Los conteos los pinta `refresh()` (`tab-me-deben-n`, `tab-yo-debo-n`; ocultos en celular).
- **Smoke:** la FASE 5 comprueba Personas (nadie elegido, saldo neto +$300.000 sin encargo, etiquetas, abrir / cambiar / cerrar, salir y volver) y las pestañas de Prestado en PC.
- **No se copió del prototipo:** el icono de eliminar persona (no existe en la app), la etiqueta «Mesada» (las personas no están ligadas a la mesada), el encargo dentro del saldo neto y la tabla de movimientos de Prestado (Fecha / Movimiento / Cuenta / Monto): se conserva la lista de la app. Personas en celular no cambia.
- **Al desplegar:** `bash subir.sh` (sella `sw.js`; cambian index.html, css, personas.js, prestado.js, refresh.js). Probar a mano en 1366×768: Personas (tocar, cambiar, volver a tocar), Prestado (pestañas con y sin personas) y redimensionar a celular con una ficha abierta.

## Versión PC, parte 12: Personas como pantalla con ficha (2026-11-17, SW v144)

- **El perfil de una persona ya no es una hoja en PC (≥900 px).** Es una ficha dentro de la pantalla Personas: arriba un resumen (Me deben, Yo debo y En Spotify), debajo la lista de personas (en caja) a la izquierda y la ficha de la persona elegida a la derecha (en caja, con el mismo contenido que la hoja: préstamos, encargos, Spotify, deudas mías, y el botón de editar). Al entrar se abre la ficha de la primera persona; elegir otra en la lista cambia la ficha; la persona abierta se resalta. Sin personas, no hay ficha y la lista ocupa todo el ancho con su estado vacío.
- **Desde otros módulos** (el avatar de Préstamos, Encargos o Spotify, el chip «Ver perfil»): en PC `abrirPerfilPersona` lleva a la pantalla Personas con esa persona abierta en la ficha, en vez de abrir una hoja. En celular todo sigue igual: el perfil sigue abriéndose en su hoja.
- **Resumen (solo PC):** «Me deben» y «Yo debo» con los totales de `Deudas.totalPendiente` (los mismos de Inicio y Préstamos) y «N personas» / «Nadie te debe» / «No debes nada»; «En Spotify» con cuántas personas y los nombres de las dos primeras. Los pinta `_renderListaPersonas()`; en celular está oculto (`.personas-resumen`).
- **Estructura:** `abrirPerfilPersona` elige el destino (`pficha-*` en PC, `pperf-*` en celular) y es el único constructor del perfil, así la ficha y la hoja nunca se desfasan. La lista se vuelve a pintar con la ficha sincronizada (`_sincronizarFichaPersonas`), así no queda vieja tras editar. Nuevos en el HTML: `personas-lista` (envoltorio de bloque, sin cambios de espaciado en celular), `personas-ficha` y el resumen, todos ocultos en celular.
- **Smoke:** la FASE 5 comprueba que en celular no hay ficha, que en PC se abre la de la primera persona sin abrir la hoja y que en celular el perfil sigue abriendo la hoja.
- **No se copió del prototipo:** el «Saldo neto» con signo y las etiquetas «Préstamo / Encargo / Spotify / Deuda mía» de cada tarjeta (la app conserva el resumen de cada fila: monto pendiente, encargos, etc.) y el icono de eliminar persona de la ficha (no existe en la app).

## Versión PC, parte 11: Análisis y Configuración (2026-11-16, SW v143)

- **Análisis y Configuración en PC (≥900 px).** Dos columnas que fluyen (columnas CSS): los bloques conservan el orden de celular (primero abajo por la columna izquierda y luego por la derecha), ningún bloque se parte entre columnas y cada título se queda con su tarjeta. En Análisis, el resumen del mes (balance, ingresos y gastos, porcentaje de ahorro) ocupa todo el ancho; en Configuración, los accesos de Wrapped y «Mis Wrapped». Entre 900 y 1279 px, una sola columna. En celular no cambia nada.
- **Estructura:** un envoltorio de bloque nuevo en Análisis (`analisis-resumen`, sin relleno ni borde: el espaciado de celular no cambia). Configuración no necesitó cambios de HTML.
- **No se copió del prototipo:** en Análisis, las cuatro tarjetas de resumen con «vs. octubre» y «Fijos pagados 6 de 8», la gráfica de patrimonio con «6 m / 12 m» y las barras compactas; en Configuración, la agrupación de «Módulos», «Notificaciones» y «Copia de seguridad» como paneles y los textos «Exportar JSON / CSV», «Tamaño de tus datos» y «Respaldos automáticos» (la app conserva sus secciones y textos).

## Versión PC, parte 10: Encargos, Alcancía y Plata comprometida (2026-11-16, SW v142)

- **Encargos en PC (≥900 px).** La lista a la izquierda (siempre visible, en caja) y el detalle del encargo abierto a la derecha (en caja). Al entrar se abre el primer encargo; es una apertura automática que se deshace al achicar a celular si la persona no eligió otro. El «volver» se oculta en PC y el encargo abierto se resalta en la lista (`encargo-card-activa`). Sin encargos, la lista ocupa todo el ancho con su estado vacío.
- **Estructura (Encargos):** `encargosListView` y `encargoDetalle` se alternaban con `style.display` inline en dos sitios de `encargos.js`; ahora `_mostrarPanelEncargos` marca el activo con la clase `panel-activo` (regla `.encargos-panel` en `styles.css`) y deja su nombre en `data-panel-activo`. Mismo patrón que Cuentas y Prestado.
- **Alcancía en PC.** Lo de siempre (estado vacío o activa, con sus estadísticas, botones y movimientos, esta última en caja) a la izquierda y, en el riel derecho, el progreso entre ciclos y el historial de alcancías (solo se ven cuando ya hay dos o más ciclos). Nuevo envoltorio de bloque `alcancia-progreso`, sin relleno ni borde (en celular no cambia nada). Entre 900 y 1279 px el riel pasa debajo.
- **Plata comprometida en PC.** Los ingresos comprometidos en una cuadrícula en vez de apilados; su estado vacío en caja. Solo CSS.
- **Smoke:** la FASE 5 comprueba que en PC se abre el primer encargo y que al achicar se vuelve a la lista.
- **No se copió del prototipo:** en Encargos, el total «Total encargos aquí», las tarjetas «Libre (de él)» / «Comprometido» y el formato de movimientos; en Alcancía, la tabla de depósitos y los textos de su panel de progreso («Mejor alcancía hasta ahora», «Alcancías destapadas»); en Plata comprometida, el panel de detalle con la distribución y los botones «Agregar destino» / «Confirmar y distribuir» (en la app la distribución se hace en sus hojas).

## Versión PC, parte 9: buscador como campo y Spotify (2026-11-16, SW v141)

- **Buscador en PC (≥900 px).** El botón de la cabecera (`btn-buscar-global`) se ve como un campo de 290 px, como en el prototipo: ícono, «Buscar movimientos, personas, cuentas» y el atajo «Ctrl K» (que ya abría la búsqueda desde la parte 1). Mismo botón y misma búsqueda de siempre: solo se muestran dos elementos más (`buscar-texto` y `buscar-atajo`), ocultos en celular. El texto describe lo que la búsqueda global ya cubre (movimientos, personas, cuentas, entre otros).
- **Spotify en PC.** Lo de siempre (costo y cuenta, resumen de cobros, botón de pagar, integrantes, estadísticas) a la izquierda, y el historial de pagos en el riel derecho dentro de una caja. Entre 900 y 1279 px el historial pasa debajo. En celular el orden no cambia.
- **Estructura:** dos envoltorios de bloque en el HTML (`spotify-principal` y `spotify-historial`), sin relleno ni borde, así que el espaciado de celular no cambia. Sin reparto de columnas por JS.
- **No se copió del prototipo:** las cuatro tarjetas de resumen (la app ya muestra los cobros en su resumen y el resto en «Estadísticas»), la tabla de integrantes con «Próximo cobro» y los botones «+ Integrante», «Configurar costo» y «Registrar pago a Spotify» con esos textos (la app conserva los suyos; «Pagar Spotify» se queda en la columna izquierda).

## Versión PC, parte 8: Mesada (2026-11-16, SW v140)

- **Mesada en PC (≥900 px).** Solo CSS: Papá y Mamá lado a lado (cada una ya es una tarjeta con su cuota y sus doce meses), y el título, el año, el resumen («Recibido este año», «Meses pagados») y el aviso de pagos parciales ocupan todo el ancho. Entre 900 y 1279 px, Papá y Mamá una debajo de la otra. El detalle de cada mes sigue abriéndose en su hoja (ventana modal en PC).
- **No se copió del prototipo:** las tarjetas «Cuota esperada» y «Pendiente», la tabla por mes con estados («Pagado completo», «Sin pagar», «Por venir»), los selectores Papá/Mamá y de año, y el panel lateral del mes elegido: la app muestra cada mes en una cuadrícula y su detalle en una hoja, y nada de eso existe como pantalla. Si quieres ese formato, es una vista nueva y hay que decidir de dónde sale cada dato.

## Versión PC, parte 7: Prestado como el prototipo (2026-11-16, SW v139)

- **Reparto:** el resumen arriba y, debajo, tres columnas: Me deben | Yo debo | detalle de la persona abierta (340 px). Antes eran las dos listas apiladas a la izquierda. Entre 900 y 1279 px las listas se apilan a la izquierda y el detalle queda a la derecha. Sin nadie abierto (todavía no hay personas) las dos listas ocupan todo el ancho, cada una en su caja con su estado vacío.
- **Resumen (solo PC):** tres tarjetas (Me deben en tono verde, Yo debo en tono rojo y el neto), con el número grande y una línea debajo («N personas» / «Nadie te debe», «No debes nada», «Me deben − yo debo» / «Sin préstamos registrados»); el título del neto es «Neto a favor», «Neto en contra» o «Neto» según el signo. Debajo, la barra de proporción entre lo que te deben y lo que debes, con «N % a favor» y «N % en contra»; la barra se oculta si no hay préstamos. Totales: `Deudas.totalPendiente` (los mismos de Inicio y del patrimonio); los pinta `refresh()` en `p-resumen-*`, `p-texto-*` y `p-barra-*`. En celular todo el resumen está oculto.
- **Filas de las listas:** planas dentro de la caja de cada lista (sin tarjeta propia, con fondo al pasar el mouse) y la persona abierta con fondo propio, como en el prototipo.
- **Texto nuevo respecto a la app** (a pedido de Sebas, copiado del prototipo y calculado con datos reales): «Neto a favor / Neto en contra / Neto», «N personas», «Nadie te debe», «No debes nada», «Sin préstamos registrados», «N % a favor / en contra».
- **Sigue sin copiarse:** el subtexto «de $X · pagó N %» y la barrita de avance de cada fila, y «+ Persona» en la cabecera de la lista (en la app «Agregar persona» queda abajo de la lista, como hoy).

## Versión PC, parte 6: cajas, lista de cuentas solo compacta en PC, Prestado sin datos y Inicio activo (2026-11-16, SW v138)

- **Lista de cuentas:** en celular vuelven las tarjetas de dos por fila de antes, con una diferencia: cuando la cantidad es impar, la última ya no ocupa todo el ancho (se quitó la regla `:last-child:nth-child(odd)` del selector y del modo Ordenar). La fila compacta (ícono, nombre con etiqueta, saldo, flecha) queda solo en PC, en `css/pc.css`.
- **Cajas en PC.** La información va dentro de un cuadro (`--bg2` con borde y radio 14) sobre el fondo, y lo de adentro (tarjetas, `.stat`, filas de gasto) un tono más claro (`--bg3`), como en el prototipo. Aplica a los paneles de Gastos (variables y fijos), a las listas y detalles de Prestado, a la lista y a los movimientos de Cuentas y al estado vacío de Tarjetas. En celular no cambia nada: cada tarjeta sigue directamente sobre el fondo.
- **Prestado en PC:** arriba un resumen con tres tarjetas (Me deben, Yo debo, Neto; los totales son `Deudas.totalPendiente`, los mismos de Inicio y del patrimonio, y los pinta `refresh()` en `p-resumen-*`); en celular está oculto (`.prestamos-resumen` en `styles.css`). Sin nadie abierto (todavía no hay personas) las dos listas quedan lado a lado a todo el ancho, cada una en su caja con su estado vacío, y sin panel de detalle; con personas, el reparto de siempre (listas a la izquierda, detalle a la derecha). La selección por defecto abre la primera persona de Me deben y, si esa lista está vacía, la de Yo debo.
- **Menú lateral:** «Inicio» aparece resaltado desde que carga la app (antes solo se marcaba al navegar, y la app abre en Inicio).
- **No se copió del prototipo:** la barra de proporción de Prestado, los subtextos de sus tarjetas («4 personas», «Nadie te debe»), «+ Persona» / «+ Deuda» y, en Gastos, el buscador, los chips de categoría y la tabla.

## Versión PC, parte 5: Tarjetas de crédito y Prestado (2026-11-15, SW v137)

- **Tarjetas de crédito en PC (≥900 px).** Solo CSS: el hero arriba y las tarjetas en una cuadrícula (cada una ya trae Compra / Pagar / Ver) en vez de apiladas; «Agregar tarjeta» con ancho acotado. Los movimientos de una tarjeta siguen viéndose en su hoja («Ver»): la app no tiene un panel de movimientos en esta pantalla y no se inventó.
- **Prestado en PC.** Las dos listas (Me deben y Yo debo) quedan a la izquierda, siempre visibles y sin pestañas, y el detalle de la persona abierta va a la derecha. Al entrar se abre la primera persona de la lista (la que más pesa); es una apertura automática que se deshace al achicar a celular si la persona no eligió otra. El «volver» del detalle se oculta en PC; la persona abierta se resalta en su lista (`persona-card-activa`). Entre 900 y 1279 px se conserva el mismo reparto.
- **Estructura:** los cuatro paneles de `#screen-prestamos` (`deudoresView`, `deudorDetalle`, `misDeudasView`, `miDeudaDetalle`) se alternaban con `style.display` inline en cinco sitios de `prestado.js`; ahora un solo punto (`_mostrarPanelPrestamos`) marca el activo con la clase `panel-activo` (regla `.prestamos-panel` en `styles.css`) y deja su nombre en `data-panel-activo`. Las pestañas se ocultan dentro del detalle con la clase `prestamos-tabs-oculto` en lugar de `style.display`. Mismo patrón que Cuentas y Gastos.
- **Smoke:** la FASE 5 comprueba que las pestañas de Prestado dejan activo un solo panel.
- **No se copió del prototipo:** las tarjetas de balance (Me deben / Yo debo / Neto a favor) y su barra de proporción, la tabla de compras de la tarjeta y sus chips, el panel «Acciones» y los textos «+ Persona» / «+ Deuda».

## Versión PC, parte 4: resumen del mes en Gastos y color de la lista de cuentas (2026-11-15, SW v136)

- **Gastos en PC: resumen del mes arriba.** Tres tarjetas (`.stat`, las mismas de Inicio): «Total gastado este mes», «Variables» y «Fijos». Son los mismos tres números de «Gastos del mes» de Inicio: `refresh()` (`js/core/refresh.js`) los pinta junto a `s-gf`/`s-gv`/`s-gtotal` en `g-resumen-total`, `g-resumen-variables` y `g-resumen-fijos`, sin un cálculo aparte. En celular no se ven (`.gastos-resumen` oculta en `styles.css`, cuadrícula de 3 columnas en `pc.css`). Siguen sin copiarse del prototipo: los subtextos («23 movimientos», «39 % del total»), el buscador, los chips y la tabla.
- **Análisis:** los dos textos «hoy X → Y» (balance mensual típico y meses de reservas) usaban el símbolo de texto `→`, que `tests/interfaz.test.js` no permite; ahora llevan una flecha SVG (clase `analisis-flecha` en `styles.css`).
- **Lista de cuentas:** el nombre y el saldo de cada fila vuelven al color de la cuenta (con el texto normal quedaban demasiado blancos); la etiqueta sigue en gris.

## Versión PC, parte 3: Gastos y lista de cuentas compacta (2026-11-15, SW v135)

- **Gastos en PC (≥900 px).** Los gastos variables a la izquierda (filtro de mes, lista y total) y los fijos mensuales en el riel derecho (barra de progreso, lista y total), los dos a la vez y sin la barra de pestañas; en su lugar se ven los títulos «Gastos» y «Fijos mensuales». Entre 900 y 1279 px los fijos pasan debajo. En celular nada cambia: siguen las pestañas.
- **Estructura:** `switchGastoTab` (gastos.js) alternaba `panel-var` y `panel-fijo` con `style.display` inline; ahora lo hace la clase `panel-activo` (regla `.gastos-panel` en `styles.css`), igual que Cuentas. Los dos títulos (`gastos-panel-titulo`) están ocultos en celular y no son texto nuevo: son los de las pestañas. La barra de progreso de fijos (`gastos-fijos-progress.js`) ahora se inserta antes de la lista y no antes del título; el orden visible en celular no cambia.
- **Lista de cuentas compacta (celular y PC).** Cada cuenta es una fila: ícono, nombre con su etiqueta debajo, saldo a la derecha y flecha; una sola columna (antes eran tarjetas grandes en dos columnas, y la última de una cantidad impar ocupaba todo el ancho). La cuenta abierta lleva el tono de su color. El nombre y el saldo usan el color de texto normal; el color de la cuenta queda en el ícono y en la fila abierta. El modo Ordenar usa la misma fila con el agarre a la derecha. Cambia `.cuenta-card*` y `.cuentas-selector-grid` en `styles.css`; el marcado no cambia.
- **Smoke:** la FASE 5 también comprueba que las pestañas de Gastos dejan activo un solo panel.
- **No se copió del prototipo:** las tres tarjetas de resumen (Gastado/Variables/Fijos pagados), el buscador y los chips de categoría, la tabla con columnas, «Cargar más», los avisos «Fijo»/«TC» y las pastillas «Pagado/En N días» de los fijos.

## Versión PC, parte 2: Cuentas (2026-11-15, SW v134)

- **Qué cambia en PC (≥900 px).** Lista de cuentas a la izquierda (una por fila, la cuenta abierta resaltada), detalle al centro y movimientos de la cuenta a la derecha. Al entrar a Cuentas se abre la primera cuenta activa; el «volver al selector» del detalle sobra y se oculta. La cajita, Archivadas y las subpantallas Meta/CDTs usan todo el ancho (no tienen lista de movimientos). Entre 900 y 1279 px la lista es más angosta y los movimientos pasan debajo del detalle. Por debajo de 900 px nada cambia.
- **Estructura:** los siete paneles de `#screen-cuentas` se alternaban con `style.display` inline desde `_showCuentasPanel`; ahora lo hace la clase `panel-activo` (regla en `styles.css`) y la pantalla lleva `data-panel-activo` con el panel visible. Así en PC la lista nunca se oculta y el CSS sabe cuándo mostrar la columna de movimientos. Los dos bloques de movimientos (`cuenta-movs-bloque`) ganaron id (`cuenta-movimientos-simple`, `cuenta-movimientos-nu`) para poder moverlos a la columna derecha con `disposicion-pc.js`.
- **Selección por defecto.** Es automática y solo existe en PC: si la ventana se achica a celular sin que la persona haya elegido otra cosa, se vuelve al selector. Cualquier cambio de panel hecho por la persona (otra cuenta, una cajita, Archivadas) borra la marca y se conserva al achicar.
- **Smoke:** la FASE 5 de `scripts/smoke-browser.js` pasa la ventana a «PC» y de vuelta (con `matchMedia` controlable) y comprueba que Inicio y Cuentas se arman en columnas, que se abre la primera cuenta, que al volver a celular todo regresa a su orden original y que una cuenta abierta por la persona se conserva. La FASE 2 mide el panel visible por la clase `panel-activo`.
- **No se copió del prototipo:** la tabla de movimientos, el buscador/segmento/mes propios del prototipo (la app tiene sus filtros), «Total» bajo Nu en la lista, las cajitas como subítems de la lista, «Agregar cuenta» en la cabecera, la barra Libre/CDT, el pie «se deshace desde su origen» y los pasos de «Nu sin configurar».

## Versión PC, parte 1: estructura compartida e Inicio (2026-11-15, SW v133)

- **Qué es.** A partir de 900 px de ancho la app muestra un menú lateral (con grupos, o solo íconos entre 900 y 1279 px) en vez de la barra inferior, las hojas pasan a ventanas modales centradas y Inicio se reparte en columna principal + riel derecho (Necesita atención, Tarjetas de crédito, Salud financiera). Por debajo de 900 px todo sigue igual. Diseño y reglas: `version-pc.md`.
- **Archivos nuevos:** `css/pc.css` (solo reglas dentro de `@media (min-width:900px)`, salvo ocultar el menú lateral en celular) y `js/core/disposicion-pc.js`.
- **Cómo cambia de modo sin recargar.** El modo lo decide solo el CSS (`@media`); no hay JS que elija entre «celular» y «PC». Lo único que hace JS (`disposicion-pc.js`) es mover los mismos nodos de Inicio a dos contenedores al pasar a PC y devolverlos a su sitio exacto al volver: nada se vuelve a pintar, así que la pantalla abierta, las hojas y los formularios se conservan.
- **HTML:** el menú lateral (`aside.menu-lateral`) y cuatro envoltorios de bloque en Inicio (`inicio-patrimonio`, `inicio-gastos`, `inicio-salud`, `inicio-proyeccion`) que agrupan el título con su contenido. Son `div` de bloque sin relleno ni borde: el espaciado de celular no cambia.
- **JS tocado, mínimo:** `eventos-base.js` (clic del menú lateral y atajo Ctrl/Cmd + K, que abre la búsqueda global solo en PC), `navegacion.js` (ítem activo del menú lateral), `mas-menu.js` (Spotify y Mesada siguen los módulos activos también en el menú lateral) y `firebase-sync.js` (el estado de sincronización se refleja también en el pie del menú lateral).
- **No se copió del prototipo** lo que la app no tiene: barra de composición del patrimonio, botones Revisar/Ver/Cobrar, gráfica de la proyección, «Ver gastos →», barras de proporción de Fijos/Variables ni los textos de su Salud financiera.
- **Pendiente:** Wrapped no está en el menú lateral (se decide con su pantalla); las pastillas de cuentas de Inicio siguen en la misma cuadrícula de 3 columnas que Disponible/Prestado/CDTs.

## Mejora 12 (parte 10): cierre de abreviaturas, constantes, acciones vigiladas y changelog por tema (2026-11-14, SW v132)

- **Abreviaturas: de 38 a 0.** Las claves de estado de Mesada pasan de `mp`/`mpp` a `registrarPago`/`pagoPendiente`; los ids del HTML con prefijo abreviado se renombran a su nombre completo: `mp…` → `mesadaPago…`, `mpp…` → `mesadaPagoPendiente…` (y el id de instancia del widget de dividir), `ad…` → `agregarDinero…` (`adMenuDest` → `agregarDineroMenuDestino`), `nuMov…` y `_nuMovCheck_…` → `nuMovimiento…`. Son 75 ids en `index.html`, `js/`, `tests/` y `docs/`; se comprobó mecánicamente que cada id citado en el código existe en `index.html`. Un regex del `fake-dom` de los tests que citaba `mpp?UsarEncargo` no lo vio la herramienta de renombre y lo atrapó `mesada.test.js`. «Último mov:» en la ficha de persona pasa a «Último movimiento:» (el otro texto igual ya lo decía así). El trinquete queda en 0.
- **Constantes de valores guardados** (`js/core/estado.js`): `TIPO_PAGO_COMPLETO`, `TIPO_ALCANCIA` y `esAbonoDeDeuda()`, que reemplaza ocho veces la condición «abono o pago completo». Nueva prueba: esos valores no se escriben como texto suelto fuera de `estado.js`.
- **Acciones `data-action` vigiladas:** nueva prueba que cruza las acciones que escriben `index.html` y las plantillas con las registradas en `Events` (231 registradas, 220 escritas). Encontró una acción muerta, `cuentas:selTipoNuevaCuenta` (registrada, nadie la usaba), que se quitó.
- **Trinquete de CSS y reglas para clases nuevas:** `scripts/convenciones-css.js` + octava prueba de convenciones + `tests/fixtures/css-base.json`. Congela lo que existe (1.206 clases con prefijo abreviado, 11 fuera de `kebab-case`, 42 `!important`, 64 colores hex fuera de `:root`) y falla si algo de eso sube o si baja sin registrarlo. Las 11 reglas están en `guia-estilo-sheets.md` §0 bis; el renombre de las clases viejas queda para el rediseño de cada pantalla.
- **Glosario y guía:** `glosario-dominio.md` al día (valores guardados y constantes, prefijos de id, «cobro» y `splits` explicados en vez de pendientes, trinquete en 0, una sección con lo que se dejó a propósito) y documento nuevo `guia-de-renombres.md` con el método, las trampas, el protocolo de verificación y lo que se decidió no hacer.
- **Documentación:** `docs/CHANGELOG.md` pasaba de 830 KB; ahora trae un índice y las entradas desde la v117 (35 KB) y el resto vive en `docs/changelog/` (un archivo por tema y uno cronológico). Las 142 referencias `CHANGELOG.md#tema` del código y de los docs apuntan ya a `changelog/tema.md`. Se quitaron las citas a documentos que ya no existen (`reglas-visuales.md`, `plan-migracion-personas.md`, `mejoras-mis-finanzas.md`) y una nueva prueba vigila que todo «algo.md» citado en `js/`, `tests/` y `scripts/` exista.

## Mejora 12 (parte 9): se pliega la migración v12 (2026-11-14, SW v131)

- **`SCHEMA_BASE` pasa de 11 a 12 y `MIGRACIONES` vuelve a quedar vacía.** Los 21 campos guardados con nombre completo (`_movimientoId`, `_encargoMovimientoId`, `_encargoNombre`, `_tcMovimientoId`, `operacionesAviso`/`operacionesBloqueo`…) son ahora parte del modelo. Se quitó `_renombrarClavesEnArbol`, que solo servía a esa migración (queda en la historia de git por si un renombre futuro la necesita).
- **Consecuencia:** datos o backups del esquema 11 ya no se migran: la app los marca como «versión anterior» (`S._esquemaAnterior`) y un backup de esa versión se rechaza al importar. Como nadie usa la app no se pierde nada.
- **Tests:** se quitó el bloque «migración v12» (5 pruebas) y se agregaron 2 (la base 12 pasa intacta; el esquema 11 se marca como anterior y no se renombra nada). Las validaciones de backup usan el esquema 12 como válido y el 11 entra en la lista de «versión anterior».
- **Docs y scripts:** `configuracion.md`, `libro-de-movimientos.md` y los comentarios de `scripts/equivalencia.js` y `scripts/conciliacion.js` (el backup de prueba debe ser del esquema 12).

## Mejora 12 (parte 8): lo que había quedado pendiente (2026-11-14, SW v130)

- **Abreviaturas ambiguas, una por una:** `md` → `misDeudas` (es «mis deudas», `S.misDeudas`; el glosario decía «me deben» y estaba mal) y `cpd` → `destinoNuevo` (el destino que se arma en la hoja de plata comprometida); `reg` se renombró identificador por identificador (`saldoReg` → `saldoRegistrado`, `swReg` → `swRegistration`, `ultimoReg` → `ultimoRegistro`, `_reg` → `_registro` y la variable local según el archivo). `dd` no se tocó: son variables locales sin relación entre sí.
- **33 acciones de `data-action` con abreviatura:** claves de los registros, `Events.attr`, `index.html`, tests y docs (`abrirDetalleMov` → `abrirDetalleMovimiento`, `difToggle` → `diferencialToggle`, `selColorNC` → `selColorNuevaCuenta`, `eliminarMovMiDeuda` → `eliminarMovimientoMiDeuda`…), y el namespace `cp:` → `plata-comprometida:` (27 usos en `index.html` y en las plantillas). Ninguna acción conserva abreviatura.
- **Atributos y etiquetas:** los 13 atributos `data-mov-*` (`data-mov-fecha` → `data-movimiento-fecha`, `data-mov-enc-id` → `data-movimiento-encargo-id`…) más `data-mov-id`, `data-bar-ing` → `data-bar-ingreso` y `data-inst-id` → `data-instancia-id`, cada uno junto con la clave `dataset` que lo lee; y las etiquetas de búsqueda `prestamo_mov` / `encargo_mov` → `prestamo_movimiento` / `encargo_movimiento`.
- **Migración v12 (esquema 12):** 21 campos guardados pasan a su nombre completo en todo el árbol de datos: `_movId` → `_movimientoId`, `_encMovId` → `_encargoMovimientoId`, `_encNombre` → `_encargoNombre`, `_encId` → `_encargoId`, `_tcMovId` → `_tcMovimientoId`, `_movSecId`, `_abonoDestinoMovId`, `_alcanciaMovId`, `_deudorMovId`, `_deudaMovId`, `_miDeudaMovId`, `_abonoEncMovId`, `_encExtraMovId`, `_prestamoMovId`, `_encargoOrigenMovId`, `movId` → `movimientoId`, `extraMovId`, `movExtraId` y los umbrales `opsAviso` / `opsBloqueo` → `operacionesAviso` / `operacionesBloqueo`. Idempotente y sin pisar un nombre nuevo. `SCHEMA_BASE` sigue en 11; los datos de la nube se migran al cargar. **Cuando los datos de la nube y los backups ya estén en la v12 se puede plegar** (`SCHEMA_BASE = 12` y `MIGRACIONES = []`).
- **Error mío atrapado antes de entregar:** al renombrar `movId`, el código pasó a leer `dataset.movimientoId` mientras las plantillas seguían escribiendo `data-mov-id`; tocar un movimiento habría dejado de abrir su detalle y ningún test lo cubría. Se corrigió el atributo y se agregó una prueba general en `tests/convenciones.test.js`: todo `dataset.x`, `getAttribute('data-x')` o selector `[data-x]` que el código lee debe tener su atributo escrito en alguna plantilla (se comprobó que detecta el error original; tres lecturas que ya eran opcionales o dinámicas quedan como excepciones documentadas).
- **Otros avisos de los tests, corregidos:** la pasada sobre `docs/` también reescribió listas del glosario con los nombres nuevos (se rehízo el §4); el contador del trinquete tomaba texto de plantillas como código.
- **Tests:** 1046 (5 nuevos de la migración v12 y 1 de atributos; 1 actualizado, «datos nuevos nacen en el esquema 12»).
- **Equivalencia:** con un backup del esquema 11 al que se le inyectaron 5.520 campos viejos y los umbrales viejos, el código anterior y el final con migración dan el mismo patrimonio, ingresos y gastos; además un test compara la migración con un renombrado independiente sobre el texto del JSON.
- **Trinquete:** de 3.385 apariciones a **38**. Lo que queda son solo ids y prefijos del HTML (`mp`, `mpp`, `adAperturaWrap`, `adMenuDest`, `adMenuMonto`, `nuMovAperturaWrap`), documentados en `docs/glosario-dominio.md` §4.

## Mejora 12 (parte 7): segundo nivel de abreviaturas escrito completo (2026-11-14, SW v129)

- **19 abreviaturas más, con la misma herramienta y análisis de alcance:** `inst` → `instancia`, `hist` → `historial`, `st` → `estadoActual`, `fb` → `firebase`, `og` → `origenLibro`, `ops` → `operaciones`, `chk` → `checkbox`, `dest` → `destino`, `cont` → `contenedor`, `tt` → `tooltip`, `ab` → `abono`, `liq` → `liquidez`, `nc` → `nuevaCuenta`, `ad` → `agregarDinero`, `mp` → `mesadaPago`, `sc` → `scroller`, `sl` → `slide`, `ae` → `elementoActivo`, `vk` → `tecladoVirtual`. 331 variables y funciones, 6 referencias a globales, 210 propiedades y 32 claves abreviadas, 1.683 ediciones en 58 archivos de `js/`, `tests/` y `scripts/`; además 66 menciones en comentarios, 3 cadenas de tests y 44 en `docs/`. Ejemplos: `_fbSaveToCloud` → `_firebaseSaveToCloud`, `window._fb` → `window._firebase`, `instId` → `instanciaId`, `_ogCta` → `_origenLibroCta`, `showTT` → `showTooltip`.
- **Decisiones:** `st` pasa a `estadoActual` y no a `estado` porque `estado` ya es el parámetro de esas mismas funciones; `og` pasa a `origenLibro` porque es el origen del libro (`Libro.origen(...)`) y no el campo `origen`; `sc` es el `scroller`. **No se expandieron `reg` ni `dd`:** `reg` significa registro, registrado o registration según el sitio (y `RegExp` contiene `reg`), y `dd` tiene un solo sentido claro en un archivo.
- **Se dejó como estaba, a propósito:** `opsAviso` y `opsBloqueo` (umbrales guardados en `S.config.proteccionAntiguedad`), la clave `mp` del estado de Mesada (sale del prefijo de los ids) y las acciones `selIconoNC`, `selColorNC`, `selTipoNC` y `alternarAhorroNC` (nombres de `data-action`: solo se renombraron las funciones, y en los tests, que las llaman, también). `index.html` conserva todas sus acciones (comprobado: ninguna cambió).
- **Errores de mi herramienta que los tests atraparon y se corrigieron antes de entregar:** la pasada sobre `docs/` e `index.html` reescribía también esos cuatro nombres de acción; una función de prueba `hist` chocaba con la ayuda `historial` de `tests/finanzas.test.js` (ahora `historialPrueba`); y varias comprobaciones de código fuente por texto citaban nombres viejos (`window._fbDeleteAccount`, `_og*`, `_ncModoEdicion`).
- **Trinquete:** ahora vigila 35 abreviaturas (`scripts/convenciones.js` y glosario §3 actualizados) y `--actualizar --forzar` permite sumar abreviaturas nuevas sin que el recuento inicial cuente como «subida». También deja de contar como código el texto de comentarios al final de una línea de código.
- **Equivalencia:** con un backup del esquema 11 que incluye los campos renombrados, el código anterior al lote y el final dan el mismo patrimonio, ingresos y gastos.

## Mejora 12 (parte 6): se pliega la migración v11 (2026-11-13, SW v128)

- **`SCHEMA_BASE` pasa de 10 a 11 y `MIGRACIONES` vuelve a quedar vacía.** Los nueve campos guardados con nombre completo (`tasaRetencion`, `spotifyId`, `_desdePlataComprometida`, `_esReposicionPlataComprometida`, `_plataComprometidaItemId`, `_diferencialDijo`/`_diferencialReal`/`_diferencialMargen`, `_alcanciaTipo`) son ahora parte del modelo. Se quitó también `_renombrarClavesEnArbol`, que solo servía a esa migración.
- **Consecuencia:** datos o backups del esquema 10 ya no se migran: la app los marca como «versión anterior» (`S._esquemaAnterior`) y un backup de esa versión se rechaza al importar. Hay que exportar el backup con la app actual (esquema 11).
- **Tests:** se quitaron los 4 de la migración; el test de «versión anterior a la base» ahora incluye el esquema 10, y los de validación de backup usan el 11 como válido y rechazan 7, 8, 9 y 10. Total 1040.
- `scripts/equivalencia.js` y `scripts/conciliacion.js` avisan en su cabecera que el backup debe ser del esquema 11 o posterior. `docs/configuracion.md` y `docs/libro-de-movimientos.md` actualizados.

## Mejora 12 (parte 5): nueve campos guardados con nombre completo, esquema 11 (2026-11-12, SW v127)

- **Primera migración real del modelo de datos (v11, en `MIGRACIONES`):** renombra en todo el árbol de datos, sin importar dónde viva cada uno, `rte` → `tasaRetencion` (retención del CDT), `spId` → `spotifyId` (cobros de Spotify), `_desdeCP` → `_desdePlataComprometida`, `_esReposicionCP` → `_esReposicionPlataComprometida`, `_cpItemId` → `_plataComprometidaItemId`, `_difDijo` / `_difReal` / `_difMargen` → `_diferencialDijo` / `_diferencialReal` / `_diferencialMargen` y `_alcTipo` → `_alcanciaTipo`. Es idempotente y, si el nombre nuevo ya existe en un objeto, conserva el nuevo y descarta el viejo. La opción de formulario `rteDefecto` (no es dato guardado) pasa a `tasaRetencionDefecto`.
- **Versiones:** `SCHEMA_BASE` sigue en 10 (un backup del esquema 10 se importa y se lleva al 11 con `aplicarMigraciones`); `SCHEMA_VERSION_ACTUAL` pasa a 11. Los datos de la nube se migran al cargar y quedan en la v11 en el siguiente guardado. Un dispositivo con la versión vieja de la app que lea datos del esquema 11 los deja intactos («datos de una versión más nueva»): hay que tocar «Actualizar».
- **Código:** 119 propiedades, 13 menciones en comentarios y 21 en `docs/`, con la misma herramienta; datos de prueba de `scripts/smoke-browser.js` y de los tests actualizados. Se verificó que ningún literal de objeto quedara con una clave duplicada. Docs (`configuracion.md`, `libro-de-movimientos.md`) corregidos: decían «esquema 9» y «MIGRACIONES vacía».
- **Tests:** 4 nuevos (renombra donde viva el campo y sube la versión, no deja ninguna clave vieja ni toca el resto, es idempotente y no pisa un nombre nuevo, un backup del esquema 10 pasa al 11) y 1 actualizado (los datos nuevos nacen en el esquema 11). Total 1044.
- **Equivalencia:** con un backup en el formato viejo que incluye los nueve campos (un CDT de 50 millones con retención 0, cobros de Spotify, reposiciones y diferenciales), el código anterior y el nuevo con migración dan lo mismo: ingresos y gastos idénticos mes a mes y patrimonio igual a 1 peso. Control: con ese mismo backup sin el campo `rte`, el patrimonio cambia en ≈ 83.000, así que la comprobación sí detecta un renombre mal hecho.
- **Trinquete:** de 364 a 289 apariciones. Quedan solo los ids de enlace (`_movId`, `_encMovId`…), los atributos `data-mov-*`, las acciones y las etiquetas, que se leen bien y no se renombraron.
- **Pendiente (opcional):** cuando los datos de la nube y los backups ya estén en la v11, plegar la migración (`SCHEMA_BASE = 11` y `MIGRACIONES = []`).

## Mejora 12 (parte 4): `enc`, `mov` y `movs` escritas completas (2026-11-12, SW v126)

- **Último lote grande de abreviaturas:** 395 variables y funciones, 26 referencias a globales de otros archivos, 101 propiedades y 18 claves abreviadas, en 34 archivos de `js/`, `tests/` y `scripts/`; además 65 menciones en comentarios, 15 cadenas de tests y smokes que llaman funciones por nombre, y 92 en `docs/`. Ejemplos: `registrarMovEspejo` → `registrarMovimientoEspejo`, `_aplicarMovMiDeuda` → `_aplicarMovimientoMiDeuda`, `renderMovsCuenta` → `renderMovimientosCuenta`, `confirmarMoverEncCuentas` → `confirmarMoverEncargoCuentas`, y la variable local `movs` → `movimientos`.
- **Qué se dejó como estaba (a propósito):** los campos guardados con `enc`/`mov` (`_movId`, `_encMovId`, `_tcMovId`, `movId`, `extraMovId`…), los atributos `data-mov-*` (`movFecha`, `movTipo`…), las acciones de los eventos (`abrirMov`, `verMov`, `abrirDetalleMov`, `eliminarMovMiDeuda`…), las etiquetas de búsqueda `prestamo_mov`/`encargo_mov` y los ids de datos de prueba `encCerrado`/`encAbierto`. Lista completa en `docs/glosario-dominio.md` §4. *(Nota 2026-12-08: es historia de ese día; los campos y acciones con abreviatura se renombraron después, ver «Mejora 12 (parte 10)» y el esquema 12.)*
- **Cuando un nombre cumple dos papeles** (por ejemplo `abrirDetalleMov` es una función y también el nombre de una acción en `data-action`), solo se renombra la función; en el código de producción la herramienta no toca ninguna cadena. En tests y smokes solo se reescriben los nombres de funciones realmente renombradas.
- **Una comprobación de código fuente por texto** en `tests/interfaz.test.js` (`!movs.length`) se actualizó a `!movimientos.length`.
- **Trinquete:** de 2.132 a 364 apariciones; todas las que quedan son campos guardados, atributos, acciones o textos de la lista anterior (`mov` 201, `enc` 63, `sp` 25, `cp` 21, `rte` 19, `dif` 17, `mpp` 10, `ctc` 3, `movs` 2, `alc`, `ing` y `prtc` 1).

## Mejora 12 (parte 3): `sp`, `cp`, `dif`, `alc`, `ing`, `caj`, `ctc`, `rte`, `movenc`, `mpp`, `prtc` escritas completas (2026-11-12, SW v125)

- **Segundo lote de abreviaturas escrito completo,** con la misma herramienta de la parte 2, ahora con **análisis de alcance** (qué variable vive en qué función) para no chocar con nombres que ya existían: 291 variables y funciones, 19 referencias a globales de otros archivos, 38 propiedades y 12 claves abreviadas de objetos, en 39 archivos de `js/`, `tests/` y `scripts/`; además los nombres citados en comentarios, cadenas de tests/smokes y `docs/`. Ejemplos: `getSpFuente` → `getSpotifyFuente`, `_ogCp` → `_ogPlataComprometida`, `_cpRenderLista` → `_plataComprometidaRenderLista`, `_alcOculto` → `_alcanciaOculto`, `cajId` → `cajitaId`, `ing` → `ingreso`, `dif` → `diferencial`, `SP_PERIODO_DIAS` → `SPOTIFY_PERIODO_DIAS`, y la variable local `rte` → `tasaRetencion` (es una tasa; `retencion` ya era el monto).
- **No se renombró, a propósito,** lo que es dato guardado o texto en otro sitio: `cdt.rte` y `rteDefecto`, `spId`, `_desdeCP`, `_esReposicionCP`, `_cpItemId`, `_difDijo`/`_difReal`/`_difMargen`, `_alcTipo`; las acciones de los widgets de reparto (`difToggle`, `ctcMiAgregarRow`…), la clave `mpp` de Mesada, `barIng` (atributo `data-bar-ing`) y la clave `cp` del registro de módulos de los tests. Quedan en la lista de «nombres antiguos» de `docs/glosario-dominio.md` §4; los campos guardados se cambian con la migración al esquema 10, si se decide hacerla.
- **Desestructuraciones:** donde una variable se renombra pero la clave del objeto no (`const {tasa, rte: tasaRetencion, …} = v`), se conserva la clave.
- **Trinquete:** de 3.219 a 2.132 apariciones; `sp`, `cp`, `dif`, `alc`, `ing`, `caj`, `ctc`, `rte`, `movenc`, `mpp` y `prtc` casi en 0 (solo los nombres de la lista anterior). Quedan `enc` (994), `mov` (893) y `movs` (147).

## Mejora 12 (parte 2, piloto): `gv` / `gf` → `gastoVariable` / `gastoFijo` (2026-11-12, SW v124)

- **Primer grupo de abreviaturas escrito completo,** hecho con una herramienta que renombra solo identificadores (parser de JavaScript), no textos: 27 nombres, 176 apariciones en 9 archivos (`gastos.js`, `periodo.js`, `refresh.js`, `analisis.js`, `inicio.js`, `huella.js`, `cuentas-fuentes.js`, `reglas.js` y `tests/nucleo.test.js`). Ejemplos: `gvTotal` → `gastoVariableTotal`, `gfTotal` → `gastoFijoTotal`, `gvMes` → `gastoVariableMes`, `_ogGv` → `_ogGastoVariable`, `gvSplit` → `gastoVariableSplit`, `actualizarGvImpacto` → `actualizarGastoVariableImpacto`, `gf` (variable local) → `gastoFijo`.
- **No cambió ningún dato guardado ni la interfaz:** `Periodo.gastosDelMes()` y la sonda `periodos` de la huella devuelven ahora `gastoVariableTotal` / `gastoFijoTotal`, pero ninguna se guarda en `S`.
- **Se dejó como estaba, a propósito:** los ids del HTML y sus claves en los tests (`gv_monto`, `gv_fuente`, `totalGVFilt`, `gfTotalCard`…), las clases CSS, el prefijo `gv` de `crearSplitWidget` (arma ids) y las claves `gv`/`gf` de la foto de `scripts/equivalencia.js` (para poder comparar con fotos ya guardadas; solo se renombraron sus lecturas de `Periodo`).
- **Trinquete (`tests/fixtures/convenciones-base.json`):** `gv` y `gf` quedan en 0; ya no pueden volver. Además `scripts/convenciones.js` dejó de contar texto de los comentarios HTML de `index.html` como si fuera código.
- **Docs:** `analisis-financiero.md`, `libro-de-movimientos.md` y `cierre-de-periodos.md` citan los nombres nuevos.

## Mejora 12 (parte 1): convención de nombres y archivos en `kebab-case` (2026-11-12, SW v123)

- **Archivos renombrados** (único desorden de formato que había): `js/modules/actividad_reciente.js` → `actividad-reciente.js`, `plata_comprometida.js` → `plata-comprometida.js`, `tarjetas_credito.js` → `tarjetas-credito.js`. Se actualizaron `index.html`, `Loader.GROUPS`, `sw.js` (`PRECACHE`, sellado con `npm run sellar`), los tests, los comentarios de `js/` y `css/styles.css`, y los `.md` vivos; `docs/mapa-codigo.md` se regeneró. **`plata_comprometida` como clave de datos** (`config.proteccionAntiguedad`) **no se tocó**. Se corrigió de paso la referencia vieja de `index.html` a `docs/tarjetas_credito.md`.
- **Convención escrita:** `docs/arquitectura-archivos.md` §5 (lo técnico en inglés, el dominio en español, un concepto una palabra, sin abreviaturas opacas) y `docs/glosario-dominio.md` (vocabulario oficial, sinónimos que no se usan, abreviaturas y sus formas completas, nombres antiguos pendientes). También se quitaron los acentos graves de «`el núcleo`» que dejó un reemplazo mecánico en ese documento.
- **Decisión:** no se migra el código a inglés. El vocabulario del dominio coincide con el de la interfaz, los términos centrales no tienen traducción natural (`encargo`, `cajita`, `fuente`, `espejo`) y el mayor problema de legibilidad eran las abreviaturas, no el idioma. El glosario conserva la columna en inglés por si algún día se publica el repo.
- **`tests/convenciones.test.js` + `scripts/convenciones.js`:** (1) nombres de archivo en `kebab-case`; (2) **trinquete de abreviaturas** (`enc`, `mov`, `sp`, `gv`, `gf`, `cp`, `alc`, `caj`, `ctc`, `prtc`, `movenc`, `mpp`, `rte`, `ing`, `dif`): ninguna puede subir en ningún archivo y, si baja, hay que registrarlo con `node scripts/convenciones.js --actualizar` (hoy: 3385 apariciones en 34 archivos, en `tests/fixtures/convenciones-base.json`); (3) cada abreviatura vigilada debe estar en el glosario.
- **Al aplicar el zip:** borrar `js/modules/actividad_reciente.js`, `js/modules/plata_comprometida.js` y `js/modules/tarjetas_credito.js` del repo (el zip no borra archivos).

## Revisión estructural, parte 3: Service Worker robusto (M8) (2026-11-10, SW v122)

- **Precaché atómico por versión:** `sw.js` lleva un bloque `PRECACHE` (lista de todos los archivos desplegables) que escribe `npm run sellar`; `install` los baja TODOS a la caché de la versión y, si uno falla, la instalación falla (nunca queda una versión a medias). `sellar --check` también falla si la lista está desactualizada.
- **Sin mezcla de versiones:** la app se sirve cache-first desde la caché de SU versión; ya no hay stale-while-revalidate que mezclaba JS nuevo con viejo.
- **Actualización controlada:** el SW nuevo queda *waiting* y no se activa solo; el aviso «Actualizar» manda `SKIP_WAITING` y recarga una sola vez. Lógica en el nuevo `js/core/sw-registro.js` (salió de `mejoras-adicionales.js`).
- **Sin rutas fijas:** la base se deriva de `self.registration.scope`; ya no aparece `/mis-finanzas/` escrito en el cliente (el repo puede cambiar de nombre).
- **Push sin duplicados:** `scripts/notificaciones/run.js` envía mensajes solo-datos (`data`, sin `notification`) y el SW muestra UN aviso; `notificationclick` enfoca la ventana abierta o abre una. Variable opcional `APP_BASE_URL` en el workflow.
- **Limpieza:** al activar solo se borran cachés `mis-finanzas-v*` viejas; la de fuentes/SDK (`mis-finanzas-ext`) se conserva.
- **Limpieza (M12):** `mejoras-adicionales.js` (mezcla de cuatro cosas) se partió en `saldos-ocultos.js`, `arranque-ui.js` y `formularios-ui.js`; `personas-init.js` y el encabezado de `lazy-loader.js` se simplificaron y se quitaron comentarios históricos que ya no aplican. Historial `window.refresh` parcheado: ya resuelto con `Refresh.registrar` (A7).
- **M7 (parte 1):** `sheet-stack.js` se partió en `navegacion.js` (hojas + pantallas), `modulos-activos.js` y `eventos-base.js`; `mostrarAlertaFuente` pasó a `formularios-ui.js` y `saveAndRefresh` a `core-state.js` (`markDirty`/`_dirty` eliminados: sin uso). Las ramas `if(name===…)` de `showScreen` y los efectos por hoja de `openSheet` ahora los registra cada módulo dueño con `Ui.pantalla`/`Ui.hoja` (gastos, cuentas, nu, spotify, config, análisis, wrapped, personas, encargos, mesada, tarjetas, préstamos).
- **M7 (parte 2):** `core-state.js` (2150 líneas) se dividió, sin cambiar lógica, en `estado.js`, `cuentas-fuentes.js`, `persistencia.js`, `patrimonio.js`, `ingresos.js`, `dialogos.js`, `utilidades-ui.js` y `refresh.js` (orden de carga en index.html; `tests/support/nucleo-estado.js` es la lista para los tests, que siguen pidiendo «core-state.js» a `loadApp` y se expande solo). Test nuevo `tests/nucleo-partes.test.js`.
- **«Sin dato» como ícono:** el guion «—» que se veía (y se podía copiar) en Tendencia mensual, Análisis (balance, ingresos estimados, tasa de ahorro, ahorrado, % de patrimonio), Alcancía (tiempo activa), CDT de Nu, Mesada, Spotify, Plata comprometida , récords de Wrapped y «Ganancia acumulada» de Spotify ahora es un SVG (`SIN_DATO`, js/core/utilidades-ui.js; clase `.sin-dato`): no se selecciona, hereda el color y lleva aria-label.
- **Detalles de la revisión final:** el test de `_fechaSafe` ya no depende del huso horario (usa `Fecha.iso`; la suite pasa con `TZ=Pacific/Auckland`, Tokio, Los Ángeles y Bogotá); ~160 comentarios con referencias mecánicas a `core-state.js` se reescribieron (nombran el núcleo o el archivo exacto) y se quitaron las menciones a `sheet-stack.js`/`mejoras-adicionales.js`; el avatar de la lista de Encargos (color de la persona + clic al perfil) ahora viene en el HTML de la fila y se eliminó `_encListaPerfiles()`, que parchaba el DOM después de pintar.
- **Respaldos (Configuración):** el botón «Restaurar» de cada fila ocupaba todo el ancho (`.btn` trae `width:100%`) y apretaba la fecha; ahora `.cfg-resp-btn` es `width:auto` y la info ocupa el resto.
- **Respaldos:** el botón «Ver respaldos» ahora alterna con «Ocultar respaldos» (antes, con la lista abierta, volvía a cargar los mismos respaldos).
- **Scripts de diagnóstico:** `conciliacion.js` y `equivalencia.js` cargaban un archivo inexistente («el núcleo») por un reemplazo mecánico de comentarios; vuelven a pedir `core-state.js` (loadApp lo expande a las 8 partes) y un test los ejecuta.
- Tests nuevos: `tests/sw.test.js` (SW simulado en vm: precaché, activate, fetch offline, mensajes, clicks).

## Revisión estructural, parte 2: ciclo de vida `Ui`, sin parches de funciones, Firebase/CSS/higiene (M3, M1, M2, M4, M10, M9, M11, M12) (2026-11-10, SW v121)
**Origen:** la revisión estructural de noviembre de 2026 (documento ya retirado: todos sus hallazgos, M1–M12, quedaron resueltos en estas entradas); todos los hallazgos de esta parte eran ciertos (había 14 parches `const _orig = X; X = function…` y 3 formas distintas de «engancharse»).
**M3 — `js/core/ui.js` (`Ui`).** Un solo registro: `Ui.hoja(id, fn, {fase, key})`, `Ui.pantalla`, `Ui.en/emitir`. Misma key reemplaza; cada gancho en try/catch; una hoja puede cancelarse desde `antes` devolviendo `false`. `openSheet()` y `showScreen()` lo consultan; `applyModulos()`, `renderAttencion()`, `mostrarAlertaFuente()` y el guardado de personas emiten eventos (`modulos`, `atencion`, `fuente-alerta`, `persona-editada`). Se eliminó `js/core/hook-global.js` (y su `<script>`). Migrados: Alcancía (2 hojas + pantalla), foco de campos al abrir hojas (`mejoras-adicionales.js`), menú Más (`modulos`), Plata comprometida (`atencion`), Tarjetas de crédito (`fuente-alerta`, ya sin el truco de DOMContentLoaded), Préstamos (`persona-editada`).
**M1 — Personas integrado en su sitio, sin parches.** Spotify: `addSpotify`, `editarSpotify`, `guardarEditarSpotify` y `renderSpotify` ahora traen la lógica de la persona vinculada dentro (antes se re-renderizaba dos veces y el nombre se sincronizaba a posteriori). Encargos: `crearEncargo` guarda `personaId` desde el principio; `renderEncargosList` y `abrirEncargoDetalle` llaman explícitamente a `_encListaPerfiles` / `_encDetallePartes` / `_encDetallePersona`. Gastos: la validación inline de `addGastoVar`/`addGastoFijo` vive en `gastos.js` (antes eran overrides en `sheet-stack.js`); `_markError()` pasó a `core-state.js`. Se quitó el override muerto de `addSpotify` en `sheet-stack.js` (con Spotify lazy nunca llegaba a aplicarse). **Préstamos:** «Nueva persona» y «Nueva deuda» ya no son hojas: los botones abren directo el selector de personas; se borró `#sheet-nueva-persona` y su código muerto.
**Cambios de comportamiento (menores, deliberados):** al guardar un gasto variable/fijo con campo vacío ahora se marca el campo (mensaje inline) en vez de un toast; en Spotify/Encargos se renderiza una sola vez tras crear.
**M9/M11/M12 (ya hechos antes de esta parte):** paridad de la configuración Firebase y del codec de payload entre la app y el script de notificaciones (`tests/paridad.test.js`); el CSS crítico inline de `index.html` se vigila contra `css/styles.css` (`tests/critico-css.test.js`, que además detectó y corrigió una deriva real en `.toast`); higiene: se borró `hook-global-module.js` (código muerto) y se corrigieron encabezados y docs.
**Limpieza de datos viejos:** se quitó de `_ensureSpotify()` la conversión `cajitaId` → `fuenteId` (la app no migra datos de versiones anteriores; `MIGRACIONES` sigue vacía y no se agregó ninguna). Las claves de `Ui` no usan `modulo:nombre` (el smoke las confundía con `data-action`).
**Al aplicar el zip:** borrar `js/core/hook-global.js` y `js/core/hook-global-module.js` del repo (el zip no borra archivos).
**Pruebas:** `tests/ui.test.js` (registro, cancelación, reemplazo por key, aislamiento de errores y guardas: ningún `_orig` que reasigne, ni `hookGlobal`, ni `openSheet =` fuera de `sheet-stack.js`). Suite: 989/990 (solo falla el sello del SW hasta correr `npm run sellar`).
**Despliegue:** subir `js/core/ui.js` nuevo, borrar `js/core/hook-global.js`, correr `npm run sellar` y subir `sw.js`. **Probar a mano:** Spotify (agregar con persona, duplicada, editar con y sin persona vinculada, avatar con color); Encargos (crear sin persona = avisa; con persona; perfil desde la lista y el detalle); Préstamos (Me deben → Nueva persona abre el selector; Yo debo → Nueva deuda; editar una persona con su detalle abierto); Alcancía (depositar/destapar); gasto con tarjeta de crédito (aviso «se cargará a la TC»); menú Más con Spotify/Mesada apagados; gasto variable/fijo con campos vacíos.
**M2 — `PersonaPicker` (`personas.js`).** Los tres campos «¿Quién es?» (Spotify agregar, Spotify editar, Nuevo encargo) eran copias: cada una reescribía el campo con `innerHTML` al abrir la hoja y repetía su estado, su pintado y su reseteo. Ahora el HTML es estático en `index.html` y un solo componente (`PersonaPicker.crear`) maneja valor, pintado, bloqueo (editar con persona vinculada), «abrió el buscador y no eligió» y error. Se borraron `_initSpotifyPersonaSelector`, `_initSpotifyEditPersonaSelector`, `_onSelPersona*`, las variables `_spPersonaId/_spEditPersona*/_nuevoEncargoPersonaId` y las clases CSS duplicadas (`.sp-persona-btn`, `.enc-persona-btn`…, ahora `.persona-btn`). `tests/persona-picker.test.js`.
**M4 — fuentes de dinero: una sola API.** (1) `Fuente` (`core-state.js`): `parsear`, `tipo`, `esTC/esCajita/esCuenta`, `id`, `de`; los 57 `startsWith('tc:'|'cajita:'|'cuenta:')` de 12 archivos pasaron a usarla (seguros con valores no-texto) y un test impide volver a escribirlos. (2) Etiquetas con contrato explícito: `fuenteTexto(val)` SIEMPRE texto plano (ya no devuelve un `<svg>` para `'ganancia'`; ahora «Ganancia (no desembolsada)») y `fuenteHtml(val)` SIEMPRE HTML seguro; `fuenteLabel` queda como alias de `fuenteTexto`. Se eliminaron `_fuenteLabelHtml`, `_fuenteTexto` (búsqueda), `_cpFuenteLabel` y `fuenteLabel2`. (3) `opcionesCuenta` es la única API de `<option>`s de cuentas: se migraron los ~18 usos de `buildFuentesOptsHtml` (que pasó a ser el privado `_buildFuentesOpts`) y `poblarFuente` delega en ella; `opcionesCuenta` ganó `soloConSaldo`. Alcancía ya no arma un `<select>` temporal: usa `sentido:'sale'` + `preset:'ALCANCIA'` (nuevo, mismo umbral de $50) + `extra`; se borró `_alcFiltrarFuentesPorSaldo`. Se quitó el envoltorio `getFuentesOptions` de Mesada. `tests/fuentes.test.js`. **Cambios visibles:** en el buscador, el origen «ganancia» se lee «Ganancia (no desembolsada)» (antes «Ganancia»); la alcancía ofrece las cuentas con saldo **mayor a $50** igual que antes pero con el criterio ≥ $50 de `FuentesFiltro` (diferencia de 1 centavo en el borde). **Probar:** selectores de cuenta en gasto variable, registrar movimiento, agregar dinero, Mesada, Alcancía (depositar con varios orígenes), Encargos (mover/retirar/usar parte), Préstamos (me prestó), Plata comprometida; y el detalle de un movimiento con origen «ganancia».
**M10 — `Formulario` (`js/core/formulario.js`).** Un solo componente de validación inline (`Formulario.validar([{campo, mensaje, regla}])` y `Formulario.error`): marca todos los campos que fallan, enfoca el primero, crea el `<span>` de error la primera vez que hace falta y lo quita al escribir o a los 3 s. Reemplaza a `_markError` y a `_injectErrorSpans` (que creaba spans por JS al arrancar solo para 8 ids); el núcleo ya no conoce `gv_desc`/`gf_n`/`sp_n`. Gasto variable/fijo validan con él desde `gastos.js` y los planes de Préstamos con `Formulario.error` (antes solo `mov_monto`/`md_monto` tenían span: cualquier otro campo con error quedaba sin mensaje). Regla de producto escrita en `docs/guia-estilo-sheets.md`: campo → inline, operación → toast. `tests/formulario.test.js`. **Probar:** gasto variable y fijo con campos vacíos (ambos campos en rojo, foco en el primero, el rojo se va al escribir); registrar movimiento y «Yo debo» con monto 0 y con reparto que no suma.
**Pendiente de la revisión:** M8 (SW), resto de M12 y M7 (partir archivos grandes). Fuera de M4 a propósito: el constructor de opciones de Encargos «mover» sigue hecho a mano (comentado en encargos.js) y los `split(':')[1]` sueltos aún no usan `Fuente.id`.

## Revisión estructural, parte 1: avisos seguros (M6) y módulo `Fecha` (M5) (2026-11-10, SW v117)
**Origen:** la revisión estructural de noviembre de 2026 (documento ya retirado: todos sus hallazgos, M1–M12, quedaron resueltos en estas entradas) (verificada contra el código: los hallazgos M5 y M6 eran ciertos).
**M6 — `toast()` pinta texto, no HTML.** Antes el mensaje era HTML por contrato y cada llamada tenía que acordarse de `escHtml()` (65 lo hacían; las que no, eran un hueco, p. ej. el nombre de cuenta sin escapar en Spotify). Un intento de invertirlo se revirtió el 2026-08-17 porque salía `&amp;amp;`. Ahora: el mensaje va con `textContent`; el marcado deliberado entra con `html\`…\`` o `raw()` (5 sitios: Plata comprometida ×4, resumen de firebase-sync). Se quitaron los 65 `escHtml()` con un codemod sobre el AST, los validadores (`Plata.validarSalida`, `diffValidar…`) devuelven texto plano, `gastos.js` pinta el motivo con `textContent`, y se arregló un caso latente: «Reubicación desde …» en encargos guardaba el nombre escapado en el dato. Red transitoria: `_toastTexto()` decodifica solo las 5 entidades de `escHtml` por si algún texto llega pre-escapado. `tests/toast.test.js` (nuevo) + guarda que impide volver a escapar dentro de `toast(`.
**M5 — `js/core/fecha.js` (`Fecha`).** Una sola API de fechas en hora local: `hoy, iso, mes, mesKey, parsear, esValida, sumarDias, sumarMeses, diasEntre, diasHasta, nombreMes, MS_DIA`. `core-state.js` delega `hoy()`, `mesActual()`, `_fechaSafe()` y `MC`. **Bug real corregido:** Spotify calculaba próximo pago/ciclos con `toISOString()` (UTC) y `nextMonthFixed` (duplicado de `spSumarDias`); con un huso al este de UTC o la hora del equipo distinta corría un día. Migrados ~40 sitios (Spotify, Inicio, Personas, Encargos, Plata comprometida, Nu/CDT, Alcancía, Actividad, Gastos, Análisis, Wrapped, Cierre, Periodo…): un solo criterio para «faltan N días» (equivale al antiguo `Math.ceil` contra la hora actual) y desaparecen los fallbacks `typeof hoy==='function'`. `tests/fecha.test.js` (nuevo, 26 pruebas) corre en 6 husos horarios y prohíbe `toISOString().slice`, `getMonth()+1…padStart` y `86400000` sueltos. `loadApp()` precarga `fecha.js`.
**Despliegue:** subir `js/core/fecha.js` nuevo, correr `npm run sellar` (BUILD) y subir `sw.js`. Probar en el navegador: crear/editar un toast con nombre con `&` o `<`, pagar Spotify y ver «Paga en Nd», Alcancía «hace N días».
