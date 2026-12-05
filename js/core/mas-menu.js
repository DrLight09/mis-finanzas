// "MÁS MENU": abrir/cerrar el menú de más opciones, navegación desde sus
// items, y wrap de applyModulos para mostrar/ocultar Spotify/Mesada en el
// menú según el estado de esos módulos — extraído de index.html. Depende
// de applyModulos (definido en modulos-activos.js, que carga antes)
// y de showScreen/refresh (llamados en runtime, con guard typeof donde
// corresponde). Ver auditoria-tecnica.md #2/#4.

import { exponerGlobales } from './puente.js';
import { showScreen } from './navegacion.js';
import { refresh } from './refresh.js';
import { Ui } from './ui.js';

exponerGlobales({ closeMas });

// Cierra el menú «Más» (lo usan también Alcancía, Tarjetas y Plata comprometida al navegar desde su propia pantalla).
export function closeMas() {
  const masMenu = document.getElementById('mas-menu'), masOverlay = document.getElementById('mas-menu-overlay'), masBtn = document.getElementById('nav-mas-btn');
  if (!masMenu || !masOverlay) return;
  masMenu.style.transform = 'translateY(100%)';
  setTimeout(()=>{ masMenu.style.display='none'; }, 280);
  masOverlay.classList.remove('open');
  if (masBtn) masBtn.classList.remove('active');
}

// ── 1. MÁS MENU ─────────────────────────────────────────────────────────────
(function(){
  const masBtn = document.getElementById('nav-mas-btn');
  const masMenu = document.getElementById('mas-menu');
  const masOverlay = document.getElementById('mas-menu-overlay');

  function openMas() {
    masMenu.style.display = 'block';
    masOverlay.classList.add('open');
    masMenu.style.transform = 'translateY(100%)';
    masMenu.style.transition = 'none';
    requestAnimationFrame(()=>{
      masMenu.style.transition = 'transform .28s cubic-bezier(.4,0,.2,1)';
      masMenu.style.transform = 'translateY(0)';
    });
    // Highlight nav-mas-btn
    masBtn.classList.add('active');
  }

  masBtn && masBtn.addEventListener('click', ()=>{
    if(masMenu.style.display==='block') closeMas(); else openMas();
  });
  masOverlay.addEventListener('click', closeMas);

  // Navigate from Más items
  document.querySelectorAll('.mas-item[data-screen]').forEach(item=>{
    item.addEventListener('click', ()=>{
      const screen = item.getAttribute('data-screen');
      closeMas();
      showScreen(screen);
      refresh();
    });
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
