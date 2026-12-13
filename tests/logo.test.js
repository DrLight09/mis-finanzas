'use strict';
// El logo sale de un solo sitio (scripts/generar-iconos.js): los SVG guardados coinciden con él y la app no lo dibuja a mano.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { SVGS, PNGS } = require('../scripts/generar-iconos');
const leer = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8').replace(/\r/g, '');

test('icons/*.svg están al día con el generador (si fallan: npm run iconos)', () => {
  for (const [nombre, texto] of Object.entries(SVGS)) assert.equal(leer('icons', nombre), texto, nombre);
});
test('cada PNG existe con el tamaño que dice', () => {
  for (const { archivo, lado } of PNGS) {
    const png = fs.readFileSync(path.join(__dirname, '..', 'icons', archivo));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [lado, lado], archivo);
  }
});
test('pestaña, carga, login, PIN y menú lateral usan los archivos del logo', () => {
  const html = leer('index.html');
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" sizes="any" href="icons\/logo\.svg">/);
  assert.equal(html.match(/<img[^>]*src="icons\/logo-marca\.svg"/g).length, 3);
  assert.equal(html.match(/<img[^>]*src="icons\/logo\.svg"/g).length, 1);
});
