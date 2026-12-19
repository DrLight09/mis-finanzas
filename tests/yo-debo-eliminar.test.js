'use strict';
// «Yo debo» (Prestado → deudas propias):
//  1. Borrar un movimiento SIEMPRE pide confirmación (antes solo la pedía si el movimiento era viejo: el botón de basura borraba al instante).
//  2. Las filas que «Yo debo» deja en el historial de la cuenta no quedan bloqueadas como «automáticas»: se pueden borrar desde la cuenta igual que las de
//     «Me deben», y eso revierte el movimiento principal de la deuda completo (saldo de la cuenta, deuda y espejo).
// Corre con:  node --test tests/yo-debo-eliminar.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('periodo.js'), core('rendimiento.js'), core('split.js'), core('diferencial.js'),
  core('movimientos.js'), modulo('subcuentas.js'), modulo('cuentas.js'), modulo('mesada.js'), modulo('tarjetas-credito.js'), modulo('prestado.js'), modulo('alcancia.js'), modulo('encargos.js')];
const FECHA = require('./support/fechas').hoyLocal(); // de hoy: con una fecha fija la protección por antigüedad cambiaría el resultado con el tiempo

function entorno() {
  const app = loadApp(ARCHIVOS, { permissive: true });
  Object.assign(app.S, {
    modulos: {}, libro: [], movimientos: [], gastosVar: [], ingresosExtra: [], transferencias: [], subcuentas: [], tcMovimientos: [], tarjetasCredito: [], deudores: [], encargos: [],
    cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi' }],
    misDeudas: [{ id: 'md1', personaId: 'p1', movimientos: [{ id: 'm0', tipo: 'recibido', monto: 100000, fecha: '2026-09-01', grupoId: 'g0' }], grupos: [{ id: 'g0', nombre: 'Préstamo', fechaInicio: '2026-09-01', estado: 'abierto' }] }],
    personas: [{ id: 'p1', nombre: 'Ana' }],
  });
  app.Libro.hidratar(app.S);
  app.sumarFuente('cuenta:nequi', 500000, { origen: { modulo: 'test' } });
  app.refresh = () => {}; app.save = () => {}; app.toast = () => {}; app.abrirMiDeuda = () => { app._navego = true; };
  app.avisarMovimientoBloqueado = async () => {}; app.avisarNoSePuede = async (t, m) => { app._avisoCandado = m; };
  app._rerenderCuentaActiva = () => {};
  app.dialogos = []; app.respuesta = true;
  app.confirmarEliminar = async (o) => { app.dialogos.push(o); return app.respuesta; };
  if (!app.Personas) app.Personas = { nombre: () => 'Ana' };
  return app;
}
function pagar(app, monto) {
  const d = app.S.misDeudas[0];
  app._aplicarMovimientoMiDeuda({ d, tipo: 'pago', monto, fecha: FECHA, nota: '', perdon: false, extra: 0, cuentas: [{ cuenta: 'cuenta:nequi', monto }], partido: false });
  return d.movimientos[d.movimientos.length - 1];
}
const saldoNequi = app => app.getSaldoFuente('cuenta:nequi');
const filaEspejo = (app, m) => { const f = app.Libro.filaPropiaPorRef(m.id, app.S); return f && { id: f.ref, _secundario: true, _origenSeccion: f.etiqueta }; };

test('Yo debo: borrar un pago pide confirmación; si dices que no, no se toca nada', async () => {
  const app = entorno(), d = app.S.misDeudas[0], m = pagar(app, 30000);
  assert.equal(saldoNequi(app), 470000);
  app.respuesta = false;
  await app.eliminarMovimientoMiDeuda(d.id, m.id);
  assert.equal(app.dialogos.length, 1, 'debe preguntar antes de borrar');
  assert.match(app.dialogos[0].detalle, /pasará de/, 'el diálogo dice cómo cambia la deuda');
  assert.equal(d.movimientos.some(x => x.id === m.id), true, 'sigue ahí');
  assert.equal(saldoNequi(app), 470000, 'el saldo no se tocó');
});

test('Yo debo: confirmando, el pago se borra y el saldo, la deuda y el espejo vuelven a lo de antes', async () => {
  const app = entorno(), d = app.S.misDeudas[0], m = pagar(app, 30000);
  await app.eliminarMovimientoMiDeuda(d.id, m.id);
  assert.equal(app.dialogos.length, 1);
  assert.equal(saldoNequi(app), 500000);
  assert.equal(d.movimientos.length, 1, 'solo queda el préstamo inicial');
  assert.equal(app.S.movimientos.length, 0, 'sin fila espejo huérfana');
  assert.equal(app.Libro.verificarEspejo(app.S).ok, true);
  assert.equal(app._navego, true, 'desde la pantalla de la deuda sí vuelve al detalle');
});

test('Yo debo: se borra desde el historial de la cuenta (ya no queda bloqueado) y no navega fuera de la cuenta', async () => {
  const app = entorno(), d = app.S.misDeudas[0], m = pagar(app, 30000), fila = filaEspejo(app, m);
  assert.ok(fila && fila._secundario && fila._origenSeccion === 'Prestado · Yo debo', 'el espejo existe y es secundario');
  const item = { dataset: { movimientoId: fila.id, movimientoTipo: 'gasto', movimientoFuente: 'cuenta:nequi', movimientoDestino: '', movimientoMonto: '30000', movimientoFecha: FECHA } };
  await app._eliminarMovimientoImpl({ closest: () => item });
  assert.equal(app._avisoCandado, undefined, 'no debe decir «generado automáticamente, ve a otra sección»');
  assert.equal(app.dialogos.length, 1, 'también pide confirmación');
  assert.equal(saldoNequi(app), 500000, 'el saldo de la cuenta volvió');
  assert.equal(d.movimientos.length, 1, 'el movimiento principal de la deuda también se borró');
  assert.equal(app.S.movimientos.length, 0);
  assert.equal(app._navego, undefined, 'desde la cuenta NO salta al detalle de la deuda');
  assert.equal(app.Libro.verificarEspejo(app.S).ok, true);
});

test('el historial de la cuenta ofrece borrar la fila de «Yo debo» (hay sección dueña a la que delegar)', () => {
  const app = entorno(), m = pagar(app, 30000), fila = filaEspejo(app, m);
  assert.equal(app._filaSecundariaTieneDueno(fila.id), true);
  assert.equal(app._filaSecundariaTieneDueno('no-existe'), false, 'una fila sin dueño conocido sigue con candado');
});
