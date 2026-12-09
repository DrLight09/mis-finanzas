'use strict';
// tests/hojas-cierre.test.js — contratos de cierre de hojas que las pruebas de navegador (que no corren en el celular) no cubren.
// Son guardas sobre el código: fallan si alguien devuelve el comportamiento anterior (Esc solo con botón X, «Nueva persona» que no se apila,
// arrastre con teclado que no mueve la hoja, borrado sin releer la nube).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const leer = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');

test('Esc cierra la hoja de arriba aunque no tenga botón X (usa su Cancelar/Cerrar o closeSheet)', () => {
  const src = leer('js', 'core', 'eventos-base.js');
  const i = src.indexOf("e.key !== 'Escape'");
  const bloque = src.slice(i, src.indexOf("e.key !== 'Tab'"));
  assert.ok(i > 0);
  assert.ok(!/if \(!id \|\| !document\.querySelector\('#sheet-' \+ id \+ ' \.sheet-x'\)\) return;/.test(bloque), 'Esc volvió a exigir .sheet-x');
  assert.match(bloque, /data-close-sheet/);
  assert.match(bloque, /closeSheet\(id\)/);
});

test('«Nueva persona» se apila sobre el selector: cerrarla por cualquier vía deja ver el selector', () => {
  const src = leer('js', 'modules', 'personas.js');
  assert.match(src, /openSheet\('sel-persona'\)/);
  assert.match(src, /openSheet\('crear-persona-global'\)/);
  assert.ok(!/getElementById\('sheet-sel-persona'\)\.classList\.remove\('open'\)/.test(src), 'el selector no debe cerrarse a mano al abrir «Nueva persona»');
  assert.ok(!/getElementById\('sheet-crear-persona-global'\)\.classList\.(add|remove)\('open'\)/.test(src));
});

test('con el teclado abierto el arrastre mueve la hoja (no solo cierra el teclado y espera a soltar)', () => {
  const src = leer('js', 'core', 'sheet-behavior.js');
  assert.ok(!/kbSoltado|kbDy/.test(src), 'volvió el modo «la hoja no se mueve con teclado»');
  assert.match(src, /posicionConTeclado/);
});

test('borrar un movimiento relee la nube sin freno antes de decidir', () => {
  const mov = leer('js', 'core', 'movimientos.js');
  assert.match(mov, /_refrescarDesdeServidor\(\{ forzar: true \}\)/);
  const sync = leer('js', 'core', 'firebase-sync.js');
  assert.match(sync, /opciones\.forzar === true/);
  assert.match(sync, /_mismoEstado\(fusion, snap\.data\(\)\.payload\)/);
});

test('la altura de la barra del navegador no se aprende ni se aplica en la app instalada', () => {
  const src = leer('js', 'core', 'sheet-teclado.js');
  assert.match(src, /display-mode: standalone/);
  assert.match(src, /if\(!instalada\) barra=parseInt/);
  assert.match(src, /if\(instalada\) return;/);
});
