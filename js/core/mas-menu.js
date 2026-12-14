// "MÁS MENU": abrir/cerrar el menú de más opciones, navegación desde sus
// items, y wrap de applyModulos para mostrar/ocultar Spotify/Mesada en el
// menú según el estado de esos módulos — extraído de index.html. Depende
// de applyModulos (definido en modulos-activos.js, que carga antes)
// y de showScreen/refresh (llamados en runtime, con guard typeof donde
// corresponde). Ver auditoria-tecnica.md #2/#4.

import { exponerGlobales } from './puente.js';
import { closeSheet, openSheet, showScreen } from './navegacion.js';
import { refresh } from './refresh.js';
import { Ui } from './ui.js';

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
    // Show/hide spotify in Más menu based on module state
    const masSpotify = document.getElementById('mas-spotify');
    const cfgSpotify = document.getElementById('cfg-spotify');
    if(masSpotify && cfgSpotify) {
      masSpotify.style.display = cfgSpotify.checked ? 'flex' : 'none';
    }
    // Show/hide mesada in Más menu based on module state
    const masMesada = document.getElementById('mas-mesada');
    const cfgMesada = document.getElementById('cfg-mesada');
    if(masMesada && cfgMesada) {
      masMesada.style.display = cfgMesada.checked ? 'flex' : 'none';
    }
    // Mismo estado en el menú lateral de PC (js/core/eventos-base.js los navega).
    const lateralSpotify = document.getElementById('lateral-spotify');
    if(lateralSpotify && cfgSpotify) lateralSpotify.hidden = !cfgSpotify.checked;
    const lateralMesada = document.getElementById('lateral-mesada');
    if(lateralMesada && cfgMesada) lateralMesada.hidden = !cfgMesada.checked;
  }, { key: 'mas-menu-modulos' });
  // Initial update
  setTimeout(window.applyModulos, 100);
})();
