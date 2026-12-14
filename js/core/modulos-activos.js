// js/core/modulos-activos.js
//
// applyModulos(): refleja S.modulos (Spotify, Mesada, «saldo inicial») en la interfaz: pestaña de Spotify, interruptores de
// Configuración, banners de saldo inicial. Al final emite Ui 'modulos' para que otros módulos (menú Más…) se ajusten.
import { exponerGlobales, exponerVariables } from './puente.js';
import { S } from './estado.js';
import { showScreen } from './navegacion.js';
import { Ui } from './ui.js';
import { SECCIONES, seccionActiva } from './secciones.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ applyModulos });

export function applyModulos(){
  const mod=S.modulos||{mesada:true,spotify:true,corregirSaldo:true};
  // Spotify nav tab
  const navSpotify=document.getElementById('nav-spotify');
  if(navSpotify)navSpotify.style.display=mod.spotify?'':'none';
  const cfgCorregirSaldo=document.getElementById('cfg-corregirSaldo');
  if(cfgCorregirSaldo)cfgCorregirSaldo.checked=(mod.corregirSaldo!==false);
  // Barra de abajo elegida (js/core/apariencia.js).
  document.body?.classList?.toggle('barra-flotante',S.apariencia?.barra==='flotante');
  // Secciones ocultables (js/core/secciones.js): casillas de Configuración, salida si estaba abierta.
  SECCIONES.forEach(({id})=>{
    const visible=seccionActiva(id);
    const casilla=document.getElementById('cfg-'+id);
    if(casilla)casilla.checked=visible;
    if(!visible&&document.getElementById('screen-'+id)?.classList.contains('active'))showScreen('inicio');
  });
  // Mostrar u ocultar banners de saldo inicial completos
  const mostrarBanners=(mod.corregirSaldo!==false);
  const bannerApertura=document.getElementById('banner-apertura-cuenta');
  if(bannerApertura)bannerApertura.style.display=mostrarBanners?'':'none';
  // Ocultar el toggle "Es saldo inicial" en el sheet de agregar dinero
  const agregarDineroAperturaWrap=document.getElementById('agregarDineroAperturaWrap');
  if(agregarDineroAperturaWrap)agregarDineroAperturaWrap.style.display=mostrarBanners?'flex':'none';
  // Ocultar el toggle "Es saldo inicial" en el sheet de Nu (entra plata)
  const nuMovimientoAperturaWrap=document.getElementById('nuMovimientoAperturaWrap');
  if(nuMovimientoAperturaWrap&&!mostrarBanners)nuMovimientoAperturaWrap.style.display='none';
  // Actualizar "Necesita atención" en Inicio para reflejar el nuevo estado de módulos
  // (ej: avisos de Spotify deben aparecer/desaparecer al activar/desactivar el módulo)
  Ui.emitir('modulos'); // ganchos de otros módulos: Inicio repinta «Necesita atención» (js/modules/inicio.js), el menú Más, ...
}
