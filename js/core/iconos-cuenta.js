// js/core/iconos-cuenta.js
//
// Catálogo de iconos de cuentas y la caja que los dibuja. Vive en el núcleo (no en cuentas.js, que carga después) porque Inicio pinta
// la lista de cuentas en el primer pintado: así cada cuenta sale con su icono desde el principio, sin mostrar antes sus iniciales.
import { exponerGlobales } from './puente.js';
import { S } from './estado.js';
import { colorLegible } from './cuentas-fuentes.js';
import { html, raw } from './html-tag.js';
import { ENTIDADES } from './catalogo-entidades.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ getIconoData, renderIconoCustom, hexToRgb });

// PRESETS DE CUENTA: las marcas vienen GENERADAS de recursos/logos-fuente/*/marca.json (js/core/catalogo-entidades.js, scripts/logos-componer.js);
// acá solo quedan los 3 genéricos, sin marca. Cada entrada es a la vez el ícono y el PRESET de una cuenta (nombre, color, `producto` y `emisor`
// sugeridos: ver PRODUCTOS_CUENTA en el núcleo). Elegir «Nu» crea una cuenta de ahorro; «Nequi» una billetera; «Efectivo» una de efectivo.
// Un banco nuevo se agrega con una carpeta en recursos/logos-fuente (docs/recursos-logos.md), no acá; «Otra» deja todo libre.
// La cuenta creada COPIA su `logo` y su `emisor`: pintarla y calcular su 4x1000 no necesitan este catálogo.
const GENERICOS = [
  { id:'efectivo', label:'Efectivo', color:'#f0b840', producto:'efectivo', svg:`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/></svg>` },
  { id:'ahorro', label:'Ahorro', color:'#60f0b0', producto:'ahorros', subcuentas:true, svg:`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/></svg>` },
  { id:'otro',     label:'Otra',        color:'#888880', producto:'ahorros', svg:`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20"/><circle cx="7" cy="15" r="1.2" fill="currentColor" stroke="none"/><path d="M12 15h5"/></svg>` },
];
export const ICONOS_CUENTA = [...ENTIDADES, ...GENERICOS];

/** Lo que una cuenta guarda de su apariencia al elegir un preset: el id, su logo (marca/símbolo) y su emisor. */
export function aparienciaDePreset(iconoId){
  const ic=getIconoData(iconoId);
  return {icono:ic.id,...(ic.logo?{logo:ic.logo}:{}),...(ic.emisor?{emisor:ic.emisor}:{})};
}

export function getIconoData(iconoId){
  return ICONOS_CUENTA.find(x=>x.id===iconoId)||ICONOS_CUENTA[ICONOS_CUENTA.length-1];
}

/* `marca/símbolo` → imagen SVG que usa un símbolo del archivo de la marca. Las variables --logo-forma/--logo-fondo/--logo-detalle (CSS) cambian sus colores.
   Cada marca es su propio archivo: el navegador pide solo los de las marcas que se están viendo (y el service worker los guarda al verlos).
   `enSelector`: el logo con su fondo (`cuadro`) desde img/entidades/_selector.svg (UN archivo con todas las marcas), para las listas que muestran el catálogo entero. */
export function logoSvg(id, enSelector=false){
  if(!/^[a-z0-9-]+\/[a-z-]+$/.test(String(id)))return'';
  const [marca,simbolo]=id.split('/');
  const href=enSelector&&simbolo==='cuadro'?`img/entidades/_selector.svg#${marca}`:`img/entidades/${marca}.svg#${simbolo}`;
  return`<svg class="logo-svg" aria-hidden="true" focusable="false"><use href="${href}"></use></svg>`;
}

/* Icono de la biblioteca genérica (img/iconos.svg, UN archivo con todos; ids estables en recursos/iconos/): trazo en currentColor. */
export function glifoSvg(id){
  if(!/^[a-z0-9-]+$/.test(String(id)))return'';
  return`<svg class="logo-svg" aria-hidden="true" focusable="false"><use href="img/iconos.svg#${id}"></use></svg>`;
}

/** Contenido (HTML) del dibujo de un preset del catálogo, para el selector y su vista previa: logo de la marca o el icono genérico. */
export function iconoPresetHtml(ic){
  return ic.logo?logoSvg(ic.logo,true):(ic.svg||'');
}

/** `opciones.catalogo`: la cuenta es una ficha del catálogo (muchas a la vez): usa el archivo único del selector en vez de uno por marca. */
export function renderIconoCustom(c, size=30, opciones={}){
  const icono=getIconoData(c.icono);
  const hex=colorLegible(c.color||icono.color||'#60b0f0');
  const hexRgb=hexToRgb(hex);
  if(c.glifo){
    // Icono de la biblioteca: sobre el color de la cuenta.
    return html`<div class="cuenta-ico-box" style="width:${size}px;height:${size}px;border-radius:${Math.round(size*.28)}px;background:rgba(${hexRgb},.18);color:${hex};">${raw(glifoSvg(c.glifo))}</div>`;
  }
  // El logo lo trae la propia cuenta; el catálogo solo se consulta si falta (cuenta sin `logo`).
  const logo=c.iniciales?null:(c.logo||icono.logo);
  if(logo){
    // Logo de marca (archivo SVG con símbolos; ver scripts/logos-componer.js). Por defecto es el `cuadro`: el logo con el fondo de la marca.
    // El isotipo suelto (variante) toma el color de la cuenta.
    const cuadro=!/\/isotipo$/.test(logo);
    return html`<div class="cuenta-ico-box cuenta-ico-logo${cuadro?' cuenta-ico-logo-cuadro':''}" style="width:${size}px;height:${size}px;border-radius:${Math.round(size*.28)}px;${cuadro?'':`background:rgba(${hexRgb},.18);color:${hex};`}">${raw(logoSvg(logo,!!opciones.catalogo))}</div>`;
  }
  if(icono && icono.id!=='otro' && !c.iniciales){
    return html`<div class="cuenta-ico-box" style="width:${size}px;height:${size}px;border-radius:${Math.round(size*.28)}px;background:rgba(${hexRgb},.18);color:${hex};">${raw(icono.svg)}</div>`;
  }
  // Fallback: iniciales (derivadas de c.nombre, texto libre — antes se interpolaban sin
  // escapar; con solo 2 caracteres el vector real era mínimo, pero html`` lo cierra igual
  // que el resto de free text de este archivo, sin depender de que siga siendo así)
  const iniciales=(c.iniciales||(c.nombre||'?').split(' ').map(w=>w[0]).join('')).toUpperCase().slice(0,2);
  return html`<div class="cuenta-ico-box cuenta-ico-box-ini" style="width:${size}px;height:${size}px;border-radius:${Math.round(size*.28)}px;background:rgba(${hexRgb},.18);font-size:${Math.round(size*.38)}px;color:${hex};">${iniciales}</div>`;
}

export function hexToRgb(hex){
  if(!hex||hex.length<7)return'96,176,240';
  const r=parseInt(hex.slice(1,3),16);
  const g=parseInt(hex.slice(3,5),16);
  const b=parseInt(hex.slice(5,7),16);
  return`${r},${g},${b}`;
}

// Puente global: la constante, ya inicializada.
exponerGlobales({ ICONOS_CUENTA, logoSvg, glifoSvg, iconoPresetHtml, aparienciaDePreset });
