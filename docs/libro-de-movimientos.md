# Libro de movimientos

Infraestructura transversal del núcleo: la lista de entradas de plata de las cuentas con saldo. Explica cómo funciona **hoy**; el historial de cambios vive en [`changelog/libro-de-movimientos.md`](./changelog/libro-de-movimientos.md).

---

## 1. Objetivo

Que el saldo de cada cuenta (Nequi, Efectivo, cuentas personalizadas y cajitas de Nu) sea siempre explicable: **hay una entrada del libro por cada vez que ese saldo cambió, y la suma de sus entradas es el saldo.** Así ninguna plata aparece o desaparece sin dejar rastro, y cualquier descuadre se detecta en el momento en que ocurre en vez de descubrirse meses después.

El libro responde "¿cuánta plata hay en cada cuenta y por qué?". No responde "¿cuánto ingresé y gasté este mes?": eso incluye hechos sin movimiento de caja (compras con tarjeta, préstamos y regalos sin cuenta, márgenes de encargo) y lo siguen calculando los registros de cada módulo (`Periodo`). Son dos vistas distintas que se complementan.

## 2. Conceptos

| Concepto | Qué es |
|---|---|
| **Entrada del libro** | Un cambio del saldo de una cuenta, con signo: `+` entra, `−` sale. Vive en `S.libro`. |
| **Cuenta con saldo** | `'nequi'`, `'efectivo'`, `'custom:<id>'`, `'cajita:<id>'`. Las tarjetas de crédito y la alcancía **no** son cuentas del libro (ver §7). |
| **Origen** | `{ modulo, ref?, rev? }`: qué módulo causó la entrada y, cuando existe, el id del registro de ese módulo (un movimiento de deuda, un gasto, un abono de mesada…). |
| **Reversión** | Una entrada nueva que deshace una anterior: mismo `ref`, `rev: true`, `tipo: 'reversion'`. Nunca se borran entradas. |
| **Puerta única** | `sumarFuente`, `descontarFuente` y `ajustarSaldoCuenta` (`js/core/cuentas-fuentes.js`): la única forma de cambiar un saldo. Cada una deja su entrada. |
| **Historial único** | `S.movimientos` guarda el historial de **todas** las cuentas; `fuente` dice a cuál pertenece. Ninguna cuenta tiene lista propia. |

## 3. Reglas que nunca se rompen

1. **El saldo ES la suma del libro**, por cuenta y cajita. No se guarda: `Libro.hidratar` pone en cada una una propiedad `saldo` accesora y no enumerable que lee un índice en centavos enteros (por eso `JSON.stringify`, el guardado, los respaldos y los clones nunca la incluyen). `Libro.verificar` queda como comprobación de coherencia.
2. **Nadie escribe `c.saldo` directamente.** Solo la puerta única. Si alguien lo hace, no descuadra: `_asignarSaldo` registra un ajuste `asignacion-directa` por la diferencia (visible en el historial) y, con `Libro.estricto = true` (modo de las pruebas), lanza error.
3. **Toda llamada a la puerta única lleva `origen`** (`{ modulo, ref }`). Excepciones sin `ref`: intereses de Nu, chequeo rápido, CDT y destape de la alcancía, que no nacen de un registro suelto.
4. **Deshacer = una entrada `reversion`**, no borrar. Quien revierte pasa el mismo `ref` con `rev: true` (o envuelve el bloque en `Libro.conOrigen({ …, rev: true }, fn)`).
5. **El saldo nunca se recorta.** Una salida mayor que el saldo se registra completa y la cuenta queda negativa y visible (los selectores ya solo ofrecen cuentas con saldo suficiente, así que un negativo es un movimiento mal registrado).
6. **Los intereses de Nu (`rendimiento`) van en una sola entrada por cuenta y mes.**
7. **El libro no clasifica.** Ingreso/gasto/neutro lo decide `clase` en los registros de cada módulo; el libro solo mueve plata.
8. **Crear el registro del módulo antes de aplicar el saldo**, para que la entrada pueda apuntar a su id.
9. **El historial de cuentas vive solo en `S.movimientos`.** Nadie crea `cuenta.movimientos` ni `cajita.historial`.

## 4. Modelo de datos

```js
S.libro = [{
  id, fecha, cuenta,          // 'nequi' | 'efectivo' | 'custom:ID' | 'cajita:ID'
  monto,                      // con signo
  tipo,                       // 'apertura' | 'movimiento' | 'reversion' | 'rendimiento' | 'ajuste' | 'cdt'
  desc?,                      // texto corto (solo en entradas que no tienen fila propia en el historial)
  origen: { modulo, ref?, rev? }
}]
```

| `tipo` | Cuándo |
|---|---|
| `apertura` | Saldo inicial de una cuenta |
| `movimiento` | Cualquier cambio que causa un módulo (gasto, abono, mesada, transferencia, "Sumar/Restar dinero"…) |
| `reversion` | Deshace un movimiento (al borrarlo) |
| `rendimiento` | Intereses de Nu materializados, agrupados por cuenta y mes |
| `ajuste` | Chequeo rápido de Nu: la app vs la lectura real |
| `cdt` | Capital que sale de una cajita al crear un CDT, y lo que vuelve al cobrarlo |

`S.movimientos` (historial de cuentas): `{ id, tipo: 'entrada' | 'salida' | 'apertura' | 'transferencia' | 'salida_manual', fuente, monto, fecha, desc, clase, _secundario?, _origenSeccion?, … }`.

`c.saldo` (de cuentas y cajitas) **no se guarda**: es una propiedad derivada (no enumerable) que suma el libro (`_saldoDe` en `cuentas-fuentes.js`). El espejo que se verifica contra el libro son los registros de cada módulo (`Libro.verificarEspejo`).

**Versión del esquema:** `S.schemaVersion` (hoy 12; `SCHEMA_BASE` = 12 es la primera compatible y `MIGRACIONES` está vacía: la v11 se plegó el 2026-11-13 y la v12 el 2026-11-14). La app no migra datos de versiones anteriores a 12: `aplicarMigraciones` los marca (`S._esquemaAnterior`) y el import de un backup así se rechaza. El mecanismo de `MIGRACIONES` queda para cambios futuros del modelo; ver §6.

## 5. Flujo

**Escribir.** Un módulo crea su registro y llama `sumarFuente(cuenta, monto, { origen: { modulo, ref } })` o `descontarFuente(…)`. La puerta única llama `Libro.registrar` (el saldo se deriva solo del libro). Intereses, chequeo y CDT usan `ajustarSaldoCuenta(cuenta, nuevoSaldo, opts)`, que registra la *diferencia*.

**Revertir.** Borrar un movimiento principal lo deshace todo lo que generó (cuentas, espejos y márgenes de "El valor era diferente"), como si no hubiera pasado; por eso todo efecto secundario se enlaza al principal (`_encargoMovimientoId` / `linkId` en `diffAplicar`). Al borrar un movimiento, el módulo devuelve el saldo con `origen: { …, rev: true }`; queda una `reversion` con el mismo `ref`. Cada módulo tiene su helper (`_origenLibro…(ref, rev)`) y los que revierten en varios pasos usan `Libro.conOrigen`.

**Verificar.** `save()` llama `Libro.verificar()`; si alguna cuenta no cuadra, avisa una vez por sesión (consola y aviso en pantalla) y deja el detalle en `window._libroDescuadres`.

**Leer.** El historial de una cuenta (`getMovimientosCuenta`, `cuentas.js`) junta `S.movimientos` (por `fuente`), gastos variables, préstamos dados, transferencias y cobros de Spotify, y le añade las entradas del libro sin fila propia (`Libro.entradasVisibles`: intereses, ajustes y CDT) como filas con candado. Así el historial explica todo el saldo.

## 6. Casos especiales

- **Plata de encargos:** informativa. No cambia el saldo propio de ninguna cuenta; los intereses que genera en una cajita pertenecen al dueño de la cajita. Esto incluye su **saldo inicial** (`enc.saldoInicial`/`cuentaInicial`): es plata ajena que ya estaba en la cuenta, así que crearlo y eliminarlo no mueven saldo ni dejan entrada en el libro.
- **Alcancía:** el ingreso que entra directo (`_esAlcanciaIngreso`) no mueve ninguna cuenta y no genera entrada.
- **CDT:** su capital sale del saldo de la cajita (`tipo: 'cdt'`); su rendimiento se calcula aparte (`nu-calc.js`).
- **Cuenta eliminada:** sus entradas quedan en el libro y `verificar` las ignora.
- **Reversión en otra fecha:** la `reversion` lleva la fecha de cuando se deshizo; el libro no atribuye gastos a meses (eso lo hace `Periodo` desde los registros).
- **Datos de un esquema anterior (< 9):** no se migran. `aplicarMigraciones` los marca (`S._esquemaAnterior`), `load()` avisa que esta versión empieza de cero (Configuración → Borrar todo) y el import de un backup de esa versión se rechaza. Datos de una versión más nueva no se tocan.
- **Tamaño:** todo el estado vive en un único documento de Firestore (tope 1 MiB). Una entrada del libro pesa ≈ 150 bytes y su espejo en `S.movimientos` ≈ 210; con 5 movimientos al día son ≈ 650 KB por año entre las dos. Por eso el payload viaja comprimido (gzip + base64, prefijo `gz1:`, `js/core/payload-codec.js`): ≈ 6× más chico, unos 9 años de margen a ese ritmo. `firebase-sync.js` mide el tamaño ya comprimido: avisa a los 800 KB y deja de escribir a 1.000.000 de bytes con el motivo real. Si algún día no alcanza, el paso siguiente es partir libro y movimientos por año en documentos aparte (hay que mantener `Libro.verificar` leyendo todo).

## 7. Decisiones de diseño

- **Libro de patas de caja, no partida doble.** Cada módulo conserva su historia propia (a quién, qué deuda, qué abonos); el libro solo guarda el efecto en las cuentas.
- **Dos vistas, no una.** El ingreso y gasto del mes incluyen hechos sin pata de caja, así que `Periodo` sigue leyendo los registros de los módulos. El libro no clasifica ingreso/gasto.
- **Las tarjetas de crédito no son cuenta del libro.** Su deuda ya se deriva de sus propios registros (`tcRecalcular`: saldo inicial + compras + cargos externos − pagos, en cada `refresh`); duplicarla en el libro no aportaría nada.
- **Coherencia espejo ↔ libro** (2026-11-24): `Libro.verificarEspejo` exige que toda pata con `origen.ref` y neto ≠ 0 apunte a un registro vivo; es la prueba de que un módulo no borra un registro sin revertir su plata, y la usa el cierre de períodos como red de seguridad.
- **Tipo `cierre`** (2026-11-23): el cierre de períodos pliega las patas del libro de las componentes podadas en UNA entrada por cuenta (`tipo:'cierre'`, `origen.modulo:'cierre'`, id `cierre-AAAA-MM-<cuenta>`, desc «Saldo anterior»); el historial de la cuenta la muestra. No pliega `rendimiento`, `ajuste` ni `cdt`. Ver `docs/cierre-de-periodos.md`.
- **Saldo derivado del libro, con índice** (2026-11-23; antes: saldo guardado + verificación). Con dos copias del dinero había que vigilar que no se separaran (`verificar`, `recalcularSaldos` tras fusionar, `_fijarSaldoReconciliado`); con una sola fuente de verdad el descuadre es imposible por construcción y la fusión entre dispositivos es solo unión del libro. La objeción de entonces («derivarlo escondería el error») se cubre con el modo estricto y con los ajustes `asignacion-directa`, que dejan rastro. La lectura sigue siendo instantánea: `registrar` mantiene un índice por libro en centavos enteros (se reconstruye solo si el largo del libro cambia por fuera). Un respaldo viejo con `saldo` guardado se importa sin pérdida: la diferencia queda como ajuste «Saldo importado». Diseño completo: `docs/diseno-saldo-derivado-y-cierre.md`.
- **Revertir añade, no borra.** Deja rastro auditable de qué se deshizo y por qué módulo.
- **Una sola lista de historial.** Evita que una pantalla o un cálculo se olvide de una lista (el origen de varios descuadres silenciosos) y que cada módulo tenga que saber en cuál escribir.
- **El libro vive en el núcleo (`el núcleo`)**, no en un archivo aparte: la puerta única que lo usa está ahí y tiene que funcionar en cualquier pantalla y en cualquier test que cargue el núcleo.
- **Sin migraciones: la app nació limpia en el esquema 9 (2026-10-18).** No quedan datos de usuario que migrar, así que las migraciones de las versiones 8 (tasa única de Nu) y 9 (Spotify en `S.spotify`) se plegaron en el modelo actual en vez de arrastrarse como código que transforma formas anteriores. El mecanismo (`MIGRACIONES`) se usó en la v11 (2026-11-12) y en la v12 (2026-11-14); como nadie usa la app y no hay datos que migrar, ambas se plegaron (`SCHEMA_BASE` = 12, `MIGRACIONES` vacía) y el mecanismo queda para cambios futuros del modelo.
- **No existe una función única "mover plata + espejo".** Se evaluó (`Libro.mover`): hay solo 9 pares saldo+espejo (Préstamos 6, Mesada 1, Spotify 1, y la definición) frente a 86 llamadas de saldo que van con los registros propios de cada módulo (gastos, encargos, tarjetas, alcancía). Unificar 9 pares no justifica una puerta nueva; la puerta única ya es `sumarFuente`/`descontarFuente`. La excepción son Mesada y Ingresos fijos, cuyo par es idéntico (el libro apunta al id del espejo, creado primero): comparten `entrarEnCuenta`/`sacarDeCuenta` en `js/core/cuenta-efectos.js`. En Préstamos y Spotify el libro apunta al id del *movimiento* y el orden varía, así que se quedan como están.
- **La clasificación es un campo (`clase`), no un libro de partida doble.** Ingreso, gasto, neutro y ajuste se escriben en el movimiento al crearlo y `Periodo` los lee; así desaparecieron la cascada de ~12 condiciones sobre ~30 etiquetas y los fallbacks por texto de la descripción. Se descartó la partida doble (cada hecho como asiento Debe/Haber): obligaba a reescribir cómo registra cada módulo (Préstamos solo ya es ~3.000 líneas) y a reinterpretar todo el historial, y solo compensaría si hicieran falta reportes por cuenta contable. `clase` equivale al tipo de la cuenta contraparte, así que la puerta sigue abierta. El libro actual (patas de caja) cubre lo que la partida doble daba para saldos: reversión por asiento y saldo explicable. Pendiente conocido y deliberado: los movimientos de Encargos (plata de terceros) llevan `neutro`; solo importaría una clase propia (`tercero`) si algún día se hace contabilidad por cuenta.
- **Las entradas del libro sin fila propia se muestran como filas con candado** en el historial: no se pueden borrar desde ahí, porque no las originó un módulo.

## 8. Referencia de implementación

| Qué | Dónde |
|---|---|
| El libro (`Libro`: `registrar`, `conOrigen`, `verificar`, `entradasVisibles`, `saldo`), la puerta única (`sumarFuente`, `descontarFuente`, `ajustarSaldoCuenta`, `_libroPata`), la verificación en `save()`, y la versión del esquema (`SCHEMA_BASE`, `MIGRACIONES`, `aplicarMigraciones`) | `js/core/ (núcleo)` |
| Espejo en el historial (`registrarMovimientoEspejo`, `borrarMovimientoEspejo`): siempre en `S.movimientos` con `fuente` | `js/core/cuenta-efectos.js` |
| Historial de una cuenta con las entradas del libro sin fila | `getMovimientosCuenta` en `js/modules/cuentas.js` |
| Borrado desde el feed o el historial de una cuenta | `eliminarMovimiento` en `js/core/movimientos.js` |
| Origen por módulo | Cada módulo declara el suyo con `Libro.origen('modulo')` (núcleo): `_origenLibroGastoVariable` (gastos), `_origenLibroEncargo` (encargos), `_origenLibroSpotify` (spotify), `_origenLibroMes` (mesada), `_origenLibroTc` (tarjetas), `_origenLibroAlcancia` (alcancía), `_origenLibroCta` (cuentas), `_origenLibroPlataComprometida` (plata comprometida), `_origenLibroCobro` (ingresos fijos), `_origenLibroMovimiento` (borrado desde el historial), `_origenLibro`/`_enReversion` (préstamos). `_origenLibro(ref)` aplica; `_origenLibro(ref, true)` revierte. Un módulo nuevo solo añade su línea; una guarda en `tests/nucleo.test.js` impide volver a copiar la función |
| Validación al importar un backup (versión del esquema, `libro` debe ser array) | `_validarEstructuraJSON` en `js/modules/configuracion.js` |
| Pruebas | `tests/libro.test.js` (suites `libro` y `libro-modulos`), `tests/cuentas.test.js` (suite `historial-cuenta`), `tests/nucleo.test.js` (suites `migraciones`, `clase-movimientos` y `clase-cobertura`) |
| Guardia de las reglas 2 y 3 (nadie escribe `.saldo`; toda llamada de saldo con `origen`) | `tests/libro.test.js` (suite `puerta-unica`) |

**Para cambiar un saldo desde un módulo nuevo:** crea tu registro, llama `sumarFuente`/`descontarFuente` con `{ origen: { modulo: 'tu-modulo', ref: idDelRegistro } }`, y al borrar el registro devuelve el saldo con `rev: true` y el mismo `ref`. No toques `c.saldo`.


## Filas propias del historial (M-11, desde 2026-12-05)

Una entrada del libro con `etiqueta` (sección de origen) y `desc` es una **fila propia**: el historial de la cuenta la muestra sin que exista un espejo en `S.movimientos`. `Libro.filasPropias(estado, fuente?)` las agrupa por (`ref`, cuenta), suma sus reversiones y descarta las que quedan en cero; `Libro.filaPropiaPorRef(ref)` dice si una sigue viva. Lo usan **todos** los módulos que mueven plata dentro de una cuenta (Mesada, Ingresos fijos, Yo debo, Me deben, Spotify) con `moverEnCuenta` en `cuenta-efectos.js`; el `ref` es el id del movimiento dueño (Préstamos) o un id nuevo que el dueño guarda en `_movimientoSecId` (Mesada, Ingresos fijos, Spotify). Ya no existe ningún espejo en `S.movimientos` (M-11 terminado, 2026-12-05). La fecha de la entrada es la del movimiento (no la de hoy). `Libro.verificarEspejo` da por vivo un `ref` que guarda algún registro en `_movimientoSecId`. La prueba dorada de `tests/secuencias-modulos.test.js` vigila que el historial de cada cuenta coincida con el libro mientras se migran.
