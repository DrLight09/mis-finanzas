/* ═══════════════════════════════════════════════════════════════
   js/core/sheet-teclado.js — motor de sheets + teclado para celular (v16, ver docs/sheets-teclado.md)

   Un solo modo de teclado, fijado una vez: virtualKeyboard.overlaysContent = true + <meta viewport … interactive-widget=overlays-content>
   (el teclado se dibuja ENCIMA y el layout nunca se achica). Cada .overlay abierto recibe --lift (cuánto sube su sheet, px) y --pad (lo que
   queda tapado, para poder scrollear hasta ahí); el sheet solo se mueve con `translate`. Ver el CSS en css/styles.css («Sheets y teclado»).
   Requisitos del HTML: un .overlay por sheet (clase `open` abierto, `sheet-background` si hay otro encima) que contiene un .sheet; las
   pantallas fuera de sheets viven en .scroll-area dentro de .app (con .bottom-nav).
   En PC (≥ 900 px, igual que css/pc.css) no se activa el modo «teclado encima»: no hay teclado en pantalla y los modales van centrados.
   Depuración: window.SHEET_KB_DEBUG = true (consola) o #sheetdebug en la URL (panel, ver sheet-behavior.js).
   API: focusSheetField(idOEl, {select}), kbVisible(), SheetTeclado.ajustar(±px) (corrige hueco/solape a mano; se guarda en el teléfono).
   ═══════════════════════════════════════════════════════════════ */
import { exponerGlobales } from './puente.js';

// Las funciones se exponen al principio (se hoistean): los módulos lazy y el código «hacia adelante» las llaman por nombre.
exponerGlobales({ focusSheetField, kbVisible, estadoTeclado });

function LOG(m){ if(window.SHEET_KB_DEBUG&&window.console) console.log('[sheet-kb] '+m); }
var MOVIL = !(window.matchMedia && window.matchMedia('(min-width:900px)').matches);
var tecladoVirtual = (MOVIL && navigator.virtualKeyboard) || null;
var _api = { kbVisible: function(){ return false; }, estado: function(){ return {}; }, ajustar: function(){} };

function necesitaTeclado(el){
  if(!el||el.readOnly||el.disabled) return false;
  if(el.tagName==='TEXTAREA') return true;
  if(el.tagName!=='INPUT') return false;
  return !/^(checkbox|radio|range|button|submit|reset|color|file|image|hidden|date|time|datetime-local|month|week)$/i.test(el.type||'text');
}

// Enfocar el campo de un sheet recién abierto (un solo lugar; ningún módulo necesita su setTimeout(…focus, 200)).
//   · con VirtualKeyboard el foco va en el siguiente frame: el teclado y la entrada del sheet arrancan JUNTOS;
//   · sin ella (iOS, Firefox) se espera a que termine la entrada: enfocar con el sheet fuera de pantalla hace que Safari desplace la página;
//   · si ya hay un teclado abierto (pasar de un sheet a otro) el foco pasa en el acto y el teclado NO se cierra ni se vuelve a abrir;
//   · si el campo aún no se muestra (su sheet se está armando) reintenta hasta 8 veces cada 50 ms.
// opts.select: seleccionar el contenido.
export function focusSheetField(target, opts){
  var tries=0;
  function intentar(){
    var el=typeof target==='string'?document.getElementById(target):target;
    if(!el||!el.isConnected) return;
    if(!el.getClientRects().length){ if(++tries<8) setTimeout(intentar,50); return; }
    try{ el.focus({preventScroll:true}); }catch(_){ el.focus(); }
    if(opts&&opts.select&&typeof el.select==='function') el.select();
  }
  if(necesitaTeclado(document.activeElement)) intentar();
  else if(tecladoVirtual) requestAnimationFrame(intentar);
  else setTimeout(intentar,200);
}
export function kbVisible(){ return _api.kbVisible(); }
export function estadoTeclado(){ return _api.estado(); }

// Un campo enfocado dentro de algo que se acaba de ocultar (muchos sheets se abren/cierran con classList directo) se suelta ya: así el
// teclado se cierra junto con el sheet y no cuando el navegador decida limpiar el foco.
function soltarCampoOculto(){
  requestAnimationFrame(function(){
    var a=document.activeElement;
    if(a&&a!==document.body&&a!==document.documentElement&&!a.getClientRects().length&&typeof a.blur==='function'){ try{ a.blur(); }catch(_){} }
  });
}

function iniciarNuevo(){
  var root=document.documentElement;
  var VV=window.visualViewport||null;
  var GAP=12, MARGEN=16, LECT_MS=30, SOLTAR_MS=30, BLOQUEO_MS=800, ESTABLE_MS=750;
  var LIFT_MIN=64;   // v13: subida mínima que vale la pena cuando el sheet no cabe
  var PREDECIR=false;   // v11: apagada. Adelantar el sheet al teclado lo dejaba ~400 ms arriba sin teclado (registro Quetta); ahora el sheet sigue al aviso del teclado
  var kb=0, fuente='', bloqueoHasta=0, tLect=0, tDec=0, tHide=0, tWatch=0, tEst=0, tRe=0, abrioEn=0, predicho=false, sinTecladoHasta=0;
  var ajuste=0; try{ ajuste=parseInt(localStorage.getItem('sheetKb.ajuste')||'0',10)||0; }catch(_){}
  var AP={}; try{ AP=JSON.parse(localStorage.getItem('sheetKb.kbEstable.v2')||'{}'); }catch(_){}
  try{ fuente=localStorage.getItem('sheetKb.fuente')||''; }catch(_){}
  // Alto fijo del overlay: nunca crece cuando la barra del navegador se esconde un instante (Quetta 784->820->784). Solo baja y se reinicia al girar.
  // Instalada (PWA) no hay barra del navegador: `barra` es 0 y no se aprende ni se lee de lo guardado. Antes el valor aprendido en la pestaña del navegador
  // (mismo localStorage) se aplicaba también en la app instalada y le restaba esa altura al ascenso: el teclado tapaba el pie del sheet.
  var instalada=false; try{ instalada=!!(window.matchMedia&&(matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||matchMedia('(display-mode: minimal-ui)').matches))||navigator.standalone===true; }catch(_){}
  var Wref=innerWidth, Hfijo=innerHeight, barra=0; try{ if(!instalada) barra=parseInt(localStorage.getItem('sheetKb.barra')||'0',10)||0; }catch(_){}
  // v14: «teclado que ENCOGE la ventana» (Chrome 156 con meta resizes-content: inner baja 300+ px y VirtualKeyboard avisa h=0). Ese encogimiento NO es la barra del navegador:
  // el alto fijo (Hfijo) y el de .app no deben seguirlo, o el sheet y la barra de abajo se quedan arriba al cerrar el teclado.
  function tecladoEncoge(){ return typeof restH==='number' && (restH-innerHeight)>100; }
  function notaAlto(){
    if(typeof notaReposo==='function'&&typeof restH==='number') notaReposo();
    if(innerWidth!==Wref){ Wref=innerWidth; Hfijo=innerHeight; }
    else if(!tecladoEncoge() && innerHeight<Hfijo) Hfijo=innerHeight;
    fijarOvh(tecladoEncoge()?innerHeight:Hfijo);   // con la ventana encogida, el overlay mide lo que mide la ventana (el sheet queda sobre el teclado)
  }
  // FLIP: cuando el teclado cambia la ventana de golpe (modo resizes-content), el borde inferior del sheet salta de golpe. Se mide dónde estaba (b0) y dónde queda (b1),
  // se coloca el sheet donde estaba con `--flip` (sin transición) y se anima a 0 con la curva normal. El parpadeo de la barra no pasa por aquí: con el teclado cerrado --ovh no lo sigue (ver tecladoEncoge).
  var ovhPrev=Hfijo;
  function fijarOvh(v){
    var grande=Math.abs(v-ovhPrev)>=8; ovhPrev=v;   // cualquier cambio de ventana ≥ 8 px que mueva el sheet (incluido el reajuste 354->320) se anima
    var sh=grande?document.querySelector('.overlay.open:not(.sheet-background) .sheet'):null;
    var b0=sh?sh.getBoundingClientRect().bottom:0;
    root.style.setProperty('--ovh',v+'px');
    if(!sh) return;
    var d=b0-sh.getBoundingClientRect().bottom; if(Math.abs(d)<2) return;
    sh.classList.add('flip-ini'); sh.style.setProperty('--flip',d+'px'); void sh.offsetWidth;
    sh.classList.remove('flip-ini'); sh.style.setProperty('--flip','0px');
  }
  function aprenderBarra(){   // con el teclado abierto la barra queda entre sheet y teclado; al cerrarlo la pantalla crece un instante esa cantidad
    if(instalada) return;
    var d=innerHeight-Hfijo; if(kb>0&&d>=8&&d<=60&&d!==barra){ barra=d; try{ localStorage.setItem('sheetKb.barra',String(d)); }catch(_){} LOG('barra del navegador aprendida='+d+'px'); }
  }
  // Alto estable de .app (la barra de abajo vive al fondo de .app): solo cambia cuando el alto lleva 1 s sin moverse, así el parpadeo 784->820->784 de la barra del navegador no la mueve.
  var tApp=0;
  function fijarApp(){ if(tecladoEncoge()) return; root.style.setProperty('--apph',innerHeight+'px'); }
  function notaApp(){ clearTimeout(tApp); tApp=setTimeout(fijarApp,1000); }
  fijarApp(); window.addEventListener('resize',notaApp); if(window.visualViewport) window.visualViewport.addEventListener('resize',notaApp);
  notaAlto();
  if(tecladoVirtual){ try{ tecladoVirtual.overlaysContent=true; if(tecladoVirtual.overlaysContent) root.classList.add('vk-svh'); }catch(_){} }
  if(!tecladoVirtual&&VV) root.classList.add('kb-src-vv');

  function tipo(){ var el=document.activeElement, im=(el&&el.inputMode)||''; return (im==='decimal'||im==='numeric'||(el&&(el.type==='number'||el.type==='tel')))?'num':'txt'; }
  function clave(){ return (innerWidth>innerHeight?'L':'P')+tipo(); }

  var restW=innerWidth, restH=innerHeight;
  function notaReposo(){ if(innerWidth!==restW){ restW=innerWidth; restH=innerHeight; } else if(innerHeight>restH) restH=innerHeight; }
  function encogido(){ notaReposo(); var d=restH-innerHeight; return d>100?d:0; }
  var ultima='', ultFuente='';
  function entorno(){ return 'screen='+screen.height+' outer='+outerHeight+' inner='+innerHeight+' vv='+(VV?Math.round(VV.height):'-')+' dpr='+devicePixelRatio; }
  // Devuelve cuántos px tapa el teclado dentro del viewport y deja en `ultFuente` quién lo dijo.
  function leerKb(){
    var kbTecladoVirtual=0, kVV=0, raw='';
    if(tecladoVirtual&&tecladoVirtual.overlaysContent){
      var r=tecladoVirtual.boundingRect, h=Math.round((r&&r.height)||0);
      if(h>0){
        var y=(r.y!=null?r.y:r.top); if(y==null||isNaN(y)) y=innerHeight-h;
        kbTecladoVirtual=Math.min(h,Math.max(0,Math.round(innerHeight-y)));
        var e=encogido(); if(e) kbTecladoVirtual=Math.max(0,kbTecladoVirtual-e);
        raw+='VK h='+h+' y='+Math.round(y)+' -> '+kbTecladoVirtual+' ';
      }
    }
    if(VV&&!(VV.scale>1.02)){
      var d=Math.round(innerHeight-VV.height-VV.offsetTop); if(d>80){ kVV=d; raw+='VV '+d+' '; }
    }
    var k=Math.max(kbTecladoVirtual,kVV); ultFuente=k===0?'':(kbTecladoVirtual>=kVV?'vk':'vv');
    if(k>innerHeight*0.6){ raw+='(descartado: absurdo)'; k=0; ultFuente=''; }
    if(raw){ raw+=entorno(); if(raw!==ultima){ ultima=raw; LOG('lectura '+raw); } }
    return k;
  }

  // ── Geometría: lift/pad de cada sheet (1 vez por cambio) ──
  function acomodar(){
    var elementoActivo=document.activeElement, kbEf=Math.max(0,kb-ajuste);
    document.querySelectorAll('.overlay').forEach(function(ov){
      var sh=ov.querySelector('.sheet'); if(!sh) return;
      if(!ov.classList.contains('open')){ ov.style.removeProperty('--lift'); ov.style.removeProperty('--pad'); ov.dataset.pad=0; return; }
      var tieneFoco=necesitaTeclado(elementoActivo)&&ov.contains(elementoActivo);
      if(ov.classList.contains('sheet-background')&&!tieneFoco) return;
      var Hov=ov.clientHeight, exceso=Math.max(0,innerHeight-Hov), barraEf=exceso<8?barra:0;   // exceso: la pantalla es más alta que el overlay (barra del navegador escondida); barraEf: la barra visible queda entre sheet y teclado   // la pantalla es más alta que el overlay (barra del navegador escondida): ese exceso no es teclado
      var k=tieneFoco?Math.max(0,kbEf-barraEf-exceso):0;
      var extra=+ov.dataset.pad||0, H=Hov, top=(fuente==='vv'&&VV)?Math.round(VV.offsetTop):0;
      var natural=sh.scrollHeight-extra;
      var h0=Math.min(natural,H-GAP-top);
      var lift=k?Math.max(0,Math.min(k,Math.floor(H-h0-GAP-top))):0;
      if(lift>0&&lift<k&&lift<=LIFT_MIN) lift=0;   // el sheet no cabe sobre el teclado y solo ganaría unos px: no se mueve (el teclado queda encima y el contenido se desplaza)
      ov.style.setProperty('--lift',lift+'px');
      ov.style.setProperty('--pad',(k-lift)+'px');
      ov.dataset.pad=k-lift;
    });
  }
  function programarEstable(){      // guarda la altura solo si se mantiene 750 ms y sigue siendo la de ahora
    clearTimeout(tEst);
    if(kb<=120) return;
    tEst=setTimeout(function(){
      if(!necesitaTeclado(document.activeElement)||performance.now()<bloqueoHasta) return;
      var r=leerKb(); if(r===kb&&r>120){ AP[clave()]=r; try{ localStorage.setItem('sheetKb.kbEstable.v2',JSON.stringify(AP)); if(ultFuente){ fuente=ultFuente; localStorage.setItem('sheetKb.fuente',fuente); } }catch(_){} LOG('altura estable '+clave()+'='+r+' ('+ultFuente+')'); }
    },ESTABLE_MS);
  }
  function fijarKb(k,porque){
    k=Math.max(0,Math.round(k)); if(k===kb) return;
    LOG('fijarKb '+kb+'->'+k+' ('+porque+')');
    if(kb===0&&k>0) abrioEn=performance.now();
    kb=k; root.style.setProperty('--kb',k+'px'); root.classList.toggle('kb-open',k>0);
    acomodar(); programarEstable();
    if(k>0) requestAnimationFrame(function(){ var a=document.activeElement; if(necesitaTeclado(a)) hacerVisible(a); });
  }

  function hacerVisible(el){
    var sh=el.closest('.sheet');
    if(sh){
      var ov=sh.closest('.overlay'); if(!ov||!ov.classList.contains('open')) return;
      var tapado=+ov.dataset.pad||0;
      var sr=sh.getBoundingClientRect(), er=el.getBoundingClientRect();
      var arriba=er.top-sr.top+sh.scrollTop, abajo=arriba+er.height;
      var vis=sh.clientHeight-tapado, obj=sh.scrollTop;
      if(abajo+MARGEN>obj+vis) obj=abajo+MARGEN-vis;
      if(arriba-MARGEN<obj) obj=arriba-MARGEN;
      obj=Math.max(0,Math.min(obj,sh.scrollHeight-sh.clientHeight));
      if(Math.abs(obj-sh.scrollTop)>2){ LOG('scroll '+Math.round(sh.scrollTop)+'->'+Math.round(obj)); sh.scrollTo({top:obj,behavior:'smooth'}); }
      return;
    }
    var areaScroll=el.closest('.scroll-area');
    if(areaScroll&&kb>0){ var lim=innerHeight-Math.max(0,kb-ajuste-(innerHeight-Hfijo<8?barra:0))-MARGEN, r=el.getBoundingClientRect(); if(r.bottom>lim) areaScroll.scrollBy({top:r.bottom-lim,behavior:'smooth'}); }
  }

  // ── Medidas ──
  function alMedir(){ if(performance.now()<bloqueoHasta) return; clearTimeout(tLect); tLect=setTimeout(aplicar,LECT_MS); }
  // Red de seguridad: además de los avisos del navegador (geometrychange / visualViewport), se vuelve a medir unas veces tras un cambio de foco.
  // Hay teléfonos donde el aviso llega tarde o no llega (el teclado quedaba tapando el sheet, o el hueco quedaba reservado sin teclado).
  var tSondeo=[];
  function sondear(){
    tSondeo.forEach(clearTimeout); tSondeo=[120,300,600,1000,1600].map(function(ms){ return setTimeout(function(){ if(performance.now()>=bloqueoHasta) aplicar(); },ms); });
  }
  function aplicar(){
    if(performance.now()<bloqueoHasta) return;
    if(!necesitaTeclado(document.activeElement)){
      // El teclado se cerró sin que el foco pasara por un campo (p. ej. se tocó un botón del sheet): si ya no tapa nada, se suelta el espacio reservado.
      if(kb>0&&leerKb()===0){ clearTimeout(tDec); fijarKb(0,'teclado cerrado, sin campo enfocado'); }
      return;
    }
    var real=leerKb(), fu=ultFuente;
    if(predicho){                                  // llegó la primera medida tras una predicción
      if(real>0){ predicho=false; clearTimeout(tWatch); if(fu) fuente=fu; if(Math.abs(real-kb)>2) fijarKb(real,'medido (tras predicción)'); }
      return;
    }
    // lectura inflada transitoria: poco más que la altura estable aprendida, en los primeros 700 ms
    var ref=AP[clave()];
    if(real>0&&ref&&real>ref+8&&real<=ref+60&&(kb===0||performance.now()-abrioEn<700)){
      LOG('lectura inflada '+real+' -> uso '+ref+' (re-lectura en 750 ms)');
      real=ref; clearTimeout(tRe); tRe=setTimeout(alMedir,750);
    }
    if(real>kb+2){ clearTimeout(tDec); if(fu) fuente=fu; fijarKb(real,'medido'); }
    else if(real<kb-2){
      clearTimeout(tDec);
      var espera=real===0?120:(kb-real<=80?60:200);
      tDec=setTimeout(function(){
        if(performance.now()<bloqueoHasta||!necesitaTeclado(document.activeElement)) return;
        var r2=leerKb(); if(r2<kb-2){ LOG('bajada confirmada -> '+r2); fijarKb(r2,'bajó'); }
      },espera);
    } else clearTimeout(tDec);
  }
  if(tecladoVirtual) tecladoVirtual.addEventListener('geometrychange',function(){ try{ if(tecladoVirtual.boundingRect.height>0&&fuente!=='vk'){ fuente='vk'; localStorage.setItem('sheetKb.fuente','vk'); } }catch(_){} alMedir(); });
  if(VV){ VV.addEventListener('resize',function(){ aprenderBarra(); notaAlto(); });
  VV.addEventListener('resize',alMedir); VV.addEventListener('scroll',alMedir); }
  window.addEventListener('resize',function(){ aprenderBarra(); notaAlto(); notaReposo(); if(kb>0){ alMedir(); requestAnimationFrame(acomodar); } });

  // ── Foco ──
  document.addEventListener('focusin',function(e){
    var el=e.target; if(!necesitaTeclado(el)) return;
    clearTimeout(tHide); clearTimeout(tDec); bloqueoHasta=0;
    if(kb>0) acomodar();                        // el campo puede ser de OTRO sheet (pasar de «Mover plata» a «Transferir» con el teclado abierto): recalcular aunque kb no cambie
    var ref=AP[clave()];
    if(PREDECIR&&kb===0&&fuente==='vv'&&ref&&performance.now()>sinTecladoHasta){      // navegador que avisa tarde: adelantarse con la altura estable
      predicho=true; fijarKb(ref,'predicción (aviso tardío por visualViewport)');
      clearTimeout(tWatch);
      tWatch=setTimeout(function(){
        if(!predicho) return; predicho=false;
        var r=leerKb();
        if(r>0){ if(Math.abs(r-kb)>2) fijarKb(r,'medido (vigilante)'); }
        else { sinTecladoHasta=performance.now()+30000; fijarKb(0,'no apareció teclado'); }
      },1100);
    } else alMedir();
    sondear();
    requestAnimationFrame(function(){ hacerVisible(el); });
  },true);
  document.addEventListener('focusout',function(e){
    if(!necesitaTeclado(e.target)) return;
    clearTimeout(tHide);
    tHide=setTimeout(function(){
      if(necesitaTeclado(document.activeElement)) return;
      clearTimeout(tLect); clearTimeout(tDec); clearTimeout(tWatch); clearTimeout(tRe); predicho=false;
      bloqueoHasta=performance.now()+BLOQUEO_MS;
      fijarKb(0,'sin foco');
      tSondeo.forEach(clearTimeout);
      setTimeout(function(){ if(!necesitaTeclado(document.activeElement)&&kb>0) fijarKb(0,'reconciliar'); },BLOQUEO_MS+50);
    },SOLTAR_MS);
  },true);
  new MutationObserver(function(rs){
    for(var i=0;i<rs.length;i++){ if(rs[i].target.classList&&rs[i].target.classList.contains('overlay')){ soltarCampoOculto(); acomodar(); return; } }
  }).observe(document.body,{attributes:true,attributeFilter:['class'],subtree:true});

  var ajustar=function(d){
    ajuste=Math.max(-120,Math.min(120,ajuste+d)); try{ localStorage.setItem('sheetKb.ajuste',String(ajuste)); }catch(_){}
    LOG('ajuste hueco='+ajuste); acomodar();
  };
  function estado(){
    var ov=document.querySelector('.overlay.open:not(.sheet-background)');
    var altoTecladoVirtual=0; try{ altoTecladoVirtual=tecladoVirtual?Math.round(tecladoVirtual.boundingRect.height||0):0; }catch(_){}
    return { kb:kb, fuente:fuente||'-', modoTecladoVirtual:!!tecladoVirtual, altoTecladoVirtual:altoTecladoVirtual, inner:innerHeight, ovh:Hfijo, barra:barra, ajuste:ajuste,
             lift:ov?ov.style.getPropertyValue('--lift'):'', pad:ov?ov.style.getPropertyValue('--pad'):'', aprendido:JSON.stringify(AP) };
  }
  _api={ kbVisible:function(){ return kb>0&&necesitaTeclado(document.activeElement); }, estado:estado, ajustar:ajustar };
  var SheetTeclado={ ajustar:ajustar, kbVisible:_api.kbVisible, version:'v16' };
  exponerGlobales({ SheetTeclado });
  if(window.SHEET_KB_DEBUG) LOG('entorno '+entorno()+' fuente-previa='+(fuente||'-')+' AP='+JSON.stringify(AP));   // sin el `if`, entorno() leía innerHeight justo tras escribir en <html>: un recálculo completo de estilos y layout en cada arranque solo para un mensaje de depuración
}

function arrancar(){ if(window.__sheetKbIniciado) return; window.__sheetKbIniciado=true; iniciarNuevo(); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',arrancar); else arrancar();
