'use strict';
// Fusión de dos dispositivos con PERSONAS (js/core/personas-core.js + fusion.js): los casos en que cada lado toca a la misma persona a la vez.
//   · A archiva a una persona en cero y B le presta: al fusionar queda archivada con plata pendiente, y `hidratarEstado` (Personas.reabrirConPendientes) la reabre.
//   · A borra una persona sin relaciones y B le presta/encarga a la vez: la fusión repone a la persona (antes el registro quedaba huérfano, I1).
//   · Límites conocidos que NO se arreglan al fusionar pero SÍ se delatan en la integridad: dos personas con el mismo nombre creadas a la vez (I3) y dos
//     filas «Me deben» de la misma persona creadas a la vez (I4). Se fijan aquí para que un cambio que los arregle (o los empeore) no pase en silencio.
//   · Camino «sin base» (dispositivo nuevo): las altas de los dos lados se unen sin duplicar ids.
//   · Mezcla aleatoria (semillas fijas): crear, archivar, borrar y prestar en cada lado, fusionando en los dos sentidos.
// Corre con:  node --test tests/fusion-personas.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { loadApp } = require('./support/load-app');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f);
const clon = x => JSON.parse(JSON.stringify(x));
const P = (id, nombre, extra) => Object.assign({ id, nombre, color: '#60b0f0', creadoEn: '2026-01-01' }, extra || {});
const prestamo = (id, monto) => ({ id, tipo: 'prestamo', monto, fecha: '2026-10-01' });
let _n = 0;

// Una app con `estado` como S (solo el núcleo: Personas y Deudas). Cada una genera ids propios, como dos dispositivos reales.
function dispositivo(estado) {
  const app = loadApp([core('core-state.js'), core('calc-helpers.js')]);
  const prefijo = 'x' + (++_n) + '-'; let c = 0; app.uid = () => prefijo + (++c);
  Object.keys(app.S).forEach(k => { delete app.S[k]; });
  Object.assign(app.S, clon(estado));
  return app;
}
let fusionar;
test.before(async () => { ({ fusionarEstados: fusionar } = await import(pathToFileURL(core('fusion.js')).href)); });
// Lo que devuelve una app (otro contexto de vm) se compara por JSON: assert.deepEqual falla entre contextos.
const plano = x => JSON.parse(JSON.stringify(x));
const tipos = app => plano(app.Personas.verificar(app.S).map(v => v.tipo).sort());
const total = estado => (estado.deudores || []).reduce((t, d) => t + (d.movimientos || []).reduce((a, m) => a + m.monto, 0), 0);

test('A archiva a Ana en cero y B le presta a la vez: tras fusionar y reabrir, Ana está activa, con su préstamo y sin violaciones', () => {
  const base = { personas: [P('ana', 'Ana')], deudores: [{ id: 'd1', personaId: 'ana', movimientos: [] }] };
  const A = clon(base); A.personas[0].archivada = true;
  const B = clon(base); B.deudores[0].movimientos.push(prestamo('m1', 50000));
  for (const [x, y] of [[A, B], [B, A]]) {
    const M = fusionar(base, x, y);
    assert.equal(M.personas[0].archivada, true, 'la fusión por sí sola deja el archivo');
    const app = dispositivo(M);
    assert.deepEqual(plano(app.Personas.reabrirConPendientes(app.S)), ['ana'], 'hidratarEstado la reabre porque tiene plata pendiente');
    assert.equal(app.S.personas[0].archivada, undefined);
    assert.equal(total(app.S), 50000);
    assert.deepEqual(tipos(app), []);
  }
});

test('A borra una persona sin relaciones y B le presta a la vez: la persona se repone y el préstamo no queda huérfano', () => {
  const base = { personas: [P('ana', 'Ana', { color: '#f06868' })], deudores: [] };
  const A = clon(base); A.personas = [];
  const B = clon(base); B.deudores.push({ id: 'dB', personaId: 'ana', movimientos: [prestamo('z', 3000)] });
  for (const [x, y] of [[A, B], [B, A]]) {
    const M = fusionar(base, x, y);
    assert.deepEqual(M.personas.map(p => [p.id, p.nombre, p.color]), [['ana', 'Ana', '#f06868']]);
    assert.deepEqual(tipos(dispositivo(M)), [], 'sin persona-inexistente');
    assert.equal(total(M), 3000);
  }
});

test('la persona repuesta puede venir de un encargo, de Spotify, de un margen o de la mesada (se recorre todo el estado)', () => {
  const base = { personas: [P('a', 'Ana'), P('b', 'Beto'), P('c', 'Carla')], encargos: [], spotify: { integrantes: [] }, mesadas: {} };
  const A = clon(base); A.personas = [];
  const B = clon(base);
  B.encargos.push({ id: 'e1', personaId: 'a', nota: 'Regalo', saldoInicial: 0, movimientos: [] });
  B.spotify.integrantes.push({ id: 'i1', personaId: 'b' });
  B.mesadas.papa = { personaId: 'c', monto: 1000 };
  const M = fusionar(base, A, B);
  assert.deepEqual(M.personas.map(p => p.id).sort(), ['a', 'b', 'c']);
  assert.deepEqual(tipos(dispositivo(M)).filter(t => t === 'persona-inexistente'), []);
});

test('si A borra a una persona que nadie usa, sigue borrada (no se repone nada de más)', () => {
  const base = { personas: [P('ana', 'Ana'), P('beto', 'Beto')], deudores: [{ id: 'd1', personaId: 'beto', movimientos: [prestamo('m', 10)] }] };
  const A = clon(base); A.personas = A.personas.filter(p => p.id !== 'ana');
  const B = clon(base); B.deudores[0].movimientos.push(prestamo('m2', 20));
  assert.deepEqual(fusionar(base, A, B).personas.map(p => p.id), ['beto']);
});

test('una referencia que ya venía rota en los tres lados no se inventa y la fusión no falla', () => {
  const base = { personas: [], deudores: [{ id: 'd1', personaId: 'fantasma', movimientos: [] }] };
  const M = fusionar(base, clon(base), clon(base));
  assert.deepEqual(M.personas, []);
});

test('A renombra y B archiva a la misma persona: conviven el nombre nuevo y el archivo', () => {
  const base = { personas: [P('ana', 'Ana')] };
  const A = clon(base); A.personas[0].nombre = 'Anita';
  const B = clon(base); B.personas[0].archivada = true;
  const p = fusionar(base, A, B).personas[0];
  assert.equal(p.nombre, 'Anita'); assert.equal(p.archivada, true);
});

test('LÍMITE CONOCIDO: dos «Ana» creadas a la vez (ids distintos) se conservan las dos y la integridad lo delata (I3); renombrar una lo arregla', () => {
  const base = { personas: [], deudores: [] };
  const A = clon(base); A.personas.push(P('a1', 'Ana')); A.deudores.push({ id: 'dA', personaId: 'a1', movimientos: [prestamo('x', 1000)] });
  const B = clon(base); B.personas.push(P('b1', 'ana ')); B.deudores.push({ id: 'dB', personaId: 'b1', movimientos: [prestamo('y', 2000)] });
  const app = dispositivo(fusionar(base, A, B));
  assert.equal(app.S.personas.length, 2);
  assert.equal(total(app.S), 3000, 'no se pierde plata');
  assert.deepEqual(tipos(app), ['nombre-repetido']);
  assert.equal(app.Personas.editar('b1', { nombre: 'Ana B' }).ok, true);
  assert.deepEqual(tipos(app), []);
});

test('LÍMITE CONOCIDO: A restaura a una persona archivada y B crea otra con el mismo nombre: queda un nombre repetido y se delata (I3)', () => {
  const base = { personas: [P('a1', 'Ana', { archivada: true })] };
  const A = clon(base); delete A.personas[0].archivada;
  const B = clon(base); B.personas.push(P('b1', 'Ana'));
  assert.deepEqual(tipos(dispositivo(fusionar(base, A, B))), ['nombre-repetido']);
});

test('LÍMITE CONOCIDO: los dos le prestan a la vez a la misma persona sin fila «Me deben»: quedan dos filas de la persona (I4) y la plata no se pierde', () => {
  const base = { personas: [P('ana', 'Ana')], deudores: [] };
  const A = clon(base); A.deudores.push({ id: 'dA', personaId: 'ana', movimientos: [prestamo('x', 1000)] });
  const B = clon(base); B.deudores.push({ id: 'dB', personaId: 'ana', movimientos: [prestamo('y', 2000)] });
  const app = dispositivo(fusionar(base, A, B));
  assert.equal(total(app.S), 3000);
  assert.deepEqual(tipos(app), ['relacion-repetida']);
});

test('sin base (dispositivo nuevo): las altas de los dos lados se unen y un mismo id no se duplica', () => {
  const A = { personas: [P('ana', 'Ana'), P('p1', 'Pedro')], deudores: [{ id: 'd1', personaId: 'ana', movimientos: [prestamo('m1', 100)] }] };
  const B = { personas: [P('ana', 'Ana'), P('l1', 'Luis')], deudores: [{ id: 'd1', personaId: 'ana', movimientos: [prestamo('m1', 100), prestamo('m2', 50)] }] };
  for (const base of [{}, null, undefined]) {
    const M = fusionar(base, clon(A), clon(B));
    assert.deepEqual(M.personas.map(p => p.id).sort(), ['ana', 'l1', 'p1']);
    assert.deepEqual(M.deudores[0].movimientos.map(m => m.id).sort(), ['m1', 'm2'], 'm1 no se duplica');
    assert.equal(total(M), 150);
  }
});

// ── Mezcla aleatoria ──
// Cada lado, por su cuenta: crea personas (nombres propios de ese lado), archiva en cero, borra las que no tienen relaciones y presta.
// Invariantes de la fusión: ninguna referencia huérfana (I1), ids de personas sin repetir, no se pierde ni se inventa plata, el resultado es el mismo
// en los dos sentidos, y lo único que puede delatar la integridad son los dos límites conocidos de arriba.
function trabajar(app, azar, etiqueta) {
  let nuevas = 0, prestado = 0;
  for (let i = 0; i < 4; i++) {
    const r = azar(), vivas = app.S.personas;
    const elegida = () => vivas[Math.floor(azar() * vivas.length)];
    if (r < 0.25 || !vivas.length) { app.Personas.crear({ nombre: etiqueta + (++nuevas) }); continue; }
    const p = elegida();
    if (r < 0.45) app.Personas.archivar(p.id);
    else if (r < 0.6) app.Personas.eliminar(p.id);
    else {
      const monto = (1 + Math.floor(azar() * 9)) * 100; prestado += monto;
      const fila = app.S.deudores.find(d => d.personaId === p.id) || (app.S.deudores.push({ id: app.uid(), personaId: p.id, movimientos: [] }), app.S.deudores[app.S.deudores.length - 1]);
      fila.movimientos.push(prestamo(app.uid(), monto));
    }
  }
  return prestado;
}
for (const semilla of [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181, 6765, 10946]) {
  test('mezcla aleatoria de personas entre dos dispositivos, semilla ' + semilla, () => {
    let s = semilla; const azar = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const d0 = dispositivo({ personas: [], deudores: [] });
    ['Ana', 'Beto', 'Carla', 'Diego'].forEach(n => d0.Personas.crear({ nombre: n }));
    d0.S.deudores.push({ id: 'd-ana', personaId: d0.S.personas[0].id, movimientos: [prestamo('base1', 700)] });
    const base = clon(d0.S);
    const A = dispositivo(base), B = dispositivo(base);
    const prestadoA = trabajar(A, azar, 'A'), prestadoB = trabajar(B, azar, 'B');
    const M1 = fusionar(base, clon(A.S), clon(B.S)), M2 = fusionar(base, clon(B.S), clon(A.S));
    const donde = 'semilla ' + semilla;
    const app = dispositivo(M1);
    assert.deepEqual(plano(app.Personas.huerfanos(app.S)), [], donde + ': registros apuntando a una persona que no existe');
    const ids = M1.personas.map(p => p.id); assert.equal(new Set(ids).size, ids.length, donde + ': ids de personas repetidos');
    assert.equal(total(M1), 700 + prestadoA + prestadoB, donde + ': la plata prestada no coincide con lo que hizo cada lado');
    assert.deepEqual(tipos(app).filter(t => t !== 'nombre-repetido' && t !== 'relacion-repetida'), [], donde + ': violaciones fuera de los límites conocidos');
    assert.deepEqual([...M1.personas.map(p => p.id)].sort(), [...M2.personas.map(p => p.id)].sort(), donde + ': el conjunto de personas depende de qué lado es el local');
    assert.equal(total(M2), total(M1), donde + ': el total depende de qué lado es el local');
  });
}
