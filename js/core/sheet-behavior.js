// js/core/sheet-behavior.js
//
// Gesto de cierre hacia abajo de un `.sheet`/`.overlay` y del menú «Más», pensado para celular.
// Máquina de estados explícita (reposo → armado → arrastrando → asentando) con:
//   · zona de agarre (handle + franja superior) que controla el gesto desde el primer píxel;
//   · en el cuerpo del sheet, solo si NADA debajo del dedo puede seguir scrolleando hacia arriba (ni el sheet ni una lista interna,
//     como la de "¿De quién es la plata?");
//   · seguimiento 1:1 del dedo, escritura por rAF, velocidad medida sobre ~100 ms, cierre/rebote con duración proporcional al
//     recorrido y fondo (backdrop) que se atenúa sin tocar el sheet.
// Con el teclado abierto el gesto del cuerpo del sheet no arranca (el dedo es para scrollear el formulario); desde el agarre, el arrastre cierra el
// teclado y la hoja sigue al dedo (compensando lo que baja sola con el teclado).
//
// El TECLADO (subir el sheet, mostrar el campo enfocado, focusSheetField) vive en js/core/sheet-teclado.js; ver docs/sheets-teclado.md.
// Depende de closeSheet (navegacion.js) y de kbVisible (sheet-teclado.js). Expone:
//   window._makeSheetSwipeable(overlayEl)  — para overlays inyectados después
//   window.makeSwipeable(panel, closeFn)   — para paneles sueltos (Alcancía)

import { exponerGlobales, exponerVariables } from './puente.js';
import { closeSheet, _sheetFondoInerte } from './navegacion.js';
import { estadoTeclado, kbVisible } from './sheet-teclado.js';

// Gestos disponibles para otros archivos: `Gestos.makeSwipeable(panel, closeFn)` pone el gesto de cierre hacia abajo a un panel suelto (Alcancía).
// Se llena al ejecutarse el archivo (más abajo); quien lo usa lo lee al llamarlo, nunca al cargar.
export const Gestos = {};

(function(){
  'use strict';

  // ── CIERRE POR GESTO ──────────────────────────────────────────────────────
  var FIELD_SELECTOR = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
  var GRAB_ZONE_PX = 56;           // franja superior del sheet que siempre "agarra"
  var START_PX_GRAB = 3;           // movimiento antes de arrancar el arrastre, desde el handle
  var START_PX_BODY = 10;          // ídem, desde el cuerpo del sheet
  var CANCEL_UP_PX = 6;            // movimiento hacia arriba que anula el gesto de cierre
  var CLOSE_FRACTION = 0.33;       // fracción de la altura que alcanza para cerrar...
  var CLOSE_MAX_PX = 170;          // ...con tope absoluto
  var FLICK_VELOCITY = 0.55;       // px/ms
  var FLICK_MIN_DIST = 28;         // px mínimos para que un flick cierre
  var VELOCITY_WINDOW_MS = 100;

  // true si bajo el dedo hay algo que todavía puede scrollear hacia arriba
  // (el propio sheet o cualquier lista interna con scroll): ese gesto es del scroll.
  function canScrollUp(target, panel, scrollEl){
    if(scrollEl.scrollTop > 0) return true;
    for(var el = target; el && el !== panel && el.nodeType === 1; el = el.parentElement){
      if(el.scrollHeight > el.clientHeight + 1 && el.scrollTop > 0){
        var oy = getComputedStyle(el).overflowY;
        if(oy === 'auto' || oy === 'scroll') return true;
      }
    }
    return false;
  }

  function translateYOf(el){
    try{
      var t = getComputedStyle(el).transform;
      if(!t || t === 'none') return 0;
      return new DOMMatrix(t).m42 || 0;
    }catch(_){ return 0; }
  }

  function makeSwipeable(panel, closeFn){
    if(!panel || panel._swipeBound) return;
    panel._swipeBound = true;

    var handle = panel.querySelector('.sheet-handle, .mas-menu-handle');
    var scrollEl = panel.classList.contains('sheet') ? panel : (panel.querySelector('.sheet') || panel);
    // Que llegar al tope/fondo del sheet no "encadene" el scroll ni el rebote
    // hacia la pantalla de atrás.
    scrollEl.style.overscrollBehaviorY = 'contain';

    function getOverlay(){
      return panel.closest('.overlay') || document.getElementById('mas-menu-overlay');
    }

    // Estado del gesto
    var armed = false, dragging = false, settling = false;
    var fromGrab = false, startThreshold = START_PX_BODY;
    var startX = 0, startY = 0, originY = 0;   // originY: desplazamiento con el que empezó (rebote interrumpido)
    var curY = 0, rafId = 0, settleTimer = 0, teHandler = null;
    var samples = [];                          // [{t, y}] para la velocidad
    var overlayEl = null, panelH = 1, kbPull = false;
    var rawY = 0, kbL0 = 0;                    // con teclado: desplazamiento del dedo sin compensar, y cuánto estaba subida la hoja al cerrarse el teclado

    function point(e){
      return e.touches && e.touches.length ? e.touches[0] :
             (e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : e);
    }

    function paint(){
      rafId = 0;
      if(!dragging) return;
      if(kbL0 > 0) curY = posicionConTeclado();
      panel.style.transform = 'translate3d(0,' + curY + 'px,0)';
      if(overlayEl && overlayEl !== panel){
        var k = Math.max(0, 1 - Math.max(0, curY) / (panelH * 0.9));
        overlayEl.style.setProperty('--ov-k', k.toFixed(3));
      }
    }
    // Cuánto está subida ahora la hoja por el teclado (--lift → `translate`, ver sheet-teclado.js).
    function liftActual(){
      try{
        var t = getComputedStyle(panel).translate;
        if(!t || t === 'none') return 0;
        var partes = t.split(/\s+/);
        return Math.max(0, -(parseFloat(partes[1]) || 0));
      }catch(_){ return 0; }
    }
    // Con el teclado, al soltarse el foco la hoja baja SOLA hasta su sitio de reposo (el `translate` del teclado se anima). Para que siga al dedo sin
    // adelantarse, a lo que ha bajado el dedo se le resta lo que la hoja ya bajó por su cuenta: primero acompaña al teclado y luego al dedo.
    function posicionConTeclado(){ return Math.max(0, rawY - Math.max(0, kbL0 - liftActual())); }
    function schedulePaint(){ if(!rafId) rafId = requestAnimationFrame(paint); }

    function clearSettle(){
      clearTimeout(settleTimer); settleTimer = 0;
      if(teHandler){ panel.removeEventListener('transitionend', teHandler); teHandler = null; }
    }
    function resetStyles(){
      if(rafId){ cancelAnimationFrame(rafId); rafId = 0; }
      panel.style.transition = '';
      panel.style.transform = '';
      panel.style.willChange = '';
      if(overlayEl && overlayEl !== panel){
        overlayEl.style.transition = '';
        overlayEl.style.removeProperty('--ov-k');
      }
    }

    function disarm(){
      armed = false;
      detachMouse();
    }

    function onStart(e){
      if(e.touches && e.touches.length > 1){ if(dragging) cancelGesture(); else disarm(); return; }   // multitoque: no es cierre
      if(settling && !panel._swipeRebound) return;                 // cerrando: ignorar
      var p = point(e);
      var rect = panel.getBoundingClientRect();
      var target = e.target;
      var inHandle = !!(handle && handle.contains(target));
      // La franja superior solo es «agarre» si el sheet está arriba del todo: scrolleado,
      // esa franja es contenido y el dedo debe scrollear, no cerrar.
      fromGrab = inHandle || ((p.clientY - rect.top) <= GRAB_ZONE_PX && scrollEl.scrollTop < 8);

      // Un toque sobre un campo es para el campo (cursor, selección), nunca para cerrar.
      if(!inHandle && target && target.closest && target.closest(FIELD_SELECTOR)){ disarm(); return; }
      // Con el teclado abierto el sheet NO se mueve (sheet y teclado se desincronizan):
      // un deslizamiento hacia abajo desde la zona de agarre solo cierra el teclado,
      // y el siguiente cierra el sheet. Desde el cuerpo, el dedo scrollea.
      kbPull = false; kbL0 = 0; rawY = 0;
      if(kbVisible()){
        if(!fromGrab){ disarm(); return; }
        kbPull = true;
      }
      // En el cuerpo: solo si nada debajo del dedo puede scrollear hacia arriba.
      if(!fromGrab && canScrollUp(target, panel, scrollEl)){ disarm(); return; }

      // Interrumpir un rebote en curso y seguir desde donde está.
      originY = 0;
      if(settling){
        clearSettle();
        originY = Math.max(0, translateYOf(panel));
        panel.style.transition = 'none';
        panel.style.transform = 'translate3d(0,' + originY + 'px,0)';
        settling = false; panel._swipeRebound = false;
      }

      armed = true; dragging = false;
      startX = p.clientX; startY = p.clientY;
      startThreshold = fromGrab ? START_PX_GRAB : START_PX_BODY;
      curY = originY;
      samples = [{ t: Date.now(), y: p.clientY }];
      overlayEl = getOverlay();
      panelH = panel.offsetHeight || 1;
    }

    function onMove(e){
      if(!armed) return;
      if(e.touches && e.touches.length > 1){ cancelGesture(); return; }
      var p = point(e);
      var dy = p.clientY - startY;
      var dx = p.clientX - startX;
      var now = Date.now();

      if(kbPull && !dragging){
        // Con el teclado abierto el arrastre empieza cerrándolo; en cuanto baja lo bastante, la hoja pasa a seguir el dedo como siempre.
        if(dy < -CANCEL_UP_PX){ disarm(); return; }
        if(dy <= 14){ if(dy > 1 && e.cancelable) e.preventDefault(); return; }
        var ka = document.activeElement;
        kbL0 = liftActual();
        if(ka && ka !== document.body && typeof ka.blur === 'function') ka.blur();
        if(kbL0 <= 0) kbL0 = 0;
        dragging = true;
        panel.style.transition = 'none';
        panel.style.willChange = 'transform';
        if(overlayEl && overlayEl !== panel) overlayEl.style.transition = 'none';
        startY += 14;                       // sin salto al arrancar
        dy = p.clientY - startY;
      }
      if(kbPull && dragging && kbL0 >= 0){
        rawY = originY + dy;
        curY = kbL0 > 0 ? posicionConTeclado() : Math.max(0, rawY);
        if(e.cancelable) e.preventDefault();
        schedulePaint();
        samples.push({ t: now, y: p.clientY });
        while(samples.length > 2 && now - samples[0].t > VELOCITY_WINDOW_MS) samples.shift();
        return;
      }
      if(!dragging){
        if(dy < -CANCEL_UP_PX){ disarm(); return; }                      // el usuario scrollea hacia arriba
        if(Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > startThreshold){ disarm(); return; }   // gesto horizontal
        if(dy < startThreshold){
          // Desde el handle ya es nuestro: que el navegador no empiece a scrollear.
          if(fromGrab && dy > 1 && e.cancelable) e.preventDefault();
          return;
        }
        // Recomprobar justo antes de arrancar: algo pudo scrollear mientras tanto.
        if(!fromGrab && canScrollUp(e.target, panel, scrollEl)){ disarm(); return; }
        dragging = true;
        panel.style.transition = 'none';
        panel.style.willChange = 'transform';
        if(overlayEl && overlayEl !== panel) overlayEl.style.transition = 'none';
        // Se descuenta el umbral para que el sheet no "salte" al arrancar.
        startY += startThreshold;
        dy = p.clientY - startY;
      }

      // Seguimiento 1:1 hacia abajo. Nunca por encima de su sitio: un desplazamiento
      // negativo deja ver un hueco bajo el sheet.
      curY = Math.max(0, originY + dy);
      if(e.cancelable) e.preventDefault();
      schedulePaint();

      samples.push({ t: now, y: p.clientY });
      while(samples.length > 2 && now - samples[0].t > VELOCITY_WINDOW_MS) samples.shift();
    }

    function velocity(){
      if(samples.length < 2) return 0;
      var a = samples[0], b = samples[samples.length - 1];
      if(Date.now() - b.t > VELOCITY_WINDOW_MS) return 0;   // el dedo se quedó quieto antes de soltar
      var dt = b.t - a.t;
      return dt > 0 ? (b.y - a.y) / dt : 0;
    }

    function cancelGesture(){
      var was = dragging;
      armed = false; dragging = false;
      detachMouse();
      if(was){ if(kbL0 > 0) curY = posicionConTeclado(); settle(false, 0); }
    }

    function onEnd(e){
      if(!armed) return;
      var wasDragging = dragging;
      armed = false; dragging = false;
      detachMouse();
      if(!wasDragging) return;
      var cancelled = e.type === 'touchcancel';   // el sistema interrumpió el gesto: nunca cerrar
      if(kbL0 > 0) curY = posicionConTeclado();
      var v = velocity();
      var limit = Math.min(panelH * CLOSE_FRACTION, CLOSE_MAX_PX);
      var shouldClose = !cancelled && (curY > limit || (curY > FLICK_MIN_DIST && v > FLICK_VELOCITY));
      settle(shouldClose, v);
    }

    // Asentar: cerrar (deslizar fuera) o volver a su sitio. Duración
    // proporcional a lo que falta recorrer y a la velocidad con la que se soltó.
    function settle(close, v){
      settling = true;
      clearSettle();
      // Un cuadro de arrastre aún pendiente se aplicaría DESPUÉS de iniciar la
      // animación y devolvería el sheet a su posición anterior (se veía como
      // «se queda arriba y baja de golpe»).
      if(rafId){ cancelAnimationFrame(rafId); rafId = 0; }
      var done = false;
      var finish = function(){
        if(done) return;
        done = true;
        clearSettle();
        if(close){
          // El sheet se queda fuera de pantalla hasta que closeFn lo oculta, y
          // recién ahí se limpian los estilos: sin parpadeo al volver a abrir.
          try{ closeFn(); }finally{
            resetStyles();
            settling = false; panel._swipeRebound = false;
          }
        } else {
          resetStyles();
          settling = false; panel._swipeRebound = false;
        }
      };
      var onTe = function(ev){ if(ev.target === panel && ev.propertyName === 'transform') finish(); };

      var dur, ease, target;
      if(close){
        target = panelH + 24;
        var remaining = Math.max(40, target - curY);
        dur = Math.round(Math.min(280, Math.max(140, remaining / Math.max(0.9, v) )));
        ease = 'cubic-bezier(.3,.7,.4,1)';
        // Antes de animar la salida: si hay teclado abierto, soltarlo.
        var elementoActivo = document.activeElement;
        if(elementoActivo && panel.contains(elementoActivo) && typeof elementoActivo.blur === 'function') elementoActivo.blur();
      } else {
        target = 0;
        dur = 260;
        ease = 'cubic-bezier(.22,1,.36,1)';
        panel._swipeRebound = true;
      }
      teHandler = onTe;
      panel.addEventListener('transitionend', onTe);
      // Aplicar ya la posición final del dedo (el cuadro pendiente se descartó) y
      // forzar ese estilo antes de activar la transición: arranca desde el dedo.
      panel.style.transition = 'none';
      panel.style.transform = 'translate3d(0,' + curY + 'px,0)';
      void panel.offsetHeight;
      panel.style.transition = 'transform ' + dur + 'ms ' + ease;
      panel.style.transform = 'translate3d(0,' + target + 'px,0)';
      if(overlayEl && overlayEl !== panel){
        overlayEl.style.transition = '--ov-k ' + dur + 'ms linear';
        overlayEl.style.setProperty('--ov-k', close ? '0' : '1');
      }
      settleTimer = setTimeout(finish, dur + 60);   // respaldo si no llega transitionend
    }

    // ── Listeners táctiles ──
    // touchstart pasivo; touchmove NO pasivo para poder impedir el scroll nativo.
    panel.addEventListener('touchstart', onStart, { passive: true });
    panel.addEventListener('touchmove', onMove, { passive: false });
    panel.addEventListener('touchend', onEnd, { passive: true });
    panel.addEventListener('touchcancel', onEnd, { passive: true });

    // ── Ratón (escritorio): solo desde la zona de agarre ──
    var mouseOn = false;
    function onMouseMove(e){ onMove(e); }
    function onMouseUp(e){ onEnd(e); }
    function detachMouse(){
      if(!mouseOn) return;
      mouseOn = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }
    panel.addEventListener('mousedown', function(e){
      if(e.button !== 0) return;
      var rect = panel.getBoundingClientRect();
      var inGrab = (handle && handle.contains(e.target)) || ((e.clientY - rect.top) <= GRAB_ZONE_PX && scrollEl.scrollTop < 8);
      if(!inGrab) return;
      onStart(e);
      if(!armed) return;
      mouseOn = true;
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    });
  }

  // ── Cerrar un overlay por gesto: siempre por closeSheet (mantiene la pila) ─
  function closeOverlayFn(overlay){
    var sheetId = overlay.id && overlay.id.indexOf('sheet-') === 0 ? overlay.id.slice(6) : null;
    return function(){
      if(sheetId) closeSheet(sheetId);
      else overlay.classList.remove('open');
    };
  }

  // Fondo inerte (M-18, navegacion.js): openSheet/closeSheet lo recalculan, y esto cubre las hojas que se abren o cierran con classList sin
  // pasar por ellas (algunas de Personas y Plata comprometida). Un solo observador para todas.
  var vigilaClaseHojas = typeof MutationObserver === 'function' ? new MutationObserver(function(){ _sheetFondoInerte(); }) : null;

  function bindOverlay(overlay){
    if(!overlay || overlay._swipeInited) return;
    if(vigilaClaseHojas && /^sheet-/.test(overlay.id)) vigilaClaseHojas.observe(overlay, { attributes: true, attributeFilter: ['class'] });
    var sheet = overlay.querySelector('.sheet');
    if(!sheet) return;
    overlay._swipeInited = true;
    makeSwipeable(sheet, closeOverlayFn(overlay));
  }

  function bindMasMenu(){
    var masMenu = document.getElementById('mas-menu');
    var masOverlay = document.getElementById('mas-menu-overlay');
    var masBtn = document.getElementById('nav-mas-btn');
    if(!masMenu || masMenu._swipeInited) return;
    masMenu._swipeInited = true;
    makeSwipeable(masMenu, function(){
      masMenu.style.display = 'none';
      if(masOverlay) masOverlay.classList.remove('open');
      if(masBtn) masBtn.classList.remove('active');
    });
  }

  // Se llama tras el parseo completo para capturar también los sheets
  // declarados después de este <script> en el HTML.
  function initAll(){
    document.querySelectorAll('.overlay').forEach(bindOverlay);
    bindMasMenu();
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
  else initAll();
  // Toda hoja que aparezca después (las que inyectan Personas, Plata comprometida, etc.) recibe el gesto sola: no depende de que quien la
  // crea se acuerde de pedirlo. Las hojas son hijas directas de <body>.
  if(typeof MutationObserver === 'function'){
    new MutationObserver(function(cambios){
      cambios.forEach(function(c){
        c.addedNodes.forEach(function(n){ if(n.nodeType === 1 && n.classList && n.classList.contains('overlay')) bindOverlay(n); });
      });
    }).observe(document.body, { childList: true });
  }

  // ── DIAGNÓSTICO (solo con #sheetdebug en la URL) ──────────────────────────
  // Panel diminuto, arriba a la izquierda, para saber QUÉ está corriendo de verdad en el celular (versión cargada, fuente del teclado,
  // medidas en vivo) sin DevTools.   Abrir:  https://…/mis-finanzas/#sheetdebug
  //   modo     vk = el navegador avisa con la VirtualKeyboard API · vv = solo visualViewport · sin VK en PC
  //   kb       alto del teclado que tapa la pantalla; vk h = lo que informa el navegador
  //   lift/pad cuánto sube el sheet abierto y cuánto queda tapado (se scrollea hasta ahí)
  //   barra    alto de la barra del navegador aprendido · ajuste = corrección manual (SheetTeclado.ajustar)
  var BUILD = 'sheets-2026-12-02-v16';
  window.__sheetBuild = BUILD;
  function initDebug(){
    if(document.getElementById('sheet-debug-panel')) return;
    var el = document.createElement('pre');
    el.id = 'sheet-debug-panel';
    el.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483647;margin:0;padding:4px 6px;' +
      'font:10px/1.35 monospace;color:#c8f060;background:rgba(0,0,0,.82);pointer-events:none;' +
      'white-space:pre;max-width:100vw;overflow:hidden;border-bottom-right-radius:6px;';
    (document.body || document.documentElement).appendChild(el);
    var cacheName = '…';
    if(window.caches && caches.keys) caches.keys().then(function(k){ cacheName = k.join(','); render(); });
    function render(){
      var e = estadoTeclado(), a = document.activeElement;
      el.textContent =
        'build ' + BUILD + '\n' +
        'cache ' + cacheName + '\n' +
        'modo: ' + (e.modoTecladoVirtual ? 'vk (overlays-content)' : (window.visualViewport ? 'vv' : 'ninguno')) + '  fuente ' + e.fuente + '\n' +
        'kb ' + e.kb + 'px  (vk h ' + e.altoTecladoVirtual + ')  lift ' + (e.lift || '-') + '  pad ' + (e.pad || '-') + '\n' +
        'innerH ' + e.inner + '  overlayH ' + e.ovh + '  barra ' + e.barra + '  ajuste ' + e.ajuste + '\n' +
        'foco: ' + (a && a.tagName ? a.tagName.toLowerCase() + (a.id ? '#' + a.id : '') : '-') + '  tecladoVisible ' + kbVisible();
    }
    window.addEventListener('resize', render);
    if(window.visualViewport) window.visualViewport.addEventListener('resize', render);
    if(navigator.virtualKeyboard) navigator.virtualKeyboard.addEventListener('geometrychange', render);
    document.addEventListener('focusin', render, true);
    document.addEventListener('focusout', render, true);
    setInterval(render, 400);
    render();
  }
  function maybeDebug(){ if(/sheetdebug/.test(location.hash + location.search)) initDebug(); }
  window.addEventListener('hashchange', maybeDebug);
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', maybeDebug);
  else maybeDebug();

  // Overlays inyectados después del DOMContentLoaded (Personas, Plata
  // comprometida, Alcancía...) piden el gesto con esta función.
  window._makeSheetSwipeable = bindOverlay;
  window.makeSwipeable = makeSwipeable;
  Gestos.makeSwipeable = makeSwipeable;
})();

exponerGlobales({ Gestos });
