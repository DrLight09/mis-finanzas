# Mis Finanzas — Diseño de la versión PC

Nov 14, 2026 · @Sebas

Recomendación: no editar `index-pc.html` ni copiarlo. Úsalo como cantera de ideas, fija el diseño en un prototipo nuevo y desechable, y solo después construye la versión PC como un shell propio que comparta el JS actual. Este documento propone ese diseño para que lo apruebes o corrijas antes de escribir código.

## Alcance: acomodar para PC, no reconstruir (aclarado el 14 nov)

El prototipo es una referencia de **cómo se acomodan las pantallas en PC** (qué va en cada columna, dónde queda el menú, el riel derecho, los paneles lado a lado). No es el diseño final ni se va a copiar tal cual.

- La app mantiene su estilo propio: sus colores, tarjetas, botones, textos y componentes actuales. Lo que el prototipo dibuja distinto (tipografía, tamaños, detalles de las tarjetas) no se traslada.
- No se reconstruye la página. Se reorganiza lo que ya existe para el ancho de PC, y los cambios de estructura se limitan a lo que ese acomodo necesite (por ejemplo, un contenedor nuevo para agrupar bloques).
- El prototipo no es perfecto: si algo de él no coincide con la app (un texto, un botón, un dato), manda la app. Los datos de ejemplo y algunos textos son ilustrativos.
- Mientras se implementa se va revisando pantalla por pantalla; lo que no encaje se ajusta o se pregunta antes de seguir (ver la regla de textos y botones al final).

## Estrategia: no editar `index-pc.html`, prototipar aparte

La referencia es una maqueta estática, no una base de código. Editarla obliga a rehacer su marcado igual y a deshacer, una por una, las decisiones que ya quieres cambiar.

- **No está conectada a nada.** Cifras escritas a mano, navegación por `#hash` y ninguno de los IDs que el JS pinta (`#heroTotal`, `#s-disp`, `#s-attn-list`…). La app real navega con `showScreen()` y `#nav-<pantalla>`.
- **Choca con las reglas del repo.** Trae 274 `style=""` inline y un `<script>` inline; la app usa CSP sin scripts inline y tests que vigilan los `style=""`. Además fija `min-width:1100px` y lleva su CSS embebido en vez de `css/`.
- **Su estructura ya contiene lo que no te gusta:** feed en Inicio, héroe asimétrico en Prestado, un héroe tintado de 56 px en cada pantalla.
- **Lo bueno sí se reutiliza:** tokens de color, tipografía, sidebar, topbar y varios patrones (ver la tabla de veredictos).

Tampoco conviene "responsive sobre `index.html`": la app es una columna de 430 px (`.app{max-width:430px}`) con barra inferior y hojas que suben desde abajo. Con CSS se puede ensanchar y reacomodar con grid, pero la jerarquía sigue siendo la móvil, que es lo que ya probaste.

**Ruta recomendada**

1. **Prototipo desechable** (`prototipo-pc.html`): datos fijos, fuera del despliegue, sin tocar la app. Aquí se aprueba el diseño con pantallas navegables. Empezar por Inicio, Prestado y Cuentas, que concentran las decisiones.
2. **Auditoría corta del código** antes de elegir arquitectura. Los módulos pintan con IDs fijos (unos 1.470 `getElementById`) y con HTML en strings (unos 340 `innerHTML`). Hipótesis a verificar: un shell PC propio que cargue los mismos `js/core` y `js/modules`, con un `css/escritorio.css`, y render alterno solo en los módulos cuyo marcado móvil no sirva. Pide una prueba de paridad de IDs entre los dos shells.
3. **Implementación por pantallas**, Inicio primero. Dos cosas ya ayudan: `openSheet()` es único, así que las hojas pueden volverse modales o paneles laterales casi solo con CSS; y `showScreen()` ya activa `#nav-<nombre>`, que el sidebar puede reutilizar.

## Principios de diseño para PC

1. **Una casa por dato.** Cada información vive en una sola pantalla; las demás la enlazan, no la repiten. Actividad, el historial de una cuenta y el perfil de una persona son *vistas filtradas* del mismo libro, no feeds propios.
2. **Inicio responde tres preguntas:** ¿cuánto tengo?, ¿qué requiere acción?, ¿cómo voy este mes? Todo lo demás vive en su pantalla.
3. **Paneles, no pilas.** Maestro–detalle (lista + detalle), tablas y dos o tres columnas con scroll propio. Nada de una columna ancha de tarjetas.
4. **Un solo héroe.** Solo Inicio tiene la tarjeta grande de patrimonio. Las demás pantallas abren con una franja compacta de cifras clave. La referencia repite un héroe de 56 px en cada pantalla: gasta \~200 px de alto y deja de significar algo.
5. **El color significa estado, no módulo.** Verde = a favor o disponible, rojo = deuda o salida, ámbar = pendiente o atención, azul = programado. En la referencia el ámbar es el héroe de Prestado, Encargos y Alcancía *y* el color de "Pendiente": ambiguo.
6. **Ratón y teclado.** Ctrl K para buscar, atajos para registrar, acciones al pasar el cursor sobre una fila, hojas como modales centrados o panel lateral.
7. **Densidad media.** Números en DM Mono, alineados a la derecha, con el mismo ancho de columna entre pantallas.

## Referencia vs app actual: veredicto por elemento

Infiero cuáles te gustan por lo que describes; la última pregunta de este documento te pide confirmarlo.

| Elemento de la referencia | Veredicto | Qué hacer |
| --- | --- | --- |
| Sidebar + topbar | Conservar | Esqueleto de la versión PC, con grupos nuevos y colapso a íconos en pantallas estrechas |
| Búsqueda con Ctrl K | Conservar | Ya existe `busqueda-global.js`; falta el atajo y un panel de resultados |
| Ojo para ocultar saldos | Conservar | Ya existe |
| Botón "Agregar" que cambia por pantalla | Conservar | En Inicio abre un menú de acciones rápidas; en el resto es la acción principal de esa pantalla |
| Indicador de sincronización al pie del sidebar | Conservar |  |
| Marca "Grupo familiar" | Descartar | La app es personal; sugiere un multiusuario que no existe |
| Chip "▲ 3,2 % vs. mes pasado" | Conservar | Nuevo y útil. Se calcula con `S.patrimonioHistorial`; `analisis-financiero.md` advierte de una limitación con movimientos de fecha pasada |
| 6 tiles de cuentas + neto de TC | Modificar | Una franja compacta (la app ya genera un tile por cuenta). El neto de TC queda como línea discreta |
| Salud financiera: anillo + 3 tips | Modificar | En Inicio, anillo y un tip; el detalle pasa a Análisis |
| Proyección en 3 tarjetas | Mover | A Análisis. "Fin de mes" es nuevo y vale: queda como una línea en el héroe |
| Gastos del mes + barra "6 de 8 fijos" | Conservar | Compacto, sin duplicar la pantalla Gastos |
| Necesita atención (3 ítems) | Modificar | Pasa a ser el panel derecho fijo de Inicio, con todos los tipos de alerta que la app ya calcula |
| Actividad reciente en Inicio | Descartar | Duplica la pantalla Actividad |
| Héroe tintado en cada pantalla | Modificar | Solo en Inicio; el resto usa franja de cifras |
| Cuentas: lista + detalle | Conservar | Se añade una tercera columna con los movimientos de la cuenta |
| Gastos: chips de categoría | Conservar | Con tabla, y Fijos mensuales visibles al lado (hoy son una pestaña) |
| Prestado completo | Rehacer | Ver su sección |
| Mesada: cuadrícula de 12 meses + "Por recibir" | Conservar |  |
| Spotify: miembros con estado | Conservar |  |
| Análisis: comparación con % de variación | Conservar |  |
| Tarjetas visuales + cupo total y disponible | Conservar |  |
| Encargos: lista + detalle | Conservar |  |
| Wrapped: "Adelanto" con datos y "se abre en enero" | Decidir | Ver decisiones abiertas |
| Personas: "Balance con ellos" | Conservar y ampliar | Se vuelve perfil con todas sus relaciones |
| Personas: "Más reciente" | Descartar | Es actividad |
| Actividad: filtros Todo/Ingresos/Gastos | Conservar |  |
| Actividad: filtro "Entre cuentas" | Decidir | Contradice la regla de `actividad-reciente.md` (las transferencias no se muestran) |
| Actividad: "Resumen del mes" | Descartar | Duplica Análisis; pasa a ser el resumen del filtro activo |
| Configuración en una columna | Modificar | Dos columnas, con índice de secciones |

## Lo que la app tiene y la referencia no muestra

La referencia se ve más limpia en parte porque omite funciones reales. Estas deben tener lugar en el diseño PC; si no, se pierden sin que nadie lo decida.

- **Inicio:** el mensaje de estado bajo el patrimonio (rojo si es negativo, ámbar si la liquidez neta es negativa), el aviso de gasto alto, el indicador de Alcancía oculta y los \~10 tipos de alerta de "Necesita atención" (liquidez, runway, racha de déficit, "Yo debo", tarjetas inactivas con deuda, ingresos fijos sin cobro, gastos fijos por vencer y brecha de caja a 30 días).
- **Cuentas:** cuentas archivadas, ordenar cuentas, Chequeo rápido de cajitas, tasa EA, metas de cajita.
- **Prestado:** perdonar deuda, grupos de préstamo, "Pagar completo".
- **Spotify:** elegir la cuenta, "plata guardada para pagar", costo del plan configurable.
- **Alcancía:** estado vacío con "Iniciar alcancía".
- **Configuración:** respaldos automáticos, notificaciones, saldo inicial, tarjeta del Wrapped.
- **Transversal:** PIN (ya acepta teclado), módulos activos (Spotify y Mesada se ocultan si están apagados, así que el sidebar debe hacerlo igual), saldos ocultos y el aviso de "Actualizar" del service worker.

## Inicio: tres preguntas, una pantalla sin scroll

**Desactualizado en parte:** la barra de composición, la leyenda, los botones de acción de «Necesita atención», la proyección y el Plan de deudas ya no están. Ver «Actualización del 16 nov» al final.

Inicio solo responde *¿cuánto tengo?*, *¿qué requiere acción?* y *¿cómo voy este mes?*. Pensado para 1440×900 sin desplazarse. Izquierda: la situación. Derecha: un panel fijo de acción.

```text
+--------------------------------------------+-----------------------+
| PATRIMONIO                                 | NECESITA ATENCIÓN      |
| $6.790.000   ▲ 3,2 % vs. mes pasado        |                       |
| Fin de mes ≈ $6.980.000 (+190.000)         | ● Gasto fijo vencido  |
| [barra: dónde está la plata]               |   Arriendo · [Pagar]  |
| mensaje de estado (solo si hay alerta)     | ● Spotify: 2 sin pagar|
+--------------------------------------------+   [Ver cobros]        |
| Disp | Nu | Efectivo | Nequi | CDTs | Prest | ● Tarjeta al 90 % cupo |
| Neto de TC  $1.930.000                     |   [Ver tarjeta]       |
+---------------------+----------------------+ ● CDT vence en 5 días |
| ESTE MES            | SALUD FINANCIERA     |   [Ver cuentas]       |
| Fijos   $1.120.000  |  (78)  Buena         |  ...                  |
| Variab. $  684.000  |  Un tip clave        | (scroll propio)       |
| Fijos pagados 6/8   |  [Ver análisis →]    |                       |
+---------------------+----------------------+-----------------------+
```

| Bloque | Va en Inicio | Va a otra pantalla |
| --- | --- | --- |
| Patrimonio | Cifra, variación mensual, fórmula, estado, Alcancía oculta, "fin de mes" | Proyección a 3/6/12 meses y tendencia → Análisis |
| Cuentas | Una fila de saldos y neto de TC | Movimientos, cajitas, CDTs → Cuentas |
| Este mes | Fijos, variables, barra de fijos pagados | Lista de gastos y presupuestos → Gastos y Análisis |
| Salud | Anillo y un tip | Todos los tips → Análisis |
| Atención | Todas las alertas, con botón de acción directo, ordenadas por urgencia |  |
| Plata comprometida | Un chip en el patrimonio ("$1,1 M ya comprometido") | Detalle → Plata comprometida |
| Actividad reciente | Nada | Pantalla Actividad (se llega con la búsqueda o el sidebar) |

Quitar Actividad de Inicio es la decisión más fuerte: sin ella Inicio no tiene feed y deja de duplicar. Si lo extrañas, la alternativa más barata es una sola línea "Último movimiento" bajo el patrimonio.

## Prestado: mismo peso para los dos lados

**Desactualizado:** Prestado ahora usa un solo panel con pestañas «Me deben / Yo debo» en vez de dos columnas. Ver «Actualización del 16 nov» al final.

El desequilibrio que describes tiene tres causas en la referencia: solo "Me deben" tiene héroe (grande y tintado), hay cuatro tarjetas de personas frente a una, y "Yo debo" queda abajo como secundario. Las cifras sí son desiguales ($1.450.000 frente a $380.000) y no hay que esconderlo: hay que mostrarlo con el mismo peso visual y la proporción real.

**Propuesta**

- Una **franja de balance** con tres bloques del mismo tamaño: Me deben, Yo debo y Neto. Debajo, una barra con las dos partes en su proporción real (79 % / 21 %).
- Dos **columnas de igual ancho**, "Me deben" y "Yo debo", con el mismo componente de fila: nombre, pendiente en grande, barra de lo pagado y una acción al pasar el cursor. Sin tarjetas grandes. La referencia muestra *total prestado* en cada tarjeta pero *pendiente* en el héroe; aquí ambas columnas usan **pendiente**.
- Un **panel de detalle** a la derecha al elegir una fila (movimientos, registrar abono, perdonar, historial). Reemplaza "Ver perfil completo".
- Color por estado y simétrico: verde para lo que me deben, rojo suave para lo que debo, neutro para el neto. Ya no hay un único lado tintado.
- Las listas se miden en filas, no en tarjetas, para que 4 personas frente a 1 se vea como lo que es: una lista más larga, no un lado más importante.

```text
+---------------+---------------+---------------+
| ME DEBEN      | YO DEBO       | NETO A FAVOR  |
| $1.450.000    | $380.000      | $1.070.000    |
| 4 personas    | 1 persona     |               |
+---------------+---------------+---------------+
| [=========== 79 % ==========|==== 21 % ====] |
+------------------------+----------------------+
| ME DEBEN       [+ Nuevo]| YO DEBO      [+ Nueva]|
| Laura   $600.000  ▓▓░░  | Tio Carlos $380.000 ▓░░|
| Andrés $450.000  ▓░░░  |                      |
| Santiago $150.000 ▓▓▓░ |   (espacio vacío es   |
| Camila  $250.000  ░░░░  |    esperable)        |
+------------------------+----------------------+
   al elegir una fila -> panel de detalle a la derecha
```

Una persona puede estar en los dos lados (la identidad es única en `S.personas`). Su saldo neto con todos los módulos se muestra en Personas, no aquí, para no repetirlo.

## Pantalla por pantalla

| Pantalla | Distribución en PC | Contenido clave | Cambio respecto a hoy |
| --- | --- | --- | --- |
| Cuentas | 3 columnas: lista de cuentas · detalle · movimientos de la cuenta | Saldo, acciones (agregar, retirar, mover), tasa EA, cajitas como cuadrícula, CDTs, archivadas y orden | Los movimientos dejan de estar debajo y se ven siempre |
| Gastos | Izquierda: chips + tabla de gastos. Derecha: Fijos mensuales con progreso | Total filtrado en la franja de cifras, búsqueda, orden por columna | Las dos pestañas se ven a la vez |
| Prestado | Franja de balance + 2 columnas + panel de detalle | Ver sección anterior | Rehecho |
| Tarjetas de crédito | Cuadrícula de tarjetas · movimientos con TC a la derecha | Deuda, cupo total y disponible, corte | Mantiene la referencia |
| Encargos | Lista · detalle con entradas, salidas y "para qué es" | Saldo del encargo, reubicar entre cuentas | Mantiene la referencia |
| Mesada | Dos bloques (papá y mamá) con cuadrícula de 12 meses · resumen | Por recibir, meses pagados, último pago | Se añade "Por recibir" |
| Spotify | Miembros con estado · estadísticas e historial a la derecha | Recaudado, pendiente, plata guardada, cuenta | Conserva lo que la referencia omite |
| Plata comprometida | Tabla de ingresos con barra de destino · panel "cuando llegue" | Plata por llegar, ya comprometido, libre al llegar | Sin cambios de fondo |
| Alcancía | Una columna centrada y estrecha | Saldo oculto, depósitos, historial | Es una pantalla simple; no hay que inflarla |
| Análisis | Cuadrícula de 12 columnas con índice de secciones (Resumen, Evolución, Presupuestos, Proyección) | KPIs, gráfico de patrimonio, categorías, gastos por mes, comparación, presupuestos; **nuevo aquí:** salud completa y proyección 3/6/12 meses | Recibe lo que sale de Inicio |
| Actividad | Filtros arriba (rango, tipo, cuenta, persona, texto) · lista por día · resumen del filtro a la derecha | El único libro de movimientos | Se vuelve la casa de todo el historial |
| Personas | Cuadrícula de personas · perfil con saldo neto y relaciones (préstamos, Spotify, encargos, mesada) | Balance con ellos | Pasa de lista a perfil completo |
| Wrapped | Tarjeta de estado ("se abre en enero") y la historia a pantalla completa cuando está abierta |  | Ver decisiones abiertas |
| Configuración | 2 columnas: índice de secciones fijo · contenido | Cuenta, seguridad, módulos, categorías, datos, respaldos, notificaciones, zona de peligro | Más ordenada; no pierde respaldos ni notificaciones |

## Navegación y patrones transversales

**Sidebar agrupado por intención** (la referencia solo separa "principal" de "Más", y "Más" queda con 11 ítems sin orden):

- **Mi plata:** Inicio, Cuentas, Gastos, Tarjetas de crédito.
- **Con otras personas:** Prestado, Encargos, Spotify, Mesada, Personas.
- **Planear y entender:** Plata comprometida, Alcancía, Análisis, Actividad, Wrapped.
- Configuración y estado de sincronización al pie. Spotify y Mesada aparecen solo si el módulo está activo. Las insignias del sidebar cuentan *alertas pendientes*, no cantidad de personas (la referencia muestra un "4" en Prestado sin que se sepa qué cuenta).

**Anchos:** 1280 px o más, diseño completo. Entre 1024 y 1279, sidebar de solo íconos y los paneles derechos pasan debajo. Menos de 1024, la app móvil actual. No hay diseño de tablet. La referencia fuerza `min-width:1100px` y rompe en ventanas más estrechas.

**Formularios:** las hojas que suben desde abajo pasan a modal centrado de 480–560 px; los detalles (persona, cuenta, encargo) a panel lateral. Se mantiene la pila de hojas existente.

**Teclado:** Ctrl K busca, Esc cierra, un atajo por acción frecuente (nuevo gasto, nuevo préstamo). El PIN ya acepta teclado.

**Tablas:** columnas con orden, acciones al pasar el cursor, saldos ocultos con el mismo desenfoque que ya existe, estados vacíos con una sola acción clara.

**Carga:** los módulos son lazy; mantener el estado "Cargando…" por pantalla y la precarga posterior al primer dato real.

## Plan por fases

1. **Aprobar este documento.** Respondes las decisiones abiertas y corriges lo que no encaje. Sin código.
2. **Prototipo desechable** (`prototipo-pc.html`, datos fijos, fuera del despliegue). Inicio, Prestado y Cuentas primero; luego el resto. Se itera hasta que lo apruebes pantalla por pantalla.
3. **Auditoría técnica corta:** qué IDs necesita cada módulo, cuáles pintan HTML pensado para móvil, y decisión final de arquitectura (shell propio + JS compartido, frente a capa CSS).
4. **Construcción del shell PC:** tokens, sidebar, topbar, modales. Inicio primero, con prueba de paridad de IDs entre shells.
5. **Resto de pantallas**, de mayor a menor valor: Prestado, Cuentas, Gastos, Análisis, Actividad, y luego las demás.
6. **Cierre por pantalla:** pruebas (`npm test`), sellado del service worker (`npm run sellar`), subir `VERSION`, y actualizar `docs/`. Todo archivo nuevo debe entrar al precaché.

## Decisiones tomadas (14 nov)

- Se aprueban todas las recomendaciones de este documento (puntos 1 a 8).
- **Punto 6 (sidebar):** se refiere a categorizar las pantallas en grupos con título (Mi plata / Con otras personas / Planear y entender), no a abrir o cerrar el menú. El colapso a íconos es otro tema y solo aplica a ventanas estrechas.
- **Pantalla objetivo: 1366×768.** Todo el diseño se mide contra esa resolución; en pantallas más grandes gana aire, no más contenido.
- **Dirección visual:** la versión PC mantiene el estilo actual de la app (tarjetas planas oscuras con acento verde lima); Liquid Glass u otro rediseño queda para una fase posterior, para PC y móvil a la vez. Reemplaza la dirección anterior, que proponía vidrio desde la primera versión. La referencia es punto de partida, no límite.

## Decisiones de la revisión del prototipo (14 nov)

El prototipo (21 pantallas a 1366×768) ya sigue estas reglas; cada una sale de una corrección tuya o de comparar con el código y la documentación reales.

- **Estilo:** tokens de `styles.css` sin cambios (`--bg` #0f0f0f, `--bg2` #181818, `--bg3` #222, `--border` #252525, acento #c8f060, radio 14 px). Cambia el orden de la información, no el aspecto. El rediseño visual se hace después cambiando solo variables compartidas.
- **Solo lo que la app ya tiene:** el prototipo no inventa textos ni datos. Se quitaron, por ejemplo, "+$6.100 este mes" en la cajita y las notas explicativas. Los estados vacíos son la excepción: son propuestas.
- **Cuentas:** el CDT vive dentro de su cajita y la cajita no tiene tasa propia; solo el CDT (tasa EA propia y RTE 4 %). La tasa EA de Nu es un campo numérico "Tasa EA %" junto a la acción "Chequear saldo real". Una cuenta sin rendimientos (Nequi) muestra saldo, Agregar / Retirar / Mover y su lista de movimientos.
- **Movimientos:** búsqueda, Todos / Entradas / Salidas y período; Eliminar con confirmación y PIN; candado en los automáticos, que se deshacen desde su módulo de origen.
- **Inicio:** patrimonio, cuentas, gastos del mes (fijos, variables y total), salud financiera (estado, puntaje, consejos y cuatro pilares) y proyección; la actividad reciente ya no está aquí. "Necesita atención" ocupa la columna derecha.
- **Análisis:** sin salud financiera ni proyección, que viven en Inicio. Lleva balance del mes, ingresos y gastos, tasa de ahorro, ingresos fijos, patrimonio, categorías, gastos de 12 meses y presupuestos.
- **Mesada:** una tabla por mes para cada padre (estado, pago, fecha, pendiente), no una cuadrícula de 12 columnas.
- **Spotify:** se usa el ícono de música genérico, no la marca.

| Pantalla | Qué resuelve |
| --- | --- |
| Inicio, Prestado, Cuentas (Nu, cajita, movimiento, Nequi) | Resumen, balance entre lo que me deben y debo, cuentas con sus cajitas |
| Gastos, Análisis, Tarjetas, Actividad | Tabla filtrable, lectura del mes, deuda de tarjeta, lista única de todo |
| Personas, Encargos, Spotify, Mesada de papás | Con quién tengo plata de por medio |
| Plata comprometida, Alcancía, Wrapped, Configuración | Planear, ahorro oculto, resumen anual y ajustes |
| Inicio, Prestado y Nu sin datos | Estados vacíos propuestos |

**Pendiente antes de tocar código:**

- Estados vacíos de las pantallas nuevas.
- La tarjeta "Plan de deudas" de Inicio no está dibujada.
- Decidido: Personas y Actividad quedan en el menú lateral (en PC hay espacio y el sheet "Más" ya estaba lleno); Notificaciones se queda en Configuración porque se activa una sola vez.
- Auditoría técnica corta: IDs que usan los módulos, qué pantallas necesitan renderizador propio en PC y cómo cargar el CSS de escritorio.

## Transición entre PC y móvil (propuesta, por aprobar)

La ventana puede achicarse hasta el tamaño de un celular y volver a abrirse sin recargar, así que PC y móvil deben ser dos disposiciones del mismo documento y no dos archivos distintos. Esto cambia la recomendación anterior de un archivo de escritorio aparte.

| Ancho | Disposición |
| --- | --- |
| 1280 px o más | PC completo: menú lateral con grupos, paneles y columna derecha |
| 900 a 1279 px | PC compacto: menú solo con íconos, la columna derecha pasa debajo del contenido |
| Menos de 900 px | La app móvil actual, sin cambios: barra inferior y hojas |

- **Un solo documento y un solo JS:** `showScreen`, el estado `S` y los módulos no se recargan al cruzar un ancho; solo cambia un atributo de disposición que se activa con `matchMedia`, con un margen de unos 40 px para que no parpadee en el límite.
- **Misma pantalla activa:** la app hoy no guarda la pantalla en la URL, así que recargar al cruzar el ancho la perdería. Con un solo documento no hace falta.
- **Navegación:** menú lateral y barra inferior salen de la misma definición; la que no corresponde se oculta con CSS y la activa se sincroniza en `showScreen`.
- **Hojas y modales:** las 197 hojas y overlays pasan de hoja inferior a modal centrado solo con CSS. Una hoja abierta al cambiar el ancho solo cambia de forma, sin cerrarse ni perder lo escrito. Hay que desactivar en PC el arrastre para cerrar y el ajuste por teclado de `sheet-behavior.js`.
- **Cuentas:** ya tiene lista y detalle en la misma pantalla (`selector-cuentas-lista` y `cuentas-detalle-simple`), así que en PC se muestran lado a lado. Al achicar, la cuenta seleccionada se mantiene y la lista vuelve a ser una sola columna.
- **Gráficos:** son SVG y CSS (sin canvas), así que se redimensionan solos.
- **Tablas a listas:** Gastos y Actividad usan una fila con columnas en PC y la fila de dos líneas actual en móvil, con el mismo marcado.
- **Columna derecha (Inicio):** en PC compacto baja debajo del contenido; en móvil vuelve al orden de tarjetas de hoy.
- **Plan B:** si una pantalla necesita un marcado distinto en PC, un renderizador propio que se activa solo en esa disposición y escribe en los mismos IDs.

**Cómo se prueba:** Playwright redimensiona 1366, 1100, 800, 430, 360 y vuelve a 1366 con una pantalla abierta, una hoja abierta y un formulario a medio llenar; revisa que la pantalla activa siga igual, que no haya scroll horizontal ni errores en consola, y compara capturas en cada ancho.

## Decisiones que necesito que tomes

Cada una trae mi recomendación; si no tienes objeción, la sigo.

1. **¿Qué de la referencia te gusta?** Asumí: sidebar, tipografía y cifras mono, listas lista–detalle, chips de Gastos, cuadrícula de Mesada y los héroes tintados. Dime qué sobra o qué falta de esa lista, sobre todo los héroes: yo los dejaría solo en Inicio.
2. **Prestado:** dos columnas con franja de balance (recomendado) o una sola tabla unificada con montos con signo (+ me deben, − debo) y filtro.
3. **Actividad fuera de Inicio** (recomendado), o una línea "Último movimiento" como compromiso.
4. **Actividad reciente:** hoy muestra máximo 50 ítems y oculta transferencias por regla. En PC propongo paginar o cargar más, y un interruptor opcional "mostrar movimientos internos" en lugar del filtro "Entre cuentas". Requiere cambiar la regla de `actividad-reciente.md`.
5. **Wrapped fuera de enero:** hoy solo se abre en enero. Propongo solo la tarjeta de estado ("se abre en enero"). Un adelanto con datos (mes más caro, categoría top) exigiría calcularlo fuera de la ventana y podría diferir del Wrapped final.
6. **Agrupación del sidebar:** la propuesta (Mi plata / Con otras personas / Planear y entender). Tarjetas de crédito sube al primer grupo; es el único cambio de sitio importante.
7. **Resolución objetivo:** ¿qué pantalla usas? Diseño para 1440×900; si usas un portátil de 1366×768, Inicio necesita un poco más de compactación.
8. **Arquitectura final** (puede esperar a la auditoría): shell PC propio con JS compartido (recomendado) o una capa CSS sobre el `index.html` actual.

## Auditoría técnica y criterio de resultado (14 nov)

**Criterio nuevo:** el resultado en PC manda sobre mantener el cambio mínimo. Si una pantalla necesita otra estructura para quedar bien en PC, se ajusta lo mínimo necesario (HTML y JS) en vez de forzarla con CSS, sin reconstruir la página ni cambiar el estilo de la app. Sigue siendo un solo `index.html` y un solo JS; lo que cambia es que no nos limitamos a "solo estilos". Nada se toca en el código real hasta aprobar.

| Pantalla | Qué se puede hacer solo con CSS | Dónde conviene tocar estructura |
| --- | --- | --- |
| Inicio | Son 13 bloques hermanos: se acomodan con grid areas (columna principal + riel derecho). | `renderCuentasInicio` pinta las cuentas dentro de la misma cuadrícula que Disponible/Prestado/CDTs. En PC conviene una fila de totales y otra de cuentas, así que su salida cambia de contenedor. |
| Cuentas | Casi nada: las subvistas se alternan con `style.display` inline. | Maestro-detalle real: lista de cuentas a la izquierda, detalle a la derecha, con selección por defecto en JS. |
| Prestado | Parcial. | Mismo patrón maestro-detalle: `#deudoresView` y `#deudorDetalle` hoy se reemplazan entre sí. |
| Gastos | Sí: `#panel-var` y `#panel-fijo` ya son paneles separados. | Solo verificar el marcado de las filas para la tabla. |
| Análisis | No: son 23 bloques sueltos. | Agruparlos en secciones con contenedor propio. |
| Tarjetas, Spotify, Mesada, Encargos, Alcancía, Plata comprometida | Sí, son listas y tarjetas. | Ninguno de fondo. |

**Inicio, corregido en el prototipo:** los tiles por cuenta (Nu, Nequi, Efectivo, Bancolombia) sí son reales: la app pinta uno por cada cuenta activa. Se retiraron el nombre inventado "Nu libre" y la línea suelta de Bancolombia. La línea real es "Neto de tarjetas: $X". Se agregaron las dos tarjetas reales que faltaban, "Tarjetas de crédito" (`#tc-deuda-card`) y "Plan de salida de deudas" (`#plan-deudas-card`). Con ellas Inicio ya no cabe en 768 px de alto y hace scroll, como una página normal de escritorio; el tablero se dibuja a 916 px de alto para mostrarlo completo.

## Textos y botones: regla y verificación contra la app (14 nov)

**Regla para la implementación:** si en el prototipo hay un botón, un texto o un dato que la app real no tiene, no se inventa ni se supone: primero se le pregunta a Sebas qué es y si existe. Esto aplica cuando el diseño pase a código y a cualquier pantalla nueva.

**Corregido en el prototipo tras tus respuestas:**

| Prototipo (antes) | Ahora | Motivo |
| --- | --- | --- |
| + Nueva cajita | Agregar cajita | Así se llama en la app |
| Chequear saldo real | Chequeo rápido de cajitas | Texto real del botón |
| Ver en Actividad → y "viene de otro módulo" | Quitados | Inventados |
| Ver las 2 restantes → (Necesita atención) | Quitado; la tarjeta muestra los 3 avisos y el contador dice 3 | En la app la sección se abre y se cierra mostrando u ocultando todos los avisos; ese botón no existe |
| + Ingreso comprometido | Nuevo | Es el mismo botón, con otro texto |
| Editar cupo, corte y pago | Editar tarjeta | Es el mismo botón, con otro texto |

**Atajo Ctrl K:** la búsqueda con atajo de teclado no existe en la app. Se queda como función propia de la versión PC, y solo se muestra cuando hay teclado (por ejemplo con `(hover: hover) and (pointer: fine)`); en pantallas táctiles no aparece. El buscador del encabezado ya tiene el mismo tamaño en todas las pantallas.

**Textos del prototipo que no aparecen en el código (no se cambiaron y no hace falta decidirlos ahora: en la app se conservan sus botones y textos actuales; solo se consultan si al implementar hace falta algo nuevo):**

| Texto en el prototipo | Pantalla | Pregunta |
| --- | --- | --- |
| Abrir CDT / + Abrir CDT | Cajita | ¿Cómo se llama el botón real para crear un CDT? |
| + Agregar ingreso | Análisis | ¿Existe en Análisis? |
| Cargar más | Actividad y Gastos | ¿Las listas cargan más al final, o se muestran completas? |
| Cerrar ✕ y Guardar Wrapped | Wrapped | ¿Son los botones reales de Wrapped? |
| Guardar tasa | Cuenta Nu sin configurar | La tasa se guarda al salir del campo o con Enter; no hay botón |
| Quitar filtros | Cuenta Nu sin configurar | En la app el botón de los filtros es "Limpiar" |
| Registrar deuda | Prestado sin datos | ¿Es el botón real del estado vacío? |
| Registrar pago a Spotify | Spotify | ¿Existe con ese texto? |
| Primero una cuenta | Inicio sin datos | Texto de un botón desactivado; ¿existe ese estado? |

**Verificados contra el código (existen con ese texto):** Ordenar, Archivadas, Perdonar, Pagar completo, Registrar abono, Cobrar, Revisar, Registrar cobro, Ocultar saldos, Pagar tarjeta, Guardar en la alcancía, Registrar compra, Registrar gasto y Nuevo préstamo.

Esta revisión solo compara textos de botones y enlaces; los datos de ejemplo (montos, nombres, tasas) siguen siendo inventados para el prototipo. Si al implementar aparece algo más que no esté en la app, se pregunta antes.

## Diferencias conocidas entre el prototipo y la app (Inicio, 14 nov)

Sebas las señaló sobre Inicio; otras pantallas tendrán diferencias parecidas. Nada de esto se copia del prototipo: en la app se conserva lo que ya existe.

- **Barra de composición del patrimonio** (disponible, CDTs, prestado, deudas): no existe en la app.
- **Botones de acción en "Necesita atención"** (Revisar, Ver, Cobrar): no existen. En la app cada aviso es solo texto y la sección se abre y se cierra.
- **Gráfica de la proyección financiera:** no existe en la app.
- **"Plan de salida de deudas":** en la app solo aparece cuando hay deudas propias; no es una tarjeta fija.
- Los montos, nombres, tasas y porcentajes del prototipo son datos de ejemplo.

Para implementar: tomar del prototipo solo dónde va cada bloque que la app ya tiene (columna principal, riel derecho, orden), y revisar cada pantalla contra la app real antes de acomodarla.

## Ajustes de fidelidad, 15 nov

Criterio aplicado: el prototipo no muestra nada que la app no tenga. Lo que parezca buena idea queda aparte, como idea futura.

- **Prestado sin datos:** se quitó el panel "Cómo funciona" (la app no lo tiene). Las dos listas, Me deben y Yo debo, ocupan todo el ancho; el panel de detalle solo aparece cuando hay una persona seleccionada.
- **Gastos:** se quitó el buscador propio de la lista. La app ya tiene su búsqueda global (Ctrl K en PC), así que un segundo buscador sería duplicado. Idea futura, si se quiere: filtrar la lista de Gastos por texto o categoría.
- **Cajita abierta:** en el código (`abrirDetalleCajita`) la cajita se abre desde su fila dentro del detalle de Nu y muestra saldo, interés del día, nombre editable, Agregar, Retirar y Mover, la tarjeta de Meta, la tarjeta de CDTs y eliminar. No muestra una lista de movimientos de esa cajita. Se quitó del prototipo el panel de movimientos de la cajita.
- **Lista de cuentas en la vista de cajita:** se quitaron las cajitas anidadas bajo Nu. La lista solo tiene cuentas; las cajitas se abren desde el detalle de Nu.
- **Idea futura (no se implementa ahora):** movimientos por cajita, con filtros, dentro de la vista de la cajita.

## Correcciones de fidelidad, 15 nov (noche)

Esta sección reemplaza lo que dijeran antes sobre Inicio.

- **Inicio (prototipo corregido):** se quitó la barra de composición (disponible, CDTs, prestado), los botones de acción en "Necesita atención", la gráfica de la proyección y la tarjeta fija "Plan de salida de deudas" (en la app solo aparece en casos especiales). La proyección queda con su título, los tres valores (3M, 6M, 12M) y el texto de los próximos 30 días.
- **Prestado, nueva variante "solo me deben":** hay datos en Me deben, Yo debo en $0 con su estado vacío, Neto igual a Me deben y la barra de proporción al 100 % a favor. Se quitó el botón "+ Deuda" porque no está verificado en la app.
- **Gastos:** sin el buscador, los chips de categoría y el selector de mes quedan en una sola fila (chips a la izquierda, mes a la derecha), y la tabla sube a esa altura.
- Al implementar, cualquier diferencia entre el prototipo y la app se le pregunta primero a Sebas.

## Actualización del 16 nov: lo que cambió (manda sobre lo anterior si hay diferencia)

**Reglas generales**

- Botón «+» de arriba: es un registro rápido (por ejemplo, un gasto) y no depende de la sección. En todas las pantallas es solo un «+», sin texto. Los botones propios de cada sección (Registrar abono, Agregar cajita, Nueva persona…) van dentro de la pantalla.
- Selección al abrir: en listas de personas (Prestado, Personas, Spotify) no hay nadie seleccionado y el detalle aparece al tocar. Cuentas abre con Nu seleccionada y Encargos con el primero seleccionado.
- Icono de eliminar (papelera) en todas las filas de movimientos, menos en las bloqueadas o automáticas, que conservan el candado.
- El prototipo solo indica cómo acomodar. Si algo del prototipo no existe en la app, se pregunta antes de implementarlo; las ideas buenas van a «ideas futuras».

**Inicio, Gastos y Actividad**

- Inicio: sin barra de composición ni leyenda, sin botones de acción en «Necesita atención» (solo abre y cierra), sin proyección ni Plan de deudas. Las tarjetas de abajo mantienen su altura natural. «Tendencia mensual +$190.000» sigue sin verificar.
- Gastos: los chips quedan a la izquierda y el selector de mes a la derecha, en la misma fila.
- Actividad: se llama «Actividad reciente» (falta cambiar la etiqueta del menú lateral). Es un feed agrupado por fecha, sin buscador, filtros ni mes.

**Cuentas**

- Nu: botones iguales en una fila (Agregar dinero, Retirar dinero, Mover a otra cuenta), luego Tasa EA con «Chequeo rápido de cajitas», luego «Cajitas» con «Agregar cajita».
- Movimientos de una cuenta: buscador (existe en la app), chips por tipo según los que haya (Todos, Ingreso, Retiro, Gasto, Transferencia, Mesada, Préstamo, Abono, Alcancía) y Desde/Hasta.
- Nequi: falta pasar sus botones a los textos reales con el mismo orden que Nu. Pendiente de tu confirmación.
- Móvil: se dibujaron Cuentas, Nu y Nequi en 430 px con el diseño del prototipo. Diferencias frente a la app: lista en filas en vez de tarjetas de 2 columnas, cajitas como tarjetas con barra libre/CDT, y textos de botones. Recomendación: no cambiar el móvil y reutilizar en PC la tarjeta de cuenta de la app.

**Prestado (pestañas)**

- Un solo panel de lista con selector «Me deben · N / Yo debo · N» y el detalle de la persona a la derecha, con más ancho para los movimientos.
- Detalle en «Me deben»: Registrar abono, Pagar completo, Nuevo préstamo, Préstamo con TC. Detalle en «Yo debo»: Registrar pago y Nueva deuda.
- Movimientos en tabla (Fecha, Movimiento, Cuenta, Monto, papelera) con scroll solo en esa zona.
- Pantallas: con persona seleccionada, sin selección (lista a todo el ancho), pestaña Yo debo, solo me deben (Yo debo en 0) y sin datos. Faltan la pestaña «Yo debo» vacía y sin selección.

**Mesada y Encargos**

- Mesada: selector de año segmentado (2024 a 2028), tres resúmenes (recibido, meses pagados, pendiente), tarjetas de Papá y Mamá con «Cuota 2026» y 12 meses en cuadros. El monto dentro de cada mes es una adición del prototipo, no está en la app. Aprobada por ti.
- Encargos: se mantiene la disposición original con el primero seleccionado.

**Personas**

- PC: tarjetas en bloques (una por persona) con saldo neto y etiquetas de dónde aparece; resumen arriba (Me deben, Yo debo, En Spotify); botón «Nueva persona». Sin buscador (no está en la app; queda como idea futura).
- Saldo neto = lo que me deben menos lo que yo debo, sumando préstamos y encargos. Rojo con «−» si yo debo; «Al día» cuando no hay deuda (por ejemplo, quien solo está en Spotify o en Mesada). La línea bajo el nombre dice la relación.
- Ficha de la persona en bloques: cabecera, Me debe / Yo le debo, y un bloque por cada sitio donde aparece (Préstamo, Spotify…), con Editar y Eliminar. Sin selección al abrir; con una seleccionada se oculta el resumen para que quepan las tarjetas.
- Móvil: Personas se abre desde Configuración, por lo que lleva el botón «‹ Configuración» para volver. La lista y la ficha («‹ Personas») usan el mismo diseño en bloques, una columna. Es solo para móvil; en PC va en el menú lateral.

**Verificado con la app (16 nov)**

- Subtítulos de cuentas («Billetera digital», «En mano», «Cuenta de ahorros»): eliminados del prototipo porque no están en la app y no se sabe qué tipo es cada cuenta.
- «Tendencia mensual» en Inicio: existe en la app (`inicio.js`), se deja.
- Etiquetas de las tarjetas de Personas, bloque «En Spotify» y botones Editar/Eliminar de la ficha: se dejan (Personas es un rediseño).
- «Perdonar» en Prestado: existe, pero dentro de la hoja de «Registrar abono» («¿Se lo regalas?», perdona una parte o todo el monto) y el historial lo muestra como «Perdonado». El prototipo no dibuja hojas, así que no aparece; se cubre con el botón Registrar abono. Por decidir: dibujar la hoja como ventana en PC o añadir una fila «Perdonado» de ejemplo.
- Textos sin verificar (Abrir CDT, + Agregar ingreso, Cargar más, Guardar tasa, Registrar deuda, + Deuda): se dejan como están.
- Icono de eliminar: no va en Actividad reciente; sí en el historial de Spotify (agregado); en Personas no aplica (no tiene movimientos); en «movimiento abierto» ya existe el botón Eliminar del panel.

**Ideas futuras**

- Buscador dentro de Personas.
- Mostrar el desglose «+$300.000 / −$100.000» cuando una persona me debe y a la vez le debo.

## Actualización del 17 nov (manda sobre lo anterior: Personas, Tarjetas, scroll y encabezado)

**Personas: ficha con toda la información de la app**

- La ficha conserva lo que la app muestra hoy, en un bloque por cada lugar donde aparece la persona. Cada bloque aparece solo si esa persona tiene esa relación.
- Cabecera: nombre y línea de relaciones (por ejemplo, «Préstamos · 1 encargo · Spotify · Le debo»).
- Préstamos (Ver detalle): pendiente, prestado, abonado, progreso de pago, mayor préstamo con su fecha, veces prestado, relación activa y último movimiento.
- Encargos · N (Ver): total activo, cantidad, encargo mayor (con la persona), mayor entrada con su fecha y una fila por encargo.
- Spotify (Ver módulo): cuota por período, estado del ciclo, total cobrado (n.º de cobros), en el plan (períodos y desde cuándo) y mayor cobro registrado.
- Le debo (Ver detalle): pendiente, recibido, he pagado, progreso de pago, mayor préstamo y último movimiento.
- Esto reemplaza la ficha resumida descrita en la actualización del 16 nov. En PC la ficha mide 440 px y su contenido se desplaza por dentro; en móvil es una sola columna.
- El saldo neto de la tarjeta de lista se calcula como préstamos + encargos − lo que yo debo; la ficha de la app no muestra un neto, así que es un cálculo del diseño.

**Acciones de la ficha: íconos arriba, como en la app**

- La app pone editar, eliminar y otras acciones como íconos arriba del todo en cada sección. El diseño se alinea con eso: en la ficha de Personas (PC y móvil), lápiz y papelera van arriba a la derecha de la cabecera, con descripción al pasar el cursor, y se quitan los botones «Editar» y «Eliminar» de abajo.
- Las acciones principales del contenido (Registrar abono, Pagar, + Compra…) siguen siendo botones con texto.
- Por ahora está aplicado solo en Personas. Pendiente replicarlo en las demás pantallas con esos botones abajo (por ejemplo, el panel de movimiento abierto) y confirmar si la app tiene más íconos arriba (archivar, compartir…).

**Personas: otros estados**

- Todas las pantallas de Personas llevan el resumen de arriba (Me deben, Yo debo, En Spotify) y el botón «Nueva persona».
- Con una sola persona, esa persona queda seleccionada desde el inicio (no hay nada que elegir); la ficha solo muestra los bloques que le corresponden. Con varias, no hay selección al abrir.
- Estados dibujados: sin selección, con persona seleccionada, una sola persona, sin datos, y en móvil lista, persona abierta y sin datos.

**Tarjetas de crédito con varias tarjetas**

- Estructura tomada de la app: resumen «Deuda total en TC» (suma de todas las tarjetas) y «Cupo total»; una tarjeta por crédito con editar y eliminar como íconos arriba a la derecha, deuda actual, cupo disponible («de $X en total»), cupo usado con barra (verde, ámbar sobre 50 %, rojo sobre 80 %) y los botones «+ Compra» y «Pagar» (desactivado si no hay deuda); al final, «+ Agregar tarjeta de crédito».
- Se quitó el panel lateral de «Acciones» (era un texto del prototipo, no de la app). La tarjeta seleccionada (la primera al abrir) muestra a la derecha sus compras y pagos con papelera por fila; esto sustituye al botón «Ver» de la app, que abre el detalle.
- Los datos de las tres tarjetas son de ejemplo. El estado «Pendiente» y las categorías de las compras no están verificados.

**Scroll: una sola zona que se desplaza (opción A, decidida)**

- El menú lateral y la barra superior quedan fijos; se desplaza el contenido de la pantalla como una sola página, sin paneles con scroll propio.
- Con muchas tarjetas, bajan en la columna izquierda. Los movimientos muestran los últimos 10 con «Cargar más».
- Pendiente: dibujar Tarjetas con 6 tarjetas y 30 movimientos para comprobarlo, y decidir si el panel de movimientos queda fijo mientras se baja por las tarjetas. Esta regla anula el scroll interno del panel de movimientos de Prestado.

**Encabezado: logo en el menú y título de la sección**

- En PC, el menú lateral lleva el logo y «Mis finanzas» arriba (identifica la app) y la barra superior lleva el nombre de la sección con la fecha (identifica la pantalla). No se repiten: son dos cosas distintas.
- Hoy la app muestra «Mis finanzas» como título de cada pantalla; en PC eso se reemplaza por el nombre de la sección (en Inicio, «Inicio»). En móvil no cambia.
- En el modo compacto (900 a 1279 px) el menú se reduce a íconos y queda solo el ícono del logo.

**Pendientes de esta ronda**

- Hoja de «Registrar abono» con la opción «¿Se lo regalas?» (Perdonar): decidir si se dibuja como ventana en PC o se añade una fila «Perdonado» de ejemplo.
- Replicar los íconos de editar y eliminar arriba en las demás pantallas.
- Pestaña «Yo debo» vacía y sin selección en Prestado.
- Cambiar la etiqueta del menú «Actividad» por «Actividad reciente» y pasar los botones de Nequi a los textos reales.

## Actualización del 17 nov (noche): Tarjetas con scroll, Tarjetas móvil y nuevo orden del canvas

### Scroll con muchas tarjetas y muchos movimientos (Tarjetas)

- Tablero nuevo: «Tarjetas · muchas tarjetas y movimientos (scroll)», con 6 tarjetas (una al 85 % en rojo) y totales de ejemplo: deuda $4.160.000 y cupo $11.000.000.
- Se aplica la opción A: menú lateral y barra superior fijos; el contenido (resumen, tarjetas y movimientos) se desplaza como una sola zona.
- El panel de movimientos de la derecha queda fijo mientras se baja por las tarjetas. Muestra los últimos 10 movimientos y un botón «Cargar más».
- Aclaración: lo que no gustó antes fue la **barra de scroll**, no el scroll. Por eso la barra va oculta y solo se ve un degradado al fondo que indica que hay más contenido. Pendiente de decidir: ninguna barra, o una barra delgada solo al pasar el cursor.

### Tarjetas en móvil

- Tablero nuevo: «Móvil · Tarjetas de crédito» (430 px): bloque rojo «Deuda total en TC» con el cupo total, una tarjeta por crédito con editar y eliminar arriba a la derecha, deuda actual, cupo disponible con barra, botones «+ Compra», «Pagar» y «Ver», y al final «+ Agregar tarjeta de crédito».

### Nuevo orden del canvas

El canvas sigue ahora el orden del menú lateral, de arriba abajo. Cada sección tiene su fila con una etiqueta numerada. En cada fila, de izquierda a derecha: sin datos → con datos → con algo seleccionado o abierto → variantes. Debajo de la fila de PC va la fila del celular de esa sección (si existe), también de menos a más.

1. Inicio: sin datos, con datos.
2. Cuentas: Nu sin configurar, Nu, cajita abierta, movimiento abierto, Nequi. Celular: lista, Nu, Nequi.
3. Gastos: sin datos, con datos.
4. Tarjetas de crédito: sin datos, con 3 tarjetas, con muchas (scroll). Celular: Tarjetas.
5. Prestado: sin datos, sin persona seleccionada, Me deben con persona seleccionada, pestaña Yo debo, solo me deben.
6. Encargos: sin datos, con datos.
7. Spotify: sin datos, con datos.
8. Mesada de papás.
9. Personas: sin datos, una sola persona, sin persona seleccionada, con persona seleccionada. Celular: sin datos, lista, persona abierta.
10. Plata comprometida: sin datos, con datos.
11. Alcancía: sin datos, con datos.
12. Análisis.
13. Actividad reciente.
14. Wrapped.
15. Configuración.

### Pendientes

- Decidir el comportamiento de la barra de scroll (oculta del todo o delgada al pasar el cursor).
- Cambiar la etiqueta del menú «Actividad» por «Actividad reciente» en todos los tableros.
- Poner en el tablero de Nequi los textos reales de los botones, con la misma disposición que Nu.
- Replicar el patrón de íconos editar/eliminar arriba (hoy solo en Personas) en el resto de pantallas, una vez aprobado.

### Botón «Agregar tarjeta» siempre a la vista (Tarjetas)

- Problema: con el scroll, agregar una tarjeta obligaba a bajar hasta el final de la lista.
- PC: el resumen (Deuda total en TC y Cupo total) queda fijo arriba, fuera de la zona con scroll, y a su derecha va el botón «+ Agregar tarjeta». Así siempre está visible, con pocas o con muchas tarjetas. El bloque punteado «+ Agregar tarjeta de crédito» sigue al final de la lista, como en la app. Aplicado en «Tarjetas» y en «Tarjetas · muchas tarjetas y movimientos (scroll)».
- El «+» verde de la barra superior sigue siendo solo registro rápido, no cambia según la sección.
- Móvil: se añade una fila arriba con el título «Tarjetas de crédito» y el botón «+ Agregar tarjeta», igual que en móvil Personas («Personas» + «+ Nueva persona»), para mantener la coherencia. Pendiente: el usuario evalúa si se ve bien, porque en Personas el botón se complementa con el de volver a Configuración y aquí no existe ese botón.
- Texto del botón «+ Agregar tarjeta»: sin verificar en la app (el texto real es «+ Agregar tarjeta de crédito»).
- Si se aprueba, la misma idea (acción principal en una fila fija arriba) aplicaría a Prestado («Nueva deuda»), Personas («Nueva persona») y Encargos.

### Ajuste: botón de Tarjetas como encabezado de la lista y botón de gasto variable en Gastos

- Tarjetas (PC): el botón junto al resumen no gustó (se veía metido entre las cards grandes). Se revirtió: el resumen vuelve a su forma original. Ahora la lista de tarjetas tiene un encabezado propio, con la etiqueta «Tarjetas» a la izquierda y el botón «+ Agregar tarjeta de crédito» (texto real de la app) a la derecha. Con scroll, el encabezado queda fijo arriba de la columna. El bloque punteado del final se quitó en PC porque el botón del encabezado lo reemplaza. En móvil se mantiene la fila con título y botón.
- Gastos (PC): la app tiene un botón para registrar un gasto variable (en la app va al pie de la lista y solo aparece con datos o en un mes sin gastos), pero el prototipo no lo tenía. Se añade «+ Registrar gasto» en la barra del panel, junto al selector de mes. Texto pendiente de verificar en la app (el estado vacío usa «Registrar primer gasto» y el formulario se llama «Registrar gasto»).
- Pendiente: mostrar en el estado vacío de Gastos la misma acción; ya lo trae («Registrar primer gasto»).

### Barra superior de la app en los tableros móviles

- La app en móvil ya tiene una barra fija arriba: nombre de la app («Mis finanzas»), fecha, ícono de ocultar saldos y el botón «+» de registro rápido. Los tableros móviles no la tenían; ahora todos la incluyen (Cuentas, Nu, Nequi, Personas, Persona abierta, Personas sin datos y Tarjetas).
- Debajo de esa barra va el título de la sección con su acción (por ejemplo «Tarjetas de crédito» + «+ Agregar tarjeta»). Como la barra solo dice el nombre de la app y no el de la sección, el título no es repetido. Costo: unos 52 px más de alto arriba. En Personas se acumulan tres niveles (barra, botón «‹ Configuración» y título con botón).
- Pendiente: el usuario lo compara con la app real y decide si el título de sección se queda, se hace más pequeño o se quita en las pantallas donde ya hay otro encabezado. La barra del prototipo se dibujó a partir de su descripción (no se vio el diseño exacto de la app).

### Prestado en móvil (propuesta)

Cinco pantallas nuevas debajo de la fila de PC de Prestado, todas con la barra superior de la app:

1. Sin datos: título, resumen en $0, pestañas y mensaje «Nadie te debe plata» con «+ Persona».
2. Me deben (lista): resumen (Me deben / Yo debo), barra de neto con porcentajes, pestañas «Me deben · N | Yo debo · N», y una tarjeta por persona con avatar, monto pendiente, barra de lo pagado y flecha. Mismo orden y textos que en PC; «+ Persona» en la fila de la lista.
3. Persona abierta (Me deben): botón «‹ Prestado» para volver, cabecera con el monto, Prestado/Pagó, «Registrar abono» como acción principal a ancho completo, «Pagar completo», «Nuevo préstamo» y «Préstamo con TC» debajo, y los movimientos como lista con papelera.
4. Yo debo (lista): igual que la 2 con la pestaña en rojo y «+ Deuda».
5. Persona abierta (Yo debo): «Registrar pago» y «Nueva deuda».

- En móvil no se selecciona a nadie en la lista: tocar una persona abre su pantalla, como en Personas. Los botones y textos son los mismos de las pantallas de PC.
- Pendiente: el usuario revisa la propuesta. Decidir si el título «Prestado» debajo de la barra se queda, y si la barra de neto con porcentajes se conserva en móvil o se quita para ganar espacio.

### Gastos con muchos gastos (scroll)

Tablero nuevo: «Gastos · muchos gastos (scroll)», a la derecha de «Gastos» en su fila. Ejemplo con 14 gastos fijos y 51 movimientos de noviembre (30 cargados).

- **Variables y movimientos (columna izquierda):** el resumen y la tabla se desplazan como una sola zona. La barra de filtros (con «+ Registrar gasto» y el mes) y los encabezados de columna quedan fijos arriba mientras se baja. Se muestran 10 movimientos; cada «Cargar más» añade 10 (el ejemplo es el estado después de cargar dos veces: «Mostrando 30 de 51»). Un degradado al fondo indica que hay más.
- **Fijos mensuales (columna derecha):** el panel queda fijo y solo su lista se desplaza. El encabezado («10 de 14», barra de progreso) y el botón «+ Agregar gasto fijo» siguen visibles; el degradado inferior avisa que hay más fijos.
- Las barras de scroll van ocultas, igual que en Tarjetas.
- Pendiente de decidir: con muchos fijos, los que vencen pronto quedan al final de la lista (ordenada por día). Opciones: ordenar los pendientes primero o abrir la lista ya desplazada al próximo pago.
- Los datos son de ejemplo.

### Gastos en móvil (propuesta)

Tres pantallas nuevas debajo de la fila de PC de Gastos, con la barra superior de la app:

1. Sin datos: los dos bloques de PC apilados («Sin gastos registrados» con «Registrar primer gasto» y «Sin gastos fijos» con «Agregar gasto fijo»), con sus mismos textos.
2. Movimientos: título «Gastos» con «+ Registrar gasto» a la derecha (mismo patrón de Tarjetas y Personas), resumen (Gastado en noviembre, Variables, Fijos pagados), pestañas «Movimientos · 51 | Fijos · 10 de 14», filtros en una fila que se desliza hacia el lado, selector de mes, 10 movimientos (con etiquetas Fijo y TC) y «Cargar más».
3. Fijos: misma cabecera y pestañas con «Fijos» activa; progreso de fijos pagados, lista de los 14 fijos con «Pagado» o «En N días», y «+ Agregar gasto fijo» al final.

- En PC los fijos son un panel lateral; en móvil no cabe, por eso pasan a una pestaña.
- En móvil el scroll es el de la propia pantalla (no hay zonas internas), así que los tableros muestran el largo completo.
- Los ítems de la lista de movimientos no llevan editar/eliminar visibles (en PC solo aparecen al pasar el cursor); falta decidir cómo se acceden en móvil (tocar la fila, deslizar o menú).
- Pendiente: el usuario revisa la propuesta. Si se prefiere sin pestañas, la alternativa es mostrar los fijos como bloque colapsable arriba de los movimientos.

### Encargos y Spotify en móvil (propuesta)

Cinco pantallas nuevas debajo de las filas de PC de Encargos y de Spotify, todas con la barra superior de la app.

**Encargos**

1. Sin datos: «Sin encargos» con su texto y «Crear encargo».
2. Lista: título «Encargos» con «+ Encargo» a la derecha (en PC este botón iba al pie de la lista), la leyenda «Plata que administras de otras personas guardada aquí», una tarjeta por encargo (nombre, dónde está la plata, monto y flecha) y el total «Total encargos aquí». En móvil no se abre ninguno seleccionado: se toca para abrir.
3. Encargo abierto (Santiago): botón «‹ Encargos» para volver, «No es tuyo» con nombre y monto, «Entrada» como acción principal junto a «Salida» y «Yo puse la plata», cajas «Libre (de él)» y «Comprometido», y los movimientos con papelera. En móvil los movimientos van del más nuevo al más viejo.

**Spotify**

1. Sin datos: «Sin personas en Spotify» con su texto y «Agregar persona».
2. Con datos: título «Spotify» con «+ Integrante», los cuatro indicadores en dos filas (Recaudado este ciclo, Pendiente por cobrar, Ganancia acumulada, Total cobrado), integrantes con barra de avance, cuota y estado («Pagó» o «Pendiente» con «Registrar cobro» debajo), «+ Integrante» y «Configurar costo», historial y «Registrar pago a Spotify» al final.

- En PC el historial de Spotify es un panel lateral; en móvil pasa debajo de los integrantes, en la misma pantalla.
- Pendiente: el usuario revisa. Dudas abiertas: si «Registrar pago a Spotify» debe ir arriba (acción principal) y no al final de una pantalla larga, y si el botón «+ Integrante» se repite arriba y abajo o se deja solo en el título.

## Celular: Alcancía, Análisis y Actividad reciente

Todas con la barra superior de la app (nombre, fecha, ojo y «+») y el título de sección debajo.

- **Alcancía (sin datos):** estado vacío «Sin alcancía activa» con el botón «Iniciar alcancía».
- **Alcancía (con datos):** tarjeta morada «Ahorro sorpresa — saldo oculto» con «$??», «Tiempo activa 46 días» y «Depósitos 5». Debajo, «Guardar en la alcancía», la lista de depósitos con montos ocultos («••••») y papelera, y «Tu progreso ahorrando» (82 días / 2 destapadas) con «Destapar alcancía» al final.
- **Análisis:** una sola columna: balance del mes, ingresos y gastos lado a lado, tasa de ahorro, patrimonio (6 m / 12 m), top categorías, gastos por mes, presupuestos e ingresos fijos.
- **Actividad reciente:** lista agrupada por día (Hoy, 12 nov, 10 nov…) con ícono, concepto, origen y monto; sin papelera porque es solo lectura.

**Por decidir:** en Análisis, si la tasa de ahorro va junto a ingresos/gastos o aparte (ahora aparte); si el gráfico de patrimonio necesita tocar un punto para ver el valor; y renombrar «Actividad» a «Actividad reciente» en el menú.
