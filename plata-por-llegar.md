# Plata por llegar

> **Estado: especificación (2026-12-02) — todavía sin implementar.** Reemplaza por completo a `plata-comprometida.md` y a `js/modules/plata-comprometida.js`. Es una reescritura desde las reglas, no desde el código anterior: la app no tiene datos ni usuarios, así que no hay migración. El historial del módulo viejo vive en `changelog/plata-comprometida.md` y no se reescribe.
>
> **Parte A:** contexto (qué falla hoy y cómo se lee el caso de la tía). **Parte B:** la especificación, con la estructura de `plantilla-modulo.md`.

---

# PARTE A — Contexto

## A1. Qué está mal en el módulo actual

Verificado leyendo `docs/plata-comprometida.md`, `js/modules/plata-comprometida.js` (2.055 líneas) y `js/core/patrimonio.js`:

1. **Nació para un solo caso.** Cuatro tipos de destino (Reposición, Gasto pendiente, Abono a deuda, Otro) más flags (`yaSaque`, `yaPague`) y tres campos de cuenta distintos (`cuentaId`, `gastoCajita`, `gastoTcCajita`). Todo eso existe para el reparto del arriendo; un usuario que solo espera un reembolso de 80.000 no entiende nada de eso.
2. **Bache falso en el patrimonio.** Cuando se adelanta plata, el patrimonio cae y no hay activo que lo compense hasta que llega el pago. El propio documento lo admite (§7) y lo dejó como «costo real aceptado».
3. **Supone que todo lo que sobra es del usuario.** No existe el concepto de *de quién es la plata*. En el caso real, los $4.015 de diferencia entre lo que la tía cuenta ($110.000) y lo que costó ($105.985) aparecían como plata sin destino.
4. **Un «gasto» solo puede salir de una cajita o de una tarjeta.** No se puede adelantar desde Nequi ni desde efectivo, que es exactamente lo que pasa con los $100.000 en efectivo.
5. **Sin salida cuando el pago no llega.** Un adelanto sin recuperar queda para siempre (o baja el patrimonio para siempre).
6. **Sin fecha por adelanto.** Solo guarda un booleano; la protección por antigüedad tiene que adivinar la fecha desde `fechaRecibido`/`fechaLlegada`.
7. **«Llega un monto distinto» no está contemplado.** Comisiones o descuentos rompen el reparto.
8. **Ejecución parcial silenciosa.** Cada destino corre en su propio `try/catch`, así que puede quedar un pago a medias con solo un toast de aviso.
9. **Nombre y vocabulario inconsistentes.** «Plata comprometida» ya significa en el glosario «dinero que ya tiene destino», que es otra cosa; el menú y el encabezado tampoco coinciden.

Conclusión: la reescritura completa es justificada. La app no tiene usuarios ni datos, así que no hay migración y se puede corregir el modelo de raíz.

## A2. El caso de la tía, explicado en un minuto

La tía te dice: «de mis $500.000, págame servicios (90), internet (110), abona 200 a lo que te debo y dame 100 en efectivo».

| Línea | ¿Sale plata de tu bolsillo antes de que llegue? | Qué es |
|---|---|---|
| Servicios $90.000 (cajita) | Sí | **Adelanto** |
| Internet (tarjeta; costó $105.985, ella lo cuenta como $110.000) | Sí, $105.985 | **Adelanto** (a crédito) |
| Efectivo $100.000 (Nequi) | Sí | **Adelanto** |
| Abono $200.000 a su deuda | **No** | **Compensación:** cuando llegue, tu «Me deben» baja $200.000 |

Lo adelantado es **$295.985**; eso es lo que la app muestra como «Por cobrar». Tu patrimonio no cambia por adelantar; cuando llega el pago solo cambia por los **$4.015** de diferencia entre lo que ella cuenta y lo que costó, que tú decides si te quedas o se los devuelves.

---

# PARTE B — Especificación

## 1. Objetivo

Anotar dinero que **todavía no llegó pero ya se sabe que va a llegar**, decidir **qué se hace con él** y, si hace falta, **adelantarlo con plata propia**, sin que el patrimonio ni la liquidez mientan mientras tanto y sin perder de vista de quién es lo que sobra.

El módulo se entiende con una sola idea: **«me va a llegar plata y ya sé qué hago con ella»**. Y crece según lo necesite el usuario, en tres niveles de uso que comparten el mismo modelo:

| Nivel | Situación | Qué hace el usuario |
|---|---|---|
| **1. Esperar** | Me van a reembolsar algo, me paga un cliente, vendí algo y me lo pagan el viernes, me devuelven un depósito | Monto, fecha y cuenta. Nada más |
| **2. Adelantar** | Ya puse mi plata mientras llegaba: pagué por alguien, compré algo que me reembolsan | Marca «Ya salió» y de dónde. La app lleva el por cobrar |
| **3. Repartir** | Recibo plata de otra persona y la reparto entre varias cosas (el caso del arriendo de la tía) | Indica que la plata es de otra persona y agrega líneas |

Cada nivel esconde lo que no usa: el dueño es un selector discreto («Plata mía ▾») y el reparto es un botón opcional («Repartir»). El caso de la tía es el más complejo; si el módulo lo resuelve con claridad, los otros dos salen de rebote.

Ejemplos que cualquier usuario reconoce: reembolso de la empresa, pago de un cliente freelance, devolución de impuestos o de una compra, depósito de garantía, «pagué la cuenta y me devuelven», venta de un objeto con pago acordado.

## 2. Conceptos importantes

- **Pago:** el registro central. Monto esperado, fecha estimada, cuenta de llegada y dueño. *(En pantalla: «pago por llegar»; en el código, `plataPorLlegar`.)*
- **Dueño:** de quién es el dinero. «Mío» (reembolso, pago por mi trabajo) o «de [persona]» (cae en mi cuenta pero es de alguien más). Decide quién se queda con lo que sobra, si existe plata ajena en mis cuentas y qué parte puede ser ingreso mío.
- **Línea:** una parte del reparto, con una de tres acciones:

| En pantalla | Valor guardado | Qué hace |
|---|---|---|
| Pagar o entregar | `pagar_o_entregar` | Sale plata hacia algo o alguien. Puede haber salido ya (adelanto) |
| Descontar de lo que me deben | `descontar_deuda` | Parte del pago salda una deuda existente de una persona contigo. **No sale plata de ningún lado** |
| Guardar | `guardar` | Al llegar, una parte queda en una cuenta o cajita tuya. Solo si la plata es mía |

- **Ya salió (adelanto):** la plata de una línea ya salió de un lugar (cuenta, cajita, efectivo o tarjeta) antes de que llegue el pago. Reemplaza a los antiguos «ya saqué» y «ya pagué».
- **Por cobrar:** lo que adelantaste y todavía no te devuelven, valorado a lo que realmente salió. Activo del patrimonio, simétrico a «Me deben» pero atado a un pago concreto.
- **Plata ajena pendiente:** dinero de otra persona que ya llegó a tus cuentas y todavía no salió. Pasivo.
- **Redondeo:** diferencia neta entre lo asignado a las líneas adelantadas y lo que realmente salió.
- **Sin repartir:** monto recibido menos lo asignado a las líneas.
- **Compensación:** lo que hace `descontar_deuda`; no es un adelanto.
- **Borrador:** copia futura de un pago que se repite. No cuenta para nada hasta que se confirma.
- **Estados:** `borrador` → `pendiente` → `recibido` o `no_llego`.

## 3. Reglas que nunca deben romperse

Se numeran R1–R16.

**R1. Lo esperado no es patrimonio ni liquidez.** Mientras no llega, el monto esperado no suma a ninguna cuenta ni a «lo libre». Solo cuenta lo que ya salió (por cobrar), y únicamente en patrimonio.

**R2. Todo adelanto es una decisión explícita del usuario.** Nunca se infiere por fecha, monto o saldo.

**R3. Adelantar no cambia el patrimonio.** La plata sale (o se carga a una tarjeta) y aparece un por cobrar equivalente.

**R4. Por cobrar suma en patrimonio y nunca en liquidez ni en lo libre.** Igual que «Me deben».

**R5. Por cobrar se valora a lo que realmente salió.** El redondeo se reconoce al llegar el pago, nunca antes.

**R6. Un adelanto nunca se cuenta dos veces.** Al llegar, el por cobrar se salda; no se acredita nada más allá de lo que físicamente llegó.

**R7. El redondeo y lo que sobra tienen dueño.** Nunca se asume que son del usuario cuando la plata es de otra persona. El redondeo se pregunta (con opción «recordar para esta persona»); lo sin repartir de plata ajena es del dueño salvo que el usuario diga lo contrario de forma explícita.

**R8. Una tarjeta nunca recibe plata.** Solo recibe una compra (aumento de deuda), marcada `favor`, que **mientras el pago esté pendiente** no cuenta como deuda propia en Salud financiera ni en Análisis. **Al llegar el pago la marca `favor` se retira** (la plata ya está en tus cuentas y esa deuda es tuya de pagar). La deuda de tarjeta cuenta completa en el patrimonio siempre.

**R9. La plata ajena pendiente resta** del patrimonio y de la liquidez, aunque esté físicamente en tu cuenta.

**R10. Un pago que no llega no se queda como por cobrar para siempre.** Hay alerta de vencido y solo se cierra con una decisión explícita (§6.5).

**R11. Un borrador no cuenta para nada** (encabezado, patrimonio, liquidez, alertas de «por llegar») hasta que se confirma. Nunca se confirma solo.

**R12. Un adelanto no es gasto y su reembolso no es ingreso.** Solo es ingreso o gasto tuyo lo que realmente cambia tu patrimonio. Los totales del mes leen `clase` (§5.2).

**R13. Eliminar o deshacer revierte exactamente lo que se generó**, en cualquier estado, con protección por antigüedad.

**R14. «Llegó» es todo o nada.** Primero se valida (topes, cuentas, deudores), después se escribe. No quedan pagos a medias. Si algo falla, la hoja dice qué línea y deja corregirla.

**R15. Todo efecto sobre saldos pasa por la puerta única del libro** (`js/core/cuentas-fuentes.js`). Nadie escribe `saldo` directamente; las reversiones se registran con `tipo: 'reversion'`.

**R16. Descontar de lo que me deben apunta a una deuda existente y tiene tope.** Nunca se abona más que el saldo pendiente, ni al crear ni al llegar. Si el dueño es una persona, solo puede abonar a **su propia** deuda.

## 4. Modelo de datos

Todo vive en `S.plataPorLlegar[]`. Los valores de `estado`, `accion`, `origen` y `como` son constantes en `js/core/estado.js`, nunca texto suelto en otros archivos (`tests/convenciones.test.js`, prueba 5).

```js
{
  id: 'uuid',
  desc: 'Arriendo',
  estado: 'pendiente',              // 'borrador' | 'pendiente' | 'recibido' | 'no_llego'
  montoEsperado: 500000,
  fechaEsperada: '2026-12-10',
  cuentaLlegada: 'cuenta:nequi',    // formato de fuentes. Nunca una tarjeta (R8)
  duenoPersonaId: 'uuid' | null,    // null = plata mía
  creadoEn: '2026-12-01',
  repite: { frecuencia: 'mensual', dia: 10 } | null,
  borradorDeId: null,               // id del pago del que es copia, si es borrador
  gastoOrigenId: null,              // id del gasto, si nació desde Gastos

  lineas: [ /* ver abajo */ ],

  // Solo si estado === 'recibido':
  recibido: {
    fecha: '2026-12-10',
    monto: 500000,
    cuentaId: 'cuenta:nequi',
    redondeoPara: 'mio' | 'dueno',        // decidido al llegar
    sinRepartirPara: 'mio' | 'dueno',
    movimientoIds: ['uuid', ...]          // lo que escribió «Llegó», para revertir exacto
  },

  // Solo si estado === 'no_llego':
  resolucion: {
    fecha: '2026-12-20',
    porLinea: [ { lineaId: 'uuid', como: 'asumido' | 'prestado', monto: 105985, deudorId: 'uuid' | null } ]
  }
}
```

```js
// Una línea
{
  id: 'uuid',
  accion: 'pagar_o_entregar',       // 'pagar_o_entregar' | 'descontar_deuda' | 'guardar'
  desc: 'Internet',
  monto: 110000,                    // lo asignado a esta línea
  origen: 'usuario',                // 'usuario' | 'sin_repartir' | 'redondeo' (líneas automáticas, ver §6.4)

  // Solo 'pagar_o_entregar':
  aQuien: 'uuid-persona' | null,    // opcional, informativo
  salio: {                          // no existe mientras la línea es solo un plan
    desde: 'tc:uuid',               // 'cuenta:…' | 'cajita:…' | 'efectivo' | 'tc:…'
    fecha: '2026-12-01',
    monto: 105985,                  // lo que realmente salió (por defecto = monto)
    despuesDeLlegar: false,         // true si salió una vez recibido el pago (baja plata ajena, no crea por cobrar)
    movimientoId: null,             // la salida en el libro (si no fue tarjeta)
    compraTcId: 'uuid'              // la compra en la tarjeta (si fue tarjeta), marcada favor
  } | null,
  reponerAlLlegar: true,            // si salió de cuenta, cajita o efectivo: devolver la plata a su origen al llegar

  // Solo 'descontar_deuda':
  deudorId: 'uuid',                 // deuda existente en S.deudores. Este módulo nunca crea deudores al registrar un pago

  // Solo 'guardar' (solo si duenoPersonaId === null):
  cuenta: 'cajita:uuid'             // o cualquier cuenta propia distinta de la de llegada
}
```

**Notas por campo**

- **`duenoPersonaId`** referencia a Personas. En el flujo, si la persona no existe se crea ahí mismo sin salir del asistente.
- **`salio` es un objeto, no un booleano.** Guarda fecha y ids de lo que generó. Así revertir es exacto y la antigüedad se mide con el dato real.
- **`salio.monto`** es el costo real de la línea: solo se conoce cuando la plata sale, así que vive ahí. **Redondeo** = Σ (`monto` de la línea − `salio.monto`) de las líneas adelantadas; **por cobrar** = Σ `salio.monto` de los pagos `pendiente`.
- **`reponerAlLlegar`** vale `true` por defecto; no aplica a tarjetas. Es editable en la hoja «Llegó» (por ejemplo, si adelantaste en efectivo y prefieres que la plata se quede en Nequi). No afecta al patrimonio, solo a dónde queda la plata.
- **`origen`** distingue las líneas escritas por el usuario de las generadas al llegar para lo que sobra y es del dueño.
- **Preferencia por persona:** la ficha guarda opcionalmente `quedarseConRedondeos`, el «recordar para ella». Revisar `personas-modelo-unico.md` antes de agregar el campo (abierta A6).

**Validaciones al guardar**

- Σ `lineas[].monto` ≤ `montoEsperado`.
- `cuentaLlegada` no puede ser una tarjeta; `salio.desde` sí (se carga una compra, no un depósito). Tras llegar, un adelanto nuevo ya no puede salir de una tarjeta.
- `descontar_deuda`: `monto` ≤ saldo pendiente del deudor; si el dueño es una persona, el deudor es esa persona.
- `guardar` solo con dueño propio.
- Con dueño propio, no hay líneas `pagar_o_entregar` sin `salio` (ver §9).
- `salio.monto` ≥ 0; puede ser mayor que `monto` (redondeo negativo).

## 5. Contabilidad: qué pasa con cada paso

### 5.1 Efecto de cada momento

| Momento | Cuentas | Patrimonio | Disponible |
|---|---|---|---|
| Crear un pago (sin adelantos) | Nada | Nada | Nada |
| Marcar «Ya salió» (antes de llegar) | Sale `salio.monto` de `desde`. Si es tarjeta, se carga una compra marcada `favor` | **0** (la cuenta baja, por cobrar sube igual) | Baja si salió de cuenta o cajita; **no cambia** si fue a tarjeta |
| Desmarcar «Ya salió» | Se revierte exactamente | 0 | Se revierte |
| Confirmar un borrador | Nada | Nada | Nada |
| **Llegó** | Entra `recibido.monto`, repartido por línea (abajo) | **+ redondeo neto** (y lo que sobre, si es tuyo) | Sube por lo que quedó libre |
| «Ya salió» después de llegar (entregar plata ajena) | Sale de la cuenta | 0 (ajena baja, cuenta baja) | 0 |
| **No llegó → Asumirlo** | El por cobrar pasa a gasto propio | **− lo no recuperado** | Nada (nunca contó) |
| **No llegó → Pasarlo a Prestado** | El por cobrar pasa a «Me deben» | 0 | Nada |
| Eliminar | Se revierte todo lo generado | Vuelve al valor anterior al pago | Ídem |

**«Disponible» y «Neto de tarjetas».** En Inicio, *Disponible* es lo que hay en cajitas libres y cuentas, sin restar tarjetas (a propósito); *Neto de tarjetas* es Disponible menos la deuda **total** de las tarjetas, incluida la parte `favor` (verificado en `inicio.js`: `neto = disp − deudaTCTotal`). Donde este documento dice «liquidez» se refiere a esas lecturas y a `calcLiquidez()`. El módulo no cambia ninguna de esas fórmulas: solo garantiza que **por cobrar no entre en ninguna**.

**Qué hace «Llegó» con el dinero.** El depósito real es uno solo (`recibido.monto` en `cuentaLlegada`), pero se registra **un movimiento por parte**, con la misma fecha y el mismo `pagoId`, para que cada uno lleve su propia `clase` y la suma sea el depósito:

- Cada línea `pagar_o_entregar` con adelanto: reposición de `salio.monto` al origen. Si el origen es la cuenta de llegada, no hay nada que mover; si es otra cuenta o cajita (y `reponerAlLlegar`), entra ahí; **si es tarjeta no entra nada**: la deuda sigue siendo real y se paga por el flujo normal de la tarjeta, y **su compra deja de ser `favor`** (pasa a deuda propia, cubierta con la plata que acaba de llegar).
- Cada línea `descontar_deuda`: el abono se registra en `S.deudores` y la plata queda en la cuenta de llegada.
- Cada línea `guardar`: entra a la cuenta o cajita elegida.
- Redondeo neto y sin repartir: a ti (ingreso) o, si son del dueño, se materializan como líneas automáticas por entregar (§6.4).
- Líneas `pagar_o_entregar` sin adelanto (solo existen con dueño ajeno): la plata queda en la cuenta de llegada como **plata ajena** (R9) hasta que se entregue.

### 5.2 Clase de cada movimiento

La clase se escribe al crear el movimiento (`ingreso`, `gasto`, `neutro`, `ajuste`) y `Periodo` la lee. Regla general: **solo es ingreso o gasto tuyo lo que realmente cambia tu patrimonio.**

| Movimiento | Clase |
|---|---|
| Salida de un adelanto («Ya salió» antes de llegar) | `neutro` |
| Reposición de lo adelantado, al llegar | `neutro` |
| Compensación de deuda (`descontar_deuda`) | `neutro` |
| Plata de otra persona que llega | `neutro` |
| Entrega o pago hecho con plata de otra persona | `neutro` |
| Gasto reembolsable registrado desde Gastos, mientras haya por cobrar | `neutro` |
| Parte tuya que no repone nada (`guardar`, sin repartir tuyo) | `ingreso` |
| Redondeo neto positivo que te quedas | `ingreso` |
| Redondeo neto negativo que absorbes | `gasto` |
| **No llegó → Asumirlo** | `gasto`, con la fecha del día en que se resuelve |

El redondeo se calcula **en neto sobre todo el pago**, no línea por línea.

### 5.3 Caso de referencia: los $500.000 del arriendo

Pago de 500.000, dueño la tía (que te debe 300.000), cuenta de llegada Nequi, «me quedo con los redondeos».

| Línea | Acción | Asignado | Ya salió de | Salió realmente |
|---|---|---|---|---|
| Servicios | Pagar o entregar | 90.000 | Cajita «Servicios» | 90.000 |
| Internet | Pagar o entregar | 110.000 | Tarjeta Nu | **105.985** |
| Abono a su deuda | Descontar de lo que me deben | 200.000 | — (compensación) | — |
| Efectivo | Pagar o entregar | 100.000 | Nequi | 100.000 |

Sin repartir: 0. Por cobrar tras adelantar: 90.000 + 105.985 + 100.000 = **295.985**. Redondeo: (110.000 − 105.985) = **4.015**.

| | Nequi | Cajita | Deuda Nu | Me debe | Por cobrar | Patrimonio | Disponible | Neto de tarjetas |
|---|---|---|---|---|---|---|---|---|
| Tras adelantar | −100.000 | −90.000 | +105.985 | 0 | +295.985 | **0** | −190.000 | −295.985 |
| Tras llegar | +310.000 | 0 | +105.985 | −200.000 | 0 | **+4.015** | +310.000 | **+204.015** |

Verificación del depósito: 90.000 (a la cajita) + 100.000 (reposición de la línea en efectivo, queda en Nequi) + 105.985 (línea de tarjeta, queda en Nequi) + 200.000 (abono) + 4.015 (redondeo) = **500.000**. Ingreso del mes: +4.015. Gasto del mes: 0.

El texto en pantalla debe decirlo en palabras: *«Hoy: tu cajita Servicios baja $90.000 · tu tarjeta Nu sube $105.985 · Nequi baja $100.000. Cuando llegue: la cajita recupera $90.000 · tu tía te debe $200.000 menos · sigues debiendo $105.985 en Nu · te quedan $4.015.»*

## 6. Flujos

### 6.1 Crear un pago

```
Camino rápido:  descripción · monto · fecha · cuenta de llegada · [Plata mía ▾]
  ↓
Guardar → 'pendiente'  (sin reparto: todo queda «sin repartir»)

Camino completo:  lo anterior + «Repartir»
  ↓
Agregar líneas (Pagar o entregar / Descontar de lo que me deben / Guardar)
  «Pagar o entregar»: ¿ya salió? → ¿de dónde? → ¿cuánto salió realmente?
  Barra en vivo:  Llegan 500.000 · Repartido 500.000 · Sin repartir 0 · Redondeo 4.015
  ↓
Pantalla «Así queda todo» (antes de guardar): Hoy / Cuando llegue / Tu patrimonio
  ↓
Guardar → 'pendiente'. Los adelantos marcados mueven plata y crean por cobrar en este momento.
```

- Defaults: cuenta de llegada = la última usada; dueño = mío; si el dueño es una persona con «recordar redondeo», se aplica lo guardado.
- **Costo en una línea:** campo principal «Cuánto costó» (lo que realmente salió, solo cuando ya salió) y, como asignado, «Cuánto te lo cuenta ___». Si solo se llena uno, son iguales. Con 105.985 y 110.000, el redondeo de 4.015 aparece solo en la barra.
- **Las tres situaciones de la pantalla vacía** abren el mismo flujo ya orientado: *«Me van a reembolsar algo»* (pregunta si ya pusiste tú esa plata), *«Pagué por alguien y me lo devuelven»* (idem, con `aQuien`) y *«Recibo plata y la reparto»* (abre con dueño = otra persona y «Repartir» desplegado).

### 6.2 Ver un pago

Cada pendiente es un **checklist**: «Llega el 10 (en 8 días) · Adelantado $295.985 de $500.000», cada línea con **Ya salió ✓** o **Pendiente**, y un botón grande **Llegó**. El ✓ se marca ahí mismo, sin hoja aparte.

### 6.3 Marcar que algo ya salió

```
Tocar la línea → «¿De dónde salió?» (cajita · cuenta · efectivo · tarjeta) → «¿Cuánto salió realmente?»
  ↓
Pendiente → Ya salió:
  cuenta, cajita o efectivo → sale salio.monto (neutro) y sube por cobrar
  tarjeta                   → se carga una compra marcada favor y sube por cobrar
Ya salió → Pendiente: se revierte exactamente (salio.movimientoId / compraTcId)
```

Las reversiones que restan saldo usan `descontarFuente(..., { exacto: true })`, sin piso en 0. **Después de llegar**, el mismo interruptor sirve para entregar la plata ajena: la salida es `neutro`, `salio.despuesDeLlegar = true` y baja la plata ajena pendiente. No se puede desmarcar un adelanto de **antes** una vez recibido el pago (hay que eliminar y rehacer).

### 6.4 Llegó

```
«Llegó» → hoja con: monto recibido (editable) · fecha · cuenta de llegada
  ↓
Recibo en palabras (formato del paso «Así queda todo»)
  + para cada línea adelantada: casilla «Devolver a [origen]» (reponerAlLlegar)
  + si hay redondeo y el dueño es una persona: «¿El redondeo es tuyo?» [recordar para ella]
  + si hay sin repartir y el dueño es una persona: «Se le entrega a ella» [cambiar: es mío]
  ↓
Validar todo (R14): topes de deuda, cuentas que existan, deudor vigente. Si algo falla: se señala la línea y se corrige ahí
  ↓
Escribir los movimientos de §5.1 → estado 'recibido'
  ↓
Lo que sobra y es del dueño se vuelve una línea automática pagar_o_entregar sin salio (origen: 'sin_repartir' | 'redondeo')
  → queda como plata ajena pendiente y se entrega con el interruptor «Ya salió»
  ↓
«¿Se repite cada mes?» (si todavía no se había decidido)
```

**Si llega un monto distinto** (comisiones, descuentos):

- **Llega más:** el exceso es «sin repartir» (R7).
- **Llega menos:** el faltante se propone, **editable en la misma hoja**, en este orden: (1) lo sin repartir, (2) el redondeo, (3) las líneas `descontar_deuda` (la deuda simplemente queda más alta; no se pierde plata de nadie). La app **nunca recorta un adelanto por su cuenta**: si todavía falta, el usuario recorta líneas o declara «No llegó» por esa diferencia (§6.5).
- **Pagos en partes:** fuera de la primera versión. Se registran dos pagos por llegar.

### 6.5 No llegó

Un pendiente cuya fecha ya pasó genera una alerta de **vencido** («¿Llegó?»): **Llegó**, **Sigue pendiente** (nueva fecha) o **No va a llegar**. En este último caso, **por cada adelanto no recuperado** el usuario elige (con un atajo «aplicar a todas»):

| Opción | Efecto |
|---|---|
| **Asumirlo yo** | El por cobrar pasa a gasto propio (`gasto`, fecha de hoy). La marca `favor` se retira de la compra a tarjeta: pasa a ser deuda propia |
| **Pasarlo a Prestado** | Crea un «Me deben» con esa persona (por defecto, el dueño). El patrimonio no cambia. La marca `favor` se mantiene |

Es la **única** acción del módulo que crea un deudor, y solo por elección explícita. Nunca se crea uno al registrar un pago.

### 6.6 Repetir cada mes

Al marcar «Repetir» (al llegar o desde el detalle) se crea un **borrador** del mes siguiente: mismas líneas y montos, sin `salio`, `fechaEsperada` = mismo día del mes siguiente (si no existe, el último), `borradorDeId` apuntando al original. Solo hay un borrador abierto por serie. El usuario ajusta montos y lo confirma → `pendiente`. Desde el borrador se puede dejar de repetir.

### 6.7 Eliminar

```
Calcular qué hay que revertir:
  recibido                  → movimientos de la llegada (recibido.movimientoIds) y todos los adelantos y entregas
  pendiente con adelantos   → solo los adelantos marcados
  pendiente sin efectos     → borrar sin más
  no_llego                  → la conversión (gasto o Me deben) y los adelantos
  borrador                  → borrar sin más
  ↓
Chequear antigüedad (config.proteccionAntiguedad.plataPorLlegar): puede bloquear o avisar. Se usa salio.fecha de cada adelanto y recibido.fecha
  ↓
Confirmar (el texto explica qué se revierte) → revertir → quitar de S.plataPorLlegar
```

## 7. Puertas de entrada y fronteras con otros módulos

**Dónde se crea**

1. El **«+» de agregar:** «Me van a pagar algo» (camino rápido).
2. **Gastos:** un interruptor **«Me lo van a devolver»** que hace una sola pregunta: *¿ya sabes cuánto y cuándo te pagan?* Si sí → crea un pago `pendiente` con una línea ya marcada `salio` desde la fuente del gasto (el gasto queda `neutro` mientras haya por cobrar). Si solo «me debe» → va a **Prestado**. Nunca crea deudores.
3. **Pantalla vacía** con tres ejemplos (§6.1).
4. **Menú «Más»:** el ítem se copia estático a `index.html`; el ítem que dispara la carga lazy tiene que existir antes de que el módulo cargue.

**Fronteras**

| Módulo | Cuál es la diferencia |
|---|---|
| **Prestado** | Prestado es un préstamo abierto a una persona. Plata por llegar es un adelanto atado a un pago concreto, con monto y fecha, que se resuelve solo al llegar. Los dos únicos cruces son explícitos: `descontar_deuda` apunta a una deuda existente, y «No llegó → Pasarlo a Prestado» crea una |
| **Encargos** | Encargos administra de forma continua plata de un tercero (sin mezclarla con la tuya; su `cuenta` es metadata y no se resta del patrimonio). Plata por llegar con dueño ajeno es **un pago concreto** que sí entra a tu saldo y sí resta mientras no salga. Son mecanismos distintos a propósito; si el usuario ya lleva un encargo de esa persona, la entrega no se mezcla con él |
| **Ingresos fijos (cobros)** | El sueldo y los ingresos periódicos del mes viven en `js/core/cobros.js`. Plata por llegar es para plata **puntual o irregular** que se quiere seguir hasta que llegue; la repetición mensual existe para casos como el arriendo de la tía, no para sueldos |
| **Gastos** | El reembolso de un gasto ya registrado, sin usar el interruptor, entra como ingreso (el gasto ya contó). El interruptor existe justamente para no inflar ambos |

## 8. Pantalla y alertas

**Encabezado.** Tres cifras:

| Etiqueta | Qué suma |
|---|---|
| Por llegar | `montoEsperado` de los pagos `pendiente` (no borradores) |
| Ya adelantado | Por cobrar |
| Te queda al llegar | Redondeo que te quedas + sin repartir que es tuyo |

**Lista.** Pendientes como checklist; luego los recibidos con líneas por entregar («Plata de otros en tus cuentas: $X»); luego los borradores, claramente separados.

**Alertas** («Necesita atención» y notificaciones push, `scripts/notificaciones/checks.js`): un pago que llega en ≤3 días · un pago **vencido** (lleva directo a «Llegó / No llegó») · plata ajena en tu cuenta con líneas por entregar · un borrador a ≤3 días sin confirmar. Los borradores solo generan esta última.

**Inicio y patrimonio.** El desglose del patrimonio muestra «Por cobrar» como una línea más de activos (solo si es > 0), y `patrimonioFormulaTexto()` lo menciona en el mismo caso.

## 9. Casos especiales

- **Llega un monto distinto:** ver §6.4.
- **Llega en partes:** no soportado en la v1; se registran dos pagos.
- **Reembolso de un gasto propio (desde Gastos):** el gasto es `neutro` mientras está por cobrar; al llegar, queda neutro. Si no llega y se asume, se registra el gasto en ese momento (A2).
- **Plata mía sin ejecutar:** con dueño propio no hay líneas sin `salio`. Lo que no salió y es tuyo es plata libre al llegar. Si quiere separarse, está `guardar`.
- **Sin ninguna línea:** todo es «sin repartir» y sigue las reglas de §6.4.
- **Descontar de una deuda por más de lo que debe:** se rechaza al guardar. Si era válido al crear y el saldo bajó antes de llegar, al llegar el exceso va a «sin repartir» con aviso.
- **Línea con tarjeta:** al llegar no se repone nada; la deuda de la tarjeta sigue siendo real. El recibo avisa: «Sigues debiendo $110.000 en Nu».
- **Desmarcar un adelanto saldado:** no se puede después de recibir; hay que eliminar el pago y rehacerlo.
- **Borrador con fecha vencida:** no genera alertas ni cuenta en nada; solo aparece en su lista.
- **El deudor desapareció antes de llegar:** «Llegó» no escribe nada y señala la línea (R14).
- **Persona inexistente:** se crea en el momento sin salir del asistente.

## 10. Decisiones de diseño

- **¿Por qué tres acciones y no los cuatro tipos de antes?** Reposición, gasto con cajita, gasto con tarjeta y adelanto eran lo mismo: la plata salió de un lugar y vuelve cuando llega el pago. Lo único distinto es descontar de una deuda (no sale plata) y guardar. Con una sola pregunta, *¿ya salió y de dónde?*, desaparecen los flags y los tres campos de cuenta.
- **¿Por qué el adelanto es un activo «por cobrar» y no una caída del patrimonio?** El módulo anterior lo descartó para no tocar la función más central; hoy el costo es menor y el beneficio mayor: no hay datos que migrar, `meDeben` ya es un activo (por cobrar es su gemelo), la deuda de tarjeta ya cuenta completa como pasivo (no hay doble conteo) y los tests de «fuente única» lo cubren. Esto **revierte una decisión documentada** y obliga a actualizar `proyeccion-financiera.md`.
- **¿Por qué por cobrar no suma en la liquidez?** Mismo criterio prudente de «Me deben»: lo que te deben no es disponible hasta que llega.
- **¿Por qué la compensación de deuda no es un adelanto?** Porque no sale plata de ningún lado. Es la parte del pago que se cancela contra algo que ya te debían.
- **¿Por qué el dueño es el campo central?** Decide quién se queda con lo que sobra, si lo que llegó cuenta como ajeno y qué parte es ingreso tuyo. El módulo anterior asumía que todo era del usuario.
- **¿Por qué el costo real vive en `salio`?** Porque solo se conoce al pagar. Si se valorara al monto asignado, el patrimonio mostraría una ganancia antes de cobrar; reconocer el redondeo al llegar mantiene la prudencia de R1.
- **¿Por qué se pregunta el redondeo en vez de asumir el dueño?** El caso real confirma que era del usuario; la app no puede adivinarlo. Se pregunta una vez y se recuerda por persona.
- **¿Por qué «Llegó» es todo o nada?** Un pago cuyo reparto se ejecutó a medias es peor que uno no ejecutado. Se valida primero y se escribe después.
- **¿Por qué el faltante se propone pero no se impone?** Por R2 y R7: la app no decide qué se pierde. Solo propone el recorte inocuo.
- **¿Por qué la plata ajena sigue restando?** `calcLiquidez()` ya la suma a las obligaciones; si el modelo nuevo la quitara, la liquidez mostraría libre plata que es de otra persona.
- **¿Por qué la tarjeta no necesita cajita intermedia?** Con por cobrar, la compra y su por cobrar se compensan; al llegar, la plata cae en la cuenta como cualquier otra y la deuda se paga por el flujo normal. Una regla menos.
- **¿Por qué las bolsas por entregar son líneas?** Un solo mecanismo (el interruptor «Ya salió») sirve para entregar lo pedido, lo que sobra y el redondeo del dueño. No hay un campo aparte que mantener.
- **¿Por qué no hay líneas sin ejecutar con plata propia?** Eran un estado sin efecto (ni mueve plata ni es ajeno). Para apartar plata propia está `guardar`.
- **¿Por qué el borrador no cuenta?** Una repetición que se confirma sola inflaría el encabezado y el por cobrar con plata que quizá no llegue.
- **¿Por qué sin pagos en partes?** Cada parcial multiplica los casos de redondeo, por cobrar y reversión; se reevalúa con uso real.
- **¿Por qué se reescribió en vez de adaptar?** El módulo anterior no admitía pagar con cuenta o efectivo, tenía un bache falso documentado y un bug silencioso ya corregido (`changelog/plata-comprometida.md`, 2026-09-10). Se conservan sus reglas y su costumbre de probar; no su código.
- **¿Por qué «Plata por llegar»?** Lo dice sin traducir. «Plata comprometida» ya significaba en el glosario «dinero que ya tiene destino», que es otra cosa.

## 11. Casos de prueba

Se escriben **antes** que la pantalla. Los números salen de §5.3.

| # | Caso | Resultado esperado |
|---|---|---|
| T1 | **Los $500.000 del arriendo**: crear, adelantar las tres líneas, llegar | Tras adelantar: por cobrar 295.985, patrimonio Δ 0, Disponible −190.000, Neto de tarjetas −295.985, ingreso y gasto del mes 0. Tras llegar: patrimonio Δ **+4.015**, por cobrar 0, deuda de Nu +105.985 (ya sin favor: deuda propia), «me debe» −200.000, ingreso +4.015, gasto 0, Disponible +310.000, Neto de tarjetas +204.015, cajita igual que al inicio |
| T2 | **No llegó**, adelantos de T1 sin recuperar | *Asumirlo:* patrimonio −295.985, gasto +295.985 (fecha de hoy), compra de Nu sin favor. *Pasarlo a Prestado:* «me debe» +295.985, patrimonio Δ 0, favor se mantiene |
| T2b | **No llegó mixto** | Asumir internet y pasar el efectivo a Prestado: cada línea aplica su efecto y la suma coincide con T2 |
| T3 | **Llega menos:** 450.000 | Faltante 50.000: redondeo 4.015 → 0, abono baja 45.985 (queda 154.015), adelantos intactos, patrimonio Δ 0, ingreso 0. Si el usuario edita la propuesta, se respeta |
| T3b | **Llega menos de lo que cubren sin repartir, redondeo y abonos** | La app no toca ningún adelanto; exige ajustar líneas o resolver «No llegó» por la diferencia |
| T4 | **Llega más:** 520.000 | Los 20.000 extra son del dueño: línea automática por entregar. Patrimonio Δ +4.015, liquidez sin cambio por esos 20.000 |
| T5 | **Eliminar después de recibir** (T1) | Todo vuelve al estado anterior: saldos, deuda de Nu, «me debe» (300.000), por cobrar, ingreso y gasto |
| T6 | **Borrador** tras T1 | Fecha 2027-01-10. Encabezado, patrimonio, liquidez y alertas no cambian. Al confirmar pasa a «Por llegar» 500.000 y por cobrar sigue en 0 hasta marcar «ya salió». Día 31 → último día del mes siguiente. No hay un segundo borrador si el primero sigue abierto |
| T7 | **Plata ajena sin ejecutar:** dueño persona, línea de 90.000 sin salir, llegan 90.000 | Cuenta +90.000, patrimonio Δ 0 y liquidez Δ 0. Al marcar «Ya salió» (después de llegar): cuenta −90.000, ajena 0, sin ingreso ni gasto |
| T8 | **Abono con tope:** deudor debe 150.000 y la línea es de 200.000 | Se rechaza al guardar. Si era válida (300.000) y el saldo baja a 150.000 antes de llegar, el exceso de 50.000 va a «sin repartir» con aviso |
| T8b | **Dueño persona, deudor distinto** | Se rechaza (R16) |
| T9 | **Reembolso simple desde Gastos:** gasto de 80.000 desde Nequi | Gasto del mes 0 (`neutro`), patrimonio Δ 0, por cobrar 80.000. Al llegar: Nequi vuelve al valor original, por cobrar 0, ingreso 0, gasto 0 |
| T10 | **T9 que no llega, asumido** | Gasto del mes +80.000 en el mes de la resolución, patrimonio −80.000 |
| T11 | **Redondeo negativo:** línea de 110.000, salió 112.000 | Con «mío»: patrimonio −2.000, gasto +2.000. Con «del dueño» y sin repartir de 10.000: se le entregan 8.000. Con «del dueño» y nada sin repartir: lo absorbe el usuario |
| T12 | **Redondeo para el dueño** (T1) | Los 4.015 quedan como línea automática por entregar: patrimonio Δ 0, ingreso 0 |
| T13 | **Interruptor «solo me debe»** | Va a Prestado; no crea ningún pago |
| T14 | **Cuenta de llegada = tarjeta** | Se rechaza (R8). Como origen de un adelanto, se acepta |
| T15 | **Todo o nada:** el deudor desaparece antes de llegar | No se escribe ningún movimiento, el pago sigue `pendiente` y se señala qué falló |
| T16 | **Fuente única** | `calcPatrimonioDesglose()` devuelve `porCobrar` y lo suma a activos; `patrimonioFormulaTexto()` lo menciona solo si es > 0; `calcLiquidez()` no lo mira. Salud, Proyección, Análisis y Wrapped leen el mismo número |
| T17 | **Plata propia con línea sin salir** | Se rechaza al guardar; el texto sugiere `guardar` |
| T18 | **`reponerAlLlegar` desmarcado** (adelanto desde cajita) | Patrimonio igual que con la casilla marcada; la cajita no se repone y la plata queda en la cuenta de llegada |
| T19 | **Redondeo recordado** | Con `quedarseConRedondeos` en la ficha no se pregunta; sin ella, se pregunta y «recordar» la guarda |
| T20 | **Clase de movimientos** | Adelantos, reposiciones, compensaciones y plata ajena no alteran gastos ni ingresos del mes; solo el redondeo mío y lo libre son ingreso |

## 12. Decisiones abiertas y fuera de la primera versión

**Abiertas** (la opción entre paréntesis es la que asumen los tests):

- **A1. ¿Un por cobrar vencido sigue contando en el patrimonio?** (Sí, con alerta y marca visible. Si en uso real se vuelve ruidoso, evaluar un tope de días.)
- **A2. ¿En qué fecha cuenta el gasto de «Asumirlo yo»?** (La del día en que se resuelve; no reescribe meses ya cerrados.)
- **A3. Marca `favor` al llegar el pago.** *Resuelta:* se retira al recibirse (R8). Mientras el pago está pendiente, la deuda de la tarjeta es «favor» y Salud no la cuenta; al llegar, la plata ya está en tu cuenta y la deuda pasa a ser tuya, así que Salud y Análisis la cuentan hasta que pagues la tarjeta. Así el fondo de emergencia no queda sobrestimado. Al eliminar el pago recibido, la marca se restaura.
  **Por verificar al implementar:** que retirar la marca sea de verdad lo correcto financieramente. Hay que comprobar con el caso de referencia (T1) que Salud y Análisis muestren una deuda propia coherente tras llegar el pago, que el fondo de emergencia no quede sobrestimado ni subestimado, y que el alza temporal de la deuda propia hasta pagar la tarjeta no distorsione los indicadores. Si no cuadra, la alternativa es dejar la marca `favor` como estaba (la deuda de la tarjeta sigue sin contar en Salud hasta pagarla).
- **A4. Orden en que se propone cubrir un faltante** (§6.4). (El del documento; confirmar con uso real.)
- **A5. Persona inexistente:** (se crea en el momento).
- **A6. Dónde vive `quedarseConRedondeos`:** (en la persona; revisar `personas-modelo-unico.md`.)
- **A7. Registrar el gasto al «Asumirlo».** *Resuelta:* se reclasifica el movimiento neutro original a `gasto` (no mueve plata dos veces) y se guarda la fecha de resolución para que caiga en ese mes. Si el libro no permite reclasificar con otra fecha, plan B: un movimiento de clase `gasto` sin pata de caja.

**Fuera de la primera versión:** pagos parciales; repetición con frecuencia distinta de mensual; varias monedas; editar una línea ya ejecutada (se desmarca y se vuelve a marcar); **vincular un gasto ya registrado** a un pago nuevo (para cuando se olvidó el interruptor en Gastos); adelantos desde tarjeta tras llegar.

## 13. Impacto en el resto del proyecto

Inventario de `omprometid` en el proyecto. **Hay que rehacer la búsqueda al empezar**, porque puede estar incompleto.

**Renombres** (reglas de `guia-de-renombres.md` y `glosario-dominio.md`)

| Antes | Después |
|---|---|
| `S.plataComprometida` | `S.plataPorLlegar` |
| `js/modules/plata-comprometida.js` | `js/modules/plata-por-llegar.js` |
| `docs/plata-comprometida.md` | `docs/plata-por-llegar.md` |
| `Loader.GROUPS.comprometida` | `Loader.GROUPS.plataPorLlegar` |
| `#screen-comprometida`, `#mas-comprometida`, `#lateral-comprometida` | `#screen-plata-por-llegar`, `#mas-plata-por-llegar`, `#lateral-plata-por-llegar` |
| clases `cp-*` | clases `plata-por-llegar-*` |
| `config.proteccionAntiguedad.plataComprometida` | `config.proteccionAntiguedad.plataPorLlegar` |
| `_saldoPlataComprometidaAjeno()` | `_saldoPlataAjenaPendiente()` |
| `_desdePlataComprometida`, `_esReposicionPlataComprometida`, `_esSobrante`, `_plataComprometidaItemId` | marcas con nombre nuevo, definidas en `estado.js` (p. ej. `_desdePlataPorLlegar`) |

**Código**

- Núcleo: `patrimonio.js` (`calcPatrimonioDesglose()` agrega `porCobrar` a activos; `calcLiquidez()` no cambia, solo se verifica que no lo lea; `patrimonioFormulaTexto()`; `calcDeudaAjenaDeTarjeta()`, que hoy lee `_desdePlataComprometida`), `estado.js`, `lazy-loader.js`, `calc-helpers.js`, `cierre.js` (hoy la trata como `estado-actual`; decidir lo mismo para `porCobrar`), `cuentas-fuentes.js`, `ingresos.js`, `movimientos.js`, `persistencia.js`, `reglas.js`, `salud.js`, `sheet-behavior.js`, `umbrales.js`, `validar-estado.js`; y verificar `fusion.js`, `respaldos.js`, `resumen-datos.js`, `exportar-csv.js`.
- Módulos: `actividad-reciente.js`, `analisis.js`, `cuentas.js`, `encargos.js`, `inicio.js` («Necesita atención» y el resumen), `gastos.js` (interruptor), `prestado.js`, `tarjetas-credito.js`, `wrapped.js`.
- Otros: `index.html`, `css/styles.css`, `css/pc.css`, `scripts/convenciones.js` (se retira la abreviatura `cp`), `scripts/escenarios/*`, `scripts/notificaciones/checks.js`, `scripts/pruebas-navegador.js`.
- Se reutilizan las primitivas del núcleo: `sumarFuente`, `descontarFuente`, `tcCrearCompra`, `tcEliminarCompraInterna` y las de Prestado.

**Pruebas:** `nucleo.test.js` (patrimonio — fuente única, `clase-movimientos`, `clase-cobertura`), `cuentas`, `finanzas`, `libro`, `interfaz`, `fusion-app-completa`, y los fixtures `css-base.json` y `convenciones-base.json` (trinquetes). Un archivo nuevo para este módulo con T1–T20.

**Documentación:** `glosario-dominio.md` (`plata comprometida | committedFunds` → `plata por llegar | incomingFunds`; se agregan adelanto, por cobrar, plata ajena pendiente, redondeo y dueño; se retira `cp`), `proyeccion-financiera.md` (se revierte la decisión del bache), `salud-financiera.md`, `analisis-financiero.md`, `tarjetas-credito.md`, `prestado.md`, `gastos.md`, `inicio.md`, `proteccion-antiguedad-movimientos.md`, `libro-de-movimientos.md`, `escenarios-inicio.md`, `notificaciones-push.md`, `personas-modelo-unico.md`, `cierre-de-periodos.md`, `mis-finanzas.md`. `mapa-codigo.md` se regenera con `node scripts/generar-mapa.js`. `changelog/plata-comprometida.md` no se reescribe (es historia). Cuidado con la prueba 7 de `convenciones.test.js`: al borrar `plata-comprometida.md` hay que actualizar toda referencia a él desde `js/`, `tests/` y `scripts/`.

**Orden de implementación** (cada paso cierra con `npm test`, los tres humos, `npm run navegador`, `npm run build` y `node scripts/generar-mapa.js --check`; como cambian el modelo y el esquema, se regeneran los datos de prueba y los escenarios)

1. Este documento y el vocabulario en `glosario-dominio.md`.
2. Constantes, modelo y reglas contables, con T1–T20 **sin pantalla**, incluido `porCobrar` en `calcPatrimonioDesglose()`.
3. Pantalla: camino rápido, reparto, «Así queda todo», checklist y pantalla vacía.
4. «Llegó» con monto distinto, entrega de plata ajena y «No llegó».
5. Repetición mensual y puertas de entrada (Gastos y el «+»).

## 14. Referencia de implementación

*Se completa al implementar, con el formato de los otros módulos: ubicación (`js/modules/plata-por-llegar.js`, carga lazy `Loader.GROUPS.plataPorLlegar`), tabla de sheets (nuevo/editar, repartir, así queda todo, llegó, no llegó), tabla de funciones y dependencias externas.*

