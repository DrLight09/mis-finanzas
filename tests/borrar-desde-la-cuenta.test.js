'use strict';
// Lo que una sección deja en el historial de una cuenta (abono de «Me deben», pago de «Yo debo», «Yo puse la plata» de un encargo, depósito de
// Alcancía, pago de Mesada) se podía VER pero no borrar desde la cuenta (candado «ve a otra sección»), a diferencia de gastos, ingresos,
// transferencias y préstamos. Ahora se borra desde la cuenta delegando en la función de borrado de la sección dueña. Por cada sección:
//   1. el historial de la cuenta ofrece borrar esa fila;
//   2. borrarla (con la ruta real del botón) deja el saldo, la sección y el libro exactamente como antes de crearla;
//   3. pide confirmación (la pide la sección dueña).
// Corre con:  node --test tests/borrar-desde-la-cuenta.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('periodo.js'), core('rendimiento.js'), core('split.js'), core('diferencial.js'),
  core('movimientos.js'), modulo('subcuentas.js'), modulo('cuentas.js'), modulo('mesada.js'), modulo('tarjetas-credito.js'), modulo('prestado.js'), modulo('alcancia.js'), modulo('encargos.js')];
const FECHA = require('./support/fechas').hoyLocal(), CUENTA = 'cuenta:nequi'; // de hoy: con una fecha fija la protección por antigüedad cambiaría el resultado con el tiempo

function entorno() {
  const app = loadApp(ARCHIVOS, { permissive: true });
  Object.assign(app.S, {
    modulos: {}, libro: [], movimientos: [], gastosVar: [], ingresosExtra: [], transferencias: [], subcuentas: [], tcMovimientos: [], tarjetasCredito: [],
    cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi' }], personas: [{ id: 'p1', nombre: 'Ana' }],
    encargos: [{ id: 'e1', nombre: 'Encargo', saldoInicial: 0, cuentaInicial: '', movimientos: [] }],
    deudores: [{ id: 'd1', nombre: 'Ana', movimientos: [{ id: 'm0', tipo: 'prestamo', monto: 10000000, fecha: '2026-09-01', fuente: CUENTA, grupoId: 'g0' }], grupos: [{ id: 'g0', nombre: 'Préstamo', fechaInicio: '2026-09-01', estado: 'abierto' }] }],
    misDeudas: [{ id: 'md1', personaId: 'p1', movimientos: [{ id: 'x0', tipo: 'recibido', monto: 100000, fecha: '2026-09-01', grupoId: 'g0' }], grupos: [{ id: 'g0', nombre: 'Préstamo', fechaInicio: '2026-09-01', estado: 'abierto' }] }],
    alcancia: { saldoRegistrado: 0, depositos: 0, fechaInicio: FECHA, movimientos: [], historial: [] },
  });
  app.Libro.hidratar(app.S);
  app._ensureMesadas(); app.S.mesadas.papa.cuotas = { '2000': 1000000 };
  app.sumarFuente(CUENTA, 900000, { origen: { modulo: 'test' } });
  app.refresh = () => {}; app.save = () => {}; app.toast = () => {}; app.abrirMiDeuda = () => {}; app._rerenderCuentaActiva = () => {};
  app.avisarMovimientoBloqueado = async () => {}; app.avisarNoSePuede = async (t, m) => { app._avisoCandado = m; };
  app.TextEncoder = TextEncoder; app.TextDecoder = TextDecoder; app.btoa = btoa; app.atob = atob;
  app.preguntas = 0; app.confirmarEliminar = async () => { app.preguntas++; return true; };
  app.dialogo = async () => true;
  if (!app.Personas) app.Personas = { nombre: () => 'Ana' };
  return app;
}
const saldo = app => app.getSaldoFuente(CUENTA);
const filaDe = (app, texto) => (app.getMovimientosCuenta(CUENTA) || []).find(m => String(m.desc || m.nota || m.nombre || '').includes(texto));
async function borrarComoElBoton(app, fila) {
  const item = { dataset: { movimientoId: fila._movimientoId, movimientoTipo: fila.tipo || 'gasto', movimientoFuente: CUENTA, movimientoDestino: '', movimientoMonto: String(Math.abs(fila.monto || 0)), movimientoFecha: FECHA } };
  await app._eliminarMovimientoImpl({ closest: () => item });
}
const deudor = app => app.S.deudores[0];
const plan = (app, o) => Object.assign({ d: deudor(app), tipo: 'abono', fecha: FECHA, nota: '', perdon: false, encargo: null, destinos: null, destino: '', tieneExtra: false, extraMonto: 0, extPartes: [] }, o);

// Cada sección: cómo se crea (con la ruta real o replicando su formulario), cómo se reconoce su fila en el historial y qué debe quedar vacío al borrar.
const SECCIONES = [
  ['Yo debo — pago de una deuda propia', 'Pago de deuda', app => {
    const d = app.S.misDeudas[0];
    app._aplicarMovimientoMiDeuda({ d, tipo: 'pago', monto: 3000, fecha: FECHA, nota: 'PAGO-YO-DEBO', perdon: false, extra: 0, cuentas: [{ cuenta: CUENTA, monto: 3000 }], partido: false });
    return -3000;
  }, app => app.S.misDeudas[0].movimientos.length === 1],
  ['Me deben — abono recibido', 'Abono de deuda', app => {
    app._aplicarMovimiento(plan(app, { monto: 2000, destino: CUENTA, nota: 'ABONO-ME-DEBEN' }));
    return 2000;
  }, app => deudor(app).movimientos.length === 1],
  ['Encargos — «Yo puse la plata»', 'YO-PUSE-LA-PLATA', app => {
    app.S.encargos[0].movimientos.push({ id: 'mv1', tipo: 'salida', desc: 'YO-PUSE-LA-PLATA', monto: 6000, fecha: FECHA, _miaCuentaSale: CUENTA, ts: 2 });
    app.descontarFuente(CUENTA, 6000, app.Libro.origen('encargos')('mv1'));
    app.S.movimientos.push({ id: 'esp-mv1', tipo: 'transferencia', fuente: CUENTA, _encargoMovimientoId: 'mv1', clase: 'neutro', _esIntercambioEncargo: true, _intercambioSalida: true, _secundario: true, monto: 6000, fecha: FECHA, desc: 'YO-PUSE-LA-PLATA' });
    return -6000;
  }, app => app.S.encargos[0].movimientos.length === 0 && app.S.movimientos.length === 0],
  ['Alcancía — depósito desde una cuenta', 'DEPOSITO-ALCANCIA', app => {
    const a = app.S.alcancia;
    app.S.transferencias.push({ id: 'dep1', fecha: FECHA, origen: CUENTA, destino: 'alcancia', monto: 5000, desc: 'DEPOSITO-ALCANCIA', _esAlcancia: true, _secundario: true, _origenSeccion: 'Alcancía', ts: 1 });
    app.descontarFuente(CUENTA, 5000, app.Libro.origen('alcancia')('dep1'));
    a.saldoRegistrado += 5000; a.depositos += 1;
    a.movimientos.push({ id: 'dep1', monto: 5000, tipo: 'yo_cuenta', fuenteOrigen: CUENTA, desc: 'Depósito en alcancía', fecha: FECHA, ts: 1 });
    return -5000;
  }, app => app.S.alcancia.movimientos.length === 0 && app.S.transferencias.length === 0],
  ['Mesada — pago de un mes', 'Mesada', app => {
    assert.equal(app.mesadaRegistrarPago({ parent: 'papa', key: '2001-0', monto: 4000, fecha: FECHA, nota: '', destino: CUENTA }).ok, true);
    return 4000;
  }, app => Object.keys(app.S.mesadas.papa.pagos).length === 0],
];

for (const [nombre, textoFila, crear, quedoVacio] of SECCIONES) {
  test('borrar desde el historial de la cuenta — ' + nombre, async () => {
    const app = entorno(), antes = saldo(app);
    const efecto = crear(app);
    assert.equal(saldo(app), antes + efecto, 'el movimiento movió la cuenta');
    const fila = filaDe(app, textoFila);
    assert.ok(fila && fila._movimientoId, 'la fila aparece en el historial de la cuenta: ' + textoFila);
    assert.equal(app._filaSecundariaTieneDueno(fila._movimientoId), true, 'el historial ofrece borrarla (ya no queda con candado)');
    await borrarComoElBoton(app, fila);
    assert.equal(app._avisoCandado, undefined, 'no responde «generado automáticamente, ve a otra sección»');
    assert.ok(app.preguntas >= 1, 'pidió confirmación');
    assert.equal(saldo(app), antes, 'el saldo de la cuenta volvió a lo de antes');
    assert.equal(quedoVacio(app), true, 'la sección dueña quedó sin el movimiento');
    assert.equal(app.Libro.verificar(app.S).ok, true);
    assert.equal(app.Libro.verificarEspejo(app.S).ok, true);
    assert.equal(filaDe(app, textoFila), undefined, 'la fila ya no sale en la cuenta');
  });
}

test('si la persona dice que NO en la confirmación, no se borra nada', async () => {
  const app = entorno(), antes = saldo(app);
  app.S.encargos[0].movimientos.push({ id: 'mv1', tipo: 'salida', desc: 'YO-PUSE-LA-PLATA', monto: 6000, fecha: FECHA, _miaCuentaSale: CUENTA, ts: 2 });
  app.descontarFuente(CUENTA, 6000, app.Libro.origen('encargos')('mv1'));
  app.S.movimientos.push({ id: 'esp-mv1', tipo: 'transferencia', fuente: CUENTA, _encargoMovimientoId: 'mv1', clase: 'neutro', _esIntercambioEncargo: true, _intercambioSalida: true, _secundario: true, monto: 6000, fecha: FECHA, desc: 'YO-PUSE-LA-PLATA' });
  app.confirmarEliminar = async () => { app.preguntas++; return false; };
  await borrarComoElBoton(app, filaDe(app, 'YO-PUSE-LA-PLATA'));
  assert.equal(app.preguntas, 1);
  assert.equal(saldo(app), antes - 6000, 'sigue descontado');
  assert.equal(app.S.encargos[0].movimientos.length, 1);
});

test('una fila secundaria sin sección dueña conocida conserva el candado', () => {
  const app = entorno();
  app.S.movimientos.push({ id: 'huerfana', tipo: 'entrada', fuente: CUENTA, monto: 10, fecha: FECHA, desc: 'HUERFANA', _secundario: true, _origenSeccion: 'Algo' });
  assert.equal(app._filaSecundariaTieneDueno('huerfana'), false);
});
