// tests/nube-rev.test.js — escribirConBase con una nube en memoria (corre en `node --test`). Lo mismo contra el Emulador real de Firestore:
// tests-nube/sincronizacion.nube.js (`npm run nube`). Aquí se prueba la lógica de la revisión; allá, que Firestore la haga cumplir de verdad.
const test = require('node:test');
const assert = require('node:assert/strict');

// Nube mínima con transacción optimista: si el documento cambió entre el get y el commit, reintenta (como Firestore).
function nube(inicial) {
  let doc = inicial; let version = 0;
  const ref = { id: 'finanzas' };
  const runTransaction = async (_db, fn) => {
    for (;;) {
      const vistaVersion = version; let pendiente = null;
      const tx = { get: async () => ({ exists: () => doc !== null, data: () => doc }), set: (_r, d) => { pendiente = d; } };
      const res = await fn(tx);
      if (version !== vistaVersion) continue; // otro escribió en medio: reintento
      if (pendiente) { doc = pendiente; version++; }
      return res;
    }
  };
  return { ref, runTransaction, leer: () => doc };
}
const cargar = () => import('../js/core/nube-rev.js');

test('revDe: la revisión del documento, 0 si falta o no es número', async () => {
  const { revDe } = await cargar();
  assert.equal(revDe({ rev: 4 }), 4);
  assert.equal(revDe({}), 0);
  assert.equal(revDe(null), 0);
  assert.equal(revDe({ rev: '3' }), 0);
});
test('base 0 sobre nube vacía escribe la revisión 1', async () => {
  const { escribirConBase } = await cargar(); const n = nube(null);
  assert.deepEqual(await escribirConBase({ runTransaction: n.runTransaction, db: {}, ref: n.ref, payload: 'a', ts: 5, base: 0 }), { rev: 1 });
  assert.deepEqual(n.leer(), { payload: 'a', updatedAt: 5, rev: 1 });
});
test('si la nube ya va en otra revisión no escribe y devuelve el conflicto con lo que hay', async () => {
  const { escribirConBase } = await cargar(); const n = nube({ payload: 'otro', updatedAt: 1, rev: 3 });
  const r = await escribirConBase({ runTransaction: n.runTransaction, db: {}, ref: n.ref, payload: 'mio', ts: 9, base: 2 });
  assert.equal(r.conflicto, true);
  assert.equal(r.snap.data().rev, 3);
  assert.equal(n.leer().payload, 'otro');
});
test('alIntentar avisa la revisión nueva solo cuando va a escribir', async () => {
  const { escribirConBase } = await cargar(); const n = nube({ payload: 'x', updatedAt: 1, rev: 1 }); const vistas = [];
  await escribirConBase({ runTransaction: n.runTransaction, db: {}, ref: n.ref, payload: 'y', ts: 2, base: 1, alIntentar: r => vistas.push(r) });
  await escribirConBase({ runTransaction: n.runTransaction, db: {}, ref: n.ref, payload: 'z', ts: 3, base: 1, alIntentar: r => vistas.push(r) });
  assert.deepEqual(vistas, [2]);
});
test('dos guardados a la vez sobre la misma base: uno gana y el otro recibe conflicto', async () => {
  const { escribirConBase } = await cargar(); const n = nube({ payload: 'b', updatedAt: 1, rev: 1 });
  const go = p => escribirConBase({ runTransaction: n.runTransaction, db: {}, ref: n.ref, payload: p, ts: 2, base: 1 });
  const rs = await Promise.all([go('A'), go('B')]);
  assert.equal(rs.filter(r => r.rev === 2).length, 1);
  assert.equal(rs.filter(r => r.conflicto).length, 1);
});
