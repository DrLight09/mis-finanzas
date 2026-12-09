// tests-nube/reglas.nube.js — firestore.rules contra el Emulador: solo el dueño, solo con la forma de documento que la app escribe.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { entorno } = require('./ayuda.js');

let env;
test.before(async () => { env = await entorno(); });
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => { await env.clearFirestore(); });

const dueno = () => env.authenticatedContext('ana').firestore();
const otro = () => env.authenticatedContext('beto').firestore();
const anonimo = () => env.unauthenticatedContext().firestore();
const finanzas = (db, uid = 'ana') => db.doc(`usuarios/${uid}/data/finanzas`);
const valido = { payload: 'H4sIAAAA', updatedAt: 1, rev: 1 };

test('el dueño escribe finanzas con payload, updatedAt y rev', async () => {
  await assertSucceeds(finanzas(dueno()).set(valido));
});
test('otro usuario no lee ni escribe los datos del dueño', async () => {
  await assertSucceeds(finanzas(dueno()).set(valido));
  await assertFails(finanzas(otro()).get());
  await assertFails(finanzas(otro(), 'ana').set(valido));
});
test('sin sesión no se lee ni se escribe', async () => {
  await assertFails(finanzas(anonimo()).get());
  await assertFails(finanzas(anonimo()).set(valido));
});
test('finanzas rechaza claves de más, claves que faltan, rev no entero y payload vacío o gigante', async () => {
  await assertFails(finanzas(dueno()).set({ ...valido, extra: 1 }));
  await assertFails(finanzas(dueno()).set({ payload: 'x', updatedAt: 1 }));
  await assertFails(finanzas(dueno()).set({ ...valido, rev: '1' }));
  await assertFails(finanzas(dueno()).set({ ...valido, rev: 1.5 }));
  await assertFails(finanzas(dueno()).set({ ...valido, payload: '' }));
  await assertFails(finanzas(dueno()).set({ ...valido, payload: 'x'.repeat(950000) }));
  await assertSucceeds(finanzas(dueno()).set({ ...valido, payload: 'x'.repeat(949999) }));
});
test('el índice de respaldos acepta hasta 100 ítems y solo la clave items', async () => {
  const ref = dueno().doc('usuarios/ana/data/respaldos-indice');
  await assertSucceeds(ref.set({ items: Array.from({ length: 100 }, (_, i) => ({ i })) }));
  await assertFails(ref.set({ items: Array.from({ length: 101 }, (_, i) => ({ i })) }));
  await assertFails(ref.set({ items: [], otra: 1 }));
});
test('un respaldo acepta payload, updatedAt, rev y respaldo, y ninguna clave más', async () => {
  const ref = dueno().doc('usuarios/ana/data/respaldo-2026-11-30');
  await assertSucceeds(ref.set({ payload: 'abc', updatedAt: 1, rev: 1, respaldo: true }));
  await assertFails(ref.set({ payload: 'abc', updatedAt: 1, rev: 1, respaldo: true, extra: 1 }));
});
test('notificaciones guarda hasta 50 tokens y solo fcmTokens', async () => {
  const ref = dueno().doc('usuarios/ana/data/notificaciones');
  await assertSucceeds(ref.set({ fcmTokens: Array.from({ length: 50 }, (_, i) => 't' + i) }));
  await assertFails(ref.set({ fcmTokens: Array.from({ length: 51 }, (_, i) => 't' + i) }));
  await assertFails(ref.set({ fcmTokens: [], otra: 1 }));
});
test('un documento de otro nombre no se puede crear (la escritura está estrechada por id)', async () => {
  await assertFails(dueno().doc('usuarios/ana/data/inventado').set({ payload: 'x', updatedAt: 1, rev: 1 }));
});
test('el dueño lista y borra su colección de datos (borrar la cuenta y limpiar respaldos lo necesitan)', async () => {
  await assertSucceeds(finanzas(dueno()).set(valido));
  await assertSucceeds(dueno().collection('usuarios/ana/data').get());
  await assertSucceeds(finanzas(dueno()).delete());
  await assertFails(otro().collection('usuarios/ana/data').get());
});
test('nada fuera de usuarios/{uid}/… se puede leer ni escribir', async () => {
  await assertFails(dueno().doc('otra/cosa').set({ a: 1 }));
  await assertFails(dueno().doc('otra/cosa').get());
  assert.ok(true);
});
