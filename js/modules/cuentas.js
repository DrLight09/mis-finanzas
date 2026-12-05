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
exponerGlobales({ _reiniciarPantallasCuenta, abrirCuenta, volverSelector, renderArchivadas, abrirArchivadas, renderDetalleCuenta, _tituloCuentaHtml, _pintarAdministrarCuenta, _accionAdministrarCuenta, _renderDetalleSimple, getIconoData, renderIconoCustom, selColorNuevaCuenta, selIconoNuevaCuenta, selTipoNuevaCuenta, _mostrarTipoNuevaCuenta, ocultarInvitacionCuentas, alternarAhorroNuevaCuenta, _renderTiposNuevaCuenta, renderIconGrid, abrirNuevaCuenta, abrirOnboarding, crearCuenta, _descriptorDeCuenta, _descriptorCuenta, _cuentasSelector, _cuentaSelectorHtml, _activasEnOrden, moverCuenta, ordenarCuentas, _aplicarOrdenArrastre, alternarOrdenCuentas, moverCuentaUI, _cuentaOrdenHtml, renderSelectorCuentas, hexToRgb, _encargosConSaldoEn, _fuentesDeCuenta, cuentaSePuedeEliminar, _motivoNoArchivar, archivarCuenta, reactivarCuenta, eliminarCuenta, editarCuenta, _resetSheetNuevaCuenta, _showCuentasPanel, _abrirCuentaPorDefecto, _marcarCuentaActivaEnSelector, getMovimientosCuenta, _getMovimientosFilter, renderMovimientosFiltros, _movimientosOnSearch, _movimientosOnTipo, _movimientosOnFecha, _movimientosLimpiarFechas, _movimientosMas, _movimientosRefresh, _movimientosAplicarFiltro, renderMovimientosCuenta, abrirAgregarDinero, _aperturaToggleUI, registrarEntradaConApertura, registrarSalida, toggleAgregarDineroApertura, confirmarAgregarDinero, openSheet_agregarDineroMenu, actualizarAgregarDineroMenuSaldo, actualizarAgregarDineroMenuPreview, confirmarAgregarDineroMenu, getAperturaMovimiento, renderBannerApertura, abrirRegistrarApertura, abrirEditarApertura, confirmarEditarApertura, abrirRestarDinero, confirmarRestarDinero, _setBtnEstado, _setBtnTransferir, _motivoSinRetiro, actualizarBotonRetirar, actualizarBotonesTransferir, abrirTransferir, _trPodarSelect, _trOrigenCambio, _trDestinoCambio, validarTransferencia, actualizarTransfPreview, confirmarTransferir });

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
// CATÁLOGO DE CUENTAS: cada entrada es a la vez el ícono y el PRESET de una cuenta (nombre, color y `tipo` sugeridos: ver TIPOS_CUENTA
// en el núcleo). Elegir «Nu» crea una cuenta de ahorro; «Nequi» una billetera; «Efectivo» una de efectivo. Un banco nuevo se
// agrega acá con una línea; «Otra» deja todo libre. Ninguna cuenta viene creada: el usuario parte de este catálogo.
export const ICONOS_CUENTA = [
  { id:'nequi',    label:'Nequi',       color:'#ff4da6', tipo:'billetera', svg:`<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20.5 23.3" width="20" height="13"><path d="M19.7 0h-3.4c-.5 0-.8.4-.8.8v13.5c0 .3-.4.4-.5.1L7.1.4C7 .2 6.7 0 6.5 0H.8C.4 0 0 .4 0 .8v21.7c0 .5.4.8.8.8h3.4c.5 0 .8-.4.8-.8v-14c0-.3.4-.4.5-.1L13.6 23c.1.2.4.4.6.4h5.4c.5 0 .8-.4.8-.8V.8c0-.5-.4-.8-.8-.8Z" fill="currentColor"/></svg>` },
  { id:'nu',       label:'Nu',          color:'#c060f0', tipo:'ahorro', svg:`<svg aria-hidden="true" viewBox="0 -0.5 1366 750.5" xmlns="http://www.w3.org/2000/svg" width="22" height="12"><g fill="currentColor"><path d="M235.8 70.7C105.6 70.7 0 176.3 0 306.5v421.2h180.9V235.3c0-63.9 25.4-121.9 66.7-164.3-3.9-.2-7.8-.3-11.8-.3zM416.8-.5C350.5-.5 290.5 26.9 247.7 71c124.7 6.2 224 109.3 224 235.5v421.2h180.9V235.3C652.6 105.1 547-.5 416.8-.5zM1130.2 678.8c130.2 0 235.8-105.6 235.8-235.8V21.8h-180.9v492.4c0 63.9-25.4 121.9-66.7 164.3 3.9.2 7.8.3 11.8.3zM949.2 750c66.3 0 126.3-27.4 169.1-71.5-124.7-6.2-224-109.3-224-235.5V21.8H713.4v492.4C713.4 644.4 819 750 949.2 750z"/></g></svg>` },
  { id:'bancolombia', label:'Bancolombia', color:'#FDDA24', tipo:'banco', svg:`<svg aria-hidden="true" viewBox="0 0 1587 1591" width="20" height="20" xmlns="http://www.w3.org/2000/svg"><path d="M229.5 275.5c-9.9-38.6 14.1-82.1 52.9-94.3C580.8 94.7 878.6 38.6 1186.8.6c33.7-3.6 66.5 18.2 78.7 51.6 28.6 78.5 42.7 117.9 70.7 196.8 13.4 37.5-6.4 74.9-42.6 79.7-315.3 46.7-621 110.9-925.9 204.7-37.2 12.4-73.8-6.4-83.2-42.9-22.2-86.2-33.2-129.2-55-215m1353.4 448.6c11.9 36.9-4 72.5-35.1 77.6-490.6 78.8-968.9 210.6-1421.4 417.9-36.4 17.7-73.2-.5-80.9-39.9-17.8-92.4-26.6-138.3-44.1-230.5-6.8-36.1 12.8-77 45.2-92.4C492.2 659.7 962 540.5 1444.5 479c31.8-4.2 63.9 19.4 75.7 54.7 25.5 75.9 38 114 62.7 190.4m-4 516.1c10.7 34.9-3.5 68.9-32.4 75.9-301 73-595.5 164.3-887.1 268.7-41.7 15.8-86.9-4.8-97.9-45.1-23.5-85.8-35.2-128.6-58.3-214.2-9.7-35.9 11.1-74.9 48.1-88.5 291.7-100.2 586.2-178.9 887.4-244.3 33.3-7 68.2 17.6 80.2 55.4 24.4 76.7 36.3 115.1 60 192.1" fill="currentColor"/></svg>` },
  { id:'daviplata', label:'Daviplata',   color:'#dd141d', tipo:'billetera', svg:`<svg aria-hidden="true" viewBox="0 0 50 41" width="22" height="18" xmlns="http://www.w3.org/2000/svg"><path d="M12.35,17.46c.02-.09.04-.18.06-.28.02-.08.03-.17.05-.25.04-.33.05-.64.03-.94,0-.02,0-.03,0-.05,0-.08-.02-.16-.03-.24-.09-.51-.24-.98-.46-1.4,0,0-.01-.02-.01-.03-.06-.11-.12-.21-.18-.31-.04-.07-.08-.13-.13-.2-.03-.04-.06-.08-.09-.13-.06-.09-.12-.16-.18-.24-.07-.08-.14-.16-.21-.24-.02-.02-.03-.03-.05-.05-2.75-2.82-8.74-2.53-10.45-1.78-1.16.51-.76,1.99.51,1.41,2.06-.54,4.05-.53,6.09,0,1.66.43,3.4,1.94,3.4,3.56-.12,4.04-5.26,4.2-7.35,3.67v-5.02c0-1.2-1.49-1.21-1.49,0v5.05c0,1.01.5,1.38,1.17,1.54,1.57.37,8.16.77,9.33-4.09ZM40.13,20.79v-8.85c0-1.4-1.69-1.39-1.69-.02v8.83c0,1.32,1.69,1.37,1.69.05ZM35.89,11.43c-.74,2.18-3.28,8.29-4.81,8.3-1.54.02-4.16-6.03-4.94-8.2-.47-1.3-1.9-.36-1.43.95.84,2.33,3.99,9.37,6.41,9.29,2.41.04,5.43-7.07,6.23-9.42.44-1.31-1-2.23-1.45-.92ZM19.48,10.85c-2.61-.08-5.99,6.97-6.88,9.31-.5,1.3,1.05,2.24,1.55.94.83-2.17,3.67-8.23,5.33-8.22,1.66.01,4.4,6.1,5.21,8.28.49,1.31,2.05.39,1.56-.92-.87-2.35-4.17-9.44-6.78-9.39ZM47.19,11.48c-1.22-1.06-3.19-2.6-4.05-3.27.09-.96.26-1.98.47-2.83.26-1.06.48-2.27-.18-3.16-.45-.6-1.15-.89-2.16-.89h-3.47c-.97,0-1.68.31-2.13.92-.18.25-.31.53-.37.85C31.7,1.13,28.66,0,26.87,0c-3.03.02-10.23,3.64-16.39,8.25-.24.18-.29.52-.12.77.17.25.5.3.74.12C17.71,4.19,24.44,1.11,26.87,1.1c1.71,0,4.95,1.28,8.67,3.39l.92.53-.15-1.08c-.06-.41.01-.76.19-1.01.24-.33.67-.49,1.29-.49h3.47c.66,0,1.09.15,1.32.46.37.5.2,1.37,0,2.22-.24,1-.43,2.21-.52,3.32l-.02.31.24.18c.66.51,2.91,2.25,4.24,3.41,1.99,1.74,2.78,3.33,2.3,4.6-.52,1.37-2.61,2.2-5.2,2.06-.33-.02-.67-.03-.99-.05l-.6-.03.04.62c.11,1.58.66,4.05,2.63,6.79l.02.02c2.1,2.61,2.42,5.76.85,8.42-1.86,3.16-6.5,5.72-12.67,4.31l-.14-.03-.14.05c-1.79.6-4.47.82-5.74.82s-3.95-.22-5.74-.82l-.14-.05-.14.03c-6.17,1.41-10.81-1.15-12.67-4.31-1.57-2.66-1.25-5.81.85-8.42.19-.23.16-.58-.07-.77-.22-.19-.56-.16-.75.07-2.4,2.99-2.75,6.61-.94,9.7,1.1,1.87,2.95,3.41,5.21,4.31,2.53,1.01,5.45,1.2,8.46.54,1.9.6,4.63.83,5.93.83s4.03-.23,5.93-.83c1.22.27,2.38.39,3.48.39,4.87,0,8.51-2.4,10.18-5.24,1.81-3.08,1.46-6.7-.93-9.68-1.57-2.19-2.15-4.16-2.35-5.58.12,0,.25.01.37.02.21.01.41.02.61.02,2.8,0,4.97-1.06,5.62-2.77.46-1.22.39-3.22-2.6-5.84Z" fill="currentColor"/></svg>` },
  { id:'bbva',     label:'BBVA',        color:'#3d9be9', tipo:'banco', svg:`<svg aria-hidden="true" viewBox="-.004 0 1998.364 600.414" width="26" height="8" xmlns="http://www.w3.org/2000/svg"><path d="m1713.3 0h6.543c7.79 4.95 10.746 14.25 15.035 21.953 59.086 110.74 118.26 221.43 177.42 332.14 28.59 53.934 57.766 107.58 86.062 161.66v1.055c-1.684 3.047-3.027 7.836-7.375 7.41-28.738.09-57.52.148-86.242-.027-6.894.277-8.754-7.25-11.359-12.098-5.227-9.93-10.863-19.61-15.578-29.801-8.066-13.691-14.418-28.277-22.484-41.953-6.195-13.531-14.203-26.082-20.438-39.586-3.852-8.172-8.918-15.7-12.738-23.883-5.664-12.156-13-23.418-18.504-35.66-8.3-14.38-15.168-29.508-23.465-43.891-5.828-12.887-13.586-24.762-19.473-37.621-4.113-8.844-9.617-16.973-13.703-25.844-5.328-11.512-12.414-22.102-17.492-33.727-2.535-4.497-4.277-10.75-9.605-12.551-3.426-.278-8.227-1.141-10.16 2.535-8.957 14.395-15.516 30.105-24.152 44.69-6.18 13.52-14.246 26.067-20.453 39.57-3.688 7.848-8.536 15.083-12.254 22.903-2.825 5.875-5.696 11.73-9.032 17.34-5.902 9.957-10.117 20.809-16.09 30.723-5.21 8.699-8.914 18.203-14.113 26.902-5.46 8.976-9.265 18.816-14.637 27.824-6.148 10.25-10.484 21.453-16.648 31.69-5.195 8.7-8.882 18.189-14.098 26.888-5.46 8.976-9.265 18.816-14.637 27.824-5.785 9.648-10.03 20.105-15.477 29.918-1.86 2.914-3.644 6.574-7.304 7.422-5.621.996-11.375.41-17.055.484-21.973-.016-43.95-.086-65.922.074-3.98-.074-8.754-.015-11.477-3.441-.848-3.735-.543-7.777 1.492-11.07 89.637-168.04 179.46-335.97 269.18-503.98 1.379-2.574 3.851-4.274 6.238-5.871zm-1713.3 80.703c6.148-6.484 15.473-4.363 23.422-4.582 80.035.043 160.05 0 240.09.016 23.539-.793 47.371 2.765 69.465 11.012 37.184 13.34 69.184 43.3 81.219 81.406 5.328 14.453 6.484 30.008 7.555 45.238-.98 16.312-2.957 32.89-9.121 48.164-7.395 17.879-18.066 35.102-33.977 46.598-3.836 3.703-9.782 5.273-12.578 9.93 21.172 7.644 39.383 22.124 53.113 39.8 22.574 29.523 28.855 68.594 25.02 104.84-2.02 23.898-8.887 47.621-21.36 68.2-8.327 12.796-18.604 24.526-31.077 33.43-27.23 20.21-60.93 29.522-94.207 33.358-6.82.926-13.82.426-20.512 2.301h-270.95c-2.254-1.816-4.348-3.836-6.106-6.152v-513.56m89.828 75.082c-2.562 3.133-1.86 7.41-2.004 11.16.23 38.91-.351 77.832.29 116.73 2.386 2.976 6.046 5.012 9.925 4.805 51.738.042 103.49-.06 155.22.058 7.203.309 14.29-1.2 21.391-2.195 16.102-2.344 32.191-8.715 43.422-20.867 7.684-7.645 11.184-18.25 13.773-28.5.629-8.301 3.281-16.637.969-24.926-1.113-14.027-6.809-27.66-16.31-38.074-13.308-12.066-31.124-17.836-48.69-19.961-5.621-.555-11.332.281-16.91-.832-6.938-1.496-14.04-.778-21.066-.863-42.47-.047-84.938.042-127.39-.06-4.422 0-8.844 1.216-12.621 3.528m2.883 210.79c-1.727.543-3.38 1.567-3.907 3.426-3.12 6.035-2.476 12.977-2.445 19.535.059 40.039-.043 80.078.043 120.11.086 5.727 3.277 13.84 10.176 13.137 54.664.027 109.34-.031 164 .016 5.492.187 10.98 0 16.398-.996 19.234-1.641 39.145-5.493 55.352-16.578 13.027-9.227 20.188-24.484 22.97-39.848 3.687-17.734 2.312-36.29-2.84-53.598-4.614-13.355-13.72-25.523-26.485-31.996-16.863-9.286-36.215-12.066-55.117-13.68-57.605.015-115.21.015-172.82 0a24.191 24.191 0 0 0-5.328.468zm440.744-290.03c6.09-.996 12.312-.293 18.461-.41 84.91-.016 169.83.043 254.76-.031 38.383 1.964 77.383 15.39 105.11 42.777 21.082 20.84 33.789 49.438 36.832 78.77-.059 11.613.484 23.258-.32 34.855-3.645 24.895-13.426 49.965-32.164 67.39-5.297 5.551-11.051 10.708-17.785 14.454-1.39 1.171-4.336 1.757-3.47 4.132 21.548 8.786 41.005 23.473 54.399 42.613 5.754 7.895 9.894 16.797 13.879 25.688 7.918 17.88 9.398 37.664 10.555 56.938-.98 14.906-1.875 29.945-5.43 44.531-5.183 25.422-18.402 48.984-36.863 67.113-7.539 6.227-15.152 12.465-23.613 17.414-23.863 14.613-51.633 21.367-79.129 24.996-7.668 1.305-15.574.602-23.145 2.637h-270.77c-4.215-2.46-8.297-6.34-7.758-11.688.032-166.96.032-333.93 0-500.89-.175-4.613 2.578-8.95 6.457-11.289m90.707 76.266c-2.812.66-5.87 1.684-7.379 4.363-2.62 3.707-1.875 8.45-1.976 12.711.133 35.645.043 71.29.027 106.92-.246 4.645 2.844 8.657 6.383 11.305 10.527.926 21.141.106 31.711.368 44.914-.028 89.812.058 134.73-.028 15.066-1.699 30.656-3.664 43.875-11.688 13.617-6.12 22.223-19.375 26.848-33.098 3.484-11.098 2.285-22.828 2.344-34.266-.996-8.113-3.586-16.094-7.277-23.387-10.555-18.117-30.887-28.102-51.062-31.047-7.934-1.992-16.176-.351-24.141-1.992-6.09-1.184-12.297-.598-18.43-.656-43.45-.047-86.898.043-130.34-.059-1.801.012-3.57.188-5.313.555m-2.945 213.79c-4.36.95-6.57 5.55-6.336 9.707-.031 42 .027 83.984-.031 125.97.058 5.348-.528 10.926 1.55 16.008 1.043 3.59 5.434 4.406 8.684 4.48 55.629.075 111.27-.058 166.92.075 7.352.367 14.539-1.524 21.859-1.86 18.75-2.344 38.004-7.746 52.465-20.488 11.406-11.496 16.984-27.59 18.215-43.492 1.46-7.879 1.8-15.949.176-23.828-1.422-17.836-7.656-36.875-22.445-48.016-17.887-13.812-41.078-17.004-62.918-19.055-55.633.016-111.28.016-166.91 0-3.746.09-7.555-.308-11.23.5zm355.702-279.354c-2.648-5.36 2.594-11.805 8.29-11.145 27.343-.016 54.706.133 82.065-.059 3.18-.16 6.691.293 8.39 3.399 6.485 9.957 11.728 20.69 16.939 31.367 3.293 6.824 7.507 13.152 10.805 19.977 6.074 13.164 13.938 25.39 19.953 38.586 8.05 13.69 14.418 28.277 22.473 41.957 6.906 14.789 15.59 28.645 22.41 43.477 5.93 10.37 11.316 21.016 16.69 31.69 6.821 11.056 11.595 23.185 18.329 34.298 4.699 8.172 8.183 16.973 13.043 25.055 6.164 10.238 10.48 21.457 16.645 31.676 6.105 10.254 10.25 21.559 16.82 31.53 2.945 5.536 12.578 5.552 15.535 0 6.543-9.987 10.699-21.276 16.805-31.53 5.445-8.961 9.28-18.79 14.64-27.81 6.15-10.25 10.48-21.452 16.646-31.702 6.09-10.648 10.832-22.027 17.258-32.496 7.496-15.715 16.543-30.605 23.938-46.363 6.062-10.297 11.168-21.09 16.703-31.66 6.472-10.441 10.949-21.938 17.289-32.438 5.476-9.402 9.488-19.551 15.035-28.91 5.62-9.285 9.547-19.461 15.18-28.746 7.527-12.668 12.387-26.93 21.289-38.777 2.02-3.121 5.984-2.418 9.176-2.594 26.863.25 53.742.047 80.605.074 3.648-.41 6.722 2.024 8.449 5.055 1.71 5.05-1.961 9.648-4.278 13.809-85.418 159.65-170.59 319.43-255.98 479.1-4.89 9.121-9.02 19.035-16.586 26.344h-6.441c-9.707-6.078-12.973-17.926-18.52-27.324-86.562-161.92-172.94-323.98-259.59-485.84z" fill="currentColor"/></svg>` },
  { id:'davivienda', label:'Davivienda', color:'#DB343D', tipo:'banco', svg:`<svg aria-hidden="true" viewBox="0 0 21 17" width="22" height="18" xmlns="http://www.w3.org/2000/svg"><path d="M3.247 7.494C3.288 7.852 3.258 9.347 1.85 11.4.391 13.666 2.697 17.446 7.347 16.487c1.016.362 2.121.413 2.833.407.714.006 1.83-.039 2.848-.396 4.648.96 6.943-2.83 5.484-5.096-1.407-2.054-1.438-3.549-1.399-3.907H3.247Z" fill="#DB343D"/><path d="M10.18 16.871c-4.543-.112-5.368-2.168-4.112-2.597.728-.25 1.689-.671 1.689-.671-.484-2.318.317-5.277 2.436-5.271 2.121-.004 2.893 3.051 2.413 5.324l.969.276c1.182.455.431 2.485-4.112 2.597Z" fill="#2075A9"/><path d="M8.469 15.234c-1.196-3.262-.145-6.402 1.712-6.396 1.773.01 2.974 3.022 1.724 6.412 0 0-.59-.134-1.784-.134-.888 0-1.652.118-1.652.118Z" fill="#F9D93A"/><path d="M10.18 16.905c1.832 0 3.27-.384 3.27-.921 0-.537-1.438-.923-3.27-.923-1.831 0-3.27.386-3.27.923 0 .537 1.439.921 3.27.921Z" fill="#E89133"/><rect x="3.504" y="9.131" width="3.456" height="2.694" rx="0.629" fill="#2075A9"/><rect x="13.401" y="9.131" width="3.456" height="2.694" rx="0.629" fill="#2075A9"/><path d="M3.91 9.947c0-.258.211-.466.475-.466h1.74c.263 0 .476.208.476.466v1.063c0 .257-.213.465-.475.465H4.386c-.264 0-.475-.208-.475-.465V9.947Z" fill="#0F1013"/><path d="M6.602 10.742c-.786-.078-1.059-.98-1.127-1.263h.651c.263 0 .476.21.476.466v.797ZM5.046 9.479c-.05.258-.298 1.226-1.134 1.269V9.947c0-.258.211-.466.475-.466h.66Z" fill="#F9D93A"/><path d="M13.808 9.947c0-.258.211-.466.475-.466h1.74c.263 0 .476.208.476.466v1.063c0 .257-.213.465-.475.465h-1.74c-.264 0-.475-.208-.475-.465V9.947Z" fill="#0F1013"/><path d="M16.499 10.742c-.786-.078-1.059-.98-1.127-1.263h.651c.263 0 .476.21.476.466v.797ZM14.943 9.479c-.05.258-.298 1.226-1.134 1.269V9.947c0-.258.211-.466.475-.466h.66Z" fill="#F9D93A"/><path d="M10.181 7.423c-2.368.002-5.627.201-7.718.36-1.605.121-2.847-1.081-1.78-2.218C2.958 3.146 8.515.09 10.198.09c1.788 0 7.237 3.056 9.512 5.476 1.067 1.137.09 2.217-1.521 2.217-1.798 0-5.542-.358-7.907-.36Z" fill="#E89133"/><path d="M14.73 1.889c-.236-.775-.276-1.163.444-1.165h1.596c.96-.017.565.722.47 1.446-.123.953-.123 1.242-.123 1.242C17.117 3.412 14.731 1.9 14.73 1.889Z" fill="#D22431"/></svg>` },
  { id:'cajasocial', label:'Caja Social', nombre:'Banco Caja Social', color:'#E2222E', tipo:'banco', svg:`<svg aria-hidden="true" width="24" height="24" viewBox="0 0 193.18 192.92" xmlns="http://www.w3.org/2000/svg"><path d="m107.81 171.16c.02 4.39-.84 8.57-3.1 12.37-4.38 7.4-11.97 7.51-16.14-.02-4.56-8.23-4.54-16.8 .08-25.01 4.13-7.34 11.58-7.23 15.96-.04 2.37 3.9 3.23 8.19 3.2 12.7zm65.07-63.5c-6.43-.04-11-1.01-15.03-3.8-6.05-4.2-6.04-10.58-.02-14.81 7.53-5.29 20.75-5.05 27.74 .51 5.07 4.03 5.08 9.72 .02 13.77a16.42 16.42 0 0 1-3.47 2.11c-3.45 1.57-7.07 2.26-9.24 2.22zm-65.07-85.82c.05 3.77-.65 7.39-2.23 10.82-.62 1.34-1.39 2.6-2.36 3.72-4.03 4.65-9.47 4.66-13.32-.15-3.99-4.99-4.89-10.87-4.4-17.04 .28-3.44 1.15-6.74 2.98-9.72 .52-.85 1.09-1.69 1.76-2.43 3.95-4.36 9.22-4.27 12.97 .27 3.49 4.21 4.55 9.22 4.6 14.53zm-85.92 85.81c-4.83 0-9.39-.97-13.44-3.73-6.14-4.19-6.13-10.69-.02-14.92 7.2-4.98 19.49-5.04 26.73-.13 6.3 4.27 6.32 10.88 .01 15.13-4 2.71-8.52 3.64-13.28 3.65zm127.57-73.9c6.92 .02 11.31 5.89 9.66 12.89-1.52 6.46-7.24 11.52-13.82 12.23-6.91 .74-11.9-4.77-10.9-12.04 .96-7 7.98-13.1 15.06-13.08zm-115.67 9.95c.02-6.39 4.84-10.52 11.52-9.89 7.15 .67 13.73 7.94 13.69 15.11-.04 6.34-5.28 10.83-11.56 9.89-7.63-1.16-13.68-7.85-13.65-15.11zm100.47 100.46c-.04-6.21 4.62-10.55 10.84-10.07 7.53 .58 13.93 7.1 14.35 14.63 .33 5.95-4.12 10.55-10.15 10.48-7.79-.1-14.98-7.28-15.04-15.04zm-100.47 4.96c.02-7.81 7.36-15.12 15.16-15.08 6.54 .03 10.97 5.35 9.87 11.83-1.21 7.15-7.13 12.71-14.14 13.28-6.2 .5-10.9-3.82-10.89-10.03z" fill="#E2222E"/><path d="m44.979 125.08c-.83-.08-1.67-.06-2.47-.24-5.08-1.14-7.01-5.82-4.25-10.23 2.69-4.3 8.74-6.75 13.62-5.51 4.9 1.24 6.8 6.02 3.95 10.24-2.56 3.82-6.3 5.57-10.85 5.74zm22.99 22.79c.32-4.67 2.04-8.6 6.29-11.01 4.01-2.28 8.26-.52 9.58 3.88 1.52 5.08-1.16 11.64-5.82 14.24-4.69 2.61-9.43-.07-10.04-5.69-.05-.47-.01-.95-.01-1.42zm-22.87-80c5.52 0 10.83 3.78 11.86 8.4 .61 2.74-.48 5.22-2.9 6.63-5.76 3.34-15.09-.52-16.84-6.96-1.09-4.01 1.8-7.63 6.46-8.06 .47-.05 .94-.01 1.42-.01zm22.77-22.88c.07-.73 .08-1.39 .2-2.02 1.14-5.77 6.14-7.76 10.95-4.36 3.92 2.77 6.07 8.57 4.89 13.2-1.2 4.72-5.57 6.67-9.78 4.19-4.16-2.47-5.94-6.39-6.26-11.01zm57.44 .05c-.14 3.64-1.43 6.84-4.07 9.35-2.3 2.18-4.97 3.49-8.22 2.14-2.56-1.06-4.27-4.29-4.08-7.69 .2-3.61 1.49-6.77 4.15-9.31 2.56-2.45 5.67-3.23 8.25-2.06 2.47 1.11 4.1 4.23 3.97 7.57zm22.92 22.8c4.35-.01 7.35 2.11 7.92 5.58 .27 1.66-.2 3.17-1.01 4.57-2.59 4.54-8.91 7.13-13.96 5.77-4.53-1.22-6.35-5.43-4.15-9.58 1.97-3.72 6.57-6.33 11.2-6.34zm-32.7 68.07c1.12-.08 2.29 .31 3.41 .89 4.77 2.48 7.55 9.42 5.85 14.51-1.4 4.18-5.27 5.79-9.22 3.83-4.97-2.46-7.86-9.45-6.07-14.68 .99-2.89 3.12-4.54 6.03-4.55zm32.74-10.86c-3.66-.02-6.81-1.31-9.4-3.89-2.6-2.58-3.5-5.79-2.27-8.34 1.56-3.2 4.5-4.08 7.7-4.02 3.42 .06 6.5 1.32 8.95 3.74 2.3 2.27 3.76 4.92 2.54 8.27-.98 2.72-3.76 4.22-7.52 4.24z" fill="#008FD1"/><path d="m184.71 52.588c4.83-.01 7.54 1.85 8.09 4.99 .4 2.29-.55 4.22-2.06 5.8-3.01 3.15-6.71 4.57-11.08 3.73-4.44-.85-6.39-5.03-4.09-8.91 2.23-3.77 5.78-5.39 9.14-5.61zm-116.42 129.35c-.2 3.43-1.39 6.46-3.98 8.79-1.98 1.78-4.29 2.82-6.99 1.77-2.73-1.06-3.71-3.45-3.85-6.08-.22-4.22 1.41-7.76 4.81-10.32 1.94-1.45 4.16-2.08 6.49-.87 2.7 1.4 3.38 3.92 3.52 6.71zm117.55-42.47c-3.29-.01-6.14-1.19-8.43-3.52-1.89-1.93-3.15-4.22-2.18-7.04 .95-2.77 3.24-3.73 5.91-4.09 4.02-.55 9.15 2.02 11.14 5.59 2.31 4.15 .02 8.45-4.84 9.06-.52 .06-1.06 0-1.6 0zm-175.18-71.3c-3.05-.18-6.12-1.35-8.5-4.01-1.75-1.95-2.75-4.18-1.78-6.81 .98-2.66 3.24-3.75 5.83-3.93 4.58-.32 8.34 1.42 10.94 5.26 1.29 1.92 1.6 4.07 .46 6.21-1.08 2.04-3.6 3.26-6.95 3.28zm129.1-61.11c-.05 3.5-1.24 6.32-3.52 8.66s-5.22 3.12-7.55 2.1c-2.36-1.03-3.93-3.92-3.73-7.09 .19-3.1 1.28-5.87 3.51-8.1 2.09-2.09 4.56-3.36 7.51-2.17 2.98 1.2 3.72 3.87 3.78 6.6zm-87.11 .5c-.01-4.6 2.69-7.5 6.63-7.14 .85 .08 1.61 .39 2.34 .76 4.41 2.26 6.94 8.54 5.34 13.23-1.29 3.78-4.83 5.21-8.39 3.38-3.45-1.76-5.91-6.02-5.92-10.23zm-41.2 118.04c1.09-.02 2.14 .12 3.15 .49 3.51 1.28 4.91 4.6 3.38 8.02-2.1 4.7-8.88 7.5-13.71 5.67-3.74-1.42-5.06-5.19-2.92-8.69 2.29-3.74 5.82-5.35 10.1-5.49zm129.06 58.74c-.02 4.97-1.83 7.54-4.9 8.14-1.42 .27-2.71-.09-3.93-.7-4.42-2.22-7.02-8.53-5.46-13.21 1.25-3.77 4.85-5.34 8.36-3.47 4.07 2.18 5.77 5.85 5.93 9.24z" fill="#008FD1"/><path d="m62.709 101.79c-.37-.06-1.02-.13-1.64-.3-2.61-.7-4.33-2.81-4.26-5.19s2.03-4.47 4.72-5.01c.99-.2 2.01-.19 3 .01 2.89 .58 4.98 3.08 4.7 5.57-.31 2.77-3.05 4.93-6.52 4.92zm63.47 19.38c-.03 2.71-2.16 4.82-4.88 4.82-3.48 .01-6.72-3.21-6.75-6.7a4.86 4.86 0 0 1 4.98-4.91c3.52 .07 6.69 3.31 6.65 6.79zm-47.57-47.44c-.03 2.77-2.07 4.78-4.85 4.77-3.55 0-6.69-3.14-6.7-6.68-.01-2.82 2.17-4.96 4.95-4.88 3.59 .1 6.65 3.24 6.6 6.79zm18.03-17.03c1.66 .02 2.93 .8 3.93 2.07 .82 1.05 1.22 2.29 1.36 3.59 .36 3.34-2.09 6.59-5.08 6.77-2.88 .18-5.42-2.56-5.52-5.95-.1-3.61 2.27-6.51 5.31-6.48zm22.81 21.8c-2.74 0-4.85-2.06-4.89-4.78-.05-3.46 3.14-6.72 6.65-6.79 2.79-.05 4.99 2.11 4.97 4.89-.02 3.53-3.19 6.68-6.73 6.68zm-40.84 40.77c0 3.54-3.16 6.7-6.69 6.71-2.72 .01-4.83-2.08-4.86-4.81-.04-3.58 3.25-6.87 6.79-6.81 2.74 .06 4.77 2.15 4.76 4.91zm51.33-17.48c-.27-.05-.8-.11-1.32-.23-2.83-.63-4.66-2.73-4.59-5.26 .06-2.38 2.03-4.48 4.72-5 .99-.19 2.01-.19 3 .01 2.89 .58 4.98 3.08 4.7 5.57-.31 2.75-3.08 4.93-6.51 4.91zm-38.61 28.19c.01-3.44 2.33-6.16 5.27-6.16 2.91 0 5.32 2.76 5.36 6.13 .03 3.39-2.52 6.36-5.42 6.3-2.9-.05-5.22-2.85-5.21-6.27z" fill="#E2222E"/></svg>` },
  { id:'efectivo', label:'Efectivo', color:'#f0b840', tipo:'efectivo', svg:`<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>` },
  { id:'ahorro', label:'Ahorro', color:'#60f0b0', tipo:'ahorro', svg:`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/></svg>` },
  { id:'otro',     label:'Otra',        color:'#888880', tipo:'banco', svg:`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20"/><circle cx="7" cy="15" r="1.2" fill="currentColor" stroke="none"/><path d="M12 15h5"/></svg>` },
];

export function getIconoData(iconoId){
  return ICONOS_CUENTA.find(x=>x.id===iconoId)||ICONOS_CUENTA[ICONOS_CUENTA.length-1];
}

export function renderIconoCustom(c, size=30){
  const icono=getIconoData(c.icono);
  const hex=colorLegible(c.color||icono.color||'#60b0f0');
  const hexRgb=hexToRgb(hex);
  if(icono && icono.id!=='otro'){
    return html`<div class="cuenta-ico-box" style="width:${size}px;height:${size}px;border-radius:${Math.round(size*.28)}px;background:rgba(${hexRgb},.18);color:${hex};">${raw(icono.svg)}</div>`;
  }
  // Fallback: iniciales (derivadas de c.nombre, texto libre — antes se interpolaban sin
  // escapar; con solo 2 caracteres el vector real era mínimo, pero html`` lo cierra igual
  // que el resto de free text de este archivo, sin depender de que siga siendo así)
  const iniciales=(c.nombre||'?').split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
  return html`<div class="cuenta-ico-box cuenta-ico-box-ini" style="width:${size}px;height:${size}px;border-radius:${Math.round(size*.28)}px;background:rgba(${hexRgb},.18);font-size:${Math.round(size*.38)}px;color:${hex};">${iniciales}</div>`;
}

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
export function ocultarInvitacionCuentas(){S.invitacionCuentasOculta=true;save();refresh();}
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
  if(eraLaPrimera){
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
export function hexToRgb(hex){
  if(!hex||hex.length<7)return'96,176,240';
  const r=parseInt(hex.slice(1,3),16);
  const g=parseInt(hex.slice(3,5),16);
  const b=parseInt(hex.slice(5,7),16);
  return`${r},${g},${b}`;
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
  if (!primera) return; // sin cuentas: la columna central queda vacía y la lista trae «Agregar cuenta»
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
    // Abono de deuda con extra (Me deben): se guardan como dos movimientos (el abono es neutro, el extra es ingreso real), pero
    // para quien mira la cuenta es UN solo movimiento por lo que recibió: abono + extra a la misma cuenta = una fila por el
    // total (el desglose va en el detalle); a cuentas distintas, una fila por cuenta, cada una con la otra en «otras cuentas».
    const partesDeAbono = (S.movimientos || []).filter(x => x._abonoId);
    (S.movimientos || []).forEach(m => {
      // Ingreso de Alcancía sin cuenta de origen (propio/regalo/mandado): no movió esta cuenta, así que no
      // es un movimiento de la cuenta y no se lista en su historial (ver alcancia.md §3).
      if (m._esAlcanciaIngreso) return;
      if (!coincide(m.fuente)) return;
      let montoAbonoTotal = null, otrasDelAbono = null;
      if (m._abonoId) {
        const grupo = partesDeAbono.filter(x => x._abonoId === m._abonoId);
        const mismaCuenta = grupo.filter(x => x.fuente === m.fuente);
        // El extra que cayó en la misma cuenta que (una parte de) el abono ya está sumado en la fila del abono.
        if (m._parteAbono === 'extra' && mismaCuenta.some(x => x._parteAbono === 'abono')) return;
        if (m._parteAbono === 'abono') montoAbonoTotal = mismaCuenta.reduce((a, x) => a + (+x.monto || 0), 0);
        const otras = grupo.filter(x => x.fuente !== m.fuente).map(x => ({ fuente: x.fuente, monto: +x.monto }));
        if (otras.length) otrasDelAbono = otras;
      }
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
      const montoDisplay = montoAbonoTotal !== null ? montoAbonoTotal : esApertura ? +m.monto : esTransferencia ? (esIntercambioSalida ? -m.monto : +m.monto) : esEntrada ? +m.monto : -m.monto;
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
      if (otrasDelAbono) _otrasCuentas = otrasDelAbono;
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
  Libro.filasPropias(S).filter(f => coincide(f.cuenta)).forEach(f => {
    movimientos.push({
      tipo: f.monto >= 0 ? 'ingreso' : 'salida_manual', fecha: f.fecha, desc: f.desc || (f.monto >= 0 ? textoEntrada : textoSalida), monto: f.monto, fuente: f.cuenta, _idx: _idx++,
      _movimientoId: f.ref, _fuenteOrigen: f.cuenta, _fuenteDestino: '', _origen: f.etiqueta, _otrasCuentas: null, _secundario: true, _origenSeccion: f.etiqueta, _alcanciaOculto: false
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
  ocultarInvitacionCuentas,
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
   grupo "Cuentas", el más grande de los ~80 listeners originales
   (ver auditoria-tecnica.md, nota del 2026-07-26). Mismo criterio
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
exponerGlobales({ _origenLibroCta, ICONOS_CUENTA, _consultaPcCuentas, MOVIMIENTOS_PAGINA, _movimientosFilters, _MIN_RETIRO, TR_MIN_EFECTIVO, btnAgregarCuentaCustom, _nuevaCuentaNombreInput, btnCrearCuentaCustom, btnAgregarDineroConf, btnAgregarDineroMenuConf, btnRdConf, btnEaConf, btnTrConf, btnSwitchTr, _selectorCuentasLista, _archivadasLista, _volverDeArchivadas, _detalleSimple, _detalleAhorro, agregarDineroMenuDestino, agregarDineroMenuMonto, trOrigen, trDestino, trMonto });
exponerVariables({ cuentaActual: [() => cuentaActual, v => { cuentaActual = v; }] });
