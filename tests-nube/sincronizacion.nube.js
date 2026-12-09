// tests-nube/sincronizacion.nube.js — escribirConBase (js/core/nube-rev.js, la misma función que usa la app) contra el Emulador:
// dos dispositivos que guardan a la vez no se pisan; el que llega tarde recibe el conflicto y no escribe nada.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { entorno, runTransaction } = require('./ayuda.js');

let env, escribirConBase, revDe;
test.before(async () => {
  ({ escribirConBase, revDe } = await import('../js/core/nube-rev.js'));
  env = await entorno();
});
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => { await env.clearFirestore(); });

const dispositivo = () => { const db = env.authenticatedContext('ana').firestore(); return { db, ref: db.doc('usuarios/ana/data/finanzas') }; };
const guardar = (d, base, payload, extra = {}) => escribirConBase({ runTransaction, db: d.db, ref: d.ref, payload, ts: Date.now(), base, ...extra });
const leer = async d => { const s = await d.ref.get(); return s.exists ? s.data() : null; };

test('el primer guardado (nube vacía, base 0) crea la revisión 1', async () => {
  const a = dispositivo();
  const r = await guardar(a, 0, 'uno');
  assert.deepEqual(r, { rev: 1 });
  const d = await leer(a);
  assert.equal(d.payload, 'uno');
  assert.equal(d.rev, 1);
});
test('guardados seguidos del mismo dispositivo suben la revisión de a una', async () => {
  const a = dispositivo();
  await guardar(a, 0, 'uno');
  assert.deepEqual(await guardar(a, 1, 'dos'), { rev: 2 });
  assert.deepEqual(await guardar(a, 2, 'tres'), { rev: 3 });
  assert.equal((await leer(a)).payload, 'tres');
});
test('si otro dispositivo guardó antes, el segundo recibe el conflicto y la nube conserva lo del primero', async () => {
  const a = dispositivo(), b = dispositivo();
  await guardar(a, 0, 'base');
  assert.deepEqual(await guardar(a, 1, 'de A'), { rev: 2 });
  const r = await guardar(b, 1, 'de B'); // B calculó su payload sobre la rev 1, ya vieja
  assert.equal(r.conflicto, true);
  assert.equal(revDe(r.snap.data()), 2, 'el conflicto trae la revisión real de la nube');
  const d = await leer(a);
  assert.equal(d.payload, 'de A', 'lo de B no pisó a A');
  assert.equal(d.rev, 2);
});
test('tras el conflicto, reintentar sobre la revisión nueva sí guarda', async () => {
  const a = dispositivo(), b = dispositivo();
  await guardar(a, 0, 'base');
  await guardar(a, 1, 'de A');
  const r = await guardar(b, 1, 'de B');
  assert.equal(r.conflicto, true);
  assert.deepEqual(await guardar(b, revDe(r.snap.data()), 'de A y B fusionado'), { rev: 3 });
  assert.equal((await leer(a)).payload, 'de A y B fusionado');
});
test('dos guardados a la vez sobre la misma base: exactamente uno gana y el otro recibe conflicto', async () => {
  const a = dispositivo(), b = dispositivo();
  await guardar(a, 0, 'base');
  const [ra, rb] = await Promise.all([guardar(a, 1, 'de A'), guardar(b, 1, 'de B')]);
  const ganadores = [ra, rb].filter(r => r.rev === 2);
  const conflictos = [ra, rb].filter(r => r.conflicto);
  assert.equal(ganadores.length, 1, 'uno solo escribe la rev 2');
  assert.equal(conflictos.length, 1, 'el otro recibe conflicto');
  assert.equal((await leer(a)).rev, 2);
});
test('una base mayor que la de la nube también es conflicto (no escribe a ciegas)', async () => {
  const a = dispositivo();
  await guardar(a, 0, 'uno');
  const r = await guardar(a, 5, 'salto');
  assert.equal(r.conflicto, true);
  assert.equal((await leer(a)).rev, 1);
});
test('un documento viejo sin rev cuenta como revisión 0', async () => {
  const a = dispositivo();
  await env.withSecurityRulesDisabled(async ctx => { await ctx.firestore().doc('usuarios/ana/data/finanzas').set({ payload: 'viejo', updatedAt: 1 }); });
  assert.deepEqual(await guardar(a, 0, 'nuevo'), { rev: 1 });
});
test('alIntentar recibe la revisión que se va a escribir y no se llama si hay conflicto', async () => {
  const a = dispositivo();
  const vistas = [];
  await guardar(a, 0, 'uno', { alIntentar: rev => vistas.push(rev) });
  await guardar(a, 7, 'conflicto', { alIntentar: rev => vistas.push(rev) });
  assert.deepEqual(vistas, [1]);
});
test('la escritura de la transacción pasa por las reglas: un payload vacío se rechaza y no sube la revisión', async () => {
  const a = dispositivo();
  await guardar(a, 0, 'uno');
  await assert.rejects(() => guardar(a, 1, ''));
  assert.equal((await leer(a)).rev, 1);
});
