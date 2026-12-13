'use strict';
// Prueba aleatoria (semilla fija: si falla, se reproduce) de las reglas de DOMINIO de js/core/fusion.js. Complementa a
// tests/fusion-propiedades.test.js (que cubre libro aditivo, etiquetas y claves naturales) con lo que allí no se toca:
//   · listas con `id`: baja en un lado y registro sin tocar en el otro se borra; baja en uno y editado en el otro se conserva (oráculo
//     escrito aparte de la implementación: se compara cada registro con lo que dice la regla 3);
//   · personas: la que un lado borró mientras el otro le anotó un préstamo se repone (regla 8); la que nadie usa y alguien borró se va;
//   · alcancía: saldo y contador recalculados desde los depósitos ya fusionados (aunque los dos borren el mismo);
//   · reversiones hechas a la vez por los dos dispositivos sobre el mismo suceso: queda una sola;
//   · conmutativa, idempotente y con identidad sobre todo el estado.
// Cada lado solo edita lo suyo (A escribe `x`, B escribe `y`), así no hay choques sobre el mismo valor y el resultado es único.
// Cantidad de casos: 3 000 por defecto; `FUSION_ALEATORIA=20000 node --test tests/fusion-aleatoria-dominio.test.js` para una pasada larga.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const RAIZ = path.join(__dirname, '..');
const CASOS = Number(process.env.FUSION_ALEATORIA) || 3000;

const clon = x => JSON.parse(JSON.stringify(x));
const centavos = n => Math.round(n * 100);

function crearBase() {
  const movimientos = [{ id: 'd1', monto: 5000 }, { id: 'd2', monto: 12000.5 }, { id: 'd3', monto: 800 }];
  return {
    items: [1, 2, 3, 4, 5].map(i => ({ id: 'i' + i, x: 'x' + i, y: 'y' + i })),
    personas: [{ id: 'p1', nombre: 'Ana' }, { id: 'p2', nombre: 'Beto' }, { id: 'p3', nombre: 'Caro' }],
    prestamos: [{ id: 'pr1', personaId: 'p1', monto: 100 }],
    alcancia: { movimientos, saldoRegistrado: movimientos.reduce((t, m) => t + Math.round(m.monto * 100), 0) / 100, depositos: movimientos.length },
    libro: [
      { id: 'l1', cuenta: 'cuenta:nequi', monto: 700, tipo: 'movimiento', fecha: '2026-10-01', origen: { modulo: 'gastos', ref: 'g1' } },
      { id: 'l2', cuenta: 'cuenta:efectivo', monto: -250, tipo: 'movimiento', fecha: '2026-10-02', origen: { modulo: 'gastos', ref: 'g2' } },
    ],
  };
}

const totalAlcancia = movimientos => movimientos.reduce((t, m) => t + centavos(m.monto), 0) / 100;
const pesos = azar => Math.round(azar() * 100000) / 100 + 0.01;
const elegir = (azar, lista) => lista[Math.floor(azar() * lista.length)];

function operar(estado, lado, azar) {
  const pasos = 1 + Math.floor(azar() * 5);
  for (let n = 0; n < pasos; n++) {
    const r = azar();
    if (r < 0.15) estado.items.push({ id: lado + 'i' + Math.floor(azar() * 1e6), x: 'nuevo', y: 'nuevo' });
    else if (r < 0.30 && estado.items.length) elegir(azar, estado.items)[lado === 'a' ? 'x' : 'y'] = lado + Math.floor(azar() * 100);
    else if (r < 0.42 && estado.items.length) estado.items.splice(Math.floor(azar() * estado.items.length), 1);
    else if (r < 0.52) { // borrar una persona, como la app: solo si nada de lo que este lado ve la usa
      const libres = estado.personas.filter(p => !estado.prestamos.some(q => q.personaId === p.id));
      if (libres.length) estado.personas.splice(estado.personas.indexOf(elegir(azar, libres)), 1);
    } else if (r < 0.62 && estado.personas.length) estado.prestamos.push({ id: lado + 'pr' + Math.floor(azar() * 1e6), personaId: elegir(azar, estado.personas).id, monto: pesos(azar) });
    else if (r < 0.74) { // depósito de alcancía: total y contador se actualizan en su sitio
      const monto = pesos(azar), a = estado.alcancia;
      a.movimientos.push({ id: lado + 'd' + Math.floor(azar() * 1e6), monto });
      a.saldoRegistrado = totalAlcancia(a.movimientos); a.depositos = a.movimientos.length;
    } else if (r < 0.84 && estado.alcancia.movimientos.length) {
      const a = estado.alcancia; a.movimientos.splice(Math.floor(azar() * a.movimientos.length), 1);
      a.saldoRegistrado = totalAlcancia(a.movimientos); a.depositos = a.movimientos.length;
    } else { // eliminar un gasto: cada dispositivo anota SU reversión (id propio) del mismo suceso
      const original = elegir(azar, estado.libro.filter(l => l.tipo === 'movimiento'));
      if (original && !estado.libro.some(l => l.tipo === 'reversion' && l.origen.ref === original.origen.ref)) {
        estado.libro.push({ id: lado + 'rev' + Math.floor(azar() * 1e6), cuenta: original.cuenta, monto: -original.monto, tipo: 'reversion', fecha: '2026-11-05', origen: { modulo: original.origen.modulo, ref: original.origen.ref } });
      }
    }
  }
}

// Lo que dice la regla 3 para un registro con `id`, escrito sin mirar fusion.js.
function esperado(id, base, A, B) {
  const b = base.find(e => e.id === id), a = A.find(e => e.id === id), r = B.find(e => e.id === id);
  if (!a && !r) return undefined;
  if (a && r) return b ? { id, x: a.x, y: r.y } : a; // los ids de altas llevan el prefijo del lado: no chocan
  const queda = a || r;
  if (!b) return queda;
  return JSON.stringify(queda) === JSON.stringify(b) ? undefined : queda; // baja del otro lado: se aplica si este no lo tocó
}

function normalizar(x) {
  if (Array.isArray(x)) {
    const hijos = x.map(normalizar);
    if (x.length && x.every(e => e && typeof e === 'object' && !Array.isArray(e) && e.id != null)) return hijos.sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
    return hijos.sort((p, q) => (JSON.stringify(p) < JSON.stringify(q) ? -1 : 1));
  }
  if (x && typeof x === 'object') { const o = {}; Object.keys(x).sort().forEach(k => { o[k] = normalizar(x[k]); }); return o; }
  return x;
}

test(`fusión: reglas de dominio sobre ${CASOS} secuencias aleatorias de dos dispositivos`, async () => {
  const { fusionarEstados: fusionar } = await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'fusion.js')).href);
  let semilla = 20261211;
  const azar = () => (semilla = (semilla * 1664525 + 1013904223) % 4294967296) / 4294967296;

  for (let iter = 0; iter < CASOS; iter++) {
    const base = crearBase(), A = clon(base), B = clon(base);
    operar(A, 'a', azar); operar(B, 'b', azar);
    const ctx = `caso ${iter}`;
    const ab = fusionar(clon(base), clon(A), clon(B)), ba = fusionar(clon(base), clon(B), clon(A));

    assert.deepEqual(normalizar(ab), normalizar(ba), `${ctx}: no es conmutativa`);
    assert.deepEqual(normalizar(fusionar(clon(base), clon(A), clon(A))), normalizar(A), `${ctx}: no es idempotente`);
    assert.deepEqual(normalizar(fusionar(clon(base), clon(A), clon(base))), normalizar(A), `${ctx}: base como remoto debe dar lo local`);

    // Listas con id: cada registro contra el oráculo.
    const ids = new Set([...base.items, ...A.items, ...B.items].map(e => e.id));
    for (const id of ids) {
      const quiere = esperado(id, base.items, A.items, B.items), tiene = ab.items.find(e => e.id === id);
      assert.deepEqual(tiene, quiere, `${ctx}: el registro ${id} no sigue la regla 3`);
    }
    assert.equal(new Set(ab.items.map(e => e.id)).size, ab.items.length, `${ctx}: ids repetidos`);

    // Personas: ninguna referencia queda huérfana; la que nadie usa y alguien borró se va.
    const presentes = new Set(ab.personas.map(p => p.id));
    for (const q of ab.prestamos) assert.ok(presentes.has(q.personaId), `${ctx}: el préstamo ${q.id} apunta a una persona que no está`);
    for (const p of base.personas) {
      const borrada = !A.personas.some(q => q.id === p.id) || !B.personas.some(q => q.id === p.id);
      const usada = ab.prestamos.some(q => q.personaId === p.id);
      assert.equal(presentes.has(p.id), !borrada || usada, `${ctx}: la persona ${p.id} ${borrada && !usada ? 'debía irse' : 'debía quedarse'}`);
    }
    assert.equal(new Set(ab.personas.map(p => p.id)).size, ab.personas.length, `${ctx}: persona repuesta dos veces`);

    // Alcancía: total y contador salen de los depósitos fusionados.
    const dep = ab.alcancia.movimientos;
    assert.equal(centavos(ab.alcancia.saldoRegistrado), dep.reduce((t, m) => t + centavos(m.monto), 0), `${ctx}: saldo de alcancía distinto a la suma de sus depósitos`);
    assert.equal(ab.alcancia.depositos, dep.length, `${ctx}: contador de depósitos incorrecto`);
    assert.equal(new Set(dep.map(m => m.id)).size, dep.length, `${ctx}: depósito repetido`);

    // Reversiones: cada suceso se devuelve UNA vez aunque los dos dispositivos lo hayan eliminado.
    for (const original of base.libro) {
      const revs = ab.libro.filter(l => l.tipo === 'reversion' && l.origen.ref === original.origen.ref);
      const enLado = lado => lado.libro.filter(l => l.tipo === 'reversion' && l.origen.ref === original.origen.ref).length;
      assert.equal(revs.length, Math.max(enLado(A), enLado(B)), `${ctx}: ${original.origen.ref} quedó con ${revs.length} reversiones`);
    }
  }
});

test('fusión aleatoria: la prueba detecta una fusión rota (mutación)', async () => {
  const { fusionarEstados: fusionar } = await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'fusion.js')).href);
  // Una «fusión» que siempre gana el local pierde lo que hizo el otro dispositivo: el oráculo lo tiene que notar.
  const rota = (_b, l) => clon(l);
  const base = crearBase(), A = clon(base), B = clon(base);
  B.items.push({ id: 'bi1', x: 'nuevo', y: 'nuevo' });
  assert.notDeepEqual(rota(base, A, B).items.find(e => e.id === 'bi1'), esperado('bi1', base.items, A.items, B.items));
  assert.deepEqual(fusionar(base, A, B).items.find(e => e.id === 'bi1'), esperado('bi1', base.items, A.items, B.items));
});
