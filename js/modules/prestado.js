/* ═══════════════════════════════════════════════════════════════
   js/modules/prestado.js

   Módulo Préstamos ("Prestado"): Me deben (S.deudores) + Yo debo
   (S.misDeudas) + Préstamo con tarjeta de crédito.

   Integra con S.personas: crear/vincular persona al agregar un deudor o una deuda, refrescar el detalle al editar desde el sheet
   global, y el selector de persona compartido.

   Ver docs/prestado.md (sección 6, integración con S.personas).

   Los eventos van por data-action (`Events.attr('prestado:abrirDeudor', d.id)`), nunca por onclick inline (CSP). Los
   `stopPropagation` sueltos van con addEventListener directo al armar las filas (ver extRenderPartes).

   Depende de utilidades ya definidas en el núcleo de index.html:
   S, save, refresh, escHtml, fmt, fmtInput, parseMoney, uid, hoy,
   toast, dialogo, openSheet, closeSheet, showScreen, sumarFuente,
   descontarFuente, getFuentesSinTC, getFuentes, fuenteLabel,
   fuenteBadgeClass, poblarFuente, opcionesCuenta,
   abrirDetalleMovimiento, Formulario, calcC — y del motor
   genérico de diferencial (diffRegistrarInstancia/diffToggle/
   diffResumen/diffReset/diffEstaAbierto/diffCalcular/diffAplicar) y
   de split (crearSplitWidget/splitToggle/splitAgregarRow/splitGetData/
   splitPreview), ambos compartidos con Mesada y Encargos y por eso
   siguen viviendo en index.html. Este módulo registra sus PROPIAS
   instancias de esos motores ('prtc', 'abonoEncCuenta' y, desde esta
   migración, 'abonoDestino' — el split del destino del abono, que antes
   tenía su propia implementación casera con un botón "×" de texto en vez
   del ícono SVG del resto de la app), igual que ya hacía Encargos con
   las suyas.
   ═══════════════════════════════════════════════════════════════ */

import { exponerGlobales, exponerVariables } from '../core/puente.js';
import { crearSplitWidget, splitGetData, splitReset, splitToggle } from '../core/split.js';
import { diffAplicar, diffCalcular, diffEstaAbierto, diffRegistrarInstancia, diffRenderHistorial, diffReset } from '../core/diferencial.js';
import { parseMoney, save } from '../core/persistencia.js';
import { html, raw } from '../core/html-tag.js';
import { S, TIPO_PAGO_COMPLETO, esAbonoDeDeuda, escHtml, fmt, fmtInput, hoy, uid } from '../core/estado.js';
import { Fuente, Libro, Plata, descontarFuente, fuenteHtml, fuenteLabel, getFuentes, getFuentesSinTC, getSaldoFuente, opcionesCuenta, poblarFuente, sumarFuente } from '../core/cuentas-fuentes.js';
import { calcC } from '../core/nu-calc.js';
import { Deudas, encargoLibre, getDeudorSaldo, getMiDeudaSaldo, tcCupoDisponible } from '../core/calc-helpers.js';
import { Personas } from '../core/personas-core.js';
import { avisarMovimientoBloqueado, avisarNoSePuede, confirmarBorrarMovimientoViejo, confirmarEliminar, nivelAntiguedadMovimiento, toast } from '../core/dialogos.js';
import { borrarMovimientoEspejo, registrarMovimientoEspejo } from '../core/cuenta-efectos.js';
import { _actualizarMasPersonasSub, _inyectarPersonaSheets, _renderColorPicker, abrirEditarPersonaGlobal, abrirPerfilPersona, abrirSelPersona } from './personas.js';
import { apagarBoton, emptyInline, emptyState, mostrarSi } from '../core/utilidades-ui.js';
import { Events } from '../core/events.js';
import { Refresh, refresh } from '../core/refresh.js';
import { Loader } from '../core/lazy-loader.js';
import { medirPatrimonioParaHistorial, purgarEfectoEnHistorial } from '../core/patrimonio.js';
import { FuentesFiltro } from '../core/fuentes-filtro.js';
import { Formulario } from '../core/formulario.js';
import { closeSheet, openSheet, showScreen } from '../core/navegacion.js';
import { Duenos, abrirDetalleMovimiento, confirmarSimulacionReversion, registrarDueno } from '../core/movimientos.js';
import { mostrarAlertaFuente } from '../core/formularios-ui.js';
import { Ui } from '../core/ui.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ _alternarArchivadosDeudas, _prestMontoSalida, _updatePrestSplitResumen, _deudaCuentasDe, _deudaOperacionesPosteriores, _deudaTieneCuentaAfectada, _verificarIntegridadSaldoDeudor, _revertirDestinoAbono, _revertirDestinosAbono, _getOrCrearHistorico, getGrupoSaldo, _gruposAbiertos, _autoCerrarGruposEnCero, _crearGrupoDeudor, _autoGrupoIdMovimiento, _resolverGrupoIdMovimiento, _resolverGrupoIdSel, _colorDeuda, _renderListaDeudas, renderDeudoresList, renderMisDeudasList, _htmlHistorialPorGrupos, _pintarEncabezadoDeuda, _mostrarPanelPrestamos, _marcarPersonaActivaEnListas, _abrirPersonaPorDefectoPrestamos, abrirDeudor, _abrirPerfilDesdeDeudor, volverDeudores, eliminarDeudorActual, _prEnsureAlcancia, _revertirMovimientoDeudor, _revertirMovimientoDeudorImpl, eliminarMovimientoDeudor, initMovimientoSheet, _movimientoTieneEncargoVinculado, _movimientoEsPerdon, toggleMovimientoPerdon, _initMovimientoGrupoSelector, _initGrupoSelector, confirmarMovimiento, _planErr, _errMonto, _errSumaCuentas, _errFilaSinCuenta, _mostrarErrorPlan, _planMovimiento, _aplicarMovimiento, _aplicarPerdon, _planPrestamo, _aplicarPrestamo, _planExtra, _aplicarExtraPartes, _planAbonoEncargo, _aplicarAbonoEncargo, _planAbonoNormal, _aplicarAbonoNormal, _confirmarMovimientoInterno, toggleDesdeEncargo, onChangeMovimiento_encargo_sel, onChangeMovimiento_encargo_cuenta, _actualizarEncargoPreview, _onMovimientoMontoInput, abonoSplitResumen, toggleExtraSection, extAddParte, extDelParte, extSetTipo, extSetMonto, extSetCuenta, extSetDesc, extSetQuien, extRenderPartes, extResumenPartes, _pintarTabPrestamos, cambiarTabPrestamos, abrirMiDeuda, volverMisDeudas, _misDeudasEl, _misDeudasEsPerdon, _misDeudasExtra, _misDeudasTotalCuentas, _updateMisDeudasSplitResumen, _misDeudasTitulo, toggleMisDeudasExtra, toggleMisDeudasPerdon, abrirMovimientoMiDeuda, _planMovimientoMiDeuda, _aplicarMovimientoMiDeuda, confirmarMovimientoMiDeuda, _revertirMovimientoMiDeuda, _revertirMovimientoMiDeudaImpl, eliminarMovimientoMiDeuda, eliminarMiDeuda, _actualizarBtnPrestamoTC, abrirSheetPrestamoTC, confirmarPrestamoTC, _resetEncargoCuentaSplitToggleStyle, _abonoEncargoCuentaSplitPreview, editarDeudorActual, _abrirSheetNuevaPersona, _abrirPerfilDesdeDeudorActual, _abrirSheetNuevoPrestamo, _abrirSheetAbono, _abrirSheetPagoCompleto, _abrirSheetNuevaDeuda, _abrirMovimientoMiDeudaRecibido, _abrirMovimientoMiDeudaPago, _confirmarMovimientoConGuard, _irADeudor, _abrirPerfilDesdeMiDeuda, _abrirPerfilDesdeMiDeudaActual, _irAMiDeuda, editarMiDeudaActual, guardarEditarMiDeuda, _onSelPersonaMeDeben, _onSelPersonaYoDebo });

/* ---- PRÉSTAMO CON ORIGEN DIVIDIDO ----
   Migrado al motor genérico de split.js (crearSplitWidget/splitToggle/
   splitAgregarRow/splitGetData), igual que ya hacía 'abonoDestino' más
   abajo en este mismo archivo y Encargos en el suyo. Antes esta instancia
   tenía su propia implementación casera (_prestSplitRows + _renderPrestSplit)
   que había quedado desalineada del motor común: arrancaba con 1 sola fila
   en vez de 2, dejaba elegir tarjetas de crédito como fuente (getFuentes()
   en vez de getFuentesSinTC()) y no evitaba repetir la misma cuenta en dos
   filas (splitActualizarOpciones, que sí tienen el resto de instancias).
   Al pasar por el motor genérico las tres quedan resueltas de una: mínimo
   2 filas, exclusión de TC vía getFuentesSinTC(), y no-repetir-cuenta
   entre filas. */
export let _prestSplitMode = false;

export const _spotify_prest = crearSplitWidget('prest', {
  simpleId:'mov_fuente_simple', splitId:'mov_fuente_split', toggleId:'mov_split_toggle', rowsId:'mov_split_rows',
  getModo:()=>_prestSplitMode, setModo:v=>{_prestSplitMode=v;},
  // Solo cuentas con saldo >= $1: de una cuenta vacía no puede salir el préstamo.
  fuentes:()=>({ sentido:'sale', extra:_optGanancia }),
  onPreview:_updatePrestSplitResumen
});

/* ---- "EL VALOR ERA DIFERENTE" EN NUEVO PRÉSTAMO (instancia 'prestamoDif') ----
   Caso: compré algo por 698.000 y le cobro 700.000 a la persona (siempre redondea).
   mov_monto = lo que le cobro (la deuda), real = lo que realmente salió de mi cuenta.
   El margen (dijo - real) es un ingreso mío, pero nunca tocó una cuenta (quedó prestado
   directamente) → mismo criterio que "Préstamo con TC" (instancia 'prtc'): ingreso fantasma
   fuente:'' (permiteMiCuenta:false), enlazado al préstamo para poder borrarlo con él. */
export const _diferencial_prestamoDiferencial = diffRegistrarInstancia('prestamoDif', {
  ids: { wrap: 'mov-dif-wrap', body: 'mov-dif-body', icon: 'mov-dif-icon', real: 'mov_dif_real', resumen: 'mov-dif-resumen' },
  permiteBeneficiarios: false,
  permiteIntercambio: false,
  permiteMiCuenta: false,
  exigeMargenPositivo: true,
  labelMargenNegativo: 'El valor real debe ser menor que lo que le cobras',
  flagIngresoFantasma: '_prestadoDirectamente',
  getDijo: () => parseMoney(document.getElementById('mov_monto')?.value) || 0,
  descMargen: (movimiento) => `Margen préstamo — ${movimiento._deudorNombre || ''}: `,
  // Con el split de cuentas abierto, "lo que falta repartir" depende del valor real.
  onToggle: () => { if (_prestSplitMode) _updatePrestSplitResumen(); },
  onResumen: () => { if (_prestSplitMode) _updatePrestSplitResumen(); }
});

// Plata que de verdad sale de las cuentas en este préstamo: el valor real si el bloque
// "El valor era diferente" está abierto y es menor que el monto cobrado; si no, el monto.
export function _prestMontoSalida() {
  const monto = parseMoney(document.getElementById('mov_monto')?.value) || 0;
  if (!diffEstaAbierto('prestamoDif')) return monto;
  const calc = diffCalcular('prestamoDif');
  const real = calc ? calc.real : 0;
  return (real > 0 && real < monto - 0.5) ? real : monto;
}



// Un préstamo dado nunca sale de una tarjeta de crédito propia (eso es
// "Préstamo con TC", un flujo aparte) — mismo filtro que ya usa
// _getAbonoDestinoFuentesOptions más abajo. Se agrega además la opción
// "ganancia" (plata virtual que nunca salió de ninguna cuenta), propia
// de esta instancia.
// «Ganancia»: el préstamo no salió de ninguna cuenta (no filtra por saldo).
export const _optGanancia = selectedVal => `<option value="ganancia"${selectedVal==='ganancia'?' selected':''}><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ico-inline"><ellipse cx="12" cy="17" rx="8" ry="5"/><path d="M4 17v-4c0-2.76 3.58-5 8-5s8 2.24 8 5v4"/><path d="M4 13c0-2.76 3.58-5 8-5s8 2.24 8 5"/></svg> Ganancia (no salió plata)</option>`;

export function _updatePrestSplitResumen(){
  const splitData = splitGetData('prest');
  const totalSplit = splitData.reduce((a,r)=>a+(r.monto||0),0);
  const montoTotal = _prestMontoSalida();
  const resEl = document.getElementById('mov_split_resumen');
  if(resEl){
    const diff = montoTotal - totalSplit;
    if(montoTotal && Math.abs(diff)>1){
      resEl.innerHTML = html`<span class="c-amber">Total dividido: ${fmt(totalSplit)} de ${fmt(montoTotal)} · ${diff>0?'Faltan':'Sobran'} ${fmt(Math.abs(diff))}</span>`;
    } else if(montoTotal){
      resEl.innerHTML = html`<span class="c-green">Total: ${fmt(totalSplit)}</span>`;
    } else { resEl.textContent = ''; }
  }
  // Mostrar aviso de la(s) fila(s) de "ganancia" (plata virtual)
  const metaEl = document.getElementById('mov_split_metas');
  if(!metaEl) return;
  const impactos = [];
  const gananciaTotal = splitData.filter(r=>r.fuente==='ganancia').reduce((a,r)=>a+(r.monto||0),0);
  if(gananciaTotal>0){
    impactos.push(html`<div class="pr-impacto pr-impacto-ok">
      <div class="pr-imp-ok"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ico-inline"><ellipse cx="12" cy="17" rx="8" ry="5"/><path d="M4 17v-4c0-2.76 3.58-5 8-5s8 2.24 8 5v4"/><path d="M4 13c0-2.76 3.58-5 8-5s8 2.24 8 5"/></svg> ${fmt(gananciaTotal)} de este préstamo es <b>ganancia tuya</b> que aún no recibiste — no se descuenta de ninguna cuenta. Cuando te paguen el préstamo completo, esa parte se sumará como ganancia.</div>
    </div>`);
  }
  splitData.forEach(r=>{
    if(!r.fuente || !Fuente.esCajita(r.fuente) || !r.monto) return;
    const cajitaId = r.fuente.split(':')[1];
    const c = (S.cajitas||[]).find(x=>x.id===cajitaId);
    if(!c || !c.meta || typeof calcC!=='function') return;
    const saldoActual = calcC(c).val;
    const saldoTras = saldoActual - r.monto;
    const minimo = c.meta.minimo || 0;
    const obj = c.meta.objetivo || 0;
    impactos.push(html`<div class="pr-impacto pr-impacto-warn">
      <div class="pr-imp-nombre">${c.nombre}</div>
      <div class="pr-imp-linea">Disponible ahora: <b class="pr-t-text">${fmt(saldoActual)}</b> <i class="fa-solid fa-arrow-right cuenta-flecha"></i>tras préstamo: <b class="${saldoTras<0?'c-red':'pr-t-text'}">${fmt(saldoTras)}</b></div>
      ${obj ? html`<div class="pr-imp-meta">Meta: ${fmt(obj)} · ${fmt(Math.max(0,obj-saldoTras))} aún por ahorrar (tras préstamo)</div>` : ''}
      ${minimo && saldoTras < minimo ? html`<div class="pr-imp-minimo">Quedarás ${fmt(minimo-saldoTras)} por debajo del mínimo (${fmt(minimo)})</div>` : ''}
    </div>`);
  });
  metaEl.innerHTML = html`${impactos}`;
}

/* ---- FIN METAS / SPLIT ---- */
/* ---- DEUDORES (Personas a quienes les presté dinero) ---- */
export let deudorActualId = null;
export let movimientoTipo = 'prestamo'; // 'prestamo' | 'abono'

// getDeudorSaldo() se movió a js/core/calc-helpers.js: es un
// reduce puro sobre d.movimientos y "Necesita atención" (inicio.js) lo necesita
// en el PRIMER render — con este archivo lazy, las tarjetas "X te debe $…"
// aparecían recién al cargarlo y empujaban todo Inicio hacia abajo (CLS).
// Sigue siendo global: el resto de este archivo lo usa igual que antes.
// Cuenta(s) realmente afectadas por un movimiento de deudor — la(s) fuente(s)
// si fue un préstamo dado, el destino si fue un abono/pago_completo recibido.
// Cuentas que tocó un movimiento de deuda, de cualquier dirección. Los tipos son
// disjuntos, así que no hace falta saber la dirección:
//   prestamo → sale de fuente(s) · recibido → entra a destino
//   abono / pago_completo → entra a destino · pago → sale de fuente
export function _deudaCuentasDe(m) {
  if (m.tipo === 'prestamo') return (m.fuentes && m.fuentes.length) ? m.fuentes.map(f => f.fuente).filter(Boolean) : (m.fuente ? [m.fuente] : []);
  if (m.tipo === 'pago') return (m.fuentes && m.fuentes.length) ? m.fuentes.map(f => f.fuente).filter(Boolean) : (m.fuente ? [m.fuente] : []);
  if (m.destinos && m.destinos.length) return m.destinos.map(r => r.fuente).filter(Boolean);
  return m.destino ? [m.destino] : [];
}
// Cantidad de movimientos posteriores de la misma deuda que tocaron alguna de
// las mismas cuentas — criterio de "operaciones posteriores" de la
// protección por antigüedad (ver js/core/dialogos.js#nivelAntiguedadMovimiento y
// docs/proteccion-antiguedad-movimientos.md §4).
export function _deudaOperacionesPosteriores(d, m) {
  if (!m.fecha) return 0;
  const cuentas = _deudaCuentasDe(m);
  if (!cuentas.length) return 0;
  return (d.movimientos || []).filter(m2 => m2.id !== m.id && m2.fecha && m2.fecha > m.fecha && _deudaCuentasDe(m2).some(c => cuentas.includes(c))).length;
}
// True si borrar este movimiento de deuda realmente revierte el saldo de
// alguna cuenta real, un depósito de Alcancía, la deuda de una TC, o un
// movimiento de un encargo (ver docs/proteccion-antiguedad-movimientos.md).
// Un movimiento íntegramente "Sin especificar" (o "Ganancia", que
// explícitamente no mueve plata) no toca nada de eso, así que no hay ningún
// saldo que la protección por antigüedad deba proteger.
export function _deudaTieneCuentaAfectada(m) {
  // "Yo debo": un recibido sin destino o un pago sin fuente no mueven nada.
  if (m.tipo === 'recibido') return !!m.destino || !!(m.destinos && m.destinos.some(r => r.fuente));
  if (m.tipo === 'pago') {
    // Un perdón recibido (ingreso) o un pago de más (gasto) no mueven ninguna cuenta,
    // pero borrarlos quita un ingreso/gasto real del mes: misma protección.
    if (m._perdon && m._ingresoPerdonId) return true;
    if (m.extra && m.extra.gastoId) return true;
    return !!m.fuente || !!(m.fuentes && m.fuentes.some(f => f.fuente));
  }
  if (m._viaAlcancia && m._alcanciaMovimientoId) return true;
  // Perdón de deuda: no toca ninguna cuenta, pero borrarlo quita un gasto real
  // del mes en que se registró — mismo criterio de protección por antigüedad.
  if (m._perdon && m._gastoPerdonId) return true;
  if (m.tipo === 'prestamo') {
    if (m._viaTC) return true;
    if (m.fuentes && m.fuentes.length) return m.fuentes.some(f => f.fuente && f.fuente !== 'ganancia');
    return !!(m.fuente && m.fuente !== 'ganancia');
  }
  // Abono / pago_completo
  if (m._viaEncargo && m._encargoId && m._encargoMovimientoId) return true;
  if (m.destinos && m.destinos.length) return m.destinos.some(r => r.fuente);
  if (m.destino) return true;
  return !!(m._extPartes && m._extPartes.some(p => p.tipo === 'guardar' && p.cuenta));
}
// Guardia de integridad: verifica que registrar/eliminar un movimiento cambió el saldo
// exactamente en lo esperado. Si no coincide, casi siempre significa que hay un movimiento
// duplicado o corrupto en d.movimientos que no se está viendo a simple vista.
export function _verificarIntegridadSaldoDeudor(d, saldoAntes, deltaEsperado) {
  if (!d) return;
  const saldoDespues = Deudas.saldo(d);
  const deltaReal = saldoDespues - saldoAntes;
  if (Math.abs(deltaReal - deltaEsperado) > Deudas.TOL) {
    console.warn(`[Integridad] Saldo de ${escHtml(Personas.nombre(d.personaId))} cambió ${deltaReal} en vez de ${deltaEsperado} (antes: ${saldoAntes}, después: ${saldoDespues}). Revisa d.movimientos por duplicados.`, d.movimientos);
    toast(`El saldo de ${Personas.nombre(d.personaId)} no cambió como se esperaba (esperado: ${fmt(deltaEsperado)}, real: ${fmt(deltaReal)}). Revisa su historial antes de seguir.`, 'err', 6000);
  }
}
// ── Libro (js/core/cuentas-fuentes.js): origen de cada cambio de saldo ────────────────────────────────────────────────
// _origenLibro(ref): al aplicar un movimiento, cada sumar/descontarFuente deja en el libro { modulo:'prestado', ref:<id del movimiento> }.
// _enReversion(ref, fn): al revertir, todo lo que fn() mueva queda como tipo 'reversion' con el id del movimiento revertido.
export const _origenLibro = Libro.origen('prestado');
export const _enReversion = (ref, fn) => Libro.conOrigen({ modulo: 'prestado', ref, rev: true }, fn);
// Revierte el efecto de UN abono sobre su cuenta destino: quita el movimiento espejo del
// historial y descuenta el saldo que había sumado. Si el abono guardó el id del espejo
// pero el espejo ya no existe, el saldo NO se descuenta otra vez (evita doble descuento).
// Sin id (abono antiguo, anterior al espejo) se descuenta igual.
export function _revertirDestinoAbono(destino, movimientoId, monto) {
  if (!destino) return;
  const existe = movimientoId ? borrarMovimientoEspejo(destino, movimientoId) : true;
  if (existe) descontarFuente(destino, monto);
}
// Igual, para un abono repartido entre varias cuentas (m.destinos[]).
export function _revertirDestinosAbono(destinos) {
  (destinos || []).forEach(r => {
    if (!r.fuente) return;
    _revertirDestinoAbono(r.fuente, r._movimientoId, r.monto);
  });
}
// ── Grupos de préstamo dentro de un deudor ──────────────────────────────
// Permiten separar "préstamo viejo" de "préstamo nuevo" con una misma
// persona sin duplicarla en la lista de Prestado. Cada movimiento lleva
// m.grupoId apuntando a d.grupos[]. El saldo TOTAL de la persona
// (getDeudorSaldo) no cambia — grupoId es puramente organizativo.
// Ver prestado.md §2.4 para el diseño completo.

// Obtiene el grupo "Histórico" del deudor, creándolo si todavía no existe.
// Es el balde por defecto: mientras el usuario no abra un grupo aparte a
// propósito (checkbox/selector), todo movimiento cae acá. Nunca se cierra
// solo por saldo — ver _autoCerrarGruposEnCero — así que una vez creado
// sigue contando como "1 grupo abierto" para siempre, y _autoGrupoIdMovimiento no
// vuelve a crear otro por defecto.
export function _getOrCrearHistorico(d, fecha) {
  if (!d.grupos) d.grupos = [];
  let historico = d.grupos.find(g => g.id === '_historico');
  if (!historico) {
    historico = { id: '_historico', nombre: 'Histórico', creadoEn: fecha || hoy(), cerrado: false };
    d.grupos.push(historico);
  }
  return historico;
}

// Saldo de un grupo específico dentro de un deudor (mismo criterio que
// getDeudorSaldo pero filtrado por grupoId).
export function getGrupoSaldo(d, grupoId) {
  return (d.movimientos || []).filter(m => m.grupoId === grupoId).reduce((a, m) => Deudas.abre(m) ? a + m.monto : a - m.monto, 0);
}

// Grupos abiertos (no cerrados manualmente) de un deudor, más recientes primero.
export function _gruposAbiertos(d) {
  return (d.grupos || []).filter(g => !g.cerrado).sort((a, b) => (b.creadoEn || '').localeCompare(a.creadoEn || ''));
}

// Cierra automáticamente los grupos con saldo 0 que no estén ya cerrados.
// Se llama tras registrar/eliminar un movimiento para mantener la lista de
// "grupos abiertos" limpia sin pedirle al usuario que cierre nada a mano.
// Excepción: "_historico" nunca se cierra solo, así llegue a $0 — es el
// balde por defecto y debe seguir contando como grupo abierto para que
// _autoGrupoIdMovimiento nunca tenga que crear uno nuevo sin que el usuario lo pida.
export function _autoCerrarGruposEnCero(d) {
  if (!d || !d.grupos) return;
  d.grupos.forEach(g => {
    if (g.id === '_historico') return;
    if (!g.cerrado && Math.abs(getGrupoSaldo(d, g.id)) < 1) g.cerrado = true;
    else if (g.cerrado && Math.abs(getGrupoSaldo(d, g.id)) >= 1) g.cerrado = false; // se reabrió (ej. se borró un abono)
  });
}

// Crea un grupo nuevo en el deudor y lo devuelve. nombre opcional — si no se
// da, se autogenera con la fecha para que nunca quede en blanco en la UI.
export function _crearGrupoDeudor(d, fecha, nombre) {
  if (!d.grupos) d.grupos = [];
  const g = { id: uid(), nombre: (nombre || '').trim() || ('Préstamo ' + (fecha || hoy())), creadoEn: fecha || hoy(), cerrado: false };
  d.grupos.push(g);
  return g;
}

// Resolución automática de grupoId: último recurso cuando el selector no
// decidió nada (0 grupos abiertos, o el checkbox/select no aplicaba).
// - 1 grupo abierto → lo reutiliza (caso normal: cae en Histórico).
// - 0 grupos abiertos → usa/crea el Histórico (nunca un grupo nuevo con
//   nombre de fecha "por sorpresa" — solo el usuario abre grupos aparte,
//   a propósito, con el checkbox/selector).
// - ≥2 grupos abiertos → esto solo pasa si igual no hubo selector visible
//   (ambigüedad real sin cómo resolverla sola); crea uno nuevo para no
//   adivinar a cuál de varios pertenece.
export function _autoGrupoIdMovimiento(d, fecha) {
  const abiertos = _gruposAbiertos(d);
  if (abiertos.length === 1) return abiertos[0].id;
  if (abiertos.length === 0) return _getOrCrearHistorico(d, fecha).id;
  return _crearGrupoDeudor(d, fecha).id;
}

// Resolución de grupoId para el sheet "Registrar movimiento" (initMovimientoSheet /
// confirmarMovimiento). Dos caminos posibles según lo que _initMovimientoGrupoSelector
// haya mostrado:
// 1. Selector visible (≥2 grupos abiertos): respeta lo elegido, incluyendo
//    crear uno nuevo si escogió "Es un préstamo nuevo".
// 2. Checkbox visible (exactamente 1 grupo abierto, tipo 'prestamo'): si el
//    usuario lo marcó, crea un grupo aparte en vez de fusionar con el único
//    abierto.
// Si ninguno de los dos se mostró, no hay nada que preguntar: automático.
export function _resolverGrupoIdMovimiento(d, fecha) {
  return _resolverGrupoIdSel('mov', d, fecha);
}

// Versión genérica de _resolverGrupoIdMovimiento, parametrizada por el prefijo de
// los ids en el DOM (ej. 'mov' para "Registrar movimiento", 'prtc' para
// "Préstamo con TC"). Así ambos sheets comparten la misma lógica de elegir
// a cuál préstamo abierto va el movimiento, o si arranca uno aparte.
export function _resolverGrupoIdSel(prefix, d, fecha) {
  const wrap = document.getElementById(prefix + '_grupo_wrap');
  if (wrap && wrap.style.display !== 'none') {
    const sel = document.getElementById(prefix + '_grupo');
    const val = sel ? sel.value : '';
    if (val === '__nuevo__') {
      const nombreInput = document.getElementById(prefix + '_grupo_nombre');
      return _crearGrupoDeudor(d, fecha, nombreInput ? nombreInput.value : '').id;
    }
    if (val) return val;
  }
  const checkWrap = document.getElementById(prefix + '_grupo_check_wrap');
  const check = document.getElementById(prefix + '_grupo_check');
  if (checkWrap && checkWrap.style.display !== 'none' && check && check.checked) {
    const nombreInput = document.getElementById(prefix + '_grupo_nombre');
    return _crearGrupoDeudor(d, fecha, nombreInput ? nombreInput.value : '').id;
  }
  return _autoGrupoIdMovimiento(d, fecha);
}

/* ── Lista de personas (Me deben / Yo debo): un solo render ─────────────
   Las dos listas eran casi idénticas; solo cambian los textos, a qué pantalla va cada
   tap y cómo se lee el saldo. Esa diferencia vive en esta tabla, no en dos funciones. */
export const _UI_LISTA = {
  favor: {
    el: 'deudoresList', abrir: 'prestado:abrirDeudor',
    // Con persona vinculada, el avatar abre su perfil; si no, el detalle.
    avatarAccion: d => ['prestado:abrirPerfilDeudor', d.id],
    // Estado vacío (emptyState de js/core/utilidades-ui.js): mismo molde en las dos listas; cambian el icono,
    // el título y la descripción, que dicen quién le debe a quién. Los dos botones abren el mismo
    // selector de personas, por eso los dos se llaman «Agregar persona».
    btnPie: 'btn-nueva-persona', titulo: 'titulo-deudores', btnAccion: 'prestado:abrirSheetNuevaPersona',
    vacioIcono: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="1.8" stroke-linecap="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>',
    vacioTitulo: 'Nadie te debe por ahora',
    vacio: 'Agrega a quien le prestes plata para llevar el registro de lo que te debe.',
    sub: s => s > 0 ? 'Pendiente por cobrar' : s < 0 ? 'Saldo a favor de él/ella' : 'Al día',
    claseMonto: s => s > 0 ? 'c-amber' : s < 0 ? 'c-red' : 'c-green',
    monto: s => fmt(s)
  },
  contra: {
    el: 'misDeudasList', abrir: 'prestado:abrirMiDeuda',
    avatarAccion: d => ['prestado:abrirPerfilPersonaDeDeuda', d.personaId],
    btnPie: 'btn-nueva-deuda', titulo: 'titulo-mis-deudas', btnAccion: 'prestado:abrirSheetNuevaDeuda',
    vacioIcono: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="1.8" stroke-linecap="round"><line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/></svg>',
    vacioTitulo: 'No le debes a nadie por ahora',
    vacio: 'Agrega a quien te preste plata para llevar el registro de lo que le debes.',
    sub: s => s > 0 ? 'Le debes' : s < 0 ? 'Saldo a tu favor' : 'Al día',
    claseMonto: s => s > 0 ? 'c-red' : 'c-green',
    monto: s => fmt(Math.abs(s))
  }
};

// Color de una deuda: sale de la persona (Personas.color); la deuda no guarda copia.
export function _colorDeuda(d) { return Personas.color(d.personaId); }

// Las personas archivadas se ocultan de estas listas (como en Personas) SOLO si están en cero: archivar exige cero, pero un respaldo o
// un movimiento llegado de otro dispositivo puede dejar plata a una persona archivada, y plata nunca se esconde.
const _verArchivados = { favor: false, contra: false };
const _estaArchivada = d => { const p = Personas.obtener(d.personaId); return !!(p && p.archivada) && Math.abs(Deudas.saldo(d)) < Deudas.TOL_FINO; };
export function _alternarArchivadosDeudas(dir) { _verArchivados[dir] = !_verArchivados[dir]; _renderListaDeudas(dir); }

export function _renderListaDeudas(dir) {
  const ui = _UI_LISTA[dir];
  const el = document.getElementById(ui.el);
  if (!el) return;
  const todas = Deudas.lista(dir);
  const archivadas = todas.filter(_estaArchivada);
  const activas = todas.filter(d => !_estaArchivada(d));
  // Mayor a menor: a quien más le debes / quien más te debe primero; saldados y a favor de la otra parte, después.
  const list = [...activas, ...(_verArchivados[dir] ? archivadas : [])].sort((a, b) => Deudas.saldo(b) - Deudas.saldo(a));
  if ((dir === 'favor')) _actualizarMasPersonasSub();
  // El estado vacío ya trae su botón: el de pie solo aparece cuando hay personas.
  mostrarSi(document.getElementById(ui.btnPie), todas.length > 0);
  // Lo mismo con el título de la sección: sin personas, el estado vacío ya explica de qué va; el título aparece al agregar la primera.
  mostrarSi(document.getElementById(ui.titulo), todas.length > 0);
  const botonArchivados = archivadas.length
    ? html`<button type="button" class="btn btn-ghost" ${raw(Events.attr('prestado:alternarArchivados', dir))}>${_verArchivados[dir] ? 'Ocultar archivados' : 'Ver archivados (' + archivadas.length + ')'}</button>`
    : '';
  if (!list.length) {
    el.innerHTML = (activas.length || archivadas.length ? '' : emptyState(ui.vacioIcono, ui.vacioTitulo, ui.vacio, 'Agregar persona', { action: ui.btnAccion })) + botonArchivados;
    return;
  }
  el.innerHTML = html`${list.map(d => {
    const saldo = Deudas.saldo(d);
    const initials = Personas.nombre(d.personaId).substring(0, 2).toUpperCase();
    const ultimoMovimiento = (d.movimientos || []).slice(-1)[0];
    const color = _colorDeuda(d);
    const [accionAvatar, argAvatar] = ui.avatarAccion(d);
    return html`<div class="card card-sm pr-card-8${(dir === 'favor' ? deudorActualId : miDeudaActualId) === d.id ? ' persona-card-activa' : ''}">
      <div class="pr-fila-10">
        <button type="button" class="avatar pr-avatar" ${raw(Events.attr(accionAvatar, argAvatar))}
          style="color:${raw(color)};background:${raw(color)}18;box-shadow:0 0 0 2px ${raw(color)}44;"
          title="Ver perfil de ${Personas.nombre(d.personaId)}">${initials}</button>
        <div class="pr-flex1 pr-click" ${raw(Events.attr(ui.abrir, d.id))}>
          <div class="pr-fila-sb">
            <div class="row-name">${Personas.nombre(d.personaId)}</div>
            <div class="row-amount ${raw(ui.claseMonto(saldo))}">${ui.monto(saldo)}</div>
          </div>
          <div class="pr-fila-sb pr-mt-3">
            <div class="row-sub">${_estaArchivada(d) ? 'Archivada · ' : ''}${ui.sub(saldo)}</div>
            ${ultimoMovimiento ? html`<span class="pr-fecha">${ultimoMovimiento.fecha}</span>` : ''}
          </div>
        </div>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="2" stroke-linecap="round" class="pr-chevron" ${raw(Events.attr(ui.abrir, d.id))}><polyline points="9 18 15 12 9 6"/></svg>
      </div>
    </div>`;
  })}${botonArchivados}`;
}
export function renderDeudoresList() { _renderListaDeudas('favor'); }
export function renderMisDeudasList() { _renderListaDeudas('contra'); }

// Historial de una deuda (de cualquier dirección) agrupado por préstamo. `porGrupo`: grupoId → [tarjetas html``].
// Con un solo grupo se ve plano (sin acordeón); con 2 o más, un acordeón por grupo con su saldo.
export function _htmlHistorialPorGrupos(d, porGrupo) {
  const _porGrupo = porGrupo;
  // Orden de secciones: grupos abiertos primero (más nuevo primero),
  // luego cerrados. Si por alguna razón un grupoId no está en d.grupos
  // (dato corrupto), se muestra igual como sección suelta al final.
  const gruposOrdenados = [...(d.grupos || [])].sort((a, b) => {
    if (!!a.cerrado !== !!b.cerrado) return a.cerrado ? 1 : -1;
    return (b.creadoEn || '').localeCompare(a.creadoEn || '');
  });
  const idsConocidos = new Set(gruposOrdenados.map(g => g.id));
  Object.keys(_porGrupo).forEach(gid => { if (!idsConocidos.has(gid)) gruposOrdenados.push({ id: gid, nombre: 'Otros', cerrado: false }); });

  const soloUnGrupo = gruposOrdenados.filter(g => _porGrupo[g.id]).length <= 1;
  return html`${gruposOrdenados.filter(g => _porGrupo[g.id]).map(g => {
    const cards = _porGrupo[g.id]; // array de fragmentos html`` ya escapados — html`` externo los concatena sin re-escapar
    const saldoGrupo = getGrupoSaldo(d, g.id);
    const saldoTxt = saldoGrupo > 0 ? fmt(saldoGrupo) + ' pendiente' : saldoGrupo < 0 ? 'a favor ' + fmt(-saldoGrupo) : 'al día';
    if (soloUnGrupo) {
      // Un solo grupo: no vale la pena el acordeón, se ve como el historial plano de siempre.
      return cards;
    }
    return html`<details class="card card-sm pr-grupo" ${raw(g.cerrado ? '' : 'open')}>
      <summary class="pr-grupo-sum">
        <span class="pr-grupo-izq">
          <span class="pr-grupo-nom">${g.nombre}</span>
          ${g.cerrado ? html` <span class="badge badge-xs pr-op6">Cerrado</span>` : ''}
        </span>
        <span class="pr-grupo-saldo ${raw(saldoGrupo > 0 ? 'c-amber' : saldoGrupo < 0 ? 'c-red' : 'pr-t-muted')}">${saldoTxt}</span>
      </summary>
      <div class="pr-grupo-cuerpo">${cards}</div>
    </details>`;
  })}`;
}

// Encabezado del detalle de una deuda (avatar, nombre, saldo y los dos totales). Los ids del DOM
// difieren entre Me deben (dd*) y Yo debo (md*); el resto es igual.
export function _pintarEncabezadoDeuda(ids, d, saldoTxt, saldoColor, total1, total2) {
  const color = _colorDeuda(d);
  const av = document.getElementById(ids.avatar);
  av.textContent = Personas.nombre(d.personaId).substring(0, 2).toUpperCase();
  av.style.color = color;
  av.style.borderColor = color + '44';
  av.style.background = color + '20';
  av.style.boxShadow = '0 0 0 2px ' + color + '44';
  document.getElementById(ids.nombre).textContent = Personas.nombre(d.personaId);
  const lbl = document.getElementById(ids.saldo);
  lbl.textContent = saldoTxt;
  lbl.style.color = saldoColor;
  document.getElementById(ids.total1).textContent = fmt(total1);
  document.getElementById(ids.total2).textContent = fmt(total2);
}

/* ── Paneles de la pantalla: uno a la vez en celular; en PC se ve la lista de la pestaña activa (Me deben o Yo debo) y el detalle a la derecha ───
   Antes se alternaban con style.display inline en cinco sitios; ahora un solo lugar marca el panel activo (clase panel-activo, regla en
   styles.css) y deja su nombre en data-panel-activo de la pantalla (css/pc.css lo usa). Mismo patrón que Cuentas. */
export const _PANELES_PRESTAMOS = ['deudoresView', 'deudorDetalle', 'misDeudasView', 'miDeudaDetalle'];
export const _consultaPcPrestamos = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 900px)') : null;
export let _seleccionAutomaticaPrestamos = false;
export function _mostrarPanelPrestamos(panelId) {
  _PANELES_PRESTAMOS.forEach(id => { const el = document.getElementById(id); if (el) el.classList.toggle('panel-activo', id === panelId); });
  const pantalla = document.getElementById('screen-prestamos');
  if (pantalla) pantalla.dataset.panelActivo = panelId;
  // La pestaña (Me deben / Yo debo) la decide el panel: la lista y el detalle de una dirección son de su pestaña, vengan de donde vengan
  // (p. ej. «Ver detalle» desde Personas). En PC las pestañas se ven siempre y el CSS muestra solo la lista de la pestaña (data-tab-prestamos).
  const tabDelPanel = (panelId === 'misDeudasView' || panelId === 'miDeudaDetalle') ? 'yo-debo' : 'me-deben';
  if (pantalla) pantalla.dataset.tabPrestamos = tabDelPanel;
  if (tabDelPanel !== prestamosTabActiva) {
    prestamosTabActiva = tabDelPanel;
    _pintarTabPrestamos(document.getElementById('tab-me-deben'), tabDelPanel === 'me-deben');
    _pintarTabPrestamos(document.getElementById('tab-yo-debo'), tabDelPanel === 'yo-debo');
  }
  // Las pestañas Me deben / Yo debo no tienen sentido estando adentro del detalle de alguien (en celular; en PC se ven siempre).
  const tabs = document.getElementById('prestamos-tabs');
  if (tabs) tabs.classList.toggle('prestamos-tabs-oculto', panelId === 'deudorDetalle' || panelId === 'miDeudaDetalle');
  _seleccionAutomaticaPrestamos = false; // cualquier cambio de panel es de la persona; solo _abrirPersonaPorDefectoPrestamos() lo vuelve a marcar
  _marcarPersonaActivaEnListas();
}
// Resalta en las listas a la persona abierta (las listas se vuelven a pintar a menudo: también lo hace _renderListaDeudas).
export function _marcarPersonaActivaEnListas() {
  [['deudoresList', deudorActualId], ['misDeudasList', miDeudaActualId]].forEach(([lista, actual]) => {
    document.querySelectorAll('#' + lista + ' .pr-click[data-args]').forEach(el => {
      let id = null; try { id = JSON.parse(el.getAttribute('data-args'))[0]; } catch (e) { /* data-args siempre es JSON; por si acaso */ }
      const card = el.closest('.card'); if (card) card.classList.toggle('persona-card-activa', !!actual && id === actual);
    });
  });
}
// PC (≥900 px): siempre hay alguien abierto. Al entrar a Préstamos (o al volver a una lista) se abre la primera persona de esa lista,
// la que más pesa. Esa apertura es automática: si la ventana se achica a celular sin que la persona haya elegido otra cosa, se vuelve
// a la lista en vez de dejar un detalle que no abrió (cualquier cambio de panel hecho por la persona borra la marca).
// soloEstaLista: la persona acaba de tocar una pestaña; se abre la primera de ESA pestaña y, si está vacía, se queda en su lista vacía
// (no se salta a la otra pestaña, que sería deshacer lo que tocó).
export function _abrirPersonaPorDefectoPrestamos(soloEstaLista) {
  if (!_consultaPcPrestamos || !_consultaPcPrestamos.matches) return;
  const pantalla = document.getElementById('screen-prestamos');
  const panel = pantalla && pantalla.dataset.panelActivo;
  if (panel !== 'deudoresView' && panel !== 'misDeudasView') return;
  const masPesada = dir => [...Deudas.lista(dir)].sort((a, b) => Deudas.saldo(b) - Deudas.saldo(a))[0];
  // Se abre la primera persona de la lista de la pestaña que estaba (Me deben por defecto); si esa lista está vacía, la de la otra.
  const orden = soloEstaLista ? [panel === 'misDeudasView' ? 'contra' : 'favor']
    : panel === 'misDeudasView' ? ['contra', 'favor'] : ['favor', 'contra'];
  const dir = orden.find(d => masPesada(d));
  if (!dir) return; // sin personas: las dos listas quedan a todo el ancho con su estado vacío
  const primera = masPesada(dir);
  if (dir === 'favor') abrirDeudor(primera.id); else abrirMiDeuda(primera.id);
  if (pantalla.dataset.panelActivo !== panel) _seleccionAutomaticaPrestamos = true;
}
if (_consultaPcPrestamos) {
  const alCambiarModo = e => {
    if (e.matches) { const p = document.getElementById('screen-prestamos'); if (p && p.classList.contains('active')) _abrirPersonaPorDefectoPrestamos(); }
    else if (_seleccionAutomaticaPrestamos) { if (miDeudaActualId) volverMisDeudas(); else volverDeudores(); }
  };
  if (_consultaPcPrestamos.addEventListener) _consultaPcPrestamos.addEventListener('change', alCambiarModo);
  else if (_consultaPcPrestamos.addListener) _consultaPcPrestamos.addListener(alCambiarModo);
}

export function abrirDeudor(id) {
  deudorActualId = id;
  const d = Deudas.lista('favor').find(x => x.id === id);
  if (!d) return;
  _actualizarBtnPrestamoTC();
  const saldo = getDeudorSaldo(d);
  // Sin deuda pendiente no hay nada que abonar ni pagar: se atenúan (el toque explica: «No hay saldo pendiente»).
  apagarBoton(document.getElementById('btn-registrar-abono'), saldo <= 0);
  apagarBoton(document.getElementById('btn-pagar-prestamo'), saldo <= 0);
  const totalPrestado = (d.movimientos || []).filter(m => m.tipo === 'prestamo').reduce((a, m) => a + m.monto, 0);
  // Lo perdonado (_perdon) NO es plata que pagó: no entra en "Pagado" (queda en el historial como "Perdonado").
  const totalAbonado = (d.movimientos || []).filter(m => esAbonoDeDeuda(m.tipo) && !m._perdon).reduce((a, m) => a + m.monto, 0);

  _pintarEncabezadoDeuda({ avatar: 'ddAvatar', nombre: 'ddNombre', saldo: 'ddSaldoLabel', total1: 'ddDebe', total2: 'ddPago' }, d,
    saldo > 0 ? 'Te debe ' + fmt(saldo) : saldo < 0 ? 'Saldo a su favor: ' + fmt(-saldo) : 'Está al día',
    saldo > 0 ? 'var(--amber)' : saldo < 0 ? 'var(--red)' : 'var(--accent)', totalPrestado, totalAbonado);

  // Render historial
  const movimientos = [...(d.movimientos || [])].sort((a,b)=>{
    const fechaDiff = (b.fecha||'').localeCompare(a.fecha||'');
    if (fechaDiff !== 0) return fechaDiff;
    return (b.ts || 0) - (a.ts || 0);
  });
  const historialEl = document.getElementById('ddHistorial');
  if (!movimientos.length) {
    historialEl.innerHTML = emptyInline('Sin movimientos aún.');
  } else {
    let saldoCorriente = saldo; // saldo de deuda ANTES de descontar la entry actual (al iterar desc, arranca en el saldo actual = saldo "después" del primer item)
    // Los movimientos se siguen recorriendo TODOS juntos y en orden cronológico
    // para que saldoAntes/saldoDespues reflejen el saldo real de la persona a
    // través del tiempo (igual que antes de los grupos). El agrupamiento por
    // grupoId es solo de presentación: cada card cae en el balde de su grupo.
    const _porGrupo = {}; // grupoId -> [cardHtml (fragmento html``), ...]
    movimientos.forEach(m => {
      const esPrestamo = m.tipo === 'prestamo';
      const esPagoCompleto = m.tipo === TIPO_PAGO_COMPLETO;
      const efectoDeuda = esPrestamo ? +m.monto : -m.monto; // cuánto sumó/restó esta entry a la deuda
      const saldoDespuesDeuda = saldoCorriente;
      const saldoAntesDeuda = saldoCorriente - efectoDeuda;
      saldoCorriente = saldoAntesDeuda;
      // Destino info line
      const arrowSvg = raw(`<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="cuenta-svg-mid"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`);
      let destinoInfo = '';
      if (m._perdon) {
        destinoInfo = html` <span class="pr-chip pr-chip-red">se lo regalé · cuenta como gasto</span>`;
      } else if (m._viaEncargo && m._encargoNombre) {
        destinoInfo = html` <span class="pr-chip pr-chip-blue">encargo de ${m._encargoNombre}</span>`;
      } else if (m._viaAlcancia) {
        destinoInfo = html` <span class="pr-chip pr-chip-amber"><i class="fa-solid fa-arrow-right"></i> Alcancía</span>`;
      } else if (m.destinos && m.destinos.length) {
        destinoInfo = html` ${arrowSvg} ${raw(m.destinos.map(r => fuenteHtml(r.fuente) + ' ' + fmt(r.monto)).join(' + '))}`;
      } else if (m.destino) {
        destinoInfo = html` ${arrowSvg} ${raw(fuenteHtml(m.destino))}`;
      }
      // Extra parts breakdown
      let extraHtml = '';
      if (!esPrestamo && m._extPartes && m._extPartes.length) {
        const extraTotal = m._extPartes.reduce((a,p)=>a+(p.monto||0),0);
        const partesTexto = m._extPartes.map(p => {
          if (p.tipo === 'guardar') return `${fuenteHtml(p.cuenta)} ${fmt(p.monto)}`;
          if (p.tipo === 'gastar') return `Gasto ${fmt(p.monto)}`;
          if (p.tipo === 'regalar') return `Regalo ${fmt(p.monto)}`;
          if (p.tipo === 'pendiente') return `Sin asignar ${fmt(p.monto)}`;
          return '';
        }).filter(Boolean).join(' · ');
        extraHtml = html`<div class="pr-extra-box">
          Extra ${fmt(extraTotal)}: ${raw(partesTexto)}
        </div>`;
      }
      // Origen y otras cuentas implicadas (para sheet de detalle)
      const origenDD = m._viaTC ? 'Tarjeta de crédito' : m._viaEncargo ? ('Encargos · ' + (m._encargoNombre||'')) : ('Préstamos · ' + Personas.nombre(d.personaId));
      let otrasCuentasDD = [];
      if (esPrestamo) {
        if (m.fuentes && m.fuentes.length) otrasCuentasDD = m.fuentes.map(f=>({fuente:f.fuente, monto:-f.monto}));
        else if (m.fuente) otrasCuentasDD = [{fuente:m.fuente, monto:-m.monto}];
      } else {
        if (m.destinos && m.destinos.length) otrasCuentasDD = m.destinos.map(r=>({fuente:r.fuente, monto:+r.monto}));
        else if (m.destino) otrasCuentasDD = [{fuente:m.destino, monto:+m.monto}];
      }
      const dataOtrasDD = otrasCuentasDD.length ? html`data-movimiento-otras="${JSON.stringify(otrasCuentasDD)}"` : '';
      const _cardHtml = html`<div class="card card-sm pr-mov-card" data-movimiento-id="${m.id}" data-movimiento-tipo="${m.tipo}" data-movimiento-monto="${Math.abs(m.monto)}" data-cuenta-key="deudor" data-movimiento-origen="${origenDD}" ${dataOtrasDD} data-movimiento-saldo-antes="${saldoAntesDeuda}" data-movimiento-saldo-despues="${saldoDespuesDeuda}" data-movimiento-saldo-label="Deuda de ${Personas.nombre(d.personaId)}" data-movimiento-desc="${m.nota || (esPrestamo?'Préstamo': m._perdon?'Deuda perdonada': esPagoCompleto?'Pago completo':'Abono')}" data-movimiento-fecha="${m.fecha}" ${raw(Events.attr('prestado:abrirDetalleMovimiento'))}>
        <div class="pr-fila-sb pr-gap-8">
          <div class="pr-flex1">
            <div class="pr-fila-wrap">
              <span class="badge badge-xs ${esPrestamo ? 'bg-amber' : m._perdon ? 'bg-red' : 'bg-green'}">${esPrestamo ? 'Préstamo' : m._perdon ? 'Perdonado' : esPagoCompleto ? 'Pago completo' : 'Abono'}</span>
              ${m._gananciaVirtual ? html` <span class="pr-chip pr-chip-ok"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ico-inline"><ellipse cx="12" cy="17" rx="8" ry="5"/><path d="M4 17v-4c0-2.76 3.58-5 8-5s8 2.24 8 5v4"/><path d="M4 13c0-2.76 3.58-5 8-5s8 2.24 8 5"/></svg> Incluye ${fmt(m._gananciaVirtual)} de ganancia</span>` : ''}
              ${m._viaTC ? html` <span class="pr-chip pr-chip-blue">TC${m._tcId ? ' · ' + ((S.tarjetasCredito||[]).find(t=>t.id===m._tcId)||{nombre:''}).nombre : ''}</span>` : ''}
              ${m.nota ? html` <span class="pr-nota">${m.nota}</span>` : ''}
            </div>
            <div class="pr-fecha pr-mt-3">${m.fecha}${m._viaTC ? '' : raw(m.fuentes ? ' · ' + m.fuentes.map(f=>fuenteHtml(f.fuente)+' '+fmt(f.monto)).join(' + ') : (m.fuente ? ' · ' + fuenteHtml(m.fuente) : ''))}${destinoInfo}</div>
            ${extraHtml}
            ${esPrestamo && m.diferencial && !m._viaTC ? raw(diffRenderHistorial(m.diferencial)) : ''}
          </div>
          <div class="pr-der">
            <div class="pr-monto ${esPrestamo ? 'c-amber' : 'c-green'}">${esPrestamo ? '+' : '−'} ${fmt(m.monto)}</div>
            <button type="button" class="btn-icon pr-btn-36" ${raw(Events.attr('prestado:eliminarMovimientoDeudor', id, m.id))} data-stop-propagation="true">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          </div>
        </div>
      </div>`;
      const _gid = m.grupoId || '_historico';
      (_porGrupo[_gid] = _porGrupo[_gid] || []).push(_cardHtml);
    });

    historialEl.innerHTML = _htmlHistorialPorGrupos(d, _porGrupo);
  }

  // Mostrar detalle, ocultar lista y las pestañas Me deben/Yo debo (no
  // tiene sentido cambiar de pestaña estando adentro del detalle de alguien).
  _mostrarPanelPrestamos('deudorDetalle');
  document.getElementById('scrollArea').scrollTop = 0;

  const chip = document.getElementById('dd-perfil-chip');
  if (chip) chip.style.display = d.personaId ? '' : 'none';
}

// Abre el perfil de la persona de un deudor
export function _abrirPerfilDesdeDeudor(deudorId) {
  if (!deudorId) return;
  const d = Deudas.lista('favor').find(x => x.id === deudorId);
  if (!d) return;
  _inyectarPersonaSheets();
  abrirPerfilPersona(d.personaId);
}

export function volverDeudores() {
  deudorActualId = null;
  _mostrarPanelPrestamos('deudoresView');
  renderDeudoresList();
  _abrirPersonaPorDefectoPrestamos();
}

export async function eliminarDeudorActual() {
  if (!deudorActualId) return;
  const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
  if (!d) return;
  const ok = await confirmarEliminar({ titulo: 'Eliminar persona', objeto: `a ${Personas.nombre(d.personaId)} y todo su historial` });
  if (!ok) return;
  Deudas.quitar('favor', deudorActualId);
  save(); refresh(); volverDeudores();
  toast(`${Personas.nombre(d.personaId)} eliminado`, 'ok');
}

// Alcancía es un grupo de carga diferida (Loader.GROUPS.alcancia, ver
// alcancia.md) — solo se descarga la primera vez que el usuario entra a esa
// pantalla en la sesión. Un abono registrado con "Guardar en la alcancía →
// cobro de deuda" puede borrarse desde Prestado sin haber visitado nunca
// Alcancía, así que hay que asegurar la carga antes de poder revertir su
// mitad del depósito.
export async function _prEnsureAlcancia() {
  if (typeof window._alcanciaQuitarPorCobroDeuda === 'function') return true;
  if (typeof Loader === 'undefined' || typeof Loader.ensure !== 'function') return false;
  try {
    await Loader.ensure('alcancia');
    return typeof window._alcanciaQuitarPorCobroDeuda === 'function';
  } catch (e) {
    return false;
  }
}

// opts.desdeFeed: true cuando lo invoca eliminarMovimiento() (movimientos.js) al
// borrar un préstamo/abono desde el feed o el detalle de una cuenta. Todo el
// flujo (protección por antigüedad, confirmación, reversión) es el mismo, pero
// al terminar NO navega al detalle del deudor — el usuario sigue en la cuenta
// desde donde borró, y movimientos.js la vuelve a pintar.
// Revierte EXACTAMENTE los efectos de un movimiento de "Me deben" (saldos de cuentas, movimientos espejo, deuda de la
// TC, salidas del encargo, extras, gasto del perdón, margen) y lo quita de la deuda. No pregunta ni valida nada: todo
// lo que puede impedir el borrado (antigüedad, confirmación, que Alcancía cargue) se resuelve ANTES, en eliminarMovimientoDeudor,
// así que acá no hay ningún `return` que pueda dejar la reversión a medias. También la usa movimientos.js (desdeFeed).
export function _revertirMovimientoDeudor(d, m) { return _enReversion(m.id, () => _revertirMovimientoDeudorImpl(d, m)); }
export function _revertirMovimientoDeudorImpl(d, m) {
  const esPrestamo = m.tipo === 'prestamo';
  // Efecto en las cuentas
  if (esPrestamo) {
    // Era un préstamo: plata salió de la(s) fuente(s) → devolver
    if (m._viaTC) {
      // Préstamo vía TC: revertir la deuda de la TC y limpiar tcMovimientos
      const tc = (S.tarjetasCredito || []).find(t => t.id === m._tcId);
      if (tc) tc.deuda = Math.max(0, (tc.deuda || 0) - (m._tcMonto || m.monto));
      if (S.tcMovimientos) S.tcMovimientos = S.tcMovimientos.filter(x => x._deudorMovimientoId !== m.id);
    } else if (m.fuentes && m.fuentes.length) {
      m.fuentes.forEach(f => { if (f.fuente) sumarFuente(f.fuente, f.monto); });
    } else if (m.fuente) {
      sumarFuente(m.fuente, m.monto);
    }
    // Margen de "El valor era diferente" (ingreso sin cuenta, enlazado por _encargoMovimientoId): no hay
    // saldo que revertir, solo se quita para que deje de contar como ingreso.
    if (m.diferencial && S.movimientos) {
      S.movimientos = S.movimientos.filter(x => !(x._esDiferencialEncargo && x._encargoMovimientoId === m.id));
    }
  } else {
    // Era un abono: plata entró al destino → quitar
    if (m._viaEncargo && m._encargoId && m._encargoMovimientoId) {
      // Abono vía encargo: revertir la salida del encargo (abono principal y extra si hubo).
      // Si el abono salió de varias cuentas del encargo (_encargoMovimientoIds), hay que
      // eliminar TODAS esas salidas, no solo la primera.
      const encargo = (S.encargos || []).find(e => e.id === m._encargoId);
      if (encargo) {
        const idsAEliminar = (m._encargoMovimientoIds && m._encargoMovimientoIds.length) ? m._encargoMovimientoIds : [m._encargoMovimientoId];
        encargo.movimientos = (encargo.movimientos || []).filter(x => !idsAEliminar.includes(x.id));
        // Si el abono tenía extra, también eliminar su salida del encargo
        if (m._encargoExtraMovimientoId) {
          encargo.movimientos = (encargo.movimientos || []).filter(x => x.id !== m._encargoExtraMovimientoId);
        }
      }
      // Revertir el saldo de la cuenta destino del abono y su movimiento de historial
      if (m.destino) {
        // Verificar si el movimiento en cuenta destino aún existe antes de descontar
        // (protege contra doble descuento si el movimiento ya fue eliminado de alguna forma)
        _revertirDestinoAbono(m.destino, m._abonoDestinoMovimientoId, m.monto);
      } else if (m.destinos && m.destinos.length) {
        _revertirDestinosAbono(m.destinos);
      }
    } else if (m.destinos && m.destinos.length) {
      _revertirDestinosAbono(m.destinos);
    } else if (m.destino) {
      _revertirDestinoAbono(m.destino, m._abonoDestinoMovimientoId, m.monto);
    }

    // Revertir el extra si lo tenía
    if (m._extPartes && m._extPartes.length) {
      for (const p of m._extPartes) {
        if (p.tipo === 'guardar' && p.cuenta) {
          // Quitar el saldo que se sumó
          descontarFuente(p.cuenta, p.monto);
          // Eliminar el movimiento de historial asociado
          if (p.movimientoExtraId) borrarMovimientoEspejo(p.cuenta, p.movimientoExtraId);
        } else if (p.tipo === 'gastar' && p.gastoId) {
          if (S.gastosVar) S.gastosVar = S.gastosVar.filter(x => x.id !== p.gastoId);
          if (p.ingresoId && S.movimientos) S.movimientos = S.movimientos.filter(x => x.id !== p.ingresoId);
        } else if (p.tipo === 'pendiente' && p.ingrId) {
          if (S.ingresosExtra) S.ingresosExtra = S.ingresosExtra.filter(x => x.id !== p.ingrId);
        }
      }
    }

    // Perdón de deuda ("se lo regalé"): revertir el gasto que se registró con él.
    if (m._perdon && m._gastoPerdonId && S.gastosVar) {
      S.gastosVar = S.gastosVar.filter(x => x.id !== m._gastoPerdonId);
    }
  }

  d.movimientos = (d.movimientos || []).filter(x => x.id !== m.id);
}

export async function eliminarMovimientoDeudor(deudorId, movimientoId, opts) {
  const desdeFeed = !!(opts && opts.desdeFeed === true);
  const d = Deudas.lista('favor').find(x => x.id === deudorId);
  if (!d) return;
  const m = (d.movimientos || []).find(x => x.id === movimientoId);
  if (!m) return;

  // Protección por antigüedad — ver docs/proteccion-antiguedad-movimientos.md.
  // Este mismo movimiento también se puede borrar desde la vista de cuenta
  // genérica: eliminarMovimiento() (movimientos.js) NO tiene lógica propia para
  // 'prestamo'/'abono', delega acá con { desdeFeed: true } — una sola
  // implementación de la reversión (antes había una copia incompleta allá).
  // Solo aplica si _deudaTieneCuentaAfectada(m) — un préstamo/abono 100%
  // "Sin especificar"/"Ganancia" no revierte ningún saldo real, así que no
  // hay nada que proteger.
  let nivel = 'reciente';
  if (_deudaTieneCuentaAfectada(m)) {
    const operacionesPosteriores = _deudaOperacionesPosteriores(d, m);
    nivel = nivelAntiguedadMovimiento(m.fecha, operacionesPosteriores, 'prestamos');
    if (nivel === 'bloqueado') {
      await avisarMovimientoBloqueado();
      return;
    }
    if (nivel === 'reciente' && !(await confirmarSimulacionReversion(m.id)).ok) return;
  }
  const esPrestamo = m.tipo === 'prestamo';
  const esPerdon = !esPrestamo && !!m._perdon;
  const label = esPrestamo ? 'préstamo' : esPerdon ? 'perdón' : 'pago';
  const tieneExtra = !esPrestamo && m._extPartes && m._extPartes.length > 0;
  const tieneExtraEncargo = !esPrestamo && m._viaEncargo && m._encargoExtraMovimientoId;
  const extraAviso = tieneExtra
    ? (tieneExtraEncargo
        ? ' El extra (que también salió del encargo) y sus destinos se revertirán.'
        : ' El extra (cajitas, gastos, etc.) también se revertirá.')
    : '';
  const tcAviso = esPrestamo && m._viaTC ? ' La deuda en la TC también se revertirá automáticamente.' : '';
  const antiguedadAviso = nivel === 'viejo' ? ' Este movimiento ya tiene tiempo y puede estar mezclado con operaciones más recientes de esa cuenta — revisa bien antes de confirmar.' : '';
  // Mostrar explícitamente cómo va a cambiar la deuda de la persona, para poder
  // detectar a tiempo si el número resultante no cuadra con lo esperado.
  const _saldoAntesDel = getDeudorSaldo(d);
  const _deltaEsperadoDel = esPrestamo ? -m.monto : m.monto;
  const _saldoTrasDel = _saldoAntesDel + _deltaEsperadoDel;
  const cuentaAviso = m._viaAlcancia
    ? 'el depósito correspondiente en la Alcancía'
    : (esPrestamo ? (m._viaTC ? 'la TC' : 'la cuenta origen') : 'la cuenta destino');
  const efectoAviso = esPerdon
    ? 'El gasto que se registró al perdonarla también se borrará.'
    : `El saldo de ${cuentaAviso} se revertirá automáticamente.`;
  const ok = await confirmarEliminar({
    titulo: 'Eliminar ' + label,
    objeto: `este ${label} de ${fmt(m.monto)}`,
    detalle: `${efectoAviso} La deuda de ${Personas.nombre(d.personaId)} pasará de ${fmt(_saldoAntesDel)} a ${fmt(_saldoTrasDel)}.${extraAviso}${tcAviso}${antiguedadAviso}`,
    irreversible: false // los avisos de efecto ya dicen qué se revierte; el movimiento se puede volver a registrar
  });
  if (!ok) return;

  const _historialAntes = medirPatrimonioParaHistorial(); // el historial de patrimonio deja de contar este movimiento

  // Abono guardado directo en la Alcancía (ver alcancia.md): su único rastro
  // fuera de este deudor vive en S.alcancia.movimientos[], no en ninguna
  // cuenta real — hay que revertir ese lado antes de tocar d.movimientos.
  // Se aborta si Alcancía no carga, para no dejar el borrado a medias
  // (mismo criterio que tcEliminarCompraInterna/getMesadaData en movimientos.js).
  if (m._viaAlcancia && m._alcanciaMovimientoId) {
    const alcanciaOk = await _prEnsureAlcancia();
    if (!alcanciaOk) {
      toast('No se pudo cargar Alcancía para revertir el depósito — intenta de nuevo', 'err', 4000);
      return;
    }
    window._alcanciaQuitarPorCobroDeuda(m._alcanciaMovimientoId);
  }

  _revertirMovimientoDeudor(d, m);
  _autoCerrarGruposEnCero(d); // el grupo pudo saldarse (o reabrirse) al borrar este movimiento
  _verificarIntegridadSaldoDeudor(d, _saldoAntesDel, _deltaEsperadoDel);
  purgarEfectoEnHistorial(_historialAntes, m);
  save(); refresh();
  if (!desdeFeed) abrirDeudor(deudorId);
  toast(`${esPrestamo ? 'Préstamo' : esPerdon ? 'Perdón' : 'Abono'} eliminado — ${esPerdon ? 'la deuda y el gasto se revirtieron' : 'saldo revertido'}`, 'ok');
}

export function initMovimientoSheet(tipo) {
  // Preservar 'pago_completo' para distinguirlo de un abono normal
  movimientoTipo = tipo; // 'prestamo' | 'abono' | 'pago_completo'
  // incluirTC=false (3er parámetro de poblarFuente): en ninguno de los dos selects
  // (modo simple) puede aparecer una tarjeta de crédito.
  //  - mov_destino: una TC nunca recibe plata entrante (pagarle a una TC es otro flujo).
  //  - mov_fuente: un préstamo pagado con TC se registra SOLO por "Préstamo con TC"
  //    (confirmarPrestamoTC): valida cupo, pide la descripción de la compra, crea el
  //    cargo enlazado en S.tcMovimientos (tipo 'cargo_prestamo') y marca _viaTC. Por
  //    este camino simple tc.deuda subía (descontarFuente) pero sin ese cargo
  //    enlazado, y calcDeudaAjenaDeTarjeta() (js/core/patrimonio.js) no lo veía como deuda
  //    ajena → contaba como deuda PROPIA. Decisión 2026-09-19: no unir los sheets.
  // Los modos divididos de ambos campos ya excluían las TC (getFuentesSinTC).
  poblarFuente('mov_fuente', false, false);
  poblarFuente('mov_destino', false, false);
  // "¿De dónde sacó la plata?" (nuevo préstamo, modo simple): solo cuentas con saldo >= $1,00.
  // (openSheet('registrar-movimiento') ya lo pobló sin filtrar; este es el último en escribirlo.)
  // mov_destino NO se filtra: es plata que entra (un abono puede ir a una cuenta vacía).
  FuentesFiltro.podar('mov_fuente', FuentesFiltro.PRESET.SALIDA);
  // ext selects se pueblan dinámicamente en extRenderPartes()
  const esPrestamo = tipo === 'prestamo';
  const esPagoCompleto = tipo === TIPO_PAGO_COMPLETO;
  const esAbono = tipo === 'abono' || esPagoCompleto;
  document.getElementById('movSheetTitle').textContent = esPrestamo ? 'Nuevo préstamo' : esPagoCompleto ? 'Pagar préstamo completo' : 'Registrar abono';
  document.getElementById('movBtnConfirm').textContent = esPrestamo ? 'Guardar préstamo' : esPagoCompleto ? 'Confirmar pago total' : 'Guardar abono';
  document.getElementById('movBtnConfirm').style.background = esPrestamo ? 'var(--accent)' : esPagoCompleto ? 'rgba(240,184,64,.2)' : 'rgba(200,240,96,.2)';
  document.getElementById('movBtnConfirm').style.color = esPrestamo ? '#0a0a0a' : esPagoCompleto ? 'var(--amber)' : 'var(--accent)';
  document.getElementById('movBtnConfirm').style.border = esPrestamo ? 'none' : esPagoCompleto ? '1px solid rgba(240,184,64,.4)' : '1px solid rgba(200,240,96,.4)';
  document.getElementById('movBtnConfirm').style.boxShadow = esPrestamo ? '0 2px 14px rgba(200,240,96,.25)' : 'none';
  document.getElementById('mov_fuente_wrap').style.display = esPrestamo ? '' : 'none';
  // "El valor era diferente": solo en Nuevo préstamo (abonos/pago completo no lo usan).
  diffReset('prestamoDif');
  { const diferencialWrap = document.getElementById('mov-dif-wrap'); if (diferencialWrap) diferencialWrap.style.display = esPrestamo ? '' : 'none'; }
  document.getElementById('mov_destino_wrap').style.display = esAbono ? '' : 'none';
  document.getElementById('mov_extra_wrap').style.display = esAbono ? '' : 'none';
  // "¿Se lo regalas?" existe en "Registrar abono" (perdonas el monto que escribas: una parte o todo) y en
  // "Pagar préstamo completo" (perdonas todo lo que falta, monto fijo).
  const perdonWrap = document.getElementById('mov_perdon_wrap');
  const perdonCheckbox = document.getElementById('mov_perdon');
  if (perdonCheckbox) perdonCheckbox.checked = false;
  if (perdonWrap) perdonWrap.style.display = esAbono ? '' : 'none';
  // "¿Es plata nueva para ti?": solo en Nuevo préstamo. Con una cuenta de origen se ignora; sin ella el préstamo es un
  // regalo que te llega como deuda y cuenta como ingreso (clase 'ingreso') en vez de ajuste de base.
  const regaloWrap = document.getElementById('mov_regalo_wrap');
  const regaloCheckbox = document.getElementById('mov_regalo');
  if (regaloCheckbox) regaloCheckbox.checked = false;
  if (regaloWrap) regaloWrap.style.display = esPrestamo ? '' : 'none';
  document.getElementById('mov_monto').value = '';
  const montoInput = document.getElementById('mov_monto');
  if (esPagoCompleto) {
    montoInput.readOnly = true;
    montoInput.style.opacity = '0.6';
    montoInput.style.cursor = 'default';
  } else {
    montoInput.readOnly = false;
    montoInput.style.opacity = '';
    montoInput.style.cursor = '';
  }
  document.getElementById('mov_fecha').value = hoy();
  document.getElementById('mov_nota').value = '';
  const hint = document.getElementById('mov_fuente_hint');
  if (hint) hint.style.display = 'none';
  const dhint = document.getElementById('mov_destino_hint');
  if (dhint) dhint.style.display = 'none';
  // Reset split préstamo fuente
  _prestSplitMode = false;
  document.getElementById('mov_fuente_simple').style.display = '';
  document.getElementById('mov_fuente_split').style.display = 'none';
  { const btn = document.getElementById('mov_split_toggle');
    if (btn) { btn.textContent = 'Dividir'; btn.style.background = 'rgba(200,240,96,.1)'; btn.style.borderColor = 'rgba(200,240,96,.3)'; btn.style.color = 'var(--accent)'; } }
  document.getElementById('mov_split_rows').innerHTML = '';
  document.getElementById('mov_split_resumen').textContent = '';
  if(document.getElementById('mov_split_metas')) document.getElementById('mov_split_metas').innerHTML = '';
  // Reset split abono destino
  _abonoSplitMode = false;
  document.getElementById('mov_destino_simple').style.display = '';
  document.getElementById('mov_destino_split').style.display = 'none';
  { const b = document.getElementById('mov_dest_split_toggle');
    if (b) { b.textContent = 'Dividir'; b.style.background = 'rgba(200,240,96,.1)'; b.style.borderColor = 'rgba(200,240,96,.3)'; b.style.color = 'var(--accent)'; } }
  document.getElementById('mov_dest_split_rows').innerHTML = '';
  document.getElementById('mov_dest_split_resumen').textContent = '';
  // Reset extra (sistema de partes libres)
  _extPartes = [];
  document.getElementById('mov_tiene_extra').checked = false;
  document.getElementById('mov_extra_body').style.display = 'none';
  document.getElementById('mov_extra_monto').value = '';
  const extList = document.getElementById('ext_partes_list');
  if (extList) extList.innerHTML = '';
  const extRes = document.getElementById('ext_partes_resumen');
  if (extRes) extRes.innerHTML = '';
  // Reset desde-encargo
  _abonoDesdeEncargo = false;
  _abonoEncargoId = '';
  _abonoEncargoCuenta = '';
  _abonoEncargoCuentaSplitMode = false;
  const encargoCuentaSimpleReset = document.getElementById('mov_enc_cuenta_simple');
  const encargoCuentaSplitReset  = document.getElementById('mov_enc_cuenta_split');
  const encargoCuentaSplitRowsReset = document.getElementById('mov_enc_cuenta_split_rows');
  if (encargoCuentaSimpleReset) encargoCuentaSimpleReset.style.display = '';
  if (encargoCuentaSplitReset)  encargoCuentaSplitReset.style.display = 'none';
  if (encargoCuentaSplitRowsReset) encargoCuentaSplitRowsReset.innerHTML = '';
  _resetEncargoCuentaSplitToggleStyle();
  const encargoWrap = document.getElementById('mov_enc_wrap');
  const encargoCheckbox  = document.getElementById('mov_desde_encargo');
  const encargoBody = document.getElementById('mov_enc_body');
  const encargoSel  = document.getElementById('mov_enc_sel');
  const encargoCuentaWrap = document.getElementById('mov_enc_cuenta_wrap');
  const encargoPreview    = document.getElementById('mov_enc_saldo_preview');
  // Solo tiene sentido ofrecer "¿Viene de un encargo?" si la persona vinculada
  // a este deudor tiene al menos un encargo con saldo disponible.
  const _tieneEncargoVinculado = esAbono && _movimientoTieneEncargoVinculado();
  if (encargoWrap)      encargoWrap.style.display = (esAbono && _tieneEncargoVinculado) ? '' : 'none';
  if (encargoCheckbox)       encargoCheckbox.checked = false;
  if (encargoBody)      encargoBody.style.display = 'none';
  if (encargoCuentaWrap) encargoCuentaWrap.style.display = 'none';
  if (encargoPreview)   encargoPreview.textContent = '';
  if (encargoSel)       encargoSel.innerHTML = '<option value="">Seleccionar encargo</option>';
  // ── Selector de grupo de préstamo ──────────────────────────────────
  // Solo se muestra cuando de verdad hay ambigüedad (≥2 grupos abiertos
  // con esta persona). Con 0 o 1 grupo abierto no se pregunta nada — se
  // resuelve solo en confirmarMovimiento() vía _resolverGrupoIdMovimiento.
  _initMovimientoGrupoSelector();
}

export function _movimientoTieneEncargoVinculado() {
  const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
  return !!(d && d.personaId && (S.encargos || []).some(e => e.personaId === d.personaId && encargoLibre(e) > 0));
}

// ── Perdonar ("se lo regalé"): una parte de la deuda o todo lo que falta ──
// Se registra como un 'abono' con _perdon:true (o 'pago_completo' si lo perdonado es todo lo que faltaba), así
// saldo, grupos y reversión funcionan igual que siempre. NO entra plata a ninguna cuenta y registra un gasto real
// por lo perdonado en S.gastosVar (fuente '', _secundario, _esPerdonDeuda), enlazado por _gastoPerdonId /
// _deudorMovimientoId. En "Registrar abono" el monto es libre (hasta lo que debe); en "Pagar préstamo completo" queda
// fijo en lo que falta. Ver CHANGELOG 2026-09-19 y 2026-10-03.
export function _movimientoEsPerdon() {
  const checkbox = document.getElementById('mov_perdon');
  return esAbonoDeDeuda(movimientoTipo) && !!(checkbox && checkbox.checked);
}
export function toggleMovimientoPerdon() {
  const perdon = _movimientoEsPerdon();
  if (perdon) {
    // Lo que deja de aplicar se apaga, para que no quede un estado oculto.
    const encargoCheckbox = document.getElementById('mov_desde_encargo');
    if (encargoCheckbox && encargoCheckbox.checked) { encargoCheckbox.checked = false; toggleDesdeEncargo(); }
    const extCheckbox = document.getElementById('mov_tiene_extra');
    if (extCheckbox && extCheckbox.checked) { extCheckbox.checked = false; toggleExtraSection(); }
  }
  document.getElementById('mov_destino_wrap').style.display = perdon ? 'none' : '';
  document.getElementById('mov_extra_wrap').style.display = perdon ? 'none' : '';
  const encargoWrap = document.getElementById('mov_enc_wrap');
  if (encargoWrap) encargoWrap.style.display = (!perdon && _movimientoTieneEncargoVinculado()) ? '' : 'none';
  const completo = movimientoTipo === TIPO_PAGO_COMPLETO;
  document.getElementById('movSheetTitle').textContent = perdon
    ? (completo ? 'Perdonar deuda' : 'Perdonar parte de la deuda')
    : (completo ? 'Pagar préstamo completo' : 'Registrar abono');
  document.getElementById('movBtnConfirm').textContent = perdon
    ? (completo ? 'Perdonar deuda' : 'Perdonar')
    : (completo ? 'Confirmar pago total' : 'Guardar abono');
}

export function _initMovimientoGrupoSelector() {
  _initGrupoSelector('mov', movimientoTipo === 'prestamo');
}

// Versión genérica de _initMovimientoGrupoSelector, parametrizada por el prefijo de
// los ids en el DOM. `esPrestamoNuevo` indica si el movimiento que se está
// creando en este sheet es siempre/puede-ser un préstamo (y por tanto tiene
// sentido ofrecer el checkbox "préstamo aparte" cuando hay 1 solo abierto).
// `deuda`: la deuda a la que pertenece el sheet; sin ella se usa la de "Me deben" abierta (deudorActualId).
export function _initGrupoSelector(prefix, esPrestamoNuevo, deuda) {
  const wrap = document.getElementById(prefix + '_grupo_wrap');
  if (!wrap) return; // sheet aún no tiene el markup — no romper si falta
  const nombreWrap = document.getElementById(prefix + '_grupo_nombre_wrap');
  const sel = document.getElementById(prefix + '_grupo');
  const nombreInput = document.getElementById(prefix + '_grupo_nombre');
  const checkWrap = document.getElementById(prefix + '_grupo_check_wrap');
  const check = document.getElementById(prefix + '_grupo_check');
  const d = deuda || Deudas.porId('favor', deudorActualId);
  const abiertos = d ? _gruposAbiertos(d) : [];

  if (check) check.checked = false;
  if (nombreInput) nombreInput.value = '';
  if (nombreWrap) nombreWrap.style.display = 'none';

  if (d && abiertos.length >= 2) {
    // Ambigüedad real: hay que elegir a cuál de los préstamos abiertos
    // corresponde este movimiento (o arrancar uno nuevo).
    wrap.style.display = '';
    if (checkWrap) checkWrap.style.display = 'none';
    if (sel) {
      sel.innerHTML = html`${abiertos.map(g => html`<option value="${g.id}">${g.nombre} (${fmt(getGrupoSaldo(d, g.id))})</option>`)}<option value="__nuevo__">Es un préstamo nuevo</option>`;
      sel.value = abiertos[0].id; // por defecto, el grupo abierto más reciente
      sel.onchange = () => {
        if (nombreWrap) nombreWrap.style.display = sel.value === '__nuevo__' ? '' : 'none';
      };
    }
    return;
  }

  wrap.style.display = 'none';
  // Caso normal (0 o 1 grupo abierto): nada que preguntar en un abono —
  // solo puede ir al único grupo abierto (o no hay a dónde ir todavía).
  // Pero para un PRÉSTAMO nuevo sí puede ser el arranque de un préstamo
  // aparte (ej. "papá ya me debía uno viejo, este es de la moto") — sin
  // este checkbox nunca se podría llegar a tener 2 grupos abiertos, porque
  // con 1 solo abierto todo se fusionaría ahí automáticamente. Solo tiene
  // sentido ofrecerlo si ya existe al menos un grupo (si es el primer
  // préstamo de la persona, no hay nada de qué separarlo).
  const mostrarCheck = d && esPrestamoNuevo && abiertos.length === 1;
  if (checkWrap) {
    checkWrap.style.display = mostrarCheck ? '' : 'none';
    if (mostrarCheck && check) {
      check.onchange = () => {
        if (nombreWrap) nombreWrap.style.display = check.checked ? '' : 'none';
      };
    }
  }
}

// Un abono que cubre TODO lo que la persona debe es, en la práctica, un pago completo: si abrieron
// "Registrar abono" pero el monto iguala el saldo, se guarda como 'pago_completo' (mismo tipo,
// descripción del movimiento secundario y etiqueta en el historial que si hubieran abierto ese sheet).
// movimientoTipo se promueve solo durante este guardado y se restaura al terminar: si una validación
// aborta, el sheet sigue siendo "abono" y el siguiente intento se evalúa de nuevo desde cero.
export function confirmarMovimiento() {
  const tipoOriginal = movimientoTipo;
  try {
    if (movimientoTipo === 'abono') {
      const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
      const monto = parseMoney(document.getElementById('mov_monto').value) || 0;
      const saldo = d ? getDeudorSaldo(d) : 0;
      if (d && saldo > 0 && monto > 0 && Math.abs(monto - saldo) <= Deudas.TOL_FINO) movimientoTipo = TIPO_PAGO_COMPLETO;
    }
    return _confirmarMovimientoInterno();
  } finally {
    movimientoTipo = tipoOriginal;
  }
}

/* ── Registrar un movimiento de "Me deben": validar → aplicar ─────────────
   _planMovimiento() lee el formulario y valida TODO sin escribir nada: devuelve
   { error } o un plan con cada valor que hará falta. _aplicarMovimiento(plan) escribe
   y no tiene ningún `return` de validación, así que un error no puede dejar la deuda a
   medias (ese era el bug del abono con extra: el abono ya estaba aplicado cuando se
   descubría que el extra estaba mal). Incluye resolver el grupo del movimiento, que
   puede CREAR un grupo nuevo: por eso se hace al aplicar y no antes de validar.
   Cada rama (perdón, préstamo, abono desde encargo, abono normal) tiene su par
   _plan…/_aplicar…. Los extras ("¿pagaron de más?") los comparten las dos ramas de abono. */
export function _planErr(msg, dur) { return { error: { msg, dur } }; }

// Validaciones y mensajes comunes a «Me deben» y «Yo debo» (mismo texto en los dos formularios; lo que depende de
// quién presta o quién recibe —saldo pendiente, perdón— sigue siendo propio de cada lado).
// Monto vacío o 0: error en el propio campo (borde rojo + texto), igual en los dos sheets.
export function _errMonto(campoId) { return { error: { field: campoId, msg: 'Ingresa un monto mayor a 0' } }; }
// El reparto entre cuentas no suma lo que hay que repartir. `que` = «el monto», «el abono», «el valor real»…
export function _errSumaCuentas(suma, esperado, que, dur = 4000) {
  return _planErr(`La suma de las cuentas (${fmt(suma)}) no coincide con ${que} (${fmt(esperado)})`, dur);
}
// Una fila del reparto con monto pero sin cuenta elegida no se puede aplicar a ningún saldo.
export function _errFilaSinCuenta(filas) {
  return filas.some(r => !r.fuente) ? _planErr('Elige la cuenta en cada fila del reparto', 4000) : null;
}
// Muestra el error de un plan (los dos formularios): en el campo si trae `field`, o como aviso.
export function _mostrarErrorPlan(error) {
  if (error.field) Formulario.error(error.field, error.msg);
  else toast(error.msg, 'err', error.dur || 4000);
}

export function _planMovimiento() {
  const monto = parseMoney(document.getElementById('mov_monto').value) || 0;
  // Validación con foco+mensaje inline (antes vivía en un override aparte).
  if (!monto) return _errMonto('mov_monto');
  if (!deudorActualId) return _planErr('Error: no hay persona seleccionada');
  const d = Deudas.porId('favor', deudorActualId);
  if (!d) return { silencio: true };
  const base = {
    d, monto, tipo: movimientoTipo,
    fecha: document.getElementById('mov_fecha').value || hoy(),
    nota: document.getElementById('mov_nota').value.trim(),
    perdon: _movimientoEsPerdon(),
    // Para verificar al final que el cambio real coincidió con el esperado (_verificarIntegridadSaldoDeudor).
    saldoAntes: getDeudorSaldo(d),
    deltaEsperado: movimientoTipo === 'prestamo' ? monto : -monto
  };
  if (base.perdon) {
    // Solo se puede perdonar lo que la persona todavía debe: perdonar de más no tiene sentido (sería un gasto inventado).
    if (base.saldoAntes <= Deudas.TOL_FINO) return _planErr('No hay saldo pendiente para perdonar');
    if (monto > base.saldoAntes + Deudas.TOL_FINO) return _planErr(`Solo te debe ${fmt(base.saldoAntes)}: no puedes perdonar más`, 4000);
    return base;
  }
  if (movimientoTipo === 'prestamo') return _planPrestamo(base);
  return _abonoDesdeEncargo ? _planAbonoEncargo(base) : _planAbonoNormal(base);
}

export function _aplicarMovimiento(p) {
  // A qué grupo de préstamo pertenece — ver _resolverGrupoIdMovimiento. Puede crear un grupo, así que va acá.
  p.grupoId = _resolverGrupoIdMovimiento(p.d, p.fecha);
  if (p.perdon) return _aplicarPerdon(p);
  if (p.tipo === 'prestamo') return _aplicarPrestamo(p);
  return p.encargo ? _aplicarAbonoEncargo(p) : _aplicarAbonoNormal(p);
}

/* ── Perdón: le regalas una parte de la deuda, o todo lo que falta ──── */
// No entra plata a ninguna cuenta (por eso destino '' y nada de sumarFuente), pero SÍ cuenta como
// gasto real del mes por lo perdonado: la plata ya había salido de tus cuentas cuando prestaste y ahora
// la das por perdida. El gasto no descuenta ningún saldo (fuente ''), es _secundario (solo se borra desde acá)
// y _esGastoVarNoReal() no lo excluye, así que entra a Gastos/Análisis/salud. Si lo perdonado es todo lo que
// faltaba queda como 'pago_completo'; si es una parte, como 'abono' (ambos con _perdon:true).
export function _aplicarPerdon(p) {
  const { d, monto, fecha, nota } = p;
  const esTodo = Math.abs(monto - getDeudorSaldo(d)) <= Deudas.TOL_FINO;
  if (!S.gastosVar) S.gastosVar = [];
  const perdonMovimientoId = uid();
  const gastoPerdonId = uid();
  S.gastosVar.push({
    id: gastoPerdonId, monto, fecha, cat: 'Otro',
    desc: esTodo ? `Perdoné deuda — ${Personas.nombre(d.personaId)}` : `Perdoné parte de la deuda — ${Personas.nombre(d.personaId)}`, nota, fuente: '', ts: Date.now(),
    _secundario: true, _origenSeccion: 'Prestado · Me deben',
    clase: 'gasto', _esPerdonDeuda: true, _deudorId: d.id, _deudorMovimientoId: perdonMovimientoId
  });
  d.movimientos.push({
    id: perdonMovimientoId, tipo: esTodo ? TIPO_PAGO_COMPLETO : 'abono', monto, fecha, destino: '', nota,
    grupoId: p.grupoId, ts: Date.now(), _perdon: true, _gastoPerdonId: gastoPerdonId
  });
}

/* ── Préstamo ─────────────────────────────────────────────────────── */
// "El valor era diferente": monto = lo que le cobro (la deuda); real = lo que salió. real vacío/0 = sin diferencial.
export function _planPrestamo(base) {
  const { monto } = base;
  let montoSalio = monto;
  let hayMargen = false;
  if (diffEstaAbierto('prestamoDif')) {
    const real = (diffCalcular('prestamoDif') || {}).real || 0;
    if (real > monto + Deudas.TOL_FINO) {
      return _planErr(`El valor real (${fmt(real)}) no puede ser mayor que lo que le cobras (${fmt(monto)})`, 4000);
    }
    if (real > 0 && monto - real > Deudas.TOL_FINO) { montoSalio = real; hayMargen = true; }
  }
  let fuentes = null, fuente = '';
  if (_prestSplitMode) {
    fuentes = splitGetData('prest');
    const sinCuenta = _errFilaSinCuenta(fuentes);
    if (sinCuenta) return sinCuenta;
    const totalSplit = fuentes.reduce((a, r) => a + (r.monto || 0), 0);
    if (Math.abs(totalSplit - montoSalio) > Deudas.TOL) return _errSumaCuentas(totalSplit, montoSalio, hayMargen ? 'el valor real' : 'el monto');
    const vs = Plata.validarSalidas(fuentes); // prestar es sacar plata: la cuenta debe alcanzar (suma por fuente)
    if (!vs.ok) return _planErr(vs.motivo, 4000);
  } else {
    fuente = document.getElementById('mov_fuente').value;
    const v = Plata.validarSalida(fuente, montoSalio);
    if (!v.ok) return _planErr(v.motivo, 4000);
  }
  const regaloCheckbox = document.getElementById('mov_regalo');
  return { ...base, montoSalio, hayMargen, fuentes, fuente, regalo: !!(regaloCheckbox && regaloCheckbox.checked) };
}

export function _aplicarPrestamo(p) {
  const { d, monto, fecha, nota, montoSalio, hayMargen, fuentes, fuente } = p;
  const movimientoId = uid();
  let movimientoObj;
  if (fuentes) {
    fuentes.forEach(r => { if (r.fuente) descontarFuente(r.fuente, r.monto, _origenLibro(movimientoId)); });
    const gananciaVirtual = fuentes.filter(r => r.fuente === 'ganancia').reduce((a, r) => a + r.monto, 0);
    movimientoObj = { id: movimientoId, tipo: 'prestamo', monto, fecha, fuentes: fuentes.map(r => ({ fuente: r.fuente, monto: r.monto })), nota, _gananciaVirtual: gananciaVirtual || undefined, grupoId: p.grupoId, ts: Date.now() };
  } else {
    if (hayMargen && fuente) {
      // Con margen, de la cuenta sale `montoSalio`, no `monto`. Se guarda como `fuentes`
      // (misma forma que el préstamo dividido) para que revertir, el historial de la cuenta
      // y el detalle usen el monto real sin ningún caso especial.
      movimientoObj = { id: movimientoId, tipo: 'prestamo', monto, fecha, fuentes: [{ fuente, monto: montoSalio }], nota, grupoId: p.grupoId, ts: Date.now() };
    } else {
      movimientoObj = { id: movimientoId, tipo: 'prestamo', monto, fecha, fuente, nota, grupoId: p.grupoId, ts: Date.now() };
      // Sin cuenta de origen + "¿Es plata nueva?": regalo recibido como deuda = ingreso del mes (ver _movimientosDeudaSinCuenta).
      if (p.regalo && !fuente) movimientoObj.clase = 'ingreso';
    }
    descontarFuente(fuente, montoSalio, _origenLibro(movimientoId));
  }
  d.movimientos.push(movimientoObj);
  // El margen queda como ingreso (fantasma, sin cuenta) enlazado a este préstamo (linkId = movimientoId)
  // para que eliminarMovimientoDeudor() lo borre junto con él.
  if (hayMargen) {
    const diferencial = diffAplicar('prestamoDif', { desc: nota || 'Préstamo', fecha, _deudorNombre: Personas.nombre(d.personaId) }, movimientoId);
    if (diferencial) movimientoObj.diferencial = diferencial;
  }
}

/* ── Extras ("¿pagaron de más?") — comparten las dos ramas de abono ── */
// Lee y valida el extra del formulario. Devuelve { tieneExtra, extraMonto, extPartes } o { error }.
// `exigirMonto`: en la rama normal un extra marcado sin monto es error; en la de encargo se ignora.
export function _planExtra(exigirMonto) {
  const tieneExtra = document.getElementById('mov_tiene_extra').checked;
  const extraMonto = tieneExtra ? (parseMoney(document.getElementById('mov_extra_monto').value) || 0) : 0;
  const extPartes = _extPartes.map(x => ({ ...x }));
  if (!tieneExtra) return { tieneExtra, extraMonto, extPartes };
  if (exigirMonto && !extraMonto) return _planErr('Ingresa el monto del extra');
  if (extraMonto > 0 || exigirMonto) {
    if (!extPartes.length) return _planErr('Agrega al menos una parte para el extra');
    const totalPartes = extPartes.reduce((a, x) => a + (x.monto || 0), 0);
    if (Math.abs(totalPartes - extraMonto) > Deudas.TOL) {
      return _planErr(`Falta asignar ${fmt(extraMonto - totalPartes)} del extra antes de continuar.`, 4000);
    }
  }
  return { tieneExtra, extraMonto, extPartes };
}

// Aplica las partes del extra sobre el último movimiento registrado (`mov`), guardando en él lo que hace falta
// para revertirlas. `v` distingue las dos ramas, que escriben descripciones distintas:
//   v.desc(p)    descripción base · v.extraIngreso  marca _esExtraIngreso en lo guardado (solo la rama normal:
//   el extra/propina de un pago SÍ es ingreso real, ver _esEntradaEspejoNoIngreso()) · v.notaPendiente
export function _aplicarExtraPartes(p, movimiento, v) {
  const { d, fecha, extPartes } = p;
  movimiento._extPartes = [];
  for (const x of extPartes) {
    if (!x.monto || x.monto <= 0) continue;
    if (x.tipo === 'guardar') {
      if (!x.cuenta) continue;
      sumarFuente(x.cuenta, x.monto, _origenLibro(movimiento.id));
      const movimientoExtraId = registrarMovimientoEspejo({ cuenta: x.cuenta, flujo: 'entrada', monto: x.monto, fecha, desc: v.descGuardar, origen: 'Prestado · Me deben', clase: v.extraIngreso ? 'ingreso' : 'neutro', extra: { _abonoId: movimiento.id, _parteAbono: 'extra', ...(v.extraIngreso ? { _esExtraIngreso: true } : {}) } });
      movimiento._extPartes.push({ tipo: 'guardar', cuenta: x.cuenta, monto: x.monto, movimientoExtraId: movimientoExtraId });
    } else if (x.tipo === 'gastar') {
      if (!S.gastosVar) S.gastosVar = [];
      const gastoId = uid();
      // Extra de un abono normal (v.extraIngreso): es plata nueva que entró aunque se gastó de una vez, así que cuenta
      // como ingreso Y como gasto (el balance queda igual, pero Ingresos, Gastos y la tasa de ahorro dicen lo que pasó).
      // Sin cuenta: el ingreso lleva fuente '' + _prestadoDirectamente (mismo patrón que el perdón recibido de «Yo debo»).
      // Ambos son _secundario: solo se borran junto con el abono. En la rama de encargo (extraIngreso false) sigue neutro.
      let ingresoId;
      if (v.extraIngreso) {
        ingresoId = uid();
        if (!S.movimientos) S.movimientos = [];
        S.movimientos.push({
          id: ingresoId, tipo: 'entrada', fuente: '', monto: x.monto, fecha, desc: v.descGuardar, clase: 'ingreso',
          _prestadoDirectamente: true, _esExtraIngreso: true, _secundario: true, _origenSeccion: 'Prestado · Me deben', ts: Date.now()
        });
      }
      S.gastosVar.push({
        id: gastoId, monto: x.monto, fecha, cat: 'Varios', desc: x.desc || v.descGastar, fuente: '', ts: Date.now(),
        clase: v.extraIngreso ? 'gasto' : 'neutro', _esExtraPrestamo: true,
        ...(v.extraIngreso ? { _secundario: true, _origenSeccion: 'Prestado · Me deben' } : {})
      });
      movimiento._extPartes.push({ tipo: 'gastar', gastoId, ingresoId, monto: x.monto });
    } else if (x.tipo === 'regalar') {
      // No entra a ninguna cuenta — solo queda registrado en el abono del deudor
      movimiento._extPartes.push({ tipo: 'regalar', monto: x.monto });
    } else if (x.tipo === 'pendiente') {
      if (!S.ingresosExtra) S.ingresosExtra = [];
      const ingrId = uid();
      S.ingresosExtra.push({ id: ingrId, monto: x.monto, fecha, nota: v.notaPendiente, ts: Date.now() });
      movimiento._extPartes.push({ tipo: 'pendiente', ingrId, monto: x.monto });
    }
  }
}

/* ── Abono desde un encargo ───────────────────────────────────────── */
export function _planAbonoEncargo(base) {
  const { monto } = base;
  const excede = _errAbonoExcedeSaldo(base);
  if (excede) return excede;
  if (!_abonoEncargoId) return _planErr('Selecciona un encargo');
  const encargo = (S.encargos || []).find(e => e.id === _abonoEncargoId);
  if (!encargo) return _planErr('Encargo no encontrado');
  const saldoTotal = encargoLibre(encargo);
  if (monto > saldoTotal + Deudas.TOL_FINO) {
    return _planErr(`El encargo solo tiene ${fmt(saldoTotal)} disponible (el resto ya está comprometido)`);
  }
  // ¿La plata del encargo sale de VARIAS cuentas a la vez?
  let encargoCuentaSplits = null;
  if (_abonoEncargoCuentaSplitMode) {
    const splits = _spotify_abonoEncargoCuenta.data().filter(s => s.fuente && s.monto > 0);
    if (!splits.length) return _planErr('Agrega al menos una cuenta del encargo con monto');
    const totalSplit = splits.reduce((a, s) => a + s.monto, 0);
    if (Math.abs(totalSplit - monto) > Deudas.TOL) {
      return _planErr(`La suma de las cuentas del encargo (${fmt(totalSplit)}) no coincide con el pago (${fmt(monto)})`, 4000);
    }
    // Sumar por cuenta (por si repitió la misma cuenta en dos filas) y validar saldo
    const porCuenta = {};
    splits.forEach(s => { porCuenta[s.fuente] = (porCuenta[s.fuente] || 0) + s.monto; });
    for (const cuenta in porCuenta) {
      const saldoEnCuenta = Duenos.encargos._getEncargoSaldoEnCuenta(encargo, cuenta);
      if (porCuenta[cuenta] > saldoEnCuenta + Deudas.TOL_FINO) {
        return _planErr(`En ${fuenteHtml(cuenta)} solo hay ${fmt(saldoEnCuenta)} de este encargo`);
      }
    }
    encargoCuentaSplits = Object.entries(porCuenta).map(([fuente, m]) => ({ fuente, monto: m }));
  } else if (_abonoEncargoCuenta) {
    const esSinEsp = _abonoEncargoCuenta === '__sinesp__';
    const saldoEnCuenta = esSinEsp ? Duenos.encargos._getEncargoSaldoSinCuenta(encargo) : Duenos.encargos._getEncargoSaldoEnCuenta(encargo, _abonoEncargoCuenta);
    if (monto > saldoEnCuenta + Deudas.TOL_FINO) {
      return _planErr(`En ${esSinEsp ? 'la parte sin especificar' : fuenteHtml(_abonoEncargoCuenta)} solo hay ${fmt(saldoEnCuenta)} de este encargo`);
    }
  }
  // Extra: reparto y saldo del encargo para abono + extra (saldo antes de cualquier escritura)
  const ex = _planExtra(false);
  if (ex.error) return ex;
  if (ex.tieneExtra && ex.extraMonto > 0) {
    if (monto + ex.extraMonto > saldoTotal + Deudas.TOL_FINO) {
      return _planErr(`El encargo solo tiene ${fmt(saldoTotal)} disponible — no alcanza para el abono (${fmt(monto)}) más el extra (${fmt(ex.extraMonto)})`, 4500);
    }
    if (_abonoEncargoCuenta) {
      const esSinEsp2 = _abonoEncargoCuenta === '__sinesp__';
      const saldoEnCuenta2 = esSinEsp2 ? Duenos.encargos._getEncargoSaldoSinCuenta(encargo) : Duenos.encargos._getEncargoSaldoEnCuenta(encargo, _abonoEncargoCuenta);
      if (monto + ex.extraMonto > saldoEnCuenta2 + Deudas.TOL_FINO) {
        return _planErr(`En ${esSinEsp2 ? 'la parte sin especificar' : fuenteHtml(_abonoEncargoCuenta)} solo hay ${fmt(saldoEnCuenta2)} — no alcanza para abono + extra`, 4500);
      }
    }
  }
  // Destino(s) de la plata del abono
  let destinos = null, destino = '';
  if (_abonoSplitMode) {
    destinos = _spotify_abonoDestino.data().map(r => ({ ...r }));
    const sinCuentaPre = _errFilaSinCuenta(destinos);
    if (sinCuentaPre) return sinCuentaPre;
    const totalSplitPre = destinos.reduce((a, r) => a + (r.monto || 0), 0);
    if (Math.abs(totalSplitPre - monto) > Deudas.TOL) return _errSumaCuentas(totalSplitPre, monto, 'el abono');
  } else {
    destino = document.getElementById('mov_destino').value;
  }
  return { ...base, encargo, encargoCuentaSplits, encargoCuenta: _abonoEncargoCuenta, destinos, destino, ...ex };
}

export function _aplicarAbonoEncargo(p) {
  const { d, monto, fecha, nota, encargo, encargoCuentaSplits, encargoCuenta, destinos, destino, tieneExtra, extraMonto } = p;
  // 1. Registrar salida del abono en el encargo (descuenta su saldo). Si sale de varias cuentas del
  // encargo a la vez, se registra un movimiento de salida POR CADA cuenta (mismo _grupoAbonoId) — así
  // el saldo por cuenta del encargo cuadra y el conjunto se puede revertir o eliminar como una unidad.
  if (!encargo.movimientos) encargo.movimientos = [];
  let encargoMovimientoId, encargoMovimientoIds;
  if (encargoCuentaSplits) {
    const grupoAbonoId = uid();
    encargoMovimientoIds = encargoCuentaSplits.map(s => {
      const id = uid();
      encargo.movimientos.push({
        id, tipo: 'salida', monto: s.monto, cuenta: s.fuente,
        desc: `Pago de deuda — ${Personas.nombre(d.personaId)}`, fecha, nota, ts: Date.now(),
        _esAbonoDeudor: true, _deudorId: d.id, _grupoAbonoId: grupoAbonoId
      });
      return id;
    });
    encargoMovimientoId = encargoMovimientoIds[0];
  } else {
    encargoMovimientoId = uid();
    encargoMovimientoIds = [encargoMovimientoId];
    encargo.movimientos.push({
      id: encargoMovimientoId, tipo: 'salida', monto,
      cuenta: encargoCuenta === '__sinesp__' ? '' : (encargoCuenta || ''),
      desc: `Pago de deuda — ${Personas.nombre(d.personaId)}`, fecha, nota, ts: Date.now(),
      _esAbonoDeudor: true, _deudorId: d.id
    });
  }

  // 2. El dinero llega a una cuenta del usuario
  const abonMovimientoId = uid();
  const esPagoCompleto = p.tipo === TIPO_PAGO_COMPLETO;
  const tipoGuardar = esPagoCompleto ? TIPO_PAGO_COMPLETO : 'abono';
  const descDestino = esPagoCompleto
    ? `Pago de deuda completo — ${Personas.nombre(d.personaId)} (vía encargo ${Personas.nombre(encargo.personaId)})`
    : `Abono de deuda — ${Personas.nombre(d.personaId)} (vía encargo ${Personas.nombre(encargo.personaId)})`;
  let movimiento;
  if (destinos) {
    destinos.forEach(r => { if (r.fuente) sumarFuente(r.fuente, r.monto, _origenLibro(abonMovimientoId)); });
    // Movimiento visible en el historial de cada cuenta destino (igual que el destino simple)
    destinos.forEach(r => {
      r._movimientoId = registrarMovimientoEspejo({ cuenta: r.fuente, flujo: 'entrada', monto: r.monto, fecha, desc: descDestino, origen: 'Prestado · Me deben', extra: { _abonoId: abonMovimientoId, _parteAbono: 'abono' } });
    });
    movimiento = {
      id: abonMovimientoId, tipo: tipoGuardar, monto, fecha, nota,
      destinos: destinos.map(r => ({ fuente: r.fuente, monto: r.monto, _movimientoId: r._movimientoId })),
      _viaEncargo: true, _encargoId: encargo.id, _encargoNombre: Personas.nombre(encargo.personaId), _encargoMovimientoId: encargoMovimientoId, _encargoMovimientoIds: encargoMovimientoIds,
      grupoId: p.grupoId, ts: Date.now()
    };
  } else {
    if (destino) sumarFuente(destino, monto, _origenLibro(abonMovimientoId));
    // Movimiento visible en el historial de la cuenta destino
    const abonoDestinoMovimientoId = destino
      ? registrarMovimientoEspejo({ cuenta: destino, flujo: 'entrada', monto, fecha, desc: descDestino, origen: 'Prestado · Me deben', extra: { _abonoId: abonMovimientoId, _parteAbono: 'abono' } })
      : null;
    movimiento = {
      id: abonMovimientoId, tipo: tipoGuardar, monto, fecha, nota, destino,
      _viaEncargo: true, _encargoId: encargo.id, _encargoNombre: Personas.nombre(encargo.personaId), _encargoMovimientoId: encargoMovimientoId, _encargoMovimientoIds: encargoMovimientoIds,
      _abonoDestinoMovimientoId: abonoDestinoMovimientoId, grupoId: p.grupoId, ts: Date.now()
    };
  }
  d.movimientos.push(movimiento);

  // 3. Extra (también sale del encargo). Reparto y saldo ya validados en _planAbonoEncargo.
  if (tieneExtra && extraMonto > 0) {
    // Salida del extra en el encargo (movimiento separado y descriptivo)
    const encargoExtraMovimientoId = uid();
    encargo.movimientos.push({
      id: encargoExtraMovimientoId, tipo: 'salida', monto: extraMonto,
      cuenta: encargoCuenta === '__sinesp__' ? '' : (encargoCuenta || ''),
      desc: `Extra / propina — ${Personas.nombre(d.personaId)} (parte del pago de deuda)`, fecha, ts: Date.now(),
      _esExtraAbonoDeudor: true, _deudorId: d.id, _abonoEncargoMovimientoId: encargoMovimientoId
    });
    movimiento._encargoExtraMovimientoId = encargoExtraMovimientoId;
    _aplicarExtraPartes(p, movimiento, {
      descGuardar: `Extra del pago de ${Personas.nombre(d.personaId)} — vía encargo ${Personas.nombre(encargo.personaId)}`,
      descGastar: `Extra del pago de ${Personas.nombre(d.personaId)} — vía encargo ${Personas.nombre(encargo.personaId)}`,
      notaPendiente: `Extra sin asignar — ${Personas.nombre(d.personaId)} vía encargo ${Personas.nombre(encargo.personaId)}`,
      extraIngreso: false
    });
  }
}

/* ── Abono a una cuenta propia ────────────────────────────────────── */
// Un abono no puede pasar de lo que la persona debe (igual que en «Yo debo»): si pasara, la deuda quedaría en negativo y el exceso
// entraría a la cuenta como plata propia sin contrapartida. Lo que pagó de más se registra con «¿Pagaron de más?» (extra).
function _errAbonoExcedeSaldo(base) {
  if (!Deudas.excedeSaldo(base.monto, base.saldoAntes)) return null;
  return _planErr(`Solo te debe ${fmt(Math.max(0, base.saldoAntes))}. Si pagó de más, abona lo que debe y registra el resto en «¿Pagaron de más?». (Si acabas de registrar este abono en otro dispositivo, ya está descontado.)`, 5000);
}

export function _planAbonoNormal(base) {
  const { monto } = base;
  const excede = _errAbonoExcedeSaldo(base);
  if (excede) return excede;
  // El extra se valida ANTES de escribir nada (ver Fase 0 en CHANGELOG): un extra inválido no puede dejar el abono aplicado.
  const ex = _planExtra(true);
  if (ex.error) return ex;
  let destinos = null, destino = '';
  if (_abonoSplitMode) {
    destinos = _spotify_abonoDestino.data().map(r => ({ ...r }));
    const sinCuenta = _errFilaSinCuenta(destinos);
    if (sinCuenta) return sinCuenta;
    const totalSplit = destinos.reduce((a, r) => a + (r.monto || 0), 0);
    if (Math.abs(totalSplit - monto) > Deudas.TOL) return _errSumaCuentas(totalSplit, monto, 'el abono');
  } else {
    destino = document.getElementById('mov_destino').value;
  }
  return { ...base, encargo: null, destinos, destino, ...ex };
}

export function _aplicarAbonoNormal(p) {
  const { d, monto, fecha, nota, destinos, destino, tieneExtra } = p;
  const esPagoCompleto = p.tipo === TIPO_PAGO_COMPLETO;
  const tipoGuardar = esPagoCompleto ? TIPO_PAGO_COMPLETO : 'abono';
  const desc = esPagoCompleto ? `Pago de deuda completo — ${Personas.nombre(d.personaId)}` : `Abono de deuda — ${Personas.nombre(d.personaId)}`;
  let movimiento;
  if (destinos) {
    const idMovimiento = uid();
    destinos.forEach(r => { if (r.fuente) sumarFuente(r.fuente, r.monto, _origenLibro(idMovimiento)); });
    // Movimiento visible en cada cuenta destino
    destinos.forEach(r => {
      r._movimientoId = registrarMovimientoEspejo({ cuenta: r.fuente, flujo: 'entrada', monto: r.monto, fecha, desc, origen: 'Prestado · Me deben', extra: { _abonoId: idMovimiento, _parteAbono: 'abono' } });
    });
    movimiento = { id: idMovimiento, tipo: tipoGuardar, monto, fecha, destinos: destinos.map(r => ({ fuente: r.fuente, monto: r.monto, _movimientoId: r._movimientoId })), nota, grupoId: p.grupoId, ts: Date.now() };
  } else {
    const abonoMovimientoId = uid();
    sumarFuente(destino, monto, _origenLibro(abonoMovimientoId));
    // Movimiento visible en la cuenta destino (null si no hay cuenta rastreable)
    const abonoDestinoMovimientoId = registrarMovimientoEspejo({ cuenta: destino, flujo: 'entrada', monto, fecha, desc, origen: 'Prestado · Me deben', extra: { _abonoId: abonoMovimientoId, _parteAbono: 'abono' } });
    movimiento = { id: abonoMovimientoId, tipo: tipoGuardar, monto, fecha, destino, nota, _abonoDestinoMovimientoId: abonoDestinoMovimientoId, grupoId: p.grupoId, ts: Date.now() };
  }
  d.movimientos.push(movimiento);
  // Extra (sistema de partes libres; ya validado en _planAbonoNormal). Se guarda un snapshot de las partes en el abono
  // para poder revertirlas si se elimina.
  if (tieneExtra) {
    _aplicarExtraPartes(p, movimiento, {
      descGuardar: `Extra de pago — ${Personas.nombre(d.personaId)}`,
      descGastar: `Extra de pago — ${Personas.nombre(d.personaId)}`,
      notaPendiente: `Extra sin asignar — ${Personas.nombre(d.personaId)}`,
      extraIngreso: true // el extra/propina de un pago SÍ es ingreso real, no un espejo de plata ya contada
    });
  }
}

export function _confirmarMovimientoInterno() {
  const plan = _planMovimiento();
  if (plan.silencio) return;
  if (plan.error) { _mostrarErrorPlan(plan.error); return; }
  const { d, monto, perdon, encargo, extraMonto } = plan;
  const perdonTodo = perdon && Math.abs(monto - plan.saldoAntes) <= Deudas.TOL_FINO;
  _aplicarMovimiento(plan);

  // Log cambio
  _autoCerrarGruposEnCero(d);
  _verificarIntegridadSaldoDeudor(d, plan.saldoAntes, plan.deltaEsperado);
  save(); refresh(); closeSheet('registrar-movimiento');
  abrirDeudor(deudorActualId);
  if (encargo) {
    const msgExtra = extraMonto > 0 ? ` + ${fmt(extraMonto)} de extra` : '';
    toast(`${fmt(monto)}${msgExtra} descontados del encargo de ${Personas.nombre(encargo.personaId)}`, 'ok', 3500);
  } else if (perdon) {
    toast(perdonTodo
      ? `Deuda de ${Personas.nombre(d.personaId)} perdonada — quedó como gasto de ${fmt(monto)}`
      : `Le perdonaste ${fmt(monto)} a ${Personas.nombre(d.personaId)} — quedó como gasto. Todavía te debe ${fmt(plan.saldoAntes - monto)}`, 'ok', 4000);
  }
}


/* ── ABONO: desde un encargo ──────────────────────────────────────── */
export function toggleDesdeEncargo() {
  const checkbox  = document.getElementById('mov_desde_encargo');
  const body = document.getElementById('mov_enc_body');
  const destinoWrap = document.getElementById('mov_destino_wrap');
  _abonoDesdeEncargo = checkbox.checked;
  if (!body) return;
  body.style.display = _abonoDesdeEncargo ? '' : 'none';
  // El destino siempre aplica — el dinero del encargo entra a una cuenta tuya
  if (destinoWrap) destinoWrap.style.display = '';

  if (!_abonoDesdeEncargo) {
    _abonoEncargoId = '';
    _abonoEncargoCuenta = '';
    _abonoEncargoCuentaSplitMode = false;
    document.getElementById('mov_enc_cuenta_simple').style.display = '';
    document.getElementById('mov_enc_cuenta_split').style.display = 'none';
    document.getElementById('mov_enc_cuenta_split_rows').innerHTML = '';
    _resetEncargoCuentaSplitToggleStyle();
    document.getElementById('mov_enc_saldo_preview').textContent = '';
    document.getElementById('mov_enc_cuenta_wrap').style.display = 'none';
    return;
  }

  // Poblar el select de encargos con saldo > 0
  const sel = document.getElementById('mov_enc_sel');
  const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
  const encargosDisponibles = (S.encargos || []).filter(e => encargoLibre(e) > 0);

  // Ordenar: primero los vinculados a la misma persona
  const mismaPersona = d && d.personaId
    ? encargosDisponibles.filter(e => e.personaId === d.personaId)
    : [];
  const otros = encargosDisponibles.filter(e => !mismaPersona.includes(e));

  let opts = [html`<option value="">Seleccionar encargo</option>`];
  if (mismaPersona.length > 0) {
    opts.push(html`<optgroup label="De ${Personas.nombre(d.personaId)}">`);
    mismaPersona.forEach(e => {
      opts.push(html`<option value="${e.id}">${Personas.nombre(e.personaId)} (${fmt(encargoLibre(e))})</option>`);
    });
    opts.push(raw('</optgroup>'));
  }
  if (otros.length > 0) {
    if (mismaPersona.length > 0) opts.push(raw('<optgroup label="Otros encargos">'));
    otros.forEach(e => {
      opts.push(html`<option value="${e.id}">${Personas.nombre(e.personaId)} (${fmt(encargoLibre(e))})</option>`);
    });
    if (mismaPersona.length > 0) opts.push(raw('</optgroup>'));
  }
  sel.innerHTML = html`${opts}`;

  // Auto-seleccionar si solo hay uno vinculado a la misma persona
  if (mismaPersona.length === 1) {
    sel.value = mismaPersona[0].id;
    onChangeMovimiento_encargo_sel();
  } else {
    _abonoEncargoId = '';
    _abonoEncargoCuenta = '';
    document.getElementById('mov_enc_cuenta_wrap').style.display = 'none';
    document.getElementById('mov_enc_saldo_preview').textContent = '';
  }
}

export function onChangeMovimiento_encargo_sel() {
  const sel = document.getElementById('mov_enc_sel');
  _abonoEncargoId = sel.value;
  _abonoEncargoCuenta = '';
  // Cambiar de encargo invalida cualquier división que hubiera armado antes
  _abonoEncargoCuentaSplitMode = false;
  const splitSimpleEl = document.getElementById('mov_enc_cuenta_simple');
  const splitDivEl    = document.getElementById('mov_enc_cuenta_split');
  const splitRowsEl   = document.getElementById('mov_enc_cuenta_split_rows');
  const splitToggleEl = document.getElementById('mov_enc_cuenta_split_toggle');
  if (splitSimpleEl) splitSimpleEl.style.display = '';
  if (splitDivEl)    splitDivEl.style.display = 'none';
  if (splitRowsEl)   splitRowsEl.innerHTML = '';
  _resetEncargoCuentaSplitToggleStyle();
  const encargo = _abonoEncargoId ? (S.encargos || []).find(e => e.id === _abonoEncargoId) : null;
  const cuentaWrap = document.getElementById('mov_enc_cuenta_wrap');
  const preview    = document.getElementById('mov_enc_saldo_preview');
  const cuentaSel  = document.getElementById('mov_enc_cuenta');
  if (!encargo) {
    if (cuentaWrap) cuentaWrap.style.display = 'none';
    if (preview) preview.textContent = '';
    return;
  }
  // Poblar cuentas del encargo con saldo
  const cuentasConSaldo = Duenos.encargos._getEncargoSaldoPorCuenta(encargo);
  const saldoSinCuenta = Duenos.encargos._getEncargoSaldoSinCuenta(encargo);
  // Solo tiene sentido "dividir" si la plata del encargo está repartida en 2+ cuentas
  if (splitToggleEl) splitToggleEl.style.display = cuentasConSaldo.length >= 2 ? '' : 'none';
  if (cuentasConSaldo.length === 0) {
    if (cuentaWrap) cuentaWrap.style.display = 'none';
    if (preview) {
      preview.style.color = 'var(--accent)';
      preview.textContent = `Saldo disponible: ${fmt(encargoLibre(encargo))} (sin cuenta especificada)`;
    }
    _abonoEncargoCuenta = '';
    return;
  }
  if (cuentaSel) {
    // "Sin especificar" ahora es una opción explícita (__sinesp__) que representa
    // SOLO la porción del encargo que no está ligada a ninguna cuenta — ya no se
    // usa como valor "sin restricción" que dejaba tomar plata de cualquier cuenta.
    let optsHtml = cuentasConSaldo.map(f => html`<option value="${f.cuenta}">${f.label} (${fmt(f.saldo)})</option>`);
    if (saldoSinCuenta > 0) {
      optsHtml.push(html`<option value="__sinesp__">Sin especificar (${fmt(saldoSinCuenta)} del encargo)</option>`);
    }
    cuentaSel.innerHTML = html`${optsHtml}`;
    // Pre-seleccionar la de mayor saldo
    cuentaSel.value = cuentasConSaldo[0].cuenta;
    _abonoEncargoCuenta = cuentasConSaldo[0].cuenta;
  }
  if (cuentaWrap) cuentaWrap.style.display = '';
  _actualizarEncargoPreview(encargo);
}

export function onChangeMovimiento_encargo_cuenta() {
  const sel = document.getElementById('mov_enc_cuenta');
  _abonoEncargoCuenta = sel ? sel.value : '';
  const encargo = _abonoEncargoId ? (S.encargos || []).find(e => e.id === _abonoEncargoId) : null;
  if (encargo) _actualizarEncargoPreview(encargo);
}

export function _actualizarEncargoPreview(encargo) {
  const preview = document.getElementById('mov_enc_saldo_preview');
  const monto   = parseMoney(document.getElementById('mov_monto').value) || 0;
  const hint    = document.getElementById('mov_enc_cuenta_hint');
  if (!encargo || !preview) return;
  const saldoTotal = encargoLibre(encargo);
  if (_abonoEncargoCuenta) {
    const esSinEsp = _abonoEncargoCuenta === '__sinesp__';
    const labelCuenta = esSinEsp ? 'Sin especificar' : fuenteLabel(_abonoEncargoCuenta);
    const saldoEnCuenta = esSinEsp ? Duenos.encargos._getEncargoSaldoSinCuenta(encargo) : Duenos.encargos._getEncargoSaldoEnCuenta(encargo, _abonoEncargoCuenta);
    // El hint estático ("Disponible en X: $Y") es redundante: el <option> de
    // mov_enc_cuenta ya muestra ese mismo monto en su texto (ver onChangeMovimiento_encargo_sel
    // más arriba). Se deja oculto
    if (hint) hint.style.display = 'none';
    preview.style.color = monto > saldoEnCuenta ? 'var(--red)' : 'var(--accent)';
    preview.textContent = monto > saldoEnCuenta
      ? `\u26a0 Solo hay ${fmt(saldoEnCuenta)} en ${esSinEsp ? 'la parte sin especificar' : 'esa cuenta'} del encargo`
      : monto > 0 ? `\u2713 El encargo tiene ${fmt(saldoEnCuenta)} en ${labelCuenta}` : '';
  } else {
    if (hint) hint.style.display = 'none';
    preview.style.color = monto > saldoTotal ? 'var(--red)' : 'var(--accent)';
    preview.textContent = monto > saldoTotal
      ? `\u26a0 El encargo solo tiene ${fmt(saldoTotal)} disponible (el resto ya está comprometido)`
      : monto > 0 ? `\u2713 Disponible del encargo: ${fmt(saldoTotal)}` : '';
  }
}

export function _onMovimientoMontoInput() {
  if (_abonoDesdeEncargo && _abonoEncargoId) {
    const encargo = (S.encargos || []).find(e => e.id === _abonoEncargoId);
    if (encargo) _actualizarEncargoPreview(encargo);
  }
  if (_abonoEncargoCuentaSplitMode) _abonoEncargoCuentaSplitPreview();
}

// ── ABONO: split destino + extra ───────────────────────────────────────────
// Split del destino del abono MIGRADO al motor genérico de split.js
// (crearSplitWidget/splitToggle/splitAgregarRow/splitGetData) — antes tenía
// su propia implementación casera (array _abonoSplitRows + render manual con
// botón "×" de texto), duplicando el mismo patrón que ya vivía en split.js
// para movenc/usarParte (Encargos) y abonoEncCuenta (más abajo en este mismo
// archivo). Con esto las tres pantallas de "dividir" quedan con el mismo
// diseño (fila con ícono SVG) y el mismo mínimo de 2 filas no borrables.
//
// _abonoSplitMode se deja con el mismo nombre porque el resto de este
// archivo (más abajo, en el flujo de guardado) lo sigue leyendo directo
// como flag booleano — getModo/setModo son un closure sobre este `let`,
// igual que documenta split.js, así que no hace falta tocar esas lecturas.
export let _abonoSplitMode    = false;
export let _abonoDesdeEncargo = false;
export let _abonoEncargoId        = '';
export let _abonoEncargoCuenta    = '';
export let _extPartes         = []; // sistema de partes libres del extra

export const _spotify_abonoDestino = crearSplitWidget('abonoDestino', {
  simpleId:'mov_destino_simple', splitId:'mov_destino_split', toggleId:'mov_dest_split_toggle', rowsId:'mov_dest_split_rows',
  getModo:()=>_abonoSplitMode, setModo:v=>{_abonoSplitMode=v;},
  fuentes:{},
  onPreview:abonoSplitResumen
});


// El destino de un abono nunca es una tarjeta de crédito (una TC jamás es
// destino de plata entrante) — mismo filtro que ya aplicaba getFuentesSinTC()
// en el render casero que reemplaza este bloque.

export function abonoSplitResumen() {
  const monto = parseMoney(document.getElementById('mov_monto').value)||0;
  const total = _spotify_abonoDestino.data().reduce((a,r)=>a+(r.monto||0),0);
  const diff  = monto - total;
  const el    = document.getElementById('mov_dest_split_resumen');
  if(!el) return;
  if(Math.abs(diff)<1)  el.innerHTML=html`<span class="c-green"><i class="fa-solid fa-check pr-mr-4"></i>Suma exacta ${fmt(total)}</span>`;
  else if(diff>0)       el.innerHTML=html`<span class="c-amber">Faltan ${fmt(diff)} por asignar</span>`;
  else                  el.innerHTML=html`<span class="c-red">Excede el abono en ${fmt(-diff)}</span>`;
}

/* ─── "¿Te dio extra de más?" — usa el motor común para el cálculo
   dijo/real/margen (instancia 'extra'), con dijo=0 fijo: aquí no hay
   "le dije X", solo "me dieron de más". margen = dijo - real = 0 - (-extra) = extra,
   el mismo fenómeno matemático que el resto de instancias, solo que el reparto
   usa un menú de tipos de destino (guardar/gastar/regalar/pendiente) en vez de
   simples beneficiarios — por eso el render de partes vive aparte (extRenderPartes),
   pero los números (toggle/resumen) sí vienen del motor. ─── */

diffRegistrarInstancia('extra', {
  ids: { wrap: 'mov_extra_wrap', body: 'mov_extra_body', real: 'mov_extra_monto', resumen: 'ext_partes_resumen' },
  permiteBeneficiarios: false, // el reparto de "extra" usa su propio render (extRenderPartes), no beneficiarios genéricos
  permiteIntercambio: false,
  permiteMiCuenta: false,
  getDijo: () => 0 // no hay "dijiste X" — el extra siempre es 100% margen
});

/* Toggle extra */
export function toggleExtraSection() {
  const checked = document.getElementById('mov_tiene_extra').checked;
  document.getElementById('mov_extra_body').style.display = checked?'':'none';
  if (checked && !_extPartes.length) extAddParte();
}

/* ── Sistema de partes libres para el extra ──────────────────────── */
// Cada parte: { tipo: 'guardar'|'gastar'|'regalar'|'pendiente', monto: 0, cuenta: '', desc: '', quien: '' }
// _extPartes declarado globalmente arriba junto a _abonoSplitMode etc.

export const _extTipos = {
  guardar:   { label: 'Lo guardé en cuenta', color: 'var(--blue)', clase: 'c-blue',
    icon: '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>' },
  gastar:    { label: 'Lo gasté',             color: 'var(--amber)', clase: 'c-amber',
    icon: '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>' },
  regalar:   { label: 'Lo regalé / lo di',   color: 'var(--purple)', clase: 'c-purple',
    icon: '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>' },
  pendiente: { label: 'Sin decidir aún',      color: 'var(--text2)', clase: 'pr-t-text2',
    icon: '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' },
};

export function extAddParte() {
  _extPartes.push({ tipo: 'guardar', monto: 0, cuenta: '', desc: '', quien: '' });
  extRenderPartes();
  extResumenPartes();
}

export function extDelParte(i) {
  _extPartes.splice(i, 1);
  extRenderPartes();
  extResumenPartes();
}

export function extSetTipo(i, tipo) {
  _extPartes[i].tipo = tipo;
  extRenderPartes();
  extResumenPartes();
}

export function extSetMonto(i, v) { _extPartes[i].monto = parseMoney(v)||0; extResumenPartes(); }
export function extSetCuenta(i, v) { _extPartes[i].cuenta = v; }
export function extSetDesc(i, v)   { _extPartes[i].desc = v; }
export function extSetQuien(i, v)  { _extPartes[i].quien = v; }

export function extRenderPartes() {
  const contenedor = document.getElementById('ext_partes_list');
  if (!contenedor) return;
  const fuentes = getFuentesSinTC();
  contenedor.innerHTML = html`${_extPartes.map((p, i) => {
    const tipoInfo = _extTipos[p.tipo] || _extTipos.guardar;
    const extraDetails = p.tipo === 'guardar' ? html`
      <div class="select-wrap pr-mt-7">
        <select class="_ext-set-cuenta pr-sel-sm" data-i="${i}" data-stop-click="true">
          <option value="">¿A cuál cuenta?</option>
          ${fuentes.map(f=>html`<option value="${f.val}" ${raw(p.cuenta===f.val?'selected':'')}>${f.label}</option>`)}
        </select>
      </div>` :
    p.tipo === 'gastar' ? html`
      <input type="text" value="${p.desc||''}" placeholder="¿En qué? (opcional)" data-stop-click="true"
        class="_ext-set-desc pr-ext-input" data-i="${i}">` :
    p.tipo === 'regalar' ? html`
      <input type="text" value="${p.quien||''}" placeholder="¿A quién? (opcional)" data-stop-click="true"
        class="_ext-set-quien pr-ext-input" data-i="${i}">` : '';

    return html`<div class="pr-ext-card">
      <!-- Fila principal: tipo + monto + borrar -->
      <div class="pr-fila-7">
        <!-- Selector de tipo -->
        <div class="pr-rel-flex1">
          <select class="_ext-set-tipo pr-ext-tipo ${raw(tipoInfo.clase)}" data-i="${i}" data-stop-click="true">
            ${Object.entries(_extTipos).map(([k,v])=>html`<option value="${k}" ${raw(p.tipo===k?'selected':'')}>${v.label}</option>`)}
          </select>
          <span class="pr-ext-tipo-ico ${raw(tipoInfo.clase)}">${raw(tipoInfo.icon)}</span>
          <svg aria-hidden="true" class="pr-ext-tipo-flecha" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <!-- Monto -->
        <input type="text" inputmode="decimal" value="${p.monto?fmtInput(p.monto):''}" placeholder="0,00"
          class="money-input _ext-set-monto pr-ext-monto" data-i="${i}" data-stop-click="true">
        <!-- Borrar -->
        <button type="button" ${raw(Events.attr('prestado:extDelParte', i))} data-stop-propagation="true"
          class="pr-ext-quitar${_extPartes.length<=1?' pr-oculto':''}">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      ${extraDetails}
    </div>`;
  })}`;
  // Estos campos solo necesitan no burbujear el click hacia un contenedor
  // ancestro (defensivo) — no son "acciones" de negocio, así que no pasan por
  // el registry de Events; alcanza con un addEventListener directo acá mismo,
  // que ya cumple igual el objetivo de la CSP (no es un atributo inline).
  contenedor.querySelectorAll('[data-stop-click]').forEach(el => el.addEventListener('click', e => e.stopPropagation()));
  // onchange/oninput inline reemplazados por addEventListener delegado — docs/auditoria-tecnica.md #1
  contenedor.querySelectorAll('._ext-set-cuenta').forEach(el => el.addEventListener('change', () => extSetCuenta(+el.dataset.i, el.value)));
  contenedor.querySelectorAll('._ext-set-desc').forEach(el => el.addEventListener('input', () => extSetDesc(+el.dataset.i, el.value)));
  contenedor.querySelectorAll('._ext-set-quien').forEach(el => el.addEventListener('input', () => extSetQuien(+el.dataset.i, el.value)));
  contenedor.querySelectorAll('._ext-set-tipo').forEach(el => el.addEventListener('change', () => extSetTipo(+el.dataset.i, el.value)));
  contenedor.querySelectorAll('._ext-set-monto').forEach(el => el.addEventListener('input', () => extSetMonto(+el.dataset.i, el.value)));
}

export function extResumenPartes() {
  // El motor común calcula dijo=0 y real=extra recibido (margen=dijo-real=-extra,
  // así que para esta instancia el monto a repartir es directamente "real", no "margen").
  const extra = diffCalcular('extra').real;
  const total = _extPartes.reduce((a,p)=>a+(p.monto||0),0);
  const diff  = extra - total;
  const el    = document.getElementById('ext_partes_resumen');
  if (!el) return;
  if (!extra) { el.innerHTML=''; return; }
  if (Math.abs(diff)<1) el.innerHTML=html`<span class="c-green">Suma exacta — listo</span>`;
  else if (diff>0)      el.innerHTML=html`<span class="c-amber">Faltan ${fmt(diff)} por asignar</span>`;
  else                  el.innerHTML=html`<span class="c-red">Excede el extra en ${fmt(-diff)}</span>`;
}

// Calcular total prestado para el resumen

/* ── MIS DEUDAS (yo le debo a una persona) ───────────────────────────────
   Simétrico a S.deudores, pero con efecto inverso: cuando "me prestan"
   plata, ENTRA a una de mis cuentas (sumarFuente) y queda como pasivo
   pendiente. Cuando pago, SALE de una cuenta (descontarFuente) y el
   pasivo baja. El saldo pendiente se RESTA de calcPatrimonioTotal(),
   igual que ya se hace con la deuda de tarjeta de crédito — es plata
   que tengo físicamente pero no es mía. */
export let miDeudaActualId = null;


export let prestamosTabActiva = 'me-deben'; // Recuerda qué pestaña (Me deben / Yo debo) quedó activa, para restaurarla al volver a la pantalla
// Pinta una pestaña (Me deben / Yo debo) como activa o inactiva.
export function _pintarTabPrestamos(el, activa) {
  if (!el) return;
  // En línea a propósito: el Service Worker sirve el CSS desde caché y puede tardar una carga en actualizarse,
  // y una pestaña activa que no se ve verde durante ese tiempo parece un bug.
  el.className = activa ? 'btn' : 'btn btn-ghost';
  el.style.background  = activa ? 'rgba(200,240,96,.12)' : '';
  el.style.borderColor = activa ? 'rgba(200,240,96,.4)' : '';
  el.style.color       = activa ? 'var(--accent)' : '';
}
export function cambiarTabPrestamos(tab) {
  prestamosTabActiva = tab;
  const yoDebo = tab === 'yo-debo';
  _pintarTabPrestamos(document.getElementById('tab-me-deben'), !yoDebo);
  _pintarTabPrestamos(document.getElementById('tab-yo-debo'), yoDebo);
  // Cada dirección tiene su lista y su detalle; el detalle siempre arranca oculto.
  _mostrarPanelPrestamos(yoDebo ? 'misDeudasView' : 'deudoresView');
  if (yoDebo) renderMisDeudasList(); else renderDeudoresList();
  _abrirPersonaPorDefectoPrestamos(true); // PC: el detalle de la primera persona de la pestaña (en celular no hace nada)
}


export function abrirMiDeuda(id) {
  miDeudaActualId = id;
  const d = Deudas.lista('contra').find(x => x.id === id);
  if (!d) return;
  const saldo = getMiDeudaSaldo(d);
  apagarBoton(document.getElementById('btn-pagar-mi-deuda'), saldo <= 0);
  const totalRecibido = (d.movimientos || []).filter(m => m.tipo === 'recibido').reduce((a, m) => a + m.monto, 0);
  // Lo perdonado (_perdon) no es plata que pagó: queda en el historial como "Perdonada".
  const totalPagado = (d.movimientos || []).filter(m => m.tipo === 'pago' && !m._perdon).reduce((a, m) => a + m.monto, 0);

  _pintarEncabezadoDeuda({ avatar: 'mdAvatar', nombre: 'mdNombre', saldo: 'mdSaldoLabel', total1: 'mdRecibido', total2: 'mdPagado' }, d,
    saldo > 0 ? 'Le debes ' + fmt(saldo) : saldo < 0 ? 'Saldo a tu favor: ' + fmt(-saldo) : 'Estás al día',
    saldo > 0 ? 'var(--red)' : saldo < 0 ? 'var(--amber)' : 'var(--accent)', totalRecibido, totalPagado);
  const misDeudasChip = document.getElementById('md-perfil-chip');
  if (misDeudasChip) misDeudasChip.style.display = d.personaId ? '' : 'none';

  const movimientos = [...(d.movimientos || [])].sort((a, b) => {
    const fechaDiff = (b.fecha || '').localeCompare(a.fecha || '');
    if (fechaDiff !== 0) return fechaDiff;
    return (b.ts || 0) - (a.ts || 0);
  });
  const historialEl = document.getElementById('mdHistorial');
  if (!movimientos.length) {
    historialEl.innerHTML = emptyInline('Sin movimientos aún.');
  } else {
    const _porGrupo = {}; // grupoId -> [tarjetas html``]
    movimientos.forEach(m => {
      const esRecibido = m.tipo === 'recibido';
      const esPerdon = !esRecibido && !!m._perdon;
      const cuentasRef = _deudaCuentasDe(m);
      const _cardHtml = html`<div class="card card-sm pr-card-7">
        <div class="pr-fila-sb pr-gap-8">
          <div class="pr-flex1">
            <div class="pr-fila-wrap">
              <span class="badge badge-xs ${esRecibido ? 'bg-amber' : esPerdon ? 'bg-blue' : 'bg-green'}">${esRecibido ? 'Me prestó' : esPerdon ? 'Perdonada' : 'Pago'}</span>
              ${m.nota ? html` <span class="pr-nota">${m.nota}</span>` : ''}
            </div>
            <div class="pr-fecha pr-mt-3">${m.fecha}${cuentasRef.length ? raw(' · ' + cuentasRef.map(fuenteHtml).join(' + ')) : ''}</div>
            ${m.extra ? html`<div class="pr-extra-aviso">Pagaste de más ${fmt(m.extra.monto)} · queda como gasto</div>` : ''}
          </div>
          <div class="pr-der">
            <div class="pr-monto ${esRecibido ? 'c-red' : 'c-green'}">${esRecibido ? '+' : '−'} ${fmt(m.monto)}</div>
            <button type="button" class="btn-icon pr-btn-36" ${raw(Events.attr('prestado:eliminarMovimientoMiDeuda', d.id, m.id))}>
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          </div>
        </div>
      </div>`;
      const _gid = m.grupoId || '_historico';
      (_porGrupo[_gid] = _porGrupo[_gid] || []).push(_cardHtml);
    });
    historialEl.innerHTML = _htmlHistorialPorGrupos(d, _porGrupo);
  }

  _mostrarPanelPrestamos('miDeudaDetalle');
  document.getElementById('scrollArea').scrollTop = 0;
}

export function volverMisDeudas() {
  miDeudaActualId = null;
  _mostrarPanelPrestamos('misDeudasView');
  renderMisDeudasList(); // al volver siempre se pinta: no depender de que un refresh() lo haya hecho
  _abrirPersonaPorDefectoPrestamos();
}

/* ── YO DEBO: registrar un movimiento (validar → aplicar) ────────────────
   Mismas capacidades que "Me deben", con el efecto financiero que le toca a
   cada una desde el lado de quien debe:
   - Recibido / pago repartidos entre varias cuentas (Dividir): `destinos[]`
     / `fuentes[]`, cada fila con el id de su movimiento espejo para revertirla.
   - Perdón ("¿Te lo perdonaron?"): lo que faltaba se borra de la deuda sin mover
     ninguna cuenta, y SÍ es un ingreso real (tu patrimonio neto sube). Queda un
     ingreso "fantasma" (fuente '' + `_prestadoDirectamente`, como el margen de un préstamo)
     enlazado al pago por `_ingresoPerdonId`; el pago lleva `_perdon: true`.
   - Pago de más ("¿Pagaste de más?"): el pago baja la deuda solo hasta el saldo;
     el extra sale de la cuenta pero NO baja la deuda, así que es un gasto real
     (`S.gastosVar`, enlazado por `extra.gastoId`). Las cuentas descuentan
     monto + extra.
   Todo el movimiento se valida ANTES de escribir nada (_planMovimientoMiDeuda); aplicar
   (_aplicarMovimientoMiDeuda) no tiene ningún `return` de validación, así que un error
   no puede dejar la deuda a medias. */
export let _misDeudasMovimientoTipo = 'recibido';
export let _misDeudasSplitMode = false;


export const _spotify_misDeudasSplit = crearSplitWidget('mdSplit', {
  simpleId: 'md_cuenta_simple', splitId: 'md_cuenta_split', toggleId: 'md_split_toggle', rowsId: 'md_split_rows',
  getModo: () => _misDeudasSplitMode, setModo: v => { _misDeudasSplitMode = v; },
  // 'recibido' = plata que entra: sin tarjetas ni filtro de saldo. 'pago' = plata que sale: cuentas con saldo y tarjetas con cupo.
  fuentes: () => _misDeudasMovimientoTipo === 'recibido' ? { placeholder: 'Elige cuenta' } : { sentido: 'sale', tarjetas: true, placeholder: 'Elige cuenta' },
  onPreview: _updateMisDeudasSplitResumen
});

export function _misDeudasEl(id) { return document.getElementById(id); }
export function _misDeudasEsPerdon() {
  const c = _misDeudasEl('md_perdon');
  return _misDeudasMovimientoTipo === 'pago' && !!(c && c.checked);
}
// Extra pagado de más (solo en pagos, y nunca junto con un perdón).
export function _misDeudasExtra() {
  const c = _misDeudasEl('md_tiene_extra');
  if (_misDeudasMovimientoTipo !== 'pago' || _misDeudasEsPerdon() || !c || !c.checked) return 0;
  return parseMoney((_misDeudasEl('md_extra_monto') || {}).value) || 0;
}
// Plata que pasa por las cuentas: el monto, más el extra si lo hay.
export function _misDeudasTotalCuentas() {
  return (parseMoney((_misDeudasEl('md_monto') || {}).value) || 0) + _misDeudasExtra();
}

export function _updateMisDeudasSplitResumen() {
  const resEl = _misDeudasEl('md_split_resumen');
  if (!resEl || !_misDeudasSplitMode) return;
  const total = _misDeudasTotalCuentas();
  const repartido = splitGetData('mdSplit').reduce((a, r) => a + (r.monto || 0), 0);
  const diff = total - repartido;
  if (total && Math.abs(diff) > Deudas.TOL) {
    resEl.innerHTML = html`<span class="c-amber">Total dividido: ${fmt(repartido)} de ${fmt(total)} · ${diff > 0 ? 'Faltan' : 'Sobran'} ${fmt(Math.abs(diff))}</span>`;
  } else if (total) {
    resEl.innerHTML = html`<span class="c-green">Total: ${fmt(repartido)}</span>`;
  } else { resEl.textContent = ''; }
}

export function _misDeudasTitulo() {
  if (_misDeudasEsPerdon()) return 'Perdonar deuda';
  return _misDeudasMovimientoTipo === 'recibido' ? 'Nueva deuda' : 'Registrar pago';
}
export function toggleMisDeudasExtra() {
  const c = _misDeudasEl('md_tiene_extra');
  const body = _misDeudasEl('md_extra_body');
  if (body) body.style.display = (c && c.checked) ? '' : 'none';
  _updateMisDeudasSplitResumen();
}
export function toggleMisDeudasPerdon() {
  const perdon = _misDeudasEsPerdon();
  if (perdon) {
    // Lo que deja de aplicar se apaga, para que no quede un estado oculto.
    const ex = _misDeudasEl('md_tiene_extra');
    if (ex && ex.checked) { ex.checked = false; toggleMisDeudasExtra(); }
    if (_misDeudasSplitMode) splitToggle('mdSplit');
    const d = Deudas.porId('contra', miDeudaActualId);
    const saldo = d ? Deudas.saldo(d) : 0;
    // Sugiere perdonar todo lo que falta, pero el monto se puede bajar para perdonar solo una parte; no pisa lo que ya escribió.
    if (!_misDeudasEl('md_monto').value) _misDeudasEl('md_monto').value = fmtInput(saldo > 0 ? saldo : 0);
  }
  _misDeudasEl('md_cuenta_wrap').style.display = perdon ? 'none' : '';
  _misDeudasEl('md_extra_wrap').style.display = (perdon || _misDeudasMovimientoTipo !== 'pago') ? 'none' : '';
  _misDeudasEl('mdMovSheetTitle').textContent = _misDeudasTitulo();
}

export function abrirMovimientoMiDeuda(tipo) {
  _misDeudasMovimientoTipo = tipo;
  splitReset('mdSplit');
  const pago = tipo === 'pago';
  const perdon = _misDeudasEl('md_perdon'); if (perdon) perdon.checked = false;
  const extra = _misDeudasEl('md_tiene_extra'); if (extra) extra.checked = false;
  const extraMonto = _misDeudasEl('md_extra_monto'); if (extraMonto) extraMonto.value = '';
  const extraBody = _misDeudasEl('md_extra_body'); if (extraBody) extraBody.style.display = 'none';
  const perdonWrap = _misDeudasEl('md_perdon_wrap'); if (perdonWrap) perdonWrap.style.display = pago ? '' : 'none';
  const extraWrap = _misDeudasEl('md_extra_wrap'); if (extraWrap) extraWrap.style.display = pago ? '' : 'none';
  _misDeudasEl('md_cuenta_wrap').style.display = '';
  _misDeudasEl('mdMovSheetTitle').textContent = _misDeudasTitulo();
  _misDeudasEl('md_cuenta_label').textContent = tipo === 'recibido' ? '¿A qué cuenta entró la plata?' : '¿De qué cuenta sale el pago?';
  _misDeudasEl('md_cuenta_hint').textContent = tipo === 'recibido' ? 'Se sumará automáticamente al saldo de esa cuenta' : 'Se descontará del saldo de esa cuenta (en una tarjeta, sube su deuda)';
  const sel = _misDeudasEl('md_cuenta');
  // 'recibido' = plata que entra (sin tarjetas ni filtro de saldo); 'pago' = plata que sale: cuentas con
  // saldo >= $1,00 y tarjetas de crédito con cupo disponible (el pago queda como deuda de la tarjeta).
  sel.innerHTML = tipo === 'recibido'
    ? opcionesCuenta({})
    : FuentesFiltro.optsHtml(getFuentes(), FuentesFiltro.PRESET.SALIDA);
  _misDeudasEl('md_monto').value = '';
  _misDeudasEl('md_fecha').value = hoy();
  _misDeudasEl('md_nota').value = '';
  _initGrupoSelector('md', tipo === 'recibido', Deudas.porId('contra', miDeudaActualId));
  openSheet('mov-mi-deuda');
}

// Lee el formulario y devuelve { error } o el plan completo. NO escribe nada.
export function _planMovimientoMiDeuda() {
  const d = Deudas.porId('contra', miDeudaActualId);
  if (!d) return null;
  const tipo = _misDeudasMovimientoTipo;
  const monto = parseMoney(_misDeudasEl('md_monto').value) || 0;
  if (!monto) return _errMonto('md_monto');
  const fecha = _misDeudasEl('md_fecha').value || hoy();
  const cuentaSimple = _misDeudasEl('md_cuenta').value;
  const nota = (_misDeudasEl('md_nota').value || '').trim();
  const perdon = _misDeudasEsPerdon();
  const extra = _misDeudasExtra();
  const extraCheckbox = _misDeudasEl('md_tiene_extra');
  if (tipo === 'pago' && !perdon && extraCheckbox && extraCheckbox.checked && !extra) return _planErr('Ingresa el monto del extra');

  if (tipo === 'pago') {
    const saldo = Deudas.saldo(d);
    if (perdon) {
      if (saldo <= Deudas.TOL_FINO) return _planErr('No hay saldo pendiente');
      // Una parte o todo, pero nunca más de lo que debes: perdonar de más inventaría un ingreso.
      if (monto > saldo + Deudas.TOL_FINO) return _planErr(`Solo le debes ${fmt(saldo)}: no te pueden perdonar más`);
    } else if (monto > saldo + Deudas.TOL) {
      return _planErr(`Solo le debes ${fmt(saldo)}`);
    }
  }

  // Cuentas por las que pasa la plata (el perdón no mueve ninguna).
  let cuentas = [];
  if (!perdon) {
    const total = monto + extra;
    if (_misDeudasSplitMode) {
      const filas = splitGetData('mdSplit');
      const sinCuenta = filas.length ? _errFilaSinCuenta(filas) : _planErr('Elige la cuenta en cada fila del reparto', 4000);
      if (sinCuenta) return sinCuenta;
      const suma = filas.reduce((a, r) => a + r.monto, 0);
      if (Math.abs(suma - total) > Deudas.TOL) return _errSumaCuentas(suma, total, extra > 0 ? 'el total' : 'el monto');
      cuentas = filas.map(r => ({ cuenta: r.fuente, monto: r.monto }));
    } else if (cuentaSimple) {
      cuentas = [{ cuenta: cuentaSimple, monto: total }];
    }
    // Una tarjeta nunca es destino de plata que entra (regla del proyecto).
    if (tipo === 'recibido' && cuentas.some(c => Fuente.esTC(c.cuenta))) return _planErr('Una tarjeta de crédito no puede recibir plata');
    if (tipo === 'pago') {
      for (const c of cuentas) {
        const disponible = getSaldoFuente(c.cuenta); // en una tarjeta es el cupo disponible
        if (c.monto > disponible + Deudas.TOL_FINO) {
          return _planErr(Fuente.esTC(c.cuenta)
            ? `Cupo insuficiente en ${escHtml(fuenteLabel(c.cuenta))} — disponible: ${fmt(disponible)}`
            : `En ${escHtml(fuenteLabel(c.cuenta))} solo hay ${fmt(disponible)}`);
        }
      }
    }
  }
  return { d, tipo, monto, fecha, nota, perdon, extra, cuentas, partido: _misDeudasSplitMode && cuentas.length > 1 };
}

// Aplica un plan ya validado. Sin returns de validación: no puede quedar a medias.
export function _aplicarMovimientoMiDeuda(p) {
  const { d, tipo, monto, fecha, nota, perdon, extra, cuentas, partido } = p;
  const origen = 'Prestado · Yo debo';
  // A qué préstamo pertenece. Puede crear un grupo, por eso se resuelve acá (al aplicar) y no al validar.
  const grupoId = _resolverGrupoIdSel('md', d, fecha);
  const entra = tipo === 'recibido';
  const desc = entra ? `Me prestó — ${Personas.nombre(d.personaId)}` : `Pago de deuda — ${Personas.nombre(d.personaId)}`;
  const movimientoId = uid();
  const efectos = cuentas.map(c => {
    if (entra) sumarFuente(c.cuenta, c.monto, _origenLibro(movimientoId)); else descontarFuente(c.cuenta, c.monto, _origenLibro(movimientoId));
    if (Fuente.esTC(c.cuenta)) {
      // Pago con tarjeta: sube la deuda de la TC. descontarFuente ya la subió; falta el cargo que la respalda
      // (tcRecalcular reconstruye tc.deuda desde sus registros en cada refresh). Es deuda PROPIA, no ajena.
      const tcMovimientoId = uid();
      if (!S.tcMovimientos) S.tcMovimientos = [];
      S.tcMovimientos.push({ id: tcMovimientoId, tcId: c.cuenta.split(':')[1], tipo: 'cargo_deuda', desc, monto: c.monto, fecha,
        nota: 'Pago de una deuda propia con la tarjeta — no es un gasto', miDeudaId: d.id, _miDeudaMovimientoId: movimientoId });
      return { fuente: c.cuenta, monto: c.monto, _tcMovimientoId: tcMovimientoId };
    }
    return { fuente: c.cuenta, monto: c.monto, _movimientoId: registrarMovimientoEspejo({ cuenta: c.cuenta, flujo: entra ? 'entrada' : 'salida', monto: c.monto, fecha, desc, origen }) || undefined };
  });
  const unica = (!partido && efectos.length === 1) ? efectos[0] : null;
  const movimiento = entra
    ? { id: movimientoId, tipo, monto, fecha, destino: unica ? unica.fuente : undefined, nota, grupoId, ts: Date.now(), _movimientoSecId: unica ? unica._movimientoId : undefined }
    : { id: movimientoId, tipo, monto, fecha, fuente: unica ? unica.fuente : undefined, nota, grupoId, ts: Date.now(), _movimientoSecId: unica ? unica._movimientoId : undefined, _tcMovimientoId: unica ? unica._tcMovimientoId : undefined };
  if (partido) movimiento[entra ? 'destinos' : 'fuentes'] = efectos;
  if (perdon) {
    // Ingreso real que no tocó ninguna cuenta: fuente '' (mismo criterio que el margen de un préstamo).
    if (!S.movimientos) S.movimientos = [];
    const ingresoId = uid();
    S.movimientos.push({
      id: ingresoId, tipo: 'entrada', fuente: '', monto, fecha, nota,
      desc: Math.abs(monto - Deudas.saldo(d)) <= Deudas.TOL_FINO ? `Me perdonó la deuda — ${Personas.nombre(d.personaId)}` : `Me perdonó parte de la deuda — ${Personas.nombre(d.personaId)}`,
      // _prestadoDirectamente: sin esta bandera, Inicio no cuenta una entrada sin cuenta (fuente '') como ingreso del mes
      // (ver el filtro de ingresosMes en inicio.js); es la misma que usa el margen de un préstamo (diferencial.js).
      _prestadoDirectamente: true,
      clase: 'ingreso',
      _secundario: true, _origenSeccion: origen, _esPerdonRecibido: true, _deudaId: d.id, _deudaMovimientoId: movimiento.id, ts: Date.now()
    });
    movimiento._perdon = true;
    movimiento._ingresoPerdonId = ingresoId;
  }
  if (extra > 0) {
    // El extra salió de las cuentas pero no bajó la deuda: gasto real, no descuenta ningún saldo
    // por su cuenta (fuente '') porque las cuentas ya descontaron monto + extra arriba.
    if (!S.gastosVar) S.gastosVar = [];
    const gastoId = uid();
    S.gastosVar.push({
      id: gastoId, monto: extra, fecha, cat: 'Otro', desc: `Pagué de más — ${Personas.nombre(d.personaId)}`, nota, fuente: '', ts: Date.now(),
      clase: 'gasto', _secundario: true, _origenSeccion: origen, _esExtraDeuda: true, _deudaId: d.id, _deudaMovimientoId: movimiento.id
    });
    movimiento.extra = { monto: extra, gastoId };
  }
  d.movimientos.push(movimiento);
  _autoCerrarGruposEnCero(d);
  return movimiento;
}

export function confirmarMovimientoMiDeuda() {
  const plan = _planMovimientoMiDeuda();
  if (!plan) return;
  if (plan.error) { _mostrarErrorPlan(plan.error); return; }
  const saldoAntes = Deudas.saldo(plan.d);
  _aplicarMovimientoMiDeuda(plan);
  _verificarIntegridadSaldoDeudor(plan.d, saldoAntes, plan.tipo === 'recibido' ? plan.monto : -plan.monto);
  save(); refresh(); closeSheet('mov-mi-deuda');
  abrirMiDeuda(plan.d.id);
  const perdonTodo = plan.perdon && Math.abs(plan.monto - saldoAntes) <= Deudas.TOL_FINO;
  toast(plan.perdon ? (perdonTodo ? 'Deuda perdonada' : `Te perdonaron ${fmt(plan.monto)} — todavía debes ${fmt(saldoAntes - plan.monto)}`) : 'Movimiento registrado', 'ok');
}

// Revierte EXACTAMENTE lo que hizo _aplicarMovimientoMiDeuda (o el registro antiguo, de una sola cuenta).
export function _revertirMovimientoMiDeuda(m) { return _enReversion(m.id, () => _revertirMovimientoMiDeudaImpl(m)); }
export function _revertirMovimientoMiDeudaImpl(m) {
  const entra = m.tipo === 'recibido';
  const total = (m.monto || 0) + (m.extra ? m.extra.monto : 0);
  let filas;
  if (entra) filas = (m.destinos && m.destinos.length) ? m.destinos : (m.destino ? [{ fuente: m.destino, monto: m.monto, _movimientoId: m._movimientoSecId }] : []);
  else filas = (m.fuentes && m.fuentes.length) ? m.fuentes : (m.fuente ? [{ fuente: m.fuente, monto: total, _movimientoId: m._movimientoSecId, _tcMovimientoId: m._tcMovimientoId }] : []);
  filas.forEach(r => {
    if (!r.fuente) return;
    if (Fuente.esTC(r.fuente)) {
      // Pago con tarjeta: se quita el cargo y baja la deuda de la TC. Si el cargo ya no existe, no se resta otra vez.
      const antes = (S.tcMovimientos || []).length;
      if (r._tcMovimientoId) S.tcMovimientos = (S.tcMovimientos || []).filter(x => x.id !== r._tcMovimientoId);
      if (!r._tcMovimientoId || (S.tcMovimientos || []).length !== antes) sumarFuente(r.fuente, r.monto);
      return;
    }
    // Si el movimiento espejo ya no existe, el saldo no se toca otra vez (evita doble reversión).
    const existe = r._movimientoId ? borrarMovimientoEspejo(r.fuente, r._movimientoId) : true;
    if (!existe) return;
    if (entra) descontarFuente(r.fuente, r.monto); else sumarFuente(r.fuente, r.monto);
  });
  if (m._perdon && m._ingresoPerdonId) S.movimientos = (S.movimientos || []).filter(x => x.id !== m._ingresoPerdonId);
  if (m.extra && m.extra.gastoId) S.gastosVar = (S.gastosVar || []).filter(x => x.id !== m.extra.gastoId);
}

export async function eliminarMovimientoMiDeuda(deudaId, movimientoId, opts) {
  // { desdeFeed: true }: se llama desde el historial de una cuenta (movimientos.js); el usuario se queda ahí en vez de saltar al detalle de la deuda.
  const desdeFeed = !!(opts && opts.desdeFeed === true);
  const d = Deudas.porId('contra', deudaId);
  if (!d) return;
  const m = (d.movimientos || []).find(x => x.id === movimientoId);
  if (!m) return;

  // Protección por antigüedad — ver docs/proteccion-antiguedad-movimientos.md.
  // Solo aplica si _deudaTieneCuentaAfectada(m) — un movimiento "Sin
  // especificar" no revierte ningún saldo real.
  let nivel = 'reciente';
  if (_deudaTieneCuentaAfectada(m)) {
    const operacionesPosteriores = _deudaOperacionesPosteriores(d, m);
    nivel = nivelAntiguedadMovimiento(m.fecha, operacionesPosteriores, 'prestamos');
    if (nivel === 'bloqueado') {
      await avisarMovimientoBloqueado();
      return;
    }
    if (nivel === 'reciente' && !(await confirmarSimulacionReversion(m.id)).ok) return;
    if (nivel === 'viejo') {
      const cuentas = _deudaCuentasDe(m);
      const nombreCuenta = cuentas.length > 1 ? `${cuentas.length} cuentas` : (cuentas.length ? fuenteLabel(cuentas[0]) : (m._perdon ? 'tus ingresos' : 'tus gastos'));
      const ok = await confirmarBorrarMovimientoViejo(nombreCuenta, m.monto || 0, m.tipo === 'recibido' ? 'baja' : 'sube');
      if (!ok) return;
    }
  }

  const saldoAntes = Deudas.saldo(d);
  // Igual que en «Me deben» (eliminarMovimientoDeudor): todo borrado pide confirmación y dice cómo cambia la deuda. El diálogo de «ya tiene
  // tiempo» (arriba) reemplaza a este, para no preguntar dos veces.
  if (nivel !== 'viejo') {
    const entra = m.tipo === 'recibido', esPerdon = !!m._perdon;
    const label = entra ? 'préstamo recibido' : esPerdon ? 'perdón' : 'pago';
    const saldoTras = saldoAntes + (entra ? -m.monto : m.monto);
    const efecto = esPerdon ? 'El ingreso que se registró al perdonarla también se borrará.' : 'El saldo de la cuenta se revertirá automáticamente.';
    const ok = await confirmarEliminar({
      titulo: 'Eliminar ' + label,
      objeto: `este ${label} de ${fmt(m.monto)}`,
      detalle: `${efecto} Tu deuda con ${Personas.nombre(d.personaId)} pasará de ${fmt(saldoAntes)} a ${fmt(saldoTras)}.`,
      irreversible: false
    });
    if (!ok) return;
  }
  const _historialAntes = medirPatrimonioParaHistorial(); // el historial de patrimonio deja de contar este movimiento
  _revertirMovimientoMiDeuda(m);
  d.movimientos = d.movimientos.filter(x => x.id !== movimientoId);
  _autoCerrarGruposEnCero(d); // el grupo pudo saldarse (o reabrirse) al borrar este movimiento
  _verificarIntegridadSaldoDeudor(d, saldoAntes, m.tipo === 'recibido' ? -m.monto : m.monto);
  purgarEfectoEnHistorial(_historialAntes, m);
  save(); refresh();
  if (!desdeFeed) abrirMiDeuda(deudaId);
}


export async function eliminarMiDeuda() {
  const d = Deudas.lista('contra').find(x => x.id === miDeudaActualId);
  if (!d) return;
  const saldo = getMiDeudaSaldo(d);
  if (Math.abs(saldo) > Deudas.TOL) {
    await avisarNoSePuede('No se puede eliminar', `Aún le debes ${fmt(saldo)} a ${Personas.nombre(d.personaId)}. Registra el pago completo antes de eliminar.`);
    return;
  }
  const ok = await confirmarEliminar({ titulo: 'Eliminar deuda', objeto: `el registro de deuda con ${Personas.nombre(d.personaId)}` });
  if (!ok) return;
  Deudas.quitar('contra', miDeudaActualId);
  save(); refresh();
  volverMisDeudas();
  toast(`${Personas.nombre(d.personaId)} eliminado`, 'ok');
}

/* ── PRÉSTAMO CON TARJETA DE CRÉDITO ─────────────────────────────────────── */

export const _diferencial_prestamoConTc = diffRegistrarInstancia('prtc', {
  ids: { wrap: 'prtc-dif-wrap', body: 'prtc-dif-body', icon: 'prtc-dif-icon', real: 'prtc_dif_real', resumen: 'prtc-dif-resumen' },
  permiteBeneficiarios: false,
  permiteIntercambio: false,
  permiteMiCuenta: false, // el margen quedó prestado directamente — nunca tocó una cuenta tuya
  flagIngresoFantasma: '_prestadoDirectamente',
  getDijo: () => parseMoney(document.getElementById('prtc_monto')?.value) || 0,
  descMargen: (movimiento) => `Margen préstamo TC — ${movimiento._deudorNombre || ''}: `
});

// Wrappers con los nombres viejos — el HTML del sheet sigue llamándolos igual

// El botón "Préstamo con TC" se ve atenuado (y al tocarlo explica por qué no se puede, ver
// abrirSheetPrestamoTC) cuando ninguna TC activa tiene cupo disponible. No usa `disabled`
// a propósito: en móvil un botón deshabilitado no explica nada, y el toast sí.
export function _actualizarBtnPrestamoTC() {
  const btn = document.getElementById('btn-prestamo-tc');
  if (!btn) return;
  const ok = FuentesFiltro.hayTCConCupo();
  btn.setAttribute('aria-disabled', ok ? 'false' : 'true');
  btn.style.opacity = ok ? '' : '.45';
}

export function abrirSheetPrestamoTC() {
  if (!deudorActualId) return;
  const tcs = (S.tarjetasCredito || []).filter(tc => (tc.estado||'activa')==='activa');
  if (!tcs.length) { toast('No tienes tarjetas de crédito activas configuradas', 'err', 3000); return; }
  // Un préstamo con TC es un cargo a la tarjeta: solo tiene sentido con las que tienen cupo
  // disponible (FuentesFiltro.tcConCupo, js/core/fuentes-filtro.js). Sin ninguna, no se abre el sheet.
  const tcsConCupo = tcs.filter(tc => FuentesFiltro.tcConCupo(tc));
  if (!tcsConCupo.length) { toast('No se puede: ninguna de tus tarjetas tiene cupo disponible', 'err', 3500); return; }
  const sel = document.getElementById('prtc_tarjeta');
  if (sel) {
    sel.innerHTML = html`<option value="">Seleccionar TC</option>${tcsConCupo.map(tc => html`<option value="${tc.id}">${tc.nombre} — cupo: ${fmt(tcCupoDisponible(tc))}</option>`)}`;
  }
  const fecEl = document.getElementById('prtc_fecha');
  if (fecEl) fecEl.value = hoy();
  const descEl = document.getElementById('prtc_desc'); if (descEl) descEl.value = '';
  const montoEl = document.getElementById('prtc_monto'); if (montoEl) montoEl.value = '';
  const notaEl = document.getElementById('prtc_nota'); if (notaEl) notaEl.value = '';
  const prev = document.getElementById('prtc_preview'); if (prev) prev.textContent = '';
  diffReset('prtc');
  // Selector de a cuál préstamo va (o si es uno aparte) — mismo mecanismo
  // que "Registrar movimiento". El préstamo con TC siempre es tipo
  // 'prestamo', así que el checkbox "es un préstamo aparte" aplica igual.
  _initGrupoSelector('prtc', true);
  openSheet('prestamo-tc');
}

export function confirmarPrestamoTC() {
  const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
  if (!d) return;
  const desc  = (document.getElementById('prtc_desc').value || '').trim();
  const dijo  = parseMoney(document.getElementById('prtc_monto').value) || 0;
  const tcId  = document.getElementById('prtc_tarjeta').value;
  const fecha = document.getElementById('prtc_fecha').value || hoy();
  const nota  = (document.getElementById('prtc_nota').value || '').trim();

  if (!desc)  { toast('Ingresa una descripción', 'err'); return; }
  if (!dijo)  { toast('Ingresa un monto válido', 'err'); return; }
  if (!tcId)  { toast('Selecciona la tarjeta de crédito', 'err'); return; }

  const tc = (S.tarjetasCredito || []).find(t => t.id === tcId);
  if (!tc) { toast('TC no encontrada', 'err'); return; }

  // Leer diferencial si está activo, vía el motor común
  const diferencialActivo = diffEstaAbierto('prtc');
  const calc = diferencialActivo ? diffCalcular('prtc') : null;
  const real = calc ? calc.real : 0;
  // Monto real que cobró la TC: si hay diferencial es 'real', si no es igual a lo que dijiste
  const montoTC = (real > 0) ? real : dijo;
  const margen  = dijo - montoTC; // >0 cuando dijiste más de lo que costó

  // Validación de cupo — mismo patrón que tarjetas-credito.js:confirmarCompraTC.
  // A diferencia de un cargo bancario (interés/comisión), esto SÍ es una
  // compra que decidiste hacer con tu TC, así que sí debe respetar el cupo.
  // Se valida contra montoTC (lo que realmente carga la tarjeta), no contra
  // `dijo` (lo que le dijiste al deudor) — con diferencial activo esos dos
  // valores pueden ser distintos, y lo que importa acá es cuánto va a la TC.
  if (tc.cupo && tcCupoDisponible(tc) < montoTC) {
    toast('Cupo insuficiente en '+tc.nombre+' — cupo disponible: '+fmt(tcCupoDisponible(tc)), 'err', 4000);
    return;
  }

  // 1. Registrar el préstamo en el deudor con el monto que le dijiste
  if (!d.movimientos) d.movimientos = [];
  const movimientoId = uid();
  const movimientoObj = {
    id: movimientoId,
    tipo: 'prestamo',
    monto: dijo,
    fecha,
    nota: nota || `Compra con ${tc.nombre}: ${desc}`,
    _viaTC: true,
    _tcId: tcId,
    _tcMonto: montoTC,
    _tcDesc: desc,
    grupoId: _resolverGrupoIdSel('prtc', d, fecha),
    ts: Date.now()
  };
  d.movimientos.push(movimientoObj);

  // 2. La TC se carga solo con lo que realmente costó
  tc.deuda = (tc.deuda || 0) + montoTC;

  // 3. tcMovimientos con el monto real de la TC
  if (!S.tcMovimientos) S.tcMovimientos = [];
  S.tcMovimientos.push({
    id: uid(),
    tcId,
    tipo: 'cargo_prestamo',
    desc: `Préstamo ${Personas.nombre(d.personaId)}: ${desc}`,
    monto: montoTC,
    fecha,
    nota: nota || 'Compra a nombre propio para prestarle a alguien — no es gasto tuyo',
    deudorId: d.id,
    _deudorMovimientoId: movimientoId
  });

  // 4. El margen es un ingreso real — solo que quedó prestado directamente, nunca tocó una cuenta.
  //    El motor lo registra como ingreso fantasma (fuente:'', flag _prestadoDirectamente) y
  //    deja el resumen en movimientoObj.diferencial para futuro uso en el historial.
  if (margen > Deudas.TOL_FINO) {
    const diferencial = diffAplicar('prtc', { desc, fecha, _deudorNombre: Personas.nombre(d.personaId) }, movimientoId); // movimientoId enlaza el margen al préstamo: así _revertirMovimientoDeudor lo quita con él
    if (diferencial) movimientoObj.diferencial = diferencial;
  }

  save(); refresh();
  closeSheet('prestamo-tc');
  abrirDeudor(deudorActualId);
  toast(`Préstamo con TC registrado — ${Personas.nombre(d.personaId)} te debe ${fmt(dijo)}`, 'ok', 3500);
}
/* ── ABONO desde encargo: dividir entre VARIAS cuentas del encargo ──────────
   (ej: el encargo tiene 400mil en Nequi y 100mil en efectivo, y el abono de
   500mil sale de ambas a la vez). Reutiliza el motor genérico de splits. ── */
export let _abonoEncargoCuentaSplitMode = false;

export const _spotify_abonoEncargoCuenta = crearSplitWidget('abonoEncCuenta', {
  simpleId: 'mov_enc_cuenta_simple', splitId: 'mov_enc_cuenta_split',
  toggleId: 'mov_enc_cuenta_split_toggle', rowsId: 'mov_enc_cuenta_split_rows',
  getModo: () => _abonoEncargoCuentaSplitMode, setModo: v => { _abonoEncargoCuentaSplitMode = v; },
  fuentes: () => { const encargo = _abonoEncargoId ? (S.encargos || []).find(e => e.id === _abonoEncargoId) : null; return { mostrarSaldo: true, soloDe: encargo ? Duenos.encargos._getEncargoSaldoPorCuenta(encargo) : [] }; },
  onPreview: _abonoEncargoCuentaSplitPreview
});


// Resetea el botón "Dividir" de abonoEncCuenta a su estado visual por defecto
// (texto Y color). Antes había 3 resets parciales sueltos que solo tocaban el
// texto y dejaban el botón pintado de ámbar si el usuario venía de estar en
// modo "dividir" — ver docs/CHANGELOG.md.
export function _resetEncargoCuentaSplitToggleStyle() {
  const btn = document.getElementById('mov_enc_cuenta_split_toggle');
  if (!btn) return;
  btn.textContent = 'Dividir';
  btn.style.background = 'rgba(200,240,96,.1)';
  btn.style.borderColor = 'rgba(200,240,96,.3)';
  btn.style.color = 'var(--accent)';
}


export function _abonoEncargoCuentaSplitPreview() {
  const el = document.getElementById('mov_enc_cuenta_split_resumen');
  if (!el) return;
  const monto = parseMoney(document.getElementById('mov_monto').value) || 0;
  const encargo = _abonoEncargoId ? (S.encargos || []).find(e => e.id === _abonoEncargoId) : null;
  const splits = _spotify_abonoEncargoCuenta.data();
  if (!splits.length) { el.textContent = ''; return; }
  const total = splits.reduce((a, s) => a + (s.monto || 0), 0);
  const restante = monto - total;
  const lines = raw(splits.map(s => `${s.fuente ? fuenteHtml(s.fuente) : 'Sin esp.'}: ${fmt(s.monto)}`).join(' · '));

  // Validar que ninguna cuenta del encargo se pase de lo que tiene guardado
  let excedeCuenta = false;
  if (encargo) {
    const porCuenta = {};
    splits.forEach(s => { if (s.fuente) porCuenta[s.fuente] = (porCuenta[s.fuente] || 0) + s.monto; });
    for (const cuenta in porCuenta) {
      if (porCuenta[cuenta] > Duenos.encargos._getEncargoSaldoEnCuenta(encargo, cuenta) + Deudas.TOL_FINO) { excedeCuenta = true; break; }
    }
  }

  if (excedeCuenta) { el.innerHTML = html`${lines} · <span class="c-red">excede el saldo de esa cuenta</span>`; el.style.color = 'var(--red)'; }
  else if (Math.abs(restante) < 1) { el.innerHTML = html`${lines} &#x2713;`; el.style.color = 'var(--accent)'; }
  else if (restante > 0) { el.innerHTML = html`${lines} · Sin asignar: ${fmt(restante)}`; el.style.color = 'var(--amber)'; }
  else { el.innerHTML = html`${lines} · Excede: ${fmt(-restante)}`; el.style.color = 'var(--red)'; }
}
export function editarDeudorActual() {
  if (!deudorActualId) return;
  const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
  if (!d) return;
  // Usar el sheet unificado "Editar persona" (misma paleta completa y misma
  // lógica de sincronización que en la sección Personas), en vez del sheet
  // desactualizado propio de Préstamos.
  abrirEditarPersonaGlobal(d.personaId);
}

/* ═══════════════════════════════════════════════════════════════
   WRAPPERS — dan nombre a acciones que antes eran arrow functions
   inline en el addEventListener ad-hoc de index.html (_initEventListeners),
   para poder registrarlas en Events con un nombre, igual que el resto.
   ═══════════════════════════════════════════════════════════════ */

export function _abrirSheetNuevaPersona() {
  _inyectarPersonaSheets();
  abrirSelPersona(_onSelPersonaMeDeben, '¿Quién te debe?', { excluir: pe => !!Deudas.porPersona('favor', pe.id) });
}

// Wrapper para el avatar del header de "Me deben" — el HTML es estático
// (no se re-renderiza en cada abrirDeudor), así que no puede llevar el id
// del deudor "quemado" en data-args: necesita leer deudorActualId en el
// momento del click, igual que ya hacía _abrirPerfilDesdeMiDeudaActual()
// del lado de "Yo debo".
export function _abrirPerfilDesdeDeudorActual() {
  _abrirPerfilDesdeDeudor(deudorActualId);
}

export function _abrirSheetNuevoPrestamo() {
  openSheet('registrar-movimiento');
  initMovimientoSheet('prestamo');
}

export function _abrirSheetAbono() {
  const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
  if (!d) return;
  const saldo = getDeudorSaldo(d);
  if (saldo <= 0) { toast('No hay saldo pendiente', 'info'); return; }
  openSheet('registrar-movimiento');
  initMovimientoSheet('abono');
}

export function _abrirSheetPagoCompleto() {
  const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
  if (!d) return;
  const saldo = getDeudorSaldo(d);
  if (saldo <= 0) { toast('No hay saldo pendiente', 'info'); return; }
  openSheet('registrar-movimiento');
  initMovimientoSheet(TIPO_PAGO_COMPLETO);
  document.getElementById('mov_monto').value = fmtInput(saldo);
}

export function _abrirSheetNuevaDeuda() {
  _inyectarPersonaSheets();
  abrirSelPersona(_onSelPersonaYoDebo, '¿A quién le debes?', { excluir: pe => !!Deudas.porPersona('contra', pe.id) });
}

export function _abrirMovimientoMiDeudaRecibido() {
  abrirMovimientoMiDeuda('recibido');
}

export function _abrirMovimientoMiDeudaPago() {
  const d = Deudas.lista('contra').find(x => x.id === miDeudaActualId);
  if (!d) return;
  const saldo = getMiDeudaSaldo(d);
  if (saldo <= 0) { toast('No hay saldo pendiente', 'info'); return; }
  abrirMovimientoMiDeuda('pago');
}

// Antes vivía como función anónima inline sobre movBtnConfirm en
// _initEventListeners. El bloqueo anti doble-click/doble-tap se preserva
// igual — Events le pasa el propio <button> como último argumento, así
// que no hace falta buscarlo por id.
export function _confirmarMovimientoConGuard(el) {
  if (el.disabled) return;
  el.disabled = true;
  try { confirmarMovimiento(); }
  finally { setTimeout(() => { el.disabled = false; }, 500); }
}

/* ═══════════════════════════════════════════════════════════════
   REGISTRO DE EVENTOS — todo lo que antes eran onclick="..." inline
   (24 en el HTML/renders de este módulo) o addEventListener sueltos
   en el _initEventListeners de index.html, ahora en un solo lugar.

   abrirDetalleMovimiento y abrirPerfilPersona se envuelven en una función
   anónima (en vez de pasarse directo) porque se definen más abajo en
   index.html — pasarlas directo acá las capturaría como `undefined`
   en el momento en que este script carga. Envueltas así, la búsqueda
   del nombre global ocurre recién al hacer click, cuando la página ya
   terminó de cargar por completo. Mismo motivo, en el fondo, por el
   que Spotify y Encargos necesitaron un archivo -personas.js aparte;
   acá alcanza con esto porque son solo dos referencias sueltas, no un
   bloque entero de integración.
   ═══════════════════════════════════════════════════════════════ */
Events.registerAll('prestado', {
  // Me deben
  cambiarTabPrestamos: cambiarTabPrestamos,
  abrirDeudor: abrirDeudor,
  alternarArchivados: _alternarArchivadosDeudas,
  abrirPerfilDeudor: _abrirPerfilDesdeDeudor,
  abrirPerfilDeudorActual: _abrirPerfilDesdeDeudorActual,
  volverDeudores: volverDeudores,
  eliminarDeudorActual: eliminarDeudorActual,
  editarDeudorActual: editarDeudorActual,
  eliminarMovimientoDeudor: eliminarMovimientoDeudor,
  abrirDetalleMovimiento: (el, evt) => abrirDetalleMovimiento(el, evt),
  abrirSheetNuevaPersona: _abrirSheetNuevaPersona,

  // Sheet "nuevo movimiento" (préstamo / abono / pago completo)
  abrirSheetNuevoPrestamo: _abrirSheetNuevoPrestamo,
  abrirSheetAbono: _abrirSheetAbono,
  abrirSheetPagoCompleto: _abrirSheetPagoCompleto,
  confirmarMovimientoGuard: _confirmarMovimientoConGuard,
  togglePrestSplit: _spotify_prest.toggle,
  prestAddSplitRow: _spotify_prest.addRow,
  toggleMisDeudasSplit: _spotify_misDeudasSplit.toggle,
  misDeudasAddSplitRow: _spotify_misDeudasSplit.addRow,
  movimientoDiferencialToggle: _diferencial_prestamoDiferencial.toggle,
  toggleAbonoSplit: _spotify_abonoDestino.toggle,
  abonoAddSplitRow: _spotify_abonoDestino.addRow,
  extAddParte: extAddParte,
  extDelParte: extDelParte,
  abonoEncargoCuentaSplitToggle: _spotify_abonoEncargoCuenta.toggle,
  abonoEncargoCuentaAgregarSplitRow: _spotify_abonoEncargoCuenta.addRow,

  // Préstamo con TC
  abrirSheetPrestamoTC: abrirSheetPrestamoTC,
  prestamoConTcDiferencialToggle: _diferencial_prestamoConTc.toggle,
  confirmarPrestamoTC: confirmarPrestamoTC,

  // Yo debo
  abrirSheetNuevaDeuda: _abrirSheetNuevaDeuda,
  volverMisDeudas: volverMisDeudas,
  eliminarMiDeuda: eliminarMiDeuda,
  abrirMiDeuda: abrirMiDeuda,
  abrirPerfilPersonaDeDeuda: (personaId) => abrirPerfilPersona(personaId),
  eliminarMovimientoMiDeuda: eliminarMovimientoMiDeuda,
  abrirMovimientoMiDeudaRecibido: _abrirMovimientoMiDeudaRecibido,
  abrirMovimientoMiDeudaPago: _abrirMovimientoMiDeudaPago,
  confirmarMovimientoMiDeuda: confirmarMovimientoMiDeuda,
});

/* Único listener que no es de click (Events solo despacha clicks): igual
   que antes, sigue como addEventListener directo — nunca fue un atributo
   inline, así que no aportaba nada al conteo de onclick pendientes ni a
   la CSP. Se preserva tal cual estaba en _initEventListeners.
   Se le agregó _onMovimientoMontoInput (antes un segundo listener aparte en
   index.html, sobre el mismo mov_monto) para no dejar dos addEventListener
   separados sobre el mismo campo. */
{
  const movimientoMonto = document.getElementById('mov_monto');
  if (movimientoMonto) movimientoMonto.addEventListener('input', () => {
    // Con "El valor era diferente" abierto, "dijiste" cambia con el monto: refresca el resumen
    // (que a su vez refresca el split si está abierto). Si no, solo el split.
    if (diffEstaAbierto('prestamoDif')) _diferencial_prestamoDiferencial.resumen();
    else if (_prestSplitMode) _updatePrestSplitResumen();
    _onMovimientoMontoInput();
  });
}

/* ═══════════════════════════════════════════════════════════════
   WIRING MIGRADO DESDE index.html (_initEventListeners) — resto de
   inputs/selects con oninput/onchange del sheet "Registrar
   movimiento" (préstamo/abono/pago completo, sección "Extra") y el
   preview del motor Diferencial de "Préstamo con TC" (instancia
   'prtc'). mov_fuente también es de este sheet, pese al nombre
   parecido a otros selectores _fuente ya migrados a Cuentas/Gastos.
   ═══════════════════════════════════════════════════════════════ */
[
  ['mov_desde_encargo', 'change', toggleDesdeEncargo],
  ['mov_enc_sel', 'change', onChangeMovimiento_encargo_sel],
  ['mov_enc_cuenta', 'change', onChangeMovimiento_encargo_cuenta],
  ['mov_tiene_extra', 'change', toggleExtraSection],
  ['mov_perdon', 'change', toggleMovimientoPerdon],
  ['md_perdon', 'change', toggleMisDeudasPerdon],
  ['md_tiene_extra', 'change', toggleMisDeudasExtra],
  ['md_monto', 'input', _updateMisDeudasSplitResumen],
  ['md_extra_monto', 'input', _updateMisDeudasSplitResumen],
  ['mov_extra_monto', 'input', extResumenPartes],
  ['prtc_dif_real', 'input', _diferencial_prestamoConTc.resumen],
  ['mov_dif_real', 'input', _diferencial_prestamoDiferencial.resumen],
].forEach(([elId, evt, fn]) => {
  const el = document.getElementById(elId);
  if (el) el.addEventListener(evt, fn);
});

export const movimientoFuente = document.getElementById('mov_fuente');
if (movimientoFuente) movimientoFuente.addEventListener('change', () => mostrarAlertaFuente('mov'));

/* ═══════════════════════════════════════════════════════════════
   INTEGRACIÓN CON EL SISTEMA DE PERSONAS

   Crear/vincular persona al agregar un deudor o una deuda, refrescar
   el detalle abierto cuando se edita desde el sheet global de
   Personas, navegación cruzada entre perfil y deudor/deuda, y el
   sheet "Editar mi deuda". Ver docs/prestado.md.

   Este archivo lee PERSONA_COLORES (personas.js) al parsear, así que carga después de personas.js y de navegacion.js (openSheet).
   ═══════════════════════════════════════════════════════════════ */

export function _irADeudor(deudorId) {
  document.getElementById('sheet-perfil-persona').classList.remove('open');
  setTimeout(() => { showScreen('prestamos'); abrirDeudor(deudorId); }, 180);
}

/* Si el detalle de un deudor (Préstamos > me deben) está abierto y se guarda desde el sheet unificado «Editar persona»,
   refrescar su encabezado (nombre/avatar) al instante. personas.js emite 'persona-editada' (js/core/ui.js). */
Ui.en('persona-editada', function(personaId) {
  const d = Deudas.lista('favor').find(x => x.id === deudorActualId);
  if (d && d.personaId === personaId) {
    const detalle = document.getElementById('deudorDetalle');
    if (detalle && detalle.classList.contains('panel-activo')) abrirDeudor(deudorActualId);
  }
}, { key: 'prestado-detalle-deudor' });


/* ── Abrir perfil desde una misDeuda ── */
export function _abrirPerfilDesdeMiDeuda(miDeudaId) {
  if (!miDeudaId) return;
  const d = Deudas.lista('contra').find(x => x.id === miDeudaId);
  if (!d) return;
  _inyectarPersonaSheets();
  abrirPerfilPersona(d.personaId);
}

export function _abrirPerfilDesdeMiDeudaActual() {
  _abrirPerfilDesdeMiDeuda(miDeudaActualId);
}

export function _irAMiDeuda(miDeudaId) {
  const perfEl = document.getElementById('sheet-perfil-persona');
  if (perfEl) perfEl.classList.remove('open');
  setTimeout(() => {
    showScreen('prestamos');
    cambiarTabPrestamos('yo-debo');
    setTimeout(() => abrirMiDeuda(miDeudaId), 60);
  }, 180);
}

/* ── Editar mi deuda ─────────────────────────────────────────────── */
window._miDeudaEditColor = null;

export function editarMiDeudaActual() {
  if (!miDeudaActualId) return;
  const d = Deudas.lista('contra').find(x => x.id === miDeudaActualId);
  if (!d) return;
  window._miDeudaEditColor = Personas.color(d.personaId);
  const inp = document.getElementById('md_edit_nombre');
  if (inp) inp.value = Personas.nombre(d.personaId);
  const inpTasa = document.getElementById('md_edit_tasa');
  if (inpTasa) inpTasa.value = d.tasaEA > 0 ? String(d.tasaEA).replace('.', ',') : '';
  _renderColorPicker('md_edit_colores', '_miDeudaEditColor');
  openSheet('editar-mi-deuda');
}

export function guardarEditarMiDeuda() {
  if (!miDeudaActualId) return;
  const d = Deudas.lista('contra').find(x => x.id === miDeudaActualId);
  if (!d) return;
  const nombre = (document.getElementById('md_edit_nombre').value || '').trim();
  if (!nombre) { toast('Ingresa el nombre', 'err'); return; }
  const nuevoColor = window._miDeudaEditColor || Personas.color(d.personaId);
  // Tasa E.A. opcional (P2): vacío = sin intereses conocidos. Entre 0 y 100 %.
  const tasaTxt = ((document.getElementById('md_edit_tasa') || {}).value || '').trim().replace(',', '.');
  const tasaEA = tasaTxt === '' ? null : Number(tasaTxt);
  if (tasaEA !== null && (!isFinite(tasaEA) || tasaEA < 0 || tasaEA > 100)) { toast('La tasa E.A. debe estar entre 0 y 100', 'err'); return; }
  // Nombre y color son de la persona (única fuente): se cambian ahí. Un nombre que ya tiene otra persona se rechaza antes de tocar nada.
  const _ed = Personas.editar(d.personaId, { nombre, color: nuevoColor });
  if (!_ed.ok) { toast(_ed.error === 'duplicado' ? 'Ya existe «' + _ed.persona.nombre + '». Si es otra persona, añade un apellido o apodo.' : 'No se pudo guardar el nombre', 'err', 4200); return; }
  if (tasaEA > 0) d.tasaEA = tasaEA; else delete d.tasaEA;
  save();
  refresh();
  abrirMiDeuda(miDeudaActualId);
  closeSheet('editar-mi-deuda');
  toast(nombre + ' actualizado', 'ok');
}

/* ═══════════════════════════════════════════════════════════════
   REGISTRO DE EVENTOS

   Reemplaza dos cosas:
   1. Los onclick="..." inline que llaman a estas funciones desde el
      HTML de Personas (perfil de persona, lista de "yo debo" en el
      perfil) — 2 sitios, convertidos a data-action en index.html.
   2. El hook `window.addEventListener('appDataLoaded', () => setTimeout(...))`
      que conectaba btn-editar-mi-deuda / btn-guardar-editar-mi-deuda
      con addEventListener + un flag `_mdHook` para no duplicar el
      listener. Ese patrón existía porque _initEventListeners() corre
      una sola vez y estos botones podían no estar en el DOM todavía
      en ese momento. Con Events (un único listener delegado en
      `document`, siempre activo) ese problema desaparece por
      completo: no importa cuándo aparezca el botón en el DOM, alcanza
      con que tenga el data-action correcto. Se puede borrar el hook
      entero, incluido el setTimeout de 300ms y el flag _mdHook.
   ═══════════════════════════════════════════════════════════════ */
Events.registerAll('prestado-personas', {
  irADeudor: _irADeudor,
  irAMiDeuda: _irAMiDeuda,
  abrirPerfilMiDeudaActual: _abrirPerfilDesdeMiDeudaActual,
  editarMiDeudaActual: editarMiDeudaActual,
  guardarEditarMiDeuda: guardarEditarMiDeuda,
});

/* ═══════════════════════════════════════════════════════════════
   INTEGRACIÓN "DEUDORES + PERSONAS"

   Mismo selector de persona (existente o nueva) en "Agregar persona"
   (Me deben) y "Nueva deuda" (Yo debo): cada uno con su título y sin
   ofrecer a quien ya está en esa lista. Necesita openSheet definido
   (navegacion.js). Ver prestado.md.
   ═══════════════════════════════════════════════════════════════ */


/* ── Me deben: "Agregar persona" abre directamente el selector ─── */
export function _onSelPersonaMeDeben(personaId) {
  const p = Personas.obtener(personaId);
  if (!p) return;
  // Antes se permitía a propósito que una misma persona tuviera varios
  // deudores separados (uno por cada préstamo). Ahora que existen los
  // grupos de préstamo (d.grupos[] — ver prestado.md §2.4), un préstamo
  // nuevo con alguien que ya está en la lista se maneja como un grupo
  // aparte DENTRO del mismo deudor, no como una persona duplicada en la
  // lista. Mismo patrón que _onSelPersonaYoDebo (lado "Yo debo").
  const existente = Deudas.lista('favor').find(d => d.personaId === personaId);
  if (existente) {
    toast(`${p.nombre} ya está en tu lista de "Me deben"`, 'info');
    showScreen('prestamos');
    cambiarTabPrestamos('me-deben');
    setTimeout(() => abrirDeudor(existente.id), 200);
    return;
  }
  const d = Deudas.agregar('favor', { id: uid(), personaId: p.id, movimientos: [] });
  save(); refresh();
  toast(`${p.nombre} agregado/a`, 'ok');
  showScreen('prestamos');
  cambiarTabPrestamos('me-deben');
  abrirDeudor(d.id);
}

/* ── Yo debo: "Nueva deuda" abre directamente el mismo selector ────
   Igual que Me deben: se elige (o crea) a la persona, queda la deuda
   vacía y se abre su detalle; el primer "Me prestó" se registra desde
   ahí (con Dividir, movimiento espejo, etc.). */
export function _onSelPersonaYoDebo(personaId) {
  const p = Personas.obtener(personaId);
  if (!p) return;
  // Red de seguridad: el selector ya no ofrece a quien tiene deuda (excluir), pero si llegara, se abre la existente.
  const existente = Deudas.porPersona('contra', personaId);
  if (existente) {
    toast(`Ya tienes una deuda registrada con ${p.nombre}`, 'info');
    showScreen('prestamos');
    cambiarTabPrestamos('yo-debo');
    setTimeout(() => abrirMiDeuda(existente.id), 200);
    return;
  }
  const d = Deudas.agregar('contra', { id: uid(), personaId: p.id, movimientos: [] });
  save(); refresh();
  toast(`${p.nombre} agregado/a`, 'ok');
  showScreen('prestamos');
  cambiarTabPrestamos('yo-debo');
  abrirMiDeuda(d.id);
}

/* «Nueva persona» (Me deben) y «Nueva deuda» (Yo debo) ya no son hojas: los botones abren directo el selector de personas
   (_abrirSheetNuevaPersona / _abrirSheetNuevaDeuda). Antes se parcheaba openSheet() para interceptar esos dos ids (M1/M3). */


/* ── Ciclo de vida de la UI (antes ramas dentro de showScreen, navegacion.js) ───────────────────────────── */
// Al salir de Préstamos se cierra el detalle abierto y se restaura la pestaña activa; al entrar se pinta la lista de esa pestaña.
Ui.pantalla('*', nombre => {
  if (nombre === 'prestamos') return;
  deudorActualId = null;
  miDeudaActualId = null;
  _mostrarPanelPrestamos(prestamosTabActiva === 'yo-debo' ? 'misDeudasView' : 'deudoresView');
}, { key: 'prestado-reset' });
Ui.pantalla('prestamos', () => {
  if (prestamosTabActiva === 'yo-debo') { renderMisDeudasList(); }
  else renderDeudoresList();
  if ((prestamosTabActiva !== 'yo-debo')) renderMisDeudasList(); // se deja pintada la otra lista: al cambiar de pestaña (PC) ya está al día
  _abrirPersonaPorDefectoPrestamos();
}, { key: 'prestado-render' });

// Préstamos tiene DOS listas (Me deben / Yo debo) y las dos viven en el DOM aunque una esté oculta: refresh() pinta las dos con la pantalla activa.
Refresh.registrar('prestamos-me-deben', renderDeudoresList, { pantalla: 'prestamos' });
Refresh.registrar('prestamos-yo-debo', renderMisDeudasList, { pantalla: 'prestamos' });

registrarDueno('prestamos', { eliminarMovimientoDeudor, eliminarMovimientoMiDeuda, cambiarTabPrestamos, renderMisDeudasList }); // movimientos.js los llama al borrar desde una cuenta o el feed

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ _spotify_prest, _diferencial_prestamoDiferencial, _optGanancia, _origenLibro, _enReversion, _UI_LISTA, _PANELES_PRESTAMOS, _consultaPcPrestamos, _spotify_abonoDestino, _extTipos, _spotify_misDeudasSplit, _diferencial_prestamoConTc, _spotify_abonoEncargoCuenta, movimientoFuente });
