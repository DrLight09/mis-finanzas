'use strict';
// V3: una compra de tarjeta se busca SOLO por id. Antes, si el id existía pero esa compra ya estaba eliminada, caía a emparejar por
// descripción + monto y devolvía OTRA compra idéntica (dos «Netflix» de 30.000 de meses distintos): al revertir un cargo se borraba la equivocada.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const CORE = f => path.join(__dirname, '..', 'js', 'core', f), MOD = f => path.join(__dirname, '..', 'js', 'modules', f);
const app = loadApp([CORE('core-state.js'), CORE('calc-helpers.js'), MOD('tarjetas-credito.js')], { permissive: true });

test('tcBuscarCompraPorId: devuelve la compra viva con ese id', () => {
  const tc = { compras: [{ id: 'a', desc: 'Netflix', monto: 30000 }, { id: 'b', desc: 'Netflix', monto: 30000 }] };
  assert.equal(app.tcBuscarCompraPorId(tc, 'b').id, 'b');
});

test('tcBuscarCompraPorId: si la compra de ese id ya fue eliminada NO devuelve otra idéntica', () => {
  const tc = { compras: [{ id: 'a', desc: 'Netflix', monto: 30000, eliminado: true }, { id: 'b', desc: 'Netflix', monto: 30000 }] };
  assert.equal(app.tcBuscarCompraPorId(tc, 'a'), undefined, 'la segunda compra sigue en su sitio, sin tocar');
});

test('tcBuscarCompraPorId: sin id o con un id que no existe no adivina', () => {
  const tc = { compras: [{ id: 'b', desc: 'Netflix', monto: 30000 }] };
  assert.equal(app.tcBuscarCompraPorId(tc, ''), undefined);
  assert.equal(app.tcBuscarCompraPorId(tc, 'zzz'), undefined);
  assert.equal(app.tcBuscarCompraPorId({}, 'b'), undefined);
});
