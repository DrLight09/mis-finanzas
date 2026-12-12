// js/core/arranque-ui.js
//
// Pequeños retoques de arranque de la interfaz:
//   · render de salud financiera, proyección y presupuestos tras cada refresh() y al terminar de cargar los datos;
//   · fade-in de la app cuando se oculta la pantalla de carga;
//   · role/aria-label de la zona principal y de cada pantalla.
import { exponerGlobales, exponerVariables } from './puente.js';
import { Refresh } from './refresh.js';
import { renderHealthScore, renderProyeccion } from '../modules/inicio.js';
import { Ui } from './ui.js';

(function(){
  // Renderizar salud y proyección directamente (sin depender del hook de refresh)
  function _renderMejoras() {
    try { renderHealthScore(); } catch(e){}
    try { renderProyeccion(); } catch(e){}
    Ui.emitir('mejoras-render'); // Análisis (js/modules/analisis.js) repinta Presupuestos
  }

  Refresh.registrar('mejoras-render', _renderMejoras);

  // Llamar directamente cuando Firebase termina de cargar los datos.
  // Necesario porque los módulos type="module" se ejecutan DESPUÉS que los scripts
  // inline, por lo que cuando _initAppUI llama refresh() el hook aún no está instalado.
  window.addEventListener('appDataLoaded', function() {
    setTimeout(_renderMejoras, 300);
  });

  // ── Fade-in de la app ──
  // Animacion fade-in: se aplica cuando _finishFirstLoad oculta el loader.
  // Ya no envolvemos _firebaseLoadData porque ahora usa onSnapshot (no es awaitable).
  (function(){
    const app = document.querySelector('.app');
    const loadingEl = document.getElementById('fb-loading-screen');
    if(app && loadingEl){
      app.style.opacity='0'; app.style.transition='opacity .4s';
      const _obs = new MutationObserver(()=>{
        if(loadingEl.style.display==='none'){ requestAnimationFrame(()=>{ app.style.opacity='1'; }); _obs.disconnect(); }
      });
      _obs.observe(loadingEl,{attributes:true,attributeFilter:['style']});
    }
  })();

  // ── Esqueleto de Inicio mientras llega el servidor ──
  // La pantalla de carga se quita pronto y Inicio se ve con marcadores de posición donde irán los datos.
  // La app queda inerte (sin toques ni foco) hasta que el servidor confirme: nunca se muestran ni se editan datos sin confirmar.
  function mostrarEsqueletoInicio(intentos) {
    const app = document.querySelector('.app');
    const pantalla = document.getElementById('fb-loading-screen');
    if (!app || !pantalla || document.body.classList.contains('cargando-datos')) return;
    // Si los estilos aún no llegan, la app está oculta: se reintenta (máx. ~5 s) y la pantalla de carga sigue ahí.
    if (getComputedStyle(app).display === 'none' && (intentos || 0) < 50) {
      setTimeout(() => mostrarEsqueletoInicio((intentos || 0) + 1), 100);
      return;
    }
    if (window._dataLoaded || window._primerPintadoHecho) return;
    document.body.classList.add('cargando-datos');
    app.setAttribute('inert', '');
    pantalla.style.display = 'none';
  }
  // `mantenerInerte`: la app se muestra con los datos guardados en este dispositivo mientras el servidor confirma. Se ve todo, pero sigue
  // sin aceptar toques (ni, por tanto, cambios que la confirmación después pisaría) y una barra fina arriba avisa que se está sincronizando.
  function terminarEsqueletoInicio(mantenerInerte) {
    document.body.classList.remove('cargando-datos');
    const app = document.querySelector('.app');
    if (!app) return;
    if (mantenerInerte) {
      app.setAttribute('inert', '');
      document.body.classList.add('sincronizando-nube');
    } else {
      liberarAppInerte();
    }
  }
  // El servidor confirmó (o se agotó la espera): la app vuelve a aceptar toques.
  function liberarAppInerte() {
    document.body.classList.remove('sincronizando-nube');
    const app = document.querySelector('.app');
    if (app) app.removeAttribute('inert');
  }
  exponerGlobales({ mostrarEsqueletoInicio, terminarEsqueletoInicio, liberarAppInerte });

  // ── Accesibilidad: role="main" y aria-label de las pantallas ──
  const main = document.getElementById('scrollArea');
  if (main && !main.getAttribute('role')) main.setAttribute('role', 'main');

  // Añadir aria-label a las pantallas
  const screenLabels = {
    'screen-inicio': 'Inicio',
    'screen-cuentas': 'Cuentas',
    'screen-gastos': 'Gastos',
    'screen-prestamos': 'Préstamos',
    'screen-analisis': 'Análisis',
    'screen-config': 'Configuración',
    'screen-historial': 'Actividad reciente',
    'screen-personas': 'Personas',
  };
  Object.entries(screenLabels).forEach(([id, label]) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('aria-label', label);
  });
})();
