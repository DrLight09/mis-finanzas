'use strict';
// Rediseño: los colores de marca viven en :root (css/styles.css) y todo tinte (color con transparencia) los toma de ahí.
//   --accent:#c8f060 ⇒ --accent-rgb:200,240,96 ⇒ rgba(var(--accent-rgb),.12)
// Así cambiar la paleta es cambiar :root, sin buscar rgba(200,240,96,…) por todo el código. Esta prueba mantiene dos cosas:
//   1. cada canal --x-rgb coincide con su color base --x (si se cambia uno, hay que cambiar el otro);
//   2. no vuelve a aparecer un rgba() literal con los canales de un color de marca (salvo en atributos SVG stroke/fill/stop-color).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.join(__dirname, '..');

const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const archivos = (dir, ext) => fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })
  .flatMap(d => d.isDirectory() ? archivos(path.join(dir, d.name), ext) : (d.name.endsWith(ext) ? [path.join(dir, d.name)] : []));

const css = leer('css/styles.css');
const raiz = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
const variables = Object.fromEntries([...raiz.matchAll(/--([\w-]+):([^;]+);/g)].map(m => [m[1], m[2].trim()]));
const MARCA = { accent: 'accent', amber: 'amber', blue: 'blue', red: 'red', purple: 'purple', nu: 'nu-light' };
const hexACanales = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');

test('tokens de color: cada --x-rgb coincide con su color base de :root', () => {
  for (const [canal, base] of Object.entries(MARCA)) {
    assert.ok(variables[canal + '-rgb'], `falta --${canal}-rgb en :root`);
    assert.equal(variables[canal + '-rgb'], hexACanales(variables[base]), `--${canal}-rgb no coincide con --${base} (${variables[base]})`);
  }
});

test('tokens de color: ningún rgba() literal con los canales de un color de marca', () => {
  const fuentes = ['index.html', ...archivos('css', '.css'), ...archivos('js', '.js')];
  const sueltos = [];
  for (const f of fuentes) {
    const texto = leer(f);
    for (const canal of Object.keys(MARCA)) {
      const [r, g, b] = variables[canal + '-rgb'].split(',');
      const patron = new RegExp(`(?<!stroke=")(?<!fill=")(?<!stop-color=")rgba\\(\\s*${r}\\s*,\\s*${g}\\s*,\\s*${b}\\s*,`, 'g');
      const n = (texto.match(patron) || []).length;
      if (n) sueltos.push(`${f}: ${n} × rgba(${r},${g},${b},…) → rgba(var(--${canal}-rgb),…)`);
    }
  }
  assert.deepEqual(sueltos, []);
});

test('tokens de color: el :root crítico de index.html (primer pintado) es idéntico al de styles.css', () => {
  const html = leer('index.html');
  const inicio = html.indexOf(':root{');
  const critico = html.slice(inicio, html.indexOf('}', inicio) + 1);
  const principal = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')) + 1);
  // styles.css carga async: sin estas variables en el <head>, un rgba(var(--accent-rgb),…) del login/toast quedaría inválido hasta que llegue.
  assert.equal(critico, principal, 'Copia el :root de css/styles.css al <style> crítico de index.html');
});
