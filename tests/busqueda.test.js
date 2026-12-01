'use strict';
// buscar(S, texto, deps) — la parte pura del buscador global (js/core/busqueda.js): texto sin tildes, orden por relevancia y fecha,
// búsqueda por monto y por fecha, Alcancía con monto oculto, personas archivadas, y agrupación.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const RAIZ = path.join(__dirname, '..');

globalThis.window = globalThis; // el módulo se registra en `window` (puente global) al cargar
const cargar = () => import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'busqueda.js')).href);
const deps = {
  fmt: n => '$' + n, calcC: c => ({ val: c.saldo || 0 }), cuentas: [], ahorroTotal: () => 0, colorCuenta: () => 'var(--blue)',
  fuenteDeCuenta: id => 'cuenta:' + id, esCuentaAhorro: () => false, esFuenteCuenta: f => String(f || '').startsWith('cuenta:'), fuenteTexto: f => f,
  Personas: { nombre: id => ({ ana: 'Ana María', beto: 'Beto' }[id] || '?'), relaciones: () => [] },
  Deudas: { lista: tipo => (tipo === 'favor' ? [{ id: 'd1', personaId: 'ana', movimientos: [{ nota: 'almuerzo', monto: 20000, fecha: '2026-05-01' }] }] : []) },
  encargoSaldo: () => 0,
};
const mov = (id, desc, fecha, monto, extra) => ({ id, desc, fecha, monto, fuente: 'cuenta:nequi', ...extra });
const estado = extra => ({ personas: [{ id: 'ana', nombre: 'Ana María', alias: 'ani' }, { id: 'beto', nombre: 'Beto', archivada: true }], ...extra });

describe('buscar (pura)', () => {
  test('ignora mayúsculas y tildes en las dos direcciones, y pide mínimo 2 caracteres', async () => {
    const { buscar } = await cargar();
    const S = estado({ movimientos: [mov('1', 'Café con María', '2026-01-01', 5000)] });
    const enMov = t => buscar(S, t, deps).filter(r => r.tipo === 'Movimiento').length;
    assert.equal(enMov('CAFE'), 1);
    assert.equal(enMov('maría'), 1);
    assert.equal(enMov('maria'), 1);
    assert.deepEqual(buscar(S, 'c', deps), []);
  });

  test('lo más reciente va primero (antes salían los más viejos y el tope de 8 los escondía)', async () => {
    const { buscar } = await cargar();
    const movimientos = Array.from({ length: 12 }, (_, i) => mov('m' + i, 'almuerzo ' + i, `2026-0${1 + (i % 9)}-1${i % 9}`, 1000 + i));
    const r = buscar(estado({ movimientos }), 'almuerzo', deps).filter(x => x.tipo === 'Movimiento');
    assert.equal(r.length, 12);
    const fechas = r.map(x => x.fecha);
    assert.deepEqual(fechas, [...fechas].sort().reverse());
  });

  test('la coincidencia exacta y la que empieza igual van antes que la que solo contiene el texto', async () => {
    const { buscar } = await cargar();
    const movimientos = [mov('a', 'cena con pizza', '2026-09-09', 1), mov('b', 'pizza', '2026-01-01', 1), mov('c', 'pizzas nuevas', '2026-05-05', 1)];
    assert.deepEqual(buscar(estado({ movimientos }), 'pizza', deps).map(r => r.desc), ['pizza', 'pizzas nuevas', 'cena con pizza']);
  });

  test('un monto escrito como número (con $ y puntos) encuentra los registros con ese monto exacto', async () => {
    const { buscar } = await cargar();
    const S = estado({ movimientos: [mov('1', 'mercado', '2026-02-02', 50000), mov('2', 'otro', '2026-02-03', 50001)] });
    for (const t of ['50000', '$50.000', '50,000']) assert.deepEqual(buscar(S, t, deps).map(r => r.desc), ['mercado'], t);
    assert.deepEqual(buscar(S, '50', deps), [], 'menos de 3 cifras es texto, no monto');
  });

  test('una fecha parcial (año, año-mes, año-mes-día) encuentra los registros de esa fecha', async () => {
    const { buscar } = await cargar();
    const S = estado({ movimientos: [mov('1', 'uno', '2026-03-15', 1), mov('2', 'dos', '2026-04-01', 1), mov('3', 'tres', '2025-03-15', 1)] });
    assert.deepEqual(buscar(S, '2026-03', deps).map(r => r.desc), ['uno']);
    assert.deepEqual(buscar(S, '2026-03-15', deps).map(r => r.desc), ['uno']);
    assert.equal(buscar(S, '2026', deps).filter(r => r.tipo === 'Movimiento').length, 2);
  });

  test('Alcancía: el monto está oculto y buscarlo NO lo revela (ni en movimientos ni en depósitos desde una cuenta)', async () => {
    const { buscar } = await cargar();
    const S = estado({
      movimientos: [mov('1', 'ahorro quincena', '2026-02-02', 123456, { _esAlcanciaIngreso: true })],
      transferencias: [{ id: 't1', destino: 'alcancia', desc: 'ahorro extra', fecha: '2026-02-03', monto: 654321 }],
    });
    assert.deepEqual(buscar(S, '123456', deps), []);
    assert.deepEqual(buscar(S, '654321', deps), []);
    const r = buscar(S, 'ahorro', deps);
    assert.equal(r.length, 2);
    assert.ok(r.every(x => x.oculto && !/123|654/.test(x.meta)), 'el monto no aparece en el texto');
  });

  test('las personas archivadas no salen; los ingresos fijos sí se encuentran', async () => {
    const { buscar } = await cargar();
    const S = estado({ ingresosFijos: [{ id: 'i', nombre: 'Salario', monto: 3000000 }] });
    assert.deepEqual(buscar(S, 'beto', deps), []);
    assert.deepEqual(buscar(S, 'salario', deps).map(r => r.tipo), ['Ingreso fijo']);
    assert.deepEqual(buscar(S, '3.000.000', deps).map(r => r.tipo), ['Ingreso fijo']);
  });

  test('no falla con datos incompletos y agrupa por tipo', async () => {
    const { buscar, agruparResultados } = await cargar();
    const r = buscar({ personas: [], gastosVar: [{ id: 'g' }, { id: 'g2', desc: 'pan' }], spotify: undefined }, 'pan', deps);
    assert.equal(r.length, 1);
    const g = agruparResultados(buscar(estado({ movimientos: [mov('1', 'ana paga', '2026-01-01', 1)] }), 'ana', deps));
    assert.deepEqual(g.map(x => x.titulo).sort(), ['Movimiento', 'Persona']);
  });
});
