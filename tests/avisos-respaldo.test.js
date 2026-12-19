'use strict';
// Avisos al importar o restaurar un respaldo (configuracion.js, _avisosDelRespaldo / _textoImpacto): se muestran junto al impacto, NO bloquean.
// Corre con:  node --test tests/avisos-respaldo.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const { hoyLocal, haceDias } = require('./support/fechas');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f);
const modulo = f => path.join(RAIZ, 'js', 'modules', f);
const app = () => loadApp([core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('umbrales.js'), core('resumen-datos.js'), modulo('configuracion.js')], { permissive: true });
const foto = (fecha, valor) => ({ fecha, valor, valorVisible: valor });
const sumarDias = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };

test('un respaldo sano no trae avisos', () => {
  const ctx = app();
  assert.deepEqual([...ctx._avisosDelRespaldo({ cuentas: [], patrimonioHistorial: [foto(haceDias(40), 1000), foto(haceDias(5), 1000)] })], []);
  assert.deepEqual([...ctx._avisosDelRespaldo({})], []);
  assert.deepEqual([...ctx._avisosDelRespaldo(null)], []);
});
test('puntos del historial con fecha futura se avisan, con la fecha más lejana', () => {
  const ctx = app(), lejos = sumarDias(60);
  const a = ctx._avisosDelRespaldo({ patrimonioHistorial: [foto(haceDias(2), 1000), foto(sumarDias(10), 1000), foto(lejos, 1000)] });
  assert.equal(a.length >= 1, true);
  assert.match(a[0], /2 puntos del historial de patrimonio tienen fecha futura/);
  assert.ok(a[0].includes(lejos));
  assert.match(ctx._avisosDelRespaldo({ patrimonioHistorial: [foto(sumarDias(3), 1000)] })[0], /^1 punto del historial/);
});
test('un mes cuyo cambio de patrimonio no se explica con ingresos y gastos se avisa', () => {
  const ctx = app();
  const a = ctx._avisosDelRespaldo({ patrimonioHistorial: [foto('2025-01-15', 100000), foto('2025-02-20', 900000)] });
  assert.equal(a.length, 1);
  assert.match(a[0], /sin explicar/); assert.match(a[0], /2025-02/);
});
test('el resumen del impacto incluye los avisos, y un archivo raro no rompe el resumen', () => {
  const ctx = app();
  const texto = ctx._textoImpacto({ cuentas: [], patrimonioHistorial: [foto(sumarDias(5), 1)] }, 'en el archivo');
  assert.match(texto, /Avisos \(no impiden continuar\)/); assert.match(texto, /fecha futura/);
  assert.doesNotMatch(ctx._textoImpacto({ cuentas: [] }, 'en el archivo'), /Avisos/);
  assert.doesNotThrow(() => ctx._textoImpacto({ patrimonioHistorial: 'roto', cuentas: 5 }, 'en el archivo'));
});
test('los avisos no bloquean: la validación de estructura sigue sin errores', () => {
  const ctx = app();
  assert.deepEqual(JSON.parse(JSON.stringify(ctx._validarEstructuraJSON({ schemaVersion: 14, cuentas: [], subcuentas: [], patrimonioHistorial: [foto(sumarDias(30), 1)] }))), []);
});
