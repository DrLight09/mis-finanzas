# Módulo Mesada

Documentación de la sección **Mesada** de `mis-finanzas`. El HTML (pantalla y sheets) vive en `index.html`; la lógica vive en [`js/modules/mesada.js`](./js/modules/mesada.js), un solo archivo con dos partes: la Parte 1 son las reglas de negocio (sin DOM) y la Parte 2 la pantalla. Pensada para volver a leerla en unos meses y entender el módulo sin releer el código: qué problema resuelve, qué reglas no se deben romper, qué datos guarda y por qué, cómo fluye la información, y qué decisiones de diseño se tomaron. Los detalles de implementación (funciones, ids de DOM) aparecen al final, como referencia rápida — no como el foco del documento.

Los bugs ya corregidos y el detalle de cada fix viven en [`changelog/mesada.md`](./changelog/mesada.md), no acá.

---

## 1. Objetivo

Lleva el control de la mensualidad ("mesada") que dan papá y mamá, mes a mes, año a año, incluyendo el caso de pagos parciales donde queda una deuda pendiente por cobrar.

---

## 2. Conceptos importantes

Cada mes, para cada padre, puede estar en uno de estos estados:

| Estado | Punto en la grilla | Qué significa |
|---|---|---|
| **Sin pagar (futuro)** | Gris | Todavía no venció ese mes |
| **Sin pagar (vencido)** | 🔴 Rojo | Ya venció y no hay registro de pago |
| **Pagado completo** | 🟢 Verde | Se registró un pago (igual o mayor a la cuota) |
| **Pago parcial pendiente** | 🟡 Ámbar | Recibiste menos que la cuota **y** quedó marcado que te deben la diferencia |

El caso ámbar es el que resuelve el problema típico: *"me dio 60mil de una mesada de 80mil, me quedó debiendo 20mil, y dice que me los va a dar después."*

**Cuota:** el monto mensual esperado, guardado por año (no por mes). Si un año no tiene cuota propia, hereda la del año anterior más cercano que sí la tenga.

**Pendiente:** la plata que falta por recibir de un mes marcado en ámbar. Se va cerrando con abonos posteriores hasta llegar a `0`.

**Pago con plata de un encargo:** si papá o mamá te dejó plata guardada en un encargo (módulo Encargos), la mesada de un mes puede pagarse con esa plata en vez de que entre plata nueva: se descuenta del encargo y cuenta como recibida. Solo se ofrecen encargos con saldo cuyo **nombre** coincide con papá/mamá (palabra completa o su plural: papá, papi, papito, padre; mamá, mami, mamita, madre; sin importar tildes ni mayúsculas).

**Vencido (día de corte):** papá y mamá tienen plazos distintos — papá vence el día 30 del propio mes, mamá vence el día 1 del mes siguiente.

---

## 3. Reglas que nunca deben romperse

- **Marcar "quedó debiendo" es siempre una decisión explícita del usuario**, nunca automática por el solo hecho de que el monto sea menor a la cuota. Hay meses donde simplemente dan menos plata y no hay deuda real — el sistema no debe asumir que sí la hay.
- **El monto de un mes siempre refleja la plata total ya recibida a la fecha**, incluyendo abonos posteriores del pendiente. Esto mantiene coherentes los totales anuales sin tener que sumar por separado el historial en ningún otro lado.
- **Un mes queda "resuelto" cuando el pendiente llega a `0`**, pero el historial de abonos nunca se borra — queda como comprobante de que hubo un pago parcial en su momento.
- **Las tarjetas de crédito nunca son un destino válido de mesada.** Es plata que entra, no que sale, y no existe forma de "meter" dinero en una TC como si fuera una cuenta de ahorro.
- **Toda plata que entra a una cuenta rastreable (Nequi, efectivo, cajita, cuenta personalizada) deja un movimiento visible en el historial de esa cuenta**, marcado como automático — nunca debe subir un saldo "de la nada".
- **Borrar un registro de mesada revierte la plata en la cuenta exacta donde había entrado**, incluso cuando hubo abonos posteriores del pendiente que fueron a cuentas distintas al pago original. Si se pagó con plata de un encargo, también se le devuelve su saldo.
- **El saldo de un encargo por cuenta es solo una etiqueta interna:** las entradas y salidas de un encargo nunca mueven el saldo real de una cuenta. Por eso, cuando esa plata pasa a ser tuya como pago de mesada, sí se suma a la cuenta destino elegida (y se descuenta al borrar). El destino es independiente de la cuenta del encargo, que solo dice de dónde sale la plata.
- **Pagar con plata de un encargo nunca deja al encargo en negativo:** se valida lo disponible en la cuenta elegida antes de guardar.
- **La cuota se guarda por año, nunca se sobrescribe accidentalmente por un guardado de otra parte de la app.** Solo se persiste como valor explícito cuando el usuario realmente lo cambia en pantalla.

---

## 4. Modelo de datos

Todo vive en `S.mesadas`:

```js
S.mesadas = {
  papa: {
    personaId: "...",                           // opcional: persona de la app que es tu papá (botón «Vincular persona»); lo mismo en `mama`
    cuotas: { "2025": 90000, "2026": 90000 },   // cuota mensual por año
    pagos: {
      "2026-6": {                                // key = "<año>-<mesIndex 0-11>"
        monto: 80000,           // total recibido a la fecha para ese mes
        fecha: "2026-07-05",
        destino: "nu",          // cuenta donde se metió la plata (modo simple) — nunca una TC
        splits: [                              // o bien, un arreglo si se dividió entre varias cuentas
          { fuente: "nequi", monto: 50000, _movimientoSecId: "abc123" },
          { fuente: "cajita:xyz", monto: 30000, _movimientoSecId: "def456" }
        ],
        nota: "",
        _movimientoSecId: "abc123",    // id del movimiento espejo en la cuenta destino (solo modo simple)
        origenEncargo: {        // solo si se pagó con plata de un encargo (ver §2)
          encargoId: "...", movimientoId: "...", nombre: "Papá",
          sumado: true          // la plata se sumó a una cuenta destino (false si el destino quedó vacío)
        },

        // Campos opcionales — solo existen si hubo pago parcial con deuda:
        cuotaEsperada: 80000,        // snapshot de la cuota cuando se marcó pendiente
        pendiente: 20000,            // cuánto falta por recibir (0 = ya saldado)
        pendienteHistorial: [        // abonos posteriores que fueron cerrando `pendiente`
          { monto: 20000, fecha: "2026-07-20", destino: "nequi", nota: "", _movimientoSecId: "ghi789",
            origenEncargo: {...} }   // igual que arriba, si ese abono también salió de un encargo
        ]
      }
    }
  },
  mama: { cuotas: {...}, pagos: {...} }
}

mesadaAnioVista()  // año que se está viendo en la pantalla (nav ← →): NO está en S, vive solo en la pestaña (core/calc-helpers.js); mesadaFijarAnioVista(a) lo cambia
```

**`origenEncargo`:** `movimientoId` es la salida que se creó en el encargo al pagar; borrar el pago (o el abono) la quita de ahí.

**`_movimientoSecId`:** id del movimiento "espejo" generado en la cuenta destino (ver §7). Solo existe si el destino era una cuenta rastreable — si el destino quedó vacío ("No especificar / lo gasté"), no hay `_movimientoSecId` porque no hubo ninguna cuenta que tocar.

---

### Clase de los movimientos (2026-10-09)

Desde 2026-10-09 todo movimiento de ingreso/gasto lleva `clase` (`ingreso` · `gasto` · `neutro` · `ajuste`), escrita al crearlo, y los totales del mes (`Periodo`) la leen en vez de deducirla de etiquetas. Ver `libro-de-movimientos.md` (el libro no clasifica: lo hace `clase`) y `changelog/infraestructura-seguridad.md`.

- El espejo de un pago de Mesada en la cuenta destino (`registrarMovimientoEspejo` con `origen: 'Mesada'`) es `neutro`: el ingreso de la mesada se cuenta una sola vez, en `Periodo.mesadaDelMes` (por la fecha del pago).

### Mes que cubre vs. fecha en que te pagaron

La clave del pago (`"2026-0"` = enero 2026) es el mes que la mesada **cubre**: sirve para saber qué mes está pagado, pendiente o perdido en esta pantalla. El **ingreso**, en cambio, cuenta en el mes de la fecha del pago (`fecha`), igual que cualquier otra plata que entra y que el historial de patrimonio: una mesada de enero que te pagan el 26 de octubre es ingreso de octubre. Cada abono de un pendiente cuenta en su propia fecha. La regla vive en `Periodo.mesadaEntradas()`/`mesadaDelMes()`; sin monto guardado se usa la cuota del año y sin fecha, el mes que cubre.

Al registrar, el sheet «Registrar pago» lo dice bajo la fecha cuando no coinciden y se actualiza al cambiarla: «Corresponde a Ene 2026, pero se cuenta como ingreso de Nov 2026, el mes de la fecha de pago.» (siempre con el nombre del mes, nunca «este mes»; si la fecha cae en el mes que se paga, no aparece nada) (`mesadaAvisoMesPago(key, fecha)` → `#mesadaPagoAvisoMes`). Es solo informativo: pagar con atraso es un caso legítimo.

## 5. Flujo

### Registrar un pago

```
Elegir monto, fecha y destino (o dividir entre varias cuentas)
  (opcional) "Me pagó con plata de un encargo": elegir el encargo y de qué cuenta sale
  ↓
¿Monto < cuota? → aparece el toggle "quedó debiendo"
  ↓
Confirmar
  ↓
Con encargo: validar que hay saldo ahí → crear la salida en el encargo (origenEncargo)
  ↓
Sumar la plata a la(s) cuenta(s) destino + generar movimiento espejo
  ↓
Si quedó debiendo → guardar cuotaEsperada / pendiente / pendienteHistorial: []
```

### Resolver un pendiente

```
Abrir el mes con deuda activa
  ↓
Registrar abono (se recorta automáticamente si supera lo pendiente)
  ↓
Sumar a monto, restar de pendiente, agregar a pendienteHistorial
  ↓
Mover la plata a la cuenta elegida + generar movimiento espejo
```

### Borrar un registro

```
Protección por antigüedad (solo si borrar mueve el saldo de una cuenta o encargo)
  ↓
mesadaAbonosDe(info): [pago original, ...abonos del pendiente] con la misma forma
  (el original = monto − suma de abonos)
  ↓
Para CADA uno, mesadaRevertirAbono():
  • si se pagó con encargo: quitar la salida creada en ese encargo
  • sacar la plata de la cuenta donde entró (o de cada split) y borrar su movimiento espejo
  ↓
Borrar el registro del mes
```

Todas las reversiones de saldo usan `descontarFuente(..., { exacto: true })`: sin piso en 0, para que borrar y volver a registrar un pago no deje la cuenta con un saldo distinto al real (ver `changelog/patrimonio-y-calculos-globales.md`, 2026-09-30). La reversión usa el **monto guardado en el abono**, no el del movimiento del encargo: si esa salida ya no existe, igual se devuelve la plata a la cuenta.

---

## 6. Casos especiales

- **Subir la cuota a mitad de año** puede hacer que meses anteriores del mismo año (ya pagados completos en su momento) aparezcan sugeridos como "¿marcar como pendiente?" al abrir su detalle — porque la cuota se compara siempre contra el valor vigente hoy, no contra la que registrosía ese mes. No corrompe nada (es solo un botón sugerido, nada se marca solo), pero puede ser confuso si no se sabe que pasa esto.
- **Sin destino especificado** ("No especificar / lo gasté"): el mes cuenta igual como recibido en las estadísticas, pero no mueve ningún saldo ni genera movimiento espejo.
- **Un mes registrado con menos plata que la cuota pero nunca marcado como pendiente** (típico de registros viejos): muestra un aviso neutro para marcarlo retroactivamente como deuda, sin perder nada de lo ya guardado.
- **Abono mal cargado:** se puede deshacer un abono puntual del historial de pendiente (con confirmación), revirtiendo su plata, su movimiento espejo, y devolviendo ese monto de `monto` a `pendiente`.
- **La salida de un encargo creada por Mesada no se borra desde Encargos.** Su efecto real vive acá (suma a la cuenta destino + espejo); borrarla desde Encargos devolvería la plata al encargo pero dejaría el pago contándola. `deleteMovimientoEncargo` lo reconoce con `mesadaOrigenDeMovimientoEncargo(movimientoId)` (`calc-helpers.js`; mira los pagos y abonos guardados, no una marca en el movimiento, así que también cubre las salidas anteriores a este cambio) y avisa que se borra desde Mesada.
- **Limitación conocida del match por nombre:** "Papas" (la comida) es indistinguible de "Papás" (plural de papá) y entra como candidato, y un encargo que se llame de otra forma ("Carlos") no aparece. Es solo una opción de una lista; la solución es ponerle al encargo un nombre que diga papá/mamá. Si esto llega a ser un problema real, la alternativa sería guardar un vínculo explícito `S.mesadas[parent].personaId` (se probó el 2026-10-08 y se quitó por no hacer falta; ver `changelog/mesada.md`).
- **Sin encargos cargados:** Mesada consulta a Encargos con guards, sin forzar su carga. Si el módulo todavía no cargó, o no hay un encargo con saldo que coincida con papá/mamá, la opción de pagar con encargo simplemente no aparece.
- **Borrar un pago viejo:** si borrarlo movería el saldo de una cuenta o de un encargo, aplica la protección por antigüedad (ver `docs/proteccion-antiguedad-movimientos.md`): los muy viejos se bloquean y los viejos piden una confirmación específica. Las "operaciones posteriores" que cuentan son los pagos de mesada más nuevos que tocaron alguna de las mismas cuentas. Un pago 100% "Sin especificar" (sin cuenta ni encargo afectados) no tiene nada que proteger y se borra normal.

---

## 7. Movimientos espejo en la cuenta destino

Cuando entra plata de mesada y se elige una cuenta destino, además de sumarle el saldo, mesada deja un **movimiento visible** en el historial de esa cuenta — el mismo mecanismo que usan Prestado, Encargos y Spotify. Aparece con un candado 🔒 y la etiqueta "Automático": indica que vino de otra sección y que solo se puede eliminar desde ahí, no directamente desde el historial de la cuenta.

El `id` de cada movimiento espejo se guarda junto al dato que lo originó (`_movimientoSecId` en el pago simple, en cada `split`, o en cada entrada de `pendienteHistorial`) para poder encontrarlo y borrarlo después sin ambigüedad.

> Cuentas (`getMovimientosCuenta()`) debe leer estos movimientos **únicamente** desde `S.movimientos` — nunca reconstruirlos a partir de `S.mesadas`: cada pago aparecería dos veces, el segundo sin candado.

---

## 8. Decisiones de diseño

- **El sistema de deuda pendiente es autocontenido en el módulo Mesada**, a propósito no conectado con "Me deben" / personas (que ya tiene su propia lógica de sync con papá/mamá en otros módulos como Spotify). Mezclarlos hubiera significado meter mano en ese sync ya delicado sin necesidad. Si en algún momento se quiere que la deuda de mesada aparezca en el perfil de la persona dentro de "Me deben", es una integración aparte, no automática.
- **No existe un toggle de "saldo inicial" para mesada**, a diferencia de Nequi, cajitas y cuentas personalizadas. Ahí tiene sentido porque es la foto de un momento (cuánta plata ya tenías al empezar a usar la app) — pero mesada es un registro de eventos mensuales, no un saldo acumulado, y cada pago ya está aislado por año dentro de su propia clave (`"2025-3"`). Si se necesita registrar un mes del que se sabe que se recibió la plata pero no dónde quedó, se usa **"No especificar / lo gasté"** como destino.
- **La única integración con otro módulo es opcional y por lectura: pagar con plata de un encargo.** Mesada no comparte datos de deuda con Personas ni con "Me deben". Para encontrar el encargo usa solo la coincidencia por nombre (no guarda ningún vínculo), por comodidad puntual: el costo de un vínculo explícito (otra pantalla, otro dato que mantener) no se justificó.
- **La visibilidad de pendientes no se limita a la pantalla de Mesada:** cualquier mes con deuda activa también aparece en "Necesita atención" del dashboard de inicio, para que no se pierda de vista.

---

## 9. Referencia de implementación

**Ubicación:** el HTML de la pantalla y los sheets sigue en `index.html`; los estilos en `styles.css` (clases `.mesada-*`, `.mes-dot*` y el bloque `.ms-*`) y `pc.css`. La lógica vive en `js/modules/mesada.js`, un solo archivo (grupo lazy `Loader.GROUPS.mesada` en `js/core/lazy-loader.js`, sin `<script>` propio) con dos partes: **Parte 1, reglas de negocio** (sin DOM) y **Parte 2, pantalla**. La Parte 2 solo habla con la Parte 1 por su API. Depende de:

- los globals del núcleo (`S`, `save`, `refresh`, `fmt`, `parseMoney`, `hoy`, `uid`, `toast`, `openSheet`/`closeSheet`, `dialogo`, `sumarFuente`/`descontarFuente`, etc.);
- `js/core/calc-helpers.js` (`_ensureMesadas`, `_getCuotaAnio`, `getMesadaData`, `_mesNombreDeKey`, `mesadaOrigenDeMovimientoEncargo`) y `js/core/cuenta-efectos.js` (`registrarMovimientoEspejo`/`borrarMovimientoEspejo`);
- `js/core/events.js` (`Events`) y el motor de split compartido (`js/core/split.js`);
- `encargos.js`, solo de forma opcional y con guards.

**Contrato del dominio:** las funciones que cambian datos **validan todo antes de mutar** (un rechazo nunca deja efectos a medias) y devuelven `{ ok: true, ... }` o `{ ok: false, motivo, ... }` (`datos-incompletos`, `encargo-invalido`, `encargo-insuficiente`, `split-excede`, `sin-pendiente`). No llaman a `save()`, `refresh()` ni `toast()`: eso es de la Parte 2.

**Clicks generados dinámicamente** (botones del detalle y puntos de la grilla) se emiten con `Events.attr('mesada:accion', ...)` y se registran con `Events.registerAll('mesada', {...})`. Los controles estáticos se cablean en las tablas de `_msCablear()`; el bloque "pagó con plata de un encargo" lo cablea cada instancia de `_crearEncargoPicker(prefijo)`.

### Pantalla principal (`#screen-mesada`)

Título «Mesada de papás» con navegación de año (`#anioLabel`, `cambiarAnio(d)`, rango ±2 años; en PC la tira `#anio-tira` vive en la cabecera), resumen (`#ms-total`, `#ms-count`), cuadro «Pendiente» (`#ms-pendiente-banner`, texto en `#ms-pendiente-texto`) y una tarjeta por padre (`.mesada-persona`) con input de cuota (`mesadaMontoPapa`/`mesadaMontoMama`, `data-save-refresh`) y cuadrícula de 12 meses en 4 columnas (cada casilla trae el mes y, debajo, el monto, «debe …» o «sin pagar»). `renderMesada()` solo pinta lo que calcula `mesadaResumenAnio()`. Diseño de referencia y detalle de PC/celular: `docs/version-pc.md` §10 bis.

### Sheets

| Sheet | id del overlay | Campos principales | Función que abre |
|---|---|---|---|
| Registrar pago | `sheet-mesada-pago` | `mesadaPagoMonto`, `mesadaPagoFecha`, `mesadaPagoAvisoMes`, `mesadaPagoDestino`, `mesadaPagoModoSimple`/`mesadaPagoModoDividido`, `mesadaPagoQuedaDebiendo`, `mesadaPagoNota`, `mesadaPagoUsarEncargo` (+ `mesadaPagoEncargoSel`, `mesadaPagoEncargoCuentaSel`) | `abrirRegistrarMesada(parent, key, nombre)` |
| Detalle del mes | `sheet-mesada-det` | `mdTitle`, `mdContent` (armado por JS, con clases `.ms-*`) | `abrirDetalleMesada(parent, key, nombre)` |
| Resolver pendiente | `sheet-mesada-pend` | `mesadaPagoPendienteMonto`, `mesadaPagoPendienteFecha`, `mesadaPagoPendienteDestino`, `mesadaPagoPendienteNota`, `mesadaPagoPendientePreview`, `mesadaPagoPendienteUsarEncargo` (+ `mesadaPagoPendienteEncargoSel`, `mesadaPagoPendienteEncargoCuentaSel`) | `abrirResolverPendiente(parent, key)` |

### Parte 1 — Reglas (sin DOM)

| Función | Qué hace |
|---|---|
| `mesadaResumenAnio(anio, hoy?)` | Estado de los 12 meses de cada padre y totales (recibido, pagados, perdidos, pendientes, esperados). Pura |
| `mesadaMesVencido(parent, anio, mes, hoy)` / `mesadaEstadoMes(info, vencido)` | Regla de vencimiento (papá día 30 del mes, mamá día 1 del siguiente) y estado `pagado`/`pendiente`/`perdido`/`vacio` |
| `mesadaRegistrarPago(p)` | Registra el pago de un mes: valida (encargo, split) y luego aplica |
| `mesadaAbonarPendiente(p)` | Abono a lo pendiente (recorta al pendiente) |
| `mesadaMarcarPendiente(parent, key)` | Convierte retroactivamente un mes cerrado en uno con deuda |
| `mesadaBorrarPago(parent, key)` / `mesadaDeshacerAbono(parent, key, idx)` | Revierten todo el mes / un solo abono |
| `mesadaAbonosDe(info)` | Vista normalizada `[original, ...abonos]` (sin migrar lo guardado) |
| `mesadaRevertirAbono(ab)` | Inverso exacto de `_mesadaAplicarEntrada` para UN abono |
| `_mesadaAplicarEntrada(b, desc, encargo)` | Efecto de UN abono: salida del encargo + suma a cuenta(s) + espejo |
| `_mesadaEntrar` / `_mesadaSacar` | Suma + espejo / resta + borrar espejo (reemplazan a los antiguos `_registrarMovSecundarioMesada`/`_borrarMovSecundarioMesada`) |
| `mesadaEncargosDelParent(parent)` | Encargos candidatos (con saldo y cuyo nombre coincide con papá/mamá) |
| `mesadaDisponibleEncargo(id, cuenta)` / `mesadaCuentasDeEncargo(id)` | Lectura opcional de Encargos con guards |
| `mesadaCuotaDeKey(parent, key)` | Cuota del **año del mes** (no del año visible) |
| `mesadaFuentesDe(info)` / `mesadaTieneCuentaAfectada(info)` | Insumos de la protección al borrar (incluyen las cuentas de los abonos) |

### Parte 2 — Pantalla

| Función | Qué hace |
|---|---|
| `renderMesada()` | Pinta la pantalla a partir de `mesadaResumenAnio()` |
| `clickMesDot`, `cambiarAnio` | Navegación (registrar o detalle según haya datos / ±1 año guardando antes las cuotas) |
| `abrirRegistrarMesada`, `actualizarMesadaPagoPreview`, `mesadaAvisoMesPago`/`actualizarMesadaPagoAvisoMes`, `_syncMesadaPagoDebeWrap`, `confirmarMesadaPago` | Sheet de registrar pago (lee el formulario y llama a `mesadaRegistrarPago`) |
| `abrirResolverPendiente`, `actualizarMesadaPagoPendientePreview`, `confirmarPendienteMesada` | Sheet de pago de lo pendiente |
| `abrirDetalleMesada`, `eliminarMesadaPago`, `marcarMesadaComoPendiente`, `deshacerPendienteMesada` | Detalle y acciones (el borrado aplica la protección por antigüedad antes de llamar al dominio) |
| `_crearEncargoPicker(prefijo, estado, onCambio)` | Widget "pagó con plata de un encargo": una instancia por sheet (`mesadaPago`, `mesadaPagoPendiente`) |
| `_mesadaMostrarError(r, previewId)` | Traduce un rechazo del dominio a mensaje (escapa el nombre del encargo) |

---

## 10. Tests

```
node --test "tests/*.test.js"
```

- la suite `mesada-reglas` de `tests/mesada.test.js` — reglas (Parte 1): forma de lo guardado, validación sin efectos a medias, **ida y vuelta exacta** (registrar/abonar y luego borrar deja `S` idéntico, en 8 escenarios), regresiones de los bugs de `changelog/mesada.md` (2026-10-08), vencimientos, resumen anual, encargos candidatos.
- la suite `mesada-ui` de `tests/mesada.test.js` — la Parte 2 real sobre la Parte 1 real, con el DOM simulado de `tests/support/fake-dom.js`: abrir, escribir, confirmar, previews, detalle (clases y escape).

No cubren el navegador real (layout, CSS, eventos nativos, `html`/`raw` reales): eso sigue requiriendo una pasada manual.

## Borrar un registro

`eliminarMesadaPago(parent, key)` siempre pide confirmación («Borrar registro», con el nombre del padre y el mes y, si el pago movió el saldo de una cuenta o encargo, la advertencia de que se resta). Si además el pago es «viejo» (protección por antigüedad), esa confirmación ya hace de aviso y no se pregunta dos veces; si está bloqueado, solo avisa.
