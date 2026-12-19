'use strict';
// Registro único de comprobaciones de integridad (js/core/invariantes.js) y las reglas que cada módulo registra.
const { describe, test, before } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { loadApp } = require('./support/load-app');

const RAIZ = path.join(__dirname, '..');
const vm = require('node:vm');
const inv = ctx => vm.runInContext('Invariantes', ctx); // lo declaran los archivos como `const` de nivel superior: no es propiedad del contexto
const plano = x => JSON.parse(JSON.stringify(x));
let M;
before(async () => { M = await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'invariantes.js')).href + '?t=' + Date.now()); });

describe('Invariantes: el registro', () => {
  test('una regla sin id o sin verificar, o con gravedad inválida, se rechaza', () => {
    assert.throws(() => M.Invariantes.registrar({ verificar: () => [] }));
    assert.throws(() => M.Invariantes.registrar({ id: 'x' }));
    assert.throws(() => M.Invariantes.registrar({ id: 'x', gravedad: 'meh', verificar: () => [] }));
  });
  test('verificar() corre todas, cuenta graves y avisos y normaliza los problemas a { texto }', () => {
    const I = M.Invariantes;
    I.registrar({ id: 't-ok', titulo: 'ok', gravedad: 'grave', verificar: () => [] });
    I.registrar({ id: 't-grave', titulo: 'g', gravedad: 'grave', verificar: () => ['uno', { texto: 'dos', x: 1 }] });
    I.registrar({ id: 't-aviso', titulo: 'a', gravedad: 'aviso', verificar: () => ['tres'] });
    const r = I.verificar({});
    const por = Object.fromEntries(r.resultados.map(x => [x.id, x]));
    assert.equal(por['t-ok'].ok, true);
    assert.deepEqual(por['t-grave'].problemas.map(p => p.texto), ['uno', 'dos']);
    assert.equal(por['t-grave'].problemas[1].x, 1);
    assert.equal(r.ok, false); assert.equal(r.graves, 1); assert.equal(r.avisos, 1);
    assert.match(I.aTexto(r), /GRAVE g\n {2}- uno/);
  });
  test('una regla que lanza error no tumba a las demás: sale como problema suyo', () => {
    const I = M.Invariantes;
    I.registrar({ id: 't-rota', titulo: 'rota', gravedad: 'grave', verificar: () => { throw new Error('boom'); } });
    const r = I.verificar({}).resultados.find(x => x.id === 't-rota');
    assert.equal(r.ok, false); assert.equal(r.fallo, true); assert.match(r.problemas[0].texto, /boom/);
    assert.ok(I.verificar({}).resultados.length > 1);
  });
  test('vigilar() solo corre las marcadas y avisa una sola vez por regla', () => {
    const I = M.Invariantes, avisos = [], viejo = console.warn;
    console.warn = (...a) => avisos.push(a.join(' '));
    try {
      I.registrar({ id: 't-vig', titulo: 'vig', gravedad: 'aviso', vigilar: true, verificar: () => ['mal'] });
      I.registrar({ id: 't-novig', titulo: 'novig', gravedad: 'aviso', verificar: () => ['mal'] });
      I._reiniciarAvisos();
      const a = I.vigilar({}); I.vigilar({});
      assert.ok(a.some(x => x.id === 't-vig')); assert.ok(!a.some(x => x.id === 't-novig'));
      assert.equal(avisos.filter(t => /vig:/.test(t)).length, 1);
    } finally { console.warn = viejo; }
  });
});

describe('Invariantes: las reglas de los módulos, sobre la app real', () => {
  const entorno = estado => {
    const ctx = loadApp([path.join(RAIZ, 'js/core/core-state.js'), path.join(RAIZ, 'js/core/calc-helpers.js')]);
    Object.assign(ctx.S, plano(estado || {}));
    return ctx;
  };
  const problemasDe = (ctx, id) => inv(ctx).verificar(ctx.S).resultados.find(r => r.id === id);

  test('están registradas las reglas de cuentas, personas y clase', () => {
    const ids = inv(entorno()).reglas().map(r => r.id);
    for (const id of ['saldos-libro', 'espejo-libro', 'personas', 'clase']) assert.ok(ids.includes(id), id);
  });
  test('un estado vacío está en orden', () => {
    const c = entorno(), r = inv(c).verificar(c.S);
    assert.equal(r.ok, true, JSON.stringify(r.resultados.filter(x => !x.ok)));
  });
  test('espejo-libro: una pata del libro sin su registro se detecta; con el registro, no', () => {
    const c = entorno({ cuentas: [{ id: 'a', nombre: 'A', producto: 'ahorros', saldo: 0 }], gastosVar: [] });
    c.Libro.registrar('cuenta:a', -5000, { tipo: 'gasto', fecha: '2026-01-01', origen: { modulo: 'gastos', ref: 'g1' } }, c.S);
    const r = problemasDe(c, 'espejo-libro');
    assert.equal(r.ok, false); assert.equal(r.problemas[0].ref, 'g1');
    c.S.gastosVar.push({ id: 'g1', desc: 'x', monto: 5000, fecha: '2026-01-01', clase: 'variable' });
    assert.equal(problemasDe(c, 'espejo-libro').ok, true);
  });
  test('personas: una relación que apunta a una persona inexistente se detecta', () => {
    const c = entorno({ deudores: [{ id: 'd1', personaId: 'nadie', movimientos: [] }] });
    const r = problemasDe(c, 'personas');
    assert.equal(r.ok, false); assert.match(r.problemas[0].texto, /I1/);
  });
  test('clase: un gasto sin clase se avisa (no es grave)', () => {
    const c = entorno({ gastosVar: [{ id: 'g1', desc: 'café', monto: 1000, fecha: '2026-01-01' }] });
    const r = problemasDe(c, 'clase');
    assert.equal(r.ok, false); assert.equal(r.gravedad, 'aviso');
  });
});

describe('Invariantes: save() vigila', () => {
  test('guardar con un gasto sin clase avisa «[integridad]» una vez por sesión', () => {
    const c = loadApp([path.join(RAIZ, 'js/core/core-state.js'), path.join(RAIZ, 'js/core/calc-helpers.js')]);
    Object.assign(c.S, plano({ gastosVar: [{ id: 'g1', desc: 'café', monto: 1000, fecha: '2026-01-01' }] }));
    const avisos = [], viejo = console.warn; console.warn = (...a) => avisos.push(a.join(' '));
    try { inv(c)._reiniciarAvisos(); c.save(); c.save(); } finally { console.warn = viejo; }
    assert.equal(avisos.filter(t => /\[integridad\] Cada movimiento tiene su clase/.test(t)).length, 1, avisos.join('|'));
  });
});

describe('Invariantes: validar-estado registra sus reglas', () => {
  test('estructura (grave) e ids repetidos (aviso)', async () => {
    const M2 = await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'invariantes.js')).href);
    await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'validar-estado.js')).href);
    const r = M2.Invariantes.verificar({ cuentas: [{ id: 'a', saldo: NaN }, { id: 'a', saldo: 1 }] });
    const por = Object.fromEntries(r.resultados.map(x => [x.id, x]));
    assert.equal(por.estructura.ok, false); assert.equal(por.estructura.gravedad, 'grave');
    assert.equal(por['ids-repetidos'].ok, false); assert.equal(por['ids-repetidos'].gravedad, 'aviso');
  });
});
