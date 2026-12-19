'use strict';
const { htmlClasico } = require('./support/html-clasico');
// tests/prestamos.test.js — Préstamos: Me deben / Yo debo, saldos de deudas, deudas sin cuenta y margen de "El valor era diferente".
// Un archivo por sección de la app. Cada bloque `describe` es lo que antes era un archivo suelto.
// Corre con:  node --test tests/prestamos.test.js   (o todo: npm test)
const { describe } = require('node:test');

describe('medeben', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const CORE_DIR = process.env.MIS_FINANZAS_CORE_DIR
    || path.join(__dirname, '..', 'js', 'core');
  const MODULES_DIR = process.env.MIS_FINANZAS_MODULES_DIR
    || path.join(__dirname, '..', 'js', 'modules');

  // "Me deben": registrar un movimiento se divide en _planMovimiento() (lee el formulario y valida, sin escribir;
  // necesita DOM, no se prueba acá) y _aplicarMovimiento(plan) (escribe, sin validaciones). Estos tests arman el plan
  // a mano y comprueban el efecto financiero y que _revertirMovimientoDeudor() lo deshace exacto.
  // Orden igual que index.html: core-state → cuenta-efectos → calc-helpers → módulo.
  function freshApp() {
    const ctx = loadApp([
      path.join(CORE_DIR, 'core-state.js'),
      path.join(CORE_DIR, 'cuenta-efectos.js'),
      path.join(CORE_DIR, 'calc-helpers.js'),
      path.join(CORE_DIR, 'split.js'), path.join(CORE_DIR, 'diferencial.js'), path.join(MODULES_DIR, 'prestado.js'),
      path.join(MODULES_DIR, 'tarjetas-credito.js'),
    ], { permissive: true });
    Object.assign(ctx.S, {
      cuentas: [
        { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 200000 },
        { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 100000 },
      ],
      movimientos: [], gastosVar: [], ingresosExtra: [], subcuentas: [], tcMovimientos: [], tarjetasCredito: [],
      encargos: [{ id: 'e1', nombre: 'Enc', saldoInicial: 80000, cuentaInicial: 'cuenta:efectivo', movimientos: [] }],
      misDeudas: [],
      deudores: [{
        id: 'd1', nombre: 'Ana', color: '', movimientos: [{ id: 'm0', tipo: 'prestamo', monto: 100000, fecha: '2026-09-01', fuente: 'cuenta:nequi', grupoId: 'g0' }],
        grupos: [{ id: 'g0', nombre: 'Préstamo', fechaInicio: '2026-09-01', estado: 'abierto' }],
      }],
    });
    return ctx;
  }
  const saldo = (ctx, id) => ctx.S.cuentas.find((c) => c.id === String(id).replace('cuenta:', '')).saldo;
  const debe = (ctx) => ctx.getDeudorSaldo(ctx.S.deudores[0]);
  const plan = (ctx, o) => Object.assign({ d: ctx.S.deudores[0], tipo: 'abono', fecha: '2026-10-02', nota: '', perdon: false, encargo: null, destinos: null, destino: '', tieneExtra: false, extraMonto: 0, extPartes: [] }, o);
  function aplicar(ctx, o) { const p = plan(ctx, o); ctx._aplicarMovimiento(p); return ctx.S.deudores[0].movimientos[ctx.S.deudores[0].movimientos.length - 1]; }
  function revertir(ctx, movimiento) { ctx._revertirMovimientoDeudor(ctx.S.deudores[0], movimiento); }

  test('Me deben — préstamo simple: sale de la cuenta, la deuda sube, el patrimonio queda igual; revertir lo deja como estaba', () => {
    const ctx = freshApp(); const p0 = ctx.calcPatrimonioTotal();
    const movimiento = aplicar(ctx, { tipo: 'prestamo', monto: 30000, montoSalio: 30000, hayMargen: false, fuentes: null, fuente: 'cuenta:efectivo' });
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 70000);
    assert.equal(debe(ctx), 130000);
    assert.equal(ctx.calcPatrimonioTotal(), p0, 'prestar no cambia el patrimonio (activo ↓, plata prestada ↑)');
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 100000);
    assert.equal(debe(ctx), 100000);
  });

  test('Me deben — préstamo dividido entre cuentas (una fila "ganancia" no descuenta ninguna cuenta)', () => {
    const ctx = freshApp();
    const movimiento = aplicar(ctx, { tipo: 'prestamo', monto: 50000, montoSalio: 50000, hayMargen: false, fuente: '', fuentes: [{ fuente: 'cuenta:efectivo', monto: 20000 }, { fuente: 'cuenta:nequi', monto: 20000 }, { fuente: 'ganancia', monto: 10000 }] });
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 80000);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 180000);
    assert.equal(movimiento._gananciaVirtual, 10000);
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 100000);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
  });

  test('Me deben — abono a una cuenta: la deuda baja, el patrimonio queda igual, y deja una fila propia del libro en la cuenta', () => {
    const ctx = freshApp(); const p0 = ctx.calcPatrimonioTotal();
    const movimiento = aplicar(ctx, { monto: 20000, destino: 'cuenta:nequi' });
    assert.equal(saldo(ctx, 'cuenta:nequi'), 220000);
    assert.equal(debe(ctx), 80000);
    assert.equal(ctx.calcPatrimonioTotal(), p0);
    assert.equal(ctx.Libro.filasPropias(ctx.S, 'cuenta:nequi').length, 1);
    assert.equal(ctx.S.movimientos.length, 0, 'sin espejo en S.movimientos');
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    assert.equal(debe(ctx), 100000);
    assert.equal(ctx.S.movimientos.length, 0);
  });

  test('Me deben — abono dividido entre cuentas, y el que va "sin cuenta" no mueve ningún saldo', () => {
    const ctx = freshApp();
    const movimiento = aplicar(ctx, { monto: 30000, destinos: [{ fuente: 'cuenta:nequi', monto: 12000 }, { fuente: 'cuenta:efectivo', monto: 18000 }] });
    assert.equal(saldo(ctx, 'cuenta:nequi'), 212000);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 118000);
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 100000);
    const sin = aplicar(ctx, { monto: 7000, destino: '' });
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    assert.equal(debe(ctx), 93000);
    revertir(ctx, sin);
    assert.equal(debe(ctx), 100000);
  });

  test('Me deben — perdón = gasto real: la deuda queda en 0, ninguna cuenta se mueve, el patrimonio baja lo perdonado', () => {
    const ctx = freshApp(); const p0 = ctx.calcPatrimonioTotal();
    const movimiento = aplicar(ctx, { tipo: 'pago_completo', monto: 100000, perdon: true });
    assert.equal(debe(ctx), 0);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    assert.equal(ctx.calcPatrimonioTotal() - p0, -100000, 'lo que te debían deja de ser un activo');
    assert.equal(ctx.S.gastosVar.length, 1);
    assert.equal(ctx._esGastoVarNoReal(ctx.S.gastosVar[0]), false, 'cuenta como gasto real');
    revertir(ctx, movimiento);
    assert.equal(debe(ctx), 100000);
    assert.equal(ctx.S.gastosVar.length, 0);
  });

  test('Me deben — abono con extra: guardar es ingreso real, gastar es gasto, pendiente es ingreso sin cuenta, regalar no mueve nada', () => {
    const ctx = freshApp();
    const movimiento = aplicar(ctx, {
      monto: 20000, destino: 'cuenta:nequi', tieneExtra: true, extraMonto: 10000,
      extPartes: [{ tipo: 'guardar', cuenta: 'cuenta:efectivo', monto: 4000 }, { tipo: 'gastar', monto: 2000, desc: 'x' }, { tipo: 'regalar', monto: 1000 }, { tipo: 'pendiente', monto: 3000 }],
    });
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 104000);
    assert.equal(debe(ctx), 80000, 'solo el abono (20.000) reduce la deuda de 100.000; el extra no');
    // El abono y el extra guardado comparten la ref del libro (el id del abono): cada cuenta muestra su parte
    assert.deepEqual(Array.from(ctx.Libro.filasPropias(ctx.S), (f) => f.cuenta + ':' + f.monto).sort(), ['cuenta:efectivo:4000', 'cuenta:nequi:20000']);
    assert.equal(ctx.S.gastosVar.length, 1);
    assert.equal(ctx._esGastoVarNoReal(ctx.S.gastosVar[0]), false, 'el extra gastado cuenta como gasto real');
    assert.equal(ctx.S.ingresosExtra.length, 1);
    const ings = ctx.S.movimientos.filter((m) => m._esExtraIngreso);
    assert.equal(ings.length, 2, 'el extra guardado en una cuenta Y el gastado al instante son ingreso real (plata nueva)');
    ings.forEach((ingreso) => assert.equal(ctx._esEntradaEspejoNoIngreso(ingreso), false));
    assert.equal(ctx.entradasIngresoReal().reduce((a, m) => a + m.monto, 0), 6000, 'ingresos: 4.000 guardados + 2.000 gastados (los 1.000 regalados no entraron)');
    assert.equal(movimiento._extPartes.length, 4);
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 100000);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    assert.equal(ctx.S.gastosVar.length + ctx.S.ingresosExtra.length + ctx.S.movimientos.length, 0);
  });

  test('Me deben — abono con extra a la MISMA cuenta: una fila por el total en la cuenta, el libro cuadra y revertir deja todo en cero', () => {
    const ctx = freshApp();
    const movimiento = aplicar(ctx, { monto: 20000, destino: 'cuenta:nequi', tieneExtra: true, extraMonto: 5000, extPartes: [{ tipo: 'guardar', cuenta: 'cuenta:nequi', monto: 5000 }] });
    const filas = Array.from(ctx.Libro.filasPropias(ctx.S, 'cuenta:nequi'));
    assert.equal(filas.length, 1, 'abono + extra = una sola fila');
    assert.equal(filas[0].monto, 25000);
    assert.equal(ctx.Libro.verificarEspejo(ctx.S).ok, true);
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    assert.equal(ctx.Libro.filasPropias(ctx.S, 'cuenta:nequi').length, 0);
    assert.equal(ctx.S.movimientos.length, 0, 'el ingreso del extra también se borró');
    assert.equal(ctx.Libro.verificarEspejo(ctx.S).ok, true);
  });

  test('Me deben — abono vía encargo: descuenta el encargo, no el patrimonio total; revertir devuelve la salida del encargo', () => {
    const ctx = freshApp();
    const encargo = ctx.S.encargos[0];
    const movimiento = aplicar(ctx, { monto: 30000, destino: 'cuenta:nequi', encargo, encargoCuentaSplits: null, encargoCuenta: 'cuenta:efectivo' });
    assert.equal(saldo(ctx, 'cuenta:nequi'), 230000);
    assert.equal(encargo.movimientos.length, 1);
    assert.equal(encargo.movimientos[0].tipo, 'salida');
    assert.equal(encargo.movimientos[0].cuenta, 'cuenta:efectivo');
    assert.equal(movimiento._viaEncargo, true);
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    assert.equal(encargo.movimientos.length, 0);
  });

  test('Me deben — abono vía encargo con la plata saliendo de dos cuentas del encargo: una salida por cuenta, todas se revierten', () => {
    const ctx = freshApp();
    const encargo = ctx.S.encargos[0];
    const movimiento = aplicar(ctx, { monto: 30000, destino: 'cuenta:nequi', encargo, encargoCuentaSplits: [{ fuente: 'cuenta:efectivo', monto: 10000 }, { fuente: 'cuenta:nequi', monto: 20000 }], encargoCuenta: '' });
    assert.equal(encargo.movimientos.length, 2);
    assert.equal(new Set(encargo.movimientos.map((m) => m._grupoAbonoId)).size, 1, 'comparten el mismo grupo para tratarse como una unidad');
    revertir(ctx, movimiento);
    assert.equal(encargo.movimientos.length, 0);
  });

  test('Me deben — préstamo vía tarjeta: revertir baja la deuda de la TC y quita su cargo', () => {
    const ctx = freshApp();
    ctx.S.tarjetasCredito = [{ id: 'tc1', nombre: 'Visa', cupo: 100000, deuda: 30000, estado: 'activa', compras: [], pagos: [], saldoInicial: null }];
    ctx.S.tcMovimientos = [{ id: 'x', tcId: 'tc1', tipo: 'cargo_prestamo', monto: 30000, _deudorMovimientoId: 'mt' }];
    const d = ctx.S.deudores[0];
    d.movimientos.push({ id: 'mt', tipo: 'prestamo', monto: 30000, fecha: '2026-09-20', _viaTC: true, _tcId: 'tc1', _tcMonto: 30000 });
    ctx._revertirMovimientoDeudor(d, d.movimientos.find((m) => m.id === 'mt'));
    assert.equal(ctx.S.tarjetasCredito[0].deuda, 0);
    assert.equal(ctx.S.tcMovimientos.length, 0);
    assert.equal(d.movimientos.some((m) => m.id === 'mt'), false);
  });

  test('Me deben — revertir un abono que ya se revirtió NO devuelve el saldo otra vez', () => {
    const ctx = freshApp();
    const movimiento = aplicar(ctx, { monto: 30000, destino: 'cuenta:nequi' });
    assert.equal(saldo(ctx, 'cuenta:nequi'), 230000);
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    revertir(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
  });

  test('Me deben — perdonar UNA PARTE: la deuda baja, ninguna cuenta se mueve, el gasto es lo perdonado y revertir devuelve solo esa parte', () => {
    const ctx = freshApp(); const p0 = ctx.calcPatrimonioTotal();
    const parcial = aplicar(ctx, { tipo: 'abono', monto: 30000, perdon: true });
    assert.equal(debe(ctx), 70000);
    assert.equal(parcial.tipo, 'abono', 'una parte se guarda como abono (con _perdon)');
    assert.equal(parcial._perdon, true);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 200000);
    assert.equal(ctx.S.gastosVar.length, 1);
    assert.equal(ctx.S.gastosVar[0].monto, 30000);
    assert.equal(ctx._esGastoVarNoReal(ctx.S.gastosVar[0]), false, 'cuenta como gasto real');
    assert.equal(ctx.calcPatrimonioTotal() - p0, -30000);
    // perdonar lo que queda = pago completo
    const resto = aplicar(ctx, { tipo: 'abono', monto: 70000, perdon: true });
    assert.equal(resto.tipo, 'pago_completo');
    assert.equal(debe(ctx), 0);
    assert.equal(ctx.S.gastosVar.length, 2);
    // revertir solo la primera
    revertir(ctx, parcial);
    assert.equal(debe(ctx), 30000);
    assert.equal(ctx.S.gastosVar.length, 1);
    assert.equal(ctx.S.gastosVar[0].monto, 70000);
  });

  test('Me deben — lo perdonado no cuenta como plata recibida (los totales filtran _perdon)', () => {
    const ctx = freshApp();
    aplicar(ctx, { tipo: 'abono', monto: 30000, perdon: true });
    const d = ctx.S.deudores[0];
    const recibido = d.movimientos.filter((m) => (m.tipo === 'abono' || m.tipo === 'pago_completo') && !m._perdon);
    assert.equal(recibido.length, 0);
  });
});

describe('deudas', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const CORE_DIR = process.env.MIS_FINANZAS_CORE_DIR
    || path.join(__dirname, '..', 'js', 'core');

  // `Deudas` (capa de acceso a "Me deben"/"Yo debo") vive en calc-helpers.js. Es un `const` de
  // nivel superior, así que no se ve como propiedad del contexto: se prueba por las funciones que
  // la envuelven (getDeudorSaldo, totalPrestadoPendiente, calcPatrimonioTotal...), que es lo que usa el resto de la app.
  // Saldos en el modelo actual: S.cuentas[] (Nequi y Efectivo fijos + personalizadas). Antes estos tests
  // cargaban los campos viejos de saldo y migrarCuentasLegacy() los convertía; esa migración ya no existe.
  const cuentas = ({ nequi = 0, efectivo = 0, custom = [] } = {}) => [
    { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: nequi },
    { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: efectivo },
    ...custom,
  ];

  function freshApp(sOverrides = {}) {
    const ctx = loadApp([
      path.join(CORE_DIR, 'core-state.js'),
      path.join(CORE_DIR, 'calc-helpers.js'),
    ]);
    Object.assign(ctx.S, sOverrides);
    return ctx;
  }

  test('Deudas — sin S.deudores ni S.misDeudas todo da 0 (listas ausentes no rompen)', () => {
    const ctx = freshApp();
    ctx.S.deudores = undefined;
    ctx.S.misDeudas = undefined;
    assert.equal(ctx.totalPrestadoPendiente(), 0);
    assert.equal(ctx.totalMisDeudasPendiente(), 0);
    assert.equal(ctx.calcPatrimonioTotal(), 0);
  });

  test('Deudas — totales por dirección ignoran los saldos en 0 o negativos', () => {
    const ctx = freshApp({
      deudores: [
        { id: 'a', movimientos: [{ tipo: 'prestamo', monto: 100 }] },
        { id: 'b', movimientos: [{ tipo: 'prestamo', monto: 50 }, { tipo: 'abono', monto: 80 }] },
      ],
      misDeudas: [
        { id: 'c', movimientos: [{ tipo: 'recibido', monto: 40 }] },
        { id: 'd', movimientos: [{ tipo: 'recibido', monto: 20 }, { tipo: 'pago', monto: 20 }] },
      ],
    });
    assert.equal(ctx.totalPrestadoPendiente(), 100);
    assert.equal(ctx.totalMisDeudasPendiente(), 40);
  });

  test('Deudas — el patrimonio suma lo que te deben y resta lo que debes, con la misma definición de saldo que la pantalla', () => {
    const ctx = freshApp({
      cuentas: cuentas({ nequi: 100000 }),
      deudores: [{ id: 'a', movimientos: [{ tipo: 'prestamo', monto: 300000 }, { tipo: 'abono', monto: 100000 }] }],
      misDeudas: [{ id: 'b', movimientos: [{ tipo: 'recibido', monto: 50000 }] }],
    });
    assert.equal(ctx.calcPatrimonioTotal(), 100000 + 200000 - 50000);
  });

  test('Deudas — un perdón de Yo debo (tipo "pago") deja la deuda en 0 igual que cualquier otro pago', () => {
    const ctx = freshApp({
      misDeudas: [{ id: 'b', movimientos: [{ tipo: 'recibido', monto: 90000 }, { tipo: 'pago', monto: 90000, _perdon: true }] }],
    });
    assert.equal(ctx.totalMisDeudasPendiente(), 0);
  });
});

describe('deudas-sin-cuenta', () => {
  // Deudas sin pata de caja (core-state.js _movimientosDeudaSinCuenta): un préstamo/abono/pago que mueve el patrimonio sin
  // pasar por ninguna cuenta es un AJUSTE de base (como una apertura), no crecimiento ni ingreso/gasto del mes.
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const CORE = process.env.MIS_FINANZAS_CORE_DIR || path.join(__dirname, '..', 'js', 'core');

  function app(estado = {}) {
    const ctx = loadApp(['core-state.js', 'periodo.js', 'cuenta-efectos.js', 'rendimiento.js'].map(f => path.join(CORE, f)), { permissive: true });
    Object.assign(ctx.S, { modulos: {}, cuentas: [], movimientos: [], gastosVar: [], gastosFijos: [], pagosGastosFijos: {}, ingresosFijos: [], subcuentas: [], deudores: [], misDeudas: [] }, estado);
    return ctx;
  }
  const plano = x => JSON.parse(JSON.stringify(x)); // el objeto viene de otro contexto (vm): se compara en plano
  const d = (movimientos) => [{ id: 'd1', nombre: 'Padre', movimientos }];

  test('Me deben — un préstamo sin cuenta es ajuste (+); con cuenta, con TC, con fuentes repartidas o de monto 0 no', () => {
    const ctx = app({ deudores: d([
      { id: 'a', tipo: 'prestamo', monto: 500000, fecha: '2026-09-25', fuente: '' },
      { id: 'b', tipo: 'prestamo', monto: 797000, fecha: '2026-09-30' },
      { id: 'c', tipo: 'prestamo', monto: 28000, fecha: '2026-09-23', fuente: 'cuenta:efectivo' },
      { id: 'e', tipo: 'prestamo', monto: 108000, fecha: '2026-10-02', _viaTC: true },
      { id: 'f', tipo: 'prestamo', monto: 90000, fecha: '2026-10-03', fuentes: [{ fuente: 'cuenta:nequi', monto: 80000 }] },
    ]) });
    assert.deepEqual(plano(ctx._ajusteDeudasSinCuentaPorFecha()), { '2026-09-25': 500000, '2026-09-30': 797000 });
  });

  test('Me deben — un abono o pago recibido sin cuenta destino es ajuste (−); con destino/destinos o perdón no', () => {
    const ctx = app({ deudores: d([
      { id: 'a', tipo: 'abono', monto: 600, fecha: '2026-09-17' },
      { id: 'b', tipo: 'pago_completo', monto: 1000, fecha: '2026-09-18', destino: '' },
      { id: 'c', tipo: 'abono', monto: 5000, fecha: '2026-09-19', destino: 'cuenta:efectivo' },
      { id: 'e', tipo: 'abono', monto: 308000, fecha: '2026-10-03', destinos: [{ fuente: 'subcuenta:x', monto: 308000 }] },
      { id: 'f', tipo: 'abono', monto: 7000, fecha: '2026-10-04', _perdon: true },
    ]) });
    assert.deepEqual(plano(ctx._ajusteDeudasSinCuentaPorFecha()), { '2026-09-17': -600, '2026-09-18': -1000 });
  });

  test('Yo debo — recibido sin cuenta es ajuste (−) y un pago sin cuenta (+)', () => {
    const ctx = app({ misDeudas: [{ id: 'm1', nombre: 'Tío', movimientos: [
      { id: 'a', tipo: 'recibido', monto: 200000, fecha: '2026-10-01' },
      { id: 'b', tipo: 'pago', monto: 50000, fecha: '2026-10-02' },
      { id: 'c', tipo: 'recibido', monto: 9000, fecha: '2026-10-03', destino: 'cuenta:nequi' },
    ] }] });
    assert.deepEqual(plano(ctx._ajusteDeudasSinCuentaPorFecha()), { '2026-10-01': -200000, '2026-10-02': 50000 });
  });

  test('clase "ingreso" en un préstamo sin cuenta = plata nueva (p. ej. un regalo): cuenta como ingreso del mes y NO como ajuste', () => {
    const ctx = app({ deudores: d([{ id: 'a', tipo: 'prestamo', monto: 500000, fecha: '2026-09-25', fuente: '', nota: 'Regalo - Abuela', clase: 'ingreso' }]) });
    assert.deepEqual(plano(ctx._ajusteDeudasSinCuentaPorFecha()), {});
    assert.equal(ctx.Periodo.ingresosDelMes('2026-09').entradas, 500000);
  });

  test('sin la clase explícita el préstamo sin cuenta NO es ingreso del mes (solo ajuste de base)', () => {
    const ctx = app({ deudores: d([{ id: 'a', tipo: 'prestamo', monto: 500000, fecha: '2026-09-25', fuente: '' }]) });
    assert.equal(ctx.Periodo.ingresosDelMes('2026-09').entradas, 0);
  });

  test('recalcularMontoBaseHistorial — el préstamo sin cuenta queda como montoBase del día en el historial (retroactivo, sin migración)', () => {
    const ctx = app({
      deudores: d([{ id: 'a', tipo: 'prestamo', monto: 500000, fecha: '2026-09-25', fuente: '' }]),
      patrimonioHistorial: [{ fecha: '2026-09-24', valor: 1000000 }, { fecha: '2026-09-25', valor: 1508837 }, { fecha: '2026-09-26', valor: 1509000 }] });
    ctx.recalcularMontoBaseHistorial();
    const h = plano(ctx.S.patrimonioHistorial);
    assert.equal(h[1].montoBase, 500000);
    assert.equal(h[0].montoBase, undefined);
    assert.equal(h[2].montoBase, undefined);
    ctx.S.deudores = []; // borrar el préstamo: el ajuste desaparece solo
    ctx.recalcularMontoBaseHistorial();
    assert.equal(plano(ctx.S.patrimonioHistorial)[1].montoBase, undefined);
  });
});

describe('prestamo-margen', () => {
  // Borrar un préstamo con "El valor era diferente" lo revierte TODO, margen incluido: como si nunca hubiera pasado.
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const { createFakeDom } = require('./support/fake-dom');
  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('diferencial.js'), core('split.js'), core('diferencial.js'), modulo('prestado.js')];

  function cargar(instancia) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    Object.assign(app.S, { modulos: {}, libro: [], movimientos: [], gastosVar: [], subcuentas: [], deudores: [], misDeudas: [], tarjetasCredito: [{ id: 'tc1', nombre: 'TC', deuda: 0, cupo: 1e7 }],
      cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }] });
    const dom = createFakeDom({ [instancia + '_monto']: { value: '700000' }, [instancia + '_dif_real']: { value: '698000' }, [instancia + '-dif-body']: { style: { display: '' } } });
    app.document = dom.document;
    return app;
  }

  test('Préstamo con TC — el margen queda enlazado al préstamo y borrarlo lo quita (no sigue contando como ingreso)', () => {
    const app = cargar('prtc');
    const movimientoId = 'mp1';
    const d = { id: 'd1', nombre: 'Ana', movimientos: [] };
    const m = { id: movimientoId, tipo: 'prestamo', monto: 700000, fecha: '2026-10-13', _viaTC: true, _tcId: 'tc1', _tcMonto: 698000 };
    d.movimientos.push(m); app.S.deudores.push(d); app.S.tarjetasCredito[0].deuda = 698000;
    m.diferencial = app.diffAplicar('prtc', { desc: 'x', fecha: '2026-10-13', _deudorNombre: 'Ana' }, movimientoId);
    assert.ok(m.diferencial, 'hubo margen');
    assert.equal(app.Periodo.ingresosDelMes('2026-10').entradas, 2000, 'el margen cuenta como ingreso mientras exista');
    app._revertirMovimientoDeudor(d, m);
    assert.equal(app.S.movimientos.length, 0, 'el margen se fue con el préstamo');
    assert.equal(app.Periodo.ingresosDelMes('2026-10').entradas, 0);
    assert.equal(app.S.tarjetasCredito[0].deuda, 0);
  });

  test('toda llamada a diffAplicar pasa linkId: sin él el efecto no se puede revertir con su movimiento principal', () => {
    const sin = [];
    ['modules/prestado.js', 'modules/encargos.js'].forEach(rel => {
      const src = fs.readFileSync(path.join(RAIZ, 'js', rel), 'utf8');
      const re = /\bdiffAplicar\(/g; let m;
      while ((m = re.exec(src))) {
        let prof = 0, i = m.index + m[0].length - 1, ini = i;
        for (; i < src.length; i++) { if (src[i] === '(') prof++; else if (src[i] === ')' && --prof === 0) break; }
        const args = src.slice(ini + 1, i);
        let comas = 0, p2 = 0; for (const c of args) { if ('({['.includes(c)) p2++; else if (')}]'.includes(c)) p2--; else if (c === ',' && p2 === 0) comas++; }
        if (comas < 2) sin.push(rel + ':' + src.slice(0, m.index).split('\n').length);
      }
    });
    assert.deepEqual(sin, [], 'diffAplicar sin linkId: ' + sin.join(', '));
  });
});

describe('yodebo', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const CORE_DIR = process.env.MIS_FINANZAS_CORE_DIR
    || path.join(__dirname, '..', 'js', 'core');
  const MODULES_DIR = process.env.MIS_FINANZAS_MODULES_DIR
    || path.join(__dirname, '..', 'js', 'modules');

  // "Yo debo": lo que se prueba acá es el efecto financiero, sin pantalla.
  // _planMovimientoMiDeuda() lee el formulario (DOM) y arma el plan; _aplicarMovimientoMiDeuda(plan)
  // y _revertirMovimientoMiDeuda(mov) son puras sobre S, así que se prueban directo con un plan armado a mano.
  // Orden igual que index.html: core-state → cuenta-efectos → calc-helpers → módulos.
  // permissive: prestado.js referencia funciones de UI (openSheet/toast/Events) a nivel de módulo.
  function freshApp() {
    const ctx = loadApp([
      path.join(CORE_DIR, 'core-state.js'), path.join(CORE_DIR, 'periodo.js'), path.join(CORE_DIR, 'rendimiento.js'),
      path.join(CORE_DIR, 'cuenta-efectos.js'),
      path.join(CORE_DIR, 'calc-helpers.js'),
      path.join(CORE_DIR, 'umbrales.js'), path.join(CORE_DIR, 'reglas.js'), path.join(CORE_DIR, 'salud.js'), path.join(CORE_DIR, 'plan-deudas.js'),
      path.join(MODULES_DIR, 'inicio.js'),
      path.join(CORE_DIR, 'split.js'), path.join(CORE_DIR, 'diferencial.js'), path.join(MODULES_DIR, 'prestado.js'),
      path.join(MODULES_DIR, 'tarjetas-credito.js'),
    ], { permissive: true });
    Object.assign(ctx.S, {
      cuentas: [
        { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 30000 },
        { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 50000 },
      ],
      movimientos: [], gastosVar: [], subcuentas: [], encargos: [], deudores: [],
      tarjetasCredito: [{ id: 'tc1', nombre: 'Visa', cupo: 100000, deuda: 0, estado: 'activa', compras: [], pagos: [], saldoInicial: null }],
      tcMovimientos: [],
      misDeudas: [{ id: 'y1', nombre: 'Beto', movimientos: [{ id: 'r0', tipo: 'recibido', monto: 90000, fecha: '2026-09-01' }] }],
    });
    return ctx;
  }

  const saldo = (ctx, id) => ctx.S.cuentas.find((c) => c.id === String(id).replace('cuenta:', '')).saldo;
  const debe = (ctx) => ctx.getMiDeudaSaldo(ctx.S.misDeudas[0]);
  function plan(ctx, o) {
    return Object.assign({ d: ctx.S.misDeudas[0], tipo: 'pago', fecha: '2026-10-02', nota: '', perdon: false, extra: 0, partido: false }, o);
  }
  function eliminar(ctx, movimiento) {
    ctx._revertirMovimientoMiDeuda(movimiento);
    const d = ctx.S.misDeudas[0];
    d.movimientos = d.movimientos.filter((x) => x.id !== movimiento.id);
  }

  test('Yo debo — pago dividido entre dos cuentas: baja la deuda, no cambia el patrimonio, y eliminar lo revierte exacto', () => {
    const ctx = freshApp();
    const p0 = ctx.calcPatrimonioTotal();
    const movimiento = ctx._aplicarMovimientoMiDeuda(plan(ctx, {
      monto: 40000, partido: true,
      cuentas: [{ cuenta: 'cuenta:efectivo', monto: 25000 }, { cuenta: 'cuenta:nequi', monto: 15000 }],
    }));
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 25000);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 15000);
    assert.equal(debe(ctx), 50000);
    assert.equal(ctx.calcPatrimonioTotal(), p0, 'pagar una deuda no cambia el patrimonio neto');
    assert.equal(movimiento.fuentes.length, 2);
    assert.equal(ctx.Libro.filasPropias(ctx.S).filter((f) => f.monto < 0).length, 2, 'una fila propia por cuenta, derivada del libro');
    assert.equal(ctx.S.movimientos.length, 0, 'ya no hay espejo en S.movimientos');
    eliminar(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 50000);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 30000);
    assert.equal(debe(ctx), 90000);
    assert.equal(ctx.S.movimientos.length, 0);
  });

  test('Yo debo — recibido dividido: patrimonio neutro (el activo sube y la deuda también)', () => {
    const ctx = freshApp();
    const p0 = ctx.calcPatrimonioTotal();
    ctx._aplicarMovimientoMiDeuda(plan(ctx, {
      tipo: 'recibido', monto: 20000, partido: true,
      cuentas: [{ cuenta: 'cuenta:efectivo', monto: 5000 }, { cuenta: 'cuenta:nequi', monto: 15000 }],
    }));
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 55000);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 45000);
    assert.equal(debe(ctx), 110000);
    assert.equal(ctx.calcPatrimonioTotal(), p0);
  });

  test('Yo debo — perdón = ingreso real: deuda a 0, ninguna cuenta se mueve, patrimonio +lo perdonado', () => {
    const ctx = freshApp();
    const p0 = ctx.calcPatrimonioTotal();
    const movimiento = ctx._aplicarMovimientoMiDeuda(plan(ctx, { monto: 90000, perdon: true, cuentas: [] }));
    assert.equal(debe(ctx), 0);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 50000);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 30000);
    assert.equal(ctx.calcPatrimonioTotal() - p0, 90000);
    const ingreso = ctx.S.movimientos.find((m) => m._esPerdonRecibido);
    assert.equal(ingreso.fuente, '');
    assert.equal(ctx._esEntradaEspejoNoIngreso(ingreso), false, 'tiene que contar como ingreso, no como espejo');
    assert.equal(movimiento._perdon, true);
    eliminar(ctx, movimiento);
    assert.equal(debe(ctx), 90000);
    assert.equal(ctx.S.movimientos.length, 0);
    assert.equal(ctx.calcPatrimonioTotal(), p0);
  });

  test('Yo debo — pagar de más = gasto real: las cuentas descuentan monto + extra, la deuda baja solo el monto', () => {
    const ctx = freshApp();
    ctx.S.cuentas.find((c) => c.id === 'efectivo').saldo = 100000;
    const p0 = ctx.calcPatrimonioTotal();
    const movimiento = ctx._aplicarMovimientoMiDeuda(plan(ctx, { monto: 90000, extra: 5000, cuentas: [{ cuenta: 'cuenta:efectivo', monto: 95000 }] }));
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 5000);
    assert.equal(debe(ctx), 0);
    assert.equal(ctx.calcPatrimonioTotal() - p0, -5000, 'solo el extra es gasto');
    assert.equal(ctx.S.gastosVar.length, 1);
    assert.equal(ctx.S.gastosVar[0].monto, 5000);
    assert.equal(ctx._esGastoVarNoReal(ctx.S.gastosVar[0]), false, 'cuenta como gasto real');
    eliminar(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 100000);
    assert.equal(debe(ctx), 90000);
    assert.equal(ctx.S.gastosVar.length, 0);
  });

  test('Yo debo — pago con tarjeta: deuda PROPIA de la TC, patrimonio igual, sobrevive al refresh y se revierte', () => {
    const ctx = freshApp();
    const p0 = ctx.calcPatrimonioTotal();
    const movimiento = ctx._aplicarMovimientoMiDeuda(plan(ctx, { monto: 40000, cuentas: [{ cuenta: 'tc:tc1', monto: 40000 }] }));
    const tc = ctx.S.tarjetasCredito[0];
    assert.equal(tc.deuda, 40000);
    assert.equal(debe(ctx), 50000);
    assert.equal(ctx.S.tcMovimientos[0].tipo, 'cargo_deuda');
    assert.equal(ctx.calcDeudaAjenaDeTarjeta(tc), 0, 'no es deuda ajena');
    assert.equal(ctx.calcDeudaTcPropiaDeTarjeta(tc), 40000, 'es deuda propia');
    assert.equal(ctx.calcPatrimonioTotal(), p0, 'cambiar deuda con el prestamista por deuda de tarjeta no cambia el patrimonio');
    assert.equal(ctx.S.movimientos.length, 0, 'sin movimiento espejo: una tarjeta no tiene saldo');
    // tcRecalcular corre en cada refresh y reconstruye tc.deuda desde los cargos:
    ctx.tcNormalizarTarjetas();
    assert.equal(tc.deuda, 40000, 'si cargo_deuda no estuviera en _tcEsCargoExterno, esto daría 0');
    eliminar(ctx, movimiento);
    assert.equal(tc.deuda, 0);
    assert.equal(ctx.S.tcMovimientos.length, 0);
    ctx.tcNormalizarTarjetas();
    assert.equal(tc.deuda, 0);
    assert.equal(debe(ctx), 90000);
  });

  test('Yo debo — pago dividido efectivo + tarjeta, y eliminarlo devuelve ambos', () => {
    const ctx = freshApp();
    const movimiento = ctx._aplicarMovimientoMiDeuda(plan(ctx, {
      monto: 60000, partido: true,
      cuentas: [{ cuenta: 'cuenta:efectivo', monto: 20000 }, { cuenta: 'tc:tc1', monto: 40000 }],
    }));
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 30000);
    assert.equal(ctx.S.tarjetasCredito[0].deuda, 40000);
    assert.equal(debe(ctx), 30000);
    eliminar(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 50000);
    assert.equal(ctx.S.tarjetasCredito[0].deuda, 0);
    assert.equal(ctx.S.movimientos.length + ctx.S.tcMovimientos.length, 0);
  });

  test('Yo debo — registro antiguo (una sola cuenta, sin ids nuevos) se elimina igual que antes', () => {
    const ctx = freshApp();
    const d = ctx.S.misDeudas[0];
    d.movimientos.push({ id: 'viejo', tipo: 'pago', monto: 10000, fecha: '2026-09-01', fuente: 'cuenta:efectivo' });
    ctx.S.cuentas.find((c) => c.id === 'efectivo').saldo = 40000;
    eliminar(ctx, d.movimientos.find((m) => m.id === 'viejo'));
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 50000);
  });

  test('Yo debo — si ya se revirtió, volver a revertir NO devuelve el saldo otra vez (evita doble reversión)', () => {
    const ctx = freshApp();
    const movimiento = ctx._aplicarMovimientoMiDeuda(plan(ctx, { monto: 10000, cuentas: [{ cuenta: 'cuenta:efectivo', monto: 10000 }] }));
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 40000);
    eliminar(ctx, movimiento);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 50000);
    ctx._revertirMovimientoMiDeuda(movimiento); // segunda vez
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 50000);
  });

  test('cuenta-efectos — moverEnCuenta: sin cuenta, TC o cuenta borrada no deja fila propia; con cuenta o cajita sí, y sin espejo', () => {
    const ctx = freshApp();
    ctx.S.cuentas.push({ id: 'c1', producto: 'ahorros', nombre: 'Cta', saldo: 0 });
    ctx.S.subcuentas.push({ id: 'cj1', nombre: 'Caj', saldo: 0 });
    const m = (cuenta, flujo) => ctx.moverEnCuenta({ cuenta, flujo, monto: 1000, fecha: '2026-10-02', desc: 'x', origen: 'T', origenLibro: ctx.Libro.origen('prestado') });
    assert.equal(m('', 'entrada'), null);
    assert.equal(m('ganancia', 'entrada'), null);
    assert.equal(m('cuenta:noexiste', 'entrada'), null);
    assert.equal(m('subcuenta:noexiste', 'salida'), null);
    const a = m('cuenta:nequi', 'entrada'), b = m('cuenta:c1', 'salida'), c = m('subcuenta:cj1', 'entrada');
    assert.ok(a && b && c);
    const fila = (cuenta, ref) => ctx.Libro.filasPropias(ctx.S, cuenta).find((f) => f.ref === ref);
    assert.deepEqual([fila('cuenta:c1', b).monto, fila('cuenta:c1', b).desc, fila('cuenta:c1', b).etiqueta], [-1000, 'x', 'T']);
    assert.equal(fila('subcuenta:cj1', c).monto, 1000);
    assert.equal(ctx.S.movimientos.length, 0, 'ningún espejo en S.movimientos');
    assert.equal(ctx.filaPropiaViva('cuenta:c1', b), true);
  });

  test('Yo debo — grupos de préstamo: el primer "Me prestó" crea el Histórico y getGrupoSaldo cuenta lo recibido como deuda que sube', () => {
    const ctx = freshApp();
    ctx.S.misDeudas[0].movimientos = [];
    const movimiento = ctx._aplicarMovimientoMiDeuda(plan(ctx, { tipo: 'recibido', monto: 50000, cuentas: [{ cuenta: 'cuenta:efectivo', monto: 50000 }] }));
    const d = ctx.S.misDeudas[0];
    assert.equal(d.grupos.length, 1);
    assert.equal(movimiento.grupoId, d.grupos[0].id);
    assert.equal(ctx.getGrupoSaldo(d, d.grupos[0].id), 50000);
  });

  test('Yo debo — un préstamo aparte se cierra solo al saldarse y se reabre si se revierte el pago (el Histórico nunca se cierra solo)', () => {
    const ctx = freshApp();
    const d = ctx.S.misDeudas[0];
    d.movimientos = [];
    ctx._aplicarMovimientoMiDeuda(plan(ctx, { tipo: 'recibido', monto: 50000, cuentas: [{ cuenta: 'cuenta:efectivo', monto: 50000 }] })); // cae en el Histórico
    const moto = ctx._crearGrupoDeudor(d, '2026-10-03', 'Moto');
    d.movimientos.push({ id: 'm1', tipo: 'recibido', monto: 30000, fecha: '2026-10-03', grupoId: moto.id });
    d.movimientos.push({ id: 'p1', tipo: 'pago', monto: 30000, fecha: '2026-10-04', grupoId: moto.id });
    ctx._autoCerrarGruposEnCero(d);
    assert.equal(moto.cerrado, true, 'el grupo saldado se cierra solo');
    assert.ok(!d.grupos[0].cerrado, 'el Histórico queda abierto aunque su saldo sea distinto de 0');
    d.movimientos = d.movimientos.filter((x) => x.id !== 'p1');
    ctx._autoCerrarGruposEnCero(d);
    assert.equal(moto.cerrado, false, 'al borrar el pago el grupo se reabre');
  });

  function hoyISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  test('Yo debo — el perdón cuenta en el ingreso del mes de Inicio (sin _prestadoDirectamente, una entrada sin cuenta no se contaba)', () => {
    const ctx = freshApp();
    const antes = ctx.calcHealthScore().ingresosMes;
    ctx._aplicarMovimientoMiDeuda(plan(ctx, { monto: 90000, perdon: true, cuentas: [], fecha: hoyISO() }));
    assert.equal(ctx.calcHealthScore().ingresosMes - antes, 90000);
  });

  test('Yo debo — pagar o recibir una deuda NO cuenta como ingreso ni gasto del mes (solo el perdón y el pago de más lo son)', () => {
    const ctx = freshApp();
    ctx.S.cuentas.find((c) => c.id === 'efectivo').saldo = 500000;
    const antes = ctx.calcHealthScore().ingresosMes;
    ctx._aplicarMovimientoMiDeuda(plan(ctx, { tipo: 'recibido', monto: 40000, cuentas: [{ cuenta: 'cuenta:efectivo', monto: 40000 }], fecha: hoyISO() }));
    ctx._aplicarMovimientoMiDeuda(plan(ctx, { monto: 20000, cuentas: [{ cuenta: 'cuenta:efectivo', monto: 20000 }], fecha: hoyISO() }));
    assert.equal(ctx.calcHealthScore().ingresosMes, antes, 'recibir un préstamo no es un ingreso');
    assert.equal(ctx.S.gastosVar.length, 0, 'pagar la deuda no es un gasto');
  });

  test('Yo debo — te perdonan UNA PARTE: la deuda baja, ninguna cuenta se mueve, el ingreso es lo perdonado y revertir lo quita', () => {
    const ctx = freshApp(); const p0 = ctx.calcPatrimonioTotal();
    const movimiento = ctx._aplicarMovimientoMiDeuda(plan(ctx, { monto: 40000, perdon: true, cuentas: [] }));
    assert.equal(debe(ctx), 50000);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 50000);
    assert.equal(ctx.calcPatrimonioTotal() - p0, 40000);
    const ingreso = ctx.S.movimientos.find((m) => m._esPerdonRecibido);
    assert.equal(ingreso.monto, 40000);
    assert.match(ingreso.desc, /parte de la deuda/);
    assert.equal(ingreso._prestadoDirectamente, true);
    // perdonar el resto
    const resto = ctx._aplicarMovimientoMiDeuda(plan(ctx, { monto: 50000, perdon: true, cuentas: [] }));
    assert.equal(debe(ctx), 0);
    assert.match(ctx.S.movimientos.filter((m) => m._esPerdonRecibido)[1].desc, /Me perdonó la deuda/);
    eliminar(ctx, resto);
    eliminar(ctx, movimiento);
    assert.equal(debe(ctx), 90000);
    assert.equal(ctx.S.movimientos.length, 0);
  });
});

describe('totalPrestadoPendiente', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const CORE_DIR = process.env.MIS_FINANZAS_CORE_DIR
    || path.join(__dirname, '..', 'js', 'core');
  const MODULES_DIR = process.env.MIS_FINANZAS_MODULES_DIR
    || path.join(__dirname, '..', 'js', 'modules');

  // prestado.js también referencia funciones de UI de otros archivos core
  // (openSheet/toast/dialogo) a nivel de módulo — mismo caso que cuentas.js,
  // ver tests/support/load-app.js.
  //
  // calc-helpers.js (2026-09-20): getDeudorSaldo() se movió (y hoy delega en `Deudas`, la capa de acceso a Me deben / Yo debo) de prestado.js a
  // js/core/calc-helpers.js (carga de entrada) para que "Necesita atención"
  // la tenga en el primer render. prestado.js la sigue usando como global
  // (totalPrestadoPendiente() la llama), así que hay que cargar calc-helpers.js
  // ANTES, igual que en index.html (core-state.js → calc-helpers.js → ... →
  // prestado.js lazy). Sin él, en modo permissive la función cae al no-op
  // fantasma y totalPrestadoPendiente() da 0 en silencio.
  // Saldos en el modelo actual: S.cuentas[] (Nequi y Efectivo fijos + personalizadas). Antes estos tests
  // cargaban los campos viejos de saldo y migrarCuentasLegacy() los convertía; esa migración ya no existe.
  const cuentas = ({ nequi = 0, efectivo = 0, custom = [] } = {}) => [
    { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: nequi },
    { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: efectivo },
    ...custom,
  ];

  function freshApp(sOverrides = {}) {
    const ctx = loadApp([
      path.join(CORE_DIR, 'core-state.js'),
      path.join(CORE_DIR, 'calc-helpers.js'),
      path.join(CORE_DIR, 'split.js'), path.join(CORE_DIR, 'diferencial.js'), path.join(MODULES_DIR, 'prestado.js'),
    ], { permissive: true });
    Object.assign(ctx.S, sOverrides);
    return ctx;
  }

  test('getDeudorSaldo — suma préstamos y resta abonos, sin importar el signo neto', () => {
    const ctx = freshApp();
    const d = {
      movimientos: [
        { tipo: 'prestamo', monto: 500000 },
        { tipo: 'abono', monto: 200000 },
      ],
    };
    assert.equal(ctx.getDeudorSaldo(d), 300000);
  });

  test('getDeudorSaldo — puede dar negativo si abonó de más (a diferencia de totalPrestadoPendiente, que no lo pisa a 0)', () => {
    const ctx = freshApp();
    const d = {
      movimientos: [
        { tipo: 'prestamo', monto: 100000 },
        { tipo: 'abono', monto: 150000 },
      ],
    };
    assert.equal(ctx.getDeudorSaldo(d), -50000);
  });

  test('getDeudorSaldo / getMiDeudaSaldo — una sola fórmula para las dos direcciones (Deudas.saldo)', () => {
    const ctx = freshApp();
    const meDeben = { movimientos: [{ tipo: 'prestamo', monto: 300 }, { tipo: 'abono', monto: 100 }, { tipo: 'pago_completo', monto: 50 }] };
    const yoDebo = { movimientos: [{ tipo: 'recibido', monto: 300 }, { tipo: 'pago', monto: 100 }] };
    assert.equal(ctx.getDeudorSaldo(meDeben), 150);
    assert.equal(ctx.getMiDeudaSaldo(yoDebo), 200);
  });

  test('totalPrestadoPendiente — suma solo los deudores con saldo positivo, ignora los saldados o negativos', () => {
    const ctx = freshApp({
      deudores: [
        { nombre: 'Debe', movimientos: [{ tipo: 'prestamo', monto: 300000 }] },
        { nombre: 'Saldado', movimientos: [{ tipo: 'prestamo', monto: 100000 }, { tipo: 'abono', monto: 100000 }] },
        { nombre: 'Abonó de más', movimientos: [{ tipo: 'prestamo', monto: 50000 }, { tipo: 'abono', monto: 80000 }] },
      ],
    });
    assert.equal(ctx.totalPrestadoPendiente(), 300000);
  });

  test('totalPrestadoPendiente — con varios deudores activos, suma todos', () => {
    const ctx = freshApp({
      deudores: [
        { nombre: 'A', movimientos: [{ tipo: 'prestamo', monto: 200000 }] },
        { nombre: 'B', movimientos: [{ tipo: 'prestamo', monto: 150000 }] },
      ],
    });
    assert.equal(ctx.totalPrestadoPendiente(), 350000);
  });

  test('totalPrestadoPendiente — sin deudores, da 0', () => {
    const ctx = freshApp();
    assert.equal(ctx.totalPrestadoPendiente(), 0);
  });

  test('totalMisDeudasPendiente — simétrico a totalPrestadoPendiente pero con S.misDeudas (tipo "recibido")', () => {
    const ctx = freshApp({
      misDeudas: [
        { nombre: 'Le debo a mamá', movimientos: [{ tipo: 'recibido', monto: 400000 }] },
        { nombre: 'Ya pagué', movimientos: [{ tipo: 'recibido', monto: 100000 }, { tipo: 'pago', monto: 100000 }] },
      ],
    });
    assert.equal(ctx.totalMisDeudasPendiente(), 400000);
  });

  test('calcPatrimonioTotal — con prestado.js real cargado, la plata prestada SÍ suma al patrimonio', () => {
    const ctx = freshApp({
      cuentas: cuentas({ nequi: 100000 }),
      deudores: [{ nombre: 'Hermanito', movimientos: [{ tipo: 'prestamo', monto: 630000 }] }],
    });
    // Sin prestado.js (guard) esto daba 100000 — ver calcPatrimonioTotal.test.js.
    // Con prestado.js real cargado, Deudas.totalPendiente() SÍ corre (calc-helpers.js).
    assert.equal(ctx.calcPatrimonioTotal(), 730000);
  });

  test('calcPatrimonioTotal — con prestado.js real cargado, misDeudas SÍ resta del patrimonio', () => {
    const ctx = freshApp({
      cuentas: cuentas({ nequi: 500000 }),
      misDeudas: [{ nombre: 'Le debo a papá', movimientos: [{ tipo: 'recibido', monto: 200000 }] }],
    });
    assert.equal(ctx.calcPatrimonioTotal(), 300000);
  });
});

describe('prestamos-formularios-comunes', () => {
  // Mejora 4: «Me deben» y «Yo debo» comparten nombres de botones y validaciones comunes (mismos mensajes).
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const RAIZ = path.join(__dirname, '..');
  const ctx = loadApp([
    path.join(RAIZ, 'js', 'core', 'core-state.js'), path.join(RAIZ, 'js', 'core', 'periodo.js'),
    path.join(RAIZ, 'js', 'core', 'rendimiento.js'), path.join(RAIZ, 'js', 'core', 'cuenta-efectos.js'),
    path.join(RAIZ, 'js', 'core', 'calc-helpers.js'), path.join(RAIZ, 'js', 'core', 'split.js'), path.join(RAIZ, 'js', 'core', 'diferencial.js'), path.join(RAIZ, 'js', 'modules', 'prestado.js'),
  ], { permissive: true });

  test('monto vacío: el mismo mensaje y el error va al campo de cada formulario', () => {
    const a = ctx._errMonto('mov_monto').error, b = ctx._errMonto('md_monto').error;
    assert.equal(a.msg, 'Ingresa un monto mayor a 0');
    assert.equal(b.msg, a.msg);
    assert.equal(a.field, 'mov_monto'); assert.equal(b.field, 'md_monto');
  });

  test('reparto entre cuentas: un solo texto para «no suma» y la fila sin cuenta se rechaza', () => {
    const e = ctx._errSumaCuentas(30000, 40000, 'el monto').error;
    assert.equal(e.msg, `La suma de las cuentas (${ctx.fmt(30000)}) no coincide con el monto (${ctx.fmt(40000)})`);
    assert.equal(ctx._errFilaSinCuenta([{ fuente: 'cuenta:nequi', monto: 1 }, { fuente: '', monto: 2 }]).error.msg, 'Elige la cuenta en cada fila del reparto');
    assert.equal(ctx._errFilaSinCuenta([{ fuente: 'cuenta:nequi', monto: 1 }]), null);
  });

  test('nombres de botones: «Nuevo préstamo» (Me deben) y «Nueva deuda» (Yo debo); ya no existe «Me prestó más»', () => {
    const html = htmlClasico(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'));
    assert.ok(/Nuevo préstamo\s*<\/span>/.test(html));
    assert.ok(/Nueva deuda\s*<\/span>/.test(html));
    assert.ok(html.includes('id="mdMovSheetTitle">Nueva deuda</div>'));
    assert.ok(!html.includes('Me prestó más'));
  });
});

