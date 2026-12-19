// tests/respaldos.test.js — Respaldos automáticos (docs/respaldos-automaticos.md).
// Parte 1: js/core/respaldos.js (módulo ES, se importa tal cual) contra un Firestore y un almacén de IndexedDB simulados.
// Parte 2: integración con js/core/firebase-sync.js real (vm, igual que tests/sesion-y-despliegue.test.js): cuándo se respalda,
//          que un respaldo roto nunca impide guardar, y qué pasa al importar / borrar todo.
// Corre con:  node --test tests/respaldos.test.js   (o todo: npm test)
const { describe, test, before } = require('node:test');
const { codigoPantallas } = require('./support/codigo-pin');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { pathToFileURL } = require('node:url');
const { loadApp } = require('./support/load-app');
const { createFakeDom } = require('./support/fake-dom');

const CORE = process.env.MIS_FINANZAS_CORE_DIR || path.join(__dirname, '..', 'js', 'core');
const leer = f => fs.readFileSync(path.join(CORE, f), 'utf8');
const gz = txt => 'gz1:' + zlib.gzipSync(txt).toString('base64');
const esperar = ms => new Promise(r => setTimeout(r, ms));
const hasta = async (cond, ms = 5000) => { const t0 = Date.now(); while (!cond()) { if (Date.now() - t0 > ms) throw new Error('timeout esperando la condición'); await esperar(5); } };

// ── Firestore simulado: documentos por ruta + transacciones que exigen «leer antes de escribir» como el real ──────────
function crearNube(inicial = {}) {
  const docs = new Map(Object.entries(inicial));
  const rutaDe = ref => ref.ruta;
  const doc = (db, ...partes) => ({ ruta: partes.join('/'), id: partes[partes.length - 1] });
  const snap = (ref) => { const d = docs.get(rutaDe(ref)); return { id: ref.id, exists: () => d !== undefined, data: () => d }; };
  const firebase = {
    db: {}, doc,
    getDoc: async ref => snap(ref),
    deleteDoc: async ref => { docs.delete(rutaDe(ref)); },
    setDoc: async (ref, datos) => { docs.set(rutaDe(ref), datos); },
    collection: (db, ...partes) => ({ prefijo: partes.join('/') + '/' }),
    getDocs: async col => {
      const hijos = [...docs.keys()].filter(k => k.startsWith(col.prefijo) && !k.slice(col.prefijo.length).includes('/'));
      return { forEach: f => hijos.forEach(k => f({ id: k.slice(col.prefijo.length), data: () => docs.get(k) })) };
    },
    runTransaction: async (db, fn) => {
      const pend = []; let escribio = false;
      const tx = {
        get: async ref => { if (escribio) throw new Error('Firestore: todas las lecturas deben ir antes de las escrituras'); return snap(ref); },
        set: (ref, datos) => { escribio = true; pend.push(['set', ref, datos]); },
        delete: ref => { escribio = true; pend.push(['delete', ref]); },
      };
      const r = await fn(tx);
      pend.forEach(([op, ref, datos]) => { if (op === 'set') docs.set(rutaDe(ref), datos); else docs.delete(rutaDe(ref)); });
      return r;
    },
  };
  return { docs, firebase };
}
const PRINCIPAL = 'usuarios/u1/data/finanzas';
const INDICE = 'usuarios/u1/data/respaldos-indice';
const plano = o => JSON.stringify(o);
const decodificar = async p => (typeof p === 'string' && p.startsWith('gz1:') ? zlib.gunzipSync(Buffer.from(p.slice(4), 'base64')).toString('utf8') : p);
const AHORA = new Date(2026, 10, 9, 8, 30, 0).getTime(); // 9 nov 2026, 8:30 (hora local)
const DIA = 86400000;

describe('respaldos — módulo (js/core/respaldos.js)', () => {
  let R;
  before(async () => { R = await import(pathToFileURL(path.join(CORE, 'respaldos.js')).href); });

  test('fechaLocal e ids: el día es el de la hora local y los ids son estables', () => {
    assert.equal(R.fechaLocal(new Date(2026, 10, 9, 23, 59, 59)), '2026-11-09');
    assert.equal(R.fechaLocal(new Date(2026, 0, 5, 0, 0, 1)), '2026-01-05');
    assert.equal(R.idDiario('2026-11-09'), 'respaldo-2026-11-09');
    assert.equal(R.idPrevio(new Date(2026, 10, 9, 15, 4, 7).getTime()), 'respaldo-previo-2026-11-09-150407');
  });

  test('planoTieneDatos: un objeto con claves sí; {} , null, arreglos y texto roto no', () => {
    assert.equal(R.planoTieneDatos('{"cuentas":[]}'), true);
    for (const x of ['{}', 'null', '[]', '[1]', 'esto no es json', '', undefined, 5]) assert.equal(R.planoTieneDatos(x), false, String(x));
  });

  test('podar: se queda con los más recientes de cada clase y no toca una clase desconocida', () => {
    const items = [];
    for (let i = 0; i < 33; i++) items.push({ id: 'd' + i, tipo: 'diario', creadoEn: i });
    for (let i = 0; i < 7; i++) items.push({ id: 'p' + i, tipo: 'previo', creadoEn: 100 + i });
    items.push({ id: 'x', tipo: 'futuro', creadoEn: 1 });
    const { conservar, borrar } = R.podar(items);
    assert.equal(conservar.filter(i => i.tipo === 'diario').length, 30);
    assert.equal(conservar.filter(i => i.tipo === 'previo').length, 5);
    assert.deepEqual(borrar.filter(i => i.tipo === 'diario').map(i => i.id).sort(), ['d0', 'd1', 'd2'], 'se borran los más viejos');
    assert.deepEqual(borrar.filter(i => i.tipo === 'previo').map(i => i.id).sort(), ['p0', 'p1']);
    assert.ok(conservar.some(i => i.id === 'x'));
    const loc = R.podar(items, R.LIMITES, true);
    assert.equal(loc.conservar.filter(i => i.tipo === 'diario').length, 7);
    assert.equal(loc.conservar.filter(i => i.tipo === 'previo').length, 2);
  });

  test('nube — la primera vez del día copia el documento TAL CUAL (comprimido), crea el índice y no duplica', async () => {
    const payload = gz(plano({ cuentas: [{ id: 'nequi', saldo: 5 }], libro: [] }));
    const { docs, firebase } = crearNube({ [PRINCIPAL]: { payload, updatedAt: 111, rev: 7 } });
    const r = await R.respaldarEnNube({ firebase, uid: 'u1', tipo: 'diario', ahora: AHORA, decodificar });
    assert.deepEqual({ estado: r.estado, id: r.id }, { estado: 'creado', id: 'respaldo-2026-11-09' });
    const copia = docs.get('usuarios/u1/data/respaldo-2026-11-09');
    assert.equal(copia.payload, payload, 'idéntico byte a byte: no se descomprime ni se recomprime');
    assert.equal(copia.rev, 7); assert.equal(copia.updatedAt, 111);
    const idx = docs.get(INDICE).items;
    assert.equal(idx.length, 1);
    assert.deepEqual({ id: idx[0].id, tipo: idx[0].tipo, fecha: idx[0].fecha, de: idx[0].de, rev: idx[0].rev, bytes: idx[0].bytes }, { id: 'respaldo-2026-11-09', tipo: 'diario', fecha: '2026-11-09', de: 111, rev: 7, bytes: payload.length });
    assert.equal(docs.get(PRINCIPAL).payload, payload, 'el documento principal no se toca');
    const otra = await R.respaldarEnNube({ firebase, uid: 'u1', tipo: 'diario', ahora: AHORA + 3600000, decodificar });
    assert.equal(otra.estado, 'ya-existia');
    assert.equal(docs.get(INDICE).items.length, 1);
  });

  test('nube — un documento vacío ({}), sin payload o inexistente no se respalda', async () => {
    for (const principal of [undefined, { payload: '{}', updatedAt: 1 }, { payload: gz('{}'), updatedAt: 1 }, { updatedAt: 1 }]) {
      const { docs, firebase } = crearNube(principal ? { [PRINCIPAL]: principal } : {});
      const r = await R.respaldarEnNube({ firebase, uid: 'u1', tipo: 'diario', ahora: AHORA, decodificar });
      assert.equal(r.estado, 'sin-datos');
      assert.equal([...docs.keys()].filter(k => k.includes('respaldo')).length, 0);
    }
  });

  test('nube — 31 días seguidos: el día 31 borra el más viejo y el índice queda con 30', async () => {
    const { docs, firebase } = crearNube({ [PRINCIPAL]: { payload: plano({ cuentas: [1] }), updatedAt: 1, rev: 1 } });
    for (let i = 0; i < 31; i++) await R.respaldarEnNube({ firebase, uid: 'u1', tipo: 'diario', ahora: AHORA + i * DIA, decodificar });
    const items = docs.get(INDICE).items;
    assert.equal(items.length, 30);
    const ids = [...docs.keys()].filter(k => k.includes('/data/respaldo-'));
    assert.equal(ids.length, 30, 'el documento del día más viejo se borró de verdad');
    assert.ok(!docs.has('usuarios/u1/data/respaldo-2026-11-09'), 'el primero (más viejo) ya no está');
    assert.ok(docs.has('usuarios/u1/data/respaldo-2026-12-09'), 'el último sí');
  });

  test('nube — los «previos» no se mezclan con los diarios y se limitan a 5', async () => {
    const { docs, firebase } = crearNube({ [PRINCIPAL]: { payload: plano({ cuentas: [1] }), updatedAt: 1, rev: 1 } });
    await R.respaldarEnNube({ firebase, uid: 'u1', tipo: 'diario', ahora: AHORA, decodificar });
    for (let i = 0; i < 7; i++) await R.respaldarEnNube({ firebase, uid: 'u1', tipo: 'previo', ahora: AHORA + i * 1000, decodificar });
    const items = docs.get(INDICE).items;
    assert.equal(items.filter(i => i.tipo === 'previo').length, 5);
    assert.equal(items.filter(i => i.tipo === 'diario').length, 1, 'el diario sigue ahí');
  });

  test('equipo — crea, no repite el mismo día, poda a 7 y no respalda estados vacíos', async () => {
    const almacen = R.almacenMemoria();
    const codificar = async t => gz(t);
    const est = plano({ cuentas: [{ id: 'nequi', saldo: 9 }] });
    assert.equal((await R.respaldarEnEquipo({ almacen, plano: est, tipo: 'diario', ahora: AHORA, codificar })).estado, 'creado');
    assert.equal((await R.respaldarEnEquipo({ almacen, plano: est, tipo: 'diario', ahora: AHORA + 1000, codificar })).estado, 'ya-existia');
    assert.equal((await R.respaldarEnEquipo({ almacen, plano: '{}', tipo: 'diario', ahora: AHORA + DIA, codificar })).estado, 'sin-datos');
    assert.equal((await R.respaldarEnEquipo({ almacen, plano: undefined, tipo: 'diario', ahora: AHORA + DIA, codificar })).estado, 'sin-datos');
    for (let i = 1; i <= 9; i++) await R.respaldarEnEquipo({ almacen, plano: est, tipo: 'diario', ahora: AHORA + i * DIA, codificar });
    const lista = await R.listarEnEquipo({ almacen });
    assert.equal(lista.length, 7);
    assert.ok(lista.every(i => i.payload === undefined), 'la lista no arrastra los payloads');
    assert.equal(await decodificar((await almacen.leer(lista[0].id)).payload), est);
  });

  test('fusionar: una fila por respaldo con sus fuentes, lo más reciente primero', () => {
    const f = R.fusionar(
      [{ id: 'respaldo-2026-11-08', tipo: 'diario', fecha: '2026-11-08', creadoEn: 10, bytes: 100 }, { id: 'respaldo-2026-11-09', tipo: 'diario', fecha: '2026-11-09', creadoEn: 20, bytes: 120 }],
      [{ id: 'respaldo-2026-11-09', tipo: 'diario', fecha: '2026-11-09', creadoEn: 21, bytes: 118 }, { id: 'respaldo-2026-11-07', tipo: 'diario', fecha: '2026-11-07', creadoEn: 5, bytes: 90 }]);
    assert.deepEqual(f.map(x => x.id), ['respaldo-2026-11-09', 'respaldo-2026-11-08', 'respaldo-2026-11-07']);
    assert.deepEqual(f[0].fuentes, ['nube', 'equipo']);
    assert.deepEqual(f[2].fuentes, ['equipo']);
  });

  test('leerRespaldo: prefiere la nube, cae al equipo si la nube falla o no lo tiene, y falla claro si no hay de dónde', async () => {
    const codificar = async t => gz(t);
    const est = plano({ cuentas: [{ id: 'a', saldo: 1 }] });
    const almacen = R.almacenMemoria();
    await R.respaldarEnEquipo({ almacen, plano: est, tipo: 'diario', ahora: AHORA, codificar });
    const fila = { id: 'respaldo-2026-11-09', fuentes: ['nube', 'equipo'] };
    const { firebase } = crearNube({ 'usuarios/u1/data/respaldo-2026-11-09': { payload: gz(plano({ cuentas: [{ id: 'a', saldo: 2 }] })) } });
    assert.equal(JSON.parse(await R.leerRespaldo({ firebase, uid: 'u1', almacen, fila, decodificar })).cuentas[0].saldo, 2, 'la nube primero');
    const sinDoc = crearNube().firebase;
    assert.equal(JSON.parse(await R.leerRespaldo({ firebase: sinDoc, uid: 'u1', almacen, fila, decodificar })).cuentas[0].saldo, 1, 'la nube no lo tiene: equipo');
    const roto = { ...firebase, getDoc: async () => { throw new Error('sin red'); } };
    assert.equal(JSON.parse(await R.leerRespaldo({ firebase: roto, uid: 'u1', almacen, fila, decodificar })).cuentas[0].saldo, 1, 'la nube falla: equipo');
    await assert.rejects(R.leerRespaldo({ firebase: roto, uid: 'u1', almacen: R.almacenMemoria(), fila, decodificar }), /sin red/);
  });

  test('borrarRespaldosNube: borra el índice, los respaldos y los huérfanos; no toca el documento principal ni otros', async () => {
    const { docs, firebase } = crearNube({
      [PRINCIPAL]: { payload: '{"a":1}' }, 'usuarios/u1/data/notificaciones': { fcmTokens: ['t'] },
      [INDICE]: { items: [{ id: 'respaldo-2026-11-09' }] }, 'usuarios/u1/data/respaldo-2026-11-09': { payload: 'x' },
      'usuarios/u1/data/respaldo-previo-2026-11-09-101010': { payload: 'y' }, // huérfano: no está en el índice
    });
    const r = await R.borrarRespaldosNube({ firebase, uid: 'u1' });
    assert.equal(r.errores, 0); assert.equal(r.borrados, 3);
    assert.deepEqual([...docs.keys()].sort(), ['usuarios/u1/data/finanzas', 'usuarios/u1/data/notificaciones']);
  });

  test('borrarRespaldosNube nunca lanza aunque Firestore rechace todo', async () => {
    const rechaza = async () => { throw Object.assign(new Error('denegado'), { code: 'permission-denied' }); };
    const { firebase } = crearNube();
    const r = await R.borrarRespaldosNube({ firebase: { ...firebase, getDoc: rechaza, getDocs: rechaza, deleteDoc: rechaza }, uid: 'u1' });
    assert.ok(r.errores >= 1);
  });
});

// ── Integración con firebase-sync.js real ────────────────────────────────────────────────────────────────────────────
describe('respaldos — borrar uno (borrarRespaldo)', () => {
  let R;
  before(async () => { R = await import(pathToFileURL(path.join(CORE, 'respaldos.js')).href); });
  const item = (id, tipo = 'diario') => ({ id, tipo, fecha: id.slice(-10), creadoEn: 1, bytes: 10 });
  const nubeConRespaldos = () => crearNube({
    [PRINCIPAL]: { payload: plano({ a: 1 }), rev: 3 },
    'usuarios/u1/data/respaldo-2026-11-01': { payload: 'a' }, 'usuarios/u1/data/respaldo-2026-11-02': { payload: 'b' },
    [INDICE]: { items: [item('respaldo-2026-11-02'), item('respaldo-2026-11-01')] },
  });
  const fila = (id, fuentes) => ({ id, tipo: 'diario', fecha: '2026-11-01', creadoEn: 1, fuentes });

  test('nube: quita el documento Y su entrada del índice a la vez, sin tocar los otros respaldos ni los datos', async () => {
    const nube = nubeConRespaldos();
    const r = await R.borrarRespaldo({ firebase: nube.firebase, uid: 'u1', almacen: null, fila: fila('respaldo-2026-11-01', ['nube']) });
    assert.deepEqual({ ...r }, { ok: true, nube: 'ok', equipo: 'no-aplica', errores: [] });
    assert.equal(nube.docs.has('usuarios/u1/data/respaldo-2026-11-01'), false);
    assert.deepEqual(nube.docs.get(INDICE).items.map(i => i.id), ['respaldo-2026-11-02']);
    assert.equal(nube.docs.has('usuarios/u1/data/respaldo-2026-11-02'), true);
    assert.equal(nube.docs.get(PRINCIPAL).rev, 3, 'los datos actuales no se tocan');
  });

  test('equipo: borra del almacén; si está en los dos sitios, de los dos', async () => {
    const nube = nubeConRespaldos(), almacen = R.almacenMemoria();
    await almacen.guardar({ id: 'respaldo-2026-11-01', payload: 'x' }); await almacen.guardar({ id: 'respaldo-2026-11-02', payload: 'y' });
    const r = await R.borrarRespaldo({ firebase: nube.firebase, uid: 'u1', almacen, fila: fila('respaldo-2026-11-01', ['nube', 'equipo']) });
    assert.equal(r.ok, true);
    assert.deepEqual((await almacen.listar()).map(x => x.id), ['respaldo-2026-11-02']);
    assert.equal(nube.docs.has('usuarios/u1/data/respaldo-2026-11-01'), false);
  });

  test('un id que ya no existe no lanza ni toca nada más', async () => {
    const nube = nubeConRespaldos();
    const antes = JSON.stringify([...nube.docs.entries()]);
    const r = await R.borrarRespaldo({ firebase: nube.firebase, uid: 'u1', almacen: R.almacenMemoria(), fila: fila('respaldo-2025-01-01', ['nube', 'equipo']) });
    assert.equal(r.ok, true);
    assert.equal(JSON.stringify([...nube.docs.entries()]), antes);
  });

  test('NUNCA borra algo que no sea un respaldo: finanzas, el índice o un id raro lanzan sin tocar nada', async () => {
    const nube = nubeConRespaldos();
    const antes = JSON.stringify([...nube.docs.entries()]);
    for (const id of ['finanzas', 'respaldos-indice', '', 'previo-2026', undefined, 42]) {
      await assert.rejects(() => R.borrarRespaldo({ firebase: nube.firebase, uid: 'u1', almacen: null, fila: { id, fuentes: ['nube'] } }), /Solo se pueden borrar respaldos/);
    }
    await assert.rejects(() => R.borrarRespaldo({ firebase: nube.firebase, uid: 'u1', almacen: null, fila: null }), /Solo se pueden borrar respaldos/);
    assert.equal(JSON.stringify([...nube.docs.entries()]), antes);
  });

  test('si la nube falla NO se queda a medias: el índice y el documento siguen como estaban, y se informa qué origen falló', async () => {
    const nube = nubeConRespaldos();
    const antes = JSON.stringify([...nube.docs.entries()]);
    const firebase = { ...nube.firebase, runTransaction: async () => { const e = new Error('sin red'); e.code = 'unavailable'; throw e; } };
    const almacen = R.almacenMemoria(); await almacen.guardar({ id: 'respaldo-2026-11-01', payload: 'x' });
    const r = await R.borrarRespaldo({ firebase, uid: 'u1', almacen, fila: fila('respaldo-2026-11-01', ['nube', 'equipo']) });
    assert.equal(r.ok, false); assert.equal(r.nube, 'error'); assert.equal(r.equipo, 'ok');
    assert.match(r.errores[0], /nube: unavailable/);
    assert.equal(JSON.stringify([...nube.docs.entries()]), antes, 'lo de la nube no cambió');
  });

  test('sin sesión (sin uid) o sin almacén: informa el error por origen y no lanza', async () => {
    const r = await R.borrarRespaldo({ firebase: null, uid: null, almacen: null, fila: fila('respaldo-2026-11-01', ['nube', 'equipo']) });
    assert.equal(r.ok, false); assert.equal(r.errores.length, 2);
  });

  test('borra un respaldo aunque el índice no exista (queda el documento fuera de él)', async () => {
    const nube = crearNube({ 'usuarios/u1/data/respaldo-2026-11-01': { payload: 'a' } });
    const r = await R.borrarRespaldo({ firebase: nube.firebase, uid: 'u1', almacen: null, fila: fila('respaldo-2026-11-01', ['nube']) });
    assert.equal(r.ok, true); assert.equal(nube.docs.has('usuarios/u1/data/respaldo-2026-11-01'), false);
    assert.equal(nube.docs.has(INDICE), false, 'no inventa un índice');
  });
});

describe('respaldos — integración con el guardado (firebase-sync.js)', () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'respaldos-'));
  const escribir = (nombre, codigo) => { const p = path.join(TMP, nombre); fs.writeFileSync(p, codigo); return p; };
  const CODEC = escribir('codec.js', leer('payload-codec.js').replace(/^export\s+/gm, ''));
  const RESPALDOS = escribir('respaldos.js', leer('respaldos.js').replace(/^export\s+/gm, ''));
  const FUSION = escribir('fusion.js', leer('fusion.js').replace(/^export\s+/gm, '') + '\n' + leer('invariantes.js').replace(/^export\s+/gm, '') + '\n' + leer('nube-rev.js').replace(/^export\s+/gm, '') + '\n' + leer('validar-estado.js').replace(/^export\s+/gm, ''));
  const SYNC = escribir('sync.js', 'const waitFor = () => {};\n' + codigoPantallas() + leer('firebase-sync.js').replace(/^import .*$/gm, ''));
  const guardar = app => { const p = app._firebaseSaveToCloud(); app._firebaseFlushSave(); return p; };
  let R;
  before(async () => { R = await import(pathToFileURL(path.join(CORE, 'respaldos.js')).href); });

  // Una app cargada con la nube simulada. `nubeInicial`: lo que ya hay en usuarios/u1/data/finanzas.
  async function entorno(nubeInicial, { denegarRespaldos = false } = {}) {
    const app = loadApp([CODEC, RESPALDOS, FUSION, SYNC], { permissive: true });
    app.document = createFakeDom().document;
    Object.assign(app, { CompressionStream, DecompressionStream, Blob, Response, btoa, atob, TextEncoder, Uint8Array });
    const nube = crearNube(nubeInicial ? { [PRINCIPAL]: nubeInicial } : {});
    const store = {};
    app.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
    const avisos = []; app.toast = (m, tipo) => avisos.push({ m, tipo });
    app.load = () => {}; app.refresh = () => {}; app.applyModulos = () => {};
    app.window = app.window || app; app.window.dispatchEvent = () => {};
    const listeners = {};
    const base = nube.firebase.runTransaction;
    let intentosRespaldo = 0;
    app._firebase = {
      ...nube.firebase,
      onSnapshot: (ref, opts, next, error) => { listeners.next = next; listeners.error = error; return () => {}; },
      // Simula reglas que NO dejan tocar los respaldos: cualquier transacción que escriba/lea fuera del documento principal falla.
      runTransaction: !denegarRespaldos ? base : async (db, fn) => {
        const tocaRespaldos = fn.toString().includes('ID_INDICE');
        if (tocaRespaldos) { intentosRespaldo++; throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }); }
        return base(db, fn);
      },
    };
    app._firebaseUser = { uid: 'u1' };
    app.S = { cuentas: [{ id: 'nequi', saldo: 1 }], libro: [] };
    app._almacenRespaldosPrueba = R.almacenMemoria();
    app._firebaseLoadData();
    listeners.next({ exists: () => nube.docs.has(PRINCIPAL), data: () => nube.docs.get(PRINCIPAL), metadata: { fromCache: false, hasPendingWrites: false } });
    await hasta(() => app._dataLoaded);
    return { app, nube, store, avisos, listeners, intentos: () => intentosRespaldo };
  }
  const doc0 = (saldo, rev = 3) => ({ payload: gz(plano({ cuentas: [{ id: 'nequi', saldo }], libro: [] })), updatedAt: Date.now() - 600000, rev });
  const respaldosNube = n => [...n.docs.keys()].filter(k => k.includes('/data/respaldo-'));

  test('el primer guardado del día deja el estado ANTERIOR en la nube y en el equipo; el segundo del mismo día no crea otro', async () => {
    const e = await entorno(doc0(1));
    e.app.S.cuentas[0].saldo = 50;
    assert.equal((await guardar(e.app)).ok, true);
    const hoy = R.fechaLocal();
    const copia = e.nube.docs.get('usuarios/u1/data/respaldo-' + hoy);
    assert.ok(copia, 'respaldo diario en la nube');
    assert.equal(JSON.parse(await decodificar(copia.payload)).cuentas[0].saldo, 1, 'contiene lo que había ANTES de guardar, no lo nuevo');
    assert.equal(JSON.parse(await decodificar(e.nube.docs.get(PRINCIPAL).payload)).cuentas[0].saldo, 50, 'y el guardado se hizo');
    const local = await e.app._almacenRespaldosPrueba.leer('respaldo-' + hoy);
    assert.ok(local, 'copia en el equipo');
    assert.equal(JSON.parse(await decodificar(local.payload)).cuentas[0].saldo, 1);
    e.app.S.cuentas[0].saldo = 60;
    await guardar(e.app);
    assert.equal(respaldosNube(e.nube).length, 1, 'nada nuevo el mismo día');
    assert.equal(JSON.parse(await decodificar(e.nube.docs.get('usuarios/u1/data/respaldo-' + hoy).payload)).cuentas[0].saldo, 1, 'el respaldo del día no se sobrescribe');
    assert.equal(e.store.mf_respaldoDia, hoy + '|u1');
  });

  test('al día siguiente se crea otro respaldo (con el estado con que terminó el día anterior)', async () => {
    const e = await entorno(doc0(1));
    e.app.S.cuentas[0].saldo = 50; await guardar(e.app);
    e.store.mf_respaldoDia = 'ayer|u1'; e.store.mf_respaldoEquipoDia = 'ayer|u1'; // pasa la medianoche
    e.nube.docs.delete('usuarios/u1/data/respaldo-' + R.fechaLocal()); e.nube.docs.delete(INDICE);
    await e.app._almacenRespaldosPrueba.borrar('respaldo-' + R.fechaLocal());
    e.app.S.cuentas[0].saldo = 70; await guardar(e.app);
    const copia = e.nube.docs.get('usuarios/u1/data/respaldo-' + R.fechaLocal());
    assert.equal(JSON.parse(await decodificar(copia.payload)).cuentas[0].saldo, 50, 'lo que terminó el día anterior');
  });

  test('un guardado sin cambios no genera respaldo (no hay nada que sobrescribir)', async () => {
    const e = await entorno(doc0(1));
    const r = await guardar(e.app);
    assert.equal(r.reason, 'no-changes');
    assert.equal(respaldosNube(e.nube).length, 0);
  });

  test('sin datos previos en la nube (usuario nuevo o documento vacío) no se respalda nada', async () => {
    const e = await entorno(null);
    e.app.S.cuentas[0].saldo = 5;
    assert.equal((await guardar(e.app)).ok, true);
    assert.equal(respaldosNube(e.nube).length, 0);
    assert.equal(e.store.mf_respaldoDia, undefined, 'el día no se marca: el próximo guardado vuelve a intentarlo cuando ya haya algo');
    e.app.S.cuentas[0].saldo = 6;
    await guardar(e.app);
    assert.equal(respaldosNube(e.nube).length, 1, 'ahora sí hay un estado anterior que proteger');
  });

  test('REGLAS DENEGADAS: guardar sigue funcionando, se avisa una sola vez y no se insiste en la sesión', async () => {
    const e = await entorno(doc0(1), { denegarRespaldos: true });
    e.app.S.cuentas[0].saldo = 50;
    const r = await guardar(e.app);
    assert.equal(r.ok, true, 'el guardado de los datos NO depende del respaldo');
    assert.equal(JSON.parse(await decodificar(e.nube.docs.get(PRINCIPAL).payload)).cuentas[0].saldo, 50);
    assert.equal(e.intentos(), 1);
    assert.equal(e.store.mf_respaldoError, 'permisos');
    assert.equal(e.avisos.filter(a => /respaldo/i.test(a.m)).length, 1);
    assert.equal(e.app._firebaseRespaldos.estado().bloqueado, true);
    e.app.S.cuentas[0].saldo = 51; await guardar(e.app);
    e.app.S.cuentas[0].saldo = 52; await guardar(e.app);
    assert.equal(e.intentos(), 1, 'no insiste: cero peticiones fallidas extra');
    assert.equal(e.avisos.filter(a => /respaldo/i.test(a.m)).length, 1, 'ni vuelve a avisar');
    assert.ok(await e.app._almacenRespaldosPrueba.leer('respaldo-' + R.fechaLocal()), 'la copia en el equipo funciona igual');
  });

  test('importar / restaurar (guardado forzado) deja un respaldo «previo» con lo que se pisa, aunque ya hubiera uno del día', async () => {
    const e = await entorno(doc0(1));
    e.app.S.cuentas[0].saldo = 50; await guardar(e.app); // diario del día
    e.app.S.cuentas[0].saldo = 999;                      // «el archivo importado»
    const p = e.app._firebaseSaveToCloud({ forzar: true }); e.app._firebaseFlushSave();
    assert.equal((await p).ok, true);
    const items = e.nube.docs.get(INDICE).items;
    const previo = items.find(i => i.tipo === 'previo');
    assert.ok(previo, 'hay un previo');
    assert.equal(JSON.parse(await decodificar(e.nube.docs.get('usuarios/u1/data/' + previo.id).payload)).cuentas[0].saldo, 50, 'guarda lo que había justo antes de pisar');
    assert.equal(JSON.parse(await decodificar(e.nube.docs.get(PRINCIPAL).payload)).cuentas[0].saldo, 999);
    assert.ok(items.some(i => i.tipo === 'diario'), 'el diario sigue');
  });

  test('«borrar todo»: la escritura vacía no deja previo y borrarTodos() limpia nube y equipo (y las marcas del día)', async () => {
    const e = await entorno(doc0(1));
    e.app.S.cuentas[0].saldo = 50; await guardar(e.app);
    assert.equal(respaldosNube(e.nube).length, 1);
    await e.app._firebaseEscribirDoc(plano({}), Date.now(), true, { sinRespaldo: true });
    assert.equal(e.nube.docs.get(INDICE).items.filter(i => i.tipo === 'previo').length, 0, 'sin previo');
    const r = await e.app._firebaseRespaldos.borrarTodos();
    assert.equal(r.errores, 0);
    assert.equal(respaldosNube(e.nube).length, 0);
    assert.equal(e.nube.docs.has(INDICE), false);
    assert.equal((await e.app._almacenRespaldosPrueba.listar()).length, 0);
    assert.equal(e.store.mf_respaldoDia, undefined);
    assert.ok(e.nube.docs.has(PRINCIPAL), 'el documento principal no lo toca borrarTodos()');
  });

  test('API para Configuración: listar junta nube y equipo; leer devuelve el JSON plano', async () => {
    const e = await entorno(doc0(1));
    e.app.S.cuentas[0].saldo = 50; await guardar(e.app);
    const { filas, errorNube } = await e.app._firebaseRespaldos.listar();
    assert.equal(errorNube, null);
    assert.equal(filas.length, 1);
    assert.deepEqual([...filas[0].fuentes], ['nube', 'equipo']); // copia al arreglo de este contexto (el de la app viene de otro `vm`)
    assert.equal(filas[0].tipo, 'diario');
    assert.equal(JSON.parse(await e.app._firebaseRespaldos.leer(filas[0])).cuentas[0].saldo, 1);
    assert.ok(e.app._firebaseRespaldos.estado().ultimo, 'recuerda cuándo se creó el último');
  });
  // ── Copia de lo local cuando otro dispositivo guardó antes (conflicto) ──
  // Estos tests cubren el camino SIN fusión (lo local se descarta y queda como copia): la fusión se apaga a propósito; con fusión
  // (lo normal) los cambios se combinan y están en tests/sesion-y-despliegue.test.js y tests/fusion.test.js.
  const sinFusion = e => { e.app.fusionarEstados = () => { throw new Error('fusión no disponible'); }; };
  const conflictoPorGuardado = async (e, opciones = {}) => {
    sinFusion(e);
    e.nube.docs.set(PRINCIPAL, doc0(500, 4));        // el otro dispositivo guardó la revisión 4
    e.app.S.cuentas[0].saldo = 99;                   // cambio local sobre la revisión 3
    const r = await guardar(e.app);
    assert.equal(r.reason, 'conflict');
    await new Promise(res => setTimeout(res, 20));
    return r;
  };

  test('conflicto: lo local descartado queda como copia tipo «conflicto» en el almacén del equipo (comprimida, restaurable) y el aviso lo dice', async () => {
    const e = await entorno(doc0(1, 3));
    await conflictoPorGuardado(e);
    const filas = await e.app._almacenRespaldosPrueba.listar();
    const c = filas.filter(f => f.tipo === 'conflicto');
    assert.equal(c.length, 1);
    assert.match(c[0].id, /^respaldo-conflicto-/);
    const completa = await e.app._almacenRespaldosPrueba.leer(c[0].id);
    assert.ok(completa.payload.startsWith('gz1:'), 'va comprimida');
    assert.equal(JSON.parse(await decodificar(completa.payload)).cuentas[0].saldo, 99, 'lo local que se iba a perder');
    assert.equal(e.store.mf_conflicto, undefined, 'no hace falta el último recurso');
    assert.ok(e.avisos.some(a => /Respaldos \(dentro de Configuración\)/.test(a.m)), 'el aviso dice dónde quedó la copia');
  });

  test('conflicto: sin almacén del equipo, la copia va a localStorage COMPRIMIDA y se puede leer', async () => {
    const e = await entorno(doc0(1, 3));
    e.app._almacenRespaldosPrueba = null;
    await conflictoPorGuardado(e);
    const guardada = JSON.parse(e.store.mf_conflicto);
    assert.ok(guardada.payload.startsWith('gz1:'));
    assert.equal(JSON.parse((await e.app._firebaseConflictoGuardado()).payload).cuentas[0].saldo, 99);
    assert.ok(e.avisos.some(a => /temporal/.test(a.m)));
  });

  test('conflicto: si NO se puede guardar la copia en ningún lado, el aviso lo dice claro (antes se tragaba el error y ni avisaba)', async () => {
    const e = await entorno(doc0(1, 3));
    e.app._almacenRespaldosPrueba = null;
    e.app.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
    await conflictoPorGuardado(e);
    assert.ok(e.avisos.some(a => /no se pudo guardar copia/i.test(a.m)), JSON.stringify(e.avisos));
  });

  test('conflicto en tiempo real (otro dispositivo guarda mientras editas): copia en el equipo y aviso, sin frenar la carga de lo nuevo', async () => {
    const e = await entorno(doc0(1, 3));
    sinFusion(e);
    e.app.S.cuentas[0].saldo = 77;                    // edición local sin guardar
    e.nube.docs.set(PRINCIPAL, doc0(500, 4));
    e.listeners.next({ exists: () => true, data: () => e.nube.docs.get(PRINCIPAL), metadata: { fromCache: false, hasPendingWrites: false } });
    await hasta(() => e.avisos.some(a => /Respaldos/.test(a.m)));
    assert.equal(e.app.S.cuentas[0].saldo, 500, 'se cargó la versión de la nube');
    const c = (await e.app._almacenRespaldosPrueba.listar()).filter(f => f.tipo === 'conflicto');
    assert.equal(c.length, 1);
    assert.equal(JSON.parse(await decodificar((await e.app._almacenRespaldosPrueba.leer(c[0].id)).payload)).cuentas[0].saldo, 77);
    assert.ok(e.avisos.some(a => /Otro dispositivo guardó mientras editabas aquí.*Respaldos/.test(a.m)));
  });

  test('conflicto: se conservan solo las 5 copias más recientes y no se tocan los respaldos diarios', () => {
    const items = [];
    for (let i = 0; i < 7; i++) items.push({ id: 'c' + i, tipo: 'conflicto', creadoEn: 100 + i });
    items.push({ id: 'd', tipo: 'diario', creadoEn: 1 });
    const { conservar, borrar } = R.podar(items, R.LIMITES, true);
    assert.equal(conservar.filter(i => i.tipo === 'conflicto').length, 5);
    assert.deepEqual(borrar.map(i => i.id).sort(), ['c0', 'c1']);
    assert.ok(conservar.some(i => i.id === 'd'));
  });

});

// ── Pantalla: Configuración → Datos → Respaldos automáticos (js/modules/configuracion.js) ─────────────────────────────
describe('respaldos — pantalla de Configuración', () => {
  const MOD = f => path.join(__dirname, '..', 'js', 'modules', f);
  function pantalla({ filas = [], estado = { ultimo: null, error: null }, leerPlano, errorNube = null, resultadoBorrar = { ok: true, nube: 'ok', equipo: 'ok', errores: [] } } = {}) {
    const ctx = loadApp([path.join(CORE, 'core-state.js'), path.join(CORE, 'html-tag.js'), path.join(CORE, 'events.js'), path.join(CORE, 'resumen-datos.js'), path.join(CORE, 'calc-helpers.js'), MOD('configuracion.js')], { permissive: true });
    const dom = createFakeDom();
    ctx.document = dom.document;
    const toasts = [], dialogos = [], pins = [], guardados = [], borrados = [];
    ctx.toast = (m, t) => toasts.push({ m, t });
    ctx.dialogo = async (titulo, msg) => { dialogos.push({ titulo, msg }); return true; };
    ctx.confirmarEliminar = async o => { dialogos.push({ titulo: o.titulo, msg: '¿Eliminar ' + o.objeto + '? ' + (o.detalle || '') }); return true; };
    ctx.pedirPinAntesDe = async motivo => { pins.push(motivo); return true; };
    ctx.refresh = () => {};
    ctx.location = { reload() { ctx.__recargo = true; } };
    ctx.window = ctx.window || ctx; ctx.window._firebaseRespaldos = { estado: () => estado, listar: async () => ({ filas: filas.filter(f => !borrados.includes(f.id)), errorNube }), leer: async fila => leerPlano(fila), borrar: async fila => { borrados.push(fila.id); return resultadoBorrar; } };
    ctx.window._firebaseSaveToCloud = async opts => { guardados.push(opts); return { ok: true }; };
    ctx._firebaseRespaldos = ctx.window._firebaseRespaldos; ctx._firebaseSaveToCloud = ctx.window._firebaseSaveToCloud;
    return { ctx, dom, toasts, dialogos, pins, guardados, borrados };
  }
  const fila = (id, extra = {}) => ({ id, tipo: 'diario', fecha: '2026-11-09', creadoEn: AHORA, bytes: 12345, fuentes: ['nube', 'equipo'], ...extra });
  const valido = (saldo = 1) => plano({ schemaVersion: undefined, cuentas: [{ id: 'nequi', nombre: 'Nequi', producto: 'deposito', saldo }], libro: [], gastosVar: [] });

  test('estado: sin respaldos todavía, con el último creado y con permisos denegados', () => {
    let p = pantalla();
    p.ctx.renderRespaldos();
    const html1 = p.dom.document.getElementById('cfg-respaldos').innerHTML;
    assert.match(html1, /Todavía no se ha creado ningún respaldo/);
    assert.match(html1, /data-action="config:verRespaldos"/);
    p = pantalla({ estado: { ultimo: { creadoEn: AHORA }, error: null } });
    p.ctx.renderRespaldos();
    assert.match(p.dom.document.getElementById('cfg-respaldos').innerHTML, /Último respaldo creado: 9 de noviembre de 2026/);
    p = pantalla({ estado: { ultimo: null, error: 'permisos' } });
    p.ctx.renderRespaldos();
    const h = p.dom.document.getElementById('cfg-respaldos').innerHTML;
    assert.match(h, /reglas de Firestore/); assert.match(h, /cfg-resp-aviso/);
  });

  test('lista: una fila por respaldo con fecha, tamaño, dónde está y un botón Restaurar con su id', async () => {
    const p = pantalla({ filas: [fila('respaldo-2026-11-09'), fila('respaldo-previo-2026-11-09-153000', { tipo: 'previo', fuentes: ['nube'], creadoEn: new Date(2026, 10, 9, 15, 30).getTime() })] });
    p.ctx.renderRespaldos();
    await p.ctx.verRespaldos();
    const h = p.dom.document.getElementById('cfg-respaldos-lista').innerHTML;
    assert.match(h, /9 de noviembre de 2026/);
    assert.match(h, /Así quedó todo al empezar el día · 12 KB · nube y este dispositivo/);
    assert.match(h, /Antes de importar o restaurar · 12 KB · nube/);
    assert.match(h, /9 de noviembre de 2026, 15:30/);
    assert.equal((h.match(/data-action="config:restaurarRespaldo"/g) || []).length, 2);
    assert.match(h, /respaldo-previo-2026-11-09-153000/);
  });

  test('el botón alterna «Ver respaldos» ⇄ «Ocultar respaldos»: el segundo clic oculta la lista y no vuelve a cargarla', async () => {
    let cargas = 0;
    const p = pantalla({ filas: [fila('respaldo-2026-11-09')] });
    const orig = p.ctx.window._firebaseRespaldos.listar;
    p.ctx.window._firebaseRespaldos.listar = async () => { cargas++; return orig(); };
    p.ctx.renderRespaldos();
    const doc = p.dom.document;
    const btn = () => doc.getElementById('cfg-resp-ver-btn');
    assert.match(doc.getElementById('cfg-respaldos').innerHTML, /id="cfg-resp-ver-btn"[^>]*aria-expanded="false"[^>]*>Ver respaldos</);
    await p.ctx.verRespaldos();
    assert.equal(btn().textContent, 'Ocultar respaldos');
    assert.match(doc.getElementById('cfg-respaldos-lista').innerHTML, /cfg-resp-fila/);
    await p.ctx.verRespaldos();
    assert.equal(doc.getElementById('cfg-respaldos-lista').innerHTML, '');
    assert.equal(btn().textContent, 'Ver respaldos');
    assert.equal(cargas, 1, 'ocultar no vuelve a pedir la lista');
    await p.ctx.verRespaldos();
    assert.equal(cargas, 2); assert.match(doc.getElementById('cfg-respaldos-lista').innerHTML, /cfg-resp-fila/);
  });

  test('lista vacía y lista con la nube caída: mensajes claros', async () => {
    let p = pantalla();
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    assert.match(p.dom.document.getElementById('cfg-respaldos-lista').innerHTML, /Aún no hay respaldos/);
    p = pantalla({ filas: [fila('respaldo-2026-11-09', { fuentes: ['equipo'] })], errorNube: 'unavailable' });
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    assert.match(p.dom.document.getElementById('cfg-respaldos-lista').innerHTML, /No se pudo leer la lista de la nube \(unavailable\)/);
  });

  test('restaurar: valida, confirma, pide el PIN, reemplaza los datos y guarda con escritura FORZADA (deja un previo)', async () => {
    const p = pantalla({ filas: [fila('respaldo-2026-11-09')], leerPlano: async () => valido(777) });
    p.ctx.S.cuentas = [{ id: 'otra', nombre: 'Otra', producto: 'ahorros', saldo: 1 }]; p.ctx.S.cuentasViejas = true;
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    await p.ctx.restaurarRespaldo('respaldo-2026-11-09');
    assert.equal(p.dialogos.length, 1);
    assert.match(p.dialogos[0].msg, /9 de noviembre de 2026/); assert.match(p.dialogos[0].msg, /también podrás deshacerlo/);
    assert.match(p.dialogos[0].msg, /Cuentas: ahora 1, en el respaldo 1/, 'el diálogo muestra qué cambia');
    assert.match(p.dialogos[0].msg, /Saldo de cuentas y cajitas: ahora .*1.*, en el respaldo .*777/);
    assert.deepEqual(p.pins, ['Para restaurar el respaldo del 9 de noviembre de 2026']);
    assert.equal(p.ctx.S.cuentas[0].saldo, 777);
    assert.equal(p.ctx.S.cuentasViejas, undefined, 'S se reemplaza completo, no se mezcla');
    assert.deepEqual(p.guardados.map(g => ({ ...g })), [{ forzar: true }]);
    assert.ok(p.toasts.some(t => /Respaldo restaurado/.test(t.m)));
    await esperar(900); assert.equal(p.ctx.__recargo, true, 'recarga solo tras confirmar el guardado');
  });

  test('lista: cada fila trae «Ver» además de «Restaurar»; «Ver» muestra el contenido y lo que cambiaría SIN tocar nada', async () => {
    const p = pantalla({ filas: [fila('respaldo-2026-11-09')], leerPlano: async () => valido(777) });
    p.ctx.S.cuentas = [{ id: 'a', nombre: 'A', producto: 'ahorros', saldo: 5 }, { id: 'b', nombre: 'B', producto: 'efectivo', saldo: 7 }];
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    const h = p.dom.document.getElementById('cfg-respaldos-lista').innerHTML;
    assert.match(h, /data-action="config:verContenidoRespaldo"/); assert.match(h, /data-action="config:restaurarRespaldo"/);
    const antes = JSON.stringify(p.ctx.S);
    await p.ctx.verContenidoRespaldo('respaldo-2026-11-09');
    assert.equal(p.dialogos.length, 1);
    assert.equal(p.dialogos[0].titulo, 'Contenido del respaldo');
    assert.match(p.dialogos[0].msg, /9 de noviembre de 2026/);
    assert.match(p.dialogos[0].msg, /Cuentas: ahora 2, en el respaldo 1/);
    assert.equal(JSON.stringify(p.ctx.S), antes, 'ver no carga ni cambia los datos');
    assert.equal(p.pins.length, 0); assert.equal(p.guardados.length, 0);
  });

  test('Eliminar: confirma diciendo de dónde se borra, borra solo ese respaldo, repinta la lista y avisa; no toca los datos ni pide PIN', async () => {
    const p = pantalla({ filas: [fila('respaldo-2026-11-09'), fila('respaldo-2026-11-08', { fuentes: ['nube'] })], leerPlano: async () => valido() });
    p.ctx.S.cuentas = [{ id: 'a', nombre: 'A', producto: 'ahorros', saldo: 5 }];
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    assert.match(p.dom.document.getElementById('cfg-respaldos-lista').innerHTML, /data-action="config:eliminarRespaldo"/);
    const antes = JSON.stringify(p.ctx.S);
    await p.ctx.eliminarRespaldo('respaldo-2026-11-09');
    assert.equal(p.dialogos.length, 1);
    assert.match(p.dialogos[0].msg, /Eliminar el respaldo del 9 de noviembre de 2026/);
    assert.match(p.dialogos[0].msg, /Se borra de la nube y este dispositivo/);
    assert.deepEqual(p.borrados, ['respaldo-2026-11-09']);
    assert.ok(p.toasts.some(t => /Respaldo eliminado/.test(t.m)));
    assert.equal(JSON.stringify(p.ctx.S), antes); assert.equal(p.pins.length, 0); assert.equal(p.guardados.length, 0);
    assert.doesNotMatch(p.dom.document.getElementById('cfg-respaldos-lista').innerHTML, /respaldo-2026-11-09/, 'la fila desaparece de la lista');
    assert.match(p.dom.document.getElementById('cfg-respaldos-lista').innerHTML, /respaldo-2026-11-08/);
  });

  test('Eliminar el ÚNICO respaldo previo advierte que sin él un error al importar no se podría deshacer', async () => {
    const p = pantalla({ filas: [fila('respaldo-previo-2026-11-09-153000', { tipo: 'previo', fuentes: ['nube'] }), fila('respaldo-2026-11-09')], leerPlano: async () => valido() });
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    await p.ctx.eliminarRespaldo('respaldo-previo-2026-11-09-153000');
    assert.match(p.dialogos[0].msg, /único respaldo de seguridad previo/);
    // con dos previos ya no se advierte
    const q = pantalla({ filas: [fila('respaldo-previo-2026-11-09-153000', { tipo: 'previo' }), fila('respaldo-previo-2026-11-08-100000', { tipo: 'previo' })], leerPlano: async () => valido() });
    q.ctx.renderRespaldos(); await q.ctx.verRespaldos();
    await q.ctx.eliminarRespaldo('respaldo-previo-2026-11-09-153000');
    assert.doesNotMatch(q.dialogos[0].msg, /único respaldo/);
  });

  test('Eliminar: si el borrado falla a medias lo dice (qué origen falló) y no finge éxito; durante una importación se rehúsa', async () => {
    const p = pantalla({ filas: [fila('respaldo-2026-11-09')], leerPlano: async () => valido(), resultadoBorrar: { ok: false, nube: 'error', equipo: 'ok', errores: ['nube: unavailable'] } });
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    await p.ctx.eliminarRespaldo('respaldo-2026-11-09');
    assert.match(p.toasts[p.toasts.length - 1].m, /solo se eliminó en parte \(nube: unavailable\)/);
    assert.ok(!p.toasts.some(t => /Respaldo eliminado/.test(t.m)));
    const q = pantalla({ filas: [fila('respaldo-2026-11-09')], leerPlano: async () => valido() });
    q.ctx.renderRespaldos(); await q.ctx.verRespaldos();
    q.ctx.window._importing = true;
    await q.ctx.eliminarRespaldo('respaldo-2026-11-09');
    assert.match(q.toasts[q.toasts.length - 1].m, /en curso/); assert.equal(q.borrados.length, 0); assert.equal(q.dialogos.length, 0);
  });

  test('Eliminar varios: casillas, el más reciente nunca se puede marcar, UNA confirmación y borra solo lo marcado', async () => {
    const filas = [fila('respaldo-2026-11-09'), fila('respaldo-2026-11-08', { fuentes: ['nube'] }), fila('respaldo-2026-11-07', { fuentes: ['equipo'] }), fila('respaldo-2026-11-06')];
    const p = pantalla({ filas, leerPlano: async () => valido() });
    p.ctx.S.cuentas = [{ id: 'a', nombre: 'A', producto: 'ahorros', saldo: 5 }];
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    const lista = () => p.dom.document.getElementById('cfg-respaldos-lista').innerHTML;
    assert.match(lista(), /data-action="config:activarSeleccionRespaldos"/, 'con 2 o más respaldos aparece «Eliminar varios»');
    const antes = JSON.stringify(p.ctx.S);
    p.ctx.activarSeleccionRespaldos();
    assert.match(lista(), /role="checkbox"/); assert.doesNotMatch(lista(), /config:eliminarRespaldo"/, 'en este modo no hay botones por fila');
    assert.match(lista(), /Se conserva \(es el más reciente\)/); assert.match(lista(), /Elige qué eliminar/);
    p.ctx.alternarSeleccionRespaldo('respaldo-2026-11-09');                       // el más reciente: se ignora
    p.ctx.alternarSeleccionRespaldo('respaldo-2026-11-07'); p.ctx.alternarSeleccionRespaldo('respaldo-2026-11-06');
    assert.match(lista(), /Eliminar 2 respaldos/);
    p.ctx.alternarSeleccionRespaldo('respaldo-2026-11-06');                       // se desmarca
    assert.match(lista(), /Eliminar 1 respaldo</);
    p.ctx.alternarSeleccionRespaldo('respaldo-2026-11-06'); p.ctx.alternarSeleccionRespaldo('respaldo-2026-11-08');
    await p.ctx.eliminarRespaldosSeleccionados();
    assert.equal(p.dialogos.length, 1); assert.match(p.dialogos[0].msg, /Eliminar 3 respaldos/);
    assert.match(p.dialogos[0].msg, /2 de la nube, 2 de este dispositivo/);
    assert.deepEqual([...p.borrados].sort(), ['respaldo-2026-11-06', 'respaldo-2026-11-07', 'respaldo-2026-11-08']);
    assert.ok(p.toasts.some(t => /3 respaldos eliminados/.test(t.m)));
    assert.doesNotMatch(lista(), /role="checkbox"/, 'vuelve al modo normal');
    assert.match(lista(), /respaldo-2026-11-09/); assert.doesNotMatch(lista(), /respaldo-2026-11-08/);
    assert.equal(JSON.stringify(p.ctx.S), antes, 'no toca los datos'); assert.equal(p.pins.length, 0); assert.equal(p.guardados.length, 0);
  });

  test('Eliminar varios: cancelar el modo, no marcar nada, o decir que no, no borra nada; con una importación en curso se rehúsa', async () => {
    const filas = [fila('respaldo-2026-11-09'), fila('respaldo-2026-11-08'), fila('respaldo-2026-11-07')];
    const p = pantalla({ filas, leerPlano: async () => valido() });
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    assert.doesNotMatch(p.dom.document.getElementById('cfg-respaldos-lista').innerHTML, /role="checkbox"/);
    p.ctx.activarSeleccionRespaldos(); await p.ctx.eliminarRespaldosSeleccionados();
    assert.match(p.toasts[p.toasts.length - 1].m, /Marca al menos un respaldo/); assert.equal(p.dialogos.length, 0);
    p.ctx.alternarSeleccionRespaldo('respaldo-2026-11-08'); p.ctx.cancelarSeleccionRespaldos();
    assert.doesNotMatch(p.dom.document.getElementById('cfg-respaldos-lista').innerHTML, /role="checkbox"/);
    await p.ctx.eliminarRespaldosSeleccionados(); assert.equal(p.borrados.length, 0, 'cancelar olvida lo marcado');
    p.ctx.activarSeleccionRespaldos(); p.ctx.alternarSeleccionRespaldo('respaldo-2026-11-08');
    p.ctx.confirmarEliminar = async () => false;
    await p.ctx.eliminarRespaldosSeleccionados(); assert.equal(p.borrados.length, 0);
    p.ctx.window._importing = true;
    await p.ctx.eliminarRespaldosSeleccionados(); assert.match(p.toasts[p.toasts.length - 1].m, /en curso/); assert.equal(p.borrados.length, 0);
  });

  test('Eliminar varios: si uno falla sigue con los demás y dice cuántos se borraron; marcar todos los previos lo advierte; con un solo respaldo no se ofrece', async () => {
    const filas = [fila('respaldo-2026-11-09'), fila('respaldo-previo-2026-11-08-100000', { tipo: 'previo' }), fila('respaldo-previo-2026-11-07-100000', { tipo: 'previo' })];
    const p = pantalla({ filas, leerPlano: async () => valido() });
    p.ctx.window._firebaseRespaldos.borrar = async f => { p.borrados.push(f.id); return f.id.endsWith('100000') && f.id.includes('11-07') ? { ok: false, nube: 'error', equipo: 'ok', errores: ['nube: unavailable'] } : { ok: true, errores: [] }; };
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos(); p.ctx.activarSeleccionRespaldos();
    p.ctx.alternarSeleccionRespaldo('respaldo-previo-2026-11-08-100000'); p.ctx.alternarSeleccionRespaldo('respaldo-previo-2026-11-07-100000');
    await p.ctx.eliminarRespaldosSeleccionados();
    assert.match(p.dialogos[0].msg, /todos tus respaldos de seguridad previos/);
    assert.equal(p.borrados.length, 2, 'intentó los dos aunque uno fallara');
    assert.match(p.toasts[p.toasts.length - 1].m, /Se eliminaron 1 de 2.*nube: unavailable/);
    const q = pantalla({ filas: [fila('respaldo-2026-11-09')], leerPlano: async () => valido() });
    q.ctx.renderRespaldos(); await q.ctx.verRespaldos();
    assert.doesNotMatch(q.dom.document.getElementById('cfg-respaldos-lista').innerHTML, /activarSeleccionRespaldos/);
  });

  test('«Ver» un respaldo ilegible avisa y no abre nada', async () => {
    const p = pantalla({ filas: [fila('respaldo-2026-11-09')], leerPlano: async () => 'gz1:esto-no-es-json' });
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    await p.ctx.verContenidoRespaldo('respaldo-2026-11-09');
    assert.match(p.toasts[p.toasts.length - 1].m, /No se pudo leer/); assert.equal(p.dialogos.length, 0);
  });

  test('restaurar: un respaldo ilegible o que no pasa la validación NO reemplaza nada ni pregunta', async () => {
    for (const [leerPlano, esperado] of [[async () => 'gz1:esto-no-es-json', /No se pudo leer/], [async () => plano({ cuentas: 'no-array' }), /no es válido/], [async () => { throw new Error('sin red'); }, /No se pudo leer/]]) {
      const p = pantalla({ filas: [fila('respaldo-2026-11-09')], leerPlano });
      p.ctx.S.cuentas = [{ id: 'a', nombre: 'A', producto: 'ahorros', saldo: 5 }];
      p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
      await p.ctx.restaurarRespaldo('respaldo-2026-11-09');
      assert.match(p.toasts[p.toasts.length - 1].m, esperado);
      assert.equal(p.dialogos.length, 0); assert.equal(p.guardados.length, 0);
      assert.equal(p.ctx.S.cuentas[0].saldo, 5, 'los datos actuales siguen intactos');
    }
  });

  test('restaurar: si se cancela el PIN no se toca nada', async () => {
    const p = pantalla({ filas: [fila('respaldo-2026-11-09')], leerPlano: async () => valido(777) });
    p.ctx.pedirPinAntesDe = async () => false;
    p.ctx.S.cuentas = [{ id: 'a', nombre: 'A', producto: 'ahorros', saldo: 5 }];
    p.ctx.renderRespaldos(); await p.ctx.verRespaldos();
    await p.ctx.restaurarRespaldo('respaldo-2026-11-09');
    assert.equal(p.ctx.S.cuentas[0].saldo, 5); assert.equal(p.guardados.length, 0);
  });
});
