'use strict';
// Bienvenida: cuándo sale y qué secciones se pueden ocultar.
//   node --test tests/bienvenida.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { loadApp } = require('./support/load-app');

const core = f => path.join(__dirname, '..', 'js', 'core', f);
const app = S => {
  const a = loadApp([core('secciones.js'), core('bienvenida-arranque.js')], { permissive: true });
  a.S = S;
  return a;
};
const nuevo = () => ({ cuentas: [{ id: 'efectivo', producto: 'efectivo' }] });

test('sale a quien no tiene nada cargado y deja de salir al terminarla', () => {
  const a = app(nuevo());
  assert.equal(a.debeMostrarBienvenida(), true);
  a.S.bienvenidaVista = true;
  assert.equal(a.debeMostrarBienvenida(), false);
});

test('no sale a quien ya usaba la app, salvo que la hubiera dejado a medias', () => {
  const a = app({ ...nuevo(), gastosVar: [{ id: 'g' }] });
  assert.equal(a.debeMostrarBienvenida(), false);
  a.S.bienvenidaPendiente = true;
  assert.equal(a.debeMostrarBienvenida(), true);
});

test('una sección oculta se recuerda; sin dato guardado está visible', () => {
  const a = app(nuevo());
  assert.equal(a.seccionActiva('encargos'), true);
  a.S.modulos = { encargos: false };
  assert.equal(a.seccionActiva('encargos'), false);
});

test('las secciones con datos propios no se pueden ocultar', () => {
  const a = app(nuevo());
  for (const id of ['tarjetas', 'encargos', 'comprometida', 'alcancia']) assert.equal(a.seccionConDatos(id), false, id);
  Object.assign(a.S, { tarjetasCredito: [{ deuda: 5000 }], encargos: [{}], plataComprometida: [{}], alcancia: { saldoRegistrado: 100 } });
  for (const id of ['tarjetas', 'encargos', 'comprometida', 'alcancia']) assert.equal(a.seccionConDatos(id), true, id);
  assert.equal(a.seccionConDatos('mesada'), false);
});
