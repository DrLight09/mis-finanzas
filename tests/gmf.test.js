const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const cargar = () => import('data:text/javascript,' + encodeURIComponent(
  fs.readFileSync(path.join(__dirname, '../js/core/gmf.js'), 'utf8').replace(/^import .*$/m, '').replace(/^exponerGlobales.*$/m, '')));

test('4x1000: casos G1 a G5 y reglas de exención', async () => {
  const { calcularGmf: c, maximoConGmf } = await cargar();
  const a = { producto: 'ahorros', destino: 'efectivo', anio: 2026 };
  assert.equal(c({ ...a, monto: 500000 }).cobro, 2000);
  assert.equal(c({ ...a, monto: 500000, esCuentaMarcada: true, usado: 18000000 }).cobro, 676.4);
  assert.equal(c({ ...a, producto: 'deposito', destino: 'tercero', monto: 600000, usado: 3000000 }).cobro, 782.76);
  assert.deepEqual(c({ ...a, destino: 'misma-entidad', monto: 600000 }), { base: 0, exento: 0, cobro: 0 });
  assert.equal(maximoConGmf(1000000, a), 996015);
  assert.equal(c({ ...a, monto: 100000, esquema: 'consolidado' }).cobro, 0);
  assert.equal(c({ ...a, monto: 100000, esquema: 'consolidado', compartida: true }).cobro, 400);
  assert.equal(c({ ...a, producto: 'corriente', monto: 100000, esCuentaMarcada: true }).cobro, 400);
  assert.equal(c({ ...a, producto: 'efectivo', monto: 100000 }).cobro, 0);
  assert.equal(c({ ...a, monto: 100000, bancoAsume: true }).cobro, 0);
  assert.throws(() => c({ ...a, destino: 'x', monto: 1 }));
});
