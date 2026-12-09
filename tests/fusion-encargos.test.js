'use strict';
// Fusión de dos dispositivos con ENCARGOS reales (los escenarios de tests/support/escenarios-encargos.js, que dejan en el estado lo mismo que la pantalla) y
// su eliminación con la función real `deleteMovimientoEncargo`. Los dos parten del mismo estado, trabajan por separado y se fusionan con `fusionarEstados`.
// Se comprueba que, con el estado fusionado cargado en una app nueva:
//   · los saldos de las cuentas son los de un modelo independiente (partida + lo que sigue vivo), sin plata devuelta dos veces ni perdida;
//   · el libro cuadra (Libro.verificar) y ninguna pata queda sin su registro (verificarEspejo);
//   · la deuda de la tarjeta y su historial acompañan al movimiento del encargo;
//   · el resultado no depende de qué lado es el local.
// Caso clave: los DOS dispositivos eliminan el MISMO movimiento: cada uno anota su reversión; fusion.js deja una sola.
// Corre con:  node --test tests/fusion-encargos.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { loadApp } = require('./support/load-app');
const { ARCHIVOS, cargar, ESCENARIOS } = require('./support/escenarios-encargos');

const RAIZ = path.join(__dirname, '..');
const clon = x => JSON.parse(JSON.stringify(x));
const dormir = ms => new Promise(r => setTimeout(r, ms));
const saldos = app => JSON.stringify(app.S.cuentas.map(c => [c.id, app.getSaldoFuente('cuenta:' + c.id)]));
const NOMBRES = Object.keys(ESCENARIOS);
const TARJETA = NOMBRES[1], TRASPASO = NOMBRES[0], MIA2 = NOMBRES[5];
let _n = 0, fusionar;
test.before(async () => { ({ fusionarEstados: fusionar } = await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'fusion.js')).href)); });

// Un dispositivo: una app con `plano` como estado, con ids propios (como dos dispositivos reales, que no coinciden).
function dispositivo(plano) {
  const app = loadApp(ARCHIVOS, { permissive: true });
  const prefijo = 'e' + (++_n) + '-'; let c = 0; app.uid = () => prefijo + (++c);
  Object.keys(app.S).forEach(k => { delete app.S[k]; });
  Object.assign(app.S, clon(plano));
  app.Libro.hidratar(app.S);
  app.dialogo = async () => true; app.confirmarEliminar = async () => true; app.avisarMovimientoBloqueado = async () => {};
  return app;
}
const verificar = (M, donde) => {
  assert.equal(M.Libro.verificar(M.S).ok, true, donde + ': el libro no cuadra con los saldos');
  const espejo = M.Libro.verificarEspejo(M.S);
  assert.equal(espejo.ok, true, donde + ': espejo roto ' + JSON.stringify(espejo.huerfanas.slice(0, 2)));
};
const vivos = app => JSON.stringify(app.S.encargos.flatMap(e => e.movimientos.map(m => m.id)).sort());

for (const nombre of NOMBRES) {
  test('Encargos — los DOS dispositivos eliminan el MISMO movimiento («' + nombre.slice(0, 60) + '»): todo vuelve a la partida, una sola vez', async () => {
    const d0 = cargar(); const partida = saldos(d0), deudaAntes = d0.S.tarjetasCredito[0].deuda;
    const id = ESCENARIOS[nombre](d0); const plano = clon(d0.S);
    await dormir(4);
    const A = dispositivo(plano), B = dispositivo(plano);
    await A.deleteMovimientoEncargo('e1', id); await dormir(4); await B.deleteMovimientoEncargo('e1', id);
    for (const [x, y] of [[A, B], [B, A]]) {
      const M = dispositivo(fusionar(plano, clon(x.S), clon(y.S)));
      assert.equal(vivos(M), '[]', 'el movimiento y su espejo se eliminaron');
      assert.equal(saldos(M), partida, 'la plata vuelve una sola vez');
      assert.equal(M.S.tarjetasCredito[0].deuda, deudaAntes, 'la deuda de la tarjeta vuelve a la de antes');
      verificar(M, nombre);
    }
  });
}

test('Encargos — un dispositivo elimina una compra con tarjeta y el otro registra otro movimiento: queda solo el nuevo, con su plata', async () => {
  const d0 = cargar(); const partida = JSON.parse(saldos(d0));
  const idTc = ESCENARIOS[TARJETA](d0); const plano = clon(d0.S);
  await dormir(4);
  const A = dispositivo(plano), B = dispositivo(plano);
  await A.deleteMovimientoEncargo('e1', idTc); await dormir(4);
  const idMia = ESCENARIOS[MIA2](B);
  const referencia = dispositivo(plano); const antesB = JSON.parse(saldos(B));
  for (const [x, y] of [[A, B], [B, A]]) {
    const M = dispositivo(fusionar(plano, clon(x.S), clon(y.S)));
    assert.equal(vivos(M), JSON.stringify([idMia]), 'solo queda lo nuevo de B');
    // La compra con tarjeta se deshizo del todo (partida) y lo de B es su efecto sobre la partida con la compra ya eliminada.
    const conCompra = JSON.parse(saldos(referencia)), delta = JSON.parse(saldos(M)).map(([id, v], i) => [id, v - partida[i][1]]);
    const deltaB = antesB.map(([id, v], i) => [id, v - conCompra[i][1]]);
    assert.deepEqual(delta, deltaB, 'el efecto neto es solo el de lo que registró B');
    verificar(M, 'eliminar compra y registrar otro');
  }
});

test('Encargos — cada dispositivo registra un movimiento distinto a la vez: se conservan los dos y el libro cuadra', async () => {
  const d0 = cargar(); const plano = clon(d0.S);
  await dormir(4);
  const A = dispositivo(plano), B = dispositivo(plano);
  const idA = ESCENARIOS[TRASPASO](A); await dormir(4); const idB = ESCENARIOS[MIA2](B);
  const M = dispositivo(fusionar(plano, clon(A.S), clon(B.S)));
  assert.equal(vivos(M), JSON.stringify([idA, idB].sort()));
  verificar(M, 'altas distintas');
  assert.equal(saldos(M), JSON.stringify(JSON.parse(saldos(d0)).map(([id, v]) => [id, v + JSON.parse(saldos(A)).find(x => x[0] === id)[1] - JSON.parse(saldos(d0)).find(x => x[0] === id)[1] + JSON.parse(saldos(B)).find(x => x[0] === id)[1] - JSON.parse(saldos(d0)).find(x => x[0] === id)[1]])), 'saldo = partida + efecto de A + efecto de B');
});
