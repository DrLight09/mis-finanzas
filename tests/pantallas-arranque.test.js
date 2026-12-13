'use strict';
// Espera del módulo del PIN: nunca se cargan los datos sin PIN en un dispositivo que lo tiene puesto.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const { codigoPantallas } = require('./support/codigo-pin');

function esperar({ pin, listo }) {
  const linea = { textContent: '' }; let alVencer = null, cargas = 0;
  const window = listo ? { _firebaseLoadData: () => cargas++ } : {};
  const contexto = vm.createContext({ window, setTimeout: f => { alVencer = f; }, localStorage: { getItem: () => pin },
    document: { querySelector: () => linea, getElementById: () => null } });
  vm.runInContext(codigoPantallas(), contexto);
  vm.runInContext('esperarPantallaDelPin()', contexto);
  alVencer();
  return { cargas, pendiente: window._pendingPinGate, texto: linea.textContent };
}

test('con PIN puesto no carga los datos aunque el módulo del PIN no llegue', () => {
  const r = esperar({ pin: 'h1:sal:hash', listo: true });
  assert.equal(r.cargas, 0);
  assert.equal(r.pendiente, true, 'si llega tarde, todavía debe pedir el PIN');
  assert.match(r.texto, /tardando/);
});
test('sin PIN arranca la app pasado el plazo', () => {
  const r = esperar({ pin: null, listo: true });
  assert.deepEqual([r.cargas, r.pendiente], [1, false]);
});
test('sin PIN pero con la app a medio cargar no se da por perdida: sigue pendiente', () => {
  const r = esperar({ pin: null, listo: false });
  assert.deepEqual([r.cargas, r.pendiente], [0, true]);
});
