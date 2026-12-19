'use strict';
// «Me deben» y «Yo debo» eliminan por el contrato común de Reversibles (tipos 'deuda-favor' y 'deuda-contra'): regla de oro con las funciones reales
// (aplicar un movimiento y eliminarlo deja estado, saldos y libro como estaban), «eliminar dos veces», cancelar, y la única confirmación en «viejo».
// «Yo debo» además tiene tests/yo-debo-eliminar.test.js (borrado desde la cuenta, espejo y navegación).
// Corre con:  node --test tests/reversibles-deudas.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const { hoyLocal, haceDias } = require('./support/fechas');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('periodo.js'), core('rendimiento.js'), core('split.js'), core('diferencial.js'),
  core('movimientos.js'), modulo('subcuentas.js'), modulo('cuentas.js'), modulo('mesada.js'), modulo('tarjetas-credito.js'), modulo('prestado.js'), modulo('alcancia.js'), modulo('encargos.js')];
const FECHA = hoyLocal();
const clon = x => JSON.parse(JSON.stringify(x));

function entorno() {
  const app = loadApp(ARCHIVOS, { permissive: true });
  Object.assign(app.S, {
    modulos: {}, libro: [], movimientos: [], gastosVar: [], ingresosExtra: [], transferencias: [], subcuentas: [], tcMovimientos: [], tarjetasCredito: [], encargos: [],
    cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi' }], personas: [{ id: 'p1', nombre: 'Ana' }],
    misDeudas: [{ id: 'md1', personaId: 'p1', movimientos: [{ id: 'm0', tipo: 'recibido', monto: 100000, fecha: '2026-09-01', grupoId: 'g0' }], grupos: [{ id: 'g0', nombre: 'Préstamo', fechaInicio: '2026-09-01', estado: 'abierto' }] }],
    deudores: [{ id: 'd1', personaId: 'p1', nombre: 'Ana', movimientos: [{ id: 'f0', tipo: 'prestamo', monto: 100000, fecha: '2026-09-01', fuente: 'cuenta:nequi', grupoId: 'g1' }], grupos: [{ id: 'g1', nombre: 'Préstamo', fechaInicio: '2026-09-01', estado: 'abierto' }] }],
  });
  app.Libro.hidratar(app.S);
  app.sumarFuente('cuenta:nequi', 500000, { origen: { modulo: 'test' } });
  app.refresh = () => {}; app.save = () => {}; app.toast = () => {}; app.abrirMiDeuda = () => {}; app.abrirDeudor = () => {}; app._rerenderCuentaActiva = () => {};
  app.avisarMovimientoBloqueado = async () => { app._bloqueado = true; };
  app.dialogos = []; app.respuesta = true;
  app.confirmarEliminar = async o => { app.dialogos.push(o); return app.respuesta; };
  app.confirmarBorrarMovimientoViejo = async () => { app.dialogos.push({ viejo: true }); return app.respuesta; };
  app.confirmarSimulacionReversion = async () => ({ ok: true });
  if (!app.Personas) app.Personas = { nombre: () => 'Ana' };
  return app;
}
const sinLibro = app => { const c = clon(app.S); delete c.libro; return c; };
function netoLibro(app, desde) {
  const neto = new Map();
  app.S.libro.slice(desde).forEach(l => { const ref = l.origen && l.origen.ref; if (!ref) return; const k = ref + '|' + l.cuenta; neto.set(k, (neto.get(k) || 0) + Math.round(l.monto * 100)); });
  return [...neto.entries()].filter(([, v]) => v !== 0);
}
const abonoDeben = (app, fecha = FECHA) => { const d = app.S.deudores[0]; app._aplicarMovimiento({ d, tipo: 'abono', fecha, nota: '', perdon: false, encargo: null, destinos: null, destino: 'cuenta:nequi', monto: 20000, tieneExtra: false, extraMonto: 0, extPartes: [] }); return d.movimientos[d.movimientos.length - 1]; };
const pagoDebo = (app, fecha = FECHA) => { const d = app.S.misDeudas[0]; app._aplicarMovimientoMiDeuda({ d, tipo: 'pago', monto: 30000, fecha, nota: '', perdon: false, extra: 0, cuentas: [{ cuenta: 'cuenta:nequi', monto: 30000 }], partido: false }); return d.movimientos[d.movimientos.length - 1]; };

test('Me deben — abono: crear y eliminar deja el estado, el saldo y el libro como estaban', async () => {
  const app = entorno(), antes = sinLibro(app), largo = app.S.libro.length, saldo = app.getSaldoFuente('cuenta:nequi');
  const m = abonoDeben(app);
  assert.equal(app.getSaldoFuente('cuenta:nequi'), saldo + 20000);
  assert.equal((await app.eliminarMovimientoDeudor('d1', m.id)).ok, true);
  assert.equal(app.dialogos.length, 1, 'una sola pregunta');
  assert.match(app.dialogos[0].detalle, /pasará de/, 'dice cómo cambia la deuda');
  assert.deepEqual(sinLibro(app), antes); assert.equal(app.getSaldoFuente('cuenta:nequi'), saldo);
  assert.deepEqual(netoLibro(app, largo), []); assert.equal(app.Libro.verificar(app.S).ok, true);
});
test('Me deben — perdón: eliminarlo borra también el gasto que creó', async () => {
  const app = entorno(), antes = sinLibro(app), d = app.S.deudores[0];
  app._aplicarMovimiento({ d, tipo: 'pago_completo', fecha: FECHA, nota: '', perdon: true, monto: 100000, encargo: null, destinos: null, destino: '', tieneExtra: false, extraMonto: 0, extPartes: [] });
  const m = d.movimientos[d.movimientos.length - 1]; assert.ok(app.S.gastosVar.length >= 1);
  assert.equal((await app.eliminarMovimientoDeudor('d1', m.id)).ok, true);
  assert.deepEqual(sinLibro(app), antes);
});
test('Yo debo — pago: crear y eliminar deja el estado, el saldo y el libro como estaban', async () => {
  const app = entorno(), antes = sinLibro(app), largo = app.S.libro.length;
  const m = pagoDebo(app); assert.equal(app.getSaldoFuente('cuenta:nequi'), 470000);
  assert.equal((await app.eliminarMovimientoMiDeuda('md1', m.id)).ok, true);
  assert.deepEqual(sinLibro(app), antes); assert.deepEqual(netoLibro(app, largo), []); assert.equal(app.getSaldoFuente('cuenta:nequi'), 500000);
});
test('eliminar dos veces lo mismo, un id que no existe o decir que no, no cambia nada', async () => {
  const app = entorno(), m = abonoDeben(app);
  app.respuesta = false; const antes = sinLibro(app);
  assert.equal((await app.eliminarMovimientoDeudor('d1', m.id)).motivo, 'cancelado'); assert.deepEqual(sinLibro(app), antes);
  app.respuesta = true; assert.equal((await app.eliminarMovimientoDeudor('d1', m.id)).ok, true); const despues = sinLibro(app);
  assert.equal((await app.eliminarMovimientoDeudor('d1', m.id)).motivo, 'no-existe');
  assert.equal((await app.eliminarMovimientoDeudor('nadie', m.id)).motivo, 'no-existe');
  assert.equal((await app.eliminarMovimientoMiDeuda('md1', 'no-hay')).motivo, 'no-existe'); assert.deepEqual(sinLibro(app), despues);
});
test('un movimiento viejo pide UNA sola confirmación, la normal con el aviso de antigüedad (no el diálogo genérico de movimientos viejos)', async () => {
  const app = entorno(), m = pagoDebo(app, haceDias(120));
  assert.equal((await app.eliminarMovimientoMiDeuda('md1', m.id)).ok, true);
  assert.equal(app.dialogos.length, 1); assert.ok(!app.dialogos[0].viejo); assert.match(app.dialogos[0].detalle, /ya tiene tiempo/);
});
test('si la simulación exacta en el libro no se acepta, no se revierte nada', async () => {
  const app = entorno(), m = abonoDeben(app), antes = sinLibro(app);
  app.confirmarSimulacionReversion = async () => ({ ok: false });
  assert.equal((await app.eliminarMovimientoDeudor('d1', m.id)).motivo, 'cancelado');
  assert.equal(app.dialogos.length, 0, 'ni siquiera pregunta'); assert.deepEqual(sinLibro(app), antes);
});
