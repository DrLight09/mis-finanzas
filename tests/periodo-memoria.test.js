'use strict';
// Periodo.conMemoria (js/core/periodo.js): durante un repintado, el gasto por mes, el umbral de compra grande, los pagos fijos y los
// retiros manuales se calculan una vez en vez de decenas (con 5 años: ~250 ms → ~83 ms en un navegador con la CPU 4× más lenta).
// Lo que se vigila aquí es que NUNCA cambie una cifra ni quede un dato viejo:
//   1. con y sin memoria las cifras son idénticas (en varios estados y para todo lo que depende de ellas);
//   2. lo devuelto es una copia: alterarlo no contamina lo siguiente;
//   3. al terminar (o fallar) conMemoria no queda nada memorizado;
//   4. un dato cambiado dentro del repintado se ve tras invalidarMemoria() o tras save().
const test = require('node:test');
const assert = require('node:assert/strict');
const { cargarApp, generar } = require('./support/datos-sinteticos.js');

const clon = x => JSON.parse(JSON.stringify(x));
function lecturas(ctx) {
  const P = ctx.Periodo, out = {};
  out.porMes = P.gastosPorMes();
  out.porMesSinExtra = P.gastosPorMes(undefined, { sinExtraordinarios: true });
  out.umbral = P.umbralCompraGrande();
  out.pagosFijos = P.pagosFijos();
  out.retiros = P.retirosManuales();
  const meses = Object.keys(out.porMes).sort();
  out.resumenes = meses.slice(-14).map(m => P.resumenDelMes(m));
  out.promedios = meses.slice(-6).map(m => P.gastoPromedioPrevio(m, 3));
  out.categorias = meses.slice(-6).map(m => P.gastoPromedioPorCategoria(m, 3));
  return clon(out);
}

const casos = [
  { desde: '2021-12-12', dias: 1826, semilla: 7 },
  { desde: '2024-03-01', dias: 400, semilla: 11 },
  { desde: '2026-06-01', dias: 70, semilla: 3 },
];

for (const caso of casos) {
  test(`memoria: mismas cifras con y sin memoria (${caso.dias} días desde ${caso.desde})`, () => {
    const ctx = cargarApp(); generar(ctx, caso);
    // con retiros manuales y una compra grande marcada para que esas ramas cuenten
    ctx.S.movimientos.push({ id: 'rm1', tipo: 'salida_manual', clase: 'gasto', monto: 12345, fecha: caso.desde, cuenta: 'nequi', desc: 'cuadre' });
    const mitad = ctx.S.gastosVar[Math.floor(ctx.S.gastosVar.length / 2)].fecha; // una compra grande marcada: así «sin extraordinarios» difiere de «con»
    ctx.S.gastosVar.push({ id: 'gran1', fecha: mitad, monto: 9000000, cat: 'Hogar', desc: 'moto', cuenta: 'nequi', grande: true });
    const sin = lecturas(ctx);
    assert.notDeepEqual(sin.porMes, sin.porMesSinExtra, 'el caso debe distinguir con y sin extraordinarios');
    const con = ctx.Periodo.conMemoria(() => { const a = lecturas(ctx); const b = lecturas(ctx); assert.deepEqual(a, b, 'dos lecturas seguidas dentro de la memoria difieren'); return a; });
    assert.deepEqual(con, sin);
  });
}

test('memoria: lo devuelto es una copia — alterarlo no contamina las lecturas siguientes', () => {
  const ctx = cargarApp(); generar(ctx, casos[1]);
  const P = ctx.Periodo; const esperado = clon(P.gastosPorMes()); const esperadoFijos = clon(P.pagosFijos());
  P.conMemoria(() => {
    const a = P.gastosPorMes(); Object.keys(a).forEach(k => { a[k] = -1; }); delete a[Object.keys(a)[0]];
    const f = P.pagosFijos(); f.reverse(); f.length = 0;
    assert.deepEqual(clon(P.gastosPorMes()), esperado);
    assert.deepEqual(clon(P.pagosFijos()), esperadoFijos);
    const o = P.pagosFijos()[0]; if (o) { o.monto = -5; assert.notEqual(P.pagosFijos()[0].monto, -5); }
  });
});

test('memoria: al terminar conMemoria no queda nada memorizado (un dato nuevo se ve de inmediato)', () => {
  const ctx = cargarApp(); generar(ctx, casos[2]);
  const P = ctx.Periodo; const mes = Object.keys(P.gastosPorMes()).sort().pop();
  P.conMemoria(() => P.gastosPorMes());
  const antes = P.gastosPorMes()[mes];
  ctx.S.gastosVar.push({ id: 'nuevo1', fecha: mes + '-15', monto: 777, cat: 'Hogar', desc: 'x', cuenta: 'nequi' });
  assert.equal(P.gastosPorMes()[mes], antes + 777);
});

test('memoria: si lo que corre dentro lanza un error, la memoria se limpia igual', () => {
  const ctx = cargarApp(); generar(ctx, casos[2]);
  const P = ctx.Periodo; const mes = Object.keys(P.gastosPorMes()).sort().pop();
  assert.throws(() => P.conMemoria(() => { P.gastosPorMes(); throw new Error('falla a mitad de un repintado'); }), /falla a mitad/);
  const antes = P.gastosPorMes()[mes];
  ctx.S.gastosVar.push({ id: 'nuevo2', fecha: mes + '-15', monto: 500, cat: 'Hogar', desc: 'x', cuenta: 'nequi' });
  assert.equal(P.gastosPorMes()[mes], antes + 500);
});

test('memoria: dentro del repintado, invalidarMemoria() hace que un dato cambiado se vea', () => {
  const ctx = cargarApp(); generar(ctx, casos[2]);
  const P = ctx.Periodo; const mes = Object.keys(P.gastosPorMes()).sort().pop();
  P.conMemoria(() => {
    const antes = P.gastosPorMes()[mes];
    ctx.S.gastosVar.push({ id: 'nuevo3', fecha: mes + '-15', monto: 900, cat: 'Hogar', desc: 'x', cuenta: 'nequi' });
    assert.equal(P.gastosPorMes()[mes], antes, 'sin invalidar, dentro del repintado se conserva lo calculado (es lo que ahorra tiempo)');
    P.invalidarMemoria();
    assert.equal(P.gastosPorMes()[mes], antes + 900);
  });
});

test('memoria: save() invalida lo memorizado del repintado en curso', () => {
  const ctx = cargarApp(); generar(ctx, casos[2]);
  const P = ctx.Periodo; const mes = Object.keys(P.gastosPorMes()).sort().pop();
  P.conMemoria(() => {
    const antes = P.gastosPorMes()[mes];
    ctx.S.gastosVar.push({ id: 'nuevo4', fecha: mes + '-15', monto: 321, cat: 'Hogar', desc: 'x', cuenta: 'nequi' });
    ctx.save();
    assert.equal(P.gastosPorMes()[mes], antes + 321);
  });
});

test('memoria: conMemoria anidado comparte la memoria y solo la cierra quien la abrió', () => {
  const ctx = cargarApp(); generar(ctx, casos[2]);
  const P = ctx.Periodo; const mes = Object.keys(P.gastosPorMes()).sort().pop();
  P.conMemoria(() => {
    const antes = P.gastosPorMes()[mes];
    P.conMemoria(() => P.gastosPorMes());
    ctx.S.gastosVar.push({ id: 'nuevo5', fecha: mes + '-15', monto: 111, cat: 'Hogar', desc: 'x', cuenta: 'nequi' });
    assert.equal(P.gastosPorMes()[mes], antes, 'el anidado no cerró la memoria del de afuera');
  });
  assert.equal(P.gastosPorMes()[mes] > 0, true);
});

test('memoria: dos estados distintos no se mezclan (la clave incluye el estado)', () => {
  const ctx = cargarApp(); generar(ctx, casos[2]);
  const P = ctx.Periodo; const otro = clon(ctx.S); otro.gastosVar = [];
  P.conMemoria(() => {
    const deS = P.gastosPorMes(); const deOtro = P.gastosPorMes(otro);
    assert.notDeepEqual(deS, deOtro);
    assert.deepEqual(P.gastosPorMes(), deS);
    assert.deepEqual(P.gastosPorMes(otro), deOtro);
  });
});
