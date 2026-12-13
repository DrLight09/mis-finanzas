'use strict';
// tests/sesion-y-despliegue.test.js — Sesión, sincronización y despliegue: PIN, Firestore y sello del service worker.
// Un archivo por sección de la app. Cada bloque `describe` es lo que antes era un archivo suelto (pin-seguridad.test.js, sync.test.js, sw-sellado.test.js).
// Corre con:  node --test tests/sesion-y-despliegue.test.js   (o todo: npm test)
const { describe: _describe } = require('node:test');

_describe('pin-seguridad', () => {
// tests/pin-seguridad.test.js — Seguridad del PIN (js/core/pin-seguridad.js, pin-huella.js y pin-bio.js): hash con sal, PINs débiles, bloqueo por intentos, bloqueo automático
// y cambio de PIN con verificación. No usa jsdom: la parte pura se corta del archivo y el resto corre con un DOM mínimo de mentira.
// Corre con: node --test tests/pin-seguridad.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');

const { codigoPin } = require('./support/codigo-pin');
const FUENTE = codigoPin();

// ── Parte pura ──────────────────────────────────────────────────────────────
const puro = (() => {
  const trozo = FUENTE.slice(FUENTE.indexOf('// INICIO-PIN-PURO'), FUENTE.indexOf('// FIN-PIN-PURO'));
  const ctx = vm.createContext({});
  vm.runInContext(trozo + '\nthis.api = { sha256, hashPin, pinParaGuardar, pinCoincide, pinDebil, segundosDeBloqueo };', ctx);
  return ctx.api;
})();

test('SHA-256 propio da lo mismo que el de Node (incluye los bordes de 55/56/63/64/65 bytes y textos largos)', () => {
  for (const t of ['', 'abc', '1234', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(63), 'a'.repeat(64), 'a'.repeat(65), 'x:1234'.repeat(80)]) {
    assert.equal(puro.sha256(t), crypto.createHash('sha256').update(t, 'latin1').digest('hex'), t.slice(0, 12));
  }
});

test('el PIN se guarda como h1:<sal>:<hash>, sin el PIN en texto, y solo coincide el correcto', () => {
  const g = puro.pinParaGuardar('2580', 'aabbcc');
  assert.match(g, /^h1:aabbcc:[0-9a-f]{64}$/);
  assert.ok(!g.includes('2580'));
  assert.equal(puro.pinCoincide(g, '2580'), true);
  assert.equal(puro.pinCoincide(g, '2581'), false);
  assert.notEqual(puro.pinParaGuardar('2580', 'otra'), g, 'otra sal, otro hash');
});

test('un PIN guardado en texto por la versión anterior sigue funcionando; lo vacío o dañado nunca coincide', () => {
  assert.equal(puro.pinCoincide('1234', '1234'), true);
  assert.equal(puro.pinCoincide('1234', '1235'), false);
  assert.equal(puro.pinCoincide('', ''), false);
  assert.equal(puro.pinCoincide('h1:solo-dos', '1234'), false);
  assert.equal(puro.pinCoincide('h1:a:b:c', '1234'), false);
});

test('PINs débiles: repetidos, escaleras y parejas; uno normal pasa', () => {
  for (const d of ['0000', '1111', '9999', '1234', '2345', '6789', '0123', '4321', '9876', '1212', '2828']) assert.equal(puro.pinDebil(d), true, d);
  for (const ok of ['2580', '1357', '4096', '7391', '1990']) assert.equal(puro.pinDebil(ok), false, ok);
});

test('bloqueo por intentos: nada hasta el 4.º fallo, 30 s el 5.º, se duplica y topa en 15 min', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(puro.segundosDeBloqueo), [0, 0, 0, 0, 0]);
  assert.deepEqual([5, 6, 7, 8].map(puro.segundosDeBloqueo), [30, 60, 120, 240]);
  assert.equal(puro.segundosDeBloqueo(12), 900);
  assert.equal(puro.segundosDeBloqueo(40), 900);
});

// ── Comportamiento con un DOM mínimo ───────────────────────────────────────
function entorno({ pin = '1234', sesion = true } = {}) {
  const store = {}; if (pin) store.mf_pin = pin;
  const localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const els = {};
  const nuevo = id => ({ id, textContent: '', innerHTML: '', className: '', style: {}, oyentes: {}, addEventListener(t, f) { this.oyentes[t] = f; }, removeEventListener(t) { delete this.oyentes[t]; },
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } } });
  const oyentes = {};
  const document = { hidden: false, readyState: 'complete', getElementById: id => els[id] || (els[id] = nuevo(id)), addEventListener: (t, fn) => { (oyentes[t] = oyentes[t] || []).push(fn); } };
  const lanzados = [], toasts = [];
  const window = { _firebaseLoadData: () => lanzados.push('app'), toast: (m, t) => toasts.push([m, t]), dialogo: async () => true };
  if (sesion) window._firebaseUser = { uid: 'u1' };
  const reloj = { t: 1_700_000_000_000 };
  const ctx = vm.createContext({ window, document, localStorage, toast: window.toast, dialogo: window.dialogo, navigator: { userAgent: '' }, crypto: crypto.webcrypto, console,
    Date: { now: () => reloj.t }, setTimeout, clearTimeout,
    setInterval: (f, ms) => { const h = setInterval(f, ms); if (h.unref) h.unref(); return h; }, clearInterval });
  vm.runInContext('var Events = { registerAll() {} }; var Refresh = { registrar() {} };\n' + FUENTE.replace(/^import .*$/gm, ''), ctx);
  const espera = ms => new Promise(r => setTimeout(r, ms));
  // Tras escribir 4 dígitos el código envía el PIN a los 80 ms y, si es incorrecto, vacía el campo 430 ms después (la sacudida); los dígitos
  // que lleguen antes se descartan. Se espera a esa señal real —el campo vacío o la pantalla cerrada— y no a un tiempo fijo: con 520 ms el
  // margen era de 10 ms y la prueba fallaba bajo carga (sola pasaba; en la suite completa, con otros archivos en paralelo, a veces no).
  const hastaQue = async cond => { for (let i = 0; i < 600 && !cond(); i++) await espera(10); };
  const campoLleno = () => [0, 1, 2, 3].some(i => document.getElementById('pd' + i).classList.contains('filled'));
  const escribir = async txt => { for (const c of txt) window._pinKey(c); await hastaQue(() => !campoLleno() || !abierta()); };
  const abierta = () => els['pin-screen'] && els['pin-screen'].classList.contains('open');
  const texto = id => document.getElementById(id).textContent;
  const cambiarVisibilidad = oculta => { document.hidden = oculta; (oyentes.visibilitychange || []).forEach(f => f()); };
  const pulsar = id => document.getElementById(id).oyentes.click();
  return { ctx, window, store, lanzados, toasts, reloj, escribir, espera, abierta, texto, cambiarVisibilidad, pulsar };
}

test('4 fallos no bloquean; el 5.º bloquea el teclado con cuenta regresiva y pasado el tiempo el PIN correcto entra y borra los fallos', async () => {
  const e = entorno();
  e.window._pinGate();
  assert.ok(e.abierta());
  for (let i = 0; i < 4; i++) await e.escribir('9876');
  assert.equal(e.store.mf_pin_fails, '4');
  assert.ok(!e.store.mf_pin_lock, 'todavía sin bloqueo');
  await e.escribir('0000');
  assert.equal(e.store.mf_pin_fails, '5');
  assert.match(e.texto('pin-sub'), /Demasiados intentos\. Intenta en 0:30/);
  await e.escribir('1234'); // con el teclado bloqueado ni el PIN correcto entra
  assert.deepEqual(e.lanzados, []);
  assert.ok(e.abierta());
  e.reloj.t += 31_000;
  await e.escribir('1234');
  assert.deepEqual(e.lanzados, ['app']);
  assert.ok(!e.abierta());
  assert.equal(e.store.mf_pin_fails, undefined);
  assert.equal(e.store.mf_pin_lock, undefined);
});

test('el bloqueo sobrevive a recargar la página (queda en el almacenamiento) y crece con cada fallo', async () => {
  const e = entorno();
  e.window._pinGate();
  for (let i = 0; i < 5; i++) await e.escribir('0000');
  const hasta1 = Number(e.store.mf_pin_lock);
  e.reloj.t += 31_000;
  await e.escribir('0000'); // 6.º fallo: 60 s
  assert.equal(Number(e.store.mf_pin_lock) - e.reloj.t, 60_000);
  assert.ok(Number(e.store.mf_pin_lock) > hasta1);
});

test('crear un PIN: uno débil se rechaza; uno normal se guarda con hash y después desbloquea', async () => {
  const e = entorno({ pin: '' });
  await e.window._pinSetNew();
  await e.escribir('1111');
  assert.ok(e.toasts.some(([m]) => m.includes('fácil de adivinar')));
  assert.ok(!e.store.mf_pin);
  await e.espera(500);
  await e.escribir('2580'); await e.escribir('2580');
  assert.match(e.store.mf_pin, /^h1:[0-9a-f]{32}:[0-9a-f]{64}$/);
  assert.ok(!e.store.mf_pin.includes('2580'));
  e.window._pinGate();
  await e.escribir('2580');
  assert.deepEqual(e.lanzados, ['app'], 'el PIN nuevo (con hash) desbloquea');
});

test('cambiar un PIN que ya existe pide el actual antes de ofrecer el nuevo', async () => {
  const e = entorno();
  const cambio = e.window._pinSetNew();
  assert.equal(e.texto('pin-title'), 'Confirma con tu PIN');
  await e.escribir('0000');
  assert.equal(e.texto('pin-title'), 'Confirma con tu PIN', 'con uno incorrecto no avanza');
  await e.escribir('1234');
  await cambio;
  assert.equal(e.texto('pin-title'), 'Elige un PIN de 4 dígitos');
});

test('bloqueo automático: tras 2 minutos en segundo plano pide el PIN y al desbloquear NO vuelve a cargar la app; con menos tiempo o sin sesión no hace nada', async () => {
  const e = entorno();
  e.cambiarVisibilidad(true); e.reloj.t += 30_000; e.cambiarVisibilidad(false);
  assert.ok(!e.abierta(), '30 s fuera: no bloquea');
  e.cambiarVisibilidad(true); e.reloj.t += 3 * 60_000; e.cambiarVisibilidad(false);
  assert.ok(e.abierta(), '3 min fuera: bloquea');
  await e.escribir('1234');
  assert.ok(!e.abierta());
  assert.deepEqual(e.lanzados, [], 'la app ya estaba cargada: no se recarga');
  const sin = entorno({ sesion: false });
  sin.cambiarVisibilidad(true); sin.reloj.t += 5 * 60_000; sin.cambiarVisibilidad(false);
  assert.ok(!sin.abierta(), 'sin sesión iniciada no hay nada que proteger');
  const sinPin = entorno({ pin: '' });
  sinPin.cambiarVisibilidad(true); sinPin.reloj.t += 5 * 60_000; sinPin.cambiarVisibilidad(false);
  assert.ok(!sinPin.abierta(), 'sin PIN activo no bloquea');
});

test('«Olvidé el PIN»: al cancelar no cambia nada; al confirmar borra PIN y huella, cierra la sesión y recarga', async () => {
  for (const confirmar of [false, true]) {
    const e = entorno();
    e.store.mf_bio_enabled = 'true'; e.store.mf_bio_cred = 'abc';
    const hechos = [];
    e.window._firebase = { auth: {}, signOut: async () => { hechos.push('salir'); } };
    e.ctx.location = { reload: () => hechos.push('recargar') };
    const fin = e.window._pinOlvide();
    e.pulsar(confirmar ? 'pin-dialog-confirm' : 'pin-dialog-cancel');
    await fin;
    assert.equal(e.store.mf_pin, confirmar ? undefined : '1234');
    assert.equal(e.store.mf_bio_cred, confirmar ? undefined : 'abc');
    assert.deepEqual(hechos, confirmar ? ['salir', 'recargar'] : []);
  }
});

test('quitar el PIN borra también los fallos y el bloqueo', async () => {
  const e = entorno();
  e.window._pinGate();
  for (let i = 0; i < 5; i++) await e.escribir('0000');
  assert.ok(e.store.mf_pin_lock);
  e.window._pinReset();
  assert.equal(e.store.mf_pin, undefined);
  assert.equal(e.store.mf_pin_fails, undefined);
  assert.equal(e.store.mf_pin_lock, undefined);
});
});

_describe('sync', () => {
// tests/sync.test.js — Sincronización con Firestore: códec gzip del payload, guardado, listener.
// Un archivo por sección de la app. Cada bloque `describe` es lo que antes era un archivo suelto.
// Corre con:  node --test tests/sync.test.js   (o todo: npm test)
const { describe } = require('node:test');

describe('firebase-sync', () => {
  // firebase-sync.js + payload-codec.js: el payload viaja comprimido (gz1:) y el listener/guardado se portan igual que antes.
  // Se carga el archivo REAL (módulo ES) en un contexto vm con un Firestore simulado: sin red ni navegador.
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const zlib = require('node:zlib');
  const { loadApp } = require('./support/load-app');
  const { createFakeDom } = require('./support/fake-dom');

  const CORE = process.env.MIS_FINANZAS_CORE_DIR || path.join(__dirname, '..', 'js', 'core');
  const leer = f => fs.readFileSync(path.join(CORE, f), 'utf8');
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'fbsync-'));
  const escribir = (nombre, codigo) => { const p = path.join(TMP, nombre); fs.writeFileSync(p, codigo); return p; };

  // Un módulo ES se carga como script clásico: sin `export` ni `import`.
  const codecSrc = leer('payload-codec.js').replace(/^export\s+/gm, '');
  const respaldosSrc = leer('respaldos.js').replace(/^export\s+/gm, ''); // firebase-sync.js importa sus funciones (respaldos automáticos)
  const syncSrc = leer('firebase-sync.js').replace(/^import .*$/gm, '');
  const CODEC = escribir('codec.js', codecSrc);
  const FUSION = escribir('fusion.js', leer('fusion.js').replace(/^export\s+/gm, '') + '\n' + leer('invariantes.js').replace(/^export\s+/gm, '') + '\n' + leer('nube-rev.js').replace(/^export\s+/gm, '') + '\n' + leer('validar-estado.js').replace(/^export\s+/gm, ''));
  const RESPALDOS = escribir('respaldos.js', respaldosSrc);
  const { codigoPantallas } = require('./support/codigo-pin');
  const SYNC = escribir('sync.js', 'const waitFor = () => {};\n' + codigoPantallas() + syncSrc);
  const plano = x => JSON.parse(JSON.stringify(x));
  const guardar = app => { const p = app._firebaseSaveToCloud(); app._firebaseFlushSave(); return p; }; // encola y fuerza el guardado sin esperar el debounce
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  // Espera a una condición en vez de dormir un tiempo fijo: en una máquina lenta (OneDrive, antivirus) 50 ms no alcanzan para descomprimir y el test fallaba sin que la app tuviera un error.
  const hasta = async (cond, ms = 5000) => { const t0 = Date.now(); while (!cond()) { if (Date.now() - t0 > ms) throw new Error('timeout esperando la condición'); await esperar(5); } };
  // Cuenta las descompresiones que arranca el listener para poder esperar a que TODAS terminen (sirve también en los tests que esperan que algo NO ocurra).
  const espiar = app => { const orig = app.decodificarPayload, p = []; app.decodificarPayload = t => { const r = orig(t); p.push(r); return r; }; return () => Promise.allSettled(p); };
  const gz = txt => 'gz1:' + zlib.gzipSync(txt).toString('base64');

  function entorno(estado) {
    const app = loadApp([CODEC, RESPALDOS, FUSION, SYNC], { permissive: true });
    const dom = createFakeDom();
    app.document = dom.document;
    Object.assign(app.globalThis.document || {}, {});
    app.CompressionStream = CompressionStream; app.DecompressionStream = DecompressionStream;
    app.Blob = Blob; app.Response = Response; app.btoa = btoa; app.atob = atob; app.TextEncoder = TextEncoder; app.Uint8Array = Uint8Array;
    const escritos = []; const listeners = {};
    app._firebase = {
      db: {}, doc: (...a) => ({ ruta: a.slice(1).join('/') }),
      setDoc: async (ref, datos) => { escritos.push(datos); },
      onSnapshot: (ref, opts, onNext, onError) => { listeners.next = onNext; listeners.error = onError; return () => {}; },
      runTransaction: async () => { throw new Error('no usado'); },
    };
    app._firebaseUser = { uid: 'u1' };
    app.S = estado || { cuentas: [{ id: 'nequi', saldo: 5 }], libro: [] };
    return { app, escritos, listeners };
  }
  const snap = (payload, extra = {}) => ({ exists: () => payload != null, data: () => ({ payload, updatedAt: 1 }), metadata: { fromCache: false, hasPendingWrites: false, ...extra } });

  test('códec — ida y vuelta con tildes y emojis, prefijo gz1: y bastante más chico', async () => {
    const app = loadApp([CODEC], { permissive: true });
    Object.assign(app, { CompressionStream, DecompressionStream, Blob, Response, btoa, atob, Uint8Array });
    const texto = JSON.stringify({ libro: Array.from({ length: 800 }, (_, i) => ({ id: 'l' + i, fecha: '2026-10-13', cuenta: 'nequi', monto: -i * 7, tipo: 'movimiento', desc: 'Almuerzo — niño ñandú 🍕' })) });
    const c = await app.codificarPayload(texto);
    assert.ok(c.startsWith('gz1:'));
    assert.ok(c.length < texto.length / 4, `ratio ${(texto.length / c.length).toFixed(1)}x`);
    assert.equal(await app.decodificarPayload(c), texto);
    assert.equal(await app.decodificarPayload(texto), texto, 'JSON plano pasa sin tocarse');
    assert.equal(await app.decodificarPayload('gz1:esto-no-es-gzip'), 'gz1:esto-no-es-gzip', 'ilegible: se devuelve igual (para que JSON.parse falle y nunca se guarde encima)');
  });

  test('códec — sin CompressionStream guarda en plano', async () => {
    const app = loadApp([CODEC], { permissive: true });
    app.CompressionStream = undefined;
    assert.equal(await app.codificarPayload('{"a":1}'), '{"a":1}');
  });

  test('guardado — escribe el payload comprimido y descomprimido es exactamente el estado', async () => {
    const { app, escritos } = entorno();
    app._dataLoaded = true;
    await guardar(app);
    assert.equal(escritos.length, 1);
    assert.ok(escritos[0].payload.startsWith('gz1:'));
    assert.equal(await app.decodificarPayload(escritos[0].payload), JSON.stringify(plano(app.S)));
  });

  test('guardado — se serializa una sola vez y lo escrito es EXACTAMENTE JSON.stringify(S), también con valores raros; un segundo guardado sin cambios no escribe', async () => {
    const { app, escritos } = entorno();
    app._dataLoaded = true;
    Object.assign(app.S, { raro: { a: undefined, b: NaN, c: Infinity, d: -0, e: [undefined, 1, null], f: { 10: 1, 2: 2, x: 3 }, g: 'ñ\u2028"\\', h: { k: undefined } } });
    await guardar(app);
    assert.equal(escritos.length, 1);
    assert.equal(await app.decodificarPayload(escritos[0].payload), JSON.stringify(app.S), 'idéntico a serializar S directamente (sin pasar por un clon)');
    assert.equal(JSON.stringify(app.S), JSON.stringify(JSON.parse(JSON.stringify(app.S))), 'y el clon era redundante: la cadena no cambia');
    const r = await guardar(app);
    assert.equal(escritos.length, 1, 'sin cambios no se vuelve a escribir (la comparación con el último guardado sigue funcionando)');
    assert.equal(r && r.reason, 'no-changes');
  });

  test('guardado — dos guardados seguidos: el viejo no pisa al nuevo y la nube termina con el estado más reciente', async () => {
    const { app, escritos } = entorno();
    app._dataLoaded = true;
    const original = app.codificarPayload; let n = 0;
    app.codificarPayload = async t => { if (++n === 1) await esperar(40); return original(t); }; // el primero (estado viejo) termina DESPUÉS del segundo
    const a = guardar(app);
    app.S.cuentas[0].saldo = 99;
    const b = guardar(app);
    await Promise.all([a, b]);
    const ultimo = JSON.parse(await app.decodificarPayload(escritos[escritos.length - 1].payload));
    assert.equal(ultimo.cuentas[0].saldo, 99);
  });

  test('guardado — por encima del tope de tamaño no escribe y lo dice (en vez de "revisa conexión")', async () => {
    const { app, escritos } = entorno();
    app._dataLoaded = true;
    app.S.basura = require('node:crypto').randomBytes(900000).toString('hex'); // incompresible: > 1.000.000 de bytes ya comprimido
    const r = await guardar(app);
    assert.equal(escritos.length, 0);
    assert.equal(r && r.reason, 'too-large');
  });

  test('guardado — un saldo NaN (se guardaría como null sin avisar) NO se escribe y se avisa', async () => {
    const { app, escritos } = entorno();
    app._dataLoaded = true;
    const avisos = []; app.toast = m => avisos.push(m);
    app.S.cuentas[0].saldo = NaN;
    const r = await guardar(app);
    assert.equal(r && r.reason, 'invalid');
    assert.equal(escritos.length, 0, 'la nube conserva el último estado bueno');
    assert.ok(avisos.some(m => /datos inválidos/i.test(m)));
    app.S.cuentas[0].saldo = 5;                         // al corregirlo vuelve a guardar
    assert.equal((await guardar(app)).ok, true);
  });

  test('listener — carga inicial con payload comprimido aplica los datos y habilita el guardado', async () => {
    const { app, listeners } = entorno({ cuentas: [], libro: [] });
    app._firebaseLoadData();
    listeners.next(snap(gz(JSON.stringify({ cuentas: [{ id: 'nequi', saldo: 123 }], libro: [{ id: 'l1' }] }))));
    await hasta(() => app._dataLoaded);
    assert.equal(app.S.cuentas[0].saldo, 123);
    assert.equal(app._dataLoaded, true);
  });

  test('listener — payload en JSON plano (formato anterior) también se lee', async () => {
    const { app, listeners } = entorno({ cuentas: [], libro: [] });
    app._firebaseLoadData();
    listeners.next(snap(JSON.stringify({ cuentas: [{ id: 'efectivo', saldo: 7 }] })));
    await hasta(() => app._dataLoaded);
    assert.equal(app.S.cuentas[0].saldo, 7);
    assert.equal(app._dataLoaded, true);
  });

  test('listener — un payload comprimido ilegible NO habilita el guardado (nunca se pisa la nube)', async () => {
    const { app, listeners, escritos } = entorno({ cuentas: [], libro: [] });
    const terminadas = espiar(app);
    app._firebaseLoadData();
    listeners.next(snap('gz1:basura-no-gzip'));
    await terminadas(); await esperar(30); // la descompresión ya falló; margen para que el listener reaccione
    assert.ok(!app._dataLoaded, 'sigue en modo lectura');
    assert.equal(escritos.length, 0);
  });

  test('listener — los snapshots se procesan en el orden en que llegaron', async () => {
    const { app, listeners } = entorno({ cuentas: [], libro: [] });
    app._firebaseLoadData();
    const grande = JSON.stringify({ cuentas: [{ id: 'nequi', saldo: 1 }], relleno: Array.from({ length: 4000 }, (_, i) => 'x' + i) });
    const terminadas = espiar(app);
    listeners.next(snap(gz(grande)));                                              // tarda más en descomprimir
    listeners.next(snap(JSON.stringify({ cuentas: [{ id: 'nequi', saldo: 2 }] }))); // llega después y es instantáneo
    await hasta(() => app.S.cuentas[0] && app.S.cuentas[0].saldo === 2); await terminadas(); await esperar(30); // el lento ya terminó: si se colara, pisaría el 2 con el 1
    assert.equal(app.S.cuentas[0].saldo, 2, 'gana el último en llegar, no el que terminó de descomprimir primero');
  });

  test('listener — la misma carga que llega varias veces (caché, servidor, cambio de metadatos) no avisa «Datos actualizados desde otro dispositivo»', async () => {
    const { app, listeners } = entorno({ cuentas: [], libro: [] });
    const avisos = [];
    app.toast = (m) => avisos.push(m); app.window = app.window || app; app.window.toast = app.toast;
    app.load = () => {}; app.refresh = () => {}; app.applyModulos = () => {};
    app._firebaseLoadData();
    const payload = JSON.stringify({ cuentas: [{ id: 'nequi', saldo: 9 }] });
    // updatedAt muy posterior a lo guardado localmente (mf_lastSavedAt vacío en un dispositivo recién abierto)
    const ts = Date.now() - 600000; // el mismo updatedAt en los tres: es el mismo documento de la nube
    app.window.dispatchEvent = () => {};
    const s = (extra) => ({ exists: () => true, data: () => ({ payload, updatedAt: ts }), metadata: { fromCache: false, hasPendingWrites: false, ...extra } });
    listeners.next(s({ fromCache: true }));   // 1) caché
    await hasta(() => app._dataLoaded || app.S.cuentas[0]); await esperar(30);
    listeners.next(s({}));                    // 2) confirmación del servidor
    await esperar(60);
    listeners.next(s({}));                    // 3) mismo dato otra vez (cambio de metadatos)
    await esperar(60);
    assert.deepEqual(avisos.filter(m => /otro dispositivo/.test(m)), [], 'el mismo dato ya aplicado no es una actualización de otro dispositivo');
  });

  test('listener — un cambio real de otro dispositivo (updatedAt más nuevo) sí se aplica y avisa una sola vez', async () => {
    const { app, listeners } = entorno({ cuentas: [], libro: [] });
    const avisos = [];
    app.toast = (m) => avisos.push(m); app.window = app.window || app; app.window.toast = app.toast; app.window.dispatchEvent = () => {};
    app.load = () => {}; app.refresh = () => {}; app.applyModulos = () => {};
    app._firebaseLoadData();
    const base = Date.now() - 600000;
    const s = (saldo, ts) => ({ exists: () => true, data: () => ({ payload: JSON.stringify({ cuentas: [{ id: 'nequi', saldo }] }), updatedAt: ts }), metadata: { fromCache: false, hasPendingWrites: false } });
    listeners.next(s(1, base)); await hasta(() => app._dataLoaded); await esperar(40);
    listeners.next(s(2, base + 120000)); await hasta(() => app.S.cuentas[0].saldo === 2); await esperar(40);
    listeners.next(s(2, base + 120000)); await esperar(60); // repetido: no vuelve a avisar
    assert.equal(avisos.filter(m => /otro dispositivo/.test(m)).length, 1);
  });

  // ── Arranque: la app se ve ya con la copia de este dispositivo, pero inerte y sin guardar hasta que el servidor confirme ──────────────────
  const pantallaCargaVisible = app => app.document.getElementById('fb-loading-screen').style.display !== 'none';

  // Entorno de arranque con espías: qué se llamó y en qué orden (el orden es lo que importa: lo que va «tras una carga confirmada» no puede
  // adelantarse a la confirmación).
  function entornoArranque(estado) {
    const e = entorno(estado || { cuentas: [], libro: [] });
    const { app } = e;
    const registro = [];
    app.window = app.window || app;
    app.window.toast = () => {};
    app.CustomEvent = class { constructor(tipo) { this.type = tipo; } };
    app.window.dispatchEvent = ev => registro.push('evento:' + ev.type);
    app.window.terminarEsqueletoInicio = mantener => registro.push(mantener ? 'esqueleto-fuera-inerte' : 'esqueleto-fuera-libre');
    app.window.liberarAppInerte = () => registro.push('liberar');
    app.window.Ui = { emitir: nombre => { if (nombre === 'vencimientos-cdt') registro.push('vencimientos'); } };
    app.snapshotPatrimonio = () => registro.push('snapshot');
    app._initEventListeners = () => registro.push('oyentes');
    app.load = () => registro.push('load'); app.refresh = () => registro.push('refresh'); app.applyModulos = () => {};
    const veces = n => registro.filter(x => x === n).length;
    const doc = (saldo, extra) => snap(JSON.stringify({ cuentas: [{ id: 'nequi', saldo }] }), extra);
    return { ...e, registro, veces, doc };
  }

  test('arranque — la copia local trae datos: la app se ve YA, inerte y sin guardar; lo de «carga confirmada» espera al servidor', async () => {
    const { app, listeners, registro, veces, doc, escritos } = entornoArranque();
    app._firebaseLoadData();
    listeners.next(doc(9, { fromCache: true }));
    await hasta(() => !pantallaCargaVisible(app)); await esperar(30);
    assert.equal(app.S.cuentas[0].saldo, 9, 'se pinta con lo de la copia');
    assert.ok(registro.includes('esqueleto-fuera-inerte'), 'el esqueleto se quita pero la app sigue sin aceptar toques');
    assert.ok(!registro.includes('esqueleto-fuera-libre') && !registro.includes('liberar'));
    assert.ok(!app._dataLoaded, 'no se activa el guardado con datos que el servidor aún no confirmó');
    for (const x of ['oyentes', 'vencimientos', 'snapshot', 'evento:appDataLoaded']) assert.equal(veces(x), 0, x + ' espera a la confirmación');
    assert.equal(escritos.length, 0);

    listeners.next(doc(9, {}));                                    // llega el servidor con lo mismo
    await hasta(() => app._dataLoaded); await esperar(30);
    assert.ok(registro.includes('liberar'), 'la app vuelve a aceptar toques');
    for (const x of ['oyentes', 'vencimientos', 'snapshot', 'evento:appDataLoaded']) assert.equal(veces(x), 1, x + ' ocurre una sola vez, tras confirmar');
    assert.ok(registro.indexOf('liberar') < registro.indexOf('vencimientos'), 'primero se libera la app, luego van los vencimientos de CDT');
  });

  test('arranque — si el servidor trae algo distinto a la copia, se repinta con lo del servidor', async () => {
    const { app, listeners, registro, veces, doc } = entornoArranque();
    app._firebaseLoadData();
    listeners.next(doc(9, { fromCache: true }));
    await hasta(() => app.S.cuentas[0] && app.S.cuentas[0].saldo === 9); await esperar(20);
    const pintadasAntes = veces('refresh');
    listeners.next(doc(11, {}));
    await hasta(() => app._dataLoaded); await esperar(30);
    assert.equal(app.S.cuentas[0].saldo, 11, 'manda el servidor');
    assert.ok(veces('refresh') > pintadasAntes, 'y se repinta');
    assert.equal(veces('evento:appDataLoaded'), 1);
  });

  test('arranque — la copia está vacía o no existe: se sigue esperando al servidor con el esqueleto (como un dispositivo nuevo)', async () => {
    const { app, listeners, registro, veces, doc } = entornoArranque();
    app._firebaseLoadData();
    listeners.next(snap(null, { fromCache: true }));              // caché sin documento
    await esperar(80);
    assert.equal(pantallaCargaVisible(app), true, 'sin datos que mostrar no se quita la pantalla de carga');
    assert.ok(!registro.includes('esqueleto-fuera-inerte') && !registro.includes('esqueleto-fuera-libre'));
    listeners.next(doc(5, {}));
    await hasta(() => app._dataLoaded); await esperar(30);
    assert.equal(app.S.cuentas[0].saldo, 5);
    assert.ok(registro.includes('esqueleto-fuera-libre'), 'con el servidor se muestra sin dejar la app inerte');
    assert.equal(pantallaCargaVisible(app), false);
  });

  test('arranque — sin conexión (el servidor nunca llega): la app ya estaba visible y pasado el plazo se habilita con la copia', async () => {
    const { app, listeners, registro, veces, doc } = entornoArranque();
    app._esperaServidorMs = 40; app.window._esperaServidorMs = 40; // plazo corto para la prueba (en producción 5 s)
    app._firebaseLoadData();
    listeners.next(doc(4, { fromCache: true }));
    await hasta(() => !pantallaCargaVisible(app));
    assert.ok(!app._dataLoaded, 'dentro del plazo sigue inerte y sin guardar');
    assert.equal(veces('liberar'), 0);
    await hasta(() => app._dataLoaded);
    assert.equal(app.S.cuentas[0].saldo, 4);
    assert.equal(veces('liberar'), 1, 'agotado el plazo la app acepta toques en vez de quedar inerte para siempre');
    assert.equal(veces('evento:appDataLoaded'), 1);
    listeners.next(doc(4, {}));                                    // si el servidor llega después, no repite nada del inicio
    await esperar(60);
    for (const x of ['oyentes', 'vencimientos', 'snapshot', 'evento:appDataLoaded']) assert.equal(veces(x), 1, x);
  });

  test('arranque — el servidor dice «sin documento» tras pintar con la copia: modo lectura (la app vuelve a aceptar toques pero no guarda)', async () => {
    const { app, listeners, registro, veces, doc, escritos } = entornoArranque();
    app._firebaseLoadData();
    listeners.next(doc(9, { fromCache: true }));
    await hasta(() => !pantallaCargaVisible(app));
    listeners.next(snap(null, {}));                                // el servidor no tiene el documento
    await hasta(() => registro.includes('liberar')); await esperar(40);
    assert.ok(!app._dataLoaded, 'sin confirmación válida nunca se guarda encima de la nube');
    assert.equal(escritos.length, 0);
    assert.equal(veces('snapshot'), 0);
  });

  test('arranque — error del canal tras pintar con la copia: modo lectura y la app vuelve a aceptar toques', async () => {
    const { app, listeners, registro, veces, doc } = entornoArranque();
    app._firebaseLoadData();
    listeners.next(doc(9, { fromCache: true }));
    await hasta(() => !pantallaCargaVisible(app));
    listeners.error({ code: 'unavailable', message: 'sin red' });
    await hasta(() => registro.includes('liberar')); await esperar(30);
    assert.ok(!app._dataLoaded);
    assert.equal(veces('snapshot'), 0);
  });

  // ── Al volver a la app: lectura directa del servidor, sin esperar a que el canal en vivo despierte ─────────────────
  test('volver a la app — lee el servidor, aplica un cambio más nuevo de otro dispositivo una vez, y no repite si llega todo junto', async () => {
    const { app, listeners } = entorno({ cuentas: [], libro: [] });
    const avisos = [];
    app.window = app.window || app; app.window.toast = (m) => avisos.push(m); app.toast = app.window.toast; app.window.dispatchEvent = () => {};
    app.load = () => {}; app.refresh = () => {}; app.applyModulos = () => {};
    app._firebaseLoadData();
    const base = Date.now() - 600000;
    const doc = (saldo, ts) => ({ exists: () => true, data: () => ({ payload: JSON.stringify({ cuentas: [{ id: 'nequi', saldo }] }), updatedAt: ts }), metadata: { fromCache: false, hasPendingWrites: false } });
    listeners.next(doc(1, base)); await hasta(() => app._dataLoaded); await esperar(40);
    let lecturas = 0, enServidor = doc(1, base);
    app._firebase.getDocFromServer = async () => { lecturas++; return enServidor; };
    const refrescar = () => (app.window._refrescarDesdeServidor || app._refrescarDesdeServidor)();
    // 1) el servidor tiene lo mismo que ya se aplicó: se lee, pero no se aplica ni se avisa
    await refrescar(); await esperar(60);
    assert.equal(lecturas, 1, 'al volver se lee el servidor');
    assert.deepEqual(avisos.filter(m => /otro dispositivo/.test(m)), [], 'sin cambios nuevos no avisa');
    // 2) otro dispositivo guardó mientras este estaba dormido: se aplica sin que la persona haga nada
    enServidor = doc(7, base + 120000);
    app._ultimoRefrescoServidor = 0; // (el control de 3 s es interno al módulo; se espera de verdad abajo)
    await esperar(3100); await refrescar();
    await hasta(() => app.S.cuentas[0] && app.S.cuentas[0].saldo === 7); await esperar(40);
    assert.equal(app.S.cuentas[0].saldo, 7, 'el cambio de otro dispositivo se refleja al volver');
    assert.equal(avisos.filter(m => /otro dispositivo/.test(m)).length, 1, 'y avisa una sola vez');
    // 3) visibilitychange + online + pageshow llegan juntos: una sola lectura
    const antes = lecturas;
    await Promise.all([refrescar(), refrescar(), refrescar()]);
    assert.equal(lecturas - antes <= 1, true, 'varios eventos a la vez no disparan varias lecturas');
  });

  // ── Un solo dispositivo: sus propios guardados NUNCA se ven como «otro dispositivo» ─────────────────────────────
  // «Firestore» con transacciones optimistas de verdad (versión del documento + reintento si cambió entre la lectura y la escritura) y con
  // un viaje de red entre leer y escribir: así se reproduce un segundo guardado que arranca mientras el primero aún está en vuelo.
  function entornoConLatencia(nube, retrasoMs) {
    const e = entorno({ cuentas: [{ id: 'nequi', saldo: 1 }], libro: [] });
    const almacen = { doc: nube, version: 1, otros: new Map() };
    const store = {};
    e.app.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
    const esPrincipal = ref => /\/data\/finanzas$/.test(ref.ruta);
    const avisos = [];
    const confirmar = () => e.listeners.next && e.listeners.next({ exists: () => true, data: () => almacen.doc, metadata: { fromCache: false, hasPendingWrites: false } });
    e.app._firebase.setDoc = async (ref, datos) => { await esperar(retrasoMs); if (esPrincipal(ref)) { almacen.doc = datos; almacen.version++; e.escritos.push(datos); confirmar(); } };
    e.app._firebase.runTransaction = async (db, fn) => {
      for (let intento = 0; intento < 5; intento++) {
        const pend = []; let versionLeida = null;
        const tx = {
          get: async (ref) => { await esperar(retrasoMs / 2); if (esPrincipal(ref)) versionLeida = almacen.version; const d = esPrincipal(ref) ? almacen.doc : (almacen.otros.get(ref.ruta) || null); return { exists: () => d != null, data: () => d }; },
          set: (ref, datos) => { pend.push(['set', ref, datos]); }, delete: (ref) => { pend.push(['delete', ref]); },
        };
        const r = await fn(tx);
        await esperar(retrasoMs / 2); // viaje de red de la escritura
        if (versionLeida !== null && versionLeida !== almacen.version) continue; // alguien escribió entre mi lectura y mi escritura: se reintenta
        pend.forEach(([op, ref, datos]) => { if (esPrincipal(ref)) { if (op === 'set') { almacen.doc = datos; almacen.version++; e.escritos.push(datos); setTimeout(confirmar, 0); } } else if (op === 'set') almacen.otros.set(ref.ruta, datos); else almacen.otros.delete(ref.ruta); });
        return r;
      }
      throw new Error('demasiada contención');
    };
    e.app.window = e.app.window || e.app; e.app.window.dispatchEvent = () => {}; e.app.window.toast = e.app.toast = (m) => avisos.push(m);
    e.app.load = () => {}; e.app.refresh = () => {}; e.app.applyModulos = () => {};
    e.almacen = almacen; e.store = store; e.avisos = avisos;
    return e;
  }

  test('un solo dispositivo — un segundo guardado mientras el primero sigue en vuelo NO se toma como «otro dispositivo» y no pierde nada', async () => {
    const e = entornoConLatencia({ payload: JSON.stringify({ cuentas: [{ id: 'nequi', saldo: 1 }], libro: [] }), updatedAt: Date.now() - 600000, rev: 3 }, 80);
    e.app._firebaseLoadData(); e.listeners.next({ exists: () => true, data: () => e.almacen.doc, metadata: { fromCache: false, hasPendingWrites: false } });
    await hasta(() => e.app._dataLoaded); await esperar(40);
    e.app.S.cuentas[0].saldo = 10;
    const a = guardar(e.app);          // el primer guardado sale hacia la red...
    await esperar(60);                  // ...y antes de que termine la persona sigue editando
    e.app.S.cuentas[0].saldo = 20;
    const b = guardar(e.app);
    const [ra, rb] = await Promise.all([a, b]);
    await esperar(300);
    assert.deepEqual(e.avisos.filter(m => /otro dispositivo|al mismo tiempo|combinaron|guard[óo] antes/i.test(m)), [], 'ningún aviso de «otro dispositivo»: todo lo escribió este mismo dispositivo');
    assert.equal(JSON.parse(await e.app.decodificarPayload(e.almacen.doc.payload)).cuentas[0].saldo, 20, 'en la nube queda lo último que editó');
    assert.equal(e.almacen.doc.rev, 5, 'dos guardados seguidos: rev 4 y rev 5, sin saltos ni repetidos');
    assert.equal(e.app.S.cuentas[0].saldo, 20, 'y en pantalla también');
    assert.equal(rb.ok !== false || ra.ok !== false, true);
  });

  test('un solo dispositivo — la red falla DESPUÉS de que el servidor aceptó el guardado: no se toma como «otro dispositivo» y queda guardado', async () => {
    const e = entornoConLatencia({ payload: JSON.stringify({ cuentas: [{ id: 'nequi', saldo: 1 }], libro: [] }), updatedAt: Date.now() - 600000, rev: 3 }, 10);
    e.app._firebaseLoadData(); e.listeners.next({ exists: () => true, data: () => e.almacen.doc, metadata: { fromCache: false, hasPendingWrites: false } });
    await hasta(() => e.app._dataLoaded); await esperar(40);
    const real = e.app._firebase.runTransaction; let fallos = 0;
    e.app._firebase.getDocFromServer = async () => ({ exists: () => true, data: () => e.almacen.doc });
    e.app._firebase.runTransaction = async (db, fn) => {
      const r = await real(db, fn);                       // el servidor SÍ escribió...
      if (!fallos && e.almacen.doc.rev === 4) { fallos++; const err = new Error('Failed to get document because the client is offline.'); err.code = 'unavailable'; throw err; } // ...pero la respuesta no llegó
      return r;
    };
    e.app.S.cuentas[0].saldo = 10;
    const r = await guardar(e.app);
    await esperar(150);
    assert.equal(fallos, 1, 'se simuló el fallo de red tras escribir');
    assert.deepEqual(e.avisos.filter(m => /otro dispositivo|al mismo tiempo|combinaron|guard[óo] antes/i.test(m)), [], 'no hay aviso de otro dispositivo');
    assert.equal(r.ok, true, 'el guardado se da por hecho');
    assert.equal(e.app._revNube, 4, 'y la revisión conocida es la que quedó en la nube');
    assert.equal(e.almacen.doc.rev, 4, 'sin escribir otra vez encima');
  });

  // ── Control de revisión (`rev`): dos dispositivos con la misma cuenta ────────────────────────────────────────────
  function entornoRev(nube) {
    const e = entorno({ cuentas: [{ id: 'nequi', saldo: 1 }], libro: [] });
    const almacen = { doc: nube }; // lo que hay en «Firestore»: { payload, updatedAt, rev } o null
    const store = {};
    e.app.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
    e.app._firebase.setDoc = async (ref, datos) => { almacen.doc = datos; e.escritos.push(datos); };
    // El «Firestore» distingue los documentos por ruta: `finanzas` es el principal; los demás (respaldos automáticos, su índice) van aparte.
    almacen.otros = new Map();
    const esPrincipal = ref => /\/data\/finanzas$/.test(ref.ruta);
    e.app._firebase.runTransaction = async (db, fn) => {
      const pend = [];
      const tx = {
        get: async (ref) => {
          const d = esPrincipal(ref) ? almacen.doc : (almacen.otros.get(ref.ruta) || null);
          return { exists: () => d != null, data: () => d };
        },
        set: (ref, datos) => { pend.push(['set', ref, datos]); },
        delete: (ref) => { pend.push(['delete', ref]); },
      };
      const r = await fn(tx);
      pend.forEach(([op, ref, datos]) => {
        if (esPrincipal(ref)) { if (op === 'set') { almacen.doc = datos; e.escritos.push(datos); } return; }
        if (op === 'set') almacen.otros.set(ref.ruta, datos); else almacen.otros.delete(ref.ruta);
      });
      return r;
    };
    e.app.toast = () => {}; e.app.load = () => {}; e.app.refresh = () => {}; e.app.applyModulos = () => {};
    e.almacen = almacen; e.store = store;
    return e;
  }
  const nubeDoc = (saldo, rev, updatedAt = Date.now() - 600000) => ({ payload: JSON.stringify({ cuentas: [{ id: 'nequi', saldo }], libro: [] }), updatedAt, ...(rev == null ? {} : { rev }) });
  const cargar = async (e) => { e.app._firebaseLoadData(); e.listeners.next({ exists: () => e.almacen.doc != null, data: () => e.almacen.doc, metadata: { fromCache: false, hasPendingWrites: false } }); await hasta(() => e.app._dataLoaded); };

  test('rev — un guardado normal escribe rev+1 con una transacción y recuerda la revisión', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    await cargar(e);
    assert.equal(e.app._revNube, 3);
    e.app.S.cuentas[0].saldo = 50;
    const r = await guardar(e.app);
    assert.equal(r.ok, true);
    assert.equal(e.almacen.doc.rev, 4);
    assert.equal(e.app._revNube, 4);
  });

  test('rev — documento anterior sin `rev` cuenta como 0: el primer guardado escribe rev 1', async () => {
    const e = entornoRev(nubeDoc(1, null));
    await cargar(e);
    assert.equal(e.app._revNube, 0);
    e.app.S.cuentas[0].saldo = 7;
    await guardar(e.app);
    assert.equal(e.almacen.doc.rev, 1);
  });

  test('rev — si otro dispositivo guardó en medio NO se pisa: se carga su versión y la copia local descartada se conserva', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    await cargar(e);
    e.almacen.doc = nubeDoc(500, 4, Date.now()); // el otro dispositivo guardó la revisión 4
    e.app.fusionarEstados = () => { throw new Error('sin fusión'); }; // camino sin fusión (con fusión: pruebas «fusión —» más abajo)
    const avisos = []; e.app.toast = m => avisos.push(m);
    e.app.S.cuentas[0].saldo = 99; // cambio local sobre la revisión 3
    const r = await guardar(e.app);
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'conflict');
    assert.equal(e.escritos.length, 0, 'no se escribió nada en la nube');
    assert.equal(e.almacen.doc.rev, 4, 'la nube sigue intacta');
    assert.equal(e.app.S.cuentas[0].saldo, 500, 'se cargó la versión de la nube');
    assert.equal(e.app._revNube, 4);
    const copia = await e.app._firebaseConflictoGuardado();   // sin almacén de respaldos en este entorno: va al último recurso (localStorage, comprimido)
    assert.equal(JSON.parse(copia.payload).cuentas[0].saldo, 99, 'lo local descartado quedó guardado');
    assert.ok(avisos.some(m => /otro dispositivo/i.test(m)));
    // y con la versión nueva ya cargada, el siguiente guardado pasa
    e.app.S.cuentas[0].saldo = 501;
    assert.equal((await guardar(e.app)).ok, true);
    assert.equal(e.almacen.doc.rev, 5);
  });

  // ── Dos pestañas a la vez (caso real: la pestaña secundaria dice «sin conexión» en la transacción) ─────────────────────
  function dosPestanas(conServidor) {
    const a = entornoRev(nubeDoc(1, 3));
    const b = entornoRev(nubeDoc(1, 3));
    b.almacen.doc = null; // B comparte la «nube» de A
    Object.defineProperty(b, 'almacen', { value: a.almacen });
    const compartido = a.almacen;
    for (const e of [a, b]) {
      e.app._firebase.setDoc = async (ref, datos) => { compartido.doc = datos; e.escritos.push(datos); };
    }
    // B: la transacción siempre responde «sin conexión» (como una pestaña secundaria); A: normal.
    b.app._firebase.runTransaction = async () => { const err = new Error('Failed to get document because the client is offline.'); err.code = 'unavailable'; throw err; };
    if (conServidor) b.app._firebase.getDocFromServer = async () => ({ exists: () => compartido.doc != null, data: () => compartido.doc });
    return { a, b, nube: compartido };
  }
  const entregar = (e, doc) => e.listeners.next({ exists: () => true, data: () => doc, metadata: { fromCache: false, hasPendingWrites: false } });

  test('dos pestañas — la secundaria sin transacción NO pisa a ciegas: con lectura del servidor detecta el conflicto y no escribe', async () => {
    const { a, b, nube } = dosPestanas(true);
    await cargar(a); await cargar(b);
    for (const x of [a, b]) x.app.fusionarEstados = () => { throw new Error('sin fusión'); };
    a.app.S.cuentas[0].saldo = 500; await guardar(a.app);              // A guarda la revisión 4
    b.app.S.cuentas[0].saldo = 7;
    const r = await guardar(b.app);                                     // B (base 3) ve que la nube ya está en 4
    assert.equal(r.ok, false); assert.equal(r.reason, 'conflict');
    assert.equal(nube.doc.rev, 4);
    assert.equal(JSON.parse(await a.app.decodificarPayload(nube.doc.payload)).cuentas[0].saldo, 500, 'lo de A sigue en la nube');
    assert.equal(b.app.S.cuentas[0].saldo, 500, 'B cargó la versión de la nube');
  });

  test('dos pestañas — si otra borra TODO ({}), esta bloquea el guardado y recarga en vez de resucitar los datos', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    const recargas = [], avisos = [];
    e.app.location = { reload: () => recargas.push(1) };
    e.app.toast = m => avisos.push(m); e.app.window = e.app.window || e.app; e.app.window.toast = e.app.toast; e.app.window.dispatchEvent = () => {};
    await cargar(e); await esperar(30);
    assert.equal(e.app._dataLoaded, true);
    entregar(e, { payload: '{}', updatedAt: Date.now(), rev: 4 });
    await hasta(() => e.app._dataLoaded === false);
    assert.ok(avisos.some(m => /borraron todos los datos/i.test(m)));
    e.app.S.cuentas[0].saldo = 123; // lo que la persona hiciera ahora en esta pestaña vieja…
    const r = await guardar(e.app);
    assert.equal(r.ok, false, '…no puede subirse y resucitar lo borrado');
    assert.equal(e.escritos.length, 0);
    await hasta(() => recargas.length === 1, 3000);
    assert.equal(recargas.length, 1);
  });
  test('dos pestañas — el borrado también limpia los respaldos de este equipo, y varias entregas del mismo borrado recargan una sola vez', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    const recargas = []; let limpiezas = 0;
    e.app.location = { reload: () => recargas.push(1) };
    e.app.window = e.app.window || e.app; e.app.window.toast = () => {}; e.app.window.dispatchEvent = () => {};
    await cargar(e); await esperar(30);
    e.app._firebaseRespaldos = { borrarTodos: async () => { limpiezas++; } };
    const borrado = { payload: '{}', updatedAt: Date.now(), rev: 4 };
    entregar(e, borrado); entregar(e, borrado); entregar(e, borrado);
    await hasta(() => recargas.length >= 1, 4000); await esperar(300);
    assert.equal(recargas.length, 1);
    assert.equal(limpiezas, 1);
  });
  test('dos pestañas — el borrado llega justo cuando esta pestaña escribía esa misma revisión: también gana el borrado', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    const recargas = [];
    e.app.location = { reload: () => recargas.push(1) };
    e.app.window = e.app.window || e.app; e.app.window.toast = () => {}; e.app.window.dispatchEvent = () => {};
    await cargar(e); await esperar(30);
    e.app.S.cuentas[0].saldo = 55; await guardar(e.app);            // esta pestaña escribe la revisión 4…
    const mia = e.almacen.doc.rev;
    entregar(e, { payload: '{}', updatedAt: Date.now() + 7, rev: mia }); // …y el borrado de otra también es la 4, con otra hora
    await hasta(() => e.app._dataLoaded === false);
    assert.equal(e.app._dataLoaded, false);
    await hasta(() => recargas.length === 1, 4000);
  });
  test('dos pestañas — el eco del propio borrado (_borrandoTodo) no se toma como borrado de otro', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    e.app.location = { reload: () => { throw new Error('no debe recargar por el eco'); } };
    e.app.window = e.app.window || e.app; e.app.window.toast = () => {}; e.app.window.dispatchEvent = () => {};
    await cargar(e); await esperar(30);
    e.app._borrandoTodo = true;
    entregar(e, { payload: '{}', updatedAt: Date.now(), rev: 4 });
    await esperar(1500);
    assert.equal(e.app._dataLoaded, true);
  });

  test('dos pestañas — si las dos escriben la MISMA revisión sin verse, cada una lo detecta y conserva copia de lo suyo', async () => {
    const { a, b, nube } = dosPestanas(false); // sin lectura del servidor: la escritura a ciegas sigue siendo posible (de verdad sin red)
    const avisosA = [], avisosB = [];
    a.app.toast = m => avisosA.push(m); b.app.toast = m => avisosB.push(m);
    a.app.window = a.app.window || a.app; a.app.window.toast = a.app.toast; a.app.window.dispatchEvent = () => {};
    b.app.window = b.app.window || b.app; b.app.window.toast = b.app.toast; b.app.window.dispatchEvent = () => {};
    for (const x of [a, b]) x.app.fusionarEstados = () => { throw new Error('sin fusión'); };
    await cargar(a); await cargar(b); await esperar(30); // la primera carga ya terminó: lo que llegue después es «tiempo real»
    a.app.S.cuentas[0].saldo = 500; await guardar(a.app); const docA = nube.doc;   // A: revisión 4
    await esperar(5);
    b.app.S.cuentas[0].saldo = 7; await guardar(b.app); const docB = nube.doc;      // B: también revisión 4, otra hora
    assert.equal(docA.rev, 4); assert.equal(docB.rev, 4);
    // Firestore entrega a cada pestaña el documento que dejó el otro:
    entregar(a, docB);
    await hasta(() => a.app.S.cuentas[0].saldo === 7);
    // Ojo: «Datos actualizados desde otro dispositivo» sale al instante, ANTES de que termine de guardarse la copia (asíncrona).
    // El aviso que dice «copia» sale cuando ya está guardada: se espera ese (en una máquina lenta el otro llega primero).
    await hasta(() => avisosA.some(m => /copia/i.test(m)));
    assert.ok(avisosA.some(m => /otro dispositivo/i.test(m)), 'A avisa (antes divergían en silencio)');
    const copia = await a.app._firebaseConflictoGuardado();
    assert.equal(JSON.parse(copia.payload).cuentas[0].saldo, 500, 'lo que A había escrito queda como copia');
  });

  // ── Fusión: cambios en cosas distintas hechos a la vez en dos pestañas se UNEN (js/core/fusion.js) ─────────────────────
  const estadoNube = async (e, nube) => JSON.parse(await e.app.decodificarPayload(nube.doc.payload));

  test('fusión — al guardar con la nube más nueva: los cambios de las dos pestañas (cosas distintas) quedan en la nube', async () => {
    const { a, b, nube } = dosPestanas(true);
    await cargar(a); await cargar(b);
    const avisos = []; b.app.toast = m => avisos.push(m);
    a.app.S.notaA = 'de A'; await guardar(a.app);                 // A guarda la revisión 4
    b.app.S.notaB = 'de B';                                       // B (todavía en la revisión 3) cambia OTRA cosa
    const r = await guardar(b.app);
    assert.equal(r.reason, 'conflict');
    assert.equal(b.app.S.notaA, 'de A', 'B recibió lo de A');
    assert.equal(b.app.S.notaB, 'de B', 'y conserva lo suyo (antes se descartaba)');
    assert.ok(avisos.some(m => /combinaron/i.test(m)), JSON.stringify(avisos));
    b.app._firebaseFlushSave();                                   // sube lo combinado
    await hasta(() => nube.doc.rev === 5);
    const final = await estadoNube(b, nube);
    assert.equal(final.notaA, 'de A'); assert.equal(final.notaB, 'de B');
  });

  test('fusión — en tiempo real: llega lo de otro dispositivo mientras editas otra cosa; se combinan y se sube', async () => {
    const { a, b, nube } = dosPestanas(true);
    for (const x of [a, b]) { x.app.window = x.app.window || x.app; x.app.window.toast = () => {}; x.app.window.dispatchEvent = () => {}; }
    await cargar(a); await cargar(b); await esperar(30);
    a.app.S.notaA = 'de A'; await guardar(a.app);
    b.app.S.notaB = 'de B';                                       // edición de B sin guardar todavía
    entregar(b, nube.doc);                                        // Firestore le entrega a B lo que guardó A
    await hasta(() => b.app.S.notaA === 'de A');
    assert.equal(b.app.S.notaB, 'de B', 'lo que B estaba editando no se pierde');
    b.app._firebaseFlushSave();
    await hasta(() => nube.doc.rev === 5);
    const final = await estadoNube(b, nube);
    assert.equal(final.notaA, 'de A'); assert.equal(final.notaB, 'de B');
  });

  test('fusión — las dos pestañas escribieron la MISMA revisión sin verse: se combinan en vez de quedar divergentes', async () => {
    const { a, b, nube } = dosPestanas(false);                    // sin lectura del servidor: la escritura a ciegas es posible
    for (const x of [a, b]) { x.app.window = x.app.window || x.app; x.app.window.toast = () => {}; x.app.window.dispatchEvent = () => {}; }
    await cargar(a); await cargar(b); await esperar(30);
    a.app.S.notaA = 'de A'; await guardar(a.app);
    await esperar(5);
    b.app.S.notaB = 'de B'; await guardar(b.app); const docB = nube.doc;
    entregar(a, docB);                                            // A se entera de lo que escribió B
    await hasta(() => a.app.S.notaB === 'de B');
    assert.equal(a.app.S.notaA, 'de A');
    a.app._firebaseFlushSave();
    await hasta(() => nube.doc.rev === 5);
    const final = await estadoNube(a, nube);
    assert.equal(final.notaA, 'de A'); assert.equal(final.notaB, 'de B');
  });

  test('guardado — si llega una versión nueva mientras se prepara el guardado, el payload viejo NO se escribe encima', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    await cargar(e);
    e.app.S.cuentas[0].saldo = 99;                      // cambio local sobre la revisión 3
    const original = e.app.codificarPayload;
    e.app.codificarPayload = async t => { const r = await original(t); await esperar(30); return r; };
    const p = guardar(e.app);
    await esperar(5);
    // mientras se comprime llega la revisión 4 de otro dispositivo y se aplica (el listener sube _revNube)
    e.almacen.doc = nubeDoc(500, 4, Date.now());
    e.listeners.next({ exists: () => true, data: () => e.almacen.doc, metadata: { fromCache: false, hasPendingWrites: false } });
    const r = await p;
    assert.equal(r.ok, false);
    assert.equal(e.almacen.doc.rev, 4);
    assert.equal(JSON.parse(e.almacen.doc.payload).cuentas[0].saldo, 500, 'la nube conserva lo del otro dispositivo');
  });

  test('rev — forzar (importar un backup) pisa la nube aunque haya cambiado y sube la revisión', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    await cargar(e);
    e.almacen.doc = nubeDoc(500, 8, Date.now());
    e.app.S.cuentas[0].saldo = 77;
    const p = e.app._firebaseSaveToCloud({ forzar: true }); e.app._firebaseFlushSave();
    const r = await p;
    assert.equal(r.ok, true);
    assert.equal(e.almacen.doc.rev, 9, 'sube sobre la revisión que había en la nube');
    assert.equal(JSON.parse(await e.app.decodificarPayload(e.almacen.doc.payload)).cuentas[0].saldo, 77);
  });

  test('rev — sin conexión la transacción falla y el guardado se encola con setDoc (no se pierde)', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    await cargar(e);
    e.app._firebase.runTransaction = async () => { const err = new Error('Failed to get document because the client is offline.'); err.code = 'unavailable'; throw err; };
    e.app.S.cuentas[0].saldo = 12;
    const r = await guardar(e.app);
    assert.equal(r.ok, true);
    assert.equal(e.escritos.length, 1);
    assert.equal(e.escritos[0].rev, 4);
  });

  test('rev — el listener decide por revisión, no por reloj: una revisión nueva con hora ANTERIOR sí se aplica', async () => {
    const e = entornoRev(nubeDoc(1, 3, Date.now()));
    const avisos = []; e.app.toast = m => avisos.push(m); e.app.window = e.app.window || e.app; e.app.window.toast = e.app.toast; e.app.window.dispatchEvent = () => {};
    await cargar(e); await esperar(30);
    const viva = (saldo, rev, ts) => ({ exists: () => true, data: () => nubeDoc(saldo, rev, ts), metadata: { fromCache: false, hasPendingWrites: false } });
    e.listeners.next(viva(300, 4, Date.now() - 3600000)); // reloj del otro dispositivo atrasado una hora
    await hasta(() => e.app.S.cuentas[0].saldo === 300);
    assert.equal(e.app._revNube, 4);
  });

  test('rev — el eco del propio guardado (misma revisión) no avisa «otro dispositivo»', async () => {
    const e = entornoRev(nubeDoc(1, 3));
    const avisos = []; e.app.toast = m => avisos.push(m); e.app.window = e.app.window || e.app; e.app.window.toast = e.app.toast;
    await cargar(e); await esperar(30);
    e.app.S.cuentas[0].saldo = 60;
    await guardar(e.app);
    e.listeners.next({ exists: () => true, data: () => e.almacen.doc, metadata: { fromCache: false, hasPendingWrites: false } });
    await esperar(60);
    assert.deepEqual(avisos.filter(m => /otro dispositivo/i.test(m)), []);
    assert.equal(e.app.S.cuentas[0].saldo, 60);
  });
});
});

_describe('sw-sellado', () => {
// tests/sw-sellado.test.js — el Service Worker está sellado con la huella del contenido desplegable (scripts/sellar-sw.js).
// Si esta prueba falla es porque cambió algún archivo desplegable (index.html, css/, js/, icons/, manifest) y falta correr:
//     node scripts/sellar-sw.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { huella } = require('../scripts/sellar-sw.js');

const RAIZ = path.join(__dirname, '..');

test('el sw.js del repo NO lleva sello (BUILD \'dev\', PRECACHE vacío): el sello se escribe en el despliegue, nunca queda viejo', () => {
  const sw = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
  assert.match(sw, /^const BUILD = 'dev';/m, 'no commitees un BUILD sellado: lo escribe `npm run build` en dist/');
  assert.match(sw, /const PRECACHE = \[\];/);
});

test('npm run build: dist/ contiene SOLO lo desplegable, su sw.js está sellado con la huella de dist/ y el repo no se toca', () => {
  const swAntes = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
  const r = require('node:child_process').spawnSync(process.execPath, [path.join(RAIZ, 'scripts', 'preparar-despliegue.js'), dist], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const sw = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
  const m = /^const BUILD = '([0-9a-f]{12})';/m.exec(sw);
  assert.ok(m, 'dist/sw.js debe quedar sellado');
  assert.equal(m[1], huella(dist).build);
  const raizDist = fs.readdirSync(dist).filter(f => f !== '.gitignore').sort();
  for (const f of raizDist) assert.ok(['css', 'icons', 'index.html', 'js', 'manifest.webmanifest', 'sw.js'].includes(f), 'no debe publicarse: ' + f);
  assert.equal(fs.readFileSync(path.join(dist, '.gitignore'), 'utf8'), '*\n', 'dist/ se ignora a sí misma en git');
  assert.equal(fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8'), swAntes, 'el repo no se modifica');
});

test('la caché se nombra con el prefijo y BUILD, y se limpia con ese mismo nombre', () => {
  const sw = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
  assert.match(sw, /const CACHE = PREFIJO_CACHE \+ '-' \+ BUILD;/);
  assert.match(sw, /k\.startsWith\(PREFIJO_CACHE\) && k !== CACHE/);
  assert.doesNotMatch(sw.replace(/\/\/.*$/gm, ''), /\bVERSION\b/, 'ya no hay número de versión a mano');
});

test('la huella cambia con cualquier archivo desplegable, es estable y no depende de CRLF ni de sw.js', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellar-'));
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  w('index.html', '<html>\n</html>\n'); w('js/core/a.js', 'let a = 1;\n'); w('css/styles.css', 'a{}\n'); w('manifest.webmanifest', '{}\n');
  w('sw.js', "const BUILD = 'x';\n");
  const h1 = huella(dir).build;
  assert.equal(huella(dir).build, h1, 'estable');
  w('sw.js', "const BUILD = 'otro';\n// y más\n");
  assert.equal(huella(dir).build, h1, 'sw.js no entra en su propia huella');
  w('index.html', '<html>\r\n</html>\r\n');
  assert.equal(huella(dir).build, h1, 'CRLF y LF dan lo mismo');
  w('js/core/a.js', 'let a = 2;\n');
  assert.notEqual(huella(dir).build, h1, 'un cambio en js/ cambia la huella');
  const h2 = huella(dir).build;
  w('js/modules/nuevo.js', '\n');
  assert.notEqual(huella(dir).build, h2, 'un archivo nuevo también');
  w('docs/CHANGELOG.md', 'nada\n'); w('tests/x.test.js', 'nada\n');
  const h3 = huella(dir).build;
  w('docs/CHANGELOG.md', 'otra cosa\n');
  assert.equal(huella(dir).build, h3, 'docs/ y tests/ no se despliegan: no cuentan');
  fs.rmSync(dir, { recursive: true });
});

test('el script sella solo la línea BUILD; con --check falla (código 1) si está vieja y no toca nada', () => {
  const { spawnSync } = require('node:child_process');
  const script = path.join(RAIZ, 'scripts', 'sellar-sw.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellar-'));
  fs.mkdirSync(path.join(dir, 'js'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), 'x'); fs.writeFileSync(path.join(dir, 'js', 'a.js'), 'a');
  const original = "const VERSION = 'v1';\nconst BUILD = 'sin-sellar';\nconst otra = 2;\n";
  fs.writeFileSync(path.join(dir, 'sw.js'), original);
  const checkbox = spawnSync(process.execPath, [script, '--check', dir], { encoding: 'utf8' });
  assert.equal(checkbox.status, 1, 'vieja → código 1');
  assert.equal(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'), original, '--check no escribe');
  const run = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  const sellado = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
  assert.match(sellado, /^const VERSION = 'v1';\nconst BUILD = '[0-9a-f]{12}'; \/\/ sellado por/);
  assert.ok(sellado.endsWith("\nconst otra = 2;\n"), 'el resto del archivo queda igual');
  assert.equal(spawnSync(process.execPath, [script, '--check', dir], { encoding: 'utf8' }).status, 0, 'recién sellado → al día');
  fs.rmSync(dir, { recursive: true });
});
});
