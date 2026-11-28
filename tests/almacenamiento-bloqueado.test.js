'use strict';
// Con el almacenamiento del navegador bloqueado o lleno (ventana privada, cookies desactivadas, cuota agotada) `localStorage.getItem/setItem`
// LANZAN. Una bandera de pantalla (ocultar saldos, sección «Necesita atención» abierta) no puede romper el botón que la cambia.
// Corre con:  node --test tests/almacenamiento-bloqueado.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const RAIZ = path.join(__dirname, '..');
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('«Ocultar saldos»: con localStorage que lanza, el botón sigue alternando y la app arranca', () => {
  const dom = new JSDOM('<!doctype html><body><button id="btn-toggle-saldos"></button><span id="heroTotal">$ 1.000</span></body>', { runScripts: 'outside-only' });
  const w = dom.window;
  const lanza = () => { throw new DOMException('almacenamiento bloqueado', 'SecurityError'); };
  Object.defineProperty(w, 'localStorage', { get() { return { getItem: lanza, setItem: lanza, removeItem: lanza }; } });
  w.exponerGlobales = () => {}; w.exponerVariables = () => {};
  const fuente = leer('js/core/saldos-ocultos.js').replace(/^import .*$/m, '');
  assert.doesNotThrow(() => w.eval(fuente), 'cargar el módulo no debe lanzar aunque getItem lance');
  const boton = w.document.getElementById('btn-toggle-saldos');
  const antes = boton.innerHTML;
  assert.doesNotThrow(() => boton.click(), 'tocar el ojo no debe lanzar aunque setItem lance');
  assert.notEqual(boton.innerHTML, antes, 'el icono del ojo sí cambió: el botón funcionó sin poder recordar la elección');
});

test('ninguna escritura de bandera de pantalla en inicio.js queda sin try/catch', () => {
  const sueltas = leer('js/modules/inicio.js').split('\n')
    .map((l, i) => [i + 1, l]).filter(([, l]) => /localStorage\.setItem/.test(l) && !/try\s*\{/.test(l));
  assert.deepEqual(sueltas, [], 'localStorage.setItem sin try en inicio.js: ' + JSON.stringify(sueltas));
});
