'use strict';
// Funciones puras de la regla «un saldo de deuda o de encargo nunca queda negativo» (la parte con formularios se prueba en
// scripts/pruebas-saldos.js, npm run saldos, en un Chromium real).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const CORE_DIR = path.join(__dirname, '..', 'js', 'core');
const ctx = loadApp([path.join(CORE_DIR, 'core-state.js'), path.join(CORE_DIR, 'calc-helpers.js')], { permissive: true });
// Los objetos del contexto vm no son del mismo reino: se comparan por JSON.
const eq = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const enc = (ini, cuentaIni, movs) => ({ saldoInicial: ini, cuentaInicial: cuentaIni, movimientos: movs });
const m = (id, tipo, monto, cuenta) => ({ id, tipo, monto, cuenta });

test('encargoSaldosPorCuenta incluye negativos y respeta lo que se quita', () => {
  const e = enc(0, '', [m('a', 'entrada', 50, 'c1'), m('b', 'salida', 70, 'c1'), m('c', 'entrada', 10, '')]);
  eq(ctx.encargoSaldosPorCuenta(e), { c1: -20, __sin__: 10 });
  eq(ctx.encargoSaldosPorCuenta(e, { ids: ['b'] }), { c1: 50, __sin__: 10 });
  eq(ctx.encargoSaldosPorCuenta(enc(100, 'c1', []), { saldoInicial: true }), {});
});

test('encargoQuedariaNegativo: bloquea borrar lo que sostiene salidas; deja borrar salidas y lo que sobra', () => {
  const e = enc(100, 'c1', [m('s', 'salida', 80, 'c1')]);
  eq(ctx.encargoQuedariaNegativo(e, { saldoInicial: true }), { cuenta: null, saldo: -80 });
  assert.equal(ctx.encargoQuedariaNegativo(e, { ids: ['s'] }), null, 'quitar una salida solo sube el saldo');
  const e2 = enc(0, '', [m('en', 'entrada', 50, 'c1'), m('sa', 'salida', 40, 'c1')]);
  assert.equal(ctx.encargoQuedariaNegativo(e2, { ids: ['en'] }).saldo, -40);
  const e3 = enc(0, '', [m('en', 'entrada', 50, 'c1'), m('sa', 'salida', 10, 'c1')]);
  assert.equal(ctx.encargoQuedariaNegativo(e3, { ids: ['en'] }).saldo, -10);
  assert.equal(ctx.encargoQuedariaNegativo(enc(100, 'c1', [m('s', 'salida', 60, 'c1')]), { ids: [] }), null);
});

test('encargoQuedariaNegativo: negativo por cuenta aunque el total quede positivo', () => {
  // entra 50 en c1 y 50 en c2; sale 40 de c1. Quitar la entrada de c1 deja c1 en −40 y el total en +10.
  const e = enc(0, '', [m('e1', 'entrada', 50, 'c1'), m('e2', 'entrada', 50, 'c2'), m('s1', 'salida', 40, 'c1')]);
  eq(ctx.encargoQuedariaNegativo(e, { ids: ['e1'] }), { cuenta: 'c1', saldo: -40 });
});

test('encargoQuedariaNegativo: un negativo que ya existía no bloquea quitar algo que no lo empeora', () => {
  const e = enc(0, '', [m('s', 'salida', 30, 'c1'), m('x', 'entrada', 5, 'c2')]);
  assert.equal(ctx.encargoQuedariaNegativo(e, { ids: ['x'] }).cuenta, null, 'el total sí baja y queda más negativo');
  assert.equal(ctx.encargoQuedariaNegativo(e, { ids: ['s'] }), null);
});

const { cargarApp, generar } = require('./support/datos-sinteticos.js');
const estado = o => JSON.parse(JSON.stringify(o));

test('saldosNegativosEnEstado: nombra deudas y encargos con saldo negativo y deja pasar los buenos', () => {
  const personas = [{ id: 'p1', nombre: 'Dani' }];
  const bueno = { personas, deudores: [{ personaId: 'p1', movimientos: [{ tipo: 'prestamo', monto: 100 }, { tipo: 'abono', monto: 100 }] }], encargos: [enc(100, 'c1', [m('s', 'salida', 100, 'c1')])] };
  eq(ctx.saldosNegativosEnEstado(estado(bueno)), []);
  const malo = { personas, deudores: [{ personaId: 'p1', movimientos: [{ tipo: 'prestamo', monto: 100 }, { tipo: 'abono', monto: 500 }] }],
    misDeudas: [{ personaId: 'p1', movimientos: [{ tipo: 'recibido', monto: 10 }, { tipo: 'pago', monto: 50 }] }],
    encargos: [{ personaId: 'p1', ...enc(0, '', [m('e', 'entrada', 50, 'c1'), m('s', 'salida', 40, 'c1'), m('e2', 'entrada', 50, 'c2')]) }] };
  malo.encargos[0].movimientos[0].monto = 10; // c1 queda en −30 aunque el total sea +20
  const r = ctx.saldosNegativosEnEstado(estado(malo));
  assert.equal(r.length, 3);
  assert.match(r[0], /Me deben · Dani: saldo negativo/);
  assert.match(r[1], /Yo debo · Dani/);
  assert.match(r[2], /Encargo de Dani: una de sus cuentas/);
  eq(ctx.saldosNegativosEnEstado(null), []);
  eq(ctx.saldosNegativosEnEstado({}), []);
});

test('saldosNegativosEnEstado: la historia sintética de la app (movimientos reales, años de datos) no trae ningún negativo', () => {
  const app = cargarApp();
  generar(app, { desde: '2024-01-01', dias: 900 });
  eq(ctx.saldosNegativosEnEstado(estado(app.S)), []);
});
