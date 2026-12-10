'use strict';
// «Crear y eliminar deja todo igual», con el libro como juez, para los movimientos de Encargos que mueven plata propia. La creación de estos
// movimientos vive en formularios (lee el DOM), así que el estado que dejan se arma aquí a mano replicando EXACTAMENTE lo que escribe
// `encargos.js` (traspaso: l.2279–2311; «Yo puse la plata»: `_procesarMovimientoEncargoMia`, l.966–1030) y se elimina con la función real
// `deleteMovimientoEncargo`. Se comprueba que:
//   · antes de eliminar, espejo y libro son coherentes y cuadran con los saldos;
//   · después, el estado guardado (sin el libro) y los saldos vuelven exactamente a los de antes, cada pata tiene su reversión (neto 0)
//     y el espejo sigue siendo coherente.
// Corre con:  node --test tests/ida-y-vuelta-encargos.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { cargar, ESCENARIOS } = require('./support/escenarios-encargos');
const clon = x => JSON.parse(JSON.stringify(x));
const saldos = app => JSON.stringify(app.S.cuentas.map(c => [c.id, c.saldo]));
// `save()` anota una foto del patrimonio del día (patrimonioCierres/Historial): es un efecto de guardar, no de lo que se revierte.
const sinLibro = app => { const c = clon(app.S); delete c.libro; delete c.patrimonioCierres; delete c.patrimonioHistorial; return c; };
function netoPorRef(app, desde) {
  const neto = new Map();
  app.S.libro.slice(desde).forEach(l => { const ref = l.origen && l.origen.ref; if (!ref) return; const k = ref + '|' + l.cuenta; neto.set(k, (neto.get(k) || 0) + Math.round(l.monto * 100)); });
  return Array.from(neto.entries()).filter(([, v]) => v !== 0).map(([k, v]) => k + '=' + v / 100);
}

for (const [nombre, armar] of Object.entries(ESCENARIOS)) {
  test('Encargos — ' + nombre + ': eliminar devuelve el estado exacto, el libro neto en 0 y el espejo coherente', async () => {
    const app = cargar();
    const antes = sinLibro(app), saldosAntes = saldos(app), largoLibro = app.S.libro.length;
    const id = armar(app);
    if (!nombre.startsWith('Transferencia entre encargos')) assert.notEqual(saldos(app), saldosAntes, 'el escenario sí movió plata');
    assert.equal(app.Libro.verificar(app.S).ok, true);
    const aplicado = app.Libro.verificarEspejo(app.S);
    assert.equal(aplicado.ok, true, 'tras crear: ' + JSON.stringify(aplicado.huerfanas));
    await app.deleteMovimientoEncargo('e1', id);
    assert.equal(app.S.encargos[0].movimientos.length, 0, 'el movimiento del encargo se eliminó');
    assert.equal(app.S.encargos[1].movimientos.length, 0, 'y el espejo en el otro encargo (si lo hay) también');
    assert.equal(saldos(app), saldosAntes, 'los saldos vuelven a ser los de antes');
    assert.deepEqual(sinLibro(app), antes, 'el estado guardado vuelve exactamente a como estaba');
    assert.equal(JSON.stringify(netoPorRef(app, largoLibro)), '[]', 'cada pata creada tiene su reversión');
    const revertido = app.Libro.verificarEspejo(app.S);
    assert.equal(revertido.ok, true, 'tras eliminar: ' + JSON.stringify(revertido.huerfanas));
    assert.equal(app.Libro.verificar(app.S).ok, true);
  });
}

test('Encargos — eliminar dos veces el mismo movimiento (o uno que no existe) no cambia nada', async () => {
  const app = cargar(), id = Object.values(ESCENARIOS)[0](app);
  assert.equal((await app.deleteMovimientoEncargo('e1', id)).ok, true);
  const despues = sinLibro(app);
  assert.equal((await app.deleteMovimientoEncargo('e1', id)).motivo, 'no-existe');
  assert.equal((await app.deleteMovimientoEncargo('e1', 'no-hay')).motivo, 'no-existe');
  assert.equal((await app.deleteMovimientoEncargo('no-hay', id)).motivo, 'no-existe');
  assert.deepEqual(sinLibro(app), despues);
});
