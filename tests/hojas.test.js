'use strict';
// tests/hojas.test.js — Las hojas (sheets) viven como texto inerte en index.html y js/core/hojas.js las inserta al arrancar.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const RAIZ = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const main = fs.readFileSync(path.join(RAIZ, 'js', 'main.js'), 'utf8');

describe('hojas como texto inerte', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const plantilla = doc.getElementById('hojas-plantilla');

  test('el HTML leído no trae ninguna hoja como elemento: todas están en la plantilla inerte', () => {
    assert.ok(plantilla, 'falta <script type="text/html" id="hojas-plantilla">');
    assert.equal(plantilla.getAttribute('type'), 'text/html');
    assert.equal(doc.querySelectorAll('.overlay[id^="sheet-"]').length, 0, 'una hoja pegada fuera de la plantilla se arma al leer la página');
    assert.ok((plantilla.textContent.match(/class="overlay"[^>]*id="sheet-/g) || []).length >= 40);
  });

  test('la plantilla no contiene etiquetas de script (cerrarían el bloque antes de tiempo)', () => {
    assert.ok(!/<\/?script/i.test(plantilla.textContent));
  });

  test('main.js carga hojas.js antes que cualquier módulo que toque las hojas', () => {
    const orden = [...main.matchAll(/^import '\.\/([^']+)';/gm)].map(m => m[1]);
    const i = orden.indexOf('core/hojas.js');
    assert.ok(i >= 0, 'hojas.js no está en main.js');
    for (const tardio of ['core/ui.js', 'core/events.js', 'core/sheet-behavior.js', 'core/sheet-teclado.js', 'core/navegacion.js']) {
      assert.ok(i < orden.indexOf(tardio), 'hojas.js debe ir antes que ' + tardio);
    }
  });

  test('insertarHojas deja las hojas en su sitio, en orden, y una segunda llamada no duplica nada', () => {
    const d = new JSDOM(html, { runScripts: 'outside-only' });
    const w = d.window;
    const codigo = fs.readFileSync(path.join(RAIZ, 'js', 'core', 'hojas.js'), 'utf8')
      .replace(/^import .*$/gm, '').replace(/^exponerGlobales\(.*$/gm, '').replace(/^export /gm, '');
    w.eval(codigo + '\nwindow.__insertar = insertarHojas;');
    const ids = [...w.document.querySelectorAll('.overlay[id^="sheet-"]')].map(e => e.id);
    assert.ok(ids.length >= 40);
    assert.equal(new Set(ids).size, ids.length, 'ids duplicados');
    assert.equal(w.document.getElementById('hojas-plantilla'), null, 'la plantilla se retira');
    assert.equal(w.__insertar(), false);
    assert.equal(w.document.querySelectorAll('.overlay[id^="sheet-"]').length, ids.length);
    const menu = w.document.getElementById('sheet-menu'), ultima = w.document.getElementById('sheet-cargo-especial-tc');
    assert.ok(menu.compareDocumentPosition(ultima) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'se conserva el orden original');
    assert.equal(menu.parentNode, w.document.body);
  });
});
