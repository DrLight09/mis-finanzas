'use strict';
// DOM falso de la ventana «Mover plata» (js/modules/cuentas.js): cada elemento se crea al pedirlo por id y acepta todo lo que la ventana le hace
// (hidden, classList, setAttribute, innerHTML…). Los campos se llenan DESPUÉS de abrir la ventana, porque abrirla los limpia.
function domMover(app) {
  const cache = {};
  const el = () => ({ value: '', textContent: '', innerHTML: '', checked: false, hidden: false, placeholder: '', selectedIndex: 0, className: '', style: {}, dataset: {},
    focus() {}, addEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
  app.document.getElementById = id => (cache[id] = cache[id] || el());
  return cache;
}
module.exports = { domMover };
