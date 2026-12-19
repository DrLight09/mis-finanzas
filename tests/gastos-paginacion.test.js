'use strict';
// «Gastos» pinta el historial por tandas: con años de uso, «Todos» eran miles de filas de golpe y la pantalla tardaba segundos en abrir.
// Lo que se limita es lo que se DIBUJA: los totales siguen contando todo el historial, un día no se corta a la mitad y al cambiar de mes la lista
// vuelve a empezar. Corre con:  node --test tests/gastos-paginacion.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const { createFakeDom, createHtmlTag } = require('./support/fake-dom');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('periodo.js'), core('rendimiento.js'), core('split.js'), core('diferencial.js'), core('movimientos.js'), modulo('gastos.js')];

// El `html` simulado del entorno de pruebas deja el resultado escapado (una o dos veces según anide): se normaliza para poder contar filas.
const desescapar = t => { let x = String(t); for (let i = 0; i < 3; i++) x = x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'); return x; };

// n gastos repartidos de 3 por día hacia atrás desde 2026-10-28 (los más viejos son los últimos de la lista).
function entorno(n) {
  const app = loadApp(ARCHIVOS, { permissive: true });
  const dom = createFakeDom(); app.document = dom.document;
  const etiqueta = createHtmlTag(app.escHtml); app.html = etiqueta.html; app.raw = etiqueta.raw;
  const fecha = i => { const d = new Date(Date.UTC(2026, 9, 28)); d.setUTCDate(d.getUTCDate() - Math.floor(i / 3)); return d.toISOString().slice(0, 10); };
  Object.assign(app.S, { libro: [], movimientos: [], cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi' }],
    gastosVar: Array.from({ length: n }, (_, i) => ({ id: 'g' + i, monto: 1000, fecha: fecha(i), cat: 'Otro', desc: 'Gasto ' + i, fuente: 'cuenta:nequi', ts: i })) });
  app.Libro.hidratar(app.S);
  app.mostrarSi = () => {}; app.emptyState = () => '';
  // Ayudantes de otros archivos (cargarlos todos repite nombres globales): aquí basta una fila mínima por gasto.
  app.filaMovimiento = o => etiqueta.raw('<div class="gasto-item">' + o.nombre + '</div>'); // la app real devuelve HTML ya marcado como seguro
  app.botonEliminarFila = () => ''; app._esGastoVarNoReal = () => false;
  return { app, dom, lista: () => desescapar(dom.el('gastosVarList').innerHTML), total: () => String(dom.el('totalGVFilt').textContent) };
}
const filas = html => (html.match(/class="[^"]*gasto-item/g) || []).length;

test('«Todos» con 250 gastos: se dibujan los primeros 100 (completando el día) y un botón dice cuántos faltan', () => {
  const { app, lista } = entorno(250);
  app.renderGastosVar();
  const dibujadas = filas(lista());
  assert.ok(dibujadas >= 100 && dibujadas <= 102, 'primera tanda: ' + dibujadas);
  assert.match(lista(), /Mostrar más \((\d+) restantes\)/);
  const restantes = +lista().match(/Mostrar más \((\d+) restantes\)/)[1];
  assert.equal(dibujadas + restantes, 250, 'lo dibujado más lo que falta es todo el historial');
});

test('el total de arriba cuenta TODO el historial, no solo lo dibujado', () => {
  const { app, total } = entorno(250);
  app.renderGastosVar();
  assert.match(total().replace(/[^\d]/g, ''), /^250000$/, 'total: ' + total());
});

test('«Mostrar más» agrega otra tanda y al llegar al final desaparece el botón', () => {
  const { app, lista } = entorno(250);
  app.renderGastosVar();
  const primera = filas(lista());
  app.mostrarMasGastos();
  assert.ok(filas(lista()) > primera + 90, 'la segunda tanda agrega ~100 filas');
  app.mostrarMasGastos();
  assert.equal(filas(lista()), 250, 'a la tercera ya está todo');
  assert.doesNotMatch(lista(), /Mostrar más/, 'sin nada pendiente no hay botón');
});

test('con pocos gastos no hay botón (nada cambia para quien tiene pocos movimientos)', () => {
  const { app, lista } = entorno(40);
  app.renderGastosVar();
  assert.equal(filas(lista()), 40);
  assert.doesNotMatch(lista(), /Mostrar más/);
});

test('cambiar de mes reinicia la tanda: no se arrastra lo que ya se había abierto en «Todos»', () => {
  const { app, lista } = entorno(250);
  app.renderGastosVar(); app.mostrarMasGastos(); app.mostrarMasGastos();
  assert.equal(filas(lista()), 250);
  app.setMesFiltro('todos');
  assert.ok(filas(lista()) <= 102, 'volvió a la primera tanda: ' + filas(lista()));
});
