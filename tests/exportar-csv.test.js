'use strict';
// Exportar CSV (parte pura: js/core/exportar-csv.js): fórmulas escapadas solo en texto, montos intactos, libro completo y ordenado.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

globalThis.window = globalThis; // el módulo se registra en `window` (puente global) al cargar
const cargar = () => import(pathToFileURL(path.join(__dirname, '..', 'js', 'core', 'exportar-csv.js')).href);

describe('exportar CSV', () => {
  test('el texto que empieza por = + - @ se escapa; los montos (aunque sean negativos) no', async () => {
    const { aCSV, escaparFormula } = await cargar();
    for (const t of ['=SUMA(A1)', '+57 300', '-cmd', '@usuario']) assert.equal(escaparFormula(t), "'" + t);
    assert.equal(escaparFormula('almuerzo'), 'almuerzo');
    const csv = aCSV([['Descripción', 'Monto'], ['=1+1', -5000], ['normal', 120]], [1]);
    assert.equal(csv, '"Descripción","Monto"\n"\'=1+1","-5000"\n"normal","120"');
  });

  test('las comillas se duplican y las comas no rompen la celda', async () => {
    const { aCSV } = await cargar();
    assert.equal(aCSV([['a'], ['dijo "hola", y se fue']]), '"a"\n"dijo ""hola"", y se fue"');
  });

  test('el libro exporta todas las entradas de las cuentas, la más nueva primero, con el nombre de la cuenta', async () => {
    const { filasLibro } = await cargar();
    const S = { libro: [
      { cuenta: 'cuenta:a', fecha: '2026-01-05', monto: 1000, tipo: 'apertura', desc: 'Saldo inicial', origen: { modulo: 'cuentas' } },
      { cuenta: 'cuenta:a', fecha: '2026-03-01', monto: -250, tipo: 'movimiento', desc: 'Café', origen: { modulo: 'gastos' } },
      { cuenta: 'subcuenta:x', fecha: '2026-02-01', monto: 5, tipo: 'rendimiento', desc: 'Intereses', origen: { modulo: 'cuentas' } },
      null, { fecha: '2026-04-01', monto: 1 },
    ] };
    const f = filasLibro(S, id => 'Nombre de ' + id);
    assert.deepEqual(f[0], ['Fecha', 'Cuenta', 'Tipo', 'Descripción', 'Monto', 'Módulo']);
    assert.deepEqual(f.slice(1).map(r => r[0]), ['2026-03-01', '2026-02-01', '2026-01-05']);
    assert.deepEqual(f[1], ['2026-03-01', 'Nombre de cuenta:a', 'Movimiento', 'Café', -250, 'gastos']);
    assert.equal(f[2][2], 'Intereses');
  });
});
