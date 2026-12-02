'use strict';
// M9 — lo que está repetido a propósito se vigila con una máquina, no con un comentario «recuerda actualizar…».
//   1) La configuración de Firebase vive en DOS archivos (firebase-init.js, notificaciones-push.js): tienen que ser idénticas.
//   2) El códec del payload (js/core/payload-codec.js) es UNO solo: lo usan la app y el runner de notificaciones.
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.join(__dirname, '..');
const leer = rel => fs.readFileSync(path.join(raiz, rel), 'utf8').replace(/\r/g, '');

// Extrae el literal `{ ... }` que sigue a «<nombre> = » y lo evalúa (son objetos planos de strings).
function objeto(rel, nombre) {
  const src = leer(rel);
  const i = src.search(new RegExp('\\b' + nombre + '\\s*=\\s*\\{'));
  assert.ok(i >= 0, `${rel}: no encuentro ${nombre}`);
  const ini = src.indexOf('{', i);
  let prof = 0, fin = ini;
  for (; fin < src.length; fin++) { if (src[fin] === '{') prof++; else if (src[fin] === '}' && --prof === 0) break; }
  return JSON.parse(JSON.stringify(vm.runInNewContext('(' + src.slice(ini, fin + 1) + ')')));
}
describe('paridad-config-firebase', () => {
  const init = objeto('js/core/firebase-init.js', 'firebaseConfig');
  const push = objeto('js/core/notificaciones-push.js', '_FCM_CONFIG');
  test('la config tiene los 6 campos esperados', () => {
    for (const k of ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId']) assert.ok(init[k], k);
  });
  test('notificaciones-push.js repite exactamente la config de firebase-init.js', () => assert.deepEqual(push, init));
  test('sw.js ya no carga el SDK de Firebase ni repite su config', () => {
    const sw = leer('sw.js');
    assert.ok(!/importScripts\s*\(/.test(sw), 'sin importScripts');
    assert.ok(!/firebase\.initializeApp|apiKey/.test(sw), 'sin SDK ni config de Firebase');
    assert.ok(/addEventListener\('push'/.test(sw), 'recibe avisos con el evento push nativo');
  });
  test('el proyecto es coherente en todos los campos (no queda mezcla de dos proyectos)', () => {
    assert.ok(init.authDomain.startsWith(init.projectId + '.'));
    assert.ok(init.storageBucket.startsWith(init.projectId + '.'));
    assert.ok(init.appId.includes(':web:'));
  });
});

describe('codec-gz1: un solo códec para la app y para el push', () => {
  // El runner de notificaciones (Node) ya no tiene su copia: carga el MISMO módulo ES que la app (Node ≥ 20.19 lo permite con require).
  const codec = require(path.join(raiz, 'js', 'core', 'payload-codec.js'));
  const textos = ['{"a":1}', JSON.stringify({ nombre: 'Ahorró ñandú 🎉 "comillas"', n: Array.from({ length: 4000 }, (_, i) => i) }), 'x'.repeat(100000)];

  test('el runner usa el códec de la app y no existe una copia', () => {
    assert.match(leer('scripts/notificaciones/run.js'), /require\('\.\.\/\.\.\/js\/core\/payload-codec\.js'\)/);
    assert.equal(fs.existsSync(path.join(raiz, 'scripts', 'notificaciones', 'payload-codec.js')), false);
  });
  test('ida y vuelta con acentos, emoji y textos grandes; el resultado lleva el prefijo gz1:', async () => {
    for (const t of textos) {
      const comprimido = await codec.codificarPayload(t);
      assert.ok(comprimido.startsWith(codec.PREFIJO_GZ));
      assert.equal(await codec.decodificarPayload(comprimido), t);
    }
  });
  test('un texto sin prefijo (datos antiguos sin comprimir) pasa tal cual', async () => {
    assert.equal(await codec.decodificarPayload('{"x":1}'), '{"x":1}');
  });
  test('un gz1: dañado se devuelve tal cual (JSON.parse fallará → parse-error, nunca se pisa la nube)', async () => {
    const malo = 'gz1:esto-no-es-gzip';
    const silenciar = console.error; console.error = () => {};
    try { assert.equal(await codec.decodificarPayload(malo), malo); } finally { console.error = silenciar; }
  });
});
