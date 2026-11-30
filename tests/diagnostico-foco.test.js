'use strict';
// Diagnóstico del foco (js/core/diagnostico-foco.js): anota en «Errores recientes» cuando un campo pierde el foco justo después de recibirlo
// o no lo recibe al tocarlo; no anota el uso normal. Corre con:  node --test tests/diagnostico-foco.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { JSDOM } = require('jsdom');
const RAIZ = path.join(__dirname, '..');
let n = 0;

async function entorno() {
  const dom = new JSDOM('<!doctype html><body><div class="overlay open"><div class="sheet" id="sh1"><input id="a" type="text"><input id="b" type="number"><input id="c" type="checkbox"></div></div></body>', { pretendToBeVisual: true });
  const datos = new Map();
  Object.assign(globalThis, { document: dom.window.document, localStorage: { getItem: k => (datos.has(k) ? datos.get(k) : null), setItem: (k, v) => datos.set(k, String(v)), removeItem: k => datos.delete(k) } });
  const sufijo = '?t=' + (++n);
  const registro = await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'registro-errores.js')).href + sufijo);
  // el diagnóstico importa './registro-errores.js' sin sufijo: se usa el mismo almacén (localStorage simulado) para leer lo que anota
  await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'diagnostico-foco.js')).href + sufijo);
  return { dom, esperar: ms => new Promise(r => setTimeout(r, ms)), errores: () => JSON.parse(datos.get('mf-errores') || '[]').filter(e => e.origen === 'foco') };
}
const limpiar = () => { delete globalThis.document; delete globalThis.localStorage; };

test('uso normal (se toca un campo y queda enfocado): no anota nada', async () => {
  const { dom, esperar, errores } = await entorno();
  try {
    const a = dom.window.document.getElementById('a');
    a.dispatchEvent(new dom.window.Event('pointerup', { bubbles: true }));
    a.focus();
    await esperar(450);
    assert.deepEqual(errores(), []);
  } finally { limpiar(); }
});

test('se toca un campo y NO queda con el foco: se anota con el estado de la hoja', async () => {
  const { dom, esperar, errores } = await entorno();
  try {
    const a = dom.window.document.getElementById('a');
    a.dispatchEvent(new dom.window.Event('pointerup', { bubbles: true })); // toque sin que el campo llegue a enfocarse
    await esperar(450);
    const lista = errores();
    assert.equal(lista.length, 1);
    assert.match(lista[0].mensaje, /Tocaste un campo y no quedó con el foco/);
    assert.match(lista[0].mensaje, /hoja=sh1/);
    assert.match(lista[0].mensaje, /campo=a/);
  } finally { limpiar(); }
});

test('el campo recibe el foco y lo pierde al instante sin que se toque otra cosa: se anota', async () => {
  const { dom, errores } = await entorno();
  try {
    const a = dom.window.document.getElementById('a');
    a.focus(); a.blur();
    const lista = errores();
    assert.equal(lista.length, 1);
    assert.match(lista[0].mensaje, /perdió el foco a los \d+ ms de recibirlo/);
  } finally { limpiar(); }
});

test('pasar de un campo a otro, o tocar casillas, no se anota', async () => {
  const { dom, esperar, errores } = await entorno();
  try {
    const d = dom.window.document;
    d.getElementById('a').focus(); await esperar(300);
    d.getElementById('b').focus();                       // pasar a otro campo: el primero pierde el foco pero con relatedTarget
    d.getElementById('c').dispatchEvent(new dom.window.Event('pointerup', { bubbles: true })); // una casilla no abre teclado
    await esperar(450);
    assert.deepEqual(errores(), []);
  } finally { limpiar(); }
});
