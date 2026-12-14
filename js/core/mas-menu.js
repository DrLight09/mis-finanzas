// "MÁS MENU": abrir/cerrar el menú de más opciones, navegación desde sus
// items, y ocultar en el menú las secciones apagadas (js/core/secciones.js)
// cuando applyModulos avisa — extraído de index.html. Depende
// de applyModulos (definido en modulos-activos.js, que carga antes)
// y de showScreen/refresh (llamados en runtime, con guard typeof donde
// corresponde). Ver auditoria-tecnica.md #2/#4.

import { exponerGlobales } from './puente.js';
import { closeSheet, openSheet, showScreen } from './navegacion.js';
import { refresh } from './refresh.js';
import { Ui } from './ui.js';
import { SECCIONES, seccionActiva } from './secciones.js';

exponerGlobales({ closeMas });

// «Más opciones» es una hoja como las demás (#sheet-mas): foco, Escape, fondo inerte y gesto de cerrar salen de navegacion.js y
// sheet-behavior.js. closeMas lo usan también Tarjetas y Plata comprometida al navegar desde su propia pantalla.
export function closeMas() {
  const hoja = document.getElementById('sheet-mas');
  if (hoja && hoja.classList.contains('open')) closeSheet('mas');
}

// ── 1. MÁS MENU ─────────────────────────────────────────────────────────────
(function(){
  const masBtn = document.getElementById('nav-mas-btn');
  masBtn && masBtn.addEventListener('click', ()=> openSheet('mas'));
  document.getElementById('nav-mas-abajo')?.addEventListener('click', ()=> openSheet('mas'));

  // Delegado en el documento: este módulo puede cargar antes de que hojas.js inserte la hoja.
  document.addEventListener('click', e => {
    const item = e.target.closest && e.target.closest('.mas-item[data-screen]');
    if (!item) return;
    closeMas();
    showScreen(item.getAttribute('data-screen'));
    refresh();
  });

  // Mostrar/ocultar Spotify y Mesada en el menú Más según los módulos activos (evento 'modulos' de js/core/ui.js, que emite applyModulos()).
  Ui.en('modulos', function(){
    // Menú «Más» y menú lateral de PC (js/core/eventos-base.js lo navega) muestran solo las secciones visibles.
    SECCIONES.forEach(({id}) => {
      const visible = seccionActiva(id);
      const mas = document.getElementById('mas-' + id);
      if (mas) mas.style.display = visible ? 'flex' : 'none';
      const lateral = document.getElementById('lateral-' + id);
      if (lateral) lateral.hidden = !visible;
    });
  }, { key: 'mas-menu-modulos' });
  // Initial update
  setTimeout(window.applyModulos, 100);
})();
