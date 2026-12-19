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
   dinero" de una cajita) vive en js/modules/subcuentas.js. Los dos archivos forman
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
import { CuentaPantallas, Fuente, Libro, Plata, PRODUCTOS_CUENTA, _cuentasArr, _libroPata, subcuentasDeCuenta, colorCuenta, colorLegible, cuentasTodas, descontarFuente, esCuentaAhorro, esCuentaFija, esFuenteCuenta, fuenteDeCuenta, fuenteLabel, getCuenta, getCuentaDeFuente, getFuentesSinTC, getSaldoFuente, nombreCuenta, poblarFuente, sumarFuente } from '../core/cuentas-fuentes.js';
import { ICONOS_BIBLIOTECA } from '../core/catalogo-iconos.js';
import { ICONOS_CUENTA, getIconoData, renderIconoCustom, iconoPresetHtml, aparienciaDePreset, glifoSvg, hexToRgb } from '../core/iconos-cuenta.js';
import { html, raw } from '../core/html-tag.js';
import { ICONO_VACIO_CUENTAS, emptyInline, emptyState, filaMovimiento } from '../core/utilidades-ui.js';
import { Events } from '../core/events.js';
import { MC, S, crearMovimientoApertura, escHtml, fmt, fmtSaldoSelector, hoy, uid } from '../core/estado.js';
import { marcarColorSeleccionado } from '../core/color-picker.js';
import { parseMoney, save } from '../core/persistencia.js';
import { Refresh, refresh } from '../core/refresh.js';
import { _filaSecundariaTieneDueno, registrarDueno } from '../core/movimientos.js';
import { closeSheet, openSheet } from '../core/navegacion.js';
import { avisarNoSePuede, confirmarEliminar, dialogo, toast } from '../core/dialogos.js';
import { ahorroTotal, getSubcuentaNombre } from '../core/rendimiento.js';
import { Personas } from '../core/personas-core.js';
import { Deudas } from '../core/calc-helpers.js';
import { FuentesFiltro } from '../core/fuentes-filtro.js';
import { Reordenable } from '../core/reordenable.js';
import { Ui } from '../core/ui.js';
import { focusSheetField } from '../core/sheet-teclado.js';
import { renderEncargosEnCuenta } from './encargos.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ abrirConfigCuenta, archivarCuentaActual, eliminarCuentaActual, alternarBolsillosCuenta, _reiniciarPantallasCuenta, abrirCuenta, volverSelector, renderArchivadas, abrirArchivadas, renderDetalleCuenta, _tituloCuentaHtml, _pintarAdministrarCuenta, _accionAdministrarCuenta, _renderDetalleSimple, selColorNuevaCuenta, selIconoNuevaCuenta, selModoApariencia, selGlifoNuevaCuenta, selVarianteNuevaCuenta, _aparienciaElegida, selTipoNuevaCuenta, _mostrarTipoNuevaCuenta, alternarAhorroNuevaCuenta, _renderTiposNuevaCuenta, renderIconGrid, _pintarPreviaCuenta, _plegarSelectoresCuenta, alternarSelectorCuenta, abrirNuevaCuenta, abrirOnboarding, crearCuentaDeCatalogo, crearCuenta, _descriptorDeCuenta, _descriptorCuenta, _cuentasSelector, _cuentaSelectorHtml, _activasEnOrden, moverCuenta, ordenarCuentas, _aplicarOrdenArrastre, alternarOrdenCuentas, moverCuentaUI, _cuentaOrdenHtml, renderSelectorCuentas, _encargosConSaldoEn, _fuentesDeCuenta, cuentaSePuedeEliminar, _motivoNoArchivar, archivarCuenta, reactivarCuenta, eliminarCuenta, editarCuenta, _resetSheetNuevaCuenta, _showCuentasPanel, _abrirCuentaPorDefecto, _marcarCuentaActivaEnSelector, getMovimientosCuenta, _getMovimientosFilter, renderMovimientosFiltros, _movimientosOnSearch, _movimientosOnTipo, _movimientosOnFecha, _movimientosLimpiarFechas, _movimientosMas, _movimientosRefresh, _movimientosAplicarFiltro, renderMovimientosCuenta, abrirAgregarDinero, registrarEntradaConApertura, registrarSalida, getAperturaMovimiento, renderBannerApertura, abrirRegistrarApertura, abrirEditarApertura, confirmarEditarApertura, abrirRestarDinero, _setBtnEstado, _setBtnTransferir, _motivoSinRetiro, actualizarBotonRetirar, actualizarBotonesTransferir, abrirTransferir, validarTransferencia, abrirMoverPlata, moverAgregar, moverRetirar, moverTransferir, moverPlata, moverPlataModo, moverPlataMas, confirmarMoverPlata, _moverPintar, _moverPreview, _moverFuentes, _moverMotivo, _moverOrigenCambio, _moverDestinoCambio, moverElegirSubcuenta, moverElegirSubcuentaOpcion });

/* ───────────────────────────────────────────────────────────────
   SECCIÓN: Selector de cuentas (Nequi / Nu / Efectivo / personalizada)
   ─────────────────────────────────────────────────────────────── */
/* ---- CUENTAS SELECTOR ---- */
// Fuente de la cuenta abierta en el detalle: 'cuenta:ID' ('' si no hay ninguna). Una sola variable para todas las
// cuentas; la leen el núcleo, navegacion.js, movimientos.js y encargos.js (siempre con guard typeof: este archivo es lazy).
export let cuentaActual = '';

// Abre el detalle de una cuenta. `fuente` es 'cuenta:ID'. Las cuentas de ahorro tienen su propia pantalla (cajitas, tasa, CDTs:
// nu.js la registra en CuentaPantallas.subcuentas); todas las demás comparten #cuentas-detalle-simple.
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
  const pantalla = CuentaPantallas[d.esAhorro?'subcuentas':'']; // clase de cuenta con pantalla propia (ahorro): su archivo la registra
  if (d.pantallaPropia && !pantalla) return;
  cuentaActual = fuente;
  _volverA = d.archivada ? 'archivadas' : 'selector';
  _marcarCuentaActivaEnSelector(); // primero lo barato: la fila elegida se marca en el acto, antes de pintar el detalle
  _reiniciarPantallasCuenta();
  const idPanel = pantalla ? pantalla.panel : 'cuentas-detalle-simple';
  _showCuentasPanel(idPanel);
  renderDetalleCuenta(fuente);
  document.getElementById('scrollArea').scrollTop = 0;
  _animarEntradaCuenta(idPanel);
}
// Hoja «Configurar cuenta» (engranaje de la cabecera): bolsillos, rendimiento y 4x1000 de la cuenta abierta. Cada cambio se guarda al instante.
export function abrirConfigCuenta(){
  const c=cuentaActual?getCuentaDeFuente(cuentaActual):null;
  if(!c)return;
  const nom=document.getElementById('cfg-cuenta-nombre');
  if(nom)nom.textContent=c.nombre;
  _pintarBolsillos(c);
  _pintarDisponible(c);
  _pintarRinde(cuentaActual);
  _pintarCuidado(c);
  openSheet('config-cuenta');
}
// Saldo disponible (plata de la cuenta fuera de las cajitas): solo existe en cuentas con bolsillos.
function _pintarDisponible(c){
  const caja=document.getElementById('det-disp'),usar=document.getElementById('det-ah-usadisp'),tasa=document.getElementById('det-ah-tasadisp'),fila=document.getElementById('det-ah-tasadisp-wrap');
  if(!caja||!usar||!tasa||!fila)return;
  caja.hidden=!c.subcuentas;
  if(caja.hidden)return;
  const activo=disponibleActivo(c);
  usar.checked=activo;
  usar.disabled=Math.abs(c.saldo||0)>=0.01; // con plata adentro no se puede ocultar
  fila.hidden=!activo;
  tasa.value=c.tasaDisponible?tasaATexto(c.tasaDisponible):'';
  const aplicar=cambio=>{if(configurarDisponible(c.id,cambio)){save();refresh();_pintarDisponible(getCuenta(c.id));}};
  usar.onchange=()=>aplicar({usar:usar.checked});
  tasa.onchange=()=>{const v=tasa.value.trim()?tasaDesdeTexto(tasa.value):0;if(v!=null)aplicar({tasa:v});};
}
// Archivar / reactivar / eliminar: acciones poco frecuentes, por eso viven aquí y no en la cabecera.
function _pintarCuidado(c){
  const d=_descriptorCuenta(cuentaActual);
  const bloque=document.getElementById('det-cuidado'),arch=document.getElementById('cfg-archivar'),elim=document.getElementById('cfg-eliminar'),nota=document.getElementById('cfg-cuidado-nota');
  if(!bloque||!arch||!elim||!nota||!d)return;
  const eliminable=cuentaSePuedeEliminar(d.id);
  arch.textContent=d.archivada?'Reactivar cuenta':'Archivar cuenta';
  arch.hidden=!!d.fija||(!d.archivada&&eliminable); // sin historial no hay qué archivar: se elimina
  elim.hidden=!eliminable;
  bloque.hidden=arch.hidden&&elim.hidden;
  nota.textContent=d.archivada?'Archivada: no aparece al elegir cuentas, pero su historial se conserva.':(eliminable?'':'Tiene historial: se puede archivar, no eliminar.');
}
export function archivarCuentaActual(){
  const d=cuentaActual?_descriptorCuenta(cuentaActual):null;
  if(!d)return;
  closeSheet('config-cuenta');
  if(d.archivada)reactivarCuenta(d.id);else archivarCuenta(d.id);
}
export function eliminarCuentaActual(){
  const d=cuentaActual?_descriptorCuenta(cuentaActual):null;
  if(!d)return;
  closeSheet('config-cuenta');
  eliminarCuenta(d.id);
}
// Una cuenta con bolsillos (Nu) guarda su plata en cajitas con la tasa EA de la cuenta y tiene pantalla propia; una sin ellos, un solo saldo.
function _pintarBolsillos(c){
  const caja=document.getElementById('det-bolsillos-bloque'),casilla=document.getElementById('det-bolsillos');
  if(!caja||!casilla)return;
  caja.hidden=c.producto==='efectivo';
  casilla.checked=!!c.subcuentas;
  casilla.onchange=()=>alternarBolsillosCuenta(c.id);
}
export function alternarBolsillosCuenta(id){
  const c=getCuenta(id),fuente=fuenteDeCuenta(id),d=_descriptorCuenta(fuente);
  if(!c||!d)return;
  if(!c.subcuentas){
    if(Math.abs(d.saldo())>=0.005){toast('Esta cuenta tiene saldo. Pásalo a otra cuenta antes de activar los bolsillos: con ellos, la plata vive dentro de las cajitas.','err',6500);_pintarBolsillos(c);return;}
    c.subcuentas=true;
    if(c.tasaEA===undefined)c.tasaEA=(c.rinde&&c.rinde.tasaEA)||null;
    if(!Array.isArray(c.historialTasas))c.historialTasas=[];
  }else{
    if((S.subcuentas||[]).some(k=>k&&k.cuentaId===id)){toast('Esta cuenta ya tiene cajitas. Elimínalas o pásalas a otra cuenta antes de quitar los bolsillos.','err',6500);_pintarBolsillos(c);return;}
    c.subcuentas=false;
  }
  save();refresh();
  closeSheet('config-cuenta');
  abrirCuenta(fuente); // cambia entre la pantalla simple y la de cajitas
  toast(c.subcuentas?'Bolsillos activados':'Bolsillos desactivados','ok');
}
// Ajustes de rendimiento de una cuenta sin cajitas.
function _pintarRinde(fuente){
  const caja=document.getElementById('det-rinde'),c=getCuentaDeFuente(fuente);
  if(!caja)return;
  if(c)_pintarGmf(c);
  caja.hidden=!c||!!c.subcuentas||c.producto==='efectivo';
  if(caja.hidden)return;
  const tasa=document.getElementById('det-rinde-tasa'),pago=document.getElementById('det-rinde-pago');
  tasa.value=c.rinde&&c.rinde.tasaEA?tasaATexto(c.rinde.tasaEA):'';
  pago.value=(c.rinde&&c.rinde.pago)||'mensual';
  const aplicar=cambio=>{if(configurarRendimiento(c.id,cambio)){save();refresh();}};
  tasa.onchange=()=>{const v=tasa.value.trim()?tasaDesdeTexto(tasa.value):0;if(v!=null)aplicar({tasa:v});};
  pago.onchange=()=>aplicar({pago:pago.value});
  _pintarGmf(c);
}
// 4x1000 de la cuenta: tipo de producto, si es la exenta y quién paga. Ver js/core/gmf.js.
function _pintarGmf(c){
  const caja=document.getElementById('det-gmf');
  if(!caja)return;
  caja.hidden=c.subcuentas?false:c.producto==='efectivo';
  if(!S.gmf)S.gmf={activo:false,esquema:'marcada',cuentaMarcada:null};
  const q=id=>document.getElementById(id);
  q('det-gmf-activo').checked=!!S.gmf.activo;
  q('det-gmf-producto').value=c.producto;
  q('det-gmf-marcada').checked=S.gmf.cuentaMarcada===c.id;
  q('det-gmf-marcada-wrap').hidden=c.producto!=='ahorros';
  q('det-gmf-compartida').checked=!!c.titularidadCompartida;
  q('det-gmf-banco').checked=!!c.bancoAsumeGmf;
  const guardar=()=>{save();refresh();};
  q('det-gmf-activo').onchange=e=>{S.gmf.activo=e.target.checked;guardar();};
  q('det-gmf-producto').onchange=e=>{c.producto=e.target.value;guardar();};
  q('det-gmf-marcada').onchange=e=>{S.gmf.cuentaMarcada=e.target.checked?c.id:(S.gmf.cuentaMarcada===c.id?null:S.gmf.cuentaMarcada);guardar();};
  q('det-gmf-compartida').onchange=e=>{c.titularidadCompartida=e.target.checked;guardar();};
  q('det-gmf-banco').onchange=e=>{c.bancoAsumeGmf=e.target.checked;guardar();};
}
// Entrada suave del detalle al cambiar de cuenta (solo opacidad y un desplazamiento mínimo: no pesa y respeta «reducir movimiento»).
function _animarEntradaCuenta(idPanel) {
  const el = document.getElementById(idPanel);
  if (!el) return;
  el.classList.remove('cuenta-entra');
  void el.offsetWidth; // reinicia la animación aunque el panel ya estuviera visible (PC: cambio de cuenta sin cambiar de panel)
  el.classList.add('cuenta-entra');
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
  const pantalla = CuentaPantallas[d.esAhorro?'subcuentas':''];
  if (pantalla) pantalla.render();
  else _renderDetalleSimple(fuente);
  actualizarBotonesTransferir(); // "Mover a otra cuenta" solo activo con saldo >= $1,00
}
// Título del header de cualquier detalle de cuenta: ícono + nombre, siempre desde el descriptor.
// Lo usan el detalle simple (Nequi/Efectivo/personalizadas) y el de Nu (nu.js).
export function _tituloCuentaHtml(d) {
  return html`<div class="cuenta-flex-8">${d.iconoHtml(28)}<span>${d.nombre}</span></div>`;
}


// Administración de la cuenta abierta: la MISMA para todo tipo de cuenta. La cabecera solo trae configurar y editar; archivar, reactivar y
// eliminar viven en la hoja «Configurar cuenta». `ids` son los ids de cada detalle (el simple y el de ahorro tienen los suyos).
export function _pintarAdministrarCuenta(d, ids) {
  const contenedor = document.getElementById(ids.contenedor);
  if (contenedor) contenedor.style.display = 'flex';
  const btnCfg = contenedor && contenedor.querySelector ? contenedor.querySelector('.cuenta-btn-config') : null;
  if (btnCfg) btnCfg.style.display = d.fija ? 'none' : ''; // Efectivo no rinde, no tiene bolsillos ni 4x1000
  const banner = document.getElementById(ids.banner);
  if (banner) banner.innerHTML = d.archivada
    ? html`<div class="cuenta-archivada-banner"><span class="cuenta-archivada-texto"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 002 2h12a2 2 0 002-2V8M10 12h4"/></svg>Cuenta archivada: no aparece al elegir cuentas, pero su historial se conserva.</span><button type="button" class="btn btn-primary cuenta-archivada-reactivar" ${raw(Events.attr('cuentas:reactivarCuenta', d.id))}>Reactivar</button></div>`
    : '';
}
export function _accionAdministrarCuenta(btnId) {
  const d = cuentaActual ? _descriptorCuenta(cuentaActual) : null;
  if (!d) return false;
  if (/^btn-editar-cuenta/.test(btnId)) editarCuenta(d.id);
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
  _pintarAdministrarCuenta(d, { contenedor: 'det-cuenta-acciones-custom', banner: 'banner-archivada' });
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
// Apariencia de la cuenta: un logo de marca (con su fondo, o solo el símbolo), un icono de la biblioteca o unas iniciales.
export let _nuevaCuentaModo='logo';        // 'logo' | 'icono' | 'iniciales'
export let _nuevaCuentaGlifo='';           // id de img/iconos.svg (modo 'icono')
export let _nuevaCuentaIniciales='';       // 1-2 caracteres (modo 'iniciales'); vacío = las del nombre
export let _nuevaCuentaVariante='cuadro';  // 'cuadro' (logo con fondo) | 'isotipo' (solo el símbolo, del color de la cuenta)
const _inicialesDeNombre=n=>String(n||'').trim().split(/\s+/).map(w=>w[0]||'').join('').toUpperCase().slice(0,2);

/** Lo que la cuenta guarda de su apariencia (sin el emisor, que es del banco y no de cómo se dibuja). Siempre conserva `icono` (el preset). */
export function _aparienciaElegida(){
  const base=aparienciaDePreset(_nuevaCuentaIconoSel);
  const ap={icono:base.icono};
  if(_nuevaCuentaModo==='iniciales'){
    ap.iniciales=(_nuevaCuentaIniciales||_inicialesDeNombre((document.getElementById('nc_nombre')||{}).value)||'?').toUpperCase().slice(0,2);
  }else if(_nuevaCuentaModo==='icono'&&_nuevaCuentaGlifo){
    ap.glifo=_nuevaCuentaGlifo;
  }else if(base.logo){
    const tieneIsotipo=(getIconoData(base.icono).simbolos||[]).includes('isotipo');
    ap.logo=_nuevaCuentaVariante==='isotipo'&&tieneIsotipo?base.logo.replace(/\/[a-z-]+$/,'/isotipo'):base.logo;
  }
  return ap;
}

export function selColorNuevaCuenta(color){
  _nuevaCuentaColorSel=color;
  marcarColorSeleccionado('.nc-color-opt', color); // js/core/color-picker.js
  _pintarPreviaCuenta();
}

// Vista previa de la cuenta (icono, nombre, rótulo) y las dos filas-selector (ícono y color): se repinta al cambiar cualquiera.
export function _pintarPreviaCuenta(){
  const ic=getIconoData(_nuevaCuentaIconoSel);
  const nombre=((document.getElementById('nc_nombre')||{}).value||'').trim();
  const color=colorLegible(_nuevaCuentaColorSel||ic.color);
  const cuenta={...(_aparienciaElegida()),color:_nuevaCuentaColorSel||ic.color,nombre:nombre||'?'};
  const rotulo=cuenta.glifo?((ICONOS_BIBLIOTECA.find(g=>g.id===cuenta.glifo)||{}).nombre||'Icono'):cuenta.iniciales?'Iniciales':ic.label;
  const icono=document.getElementById('cuentaPreviaIcono');
  if(icono){icono.innerHTML=renderIconoCustom(cuenta,40);icono.style.background='none';}
  const nom=document.getElementById('cuentaPreviaNombre');
  if(nom)nom.textContent=nombre||'Nueva cuenta';
  const sub=document.getElementById('cuentaPreviaSub');
  if(sub)sub.textContent=_nuevaCuentaConSubcuentas?'Ahorro':'Saldo';
  const valor=document.getElementById('cuentaFilaIconoValor');
  if(valor)valor.innerHTML=html`<span class="cuenta-selector-mini">${raw(renderIconoCustom(cuenta,28))}</span><span class="cuenta-selector-nombre">${rotulo}</span>`;
  const punto=document.getElementById('cuentaColorPunto');
  if(punto)punto.style.background=_nuevaCuentaColorSel||ic.color;
  void color;
}
const _SELECTORES_CUENTA={icono:{fila:'cuentaFilaIcono',panel:'nc-icon-grid'},color:{fila:'cuentaFilaColor',panel:'nc-color-picker'}};
export function _plegarSelectoresCuenta(){
  Object.values(_SELECTORES_CUENTA).forEach(({fila,panel})=>{
    const f=document.getElementById(fila),p=document.getElementById(panel);
    if(p)p.hidden=true;
    if(f&&f.setAttribute)f.setAttribute('aria-expanded','false');
  });
}
export function alternarSelectorCuenta(cual){
  const sel=_SELECTORES_CUENTA[cual];
  if(!sel)return;
  const panel=document.getElementById(sel.panel),fila=document.getElementById(sel.fila);
  if(!panel)return;
  const abrir=panel.hidden;
  _plegarSelectoresCuenta();
  panel.hidden=!abrir;
  if(fila&&fila.setAttribute)fila.setAttribute('aria-expanded',abrir?'true':'false');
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
  if(!_nuevaCuentaModoEdicion){selTipoNuevaCuenta(icono.producto,icono.subcuentas);_mostrarTipoNuevaCuenta();}
  renderIconGrid();
  _plegarSelectoresCuenta(); // elegido el ícono, la lista se recoge
}

// Clase de cuenta que se está creando (ver PRODUCTOS_CUENTA). La de ahorro no pide saldo inicial: su plata va en subcuentas.
export let _nuevaCuentaProducto='ahorros';
export let _nuevaCuentaConSubcuentas=false;
export let _nuevaCuentaModoEdicion=false;
export function selTipoNuevaCuenta(producto,subcuentas=false){
  _nuevaCuentaProducto=PRODUCTOS_CUENTA[producto]?producto:'ahorros';
  _nuevaCuentaConSubcuentas=!!subcuentas;
  document.querySelectorAll('.nc-tipo-opt').forEach(el=>{
    const sel=_nuevaCuentaConSubcuentas;
    el.classList.toggle('cuenta-tipo-sel',sel);
    el.setAttribute('aria-pressed',sel?'true':'false');
  });
  const si=document.getElementById('nc_saldo');
  const igSaldo=si&&si.closest?si.closest('.ig'):null;
  if(igSaldo)igSaldo.style.display=(_nuevaCuentaConSubcuentas||_nuevaCuentaModoEdicion)?'none':'';
  const nota=document.getElementById('nc_tipo_nota');
  if(nota)nota.textContent=_nuevaCuentaConSubcuentas
    ?'Una cuenta con bolsillos guarda su plata en cajitas que crecen con la tasa EA de la cuenta (y pueden tener CDTs). Las creas dentro de la cuenta.'
    :'';
  _pintarPreviaCuenta();
}

// El interruptor de bolsillos se muestra para toda cuenta menos Efectivo: el preset (Nu: sí; el resto, no) solo decide cómo arranca.
export function _mostrarTipoNuevaCuenta(){
  const tipos=document.getElementById('nc-tipos');
  const bloque=tipos&&tipos.closest?tipos.closest('.ig'):null;
  if(!bloque||!bloque.style)return;
  const ic=getIconoData(_nuevaCuentaIconoSel);
  bloque.style.display=(_nuevaCuentaModoEdicion||(ic&&ic.producto==='efectivo'))?'none':''; // cualquier cuenta puede tener bolsillos (el preset solo marca el valor por defecto); se cambia luego en «Configurar cuenta»
}
export function alternarAhorroNuevaCuenta(){selTipoNuevaCuenta(_nuevaCuentaProducto,!_nuevaCuentaConSubcuentas);}
export function _renderTiposNuevaCuenta(){
  const wrap=document.getElementById('nc-tipos');
  if(!wrap)return;
  // Un solo interruptor: la ÚNICA diferencia real entre cuentas es si guardan su plata en cajitas con tasa EA (ahorro). Banco y billetera
  // se comportan igual, así que no se le pide eso a la persona; el preset del catálogo ya trae el tipo correcto.
  wrap.innerHTML=html`<button type="button" class="nc-tipo-opt cuenta-tipo-opt" data-tipo="subcuentas" aria-pressed="false" ${raw(Events.attr('cuentas:alternarAhorroNuevaCuenta'))}>Tiene bolsillos (cajitas con tasa EA)</button>`;
}
const _MODOS_APARIENCIA=[['logo','Logos'],['icono','Iconos'],['iniciales','Iniciales']];
export function selModoApariencia(modo){
  if(!_MODOS_APARIENCIA.some(m=>m[0]===modo))return;
  _nuevaCuentaModo=modo;
  renderIconGrid();_pintarPreviaCuenta();
}
export function selGlifoNuevaCuenta(id){
  if(!ICONOS_BIBLIOTECA.some(g=>g.id===id))return;
  _nuevaCuentaGlifo=id;_nuevaCuentaModo='icono';
  renderIconGrid();_pintarPreviaCuenta();
  _plegarSelectoresCuenta(); // elegido el icono, la lista se recoge
}
export function selVarianteNuevaCuenta(v){
  if(v!=='cuadro'&&v!=='isotipo')return;
  _nuevaCuentaVariante=v;
  renderIconGrid();_pintarPreviaCuenta();
}
export function renderIconGrid(){
  const grid=document.getElementById('nc-icon-grid');
  if(!grid)return;
  const modo=_nuevaCuentaModo, color=colorLegible(_nuevaCuentaColorSel||'#888880'), rgb=hexToRgb(color);
  const pestanas=html`<div class="cuenta-apariencia-tabs" role="group" aria-label="Tipo de ícono">${_MODOS_APARIENCIA.map(([m,t])=>html`<button type="button" class="cuenta-apariencia-tab${m===modo?' cuenta-apariencia-tab-sel':''}" aria-pressed="${m===modo?'true':'false'}" ${raw(Events.attr('cuentas:selModoApariencia',m))}>${t}</button>`)}</div>`;
  let cuerpo;
  if(modo==='icono'){
    const cats=[...new Set(ICONOS_BIBLIOTECA.map(g=>g.categoria))];
    cuerpo=html`${cats.map(cat=>html`<div class="cuenta-apariencia-cat">${cat}</div>${ICONOS_BIBLIOTECA.filter(g=>g.categoria===cat).map(g=>{
      const sel=g.id===_nuevaCuentaGlifo;
      return html`<div class="nc-icon-opt cuenta-ico-op${sel?' cuenta-ico-op-sel':''}" data-glifo="${g.id}" role="button" tabindex="0" aria-label="${g.nombre}" ${raw(Events.attr('cuentas:selGlifoNuevaCuenta',g.id))}
        style="background:${sel?`rgba(${rgb},.18)`:'var(--bg3)'};">
        <div class="cuenta-ico-op-svg" style="color:${color};">${raw(glifoSvg(g.id))}</div>
        <div class="cuenta-ico-op-label">${g.nombre}</div>
      </div>`;})}`)}`;
  }else if(modo==='iniciales'){
    const auto=_inicialesDeNombre((document.getElementById('nc_nombre')||{}).value);
    cuerpo=html`<div class="cuenta-apariencia-fila"><label class="il" for="nc_iniciales">Iniciales (1 o 2 letras)</label><input type="text" id="nc_iniciales" maxlength="2" autocomplete="off" value="${_nuevaCuentaIniciales}" placeholder="${auto||'AB'}"><div class="ix-fs11-ctext2">Si lo dejas vacío se usan las del nombre.</div></div>`;
  }else{
    const ic=getIconoData(_nuevaCuentaIconoSel), simb=ic.simbolos||[];
    const variantes=simb.includes('cuadro')&&simb.includes('isotipo')
      ?html`<div class="cuenta-apariencia-fila cuenta-apariencia-variantes" role="group" aria-label="Estilo del logo">${[['cuadro','Con fondo'],['isotipo','Solo símbolo']].map(([v,t])=>html`<button type="button" class="cuenta-apariencia-tab${v===_nuevaCuentaVariante?' cuenta-apariencia-tab-sel':''}" aria-pressed="${v===_nuevaCuentaVariante?'true':'false'}" ${raw(Events.attr('cuentas:selVarianteNuevaCuenta',v))}>${t}</button>`)}</div>`:'';
    cuerpo=html`${ICONOS_CUENTA.filter(ic=>_nuevaCuentaModoEdicion||ic.producto!=='efectivo').map(ic=>{
      const sel=ic.id===_nuevaCuentaIconoSel;
      const hexRgb=hexToRgb(colorLegible(ic.color));
      return html`<div class="nc-icon-opt cuenta-ico-op${sel?' cuenta-ico-op-sel':''}" data-icono="${ic.id}" ${raw(Events.attr('cuentas:selIconoNuevaCuenta', ic.id))}
        style="background:${sel?`rgba(${hexRgb},.18)`:'var(--bg3)'};">
        <div class="cuenta-ico-op-svg" style="color:${colorLegible(ic.color)};">${raw(iconoPresetHtml(ic))}</div>
        <div class="cuenta-ico-op-label">${ic.label}</div>
      </div>`;
    })}${variantes}`;
  }
  grid.innerHTML=html`${pestanas}${cuerpo}`;
  const ini=document.getElementById('nc_iniciales');
  if(ini&&ini.addEventListener)ini.addEventListener('input',()=>{
    _nuevaCuentaIniciales=String(ini.value||'').toUpperCase().replace(/[^\p{L}\p{N}]/gu,'').slice(0,2);
    if(ini.value!==_nuevaCuentaIniciales)ini.value=_nuevaCuentaIniciales;
    _pintarPreviaCuenta();
  });
}
export function abrirNuevaCuenta(){
  // El sheet también sirve para editar una cuenta (editarCuenta). Cerrarlo tocando el fondo no pasa por "Cancelar" (único que lo
  // reiniciaba), así que se reinicia acá: si no, "Nueva cuenta" podía quedar en modo edición y guardar renombrando la cuenta anterior.
  _resetSheetNuevaCuenta();
  const primera=!cuentasTodas().some(c=>!esCuentaFija(c));
  const titulo=document.querySelector('#sheet-nueva-cuenta .sheet-title');
  if(titulo)titulo.textContent=primera?'Agrega tu primera cuenta':'Nueva cuenta';
  _nuevaCuentaIconoSel='otro';
  _nuevaCuentaModo='logo';_nuevaCuentaGlifo='';_nuevaCuentaIniciales='';_nuevaCuentaVariante='cuadro';
  _nuevaCuentaColorSel='#888880';
  _renderTiposNuevaCuenta();
  selTipoNuevaCuenta('ahorros');
  _mostrarTipoNuevaCuenta();
  renderIconGrid();
  marcarColorSeleccionado('.nc-color-opt', _nuevaCuentaColorSel); // js/core/color-picker.js
  const ni=document.getElementById('nc_nombre');
  const si=document.getElementById('nc_saldo');
  if(ni){ni.value='';ni.dataset.auto='0';}
  if(si)si.value='';
  _plegarSelectoresCuenta();
  _pintarPreviaCuenta();
  openSheet('nueva-cuenta');
}

// Primer uso: la app no trae cuentas. Desde Inicio (o donde falte una cuenta) se abre este mismo sheet.
export function abrirOnboarding(){ abrirNuevaCuenta(); }
// Tasa con la que nace una cuenta de un banco que ya paga sobre el saldo (Nequi: 0,1 % EA, a diario sobre el saldo de cierre).
// Con bolsillos no aplica: ahí rinde la tasa de la cuenta. El usuario la cambia luego en «Configurar cuenta».
function _rindeDePreset(icono,conBolsillos){
  return !conBolsillos&&icono.rindeEA>0?{rinde:{tasaEA:icono.rindeEA,pago:'mensual',desde:hoy(),acumulado:0}}:{};
}
// Cuenta creada tocando un banco del catálogo (Bienvenida): mismos datos que «Nueva cuenta» con ese preset, sin saldo.
export function crearCuentaDeCatalogo(iconoId){
  const icono=getIconoData(iconoId);
  const producto=icono.producto||'ahorros';
  const nueva={id:uid(),producto,subcuentas:!!icono.subcuentas,...(icono.maxSubcuentas?{maxSubcuentas:icono.maxSubcuentas}:{}),nombre:icono.nombre||icono.label,...aparienciaDePreset(icono.id),color:icono.color,movimientos:[],..._rindeDePreset(icono,icono.subcuentas),...(icono.subcuentas?{tasaEA:null,historialTasas:[]}:{})};
  _cuentasArr().push(nueva);Libro.hidratar(S);
  return nueva;
}
export async function crearCuenta(){
  const nombre=(document.getElementById('nc_nombre').value||'').trim();
  if(!nombre){toast('Escribe un nombre para la cuenta','err');return;}
  if(cuentasTodas().some(c=>(c.nombre||'').trim().toLowerCase()===nombre.toLowerCase())){
    toast('Ya tienes una cuenta llamada "'+nombre+'". Usa otro nombre (puede ser archivada: míralo en Archivadas).','err',5000);return;
  }
  const esAhorro=_nuevaCuentaConSubcuentas;
  const saldo=esAhorro?0:(parseMoney(document.getElementById('nc_saldo').value)||0);
  const nueva={id:uid(),producto:_nuevaCuentaProducto,subcuentas:esAhorro,nombre,..._aparienciaElegida(),...(aparienciaDePreset(_nuevaCuentaIconoSel).emisor?{emisor:aparienciaDePreset(_nuevaCuentaIconoSel).emisor}:{}),color:_nuevaCuentaColorSel,movimientos:[],..._rindeDePreset(getIconoData(_nuevaCuentaIconoSel),esAhorro),...(esAhorro?{tasaEA:null,historialTasas:[]}:{})};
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
   esAhorro / pantallaPropia (su detalle lo pinta CuentaPantallas.subcuentas, registrado por nu.js), archivada, iconoHtml(size), saldo() }.
   Agregar una clase de cuenta nueva es agregarla a PRODUCTOS_CUENTA (js/core/cuentas-fuentes.js) y, si necesita pantalla propia, registrarla en
   CuentaPantallas. El formato del saldo del selector vive en fmtSaldoSelector() (el núcleo) y el estilo en .cuenta-card /
   .cuenta-hero (styles.css). */
export function _descriptorDeCuenta(c){
  const hex=colorCuenta(c);
  const info=PRODUCTOS_CUENTA[c.producto]||PRODUCTOS_CUENTA.ahorros;
  const ahorro=esCuentaAhorro(c);
  return { fuente:fuenteDeCuenta(c.id), id:c.id, producto:c.producto, nombre:nombreCuenta(c), color:hex, rgb:hexToRgb(hex),
    estilo:'tarjeta', fija:esCuentaFija(c), etiqueta:ahorro?'Total':'Saldo', etiquetaDetalle:ahorro?'Total en ahorro':'Saldo disponible',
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

// Fuentes que guardan plata de esta cuenta: ella misma o, si es de ahorro, sus subcuentas.
export function _fuentesDeCuenta(c){
  return [fuenteDeCuenta(c.id), ...(esCuentaAhorro(c)?subcuentasDeCuenta(c.id).map(x=>'subcuenta:'+x.id):[])];
}

// ¿Se puede BORRAR del todo? Solo una cuenta que nunca se usó (creada por error): sin entradas en el libro y, si es de ahorro, sin
// subcuentas. Cualquier otra se archiva: así el historial de gastos, préstamos y encargos que la mencionan nunca queda apuntando a nada.
export function cuentaSePuedeEliminar(id){
  const c=getCuenta(id);
  if(!c||esCuentaFija(c))return false;
  const fuentes=new Set(_fuentesDeCuenta(c));
  if(esCuentaAhorro(c)&&subcuentasDeCuenta(id).length)return false;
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
  if(Math.abs(total)>=0.01)return 'Primero deja "'+c.nombre+'" en cero: mueve el saldo a otra cuenta (botón «Transferir»). Disponible: '+fmt(total)+'.';
  const encargo=_encargosConSaldoEn(_fuentesDeCuenta(c));
  if(encargo.length)return 'La cuenta "'+c.nombre+'" tiene plata de encargos guardada aquí:\n\n'+encargo.map(e=>'• '+e.nombre+': '+fmt(e.saldo)).join('\n')+'\n\nPrimero devuelve o mueve ese dinero desde cada encargo.';
  const cdts=subcuentasDeCuenta(c.id).reduce((a,x)=>a+(x.cdts||[]).length,0);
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
  _nuevaCuentaModo=c.glifo?'icono':c.iniciales?'iniciales':'logo';
  _nuevaCuentaGlifo=c.glifo||'';_nuevaCuentaIniciales=c.iniciales||'';
  _nuevaCuentaVariante=/\/isotipo$/.test(c.logo||'')?'isotipo':'cuadro';
  _nuevaCuentaColorSel=c.color||'#60b0f0';
  _renderTiposNuevaCuenta();
  selTipoNuevaCuenta(c.producto,c.subcuentas);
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
  _plegarSelectoresCuenta();
  _pintarPreviaCuenta();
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
      // El emisor es del banco, no de cómo se dibuja: solo cambia si se eligió OTRO preset.
      const cambioPreset=_nuevaCuentaIconoSel!==cc.icono;
      delete cc.logo;delete cc.glifo;delete cc.iniciales;Object.assign(cc,_aparienciaElegida());
      if(cambioPreset){delete cc.emisor;const em=aparienciaDePreset(_nuevaCuentaIconoSel).emisor;if(em)cc.emisor=em;}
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
  if(si&&si.closest('.ig')) si.closest('.ig').style.display=_nuevaCuentaConSubcuentas?'none':'';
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
  const subcuentasDeLaCuenta = esCuentaAhorro(cuentaDeLaPantalla) ? new Set([tipo, ...subcuentasDeCuenta(cuentaDeLaPantalla.id).map(c => 'subcuenta:' + c.id)]) : null;
  const coincide = subcuentasDeLaCuenta ? (f => !!f && subcuentasDeLaCuenta.has(f)) : (f => f === tipo);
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

// Encabezado de día de la lista de movimientos: «14 nov» (con el año si no es el actual).
function _etiquetaDiaMovimiento(fecha) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha || '');
  if (!m) return fecha || 'Sin fecha';
  const dia = String(parseInt(m[3], 10));
  const mes = (MC[parseInt(m[2], 10) - 1] || '').toLowerCase();
  return m[1] === hoy().slice(0, 4) ? `${dia} ${mes}` : `${dia} ${mes} ${m[1]}`;
}
const _ICONO_MOVIMIENTO_TRAZO = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
// Ficha de ícono por tipo de movimiento: sale (flecha arriba-derecha), entra (abajo-izquierda), transferencia (dos flechas), otros (punto).
function _iconoMovimiento(m, esPositivo) {
  const svg = (d) => raw(`<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" ${_ICONO_MOVIMIENTO_TRAZO}>${d}</svg>`);
  if (m.tipo === 'transferencia') return { icono: svg('<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>'), clase: 'gasto-item-icono-azul' };
  if (m.tipo === 'apertura') return { icono: svg('<path d="M12 3v18M5 10l7-7 7 7"/>'), clase: 'gasto-item-icono-azul' };
  if (esPositivo) return { icono: svg('<path d="M17 7L7 17M7 8v9h9"/>'), clase: 'gasto-item-icono-verde' };
  return { icono: svg('<path d="M7 17L17 7M8 7h9v9"/>'), clase: 'gasto-item-icono-rojo' };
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
  let diaPintado = null;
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
    const ficha = _iconoMovimiento(m, esPositivo);
    const encabezadoDia = m.fecha !== diaPintado ? html`<div class="cuenta-movs-dia">${_etiquetaDiaMovimiento(m.fecha)}</div>` : '';
    diaPintado = m.fecha;
    return html`${encabezadoDia}${filaMovimiento({
      icono: ficha.icono, iconoClase: ficha.clase,
      clase: puedeVerDetalle ? 'gasto-item-click' : '',
      attrs: html`${dataId} ${dataTipo} ${dataFuente} ${dataDestino} ${dataMonto} ${dataFuenteReal} ${dataFecha} ${dataOrigen} ${dataOtras} ${puedeVerDetalle ? raw('data-cuenta-key="'+escHtml(cuentaKey)+'" data-action="core:abrirDetalleMovimiento"') : ''}`,
      nombreClase: 'row-name gasto-nombre-fila',
      nombre: m.desc,
      nombreExtra: esSecundarioHistorial ? html`<span class="cuenta-chip-auto"><svg aria-hidden="true" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>Automático</span>` : '',
      sub: '',   // la fecha va en el encabezado del día
      subClase: 'cuenta-mov-fecha',
      montoHtml: alcanciaOculto
                ? html`<div title="Monto oculto — se ve dentro de Alcancía" class="cuenta-monto-oculto"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="6" viewBox="0 0 32 6" fill="currentColor" role="img" aria-label="Monto oculto" class="cuenta-svg-block"><circle cx="2" cy="3" r="2"/><circle cx="11.3333" cy="3" r="2"/><circle cx="20.6667" cy="3" r="2"/><circle cx="30" cy="3" r="2"/></svg></div>`
                : html`<div class="cuenta-monto ${claseMonto}">${signo} ${fmt(Math.abs(m.monto))}</div>`,
      acciones: puedeEliminar ? html`<button type="button" class="btn-icon cuenta-btn-del" data-action="core:eliminarMovimiento" data-stop-propagation="true" title="Eliminar movimiento"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg></button>` : esSecundarioHistorial && m._movimientoId ? html`<span title="Generado automáticamente — elimínalo desde ${m._origenSeccion||'la sección de origen'}" class="cuenta-mov-lock"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>` : '',
      meta: html`
        ${alcanciaOculto ? '' : html`<span class="badge badge-xs ${bgLabel}">${tipoLabel}</span>`}
        ${(m._alcanciaOculto || m._origen === 'Alcancía oculta') ? html`<span class="badge badge-xs cuenta-badge-alc"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ico-inline"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Alcancía</span>` : ''}
        ${(()=>{ const cn=getSubcuentaNombre(m.fuente); return cn?html`<span class="badge badge-xs bg-nu">${cn}</span>`:''; })()}
        ${m.cat ? html`<span class="badge badge-xs bg-blue">${m.cat}</span>` : ''}
        ${m.nota ? html`<span class="cuenta-mov-nota">${m.nota}</span>` : ''}
        ${m.tipo === 'transferencia' && m._fuenteDestino ? html`<span class="cuenta-transf-destino"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" class="cuenta-transf-ico"><path fill-rule="evenodd" d="M1 11.5a.5.5 0 0 0 .5.5h11.793l-3.147 3.146a.5.5 0 0 0 .708.708l4-4a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 11H1.5a.5.5 0 0 0-.5.5zm14-7a.5.5 0 0 1-.5.5H2.707l3.147 3.146a.5.5 0 1 1-.708.708l-4-4a.5.5 0 0 1 0-.708l4-4a.5.5 0 1 1 .708.708L2.707 4H14.5a.5.5 0 0 1 .5.5z"/></svg> ${fuenteLabel(m._fuenteDestino||m._fuenteOrigen)}</span>` : ''}`
    })}`;
  })}${faltan > 0 ? html`<button type="button" ${raw(Events.attr('cuentas:movimientosMas', cuentaKey))} class="cuenta-movs-limpiar">Mostrar más (${faltan} restantes)</button>` : ''}`;
}

/* ───────────────────────────────────────────────────────────────
   SECCIÓN: Agregar dinero / saldo inicial-apertura / restar dinero /
   entró-salió plata en Nu / transferir entre cuentas
   ─────────────────────────────────────────────────────────────── */
/* ---- AGREGAR DINERO ---- */
export let agregarDineroFuente='';

/* ---- MOVER PLATA: una sola ventana con tres pestañas (Agregar · Retirar · Transferir) ----
   Las tres acciones comparten monto, fecha y botón; cambian las cuentas (de dónde sale / a dónde entra) y los textos.
   Núcleo sin DOM: moverAgregar / moverRetirar / moverTransferir (devuelven {ok, msg, tipo}). La ventana solo lee los campos y las llama.
   Entradas: abrirMoverPlata({modo, fuente, ambito}) y las tres de siempre (abrirAgregarDinero, abrirRestarDinero, abrirTransferir). */
export function abrirAgregarDinero(fuente){ abrirMoverPlata({ modo: 'agregar', fuente }); }

/* ---- SALDO INICIAL / APERTURA — núcleo reutilizable ----
   registrarEntradaConApertura(...) aplica el saldo y crea el movimiento correcto; lo usa «Mover plata» (pestaña Agregar, casilla «saldo inicial»). */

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

export function registrarSalida(fuente,monto,fecha,desc,nota,destinoGmf){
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
  // destinoGmf ('tercero'…): esta salida paga 4x1000. Sin él (ajustes, correcciones) no se cobra nada.
  const gmf=destinoGmf?Plata.cobrarSalida(fuente,monto,fecha,destinoGmf,_origenLibroCta(movimiento.id)):null;
  if(gmf)movimiento.gmf=gmf;
  return movimiento.desc;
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
        <span class="cuenta-apertura-registrar-ico"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></span>
        <span class="cuenta-apertura-registrar-txt"><span class="cuenta-apertura-registrar-tit">Registrar saldo inicial</span><span class="cuenta-apertura-registrar-sub">Plata que ya tenías antes de usar la app</span></span>
      </button>
    </div>`;
  }
}

export function abrirRegistrarApertura(fuente){
  // Abre «Mover plata» en Agregar con «saldo inicial» ya marcado y «Más opciones» desplegado.
  abrirMoverPlata({ modo: 'agregar', fuente, apertura: true });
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

export function abrirRestarDinero(fuente){ abrirMoverPlata({ modo: 'retirar', fuente }); }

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
   abrirMoverPlata() lo vuelve a comprobar. moverRetirar() sigue validando el monto contra el saldo. */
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
export function abrirTransferir(origenSugerido){ abrirMoverPlata({ modo: 'transferir', fuente: origenSugerido }); }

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
  const esSubcuenta = v => typeof v === 'string' && Fuente.esSubcuenta(v);
  const esEfectivo = v => { const c = getCuentaDeFuente(v); return !!c && c.producto === 'efectivo'; };
  const involucraEfectivo = esEfectivo(origen) || esEfectivo(destino);
  const soloSubcuentas = esSubcuenta(origen) && esSubcuenta(destino);
  if (!soloSubcuentas && centavos % 100 !== 0) {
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

/* ---- MOVER PLATA: núcleo (sin DOM) ----
   Cada función valida y aplica; devuelven { ok:true, msg, tipo } (mensaje para el toast) o { ok:false, msg, dur }.
   El orden de las comprobaciones es parte del contrato: lo que se avisa primero es lo que se corrige primero. */
export function moverAgregar({ fuente, monto, fecha, desc, nota, esApertura, extraordinario } = {}) {
  if (!esApertura && !desc) return { ok: false, msg: 'Describe de dónde viene esta plata' };
  if (!monto) return { ok: false, msg: 'Ingresa un monto válido' };
  if (!fuente) return { ok: false, msg: 'Elige a dónde entra la plata' };
  // Los intereses de una cajita se materializan solos al sumar (sumarFuente, js/core/cuentas-fuentes.js).
  const descFinal = registrarEntradaConApertura(fuente, monto, fecha, desc, !!esApertura, nota, !!extraordinario);
  return { ok: true, tipo: 'ok', msg: fmt(monto) + (esApertura ? ' registrado como saldo inicial' : ' agregado — ' + descFinal) };
}

export function moverRetirar({ fuente, monto, fecha, desc, nota } = {}) {
  if (!desc) return { ok: false, msg: 'Describe en qué se gastó o a dónde fue' };
  if (!monto) return { ok: false, msg: 'Ingresa un monto válido' };
  if (!fuente) return { ok: false, msg: 'Elige de dónde sale la plata' };
  // Guarda de saldo: descontarFuente() recorta en 0 pero registrarSalida() guarda el monto COMPLETO; sin esta guarda el historial
  // diría que salió más de lo que había y borrar el movimiento devolvería de más. Misma regla que Transferir (centavos).
  const gmf = Plata.vistaGmfSalida(fuente, monto, fecha, 'tercero');
  const v = Plata.validarSalida(fuente, monto + (gmf ? gmf.cobro : 0));
  if (!v.ok) return { ok: false, msg: v.motivo, dur: 3500 };
  registrarSalida(fuente, monto, fecha, desc, nota, 'tercero');
  return { ok: true, tipo: 'salida', msg: '− ' + fmt(monto) + ' retirado — ' + desc };
}

export function moverTransferir({ origen, destino, monto, fecha, nota } = {}) {
  const v = validarTransferencia({ origen, destino, monto, saldoOrigen: getSaldoFuente(origen), etiquetaOrigen: escHtml(fuenteLabel(origen)) });
  if (!v.ok) return { ok: false, msg: v.mensaje, dur: v.codigo === 'monto' ? 3500 : undefined };
  const id = uid();
  // Plata.transferir valida ambos lados ANTES de tocar saldos (cuenta que ya no existe, archivada, de ahorro…): o se mueve todo o nada.
  const r = Plata.transferir(origen, destino, monto, { origenLibro: _origenLibroCta(id), fecha: fecha || hoy() });
  if (!r.ok) return { ok: false, msg: r.motivo, dur: 3500 };
  if (!S.transferencias) S.transferencias = [];
  S.transferencias.push({ id, fecha: fecha || hoy(), origen, destino, monto, nota: nota || '', ...(r.gmf ? { gmf: r.gmf } : {}) });
  return { ok: true, tipo: 'ok', dur: 3500, msg: `${fmt(monto)} transferido de ${fuenteLabel(origen)} a ${fuenteLabel(destino)}` };
}

export function moverPlata(modo, datos) {
  if (modo === 'retirar') return moverRetirar(datos);
  if (modo === 'transferir') return moverTransferir(datos);
  return moverAgregar(datos);
}

/* ---- MOVER PLATA: ventana ---- */
const MOVER_TEXTOS = {
  agregar: { monto: '¿Cuánto recibiste?', desc: '¿De dónde viene esta plata?', ph: 'Ej: Mesada, regalo, venta, sueldo...', boton: 'Agregar' },
  retirar: { monto: '¿Cuánto vas a restar?', desc: '¿En qué se gastó o a dónde fue?', ph: 'Ej: Mercado, pasajes, pago de deuda...', boton: 'Retirar' },
  transferir: { monto: '¿Cuánto vas a mover?', desc: '', ph: '', boton: 'Transferir' },
};
const MOVER_MODOS = Object.keys(MOVER_TEXTOS);
let _moverModoActual = 'agregar';
let _moverAmbito = null; // lista de fuentes a las que se limita Agregar/Retirar (las cajitas de una cuenta de ahorro); null = todas

const _moverEl = id => document.getElementById(id);

// Cuentas elegibles por pestaña. Agregar: cualquiera (una cuenta vacía es un destino válido). Retirar: con saldo. Transferir: origen con saldo.
export function _moverFuentes(modo) {
  const todas = getFuentesSinTC(); // sin tarjetas de crédito: no son cuentas líquidas
  const acotadas = _moverAmbito && modo !== 'transferir' ? todas.filter(f => _moverAmbito.includes(f.val)) : todas;
  if (modo === 'retirar') return FuentesFiltro.filtrar(acotadas, { minSaldo: _MIN_RETIRO });
  if (modo === 'transferir') return FuentesFiltro.filtrar(acotadas, FuentesFiltro.PRESET.SALIDA);
  return acotadas;
}

// Por qué una pestaña no se puede usar ('' = se puede).
export function _moverMotivo(modo) {
  if (modo === 'retirar' && !_moverFuentes('retirar').length) return 'No hay saldo para retirar en esta cuenta.';
  if (modo === 'transferir' && !_moverFuentes('transferir').length) return 'No tienes ninguna cuenta con al menos ' + fmt(FuentesFiltro.MIN.GENERAL) + ' para transferir';
  return '';
}

function _moverPoblar(id, fuentes, preferida) {
  const sel = _moverEl(id);
  if (!sel) return;
  const previa = preferida || sel.value;
  sel.innerHTML = html`${fuentes.map(f => html`<option value="${f.val}">${f.label}</option>`)}`;
  if (fuentes.some(f => f.val === previa)) sel.value = previa;
  else if (fuentes.length) sel.selectedIndex = 0;
  _moverSincronizarElegir(id);
}

// Dentro de Nu (el ámbito son solo cajitas) con más de una cajita, el desplegable nativo se cambia por un botón que abre la
// hoja «¿A qué cajita?». El <select> sigue siendo la fuente de verdad (lo leen todas las demás funciones); solo se oculta.
function _moverUsaElegirSubcuenta(sel) {
  return !!_moverAmbito && sel.options.length > 1 && [...sel.options].every(o => Fuente.esSubcuenta(o.value));
}
// Dentro de la cuenta, «Gastos (Nu)» sobra: se muestra solo el nombre de la subcuenta.
function _nombreSubcuentaElegir(opcion) {
  const subcuenta = (S.subcuentas || []).find(c => 'subcuenta:' + c.id === opcion.value);
  const cuenta = subcuenta && getCuenta(subcuenta.cuentaId);
  const sufijo = cuenta ? ' (' + cuenta.nombre + ')' : '';
  return sufijo && opcion.textContent.endsWith(sufijo) ? opcion.textContent.slice(0, -sufijo.length) : opcion.textContent;
}
function _moverSincronizarElegir(id) {
  const sel = _moverEl(id), boton = _moverEl(id + 'Elegir');
  if (!sel || !boton || !sel.options) return;
  const activo = _moverUsaElegirSubcuenta(sel);
  sel.parentElement.hidden = activo;
  boton.hidden = !activo;
  const etiqueta = sel.parentElement.parentElement.querySelector('label.il');
  if (etiqueta) etiqueta.htmlFor = activo ? id + 'Elegir' : id;
  if (!activo) return;
  const opcion = sel.options[sel.selectedIndex];
  boton.querySelector('.mover-subcuenta-boton-nombre').textContent = opcion ? _nombreSubcuentaElegir(opcion) : '';
  boton.querySelector('.mover-subcuenta-boton-saldo').textContent = opcion ? fmt(getSaldoFuente(opcion.value)) : '';
}

export function moverElegirSubcuenta(id) {
  const sel = _moverEl(id);
  if (!sel) return;
  const subcuentas = [...sel.options];
  _moverEl('elegirSubcuentaResumen').textContent = subcuentas.length + ' cajitas · toca una para elegirla';
  _moverEl('elegirSubcuentaGrid').innerHTML = html`${subcuentas.map(o => html`<button type="button" class="elegir-subcuenta-opcion${o.value === sel.value ? ' elegir-subcuenta-opcion-activa' : ''}" aria-pressed="${o.value === sel.value}" ${raw(Events.attr('cuentas:moverElegirSubcuentaOpcion', id, o.value))}><span class="elegir-subcuenta-nombre">${_nombreSubcuentaElegir(o)}</span><span class="elegir-subcuenta-saldo">${fmt(getSaldoFuente(o.value))}</span>${o.value === sel.value ? raw('<svg class="elegir-subcuenta-check" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>') : ''}</button>`)}`;
  openSheet('elegir-subcuenta');
}

export function moverElegirSubcuentaOpcion(id, valor) {
  const sel = _moverEl(id);
  closeSheet('elegir-subcuenta');
  if (!sel) return;
  sel.value = valor;
  sel.dispatchEvent(new Event('change'));
  _moverSincronizarElegir(id);
  _moverPreview();
}

// Llena los dos selects para la pestaña `modo`; `preferida` se elige donde sirva (destino en Agregar; origen en Retirar y Transferir).
function _moverArmar(modo, preferida) {
  _moverPoblar('moverOrigen', _moverFuentes(modo === 'transferir' ? 'transferir' : 'retirar'), preferida);
  const sinOrigen = modo === 'transferir' ? _moverEl('moverOrigen').value : '';
  _moverPoblar('moverDestino', _moverFuentes('agregar').filter(f => f.val !== sinOrigen), modo === 'agregar' ? preferida : '');
}

export function abrirMoverPlata({ modo = 'agregar', fuente = '', ambito = null, apertura = false } = {}) {
  _moverAmbito = ambito && ambito.length ? ambito : null;
  const motivo = _moverMotivo(modo);
  if (motivo) { toast(motivo, 'err', 3500); return; }
  save();
  _moverModoActual = modo;
  _moverEl('moverMonto').value = '';
  _moverEl('moverDesc').value = '';
  _moverEl('moverNota').value = '';
  _moverEl('moverFecha').value = hoy();
  _moverEl('moverEsExtra').checked = false;
  _moverEl('moverEsApertura').checked = apertura && modo === 'agregar';
  _moverEl('moverMas').hidden = !_moverEl('moverEsApertura').checked;
  _moverArmar(modo, fuente);
  _moverPintar();
  openSheet('mover-plata');
  focusSheetField('moverMonto');
}

// Cambiar de pestaña conserva monto, fecha y nota; si la pestaña no se puede usar, avisa el porqué y se queda donde estaba.
export function moverPlataModo(modo) {
  if (!MOVER_MODOS.includes(modo) || modo === _moverModoActual) return;
  const motivo = _moverMotivo(modo);
  if (motivo) { toast(motivo, 'err', 3500); return; }
  const previa = _moverFuenteActual();
  _moverModoActual = modo;
  _moverEl('moverDesc').value = '';
  _moverArmar(modo, previa);
  _moverPintar();
}

export function moverPlataMas() {
  const caja = _moverEl('moverMas');
  caja.hidden = !caja.hidden;
  _moverPintar();
}

function _moverFuenteActual() {
  return _moverEl(_moverModoActual === 'agregar' ? 'moverDestino' : 'moverOrigen').value;
}

function _moverLeer() {
  const modo = _moverModoActual;
  const monto = parseMoney(_moverEl('moverMonto').value) || 0;
  const comun = { monto, fecha: _moverEl('moverFecha').value || hoy(), nota: _moverEl('moverNota').value.trim() };
  if (modo === 'transferir') return { ...comun, origen: _moverEl('moverOrigen').value, destino: _moverEl('moverDestino').value };
  const desc = _moverEl('moverDesc').value.trim();
  if (modo === 'retirar') return { ...comun, desc, fuente: _moverEl('moverOrigen').value };
  return { ...comun, desc, fuente: _moverEl('moverDestino').value, esApertura: _moverEl('moverEsApertura').checked, extraordinario: _moverEl('moverEsExtra').checked };
}

const _FLECHA_MOVER = '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="cuenta-svg-mid"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';

// Repinta todo lo que depende de la pestaña, las cuentas elegidas y el monto: textos, campos visibles, vista previa y botón.
export function _moverPintar() {
  const modo = _moverModoActual, t = MOVER_TEXTOS[modo];
  const esAgregar = modo === 'agregar', esTransf = modo === 'transferir';
  MOVER_MODOS.forEach(m => {
    const b = _moverEl('mover-tab-' + m);
    if (!b) return;
    b.classList.toggle('activo', m === modo);
    b.setAttribute('aria-selected', m === modo ? 'true' : 'false');
  });
  _moverEl('moverMontoLabel').textContent = t.monto;
  _moverEl('moverOrigenWrap').hidden = esAgregar;
  _moverEl('moverDestinoWrap').hidden = modo === 'retirar';
  _moverEl('moverOrigenLabel').textContent = '¿De dónde sale?';
  _moverEl('moverDestinoLabel').textContent = esTransf ? '¿A dónde entra?' : '¿A dónde entra la plata?';
  _moverEl('moverDescWrap').hidden = esTransf;
  const apertura = esAgregar && _moverEl('moverEsApertura').checked;
  _moverEl('moverDescLabel').innerHTML = apertura
    ? 'Nota opcional <span class="cuenta-nota-opc">(ej: ahorros de varios meses)</span>'
    : t.desc + ' <span class="c-red">*</span>';
  _moverEl('moverDesc').placeholder = apertura ? 'Ej: Ahorros de varios meses...' : t.ph;
  const aperturaPermitida = esAgregar && S.modulos?.corregirSaldo !== false;
  _moverEl('moverAperturaWrap').hidden = !aperturaPermitida;
  _moverEl('moverExtraWrap').hidden = !esAgregar;
  // Transferir enseña la nota sin pedir «Más opciones»; en las otras dos, la caja se abre con el botón.
  _moverEl('moverMasBtn').hidden = esTransf;
  _moverEl('moverMas').hidden = esTransf ? false : _moverEl('moverMas').hidden;
  _moverEl('moverMasBtn').setAttribute('aria-expanded', _moverEl('moverMas').hidden ? 'false' : 'true');
  _moverEl('moverMasResumen').textContent = esAgregar ? 'Saldo inicial · Extraordinario · Nota' : 'Nota';
  _moverPreview();
}

export function _moverPreview() {
  const modo = _moverModoActual;
  const monto = parseMoney(_moverEl('moverMonto').value) || 0;
  const prev = _moverEl('moverPreview');
  const boton = _moverEl('btn-confirmar-mover');
  boton.textContent = MOVER_TEXTOS[modo].boton + (monto > 0 ? ' ' + fmt(monto) : '');
  boton.classList.toggle('btn-red', modo === 'retirar');
  boton.classList.toggle('btn-primary', modo !== 'retirar');
  const origen = _moverEl('moverOrigen').value, destino = _moverEl('moverDestino').value;
  const saldoO = _moverEl('moverOrigenSaldo'), saldoD = _moverEl('moverDestinoSaldo');
  saldoO.textContent = origen && modo !== 'agregar' ? 'Disponible: ' + fmt(getSaldoFuente(origen)) : '';
  saldoD.textContent = destino && modo !== 'retirar' ? 'Saldo actual: ' + fmt(getSaldoFuente(destino)) : '';
  prev.className = 'mover-preview';
  if (modo === 'transferir') {
    const v = validarTransferencia({ origen, destino, monto, saldoOrigen: getSaldoFuente(origen) });
    // 'falta_cuenta' y 'sin_monto': el formulario aún no está completo, no se avisa nada. 'saldo' no corta la vista previa.
    if (!v.ok && v.codigo !== 'saldo') {
      prev.textContent = v.codigo === 'mismo' || v.codigo === 'monto' ? v.mensaje : '';
      if (prev.textContent) prev.classList.add('mover-preview-aviso');
      return;
    }
    const sO = getSaldoFuente(origen), sD = getSaldoFuente(destino);
    const gmf = Plata.vistaGmf(origen, destino, monto, _moverEl('moverFecha').value || hoy());
    const cobro = gmf ? gmf.cobro : 0;
    const lineaGmf = !gmf ? '' : cobro > 0
      ? html`<br><span class="cuenta-prev-warn">4x1000: ${fmt(cobro)} más (salen ${fmt(monto + cobro)} en total)</span>`
      : html`<br><span class="c-green">Sin 4x1000: dentro de tu tope exento</span>`;
    prev.innerHTML = html`<span class="c-red">${fuenteLabel(origen)}: ${fmt(sO)} ${raw(_FLECHA_MOVER)} ${fmt(sO - monto - cobro)}</span>${raw(lineaGmf)}<br>
      <span class="c-green">${fuenteLabel(destino)}: ${fmt(sD)} ${raw(_FLECHA_MOVER)} ${fmt(sD + monto)}</span>${v.ok ? '' : html`<br><span class="cuenta-prev-warn">Saldo insuficiente en ${fuenteLabel(origen)}</span>`}`;
    return;
  }
  const fuente = modo === 'agregar' ? destino : origen;
  if (!(monto > 0) || !fuente) { prev.textContent = ''; return; }
  const actual = getSaldoFuente(fuente);
  const gmf = modo === 'retirar' ? Plata.vistaGmfSalida(fuente, monto, _moverEl('moverFecha').value || hoy(), 'tercero') : null;
  const cobro = gmf ? gmf.cobro : 0;
  const nuevo = modo === 'agregar' ? actual + monto : actual - monto - cobro;
  const lineaGmf = !gmf ? '' : cobro > 0 ? html`<br><span class="cuenta-prev-warn">4x1000: ${fmt(cobro)} más (salen ${fmt(monto + cobro)} en total)</span>` : html`<br><span class="c-green">Sin 4x1000: dentro de tu tope exento</span>`;
  prev.innerHTML = html`${fuenteLabel(fuente)}: ${fmt(actual)} ${raw(_FLECHA_MOVER)} ${fmt(nuevo)}${raw(lineaGmf)}`;
  if (nuevo < 0) prev.classList.add('mover-preview-malo');
}

// Al cambiar el origen, el destino no puede seguir ofreciendo esa cuenta (y viceversa): misma exclusión mutua de las filas de Dividir.
export function _moverOrigenCambio() {
  if (_moverModoActual === 'transferir') _moverPoblar('moverDestino', _moverFuentes('agregar').filter(f => f.val !== _moverEl('moverOrigen').value));
  _moverPintar();
}
export function _moverDestinoCambio() {
  if (_moverModoActual === 'transferir') _moverPoblar('moverOrigen', _moverFuentes('transferir').filter(f => f.val !== _moverEl('moverDestino').value));
  _moverPintar();
}

export function confirmarMoverPlata() {
  const r = moverPlata(_moverModoActual, _moverLeer());
  if (!r.ok) { toast(r.msg, 'err', r.dur); return; }
  save(); refresh();
  closeSheet('mover-plata');
  toast(r.msg, r.tipo, r.dur);
}

/* ═══════════════════════════════════════════════════════════════
   Registro de acciones — Events.on / Events.registerAll
   (ver js/core/events.js). Todas las funciones ya existían con
   estos nombres; acá solo se conectan al despachador centralizado.
   ═══════════════════════════════════════════════════════════════ */
Events.registerAll('cuentas', {
  // Crear / editar / archivar cuentas
  selIconoNuevaCuenta: selIconoNuevaCuenta,
  selModoApariencia,
  selGlifoNuevaCuenta,
  selVarianteNuevaCuenta,
  alternarAhorroNuevaCuenta: alternarAhorroNuevaCuenta,
  abrirConfigCuenta,
  archivarCuentaActual,
  eliminarCuentaActual,
  abrirArchivadas,
  alternarOrdenCuentas,
  selColorNuevaCuenta: selColorNuevaCuenta,
  alternarSelectorCuenta: alternarSelectorCuenta,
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
  // Mover plata (ventana única: pestañas, «Más opciones» y confirmar) y Transferir (usado en el HTML de screen-cuentas)
  abrirTransferir,
  moverPlataModo,
  moverPlataMas,
  moverElegirSubcuenta,
  moverElegirSubcuentaOpcion,
  confirmarMoverPlata,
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

// --- Mover plata y editar apertura (confirmación) ---
export const btnEaConf = document.getElementById('btn-confirmar-editar-apertura');
if (btnEaConf) btnEaConf.addEventListener('click', confirmarEditarApertura);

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
  if (btn.id === 'btn-agregar-cuenta-det') abrirAgregarDinero(fuente);
  else if (btn.id === 'btn-restar-cuenta-det') abrirRestarDinero(fuente);
  else if (btn.id === 'btn-transferir-cuenta-det') abrirTransferir(fuente);
  else _accionAdministrarCuenta(btn.id);
});

export const nombreNuevaCuenta = document.getElementById('nc_nombre');
if (nombreNuevaCuenta) nombreNuevaCuenta.addEventListener('input', () => { nombreNuevaCuenta.dataset.auto = '0'; _pintarPreviaCuenta(); });

// --- Mover plata: cuentas elegidas, monto y casillas (vista previa y botón en vivo) ---
export const moverOrigen = document.getElementById('moverOrigen');
if (moverOrigen) moverOrigen.addEventListener('change', _moverOrigenCambio);
export const moverDestino = document.getElementById('moverDestino');
if (moverDestino) moverDestino.addEventListener('change', _moverDestinoCambio);
export const moverMonto = document.getElementById('moverMonto');
if (moverMonto) moverMonto.addEventListener('input', _moverPreview);
export const moverEsApertura = document.getElementById('moverEsApertura');
if (moverEsApertura) moverEsApertura.addEventListener('change', _moverPintar);

// abrirDetalleMovimiento() y eliminarMovimiento() son núcleo compartido por TODA
// la app (feed general de actividad, no solo cuentas) — quedaron en
// index.html, y se registran ahí mismo como 'core:abrirDetalleMovimiento' /
// 'core:eliminarMovimiento'. No se registran acá para no hacer parecer
// que este módulo es dueño de esas dos funciones.


/* ── Ciclo de vida de la UI (antes ramas dentro de openSheet/showScreen, navegacion.js) ───────────────────── */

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
Ui.en('abrir-agregar-dinero', () => abrirMoverPlata({ modo: 'agregar' }), { key: 'cuentas-agregar-dinero' }); // ídem

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ _origenLibroCta, _consultaPcCuentas, MOVIMIENTOS_PAGINA, _movimientosFilters, _MIN_RETIRO, TR_MIN_EFECTIVO, btnAgregarCuentaCustom, _nuevaCuentaNombreInput, btnCrearCuentaCustom, btnEaConf, _selectorCuentasLista, _archivadasLista, _volverDeArchivadas, _detalleSimple, _detalleAhorro, moverOrigen, moverDestino, moverMonto, moverEsApertura, nombreNuevaCuenta });
exponerVariables({ cuentaActual: [() => cuentaActual, v => { cuentaActual = v; }] });
