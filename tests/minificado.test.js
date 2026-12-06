// El despliegue empaqueta (esbuild, con code-splitting: entradas main.js, firebase-init.js y los módulos lazy + chunks compartidos) y minifica .js y .css (scripts/preparar-despliegue.js).
// Aquí se comprueba lo que podría romperse sin que ninguna otra prueba lo vea: que de verdad se minifique, que los mapas existan y NO se
// precacheen, y que ningún import del dist apunte a un archivo que ya no está.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const raiz = path.resolve(__dirname, '..');
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-minificado-'));
const armado = spawnSync(process.execPath, [path.join(raiz, 'scripts', 'preparar-despliegue.js'), dist], { encoding: 'utf8' });
test.after(() => fs.rmSync(dist, { recursive: true, force: true }));

const listar = (dir, acc = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); e.isDirectory() ? listar(p, acc) : acc.push(p); } return acc; };
const rel = (base, f) => path.relative(base, f).split(path.sep).join('/');

test('el despliegue se arma y el código sale minificado (menos de la mitad del tamaño del fuente)', () => {
  assert.equal(armado.status, 0, armado.stdout + armado.stderr);
  // firebase-init.js queda fuera de la comparación: en dist lleva dentro el SDK de Firebase (dependencia, no código de la app).
  const peso = (base, ext) => listar(path.join(base, 'js')).filter(f => f.endsWith(ext) && !f.endsWith('firebase-init.js')).reduce((s, f) => s + fs.statSync(f).size, 0);
  assert.ok(peso(dist, '.js') < peso(raiz, '.js') * 0.55, 'el JS del dist debería pesar menos de ~55 % del fuente');
  const css = f => fs.statSync(path.join(dist, 'css', f)).size < fs.statSync(path.join(raiz, 'css', f)).size;
  assert.ok(css('styles.css') && css('pc.css'), 'el CSS también sale minificado');
});

test('cada .js del dist trae su mapa y se publica, pero ningún .map entra al precaché del Service Worker', () => {
  const js = listar(path.join(dist, 'js')).filter(f => f.endsWith('.js'));
  assert.ok(js.length >= 17 && js.length < 70, 'se esperaban ~17 entradas + chunks, hay ' + js.length);
  assert.ok(js.some(f => rel(dist, f) === 'js/main.js') && js.some(f => rel(dist, f) === 'js/modules/cuentas.js'), 'faltan entradas');
  for (const f of js) {
    assert.ok(fs.existsSync(f + '.map'), 'falta el mapa de ' + rel(dist, f));
    assert.match(fs.readFileSync(f, 'utf8'), /\/\/# sourceMappingURL=[^\n]+\.js\.map\n?$/, 'sin sourceMappingURL en ' + rel(dist, f));
  }
  const sw = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
  const precache = JSON.parse(/const PRECACHE = (\[[\s\S]*?\]);/.exec(sw)[1]);
  assert.equal(precache.filter(p => p.endsWith('.map')).length, 0, 'un .map está en el PRECACHE (daría 404 o inflaría la instalación)');
  for (const f of js) assert.ok(precache.includes(rel(dist, f)), rel(dist, f) + ' no está en el PRECACHE');
});

test('todo import relativo del dist (estático o import()) apunta a un archivo que existe', () => {
  const re = /(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g;
  let revisados = 0;
  for (const f of listar(path.join(dist, 'js')).filter(x => x.endsWith('.js'))) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(re)) {
      revisados++;
      assert.ok(fs.existsSync(path.resolve(path.dirname(f), m[1])), `${rel(dist, f)} importa ${m[1]} y no existe`);
    }
  }
  assert.ok(revisados > 10, 'se esperaba revisar imports, se revisaron ' + revisados);
});

test('el código minificado conserva las globales que usa el HTML y las pruebas (las llaves de exponerGlobales no se renombran)', () => {
  const src = listar(path.join(dist, 'js')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(f, 'utf8')).join('\n');
  for (const nombre of ['hidratarEstado', 'conEstadoAislado', 'aplicarMigraciones']) assert.ok(src.includes(nombre + ':'), nombre + ' perdió su nombre al minificar');
});

test('el SDK de Firebase va empaquetado en el dist: sin imports al CDN de gstatic ni precargas inútiles en el index', () => {
  const inicio = fs.readFileSync(path.join(dist, 'js/core/firebase-init.js'), 'utf8');
  assert.ok(!/www\.gstatic\.com\/firebasejs/.test(inicio), 'firebase-init.js del dist sigue importando Firebase del CDN');
  assert.ok(fs.statSync(path.join(dist, 'js/core/firebase-init.js')).size > 200 * 1024, 'el SDK no parece estar dentro de firebase-init.js');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(!/<link[^>]+(modulepreload|preconnect)[^>]+www\.gstatic\.com/.test(html), 'el index precarga o preconecta a www.gstatic.com aunque el SDK ya va dentro');
  assert.ok(/<script type="module" src="js\/core\/firebase-init\.js" async><\/script>/.test(html), 'el index debe cargar firebase-init.js como módulo async');
});

test('el index del dist precarga (modulepreload) todos los trozos que main.js y firebase-init.js importan de forma estática, y nada más', () => {
  const estaticos = (rutaRel, vistos) => {
    if (vistos.has(rutaRel)) return;
    vistos.add(rutaRel);
    const abs = path.join(dist, rutaRel), src = fs.readFileSync(abs, 'utf8');
    for (const m of src.matchAll(/(?:\bfrom|\bimport)\s*"(\.{1,2}\/[^"]+\.js)"/g)) estaticos(path.posix.normalize(path.posix.join(path.posix.dirname(rutaRel), m[1])), vistos);
  };
  const cierre = new Set();
  ['js/main.js', 'js/core/firebase-init.js'].forEach(e => estaticos(e, cierre));
  const esperados = [...cierre].filter(r => r.startsWith('js/chunks/')).sort();
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const precargados = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => m[1]).sort();
  assert.ok(esperados.length >= 5, 'no se encontraron chunks de arranque: ¿cambió la forma de los imports?');
  assert.deepEqual(precargados, esperados, 'las precargas del index no coinciden con los chunks de arranque (sobra o falta alguno)');
  precargados.forEach(h => assert.ok(fs.existsSync(path.join(dist, h)), 'precarga a un archivo que no existe: ' + h));
});
