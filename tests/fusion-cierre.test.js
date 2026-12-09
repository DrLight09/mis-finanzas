'use strict';
// Fusión de dos dispositivos con CIERRE DE PERÍODOS (js/core/cierre.js) sobre los datos sintéticos de tests/support/datos-sinteticos.js (≈ 33 meses).
//   · Un dispositivo cierra y otro, atrasado, registra gastos (uno reciente y uno de un mes ya cerrado): al fusionar los saldos son los de la base menos
//     esos gastos, el libro cuadra y `registrosDeMesesCerrados` señala el gasto del mes cerrado (el aviso de Configuración).
//   · Los DOS cierran el mismo corte a la vez: la entrada `cierre-<corte>-<cuenta>` del libro tiene id fijo, así que la fusión deja UNA por cuenta y los
//     saldos no cambian (con ids al azar el saldo se contaba dos veces).
// Corre con:  node --test tests/fusion-cierre.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { cargarApp, generar, HOY } = require('./support/datos-sinteticos');

const RAIZ = path.join(__dirname, '..');
const CORTE = '2024-09';
const opciones = () => ({ hoy: HOY, mesActual: HOY.slice(0, 7), guardar: () => {}, aceptarWrappedSinGuardar: true });
const clon = x => JSON.parse(JSON.stringify(x));
let fusionar, d0, plano, _n = 0;
test.before(async () => {
  ({ fusionarEstados: fusionar } = await import(pathToFileURL(path.join(RAIZ, 'js', 'core', 'fusion.js')).href));
  d0 = cargarApp(); generar(d0, { dias: 1000 }); plano = clon(d0.S);
});
function dispositivo(estado) {
  const app = cargarApp();
  const prefijo = 'c' + (++_n) + '-'; let c = 0; app.uid = () => prefijo + (++c); // ids propios, como dos dispositivos reales (si no, los dos generan los mismos)
  Object.keys(app.S).forEach(k => { delete app.S[k]; });
  Object.assign(app.S, clon(estado));
  app.Libro.hidratar(app.S);
  return app;
}
const cuentasLibro = app => app.S.cuentas.filter(c => c.tipo !== 'ahorro').map(c => c.id);
const saldos = app => JSON.stringify(cuentasLibro(app).map(id => [id, app.getSaldoFuente('cuenta:' + id)]));
const gasto = (app, id, fecha, monto) => {
  app.S.gastosVar.push({ id, desc: 'Gasto', monto, fecha, cat: 'Comida', fuente: 'cuenta:nequi', clase: 'gasto' });
  app.descontarFuente('cuenta:nequi', monto, app.Libro.origen('gastos')(id));
};
const verificar = (M, donde) => {
  assert.equal(M.Libro.verificar(M.S).ok, true, donde + ': el libro no cuadra con los saldos');
  assert.equal(M.Libro.verificarEspejo(M.S).ok, true, donde + ': espejo roto');
};

test('un dispositivo cierra y el otro (atrasado) registra un gasto reciente y uno de un mes cerrado: los saldos son la base menos esos gastos', () => {
  const A = dispositivo(plano), B = dispositivo(plano);
  assert.equal(A.Cierre.ejecutar(CORTE, opciones()).ok, true);
  gasto(B, 'g-nuevo', '2026-11-20', 5000); gasto(B, 'g-viejo', '2024-05-10', 7000);
  const esperado = JSON.parse(saldos(d0)).map(([id, v]) => [id, id === 'nequi' ? v - 12000 : v]);
  for (const [x, y] of [[A, B], [B, A]]) {
    const M = dispositivo(fusionar(plano, clon(x.S), clon(y.S)));
    assert.equal(saldos(M), JSON.stringify(esperado));
    assert.equal(M.S.cierre.corte, CORTE, 'el cierre del otro lado se conserva');
    verificar(M, 'cierre + atrasado');
  }
  assert.deepEqual(A.Cierre.registrosDeMesesCerrados(plano, clon(B.S), CORTE).map(r => r.id), ['g-viejo'], 'el aviso de Configuración señala solo el gasto del mes cerrado');
});

test('los DOS cierran el mismo corte a la vez: una entrada de cierre por cuenta y los saldos no cambian', () => {
  const A = dispositivo(plano), B = dispositivo(plano);
  assert.equal(A.Cierre.ejecutar(CORTE, opciones()).ok, true); assert.equal(B.Cierre.ejecutar(CORTE, opciones()).ok, true);
  for (const [x, y] of [[A, B], [B, A]]) {
    const M = dispositivo(fusionar(plano, clon(x.S), clon(y.S)));
    const cierres = M.S.libro.filter(l => l.tipo === 'cierre');
    assert.equal(new Set(cierres.map(l => l.cuenta)).size, cierres.length, 'una sola entrada de cierre por cuenta');
    assert.equal(saldos(M), saldos(d0), 'el cierre no mueve plata, ni cerrado dos veces');
    verificar(M, 'doble cierre');
  }
});
