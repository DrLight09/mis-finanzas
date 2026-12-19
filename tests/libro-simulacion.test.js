'use strict';
// tests/libro-simulacion.test.js — Libro.simularReversion: qué cuentas quedarían en negativo, y cuándo, si se elimina un movimiento.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const CORE = process.env.MIS_FINANZAS_CORE_DIR || path.join(__dirname, '..', 'js', 'core');

function app() {
  const ctx = loadApp(['core-state.js', 'cuenta-efectos.js', 'periodo.js', 'rendimiento.js'].map(f => path.join(CORE, f)), { permissive: true });
  Object.assign(ctx.S, { modulos: {}, libro: [], movimientos: [], gastosVar: [], tarjetasCredito: [],
    cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }], subcuentas: [] });
  ctx.Libro.hidratar();
  return ctx;
}
const poner = (ctx, cuenta, monto, fecha, ref) => ctx.Libro.registrar('cuenta:' + cuenta, monto, { fecha, origen: { modulo: 't', ref } });

test('simularReversion: quitar un ingreso que ya se gastó deja la cuenta en negativo y dice cuándo', () => {
  const ctx = app();
  poner(ctx, 'nequi', 1000, '2026-01-01', 'ing');
  poner(ctx, 'nequi', -400, '2026-02-01', 'gasto1');
  const r = ctx.Libro.simularReversion('ing');
  assert.equal(r.ok, false);
  assert.deepEqual(JSON.parse(JSON.stringify(r.problemas)), [{ cuenta: 'cuenta:nequi', fecha: '2026-02-01', saldo: -400 }]);
});

test('simularReversion: antigüedad no importa; si sobra saldo, es seguro', () => {
  const ctx = app();
  poner(ctx, 'nequi', 1000, '2020-01-01', 'ing');
  poner(ctx, 'nequi', 500, '2020-02-01', 'otro');
  poner(ctx, 'nequi', -300, '2026-02-01', 'gasto1');
  assert.equal(ctx.Libro.simularReversion('ing').ok, true);
});

test('simularReversion: aplicación y reversión del mismo ref se quitan juntas; saldo ya negativo antes no se imputa', () => {
  const ctx = app();
  poner(ctx, 'efectivo', 100, '2026-01-01', 'x');
  poner(ctx, 'efectivo', -100, '2026-01-02', 'x');
  assert.equal(ctx.Libro.simularReversion('x').ok, true);
  const c2 = app();
  poner(c2, 'nequi', -50, '2026-01-01', 'prev');
  poner(c2, 'nequi', 10, '2026-01-02', 'y');
  assert.equal(c2.Libro.simularReversion('y').ok, true, 'ya estaba negativo antes');
  assert.equal(c2.Libro.simularReversion('inexistente').ok, true);
  assert.equal(c2.Libro.simularReversion(null).ok, true);
});

test('simularReversion: no modifica el libro ni los saldos', () => {
  const ctx = app();
  poner(ctx, 'nequi', 1000, '2026-01-01', 'ing');
  poner(ctx, 'nequi', -400, '2026-02-01', 'g');
  const antes = JSON.stringify(ctx.S.libro);
  ctx.Libro.simularReversion('ing');
  assert.equal(JSON.stringify(ctx.S.libro), antes);
  assert.equal(ctx.S.cuentas[0].saldo, 600);
});
