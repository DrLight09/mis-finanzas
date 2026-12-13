'use strict';
// El diálogo común debe responder a sus botones desde que carga el archivo: la pantalla del PIN lo usa antes de que haya datos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

function cargar() {
  const elementos = {};
  const crear = () => { const oyentes = {}; const clases = new Set(); return {
    addEventListener: (tipo, f) => { oyentes[tipo] = f; }, pulsar() { oyentes.click.call(this, { target: this }); },
    classList: { add: c => clases.add(c), remove: c => clases.delete(c), toggle: () => {}, contains: c => clases.has(c) } }; };
  const codigo = fs.readFileSync(path.join(__dirname, '../js/core/dialogos.js'), 'utf8')
    .replace(/^import .*$/gm, '').replace(/^export /gm, '').replace(/^(exponerGlobales|exponerVariables)\([\s\S]*?\);/gm, '');
  const contexto = vm.createContext({ window: {}, document: { getElementById: id => (elementos[id] ||= crear()), createElement: crear } });
  vm.runInContext(codigo, contexto);
  return { contexto, el: id => elementos[id] };
}

for (const [boton, esperado] of [['dialog-confirm', true], ['dialog-cancel', false]]) {
  test(`el botón ${boton} responde sin que la app haya cableado nada más`, async () => {
    const { contexto, el } = cargar();
    const respuesta = vm.runInContext("dialogo('Título', 'Mensaje')", contexto);
    el(boton).pulsar();
    assert.equal(await respuesta, esperado);
    assert.equal(el('dialog-overlay').classList.contains('open'), false);
  });
}
