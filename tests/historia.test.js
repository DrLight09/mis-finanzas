'use strict';
// Contrato de «historia» (js/core/historia.js, M-02 etapa 1): Historia.ubicar encuentra cada registro de plata en S y el borrado genérico decide
// por lo que hay en S, NO por los atributos que la vista dejó en la fila (`data-movimiento-*`).
// Corre con:  node --test tests/historia.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('periodo.js'), core('rendimiento.js'), core('split.js'), core('diferencial.js'),
  core('movimientos.js'), modulo('subcuentas.js'), modulo('cuentas.js'), modulo('mesada.js'), modulo('tarjetas-credito.js'), modulo('prestado.js'), modulo('alcancia.js'), modulo('encargos.js'), path.join(RAIZ, 'tests', 'support', 'exponer-historia.js')];
const FECHA = require('./support/fechas').hoyLocal(), A = 'cuenta:nequi', B = 'cuenta:bancolombia';

function entorno() {
  const app = loadApp(ARCHIVOS, { permissive: true });
  Object.assign(app.S, {
    modulos: {}, libro: [], movimientos: [], gastosVar: [], ingresosExtra: [], transferencias: [], subcuentas: [], tcMovimientos: [], tarjetasCredito: [],
    cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi' }, { id: 'bancolombia', producto: 'ahorros', nombre: 'Bancolombia' }], personas: [], encargos: [], deudores: [], misDeudas: [],
  });
  app.Libro.hidratar(app.S);
  app.sumarFuente(A, 100000, { origen: { modulo: 'test' } });
  app.refresh = () => {}; app.save = () => {}; app.toast = (m) => { app.avisos.push(m); }; app._rerenderCuentaActiva = () => {};
  app.avisos = []; app.avisoCandado = null;
  app.avisarNoSePuede = async (t, m) => { app.avisoCandado = m; };
  app.TextEncoder = TextEncoder; app.TextDecoder = TextDecoder; app.btoa = btoa; app.atob = atob;
  app.preguntas = 0; app.confirmarEliminar = async () => { app.preguntas++; return true; };
  app.dialogo = async () => true;
  return app;
}
const ubicar = (app, id) => app.Historia.ubicar(id);
// Una fila cuyos atributos MIENTEN: tipo, monto y cuentas equivocados. El borrado solo debe tomar el id.
const filaMentirosa = id => ({ closest: () => ({ dataset: { movimientoId: id, movimientoTipo: 'transferencia', movimientoFuente: B, movimientoDestino: A, movimientoMonto: '99999999', movimientoFecha: '2001-01-01' } }) });

test('ubicar: cada colección devuelve su rama y la clave de borrado', () => {
  const app = entorno();
  Object.assign(app.S, {
    movimientos: [{ id: 'm1', tipo: 'entrada', fuente: A, monto: 1, fecha: FECHA }, { id: 'm2', tipo: 'salida_manual', fuente: A, monto: 1, fecha: FECHA }, { id: 'm3', tipo: 'apertura', fuente: A, monto: 1, fecha: FECHA }, { id: 'm4', tipo: 'rara' }],
    gastosVar: [{ id: 'g1', monto: 1, fecha: FECHA }], transferencias: [{ id: 't1', origen: A, destino: B, monto: 1, fecha: FECHA }],
    encargos: [{ id: 'e1', movimientos: [{ id: 'em1' }] }],
    deudores: [{ id: 'd1', movimientos: [{ id: 'p1', tipo: 'prestamo' }, { id: 'p2', tipo: 'abono' }] }],
    tarjetasCredito: [{ id: 'tc1', compras: [{ id: 'tcc1' }], pagos: [{ id: 'tcp1' }] }], tcMovimientos: [{ id: 'tcm1' }],
  });
  app.S.spotify = { historial: [{ id: 's1', pendienteHistorial: [{ id: 'sa1' }] }] };
  const esperado = { m1: ['movimiento', 'entrada'], m2: ['movimiento', 'salida_manual'], m3: ['movimiento', 'apertura'], m4: ['movimiento', null], g1: ['gasto', 'gasto'],
    t1: ['transferencia', 'transferencia'], em1: ['encargo', null], p1: ['prestamo', 'prestamo'], p2: ['prestamo', 'abono'], s1: ['spotify', null], sa1: ['spotify-abono', null], tcc1: ['tc-compra', null], tcp1: ['tc-pago', null], tcm1: ['tc-movimiento', null] };
  for (const [id, [rama, tipo]] of Object.entries(esperado)) {
    const h = ubicar(app, id);
    assert.ok(h, id); assert.equal(h.rama, rama, id); assert.equal(h.tipoBorrado, tipo, id); assert.equal(h.registro.id, id);
  }
  // el dueño que contiene al registro viene en `padre`
  assert.equal(ubicar(app, 'em1').padre.id, 'e1'); assert.equal(ubicar(app, 'p2').padre.id, 'd1'); assert.equal(ubicar(app, 'tcp1').padre.id, 'tc1'); assert.equal(ubicar(app, 'sa1').padre.id, 's1');
  assert.equal(ubicar(app, 'no-existe'), null); assert.equal(ubicar(app, ''), null);
});

test('borrar un gasto ignora los atributos de la fila: devuelve el monto REAL a la cuenta REAL', async () => {
  const app = entorno();
  app.S.gastosVar.push({ id: 'g1', desc: 'almuerzo', monto: 25000, fecha: FECHA, fuente: A, clase: 'gasto' });
  app.descontarFuente(A, 25000, app.Libro.origen('gastos')('g1'));
  assert.equal(app.getSaldoFuente(A), 75000);
  await app._eliminarMovimientoImpl(filaMentirosa('g1'));
  assert.equal(app.getSaldoFuente(A), 100000, 'volvió exactamente lo gastado');
  assert.equal(app.getSaldoFuente(B), 0, 'la cuenta que decía la fila no se tocó');
  assert.equal(app.S.gastosVar.length, 0);
  assert.equal(app.Libro.verificarEspejo(app.S).ok, true);
});

test('borrar una entrada y una transferencia con una fila mentirosa también revierte lo real', async () => {
  const app = entorno();
  app.S.movimientos.push({ id: 'in1', tipo: 'entrada', clase: 'ingreso', fuente: A, monto: 7000, fecha: FECHA, desc: 'x' });
  app.sumarFuente(A, 7000, app.Libro.origen('cuentas')('in1'));
  assert.equal(app.getSaldoFuente(A), 107000);
  await app._eliminarMovimientoImpl(filaMentirosa('in1'));
  assert.equal(app.getSaldoFuente(A), 100000); assert.equal(app.S.movimientos.length, 0);
  app.S.transferencias.push({ id: 'tr1', fecha: FECHA, origen: A, destino: B, monto: 30000, desc: 't' });
  app.Plata.transferir(A, B, 30000, { origenLibro: app.Libro.origen('cuentas')('tr1') });
  assert.equal(app.getSaldoFuente(B), 30000);
  await app._eliminarMovimientoImpl({ closest: () => ({ dataset: { movimientoId: 'tr1', movimientoTipo: 'gasto', movimientoMonto: '1' } }) });
  assert.equal(app.getSaldoFuente(A), 100000); assert.equal(app.getSaldoFuente(B), 0); assert.equal(app.S.transferencias.length, 0);
});

test('un id que ya no existe no revierte nada y avisa; un registro de Spotify no se borra por aquí', async () => {
  const app = entorno();
  await app._eliminarMovimientoImpl(filaMentirosa('fantasma'));
  assert.equal(app.getSaldoFuente(A), 100000); assert.ok(app.avisos.some(m => /ya se eliminó/.test(m)));
  app.S.spotify = { historial: [{ id: 's1' }] };
  await app._eliminarMovimientoImpl(filaMentirosa('s1'));
  assert.match(app.avisoCandado || '', /sección donde se creó/); assert.equal(app.S.spotify.historial.length, 1);
});

test('el detalle de un movimiento saca la nota del registro de S, abierto desde Préstamos, Encargos o Tarjetas', () => {
  const app = entorno();
  Object.assign(app.S, {
    deudores: [{ id: 'd1', movimientos: [{ id: 'p1', tipo: 'prestamo', monto: 1000, fecha: FECHA, nota: 'NOTA-PRESTAMO' }] }],
    encargos: [{ id: 'e1', movimientos: [{ id: 'em1', tipo: 'salida', monto: 500, fecha: FECHA, nota: 'NOTA-ENCARGO' }] }],
    tarjetasCredito: [{ id: 'tc1', compras: [{ id: 'tcc1', monto: 700, fecha: FECHA, nota: 'NOTA-TC' }], pagos: [] }],
  });
  const caja = { innerHTML: '' };
  app.document.getElementById = id => (id === 'mvdContent' ? caja : { classList: { add() {}, remove() {} }, style: {} });
  app.openSheet = () => {};
  const abrir = (id, cuentaKey, tipo, monto) => { caja.innerHTML = ''; app.abrirDetalleMovimiento({ dataset: { movimientoId: id, movimientoTipo: tipo, cuentaKey, movimientoMonto: String(monto), movimientoFecha: FECHA } }); return caja.innerHTML; };
  assert.match(abrir('p1', 'deudor', 'prestamo', 1000), /NOTA-PRESTAMO/);
  assert.match(abrir('em1', 'encargo', 'salida', 500), /NOTA-ENCARGO/);
  assert.match(abrir('tcc1', 'tc', 'compra', 700), /NOTA-TC/);
});
