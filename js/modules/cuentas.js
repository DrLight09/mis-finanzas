/* ═══════════════════════════════════════════════════════════════
   js/modules/cuentas.js

   Módulo Cuentas de mis-finanzas: las cuentas con saldo "simples" y todo lo
   que comparten. Cubre:
     · Selector de cuentas (Nequi, Nu, Efectivo, personalizadas) y detalle
       de una cuenta simple (saldo, movimientos, saldo inicial/apertura)
     · Cuentas personalizadas (bancos/apps con ícono y color propios)
     · Historial de una cuenta (getMovimientosCuenta) y su motor de filtros
       (búsqueda, tipo, rango de fechas), usado también por Nu
     · Agregar dinero, retirar dinero, transferir entre cuentas

   Nu (cajitas, tasa EA, CDTs, metas, chequeo rápido y "Agregar/Retirar
   dinero" de una cajita) vive en js/modules/nu.js. Los dos archivos forman
   el grupo lazy 'cuentas' (js/core/lazy-loader.js) y comparten el scope
   global. Regla de dependencia (UN solo sentido): este archivo es la capa
   genérica de cuentas y NO nombra nada de nu.js; Nu se apoya en lo que
   exportamos acá (ver la cabecera de nu.js) y se le presenta a esta capa
   registrándose en CuentaPantallas (js/core/cuentas-fuentes.js). Cada archivo carga solo
   y el orden no importa (lo comprueba tests/cuentas.test.js).

   Ver docs/cuentas.md (objetivo, reglas y modelo de datos) y docs/nu.md.
   El historial de bugs corregidos vive en CHANGELOG.md, no acá.

   Núcleo compartido que este módulo usa pero no define (js/core/): S,
   save(), escHtml(), toast(), dialogo(), fmt(), uid(), hoy(),
   sumarFuente()/descontarFuente()/ajustarSaldoCuenta() (puerta única del
   libro), getFuentes()/fuenteLabel()/getSaldoFuente(), S.cuentas,
   calcPatrimonioTotal(), _saldoEncargosEnCuenta(), FuentesFiltro, y
   abrirDetalleMovimiento()/eliminarMovimiento() (compartidos por toda la app;
   se registran como 'core:…' en movimientos.js).
   ═══════════════════════════════════════════════════════════════ */

import { exponerGlobales, exponerVariables } from '../core/puente.js';
import { CuentaPantallas, Fuente, Libro, Plata, TIPOS_CUENTA, _cuentasArr, _libroPata, cajitasDeCuenta, colorCuenta, colorLegible, cuentasTodas, descontarFuente, esCuentaAhorro, esCuentaFija, esFuenteCuenta, fuenteDeCuenta, fuenteLabel, getCuenta, getCuentaDeFuente, getFuentesSinTC, getSaldoFuente, nombreCuenta, poblarFuente, sumarFuente } from '../core/cuentas-fuentes.js';
import { ICONOS_CUENTA, getIconoData, renderIconoCustom, hexToRgb } from '../core/iconos-cuenta.js';
import { html, raw } from '../core/html-tag.js';
import { ICONO_VACIO_CUENTAS, emptyInline, emptyState, filaMovimiento } from '../core/utilidades-ui.js';
import { Events } from '../core/events.js';
import { S, crearMovimientoApertura, escHtml, fmt, fmtSaldoSelector, hoy, uid } from '../core/estado.js';
import { marcarColorSeleccionado } from '../core/color-picker.js';
import { parseMoney, save } from '../core/persistencia.js';
import { Refresh, refresh } from '../core/refresh.js';
import { _filaSecundariaTieneDueno, registrarDueno } from '../core/movimientos.js';
import { closeSheet, openSheet } from '../core/navegacion.js';
import { avisarNoSePuede, confirmarEliminar, dialogo, toast } from '../core/dialogos.js';
import { ahorroTotal, getCajitaNombre } from '../core/nu-calc.js';
import { Personas } from '../core/personas-core.js';
import { Deudas } from '../core/calc-helpers.js';
import { FuentesFiltro } from '../core/fuentes-filtro.js';
import { Reordenable } from '../core/reordenable.js';
import { Ui } from '../core/ui.js';
import { focusSheetField } from '../core/sheet-teclado.js';
import { renderEncargosEnCuenta } from './encargos.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ _reiniciarPantallasCuenta, abrirCuenta, volverSelector, renderArchivadas, abrirArchivadas, renderDetalleCuenta, _tituloCuentaHtml, _pintarAdministrarCuenta, _accionAdministrarCuenta, _renderDetalleSimple, selColorNuevaCuenta, selIconoNuevaCuenta, selTipoNuevaCuenta, _mostrarTipoNuevaCuenta, alternarAhorroNuevaCuenta, _renderTiposNuevaCuenta, renderIconGrid, abrirNuevaCuenta, abrirOnboarding, crearCuentaDeCatalogo, crearCuenta, _descriptorDeCuenta, _descriptorCuenta, _cuentasSelector, _cuentaSelectorHtml, _activasEnOrden, moverCuenta, ordenarCuentas, _aplicarOrdenArrastre, alternarOrdenCuentas, moverCuentaUI, _cuentaOrdenHtml, renderSelectorCuentas, _encargosConSaldoEn, _fuentesDeCuenta, cuentaSePuedeEliminar, _motivoNoArchivar, archivarCuenta, reactivarCuenta, eliminarCuenta, editarCuenta, _resetSheetNuevaCuenta, _showCuentasPanel, _abrirCuentaPorDefecto, _marcarCuentaActivaEnSelector, getMovimientosCuenta, _getMovimientosFilter, renderMovimientosFiltros, _movimientosOnSearch, _movimientosOnTipo, _movimientosOnFecha, _movimientosLimpiarFechas, _movimientosMas, _movimientosRefresh, _movimientosAplicarFiltro, renderMovimientosCuenta, abrirAgregarDinero, _aperturaToggleUI, registrarEntradaConApertura, registrarSalida, toggleAgregarDineroApertura, confirmarAgregarDinero, openSheet_agregarDineroMenu, actualizarAgregarDineroMenuSaldo, actualizarAgregarDineroMenuPreview, confirmarAgregarDineroMenu, getAperturaMovimiento, renderBannerApertura, abrirRegistrarApertura, abrirEditarApertura, confirmarEditarApertura, abrirRestarDinero, confirmarRestarDinero, _setBtnEstado, _setBtnTransferir, _motivoSinRetiro, actualizarBotonRetirar, actualizarBotonesTransferir, abrirTransferir, _trPodarSelect, _trOrigenCambio, _trDestinoCambio, validarTransferencia, actualizarTransfPreview, confirmarTransferir });

/* ───────────────────────────────────────────────────────────────
   SECCIÓN: Selector de cuentas (Nequi / Nu / Efectivo / personalizada)
   ─────────────────────────────────────────────────────────────── */
/* ---- CUENTAS SELECTOR ---- */
// Fuente de la cuenta abierta en el detalle: 'cuenta:ID' ('' si no hay ninguna). Una sola variable para todas las
// cuentas; la leen el núcleo, navegacion.js, movimientos.js y encargos.js (siempre con guard typeof: este archivo es lazy).
export let cuentaActual = '';

// Abre el detalle de una cuenta. `fuente` es 'cuenta:ID'. Las cuentas de ahorro tienen su propia pantalla (cajitas, tasa, CDTs:
// nu.js la registra en CuentaPantallas.ahorro); todas las demás comparten #cuentas-detalle-simple.
// ── Libro (js/core/cuentas-fuentes.js) ─────────────────────────────────────────────────────────────────────────────────
// _origenLibroCta(ref, rev): cada sumar/descontarFuente deja en el libro { modulo:'cuentas', ref:<id del movimiento o de la transferencia> }. Con rev=true es una reversión (tipo 'reversion', mismo ref que lo que deshace).
export const _origenLibroCta = Libro.origen('cuentas');

// Al cambiar de cuenta o volver al selector, cada cuenta con pantalla propia (Nu) deja en blanco su estado interno.
export function _reiniciarPantallasCuenta() {
  Object.values(CuentaPantallas).forEach(p => { if (p.reiniciar) p.reiniciar(); });
}

export function abrirCuenta(fuente) {
  const d = _descriptorCuenta(fuente);
  if (!d) return; // cuenta ya borrada
  const pantalla = CuentaPantallas[d.tipo]; // clase de cuenta con pantalla propia (ahorro): su archivo la registra
  if (d.pantallaPropia && !pantalla) return;
  cuentaActual = fuente;
  _volverA = d.archivada ? 'archivadas' : 'selector';
  _reiniciarPantallasCuenta();
  _showCuentasPanel(pantalla ? pantalla.panel : 'cuentas-detalle-simple');
  renderDetalleCuenta(fuente);
  document.getElementById('scrollArea').scrollTop = 0;
}
// Desde dónde se abrió el detalle: una cuenta archivada se abre desde la pantalla «Cuentas archivadas» y «volver» regresa allí.
export let _volverA = 'selector';
export function volverSelector() {
  const aArchivadas = _volverA === 'archivadas' && _cuentasSelector({ archivadas: true }).length > 0;
  _volverA = 'selector';
  cuentaActual = '';
  _reiniciarPantallasCuenta();
  if (aArchivadas) { abrirArchivadas(); return; }
  _showCuentasPanel('cuentas-selector');
  _abrirCuentaPorDefecto();
  document.getElementById('scrollArea').scrollTop = 0;
}

// Pantalla aparte con las cuentas archivadas (el selector solo muestra un botón con su cantidad, para no ver siempre lo que ya no se usa).
export function renderArchivadas() {
  const el = document.getElementById('archivadas-lista');
  if (!el) return;
  const arch = _cuentasSelector({ archivadas: true });
  el.innerHTML = arch.length
    ? html`<div class="cuentas-selector-grid">${arch.map(d => _cuentaSelectorHtml({ ...d, archivada: true }))}</div>`
    : emptyState(ICONO_VACIO_CUENTAS,'Sin cuentas archivadas','Las cuentas que dejes de usar y archives aparecerán aquí.');
}
export function abrirArchivadas() {
  _volverA = 'selector';
  cuentaActual = '';
  renderArchivadas();
  _showCuentasPanel('cuentas-archivadas');
  const sa = document.getElementById('scrollArea'); if (sa) sa.scrollTop = 0;
}

export function renderDetalleCuenta(fuente) {
  // Una clase de cuenta con pantalla propia (ahorro) se pinta a sí misma; las demás comparten el detalle simple.
  const d = _descriptorCuenta(fuente);
  if (!d) return;
  const pantalla = CuentaPantallas[d.tipo];
  if (pantalla) pantalla.render();
  else _renderDetalleSimple(fuente);
  actualizarBotonesTransferir(); // "Mover a otra cuenta" solo activo con saldo >= $1,00
}
// Título del header de cualquier detalle de cuenta: ícono + nombre, siempre desde el descriptor.
// Lo usan el detalle simple (Nequi/Efectivo/personalizadas) y el de Nu (nu.js).
export function _tituloCuentaHtml(d) {
  return html`<div class="cuenta-flex-8">${d.iconoHtml(28)}<span>${d.nombre}</span></div>`;
}


// Administración de la cuenta abierta (editar / archivar o reactivar / eliminar): la MISMA para todo tipo de cuenta. `ids` son los
// ids de los botones de cada detalle (el simple y el de ahorro tienen los suyos).
export function _pintarAdministrarCuenta(d, ids) {
  const contenedor = document.getElementById(ids.contenedor);
  if (contenedor) contenedor.style.display = 'flex';
  const btnArch = document.getElementById(ids.archivar);
  if (btnArch) {
    // Archivar solo tiene sentido con historial (o ya archivada, para reactivar): sin movimientos se elimina.
    btnArch.style.display = (d.fija || (!d.archivada && cuentaSePuedeEliminar(d.id))) ? 'none' : '';
    const t = d.archivada ? 'Reactivar cuenta' : 'Archivar cuenta';
    btnArch.title = t; btnArch.setAttribute('aria-label', t);
  }
  const btnDel = document.getElementById(ids.eliminar);
  if (btnDel) btnDel.style.display = cuentaSePuedeEliminar(d.id) ? '' : 'none';
  const banner = document.getElementById(ids.banner);
  if (banner) banner.innerHTML = d.archivada
    ? html`<div class="cuenta-archivada-banner"><span>Cuenta archivada: no aparece al elegir cuentas, pero su historial se conserva.</span><button type="button" class="btn btn-ghost" ${raw(Events.attr('cuentas:reactivarCuenta', d.id))}>Reactivar</button></div>`
    : '';
}
export function _accionAdministrarCuenta(btnId) {
  const d = cuentaActual ? _descriptorCuenta(cuentaActual) : null;
  if (!d) return false;
  if (/^btn-editar-cuenta/.test(btnId)) editarCuenta(d.id);
  else if (/^btn-archivar-cuenta/.test(btnId)) { if (d.archivada) reactivarCuenta(d.id); else archivarCuenta(d.id); }
  else if (/^btn-eliminar-cuenta/.test(btnId)) eliminarCuenta(d.id);
  else return false;
  return true;
}

// Detalle de Nequi, Efectivo y cuentas personalizadas: misma pantalla, el descriptor de la
// cuenta aporta nombre, color, etiqueta y saldo.
export function _renderDetalleSimple(fuente) {
  const d = _descriptorCuenta(fuente);
  if (!d) return;
  const contenedor = document.getElementById('cuentas-detalle-simple');
  contenedor.style.setProperty('--cuenta', d.color);
  contenedor.style.setProperty('--cuenta-rgb', d.rgb);
  document.getElementById('det-cuenta-nombre').innerHTML = _tituloCuentaHtml(d);
  document.getElementById('det-cuenta-label').textContent = d.etiquetaDetalle;
  document.getElementById('det-cuenta-saldo').textContent = fmt(d.saldo());
  actualizarBotonRetirar(document.getElementById('btn-restar-cuenta-det'), fuente);
  // Editar y archivar valen para toda cuenta; eliminar solo si nunca se usó (si ya tiene historia se archiva, no se borra).
  _pintarAdministrarCuenta(d, { contenedor: 'det-cuenta-acciones-custom', archivar: 'btn-archivar-cuenta', eliminar: 'btn-eliminar-cuenta-custom', banner: 'banner-archivada' });
  // Cuenta archivada: no se le mete ni se le saca plata; solo se consulta su historial o se reactiva.
  const acciones = contenedor.querySelector('.cuenta-actions');
  if (acciones) acciones.style.display = d.archivada ? 'none' : '';
  // Banner saldo inicial. El div es único (banner-apertura-cuenta), por eso el elId va explícito:
  // el default de renderBannerApertura armaría un id con el ':' de 'cuenta:ID'.
  renderBannerApertura(fuente, { elId: 'banner-apertura-cuenta' });
  // Encargos en esta cuenta
  if(typeof renderEncargosEnCuenta==='function') renderEncargosEnCuenta('det-cuenta-encargos', fuente);
  // Movimientos. cuentaKey es la clave de los filtros y el valor que abrirDetalleMovimiento() lee de data-cuenta-key: la propia fuente.
  renderMovimientosCuenta('det-cuenta-movs', getMovimientosCuenta(fuente), d.color, d.cuentaKey, 'movs-filtros-cuenta');
}
// renderEncargosEnCuenta() y abrirEncargoDesdeCuenta() migradas a js/modules/encargos.js (ver docs/encargos.md).

/* ───────────────────────────────────────────────────────────────
   SECCIÓN: Cuentas personalizadas
   ─────────────────────────────────────────────────────────────── */
/* ---- CUENTAS PERSONALIZADAS ---- */
export let _nuevaCuentaColorSel='#60b0f0';
export let _nuevaCuentaIconoSel='otro';

export function selColorNuevaCuenta(color){
  _nuevaCuentaColorSel=color;
  marcarColorSeleccionado('.nc-color-opt', color); // js/core/color-picker.js
}

export function selIconoNuevaCuenta(iconoId){
  // Elegir un banco/app del catálogo es elegir un PRESET: fija su color, su clase de cuenta y, si el nombre está vacío o todavía es el
  // sugerido por el preset anterior, su nombre. Todo se puede cambiar después antes de crear.
  _nuevaCuentaIconoSel=iconoId;
  const icono=getIconoData(iconoId);
  selColorNuevaCuenta(icono.color);
  const ni=document.getElementById('nc_nombre');
  if(ni&&!_nuevaCuentaModoEdicion&&(!(ni.value||'').trim()||ni.dataset.auto==='1')){
    ni.value=iconoId==='otro'?'':(icono.nombre||icono.label);
    ni.dataset.auto=iconoId==='otro'?'0':'1';
  }
  if(!_nuevaCuentaModoEdicion){selTipoNuevaCuenta(icono.tipo||'banco');_mostrarTipoNuevaCuenta();}
  renderIconGrid();
}

// Clase de cuenta que se está creando (ver TIPOS_CUENTA). La de ahorro no pide saldo inicial: su plata va en cajitas.
export let _nuevaCuentaTipoSel='banco';
export let _nuevaCuentaModoEdicion=false;
export function selTipoNuevaCuenta(tipo){
  if(!TIPOS_CUENTA[tipo])tipo='banco';
  _nuevaCuentaTipoSel=tipo;
  document.querySelectorAll('.nc-tipo-opt').forEach(el=>{
    const sel=el.dataset.tipo===tipo;
    el.classList.toggle('cuenta-tipo-sel',sel);
    el.setAttribute('aria-pressed',sel?'true':'false');
  });
  const si=document.getElementById('nc_saldo');
  const igSaldo=si&&si.closest?si.closest('.ig'):null;
  if(igSaldo)igSaldo.style.display=(tipo==='ahorro'||_nuevaCuentaModoEdicion)?'none':'';
  const nota=document.getElementById('nc_tipo_nota');
  if(nota)nota.textContent=tipo==='ahorro'
    ?'Una cuenta de ahorro guarda su plata en cajitas que crecen con la tasa EA de la cuenta (y pueden tener CDTs). Las creas dentro de la cuenta.'
    :'';
}

// El interruptor de ahorro solo se muestra cuando el preset no define ya cómo se comporta la cuenta: con «Otra» o con un banco genérico
// (p. ej. Bancolombia, que puede ser corriente o de ahorros). Nu (ahorro), Nequi (billetera) y Efectivo ya traen su tipo.
export function _mostrarTipoNuevaCuenta(){
  const tipos=document.getElementById('nc-tipos');
  const bloque=tipos&&tipos.closest?tipos.closest('.ig'):null;
  if(!bloque||!bloque.style)return;
  const ic=getIconoData(_nuevaCuentaIconoSel);
  bloque.style.display=(_nuevaCuentaModoEdicion||!(_nuevaCuentaIconoSel==='otro'||(ic&&ic.tipo==='banco')))?'none':'';
}
export function alternarAhorroNuevaCuenta(){selTipoNuevaCuenta(_nuevaCuentaTipoSel==='ahorro'?'banco':'ahorro');}
export function _renderTiposNuevaCuenta(){
  const wrap=document.getElementById('nc-tipos');
  if(!wrap)return;
  // Un solo interruptor: la ÚNICA diferencia real entre cuentas es si guardan su plata en cajitas con tasa EA (ahorro). Banco y billetera
  // se comportan igual, así que no se le pide eso a la persona; el preset del catálogo ya trae el tipo correcto.
  wrap.innerHTML=html`<button type="button" class="nc-tipo-opt cuenta-tipo-opt" data-tipo="ahorro" aria-pressed="false" ${raw(Events.attr('cuentas:alternarAhorroNuevaCuenta'))}>Es una cuenta de ahorro (cajitas con tasa EA)</button>`;
}
export function renderIconGrid(){
  const grid=document.getElementById('nc-icon-grid');
  if(!grid)return;
  grid.innerHTML=html`${ICONOS_CUENTA.filter(ic=>_nuevaCuentaModoEdicion||ic.tipo!=='efectivo').map(ic=>{
    const sel=ic.id===_nuevaCuentaIconoSel;
    const hexRgb=hexToRgb(colorLegible(ic.color));
    return html`<div class="nc-icon-opt cuenta-ico-op${sel?' cuenta-ico-op-sel':''}" data-icono="${ic.id}" ${raw(Events.attr('cuentas:selIconoNuevaCuenta', ic.id))}
      style="background:${sel?`rgba(${hexRgb},.18)`:'var(--bg3)'};">
      <div class="cuenta-ico-op-svg" style="color:${colorLegible(ic.color)};">${raw(ic.svg)}</div>
      <div class="cuenta-ico-op-label">${ic.label}</div>
    </div>`;
  })}`;
}
export function abrirNuevaCuenta(){
  // El sheet también sirve para editar una cuenta (editarCuenta). Cerrarlo tocando el fondo no pasa por "Cancelar" (único que lo
  // reiniciaba), así que se reinicia acá: si no, "Nueva cuenta" podía quedar en modo edición y guardar renombrando la cuenta anterior.
  _resetSheetNuevaCuenta();
  const primera=!cuentasTodas().some(c=>!esCuentaFija(c));
  const titulo=document.querySelector('#sheet-nueva-cuenta .sheet-title');
  if(titulo)titulo.textContent=primera?'Agrega tu primera cuenta':'Nueva cuenta';
  _nuevaCuentaIconoSel='otro';
  _nuevaCuentaColorSel='#888880';
  _renderTiposNuevaCuenta();
  selTipoNuevaCuenta('banco');
  _mostrarTipoNuevaCuenta();
  renderIconGrid();
  marcarColorSeleccionado('.nc-color-opt', _nuevaCuentaColorSel); // js/core/color-picker.js
  const ni=document.getElementById('nc_nombre');
  const si=document.getElementById('nc_saldo');
  if(ni){ni.value='';ni.dataset.auto='0';}
  if(si)si.value='';
  openSheet('nueva-cuenta');
}

// Primer uso: la app no trae cuentas. Desde Inicio (o donde falte una cuenta) se abre este mismo sheet.
export function abrirOnboarding(){ abrirNuevaCuenta(); }
// Cuenta creada tocando un banco del catálogo (Bienvenida): mismos datos que «Nueva cuenta» con ese preset, sin saldo.
export function crearCuentaDeCatalogo(iconoId){
  const icono=getIconoData(iconoId);
  const tipo=TIPOS_CUENTA[icono.tipo]?icono.tipo:'banco';
  const nueva={id:uid(),tipo,nombre:icono.nombre||icono.label,icono:icono.id,color:icono.color,movimientos:[],...(tipo==='ahorro'?{tasaEA:null,historialTasas:[]}:{})};
  _cuentasArr().push(nueva);Libro.hidratar(S);
  return nueva;
}
export async function crearCuenta(){
  const nombre=(document.getElementById('nc_nombre').value||'').trim();
  if(!nombre){toast('Escribe un nombre para la cuenta','err');return;}
  if(cuentasTodas().some(c=>(c.nombre||'').trim().toLowerCase()===nombre.toLowerCase())){
    toast('Ya tienes una cuenta llamada "'+nombre+'". Usa otro nombre (puede ser archivada: míralo en Archivadas).','err',5000);return;
  }
  const tipo=_nuevaCuentaTipoSel;
  const esAhorro=tipo==='ahorro';
  const saldo=esAhorro?0:(parseMoney(document.getElementById('nc_saldo').value)||0);
  const nueva={id:uid(),tipo,nombre,icono:_nuevaCuentaIconoSel,color:_nuevaCuentaColorSel,movimientos:[],...(esAhorro?{tasaEA:null,historialTasas:[]}:{})};
  const fuente=fuenteDeCuenta(nueva.id);
  // El saldo inicial es un movimiento de apertura en S.movimientos con `fuente` y su entrada en el libro.
  const movimientoApertura=saldo>0?crearMovimientoApertura(saldo,hoy(),'Saldo inicial'):null;
  if(movimientoApertura){movimientoApertura.fuente=fuente;if(!S.movimientos)S.movimientos=[];S.movimientos.push(movimientoApertura);}
  const eraLaPrimera=!cuentasTodas().some(c=>!esCuentaFija(c));
  _cuentasArr().push(nueva);Libro.hidratar(S);
  if(movimientoApertura)_libroPata(fuente,saldo,{tipo:'apertura',desc:'Saldo inicial',origen:{modulo:'cuentas',ref:movimientoApertura.id}});
  save();refresh();
  closeSheet('nueva-cuenta');
  toast(`Cuenta "${nombre}" creada`,'ok');
  // Primer uso: lo normal es tener más de una (banco + efectivo…), así que se ofrece seguir sin tener que buscar el botón.
  if(eraLaPrimera&&!document.body.classList.contains('en-bienvenida')){
    const otra=await dialogo('Cuenta creada','¿Quieres agregar otra cuenta ahora? (por ejemplo tu efectivo u otro banco)','Agregar otra',false);
    if(otra)abrirNuevaCuenta();
  }
}
/* ---- CUENTAS DIRIGIDAS POR DATOS (selector + detalle) ----
   Una sola lista de descriptores alimenta la pantalla "Selecciona una cuenta" y el detalle de cuenta: sale de S.cuentas, sin cuentas
   fijas. Descriptor: { fuente ('cuenta:ID'), id, tipo, nombre, color (hex), rgb (bordes/fondos "r,g,b"), estilo ('tarjeta'),
   etiqueta (solo tarjeta), etiquetaDetalle (rótulo del saldo en el detalle), cuentaKey (clave de filtros de movimientos: la fuente),
   esAhorro / pantallaPropia (su detalle lo pinta CuentaPantallas.ahorro, registrado por nu.js), archivada, iconoHtml(size), saldo() }.
   Agregar una clase de cuenta nueva es agregarla a TIPOS_CUENTA (js/core/cuentas-fuentes.js) y, si necesita pantalla propia, registrarla en
   CuentaPantallas. El formato del saldo del selector vive en fmtSaldoSelector() (el núcleo) y el estilo en .cuenta-card /
   .cuenta-hero (styles.css). */
export function _descriptorDeCuenta(c){
  const hex=colorCuenta(c);
  const info=TIPOS_CUENTA[c.tipo]||TIPOS_CUENTA.banco;
  const ahorro=esCuentaAhorro(c);
  return { fuente:fuenteDeCuenta(c.id), id:c.id, tipo:c.tipo, nombre:nombreCuenta(c), color:hex, rgb:hexToRgb(hex),
    estilo:'tarjeta', fija:esCuentaFija(c), etiqueta:ahorro?'Total':'Saldo', etiquetaDetalle:info.etiqueta,
    cuentaKey:fuenteDeCuenta(c.id), esAhorro:ahorro, pantallaPropia:ahorro, archivada:!!c.archivada,
    iconoHtml:size=>renderIconoCustom(c,size), saldo:()=>ahorro?ahorroTotal(c.id):(c.saldo||0) };
}

// Descriptor de una cuenta por su fuente; null si no existe (p. ej. ya eliminada).
export function _descriptorCuenta(fuente){
  const c=getCuentaDeFuente(fuente);
  return c?_descriptorDeCuenta(c):null;
}

// Cuentas del selector: activas por defecto; con archivadas:true, las archivadas.
export function _cuentasSelector(opts){
  const arch=!!(opts&&opts.archivadas);
  return cuentasTodas().filter(c=>!!c.archivada===arch).map(_descriptorDeCuenta);
}

export function _cuentaSelectorHtml(d){
  const vars='--cuenta:'+d.color+';--cuenta-rgb:'+d.rgb;
  const flecha=(cls,pts)=>html`<svg aria-hidden="true" class="${cls}" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><polyline points="${pts}"/></svg>`;
  if(d.estilo==='tarjeta'){
    return html`<div class="cuenta-card${d.archivada?' cuenta-card-archivada':''}${d.fuente===cuentaActual?' cuenta-card-activa':''}" data-fuente="${d.fuente}" style="${vars}">
      <div class="cuenta-card-head">
        ${d.iconoHtml(34)}
        <span class="cuenta-card-nombre">${d.nombre}</span>
      </div>
      <div class="cuenta-card-etiqueta">${d.etiqueta}</div>
      <div class="cuenta-card-saldo">${fmtSaldoSelector(d.saldo())}</div>
      ${flecha('cuenta-card-flecha','9 18 15 12 9 6')}
    </div>`;
  }
}

/* ---- ORDEN DE LAS CUENTAS ----
   El orden es el del arreglo S.cuentas (nada está «fijado» arriba: Efectivo solo aparece primero porque se crea primero). Lo siguen el
   selector, las fichas de Inicio y las listas de cuentas. «Ordenar» deja mover cada cuenta una posición con ‹ ›; las archivadas
   conservan su sitio y se saltan. */
export let _ordenandoCuentas=false;
export function _activasEnOrden(){return cuentasTodas().filter(c=>!c.archivada);}
// Mueve la cuenta `id` una posición (dir −1 = antes, +1 = después) entre las activas. Devuelve true si cambió algo.
export function moverCuenta(id,dir){
  const arr=cuentasTodas();
  const idx=arr.map((c,i)=>c.archivada?-1:i).filter(i=>i>=0);
  const p=idx.findIndex(i=>arr[i].id===id);
  const q=p+(dir<0?-1:1);
  if(p<0||q<0||q>=idx.length)return false;
  const a=idx[p],b=idx[q];
  [arr[a],arr[b]]=[arr[b],arr[a]];
  save();
  return true;
}
// Aplica un orden completo de las cuentas ACTIVAS (ids en el orden nuevo): ocupan los mismos sitios del arreglo que tenían las activas, de
// modo que las archivadas no se mueven. Devuelve true si algo cambió. Ids desconocidos o repetidos se ignoran; las activas que falten en
// la lista conservan su orden relativo al final.
export function ordenarCuentas(ids){
  const arr=cuentasTodas();
  const activas=arr.filter(c=>!c.archivada);
  const vistos=new Set();
  const nuevas=[];
  (ids||[]).forEach(id=>{const c=activas.find(x=>x.id===id);if(c&&!vistos.has(id)){vistos.add(id);nuevas.push(c);}});
  activas.forEach(c=>{if(!vistos.has(c.id))nuevas.push(c);});
  if(nuevas.every((c,i)=>c===activas[i]))return false;
  let k=0;
  for(let i=0;i<arr.length;i++)if(!arr[i].archivada)arr[i]=nuevas[k++];
  save();
  return true;
}
export function _aplicarOrdenArrastre(ids){
  if(ordenarCuentas(ids))refresh();
}
export function alternarOrdenCuentas(){
  _ordenandoCuentas=!_ordenandoCuentas;
  renderSelectorCuentas();
}
// Mueve y repinta con animación (las fichas se deslizan a su sitio nuevo) dejando el foco en el mismo botón para seguir moviendo.
export function moverCuentaUI(id,dir){
  const lista=document.getElementById('selector-cuentas-lista');
  const antes=new Map();
  if(lista)lista.querySelectorAll('[data-cuenta-id]').forEach(n=>antes.set(n.dataset.cuentaId,n.getBoundingClientRect()));
  if(!moverCuenta(id,dir))return;
  refresh(); // repinta selector, Inicio y listas con el orden nuevo
  if(!lista)return;
  const reducir=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  lista.querySelectorAll('[data-cuenta-id]').forEach(n=>{
    const r0=antes.get(n.dataset.cuentaId);
    if(!r0||reducir||!n.animate)return;
    const r1=n.getBoundingClientRect();
    const dx=r0.left-r1.left,dy=r0.top-r1.top;
    if(!dx&&!dy)return;
    n.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
  });
  const btn=lista.querySelector('[data-cuenta-id="'+id+'"] [data-mover="'+(dir<0?'-1':'1')+'"]:not([disabled])')
         ||lista.querySelector('[data-cuenta-id="'+id+'"] [data-mover]:not([disabled])');
  if(btn&&btn.focus)btn.focus({preventScroll:true});
}

export function _cuentaOrdenHtml(d,pos,total){
  const vars='--cuenta:'+d.color+';--cuenta-rgb:'+d.rgb;
  return html`<div class="cuenta-card cuenta-card-ord" data-cuenta-id="${d.id}" style="${vars}">
    <button type="button" class="cuenta-ord-grip" aria-label="Reordenar ${d.nombre}: posición ${pos} de ${total}. Arrastra, o usa las flechas del teclado." title="Arrastra para mover">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>
    </button>
    <div class="cuenta-card-head">
      ${d.iconoHtml(34)}
      <span class="cuenta-card-nombre">${d.nombre}</span>
    </div>
    <div class="cuenta-card-etiqueta">${d.etiqueta}</div>
    <div class="cuenta-card-saldo">${fmtSaldoSelector(d.saldo())}</div>
  </div>`;
}

export function renderSelectorCuentas(){
  const el=document.getElementById('selector-cuentas-lista');
  if(!el)return;
  const cuentas=_cuentasSelector();
  // «Ordenar» solo tiene sentido con 2 o más cuentas; el botón vive en el encabezado de la pantalla.
  if(cuentas.length<2)_ordenandoCuentas=false;
  const btnOrd=document.getElementById('btn-ordenar-cuentas');
  if(btnOrd&&btnOrd.classList){
    btnOrd.hidden=cuentas.length<2;
    btnOrd.classList.toggle('activo',_ordenandoCuentas);
    btnOrd.setAttribute('aria-pressed',_ordenandoCuentas?'true':'false');
    const t=btnOrd.querySelector('.btn-ordenar-txt');if(t)t.textContent=_ordenandoCuentas?'Listo':'Ordenar';
  }
  if(_ordenandoCuentas){
    el.innerHTML=html`<div class="cuentas-ord-ayuda">Mantén y arrastra cada cuenta para moverla. Este orden también se usa en Inicio.</div><div class="cuentas-selector-grid cuentas-selector-ordenando">${cuentas.map((d,i)=>_cuentaOrdenHtml(d,i+1,cuentas.length))}</div>`;
    return;
  }
  const archivadas=_cuentasSelector({archivadas:true});
  const tarjetas=cuentas;
  el.innerHTML=html`${tarjetas.length?html`<div class="cuentas-selector-grid">${tarjetas.map(d=>_cuentaSelectorHtml(d))}</div>`:''}${archivadas.length?html`<button type="button" class="btn-cuentas-archivadas" ${raw(Events.attr('cuentas:abrirArchivadas'))}>Cuentas archivadas (${archivadas.length})<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg></button>`:''}`;
}

// abrirMovCustom()/confirmarMovCustom() (sheet "mov-cuenta-custom": solo
// monto/nota/fecha, sin toggle de saldo inicial) se retiraron — Agregar/Retirar
// en cuentas personalizadas ahora usan los mismos sheets genéricos
// "agregar-dinero"/"restar-dinero" que Nequi y Efectivo (ver el listener de
// #cuentas-detalle-simple al final de este archivo).
// Se elimina la función completa en vez de dejarla como código muerto sin
// llamador (mismo criterio que en configuracion.js, ver su nota de cabecera
// sobre leerArchivoImport/validación del archivo).

// Plata de encargos guardada en una fuente (o en varias): [{nombre, saldo}] de los encargos con saldo positivo ahí.
export function _encargosConSaldoEn(fuentes){
  const claves=new Set(fuentes);
  const out=[];
  (S.encargos||[]).forEach(encargo=>{
    const map={};
    if(encargo.saldoInicial>0){const k=encargo.cuentaInicial||'__sin__';map[k]=(map[k]||0)+encargo.saldoInicial;}
    (encargo.movimientos||[]).forEach(m=>{
      const k=m.cuenta||'__sin__';
      map[k]=(map[k]||0)+(m.tipo==='entrada'?m.monto:-m.monto);
    });
    let saldo=0;
    Object.entries(map).forEach(([k,v])=>{if(claves.has(k))saldo+=v;});
    if(saldo>0)out.push({nombre:Personas.nombre(encargo.personaId),saldo});
  });
  return out;
}

// Fuentes que guardan plata de esta cuenta: ella misma o, si es de ahorro, sus cajitas.
export function _fuentesDeCuenta(c){
  return esCuentaAhorro(c)?cajitasDeCuenta(c.id).map(x=>'cajita:'+x.id):[fuenteDeCuenta(c.id)];
}

// ¿Se puede BORRAR del todo? Solo una cuenta que nunca se usó (creada por error): sin entradas en el libro y, si es de ahorro, sin
// cajitas. Cualquier otra se archiva: así el historial de gastos, préstamos y encargos que la mencionan nunca queda apuntando a nada.
export function cuentaSePuedeEliminar(id){
  const c=getCuenta(id);
  if(!c||esCuentaFija(c))return false;
  const fuentes=new Set(_fuentesDeCuenta(c));
  if(esCuentaAhorro(c)&&cajitasDeCuenta(id).length)return false;
  if((S.libro||[]).some(l=>l&&fuentes.has(l.cuenta)))return false;
  if((S.movimientos||[]).some(m=>m&&fuentes.has(m.fuente)))return false;
  if(_encargosConSaldoEn([...fuentes]).length)return false;
  // Red de seguridad: cualquier otro registro que mencione la cuenta (plata comprometida, préstamos, mesadas, encargos, ingresos
  // fijos…) la hace «usada», aunque nunca haya movido plata. Se busca la fuente exacta en todo el estado salvo la lista de cuentas.
  let usada=false;
  try{
    const claves=[...fuentes].map(f=>JSON.stringify(f));
    const texto=JSON.stringify(S,(k,v)=>(v===S.cuentas?undefined:v));
    usada=claves.some(q=>texto.indexOf(q)!==-1);
  }catch(e){usada=true;}
  return !usada;
}

// Por qué no se puede archivar (texto para el usuario), o '' si se puede.
export function _motivoNoArchivar(c){
  if(esCuentaFija(c))return 'Efectivo es una cuenta permanente: no se archiva ni se elimina (sí puedes renombrarla).';
  if(cuentaSePuedeEliminar(c.id))return 'La cuenta "'+c.nombre+'" no tiene movimientos: no hace falta archivarla, puedes eliminarla.';
  const total=esCuentaAhorro(c)?ahorroTotal(c.id):(c.saldo||0);
  if(Math.abs(total)>=0.01)return 'Primero deja "'+c.nombre+'" en cero: mueve el saldo a otra cuenta (botón «Mover a otra cuenta»). Disponible: '+fmt(total)+'.';
  const encargo=_encargosConSaldoEn(_fuentesDeCuenta(c));
  if(encargo.length)return 'La cuenta "'+c.nombre+'" tiene plata de encargos guardada aquí:\n\n'+encargo.map(e=>'• '+e.nombre+': '+fmt(e.saldo)).join('\n')+'\n\nPrimero devuelve o mueve ese dinero desde cada encargo.';
  const cdts=cajitasDeCuenta(c.id).reduce((a,x)=>a+(x.cdts||[]).length,0);
  if(cdts)return 'La cuenta "'+c.nombre+'" tiene '+cdts+' CDT sin cobrar. Cóbralos o libéralos primero.';
  return '';
}

export async function archivarCuenta(id){
  const c=getCuenta(id);
  if(!c||c.archivada)return;
  const motivo=_motivoNoArchivar(c);
  if(motivo){await avisarNoSePuede('No se puede archivar',motivo);return;}
  const ok=await dialogo('Archivar cuenta','¿Archivar "'+c.nombre+'"? Deja de aparecer al elegir cuentas y en Inicio, pero su historial se conserva y puedes reactivarla cuando quieras.','Archivar',false);
  if(!ok)return;
  c.archivada=true;
  save();refresh();
  volverSelector();
  toast(`Cuenta "${c.nombre}" archivada`,'ok');
}

export function reactivarCuenta(id){
  const c=getCuenta(id);
  if(!c||!c.archivada)return;
  delete c.archivada;
  save();refresh();
  renderSelectorCuentas();
  if(cuentaActual===fuenteDeCuenta(id))renderDetalleCuenta(cuentaActual);
  toast(`Cuenta "${c.nombre}" reactivada`,'ok');
}

export async function eliminarCuenta(id){
  const c=getCuenta(id);
  if(!c)return;
  if(!cuentaSePuedeEliminar(id)){
    await avisarNoSePuede('No se puede eliminar','"'+c.nombre+'" ya tiene movimientos: para no perder su historial, archívala en vez de eliminarla.');
    return;
  }
  const ok=await confirmarEliminar({titulo:'Eliminar cuenta',objeto:'"'+c.nombre+'"',detalle:'Nunca se usó, así que no se pierde ningún movimiento.'});
  if(!ok)return;
  S.cuentas=_cuentasArr().filter(x=>x.id!==id);
  save();refresh();
  volverSelector();
  toast(`Cuenta "${c.nombre}" eliminada`,'ok');
}
/* ---- Editar cuenta personalizada ---- */
export function editarCuenta(id){
  const c=getCuenta(id);
  if(!c)return;
  // Rellenar el sheet reutilizando el mismo form de nueva cuenta
  _nuevaCuentaModoEdicion=true;
  const ni=document.getElementById('nc_nombre');
  if(ni){ni.value=c.nombre;ni.dataset.auto='0';}
  // Saldo y tipo no se editan aquí (el saldo se maneja con depósitos/retiros; cambiar el tipo cambiaría lo que la cuenta sabe hacer)
  _nuevaCuentaIconoSel=c.icono||'otro';
  _nuevaCuentaColorSel=c.color||'#60b0f0';
  _renderTiposNuevaCuenta();
  selTipoNuevaCuenta(c.tipo);
  // En edición el tipo no se cambia: se oculta el bloque entero (rótulo incluido). Efectivo deja solo una nota.
  const tipos=document.getElementById('nc-tipos');
  if(tipos)tipos.style.display='none';
  const bloqueTipo=tipos&&tipos.closest&&tipos.closest('.ig');
  if(bloqueTipo)bloqueTipo.style.display=esCuentaFija(c)?'':'none';
  const rotuloTipo=bloqueTipo&&bloqueTipo.querySelector?bloqueTipo.querySelector('.il'):null;
  if(rotuloTipo)rotuloTipo.style.display=esCuentaFija(c)?'none':'';
  const notaTipo=document.getElementById('nc_tipo_nota');
  if(notaTipo)notaTipo.textContent=esCuentaFija(c)?'Es tu cuenta de efectivo: permanente (no se archiva ni se elimina). Nombre, color e ícono los defines tú.':'';
  marcarColorSeleccionado('.nc-color-opt', _nuevaCuentaColorSel); // js/core/color-picker.js
  // Se vuelve a dibujar el grid (así marca SU ícono; antes se dejaba el que hubiera quedado marcado de la última vez)
  renderIconGrid();
  const titulo=document.querySelector('#sheet-nueva-cuenta .sheet-title');
  if(titulo) titulo.textContent='Editar cuenta';
  const btnCrear=document.getElementById('btn-crear-cuenta-custom');
  if(btnCrear){
    btnCrear.textContent='Guardar cambios';
    btnCrear._editId=id; // marcar modo edición
    btnCrear.onclick=function(){
      const nombre=(document.getElementById('nc_nombre').value||'').trim();
      if(!nombre){toast('Escribe un nombre para la cuenta','err');return;}
      const cc=getCuenta(id);
      if(!cc){closeSheet('nueva-cuenta');return;}
      if(cuentasTodas().some(x=>x.id!==id&&(x.nombre||'').trim().toLowerCase()===nombre.toLowerCase())){
        toast('Ya tienes otra cuenta llamada "'+nombre+'"','err');return;
      }
      cc.nombre=nombre;
      cc.icono=_nuevaCuentaIconoSel;
      cc.color=_nuevaCuentaColorSel;
      save();refresh();
      closeSheet('nueva-cuenta');
      // Volver a abrir la cuenta con datos actualizados
      abrirCuenta(fuenteDeCuenta(id));
      toast(`Cuenta "${nombre}" actualizada`,'ok');
      // Resetear estado del sheet
      _resetSheetNuevaCuenta();
    };
  }
  openSheet('nueva-cuenta');
}
export function _resetSheetNuevaCuenta(){
  _nuevaCuentaModoEdicion=false;
  const titulo=document.querySelector('#sheet-nueva-cuenta .sheet-title');
  if(titulo) titulo.textContent='Nueva cuenta';
  const btnCrear=document.getElementById('btn-crear-cuenta-custom');
  if(btnCrear){
    btnCrear.textContent='Crear cuenta';
    btnCrear._editId=null;
    btnCrear.onclick=crearCuenta;
  }
  const si=document.getElementById('nc_saldo');
  if(si&&si.closest('.ig')) si.closest('.ig').style.display=_nuevaCuentaTipoSel==='ahorro'?'none':'';
  const tipos=document.getElementById('nc-tipos');
  if(tipos)tipos.style.display='';
  const bloqueTipo=tipos&&tipos.closest&&tipos.closest('.ig');
  if(bloqueTipo&&bloqueTipo.style){bloqueTipo.style.display='';const r=bloqueTipo.querySelector?bloqueTipo.querySelector('.il'):null;if(r)r.style.display='';}
}
/* ---- FIN CUENTAS PERSONALIZADAS ---- */

export function _showCuentasPanel(panelId){
  // Los paneles de cada cuenta con pantalla propia (Nu) los aporta su registro en CuentaPantallas.
  const panels=['cuentas-selector','cuentas-archivadas','cuentas-detalle-simple'].concat(...Object.values(CuentaPantallas).map(p=>p.paneles||[]));
  panels.forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.classList.toggle('panel-activo', id===panelId);
  });
  // El panel activo también queda en la pantalla: en PC (css/pc.css) decide si se ve la columna de movimientos.
  const pantalla=document.getElementById('screen-cuentas');
  if(pantalla) pantalla.dataset.panelActivo=panelId;
  _seleccionAutomatica=false; // cualquier cambio de panel es de la persona; solo _abrirCuentaPorDefecto() lo vuelve a marcar
  _marcarCuentaActivaEnSelector();
}

// ── PC (≥900 px): la lista y el detalle van lado a lado, así que siempre hay una cuenta abierta ─────────────────────────────
// Al entrar a Cuentas (o al volver al «selector») se abre la primera cuenta activa. Esa apertura es automática: si la ventana se
// achica a celular sin que la persona haya elegido otra cosa, se vuelve al selector en vez de dejar un detalle que no abrió.
// Todo cambio de panel hecho por la persona (otra cuenta, una cajita, archivadas…) borra la marca (_showCuentasPanel).
export const _consultaPcCuentas = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 900px)') : null;
export let _seleccionAutomatica = false;
export function _abrirCuentaPorDefecto() {
  if (!_consultaPcCuentas || !_consultaPcCuentas.matches) return;
  const pantalla = document.getElementById('screen-cuentas');
  if (!pantalla || pantalla.dataset.panelActivo !== 'cuentas-selector') return;
  const primera = _activasEnOrden()[0];
  if (!primera) return; // Efectivo siempre existe (asegurarEfectivo); guarda por si aún no se ha creado
  abrirCuenta(fuenteDeCuenta(primera.id));
  if (pantalla.dataset.panelActivo !== 'cuentas-selector') _seleccionAutomatica = true; // abrirCuenta no abre si su pantalla propia aún no cargó
}
// Resalta en la lista la cuenta abierta (la lista se vuelve a pintar a menudo: también lo hace _cuentaSelectorHtml).
export function _marcarCuentaActivaEnSelector() {
  document.querySelectorAll('#selector-cuentas-lista [data-fuente]').forEach(el => el.classList.toggle('cuenta-card-activa', !!cuentaActual && el.dataset.fuente === cuentaActual));
}
if (_consultaPcCuentas) {
  const alCambiarModo = e => {
    if (e.matches) { const p = document.getElementById('screen-cuentas'); if (p && p.classList.contains('active')) _abrirCuentaPorDefecto(); }
    else if (_seleccionAutomatica) volverSelector();
  };
  if (_consultaPcCuentas.addEventListener) _consultaPcCuentas.addEventListener('change', alCambiarModo);
  else if (_consultaPcCuentas.addListener) _consultaPcCuentas.addListener(alCambiarModo);
}

/* ───────────────────────────────────────────────────────────────
   SECCIÓN: Movimientos por cuenta (recopilación desde todas las
   fuentes: manuales, gastos, préstamos, mesada, Spotify, transferencias)
   ─────────────────────────────────────────────────────────────── */
/* ---- HISTORIAL DE UNA CUENTA: UNA sola función (2026-10-04) ---- */
// Antes eran dos funciones casi gemelas (getMovimientosCuenta para Nequi/Efectivo/cajitas y
// _getMovimientosCuentaCustom para las personalizadas) que ya se habían desviado: cada arreglo
// había que hacerlo dos veces, y una fuente nueva había que escribirla dos veces. Ahora hay UN
// bloque por fuente y un predicado `coincide(fuente)` que dice si esa fuente pertenece a la cuenta:
//   cuenta normal  ('cuenta:ID')  → la fuente exacta
//   cuenta de ahorro ('cuenta:ID') → CUALQUIER cajita suya ('cajita:...'), para su pantalla
// Recopila lo que afecta a la cuenta desde todas las fuentes: S.movimientos (el historial de TODAS las cuentas, con
// `fuente`), gastos variables, préstamos dados, transferencias, cobros de Spotify y las
// entradas del libro sin fila propia (intereses, ajustes, CDT).
//
// Todas las cuentas se leen igual: una salida manual es siempre 'salida_manual' (desde 2026-10-18 ya no existe el
// tipo 'egreso' de las personalizadas: su borrado hacía lo mismo que el de 'salida_manual') y, sin descripción,
// los textos son 'Ingreso' / 'Retiro'.
// Cada fila lleva `_movimientoId` (id del registro de origen); ordenado por fecha desc y luego por id desc.
export function getMovimientosCuenta(tipo) {
  const cuentaDeLaPantalla = getCuentaDeFuente(tipo);
  const cajitasDeLaCuenta = esCuentaAhorro(cuentaDeLaPantalla) ? new Set(cajitasDeCuenta(cuentaDeLaPantalla.id).map(c => 'cajita:' + c.id)) : null;
  const coincide = cajitasDeLaCuenta ? (f => !!f && cajitasDeLaCuenta.has(f)) : (f => f === tipo);
  const tipoSalidaManual = 'salida_manual';
  const textoEntrada = 'Ingreso';
  const textoSalida = 'Retiro';
  const movimientos = [];
  let _idx = 0;

  // S.movimientos: entradas/salidas manuales, aperturas, intercambios de Encargos, espejos.
  const desdeMovimientos = () => {
    (S.movimientos || []).forEach(m => {
      // Ingreso de Alcancía sin cuenta de origen (propio/regalo/mandado): no movió esta cuenta, así que no
      // es un movimiento de la cuenta y no se lista en su historial (ver alcancia.md §3).
      if (m._esAlcanciaIngreso) return;
      if (!coincide(m.fuente)) return;
      const esEntrada = m.tipo === 'entrada';
      const esApertura = m.tipo === 'apertura';
      const esTransferencia = m.tipo === 'transferencia';
      // Intercambio de Encargos: los flags semánticos dicen si la plata salió (_intercambioSalida) o
      // entró (_intercambioEntrada) de ESTA cuenta; sin flags, _fuenteDestino distinto → salida.
      const esIntercambioSalida = esTransferencia && (
        m._intercambioSalida ? true :
        m._intercambioEntrada ? false :
        !!(m._fuenteDestino && m._fuenteDestino !== m.fuente)
      );
      const tipoDisplay = esApertura ? 'apertura' : esTransferencia ? 'transferencia' : esEntrada ? 'ingreso' : tipoSalidaManual;
      const montoDisplay = esApertura ? +m.monto : esTransferencia ? (esIntercambioSalida ? -m.monto : +m.monto) : esEntrada ? +m.monto : -m.monto;
      let _origen, _otrasCuentas = null;
      if (esApertura) { _origen = 'Saldo inicial'; }
      else if (m._esIntercambioEncargo) {
        _origen = 'Encargos · Intercambio';
        const hermano = (S.movimientos || []).find(x => x._esIntercambioEncargo && x._encargoMovimientoId === m._encargoMovimientoId && x.id !== m.id);
        if (hermano) _otrasCuentas = [{ fuente: hermano.fuente, monto: hermano._intercambioSalida ? -hermano.monto : +hermano.monto }];
      }
      else if (esTransferencia) { _origen = 'Cuentas · Movimiento manual'; if (m._fuenteDestino) _otrasCuentas = [{ fuente: m._fuenteDestino, monto: esIntercambioSalida ? +m.monto : -m.monto }]; }
      else if (m._esReposicionPlataComprometida) { _origen = 'Plata comprometida'; }
      else if (m._encargoMovimientoId || /encargo/i.test(m.desc || '')) { _origen = 'Encargos'; }
      else if (m._secundario && m._origenSeccion) { _origen = m._origenSeccion; }
      else { _origen = 'Cuentas · Movimiento manual'; }
      movimientos.push({
        tipo: tipoDisplay, fecha: m.fecha,
        desc: m.desc || (esApertura ? 'Saldo inicial' : esEntrada ? textoEntrada : esTransferencia ? 'Intercambio' : textoSalida),
        monto: montoDisplay, fuente: m.fuente, _idx: _idx++, _movimientoId: m.id, _fuenteOrigen: m.fuente, _fuenteDestino: m._fuenteDestino || '',
        _origen, _otrasCuentas, _secundario: !!m._secundario, _origenSeccion: m._origenSeccion || '', _alcanciaOculto: false
      });
    });
  };

  desdeMovimientos();

  // Filas que describe el propio libro (Mesada e Ingresos fijos, M-11): no hay espejo en S.movimientos.
  // Un mismo movimiento repartido en varias cuentas (o abono + extra): una fila por cuenta, con las otras en «otras cuentas».
  const todasLasFilas = Libro.filasPropias(S);
  todasLasFilas.filter(f => coincide(f.cuenta)).forEach(f => {
    const otras = todasLasFilas.filter(o => o.ref === f.ref && o.cuenta !== f.cuenta).map(o => ({ fuente: o.cuenta, monto: o.monto }));
    movimientos.push({
      tipo: f.monto >= 0 ? 'ingreso' : 'salida_manual', fecha: f.fecha, desc: f.desc || (f.monto >= 0 ? textoEntrada : textoSalida), monto: f.monto, fuente: f.cuenta, _idx: _idx++,
      _movimientoId: f.ref, _fuenteOrigen: f.cuenta, _fuenteDestino: '', _origen: f.etiqueta, _otrasCuentas: otras.length ? otras : null, _secundario: true, _origenSeccion: f.etiqueta, _alcanciaOculto: false
    });
  });

  // Gastos variables pagados desde esta cuenta. Los depósitos a la alcancía se muestran como fila
  // visible con el monto oculto (`_alcanciaOculto`).
  (S.gastosVar || []).forEach(g => {
    // Gasto dividido entre varias cuentas: `g.fuente` queda vacío (ver addGastoVar en gastos.js) y cada parte salió de su cuenta,
    // así que cada cuenta muestra SU parte (con las otras cuentas en el detalle). Antes no coincidía con ninguna y no se veía en ninguna.
    if (!g.fuente && g.splits && g.splits.length) {
      g.splits.forEach(parte => {
        if (!parte.fuente || !parte.monto || !coincide(parte.fuente)) return;
        const otras = g.splits.filter(o => o !== parte && o.fuente).map(o => ({ fuente: o.fuente, monto: -o.monto }));
        movimientos.push({ tipo: 'gasto', fecha: g.fecha, desc: g.desc, monto: -parte.monto, cat: g.cat, fuente: parte.fuente, nota: g.nota, _idx: _idx++, _movimientoId: g.id, _fuenteOrigen: parte.fuente, _origen: 'Gastos', _otrasCuentas: otras.length ? otras : null, _secundario: false, _origenSeccion: '', _alcanciaOculto: false });
      });
      return;
    }
    if (!coincide(g.fuente)) return;
    const _origen = g._secundario && g._origenSeccion ? g._origenSeccion : g.esPagoGastoFijo ? 'Gastos fijos' : g._esPagoTC ? 'Tarjeta de crédito' : g._esExtraPrestamo ? 'Préstamos' : /encargo/i.test(g.nota || '') ? 'Encargos' : 'Gastos';
    movimientos.push({ tipo: 'gasto', fecha: g.fecha, desc: g.desc, monto: -g.monto, cat: g.cat, fuente: g.fuente, nota: g.nota, _idx: _idx++, _movimientoId: g.id, _fuenteOrigen: g.fuente, _origen, _otrasCuentas: null, _secundario: !!g._secundario, _origenSeccion: g._origenSeccion || '', _alcanciaOculto: false });
  });

  // Préstamos dados desde esta cuenta (incluye los divididos entre varias cuentas).
  Deudas.lista('favor').forEach(d => {
    (d.movimientos || []).forEach(m => {
      const matchFuente = coincide(m.fuente);
      if (m.tipo === 'prestamo' && (matchFuente || (m.fuentes && m.fuentes.length))) {
        const _origenP = 'Préstamos · ' + Personas.nombre(d.personaId);
        if (matchFuente) {
          const otrasFuentesSplit = (m.fuentes || []).filter(f => f.fuente !== m.fuente).map(f => ({ fuente: f.fuente, monto: -f.monto }));
          movimientos.push({ tipo: 'prestamo', fecha: m.fecha, desc: 'Préstamo a ' + Personas.nombre(d.personaId), monto: -m.monto, nota: m.nota, fuente: m.fuente, _idx: _idx++, _movimientoId: m.id, _fuenteOrigen: m.fuente, _origen: _origenP, _otrasCuentas: otrasFuentesSplit.length ? otrasFuentesSplit : null });
        }
        (m.fuentes || []).forEach(f => {
          if (coincide(f.fuente) && f.monto) {
            const otras = (m.fuentes || []).filter(f2 => f2.fuente !== f.fuente).map(f2 => ({ fuente: f2.fuente, monto: -f2.monto }));
            if (m.fuente) otras.push({ fuente: m.fuente, monto: -m.monto });
            movimientos.push({ tipo: 'prestamo', fecha: m.fecha, desc: 'Préstamo a ' + Personas.nombre(d.personaId), monto: -f.monto, nota: m.nota, fuente: f.fuente, _idx: _idx++, _movimientoId: m.id, _fuenteOrigen: f.fuente, _origen: _origenP, _otrasCuentas: otras.length ? otras : null });
          }
        });
      }
    });
  });

  // NOTA: no hay un bloque "Mesadas recibidas en esta cuenta": duplicaba cada pago de
  // mesada con un movimiento fantasma sin candado. mesada.js ya genera el espejo real vía
  // _registrarMovSecundarioMesada() (en S.movimientos con _secundario:true), que desdeMovimientos()
  // recorre. No volver a sintetizar el pago desde S.mesadas. Ver changelog/mesada.md.

  // Cobros de Spotify a personas (los pagos del plan ya están en gastosVar) + abonos posteriores de lo
  // pendiente, cada uno como su propia fila. Cada abono puede haber ido a una cuenta distinta a la del
  // cobro original, así que se filtra por su propio `destino`, no por `h.fuente`.
  (S.spotify.historial || []).forEach(h => {
    if (h.tipo === 'pago') return;
    // h.monto acumula el cobro original + los abonos ya recibidos (confirmarSpotifyResolverPendiente): hay que
    // restar los abonos para no contar la misma plata dos veces (una acá, otra en su propia fila).
    const historialPendTotal = (h.pendienteHistorial || []).reduce((a, abono) => a + (abono.monto || 0), 0);
    const montoOriginalCobro = Math.max(0, (h.monto || 0) - historialPendTotal);
    if (coincide(h.fuente)) {
      movimientos.push({ tipo: 'ingreso', fecha: h.fecha, desc: 'Cobro Spotify (' + h.nombre + ')', monto: +montoOriginalCobro, fuente: h.fuente, _idx: _idx++, _movimientoId: h.id, _origen: 'Spotify', _otrasCuentas: null, _secundario: true, _origenSeccion: 'Spotify' });
    }
    (h.pendienteHistorial || []).forEach(abono => {
      if (!coincide(abono.destino)) return;
      movimientos.push({ tipo: 'ingreso', fecha: abono.fecha, desc: 'Abono pendiente Spotify (' + h.nombre + ')', monto: +abono.monto, fuente: abono.destino, _idx: _idx++, _movimientoId: abono.id, _origen: 'Spotify', _otrasCuentas: null, _secundario: true, _origenSeccion: 'Spotify' });
    });
  });

  // Transferencias entre cuentas. Un depósito a la alcancía (t.destino==='alcancia') solo hace match
  // como origen (ninguna cuenta real se llama 'alcancia'): fila visible, monto oculto, sin "otras
  // cuentas" (la alcancía no es una cuenta navegable). Ver docs/alcancia.md §3.
  (S.transferencias || []).forEach(t => {
    const esAlcancia = t.destino === 'alcancia';
    if (coincide(t.origen)) {
      movimientos.push({
        tipo: esAlcancia ? 'alcancia' : 'transferencia',
        fecha: t.fecha,
        desc: esAlcancia ? (t.desc || 'Depósito en alcancía') : 'Transferencia a ' + fuenteLabel(t.destino),
        monto: -t.monto, nota: t.nota, fuente: t.origen,
        _idx: _idx++, _movimientoId: t.id, _fuenteOrigen: t.origen, _fuenteDestino: t.destino,
        _origen: esAlcancia ? 'Alcancía' : 'Cuentas · Transferencia',
        _otrasCuentas: esAlcancia ? null : [{ fuente: t.destino, monto: +t.monto }],
        _secundario: esAlcancia || !!t._secundario, _origenSeccion: esAlcancia ? 'Alcancía' : '',
        _alcanciaOculto: esAlcancia
      });
    }
    if (coincide(t.destino)) {
      movimientos.push({ tipo: 'transferencia', fecha: t.fecha, desc: 'Transferencia desde ' + fuenteLabel(t.origen), monto: +t.monto, nota: t.nota, fuente: t.destino, _idx: _idx++, _movimientoId: t.id, _fuenteOrigen: t.origen, _fuenteDestino: t.destino, _origen: 'Cuentas · Transferencia', _otrasCuentas: [{ fuente: t.origen, monto: -t.monto }] });
    }
  });

  // Entradas del LIBRO sin fila de módulo (intereses de las cuentas de ahorro, ajustes del chequeo rápido, CDT): sin ellas el historial no sumaba el saldo de la cuenta y esa plata "aparecía de la nada".
  // Van como filas automáticas (_secundario: con candado, sin botón de eliminar). Ver Libro.entradasVisibles (js/core/cuentas-fuentes.js).
  Libro.entradasVisibles().forEach(l => {
    if (!coincide(l.cuenta)) return;
    const etiqueta = l.tipo === 'rendimiento' ? 'Intereses' : l.tipo === 'cdt' ? 'CDT' : l.tipo === 'apertura' ? 'Saldo inicial' : l.tipo === 'cierre' ? 'Saldo anterior' : 'Ajuste';
    movimientos.push({
      tipo: l.tipo === 'apertura' ? 'apertura' : l.monto > 0 ? 'ingreso' : tipoSalidaManual,
      fecha: l.fecha, desc: l.desc || etiqueta, monto: l.monto, fuente: l.cuenta, _idx: _idx++, _movimientoId: l.id,
      _fuenteOrigen: l.cuenta, _fuenteDestino: '', _origen: 'Libro · ' + etiqueta, _otrasCuentas: null,
      _secundario: true, _origenSeccion: etiqueta, _alcanciaOculto: false
    });
  });

  // Orden: fecha desc y luego por creación desc (_movimientoId empieza con Date.now().toString(36), así que
  // comparar el id en texto da el orden de inserción). Sin id en alguno, va primero el que sí tiene
  // (timestamp confiable); si ninguno tiene, por orden de recolección.
  movimientos.sort((a, b) => {
    const dateCmp = (b.fecha || '').localeCompare(a.fecha || '');
    if (dateCmp !== 0) return dateCmp;
    const aId = a._movimientoId || '';
    const bId = b._movimientoId || '';
    if (aId && bId) return bId.localeCompare(aId);
    if (aId) return -1;
    if (bId) return 1;
    return (b._idx || 0) - (a._idx || 0);
  });
  return movimientos;
}

/* ───────────────────────────────────────────────────────────────
   SECCIÓN: Motor de filtros de movimientos (búsqueda / tipo / fechas)
   ─────────────────────────────────────────────────────────────── */
// `limite`: cuántas filas se pintan (paginación «Mostrar más»). Con 5 años de datos una cuenta llega a ~7.000 filas y pintarlas todas
// (≈ 17 nodos por fila → 120.000 nodos) tardaba ~300 ms en un PC; en un celular, varios segundos. Cualquier cambio de filtro vuelve a la primera página.
export const MOVIMIENTOS_PAGINA = 100;
export const _movimientosFilters = {}; // { cuentaKey: { q:'', tipo:'todos', desde:'', hasta:'', limite: MOVIMIENTOS_PAGINA } }

export function _getMovimientosFilter(cuentaKey) {
  if (!_movimientosFilters[cuentaKey]) _movimientosFilters[cuentaKey] = { q: '', tipo: 'todos', desde: '', hasta: '', limite: MOVIMIENTOS_PAGINA };
  return _movimientosFilters[cuentaKey];
}

export function renderMovimientosFiltros(elId, cuentaKey, movimientos, accentColor) {
  const wrap = document.getElementById(elId);
  if (!wrap) return;
  const f = _getMovimientosFilter(cuentaKey);

  // Tipos presentes en los movimientos
  const tiposPresentes = new Set(movimientos.map(m => m.tipo));
  const tiposConfig = [
    { val: 'todos', label: 'Todos' },
    { val: 'ingreso', label: 'Ingreso' },
    { val: 'salida_manual', label: 'Retiro' },
    { val: 'gasto', label: 'Gasto' },
    { val: 'transferencia', label: 'Transferencia' },
    { val: 'prestamo', label: 'Préstamo' },
    { val: 'abono', label: 'Abono' },
    { val: 'alcancia', label: 'Alcancía' },
  ].filter(t => t.val === 'todos' || tiposPresentes.has(t.val));

  wrap.innerHTML = html`
    <div class="movs-search-wrap">
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input type="text" class="movs-search-input" placeholder="Buscar movimiento..." value="${f.q}">
    </div>
    <div class="movs-tipo-chips">
      ${tiposConfig.map(t => html`<div class="movs-chip${f.tipo===t.val?' active':''}" ${raw(Events.attr('cuentas:movimientosOnTipo', t.val, cuentaKey))}>${t.label}</div>`)}
    </div>
    <div class="movs-fecha-row">
      <span class="movs-fecha-label">Desde</span>
      <input type="date" class="movs-fecha-desde" value="${f.desde}">
      <span class="movs-fecha-label">Hasta</span>
      <input type="date" class="movs-fecha-hasta" value="${f.hasta}">
      ${(f.desde||f.hasta)?html`<button ${raw(Events.attr('cuentas:movimientosLimpiarFechas', cuentaKey))} class="cuenta-movs-limpiar">Limpiar fechas</button>`:''}
    </div>
  `;
  // Reemplaza los oninput/onchange inline (CSP los bloquea). Delegado,
  // enganchado una sola vez por wrap. El wrap de la cuenta simple
  // (movs-filtros-cuenta) lo comparten Nequi, Efectivo y las personalizadas, así que su
  // cuentaKey cambia entre renders: los listeners leen wrap._movimientosKey (se actualiza en cada
  // render) en vez de cerrar sobre cuentaKey — igual que el bug de `items` en
  // renderAttencion() (Inicio), cerrar sobre un valor que cambia dejaría filtrando la cuenta
  // equivocada.
  wrap._movimientosKey = cuentaKey;
  if(!wrap._movimientosFiltrosHooked){
    wrap._movimientosFiltrosHooked = true;
    wrap.addEventListener('input', (e)=>{
      if(e.target.classList.contains('movs-search-input')) _movimientosOnSearch(e.target, wrap._movimientosKey);
    });
    wrap.addEventListener('change', (e)=>{
      if(e.target.classList.contains('movs-fecha-desde')) _movimientosOnFecha('desde', e.target.value, wrap._movimientosKey);
      else if(e.target.classList.contains('movs-fecha-hasta')) _movimientosOnFecha('hasta', e.target.value, wrap._movimientosKey);
    });
  }
}

export function _movimientosOnSearch(input, cuentaKey) {
  const f = _getMovimientosFilter(cuentaKey); f.q = input.value; f.limite = MOVIMIENTOS_PAGINA;
  _movimientosRefresh(cuentaKey);
}
export function _movimientosOnTipo(tipo, cuentaKey) {
  const f = _getMovimientosFilter(cuentaKey); f.tipo = tipo; f.limite = MOVIMIENTOS_PAGINA;
  _movimientosRefresh(cuentaKey);
}
export function _movimientosOnFecha(campo, val, cuentaKey) {
  const f = _getMovimientosFilter(cuentaKey); f[campo] = val; f.limite = MOVIMIENTOS_PAGINA;
  _movimientosRefresh(cuentaKey);
}
export function _movimientosLimpiarFechas(cuentaKey) {
  const f = _getMovimientosFilter(cuentaKey);
  f.desde = ''; f.hasta = ''; f.limite = MOVIMIENTOS_PAGINA;
  _movimientosRefresh(cuentaKey);
}
export function _movimientosMas(cuentaKey) {
  const f = _getMovimientosFilter(cuentaKey);
  f.limite = (f.limite || MOVIMIENTOS_PAGINA) + MOVIMIENTOS_PAGINA;
  _movimientosRefresh(cuentaKey);
}

export function _movimientosRefresh(cuentaKey) {
  // La clave de los filtros es la fuente de la cuenta ('cuenta:ID'): se vuelve a pintar su detalle.
  if (esFuenteCuenta(cuentaKey)) renderDetalleCuenta(cuentaKey);
}

export function _movimientosAplicarFiltro(movimientos, cuentaKey) {
  const f = _getMovimientosFilter(cuentaKey);
  let res = movimientos;
  if (f.tipo && f.tipo !== 'todos') res = res.filter(m => m.tipo === f.tipo);
  if (f.q && f.q.trim()) {
    const q = f.q.trim().toLowerCase();
    res = res.filter(m => (m.desc||'').toLowerCase().includes(q) || (m.nota||'').toLowerCase().includes(q) || (m.fecha||'').includes(q));
  }
  if (f.desde) res = res.filter(m => (m.fecha||'') >= f.desde);
  if (f.hasta) res = res.filter(m => (m.fecha||'') <= f.hasta);
  return res;
}

export function renderMovimientosCuenta(elId, movimientos, accentColor, cuentaKey, filtrosElIdExplicito) {
  const el = document.getElementById(elId);
  if (!el) return;

  // Sin movimientos no hay nada que titular ni filtrar: el CSS oculta título y filtros del bloque y queda solo el estado vacío.
  const bloque = el.closest('.cuenta-movs-bloque');
  if (bloque) bloque.classList.toggle('cuenta-movs-bloque-vacio', !movimientos.length);

  // Render filtros (aunque no haya movs: quedan ocultos por el bloque vacío, y listos cuando aparezca el primero)
  const filtrosElId = filtrosElIdExplicito || ('movs-filtros-' + (cuentaKey || ''));
  if (cuentaKey) renderMovimientosFiltros(filtrosElId, cuentaKey, movimientos, accentColor);

  // Aplicar filtros
  const filtrados = cuentaKey ? _movimientosAplicarFiltro(movimientos, cuentaKey) : movimientos;

  if (!movimientos.length) {
    el.innerHTML = emptyInline('No hay movimientos registrados en esta cuenta.');
    return;
  }
  if (!filtrados.length) {
    el.innerHTML = '<div class="cuenta-movs-sin-res">Sin resultados para esos filtros.</div>';
    return;
  }

  // Paginación: solo en el detalle de una cuenta (su refresco repinta con el nuevo límite); las demás vistas pintan todo como antes.
  const paginar = !!cuentaKey && esFuenteCuenta(cuentaKey);
  const visibles = paginar ? filtrados.slice(0, _getMovimientosFilter(cuentaKey).limite || MOVIMIENTOS_PAGINA) : filtrados;
  const faltan = filtrados.length - visibles.length;
  el.innerHTML = html`${visibles.map(m => {
    const esSalida = m.tipo === 'salida_manual' || m.tipo === 'gasto';
    const esApertura = m.tipo === 'apertura';
    const esPositivo = esApertura ? true : esSalida ? false : m.monto > 0;
    const claseMonto = esApertura ? 'c-blue' : esPositivo ? 'c-green' : 'c-red';
    const signo = esApertura ? '' : esPositivo ? '+' : '−';
    const tipoLabel = { gasto: 'Gasto', ingreso: 'Ingreso', apertura: 'Apertura', prestamo: 'Préstamo', abono: 'Abono', alcancia: 'Alcancía', mesada: 'Mesada', transferencia: 'Transferencia', salida_manual: 'Retiro' }[m.tipo] || m.tipo;
    const bgLabel = esApertura ? 'bg-blue' : esPositivo ? 'bg-green' : m.tipo === 'gasto' || m.tipo === 'salida_manual' ? 'bg-red' : m.tipo === 'transferencia' ? 'bg-blue' : 'bg-amber';
    const dataId = m._movimientoId ? html`data-movimiento-id="${m._movimientoId}"` : '';
    const dataTipo = html`data-movimiento-tipo="${m.tipo}"`;
    const dataFuente = m._fuenteOrigen ? html`data-movimiento-fuente="${m._fuenteOrigen}"` : '';
    const dataDestino = m._fuenteDestino ? html`data-movimiento-destino="${m._fuenteDestino}"` : '';
    const dataMonto = m._alcanciaOculto ? '' : html`data-movimiento-monto="${Math.abs(m.monto)}"`; // fila de Alcancía: el monto no va ni al DOM
    const dataFuenteReal = m.fuente ? html`data-movimiento-fuente-real="${m.fuente}"` : '';
    const dataFecha = html`data-movimiento-fecha="${m.fecha}"`;
    const dataOrigen = m._origen ? html`data-movimiento-origen="${m._origen}"` : '';
    const dataOtras = m._otrasCuentas ? html`data-movimiento-otras="${JSON.stringify(m._otrasCuentas)}"` : '';
    const esSecundarioHistorial = !!m._secundario;
    // Una fila secundaria se puede borrar desde la cuenta si hay sección dueña a la que delegar (movimientos.js: _duenoDeFilaSecundaria).
    const puedeEliminar = !!m._movimientoId && (!esSecundarioHistorial || _filaSecundariaTieneDueno(m._movimientoId));
    // Depósito a la alcancía: la fila se ve (para saber que salió/entró plata) pero el monto va
    // oculto (tampoco se escribe data-movimiento-monto) y no abre el detalle, que mostraría monto y
    // saldos antes/después. Sin botón eliminar (siempre _secundario). El Antes/Después de las
    // OTRAS filas no depende del DOM sino de getMovimientosCuenta(), que sí incluye estas filas.
    const alcanciaOculto = !!m._alcanciaOculto;
    const puedeVerDetalle = !!m.fuente && !alcanciaOculto;
    return filaMovimiento({
      clase: puedeVerDetalle ? 'gasto-item-click' : '',
      attrs: html`${dataId} ${dataTipo} ${dataFuente} ${dataDestino} ${dataMonto} ${dataFuenteReal} ${dataFecha} ${dataOrigen} ${dataOtras} ${puedeVerDetalle ? raw('data-cuenta-key="'+escHtml(cuentaKey)+'" data-action="core:abrirDetalleMovimiento"') : ''}`,
      nombreClase: 'row-name gasto-nombre-fila',
      nombre: m.desc,
      nombreExtra: esSecundarioHistorial ? html`<span class="cuenta-chip-auto"><svg aria-hidden="true" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>Automático</span>` : '',
      sub: m.fecha || '—',
      subClase: 'cuenta-mov-fecha',
      montoHtml: alcanciaOculto
                ? html`<div title="Monto oculto — se ve dentro de Alcancía" class="cuenta-monto-oculto"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="6" viewBox="0 0 32 6" fill="currentColor" role="img" aria-label="Monto oculto" class="cuenta-svg-block"><circle cx="2" cy="3" r="2"/><circle cx="11.3333" cy="3" r="2"/><circle cx="20.6667" cy="3" r="2"/><circle cx="30" cy="3" r="2"/></svg></div>`
                : html`<div class="cuenta-monto ${claseMonto}">${signo} ${fmt(Math.abs(m.monto))}</div>`,
      acciones: puedeEliminar ? html`<button type="button" class="btn-icon cuenta-btn-del" data-action="core:eliminarMovimiento" data-stop-propagation="true" title="Eliminar movimiento"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg></button>` : esSecundarioHistorial && m._movimientoId ? html`<span title="Generado automáticamente — elimínalo desde ${m._origenSeccion||'la sección de origen'}" class="cuenta-mov-lock"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>` : '',
      meta: html`
        ${alcanciaOculto ? '' : html`<span class="badge badge-xs ${bgLabel}">${tipoLabel}</span>`}
        ${(m._alcanciaOculto || m._origen === 'Alcancía oculta') ? html`<span class="badge badge-xs cuenta-badge-alc"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ico-inline"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Alcancía</span>` : ''}
        ${(()=>{ const cn=getCajitaNombre(m.fuente); return cn?html`<span class="badge badge-xs bg-nu">${cn}</span>`:''; })()}
        ${m.cat ? html`<span class="badge badge-xs bg-blue">${m.cat}</span>` : ''}
        ${m.nota ? html`<span class="cuenta-mov-nota">${m.nota}</span>` : ''}
        ${m.tipo === 'transferencia' && m._fuenteDestino ? html`<span class="cuenta-transf-destino"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" class="cuenta-transf-ico"><path fill-rule="evenodd" d="M1 11.5a.5.5 0 0 0 .5.5h11.793l-3.147 3.146a.5.5 0 0 0 .708.708l4-4a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 11H1.5a.5.5 0 0 0-.5.5zm14-7a.5.5 0 0 1-.5.5H2.707l3.147 3.146a.5.5 0 1 1-.708.708l-4-4a.5.5 0 0 1 0-.708l4-4a.5.5 0 1 1 .708.708L2.707 4H14.5a.5.5 0 0 1 .5.5z"/></svg> ${fuenteLabel(m._fuenteDestino||m._fuenteOrigen)}</span>` : ''}`
    });
  })}${faltan > 0 ? html`<button type="button" ${raw(Events.attr('cuentas:movimientosMas', cuentaKey))} class="cuenta-movs-limpiar">Mostrar más (${faltan} restantes)</button>` : ''}`;
}

/* ───────────────────────────────────────────────────────────────
   SECCIÓN: Agregar dinero / saldo inicial-apertura / restar dinero /
   entró-salió plata en Nu / transferir entre cuentas
   ─────────────────────────────────────────────────────────────── */
/* ---- AGREGAR DINERO ---- */
export let agregarDineroFuente='';

export function abrirAgregarDinero(fuente,nombre){
  save();
  agregarDineroFuente=fuente;
  const label=nombre||fuenteLabel(fuente);
  document.getElementById('agregarDineroTitle').textContent='Agregar a '+label;
  const actual=getSaldoFuente(fuente);
  document.getElementById('agregarDineroSaldoActual').textContent=fmt(actual);
  document.getElementById('agregarDineroMonto').value='';
  document.getElementById('agregarDineroDesc').value='';
  document.getElementById('agregarDineroFecha').value=hoy();
  const _xa=document.getElementById('agregarDineroEsExtra'); if(_xa)_xa.checked=false;
  const agregarDineroNotaEl=document.getElementById('agregarDineroNota');
  if(agregarDineroNotaEl)agregarDineroNotaEl.value='';
  document.getElementById('agregarDineroPreview').textContent='';
  // Reset apertura toggle
  const checkbox=document.getElementById('agregarDineroEsApertura');
  if(checkbox){checkbox.checked=false;}
  const lbl=document.getElementById('agregarDineroDescLabel');
  if(lbl)lbl.innerHTML='¿De dónde viene esta plata? <span class="c-red">*</span>';
  const inp=document.getElementById('agregarDineroDesc');
  if(inp)inp.placeholder='Ej: Mesada, regalo, venta, sueldo...';
  openSheet('agregar-dinero');
  focusSheetField('agregarDineroDesc');
}

/* ---- SALDO INICIAL / APERTURA — núcleo reutilizable ----
   Cualquier sheet que agregue dinero a una fuente (cuenta, cajita, etc.)
   y quiera ofrecer el toggle "Es saldo inicial" debe usar estas 2 funciones
   en vez de reimplementar el comportamiento:
     1) _aperturaToggleUI(ids)   -> maneja el cambio de label/placeholder al marcar/desmarcar
     2) registrarEntradaConApertura(...) -> aplica el saldo + crea el movimiento correcto
   Así, agregar un nuevo sheet con este patrón es solo: poner el wrap HTML
   (copiando el de agregarDineroAperturaWrap), darle ids propios, y llamar estas 2 funciones. */

export function _aperturaToggleUI(ids){
  // ids = {checkbox, lbl, inp, notaPlaceholder, descPlaceholder}
  const checkbox=document.getElementById(ids.checkbox);
  if(!checkbox)return;
  const lbl=ids.lbl?document.getElementById(ids.lbl):null;
  const inp=ids.inp?document.getElementById(ids.inp):null;
  const notaPh=ids.notaPlaceholder||'Ej: Ahorros de varios meses...';
  const descPh=ids.descPlaceholder||'Ej: Mesada, regalo, venta, sueldo...';
  if(checkbox.checked){
    if(lbl)lbl.innerHTML='Nota opcional <span class="cuenta-nota-opc">(ej: ahorros de varios meses)</span>';
    if(inp)inp.placeholder=notaPh;
  } else {
    if(lbl)lbl.innerHTML='¿De dónde viene esta plata? <span class="c-red">*</span>';
    if(inp)inp.placeholder=descPh;
  }
}

export function registrarEntradaConApertura(fuente,monto,fecha,desc,esApertura,nota,extraordinario){
  // Aplica el monto a la fuente y registra el movimiento con el tipo correcto.
  // Devuelve la descripción final (por si el caller la necesita para toasts/log).
  // `nota` es opcional — ver auditoria-tecnica.md / guia-estilo-sheets.md
  //: el campo Nota de estos sheets existía en el HTML desde antes
  // pero nunca se leía ni se guardaba en el movimiento.
  if(!S.movimientos)S.movimientos=[];
  let movimiento;
  if(esApertura){
    movimiento=crearMovimientoApertura(monto,fecha,desc);
    movimiento.fuente=fuente;
  } else {
    movimiento={id:uid(),tipo:'entrada',clase:'ingreso',fuente,monto,fecha,desc:desc||''};
  }
  if(nota)movimiento.nota=nota;
  if(extraordinario&&!esApertura)movimiento.extraordinario=true;
  S.movimientos.push(movimiento);
  sumarFuente(fuente,monto,_origenLibroCta(movimiento.id)); // el saldo se aplica una vez creado el movimiento, para que el libro apunte a su id
  return movimiento.desc;
}

export function registrarSalida(fuente,monto,fecha,desc,nota){
  // Simétrico a registrarEntradaConApertura: descuenta de la fuente y registra
  // el movimiento de salida manual. Cualquier sheet que reste dinero de una
  // fuente (cuenta, cajita, etc.) debe usar esto en vez de reimplementar
  // descontarFuente + push manual a S.movimientos.
  // `nota` es opcional — ver nota en registrarEntradaConApertura de arriba.
  if(!S.movimientos)S.movimientos=[];
  // clase 'gasto': plata que sale del patrimonio sin pasar por un gasto registrado (simétrico a sumar dinero = ingreso;
  // en la práctica se usa para cuadrar la diferencia entre lo registrado y lo real). Cuenta en Periodo.gastosDelMes.
  const movimiento={id:uid(),tipo:'salida_manual',clase:'gasto',fuente,monto,fecha,desc:desc||''};
  if(nota)movimiento.nota=nota;
  S.movimientos.push(movimiento);
  descontarFuente(fuente,monto,_origenLibroCta(movimiento.id));
  return movimiento.desc;
}

export function toggleAgregarDineroApertura(){
  _aperturaToggleUI({checkbox:'agregarDineroEsApertura',lbl:'agregarDineroDescLabel',inp:'agregarDineroDesc'});
}

document.addEventListener('input',function(e){
  if(e.target.id==='agregarDineroMonto'){
    const v=parseMoney(e.target.value)||0;
    const actual=getSaldoFuente(agregarDineroFuente);
    const prev=document.getElementById('agregarDineroPreview');
    if(v>0){prev.textContent=fmt(actual)+' + '+fmt(v)+' = '+fmt(actual+v);prev.style.color='var(--accent)';}
    else{prev.textContent='';}
  }
});

export function confirmarAgregarDinero(){
  const v=parseMoney(document.getElementById('agregarDineroMonto').value)||0;
  const desc=document.getElementById('agregarDineroDesc').value.trim();
  const fecha=document.getElementById('agregarDineroFecha').value||hoy();
  const nota=document.getElementById('agregarDineroNota')?.value.trim()||'';
  const esApertura=document.getElementById('agregarDineroEsApertura')?.checked||false;
  if(!esApertura&&!desc){toast('Describe de dónde viene esta plata','err');return;}
  if(!v){toast('Ingresa un monto válido','err');return;}
  if(!agregarDineroFuente)return;
  // Los intereses de una cajita se materializan solos al sumar (sumarFuente, js/core/cuentas-fuentes.js).
  const descFinal=registrarEntradaConApertura(agregarDineroFuente,v,fecha,desc,esApertura,nota,document.getElementById('agregarDineroEsExtra')?.checked||false);
  save();
  closeSheet('agregar-dinero');
  refresh();
  agregarDineroFuente='';
toast(fmt(v) + (esApertura?' registrado como saldo inicial':' agregado — ' + descFinal), 'ok');
}

export function openSheet_agregarDineroMenu(){
  poblarFuente('agregarDineroMenuDestino');
  // Replace options with all accounts including all cajitas (sin tarjetas de crédito — no son destino válido)
  const sel=document.getElementById('agregarDineroMenuDestino');
  const fuentes=getFuentesSinTC();
  sel.innerHTML=html`${fuentes.map(f=>html`<option value="${f.val}">${f.label}</option>`)}`;
  actualizarAgregarDineroMenuSaldo();
  document.getElementById('agregarDineroMenuMonto').value='';
  document.getElementById('agregarDineroMenuDesc').value='';
  document.getElementById('agregarDineroMenuFecha').value=hoy();
  const _xm=document.getElementById('agregarDineroMenuEsExtra'); if(_xm)_xm.checked=false;
  const agregarDineroMenuNotaEl=document.getElementById('agregarDineroMenuNota');
  if(agregarDineroMenuNotaEl)agregarDineroMenuNotaEl.value='';
  document.getElementById('agregarDineroMenuPreview').textContent='';
}

export function actualizarAgregarDineroMenuSaldo(){
  const fuente=document.getElementById('agregarDineroMenuDestino').value;
  const actual=getSaldoFuente(fuente);
  document.getElementById('agregarDineroMenuSaldo').textContent='Saldo actual: '+fmt(actual);
  actualizarAgregarDineroMenuPreview();
}

export function actualizarAgregarDineroMenuPreview(){
  const fuente=document.getElementById('agregarDineroMenuDestino').value;
  const v=parseMoney(document.getElementById('agregarDineroMenuMonto').value)||0;
  const actual=getSaldoFuente(fuente);
  const prev=document.getElementById('agregarDineroMenuPreview');
  if(v>0){prev.textContent=fmt(actual)+' + '+fmt(v)+' = '+fmt(actual+v);prev.style.color='var(--accent)';}
  else{prev.textContent='';}
}

export function confirmarAgregarDineroMenu(){
  const fuente=document.getElementById('agregarDineroMenuDestino').value;
  const v=parseMoney(document.getElementById('agregarDineroMenuMonto').value)||0;
  const desc=document.getElementById('agregarDineroMenuDesc').value.trim();
  const fecha=document.getElementById('agregarDineroMenuFecha').value||hoy();
  const nota=document.getElementById('agregarDineroMenuNota')?.value.trim()||'';
  if(!desc){toast('Describe de dónde viene esta plata','err');return;}
  if(!v||!fuente)return;
  // Registrar movimiento de entrada
  if(!S.movimientos)S.movimientos=[];
  const _movimientoAgregarDineroMenu={id:uid(),tipo:'entrada',clase:'ingreso',fuente,monto:v,fecha,desc};
  if(nota)_movimientoAgregarDineroMenu.nota=nota;
  if(document.getElementById('agregarDineroMenuEsExtra')?.checked)_movimientoAgregarDineroMenu.extraordinario=true;
  S.movimientos.push(_movimientoAgregarDineroMenu);
  sumarFuente(fuente,v,_origenLibroCta(_movimientoAgregarDineroMenu.id));
  save();
  closeSheet('agregar-dinero-menu');
  refresh();
  toast(fmt(v) + ' agregado — ' + desc, 'ok');
}


/* ---- SALDO INICIAL / APERTURA ---- */
export let _eaFuente=''; // fuente de la cuenta cuyo saldo inicial se corrige

export function getAperturaMovimiento(fuente){
  // Busca el movimiento de apertura de S.movimientos de la cuenta
  // (registrado desde el banner "Registrar saldo inicial" o desde el toggle
  // del sheet "Agregar dinero").
  return (S.movimientos||[]).find(m=>m.fuente===fuente&&m.tipo==='apertura');
}

export function renderBannerApertura(fuente,opts){
  // opts.elId: id explícito del contenedor. Necesario para 'cuenta:ID' — el
  // default 'banner-apertura-'+fuente le metería el ':' del id de la cuenta
  // al id del elemento, y de todas formas la pantalla de cuenta es una sola
  // plantilla reusada (no un div por cuenta).
  const elId=(opts&&opts.elId)||('banner-apertura-'+fuente);
  const el=document.getElementById(elId);
  if(!el)return;
  // Config "Saldo inicial" (cfg-corregirSaldo, ver index.html/configuracion.js):
  // el toggle decía en su descripción "Muestra el banner de saldo inicial en
  // las cuentas" pero renderBannerApertura() no lo estaba chequeando —
  // se agrega acá, aplicando parejo a todas las cuentas.
  if(S.modulos?.corregirSaldo===false){el.innerHTML='';return;}
  const movimiento=getAperturaMovimiento(fuente);
  if(movimiento){
    // Ya tiene saldo inicial — mostrar chip con valor y botón editar discreto
    el.innerHTML=html`<div class="cuenta-apertura">
      <div>
        <div class="cuenta-apertura-lbl">Saldo inicial registrado</div>
        <div class="cuenta-apertura-monto">${fmt(movimiento.monto)}</div>
      </div>
      <button type="button" ${raw(Events.attr('cuentas:abrirEditarApertura', fuente))} class="cuenta-apertura-corregir">Corregir</button>
    </div>`;
  } else {
    // No tiene saldo inicial — mostrar botón para registrarlo
    el.innerHTML=html`<div class="cuenta-apertura-vacia">
      <button type="button" ${raw(Events.attr('cuentas:abrirRegistrarApertura', fuente))} class="cuenta-apertura-registrar">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Registrar saldo inicial
      </button>
      <div class="cuenta-apertura-nota">Plata que ya tenías antes de usar la app</div>
    </div>`;
  }
}

export function abrirRegistrarApertura(fuente){
  // Abre el sheet normal de agregar dinero con el toggle de apertura ya marcado.
  const nombre=fuenteLabel(fuente);
  abrirAgregarDinero(fuente, nombre);
  // Forzar toggle activo después de que abra
  setTimeout(()=>{
    const checkbox=document.getElementById('agregarDineroEsApertura');
    if(checkbox&&!checkbox.checked){
      checkbox.checked=true;
      toggleAgregarDineroApertura();
    }
  },120);
}

export function abrirEditarApertura(fuente){
  _eaFuente=fuente;
  const movimiento=getAperturaMovimiento(fuente);
  const actual=movimiento?movimiento.monto:0;
  const nombre=fuenteLabel(fuente);
  document.getElementById('eaTitle').textContent='Corregir saldo inicial · '+nombre;
  document.getElementById('eaSaldoActual').textContent=fmt(actual);
  document.getElementById('eaMonto').value='';
  document.getElementById('eaPreview').textContent='';
  openSheet('editar-apertura');
  focusSheetField('eaMonto');
}

export function confirmarEditarApertura(){
  const nuevo=parseMoney(document.getElementById('eaMonto').value)||0;
  if(!nuevo){toast('Ingresa el nuevo saldo inicial','err');return;}
  const movimiento=getAperturaMovimiento(_eaFuente);
  const anterior=movimiento?movimiento.monto:0;
  const diff=nuevo-anterior;
  if(diff===0){toast('El valor es igual al actual','err');return;}
  // Ajustar saldo de la cuenta por la diferencia
  if(diff>0) sumarFuente(_eaFuente,diff,_origenLibroCta(movimiento?movimiento.id:'apertura:'+_eaFuente));
  else descontarFuente(_eaFuente,Math.abs(diff),_origenLibroCta(movimiento?movimiento.id:'apertura:'+_eaFuente,true));
  // Actualizar o crear el movimiento de apertura
  if(movimiento){
    movimiento.monto=nuevo;
    // No cambiamos mov.fecha (preserva la fecha original de creación de la cuenta),
    // pero registramos cuándo y por cuánto se ajustó: snapshotPatrimonio() usa esto
    // para que el cambio de patrimonio de HOY (el día de la corrección) también se
    // reste del cálculo de tendencia, igual que una apertura nueva.
    movimiento._ajustes=movimiento._ajustes||[];
    movimiento._ajustes.push({fecha:hoy(),monto:diff});
  } else {
    if(!S.movimientos)S.movimientos=[];
    const movimientoNuevo=crearMovimientoApertura(nuevo,hoy(),'Saldo inicial');
    movimientoNuevo.fuente=_eaFuente;
    S.movimientos.push(movimientoNuevo);
  }
  save();refresh();
  closeSheet('editar-apertura');
  toast('Saldo inicial actualizado a '+fmt(nuevo),'ok');
}

document.addEventListener('input',function(e){
  if(e.target.id==='eaMonto'){
    const movimiento=getAperturaMovimiento(_eaFuente);
    const anterior=movimiento?movimiento.monto:0;
    const nuevo=parseMoney(e.target.value)||0;
    const prev=document.getElementById('eaPreview');
    if(nuevo>0){
      const diff=nuevo-anterior;
      const signo=diff>=0?'+':'';
      prev.innerHTML=fmt(anterior)+' <i class="fa-solid fa-arrow-right cuenta-flecha"></i> '+fmt(nuevo)+(diff!==0?' ('+signo+fmt(diff)+')':'');
      prev.style.color=diff>0?'var(--accent)':diff<0?'var(--red)':'var(--text3)';
    } else {prev.textContent='';}
  }
});

/* ---- RESTAR DINERO ---- */
export let rdFuente='';

export function abrirRestarDinero(fuente,nombre){
  const motivo=_motivoSinRetiro(fuente);
  if(motivo){toast(motivo,'err',3500);return;}
  save();
  rdFuente=fuente;
  const label=nombre||fuenteLabel(fuente);
  document.getElementById('rdTitle').textContent='Retirar de '+label;
  const actual=getSaldoFuente(fuente);
  document.getElementById('rdSaldoActual').textContent=fmt(actual);
  document.getElementById('rdMonto').value='';
  document.getElementById('rdDesc').value='';
  document.getElementById('rdFecha').value=hoy();
  const rdNotaEl=document.getElementById('rdNota');
  if(rdNotaEl)rdNotaEl.value='';
  document.getElementById('rdPreview').textContent='';
  openSheet('restar-dinero');
  focusSheetField('rdDesc');
}

document.addEventListener('input',function(e){
  if(e.target.id==='rdMonto'){
    const v=parseMoney(e.target.value)||0;
    const actual=getSaldoFuente(rdFuente);
    const prev=document.getElementById('rdPreview');
    const resultado=actual-v;
    if(v>0){
      prev.textContent=fmt(actual)+' − '+fmt(v)+' = '+fmt(resultado);
      prev.style.color=resultado<0?'var(--red)':'var(--accent)';
    } else{prev.textContent='';}
  }
});

export function confirmarRestarDinero(){
  const v=parseMoney(document.getElementById('rdMonto').value)||0;
  const desc=document.getElementById('rdDesc').value.trim();
  const fecha=document.getElementById('rdFecha').value||hoy();
  const nota=document.getElementById('rdNota')?.value.trim()||'';
  if(!desc){toast('Describe en qué se gastó o a dónde fue','err');return;}
  if(!v){toast('Ingresa un monto válido','err');return;}
  if(!rdFuente)return;
  // Guarda de saldo. descontarFuente() recorta el saldo en 0, pero registrarSalida()
  // guarda el movimiento con el monto COMPLETO: restar más de lo que hay dejaba el saldo en 0 y el
  // historial diciendo que salió más plata de la que había, y al borrar ese movimiento
  // (sumarFuente(monto)) la cuenta recibía de más. Misma regla que Transferir: se compara en centavos.
  const _val=Plata.validarSalida(rdFuente,v);
  if(!_val.ok){toast(_val.motivo,'err',3500);return;}
  registrarSalida(rdFuente,v,fecha,desc,nota);
  save();refresh();
  closeSheet('restar-dinero');
  rdFuente='';
  toast('− '+fmt(v)+' retirado — '+desc,'salida');
}

/* ---- Botones "Mover a otra cuenta": solo activos si la cuenta tiene >= $1,00 ----
   Una cuenta sin saldo (o con centavos sueltos) no puede ser origen de una
   transferencia, así que el botón queda deshabilitado en vez de abrir un sheet
   que no se puede completar. Se re-evalúa cada vez que se pinta el detalle de
   la cuenta (renderDetalleCuenta / detalle de cuenta personalizada / de
   cajita), que es también lo que corre tras cada save()+refresh(). */
// Estado de cualquier botón de acción: deshabilitado (y con el motivo como título) o activo.
export function _setBtnEstado(btn, ok, motivo) {
  if (!btn) return;
  btn.disabled = !ok;
  btn.setAttribute('aria-disabled', ok ? 'false' : 'true');
  btn.style.opacity = ok ? '' : '.4';
  btn.style.cursor = ok ? '' : 'not-allowed';
  btn.title = ok ? '' : (motivo || '');
}

export function _setBtnTransferir(btn, ok) {
  _setBtnEstado(btn, ok, 'Necesitas al menos ' + fmt(FuentesFiltro.MIN.GENERAL) + ' en esta cuenta para moverla');
}

/* ---- Retirar dinero: solo con saldo ----
   Nequi, Efectivo, cuentas personalizadas (y cajitas) no pueden retirar con saldo 0: el botón sale deshabilitado y
   abrirRestarDinero() lo vuelve a comprobar. confirmarRestarDinero() sigue validando el monto contra el saldo. */
export const _MIN_RETIRO = 0.01; // cualquier saldo positivo (se compara en centavos, como el resto de FuentesFiltro)

export function _motivoSinRetiro(fuente) {
  return FuentesFiltro.puedeMover(fuente, _MIN_RETIRO) ? '' : 'No hay saldo para retirar en esta cuenta.';
}

export function actualizarBotonRetirar(btn, fuente) {
  const motivo = _motivoSinRetiro(fuente);
  _setBtnEstado(btn, !motivo, motivo);
}

export function actualizarBotonesTransferir() {
  // Cuenta simple abierta (todas menos las de ahorro, que tienen pantalla propia): un solo botón compartido
  const fuenteSimple = cuentaActual;
  if (fuenteSimple && !esCuentaAhorro(getCuentaDeFuente(fuenteSimple))) _setBtnTransferir(document.getElementById('btn-transferir-cuenta-det'), FuentesFiltro.puedeMover(fuenteSimple));
  // Cuentas con pantalla propia (ahorro: botón de la cuenta y de la cajita abierta)
  Object.values(CuentaPantallas).forEach(p => { if (p.actualizarBotones) p.actualizarBotones(); });
}

/* ---- TRANSFERIR ENTRE CUENTAS ---- */
export function abrirTransferir(origenSugerido) {
  // Populate both selects (sin tarjetas de crédito — no son cuentas líquidas)
  const fuentes = getFuentesSinTC();
  // El origen solo lista cuentas con saldo >= $1,00 (FuentesFiltro, js/core/fuentes-filtro.js):
  // de una cuenta en $0 — o con centavos sueltos — no puede salir plata. El destino NO se
  // filtra por saldo: la plata entra, y una cuenta vacía es un destino perfectamente válido.
  const fuentesOrigen = FuentesFiltro.filtrar(fuentes, FuentesFiltro.PRESET.SALIDA);
  // Sin ninguna cuenta con saldo no hay nada que transferir: se avisa en vez de abrir un sheet
  // inutilizable (cubre también el botón del menú "+" y el "Transferir" de "Sumar dinero").
  if (!fuentesOrigen.length) {
    toast('No tienes ninguna cuenta con al menos ' + fmt(FuentesFiltro.MIN.GENERAL) + ' para transferir', 'err', 3500);
    return;
  }
  document.getElementById('tr_origen').innerHTML = html`${fuentesOrigen.map(f => html`<option value="${f.val}">${f.label}</option>`)}`;
  // Pre-select suggested origin if provided y tiene saldo
  if (origenSugerido && fuentesOrigen.some(f => f.val === origenSugerido)) {
    document.getElementById('tr_origen').value = origenSugerido;
  }
  // El destino nunca puede ofrecer la cuenta ya elegida como origen — misma
  // mecánica de exclusión mutua que usan las filas de Dividir (ver
  // splitActualizarOpciones en js/core/split.js), acá para los dos selects
  // fijos de Transferir en vez de un número variable de filas.
  _trPodarSelect('tr_destino', fuentes, document.getElementById('tr_origen').value);
  document.getElementById('tr_monto').value = '';
  document.getElementById('tr_nota').value = '';
  const trFechaEl = document.getElementById('tr_fecha');
  if (trFechaEl) trFechaEl.value = hoy();
  document.getElementById('tr_preview').textContent = '';
  actualizarTransfPreview();
  openSheet('transferir');
  focusSheetField('tr_monto');
}

// Reconstruye el <select> #selId a partir de `fuentes` (ya filtrada por
// saldo si corresponde a ese select), quitando la opción cuyo value sea
// `valExcluir` — la cuenta ya elegida en el OTRO select. Si la selección
// vigente sigue disponible, se conserva; si era justo la que se acaba de
// excluir, cae a la primera opción que quede. Mismo patrón que
// splitActualizarOpciones() (js/core/split.js) para las filas de Dividir,
// aplicado acá a los dos selects fijos de Transferir en vez de N filas.
export function _trPodarSelect(selId, fuentes, valExcluir) {
  const sel = document.getElementById(selId);
  if (!sel) return;
  const valorActual = sel.value;
  const opts = fuentes.filter(f => f.val !== valExcluir);
  sel.innerHTML = html`${opts.map(f => html`<option value="${f.val}">${f.label}</option>`)}`;
  if (opts.some(f => f.val === valorActual)) sel.value = valorActual;
  else if (opts.length) sel.selectedIndex = 0;
}

// Al cambiar el origen, el destino no puede seguir ofreciendo esa cuenta.
export function _trOrigenCambio() {
  _trPodarSelect('tr_destino', getFuentesSinTC(), document.getElementById('tr_origen').value);
  actualizarTransfPreview();
}
// Al cambiar el destino, el origen (ya limitado a cuentas con saldo, ver
// FuentesFiltro.PRESET.SALIDA) tampoco puede seguir ofreciendo esa cuenta.
export function _trDestinoCambio() {
  const fuentesOrigen = FuentesFiltro.filtrar(getFuentesSinTC(), FuentesFiltro.PRESET.SALIDA);
  _trPodarSelect('tr_origen', fuentesOrigen, document.getElementById('tr_destino').value);
  actualizarTransfPreview();
}

// ── Validación de Transferir — UNA sola función, sin DOM ─────────────────────
// Reglas: solo entre cajitas de una cuenta de ahorro se pueden mover
// centavos. Si el origen o el destino es una cuenta normal, el monto tiene que ser un número entero
// de pesos. Si una cuenta de EFECTIVO participa, el mínimo es $50 (la moneda más pequeña que existe).
// pasó de validar solo el monto (_trValidarMonto) a validar TODA la
// transferencia, para que la vista previa y la confirmación digan lo mismo y
// la regla se pueda probar sin abrir el sheet (tests/transferir.test.js).
//
//   validarTransferencia({ origen, destino, monto, saldoOrigen, etiquetaOrigen })
//     → { ok: true }
//     → { ok: false, codigo, mensaje }
//
//   codigo:  'falta_cuenta' | 'mismo' | 'sin_monto' | 'monto' | 'saldo'
//   etiquetaOrigen: texto para el aviso de saldo. Quien llama lo escapa
//     (toast() no escapa — patrón del proyecto: se escapa al interpolar).
//   saldoOrigen: si no es un número finito, no se valida el saldo (así la
//     vista previa puede validar la forma antes de leer saldos).
// El orden de las comprobaciones es parte del contrato: lo que se avisa primero
// es lo que el usuario debe corregir primero.
export const TR_MIN_EFECTIVO = 50;
export function validarTransferencia({ origen, destino, monto, saldoOrigen, etiquetaOrigen } = {}) {
  const fallo = (codigo, mensaje) => ({ ok: false, codigo, mensaje });
  if (!origen || !destino) return fallo('falta_cuenta', 'Elige origen y destino');
  if (origen === destino) return fallo('mismo', 'El origen y destino deben ser diferentes');
  // Number.isFinite también deja fuera NaN e Infinity; monto <= 0 deja fuera los
  // negativos (descontarFuente con un monto negativo SUMARÍA al origen).
  if (typeof monto !== 'number' || !Number.isFinite(monto) || !(monto > 0)) {
    return fallo('sin_monto', 'Ingresa un monto válido');
  }
  const centavos = Math.round(monto * 100);
  if (centavos <= 0) return fallo('sin_monto', 'Ingresa un monto válido');
  const esCajita = v => typeof v === 'string' && Fuente.esCajita(v);
  const esEfectivo = v => { const c = getCuentaDeFuente(v); return !!c && c.tipo === 'efectivo'; };
  const involucraEfectivo = esEfectivo(origen) || esEfectivo(destino);
  const soloCajitas = esCajita(origen) && esCajita(destino);
  if (!soloCajitas && centavos % 100 !== 0) {
    return fallo('monto', involucraEfectivo
      ? 'El efectivo no tiene centavos: usa un monto entero (ej. ' + fmt(TR_MIN_EFECTIVO) + ')'
      : 'Solo entre cajitas de una cuenta de ahorro se pueden mover centavos: usa un monto entero de pesos');
  }
  if (involucraEfectivo && centavos < TR_MIN_EFECTIVO * 100) {
    return fallo('monto', 'El mínimo para mover plata desde o hacia Efectivo es ' + fmt(TR_MIN_EFECTIVO));
  }
  if (typeof saldoOrigen === 'number' && Number.isFinite(saldoOrigen)
      && centavos > Math.round(saldoOrigen * 100)) {
    return fallo('saldo', 'Saldo insuficiente en ' + (etiquetaOrigen || 'el origen') + '. Disponible: ' + fmt(saldoOrigen)); // mismo formato que Plata.validarSalida
  }
  return { ok: true };
}

export function actualizarTransfPreview() {
  const origen = document.getElementById('tr_origen').value;
  const destino = document.getElementById('tr_destino').value;
  const monto = parseMoney(document.getElementById('tr_monto').value) || 0;
  const saldoOrigen = getSaldoFuente(origen);
  const saldoDestino = getSaldoFuente(destino);

  // Update saldo hints
  const orEl = document.getElementById('tr_origen_saldo');
  const dsEl = document.getElementById('tr_destino_saldo');
  if (orEl) orEl.textContent = origen ? 'Disponible: ' + fmt(saldoOrigen) : '';
  if (dsEl) dsEl.textContent = destino ? 'Saldo actual: ' + fmt(saldoDestino) : '';

  const prev = document.getElementById('tr_preview');
  const v = validarTransferencia({ origen, destino, monto, saldoOrigen });
  // Avisos que se muestran en ámbar. 'falta_cuenta' y 'sin_monto' no avisan nada
  // todavía (el usuario aún no terminó de llenar el formulario). 'saldo' no corta
  // la vista previa: se muestran los saldos y el aviso rojo va al final.
  if (!v.ok && v.codigo !== 'saldo') {
    const avisa = v.codigo === 'mismo' || v.codigo === 'monto';
    prev.textContent = avisa ? v.mensaje : '';
    prev.style.color = 'var(--amber)';
    return;
  }
  const nuevoOrigen = saldoOrigen - monto;
  const nuevoDestino = saldoDestino + monto;
  const colorOrigen = nuevoOrigen < 0 ? 'var(--red)' : 'var(--accent)';
  prev.innerHTML = html`<span class="c-red">${fuenteLabel(origen)}: ${fmt(saldoOrigen)} <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="cuenta-svg-mid"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg> ${fmt(nuevoOrigen)}</span><br>
    <span class="c-green">${fuenteLabel(destino)}: ${fmt(saldoDestino)} <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="cuenta-svg-mid"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg> ${fmt(nuevoDestino)}</span>`;
  if (!v.ok) { // v.codigo === 'saldo' (los demás ya salieron arriba)
    prev.innerHTML = html`${raw(prev.innerHTML)}<br><span class="cuenta-prev-warn">Saldo insuficiente en ${fuenteLabel(origen)}</span>`;
  }
}

export function confirmarTransferir() {
  const origen = document.getElementById('tr_origen').value;
  const destino = document.getElementById('tr_destino').value;
  const monto = parseMoney(document.getElementById('tr_monto').value) || 0;
  const nota = document.getElementById('tr_nota').value.trim();
  const fecha = document.getElementById('tr_fecha')?.value || hoy();

  const saldoOrigen = getSaldoFuente(origen);
  const v = validarTransferencia({ origen, destino, monto, saldoOrigen, etiquetaOrigen: escHtml(fuenteLabel(origen)) });
  if (!v.ok) { toast(v.mensaje, 'err', v.codigo === 'monto' ? 3500 : undefined); return; }

  // Perform transfer
  const _trId = uid();
  // Plata.transferir valida ambos lados ANTES de tocar saldos (cuenta que ya no existe, archivada, de ahorro…): o se mueve todo o nada.
  const _movimiento = Plata.transferir(origen, destino, monto, { origenLibro: _origenLibroCta(_trId) });
  if (!_movimiento.ok) { toast(_movimiento.motivo, 'err', 3500); return; }

  // Save transfer record
  if (!S.transferencias) S.transferencias = [];
  S.transferencias.push({
    id: _trId,
    fecha,
    origen,
    destino,
    monto,
    nota
  });

  save(); refresh();
  closeSheet('transferir');
  toast(`${fmt(monto)} transferido de ${fuenteLabel(origen)} a ${fuenteLabel(destino)}`, 'ok', 3500);
}


/* ═══════════════════════════════════════════════════════════════
   Registro de acciones — Events.on / Events.registerAll
   (ver js/core/events.js). Todas las funciones ya existían con
   estos nombres; acá solo se conectan al despachador centralizado.
   ═══════════════════════════════════════════════════════════════ */
Events.registerAll('cuentas', {
  // Crear / editar / archivar cuentas
  selIconoNuevaCuenta: selIconoNuevaCuenta,
  alternarAhorroNuevaCuenta: alternarAhorroNuevaCuenta,
  abrirArchivadas,
  alternarOrdenCuentas,
  selColorNuevaCuenta: selColorNuevaCuenta,
  abrirOnboarding,
  reactivarCuenta,
  resetSheetNuevaCuenta: _resetSheetNuevaCuenta,
  // Motor de filtros de movimientos
  movimientosOnTipo: _movimientosOnTipo,
  movimientosLimpiarFechas: _movimientosLimpiarFechas,
  movimientosMas: _movimientosMas,
  // Saldo inicial / apertura
  abrirEditarApertura,
  abrirRegistrarApertura,
  // Transferir (usado en el HTML de screen-cuentas)
  abrirTransferir,
});

/* ───────────────────────────────────────────────────────────────
   WIRING redistribuido desde _initEventListeners() (index.html) —
   grupo "Cuentas", el más grande de los ~80 listeners originales. Mismo criterio
   que Mesada/Spotify/Gastos: código de nivel superior, sin envolver
   en DOMContentLoaded, porque este script carga con <script src>
   después de que todo el HTML estático de screen-cuentas y sus
   sheets ya existe en el documento (sin dependencia real de orden
   de carga — se verificó línea por línea, igual que en las
   redistribuciones anteriores).
   ─────────────────────────────────────────────────────────────── */

// --- Crear / editar cuentas ---
export const btnAgregarCuentaCustom = document.getElementById('btn-agregar-cuenta-custom');
if (btnAgregarCuentaCustom) btnAgregarCuentaCustom.addEventListener('click', abrirNuevaCuenta);
// Si el usuario escribe su propio nombre, el preset deja de sobrescribirlo al cambiar de banco.
export const _nuevaCuentaNombreInput = document.getElementById('nc_nombre');
if (_nuevaCuentaNombreInput) _nuevaCuentaNombreInput.addEventListener('input', () => { _nuevaCuentaNombreInput.dataset.auto = '0'; });
export const btnCrearCuentaCustom = document.getElementById('btn-crear-cuenta-custom');
if (btnCrearCuentaCustom) btnCrearCuentaCustom.onclick = crearCuenta;

// --- Agregar / restar dinero, editar apertura, transferir (confirmación) ---
export const btnAgregarDineroConf = document.getElementById('btn-confirmar-agregar-dinero');
if (btnAgregarDineroConf) btnAgregarDineroConf.addEventListener('click', confirmarAgregarDinero);
export const btnAgregarDineroMenuConf = document.getElementById('btn-confirmar-agregar-dinero-menu');
if (btnAgregarDineroMenuConf) btnAgregarDineroMenuConf.addEventListener('click', confirmarAgregarDineroMenu);
export const btnRdConf = document.getElementById('btn-confirmar-restar');
if (btnRdConf) btnRdConf.addEventListener('click', confirmarRestarDinero);
export const btnEaConf = document.getElementById('btn-confirmar-editar-apertura');
if (btnEaConf) btnEaConf.addEventListener('click', confirmarEditarApertura);
export const btnTrConf = document.getElementById('btn-confirmar-transferir');
if (btnTrConf) btnTrConf.addEventListener('click', confirmarTransferir);
export const btnSwitchTr = document.getElementById('btn-switch-to-transferir');
if (btnSwitchTr) btnSwitchTr.addEventListener('click', () => { closeSheet('agregar-dinero-menu'); abrirTransferir(); });

// --- Selector de cuentas (tarjetas de screen-cuentas + botón "volver") ---
// Un solo listener delegado para todas las cuentas del selector (el contenido se
// reescribe en cada renderSelectorCuentas(), el contenedor no).
export const _selectorCuentasLista = document.getElementById('selector-cuentas-lista');
if (_selectorCuentasLista) _selectorCuentasLista.addEventListener('click', e => {
  const item = e.target.closest('[data-fuente]');
  if (item) abrirCuenta(item.dataset.fuente);
});
// Arrastrar para ordenar (solo mientras el modo «Ordenar» está activo). Las flechas del teclado sobre el agarre mueven de a una.
if (_selectorCuentasLista && typeof Reordenable !== 'undefined' && typeof Reordenable.activar === 'function') Reordenable.activar(_selectorCuentasLista, {
  item: '[data-cuenta-id]',
  id: n => n.dataset.cuentaId,
  agarre: '.cuenta-ord-grip',
  activo: () => _ordenandoCuentas,
  onOrden: _aplicarOrdenArrastre,
  onTeclado: moverCuentaUI,
});
export const _archivadasLista = document.getElementById('archivadas-lista');
if (_archivadasLista) _archivadasLista.addEventListener('click', e => {
  const item = e.target.closest('[data-fuente]');
  if (item) abrirCuenta(item.dataset.fuente);
});
export const _volverDeArchivadas = document.getElementById('btn-volver-archivadas');
if (_volverDeArchivadas) _volverDeArchivadas.addEventListener('click', () => { _volverA = 'selector'; volverSelector(); });
document.querySelectorAll('.btn-volver-selector').forEach(btn => {
  btn.addEventListener('click', volverSelector);
});

// --- Cuenta simple (Nequi / Efectivo / personalizada): un listener delegado para todos los
// botones del detalle; la cuenta es la que esté abierta (cuentaActual) ---
export const _detalleSimple = document.getElementById('cuentas-detalle-simple');
export const _detalleAhorro = document.getElementById('cuentas-detalle-nu');
if (_detalleAhorro) _detalleAhorro.addEventListener('click', e => {
  const btn = e.target.closest('button[id]');
  if (btn) _accionAdministrarCuenta(btn.id);
});
if (_detalleSimple) _detalleSimple.addEventListener('click', e => {
  const btn = e.target.closest('button[id]');
  const fuente = cuentaActual;
  const d = btn && fuente ? _descriptorCuenta(fuente) : null;
  if (!d) return;
  if (btn.id === 'btn-agregar-cuenta-det') abrirAgregarDinero(fuente, d.nombre);
  else if (btn.id === 'btn-restar-cuenta-det') abrirRestarDinero(fuente, d.nombre);
  else if (btn.id === 'btn-transferir-cuenta-det') abrirTransferir(fuente);
  else _accionAdministrarCuenta(btn.id);
});

// --- Agregar dinero (menú combinado, selector de cuenta destino) ---
export const agregarDineroMenuDestino = document.getElementById('agregarDineroMenuDestino');
if (agregarDineroMenuDestino) agregarDineroMenuDestino.addEventListener('change', actualizarAgregarDineroMenuSaldo);
export const agregarDineroMenuMonto = document.getElementById('agregarDineroMenuMonto');
if (agregarDineroMenuMonto) agregarDineroMenuMonto.addEventListener('input', actualizarAgregarDineroMenuPreview);

// --- Transferir: selects y monto (preview en vivo + exclusión mutua origen/destino) ---
export const trOrigen = document.getElementById('tr_origen');
if (trOrigen) trOrigen.addEventListener('change', _trOrigenCambio);
export const trDestino = document.getElementById('tr_destino');
if (trDestino) trDestino.addEventListener('change', _trDestinoCambio);
export const trMonto = document.getElementById('tr_monto');
if (trMonto) trMonto.addEventListener('input', actualizarTransfPreview);

/* ---- WIRING de controles que no son data-action simples ----
   El wrapper de "toggle apertura" (agregarDineroAperturaWrap/nuMovimientoAperturaWrap) usa
   el patrón label-click-delegado: clic en cualquier parte de la fila activa
   el checkbox, y el checkbox detiene la propagación para no re-disparar el
   clic del wrapper. Ninguno de los dos es una acción con argumentos — es
   mecánica de UI — así que se conecta directo con addEventListener, mismo
   criterio ya usado en configuracion.js para data-modulo/inputs de archivo,
   en vez de pasar por el despachador de data-action.
   El 'change' de cada checkbox (antes onchange="toggleAgregarDineroApertura()" /
   onchange="_nuMovimientoToggleApertura()" inline en el HTML; el de Nu vive en nu.js) se agrega acá mismo. */
[['agregarDineroAperturaWrap','agregarDineroEsApertura',toggleAgregarDineroApertura]].forEach(([wrapId,checkboxId,onChangeFn])=>{
  const wrap=document.getElementById(wrapId);
  const checkbox=document.getElementById(checkboxId);
  if(wrap&&checkbox){
    wrap.addEventListener('click', () => checkbox.click());
    checkbox.addEventListener('click', e => e.stopPropagation());
    checkbox.addEventListener('change', onChangeFn);
  }
});

// abrirDetalleMovimiento() y eliminarMovimiento() son núcleo compartido por TODA
// la app (feed general de actividad, no solo cuentas) — quedaron en
// index.html, y se registran ahí mismo como 'core:abrirDetalleMovimiento' /
// 'core:eliminarMovimiento'. No se registran acá para no hacer parecer
// que este módulo es dueño de esas dos funciones.


/* ── Ciclo de vida de la UI (antes ramas dentro de openSheet/showScreen, navegacion.js) ───────────────────── */
Ui.hoja('agregar-dinero-menu', () => { save(); openSheet_agregarDineroMenu(); }, { key: 'cuentas-menu-agregar' });

Ui.pantalla('cuentas', () => {
  // Reflejar cambios hechos en otras pantallas: la cuenta abierta y la lista (las cajitas de Nu las pinta nu.js).
  if ((typeof cuentaActual !== 'undefined') && cuentaActual) renderDetalleCuenta(cuentaActual);
  renderSelectorCuentas();
  _abrirCuentaPorDefecto();
}, { key: 'cuentas-render' });

// Repintado con refresh() (js/core/refresh.js): el detalle de la cuenta abierta, y el selector con la pantalla Cuentas activa (las cajitas las repinta nu.js).
Refresh.registrar('cuentas-detalle', () => { if (cuentaActual) renderDetalleCuenta(cuentaActual); });
Refresh.registrar('cuentas-selector', renderSelectorCuentas, { pantalla: 'cuentas' });

registrarDueno('cuentas', { abrirCuenta, getMovimientosCuenta, renderDetalleCuenta, cuentaActual: () => cuentaActual }); // movimientos.js los llama al borrar y repintar

Ui.en('abrir-transferir', () => abrirTransferir(), { key: 'cuentas-transferir' }); // el menú «+» (eventos-base.js) lo pide por evento

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ _origenLibroCta, _consultaPcCuentas, MOVIMIENTOS_PAGINA, _movimientosFilters, _MIN_RETIRO, TR_MIN_EFECTIVO, btnAgregarCuentaCustom, _nuevaCuentaNombreInput, btnCrearCuentaCustom, btnAgregarDineroConf, btnAgregarDineroMenuConf, btnRdConf, btnEaConf, btnTrConf, btnSwitchTr, _selectorCuentasLista, _archivadasLista, _volverDeArchivadas, _detalleSimple, _detalleAhorro, agregarDineroMenuDestino, agregarDineroMenuMonto, trOrigen, trDestino, trMonto });
exponerVariables({ cuentaActual: [() => cuentaActual, v => { cuentaActual = v; }] });
