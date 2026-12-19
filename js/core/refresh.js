// js/core/refresh.js
//
// Refresh: repintado de la app: Refresh.registrar/refresh(), el repintado de Inicio (_refreshNucleo, renderCuentasInicio) y saveAndRefresh.
// Parte del antiguo core-state.js (dividido por responsabilidad). Módulo ES. El orden de carga lo fija js/main.js y sale del grafo de imports: cada archivo carga después de los que importa.

import { vistaDisponible } from './rendimiento.js';
import { exponerGlobales, exponerVariables } from './puente.js';
import { asegurarEfectivo, subcuentasDeCuenta, colorCuenta, cuentasActivas, cuentasAhorro, esCuentaAhorro, esCuentaFija, saldoCuentas, fuenteDeCuenta } from './cuentas-fuentes.js';
import { S, fmt, fmtNoCents, hoy } from './estado.js';
import { seccionActiva } from './secciones.js';
import { Events } from './events.js';
import { renderIconoCustom } from './iconos-cuenta.js';
import { mesActual } from './ingresos.js';
import { calcPatrimonioDesglose, patrimonioFormulaTexto } from './patrimonio.js';
import { save } from './persistencia.js';
import { html, raw } from './html-tag.js';
import { Periodo } from './periodo.js';
import { calcC, calcCDT, getTasaCuenta } from './rendimiento.js';
import { Deudas } from './calc-helpers.js';
import { Ui } from './ui.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ refresh, _colorSeguro, renderCuentasInicio, renderGastoComparado, _refreshNucleo, saveAndRefresh });

export const Refresh = (() => {
  const partes = []; // { id, fn, pantallas, orden, n }
  let n = 0;
  const activa = nombre => { const el = typeof document !== 'undefined' && document.getElementById('screen-' + nombre); return !!(el && el.classList.contains('active')); };
  function registrar(id, fn, opts) {
    if (typeof id !== 'string' || !id || typeof fn !== 'function') throw new Error('Refresh.registrar(id, fn, opts): id (texto) y fn (función) son obligatorios');
    const o = opts || {};
    const pantallas = o.pantalla == null ? null : [].concat(o.pantalla);
    const i = partes.findIndex(p => p.id === id);
    const parte = { id, fn, pantallas, orden: o.orden == null ? 100 : o.orden, n: i >= 0 ? partes[i].n : n++ };
    if (i >= 0) partes[i] = parte; else partes.push(parte);
    partes.sort((a, b) => a.orden - b.orden || a.n - b.n);
  }
  function ejecutar() {
    partes.slice().forEach(p => {
      if (p.pantallas && !p.pantallas.some(activa)) return;
      try { p.fn(); } catch (e) { console.error('[Refresh:' + p.id + ']', e); }
    });
  }
  const quitar = id => { const i = partes.findIndex(p => p.id === id); if (i >= 0) partes.splice(i, 1); };
  const registrados = () => partes.map(p => ({ id: p.id, pantalla: p.pantallas, orden: p.orden }));
  return { registrar, ejecutar, quitar, registrados };
})();
if (typeof window !== 'undefined') window.Refresh = Refresh;

export function refresh(){
  // Con memoria de cálculos del historial durante el repintado (Periodo.conMemoria): cada indicador los pedía por su cuenta.
  Periodo.conMemoria(() => {
    asegurarEfectivo(); // Efectivo siempre existe; se guarda con el próximo save()
    _refreshNucleo();
    Refresh.ejecutar();
  });
}

/* Cuentas de Inicio (docs/guia-rediseno.md §8.3): una fila por cuenta activa, con un tope; si sobra solo una, se muestran todas. Se
   pinta desde S.cuentas. */
export function _colorSeguro(c){return /^#[0-9a-fA-F]{6}$/.test(String(c||''))?c:'var(--text2)';}
export const TOPE_CUENTAS_INICIO={celular:4,pc:5};
// Contexto de la tarjeta «Gastos del mes»: contra el mes anterior A LA MISMA FECHA. Sin mes anterior con qué comparar, el desglose.
export function renderGastoComparado(mes, fijos, variables){
  const el=document.getElementById('s-gcomp');
  if(!el)return;
  [['s-gfijos',fijos],['s-gvar',variables]].forEach(([id,valor])=>{const caja=document.getElementById(id);if(caja)caja.textContent=fmtNoCents(valor);});
  const anterior=Periodo.mesAnterior(mes);
  const antes=Periodo.gastoHastaDia(anterior, Number(hoy().slice(8,10)));
  if(!(antes>0)){ el.textContent='Fijos '+fmtNoCents(fijos)+' · variables '+fmtNoCents(variables); el.className='inicio-media-contexto inicio-sin-comparacion'; return; }
  const diferencia=fijos+variables-antes;
  const nombre=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][Number(anterior.slice(5,7))-1];
  el.textContent=Math.abs(diferencia)<1 ? 'Igual que a esta fecha en '+nombre : fmtNoCents(Math.abs(diferencia))+(diferencia<0?' menos':' más')+' que a esta fecha en '+nombre;
  el.className='inicio-media-contexto '+(diferencia<0?'inicio-media-ok-txt':diferencia>0?'inicio-media-aviso-txt':'');
}

export function renderCuentasInicio(){
  const el=document.getElementById('inicio-cuentas');
  if(!el)return;
  const activas=cuentasActivas();
  const soloEfectivo=activas.length>0&&activas.every(esCuentaFija);
  const esPc=typeof window.matchMedia==='function'&&window.matchMedia('(min-width: 900px)').matches;
  const tope=esPc?TOPE_CUENTAS_INICIO.pc:TOPE_CUENTAS_INICIO.celular;
  const saldoDe=c=>esCuentaAhorro(c)?subcuentasDeCuenta(c.id).reduce((a,x)=>a+calcC(x).val,calcC(vistaDisponible(c)).val):(c.saldo||0);
  const visibles=activas.length<=tope+1?activas:activas.slice(0,tope);
  const resto=activas.slice(visibles.length);
  const icono=c=>renderIconoCustom(c,40);
  const flecha=html`<svg aria-hidden="true" class="inicio-flecha" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>`;
  el.innerHTML=html`${visibles.map(c=>html`<button type="button" class="inicio-cuenta" ${raw(Events.attr('inicio:abrirCuenta',fuenteDeCuenta(c.id)))}>${icono(c)}<span class="inicio-cuenta-nombre">${c.nombre}</span><span class="inicio-cuenta-saldo">${fmtNoCents(saldoDe(c))}</span>${flecha}</button>`)}${resto.length?html`<button type="button" class="inicio-mas" ${raw(Events.attr('inicio:verCuentas'))}>Ver ${resto.length} cuentas más · ${fmtNoCents(resto.reduce((a,c)=>a+saldoDe(c),0))}</button>`:''}${soloEfectivo?html`<button type="button" class="btn btn-primary inicio-agregar-cuenta" ${raw(Events.attr('cuentas:abrirOnboarding'))}>Agregar cuenta</button>`:''}`;
}

export function _refreshNucleo(){
  // Evento 'refresh-datos': antes de calcular, los módulos normalizan sus datos (Tarjetas de crédito: campos nuevos, saldo inicial y deuda
  // recalculada desde sus movimientos; es idempotente).
  Ui.emitir('refresh-datos');
  Periodo.invalidarMemoria(); // los módulos acaban de normalizar datos: lo calculado antes de esto ya no vale
  // NOTA: ya NO se resta plata de encargos guardada en las cuentas con saldo — mismo criterio y misma razón que en
  // calcPatrimonioTotal().
  const cuentasSaldo=saldoCuentas({soloActivas:true});
  // FIX: totalPrestadoPendiente (prestado.js, grupo lazy) sin
  // guard — mismo patrón de fallback (0) que ya usa inicio.js línea ~253
  // (window.totalPrestadoPendiente?...:0) para el mismo caso.
  const prest=typeof Deudas!=='undefined'?Deudas.totalPendiente('favor'):0;
  // Resumen de la pantalla Préstamos (solo se ve en PC, css/pc.css): mismos totales que Inicio y el patrimonio.
  if(typeof Deudas!=='undefined'){
    const debo=Deudas.totalPendiente('contra'),neto=prest-debo,total=prest+debo;
    const personas=dir=>Deudas.lista(dir).filter(d=>Deudas.saldo(d)>0).length;
    const nFavor=personas('favor'),nContra=personas('contra');
    const poner=(id,texto)=>{const el=document.getElementById(id);if(el)el.textContent=texto;};
    // Cuántas personas tiene cada pestaña (solo se ve en PC, junto al nombre de la pestaña).
    poner('tab-me-deben-n',' · '+Deudas.lista('favor').length);
    poner('tab-yo-debo-n',' · '+Deudas.lista('contra').length);
    poner('p-resumen-me-deben',fmtNoCents(prest));
    poner('p-resumen-yo-debo',fmtNoCents(debo));
    poner('p-resumen-neto',fmtNoCents(neto));
    poner('p-resumen-me-deben-sub',nFavor?nFavor+(nFavor===1?' persona':' personas'):'Nadie te debe');
    poner('p-resumen-yo-debo-sub',nContra?nContra+(nContra===1?' persona':' personas'):'No debes nada');
    poner('p-resumen-neto-etiqueta',neto>0?'Neto a favor':neto<0?'Neto en contra':'Neto');
    poner('p-resumen-neto-sub',total>0?'Me deben − yo debo':'Sin préstamos registrados');
    const pFavor=total>0?Math.round(prest/total*100):0;
    poner('p-texto-favor',total>0?pFavor+' % a favor':'');
    poner('p-texto-contra',total>0?(100-pFavor)+' % en contra':'');
    const barra=document.getElementById('p-resumen-barra');
    if(barra){barra.classList.toggle('prestamos-proporcion-vacia',total<=0);
      const bf=document.getElementById('p-barra-favor'),bc=document.getElementById('p-barra-contra');
      if(bf)bf.style.flexGrow=prest>0?prest:0; if(bc)bc.style.flexGrow=debo>0?debo:0;}
  }
  // CDTs value comes from calcCDT nested in subcuentas
  const cdts=(S.subcuentas||[]).reduce((a,c)=>a+(c.cdts||[]).reduce((b,cdt)=>b+calcCDT(cdt).val,0),0);
  const subcuentasLibres=(S.subcuentas||[]).reduce((a,c)=>a+calcC(c).val,0);
  const disp=subcuentasLibres+cuentasSaldo;
  // Expuesto para que inicio.js (Neto de TC) reste la deuda de TC de este
  // MISMO número en vez de recalcular "disponible" por su cuenta — evita
  // que ambos cálculos se desalineen (ver changelog/inicio.md, 2026-09-20).
  window._dispActualHoy = disp;
  const mes=mesActual();
  // Gasto del mes: definición única en periodo.js (gastos fijos pagados con su monto pagado +
  // gastos variables reales, sin pagos de gasto fijo/TC/alcancía/extras de préstamo).
  const _gastosMesHoy=Periodo.gastosDelMes(mes);
  const gastoFijoTotal=_gastosMesHoy.gastoFijoTotal;
  const gastoVariableMes=_gastosMesHoy.gastoVariableTotal;


  // El patrimonio del hero NO se arma aquí: sale de calcPatrimonioDesglose() (arriba, junto a calcPatrimonioTotal), la misma
  // cuenta que usan el historial, la gráfica de Análisis, la Proyección y Salud. Así el hero no puede desalinearse de ellos
  // (antes tenía su propia fórmula y no restaba «Yo debo»). `visible` = sin Alcancía, que se oculta para mantener la sorpresa.
  const _pat=calcPatrimonioDesglose();
  const _alcanciaSaldo=_pat.alcancia;
  const _patrimonioVisible=_pat.visible;
  // Red de seguridad: fmt()/fmtNoCents() hacen `n||0`, así que un
  // NaN acá se mostraría como "$0" silencioso, indistinguible de un patrimonio
  // real en cero — exactamente lo que pasó con el bug de fecha sin padear en
  // un CDT (ver _fechaSafe() más arriba). Esto no arregla la causa, pero deja
  // rastro en consola para no perder otra sesión entera diagnosticando a ciegas.
  if(isNaN(_patrimonioVisible)){
    console.error('[refresh] _patrimonioVisible dio NaN — revisar fechas corruptas u otra fuente de NaN en cajitas/CDTs/deudores/tarjetas', _pat);
  }
  const _heroFormula=document.getElementById('hero-formula');
  if(_heroFormula)_heroFormula.textContent=patrimonioFormulaTexto(_pat);
  document.getElementById('heroTotal').textContent=fmt(_patrimonioVisible);
  // Color y mensaje del hero según la situación real (negativo, liquidez negativa…): Inicio (js/modules/inicio.js) se suscribe a 'hero-estado'.
  Ui.emitir('hero-estado',_pat);
  // Indicador de alcancía en el hero — ícono chico junto al label, no un
  // bloque aparte (docs/auditoria-tecnica.md, "Reservar espacio para
  // #hero-alcancia-indicator (CLS)"): al vivir en la misma línea/alto que el
  // label, alternar su visibility no reserva ni desplaza nada — cero CLS sin
  // el hueco vacío permanente que tenía la versión anterior (bloque con
  // padding/borde debajo, ver historial de este archivo).
  const _heroAlcanciaBadge = document.getElementById('hero-alcancia-badge');
  const _heroLabel    = document.getElementById('hero-patrimonio-label');
  if(_heroAlcanciaBadge){
    if(_alcanciaSaldo > 0 && seccionActiva('alcancia')){
      _heroAlcanciaBadge.style.visibility = 'visible';
      if(_heroLabel) _heroLabel.textContent = 'Patrimonio visible';
    } else {
      _heroAlcanciaBadge.style.visibility = 'hidden';
      if(_heroLabel) _heroLabel.textContent = 'Patrimonio total';
    }
  }
  document.getElementById('s-disp').textContent=fmtNoCents(disp);
  renderCuentasInicio();
  document.getElementById('s-prest').textContent=fmtNoCents(prest);
  document.getElementById('s-cdt').textContent=fmtNoCents(cdts);
  const _cdtTile=document.getElementById('s-cdt-tile');if(_cdtTile)_cdtTile.style.display=(S.subcuentas||[]).some(c=>(c.cdts||[]).length)?'':'none';
  document.getElementById('s-gtotal').textContent=fmtNoCents(gastoFijoTotal+gastoVariableMes);
  renderGastoComparado(mes,gastoFijoTotal,gastoVariableMes);
  // Mismos tres números en el resumen de la pantalla Gastos (solo se ve en PC, css/pc.css).
  [['g-resumen-total',gastoFijoTotal+gastoVariableMes],['g-resumen-variables',gastoVariableMes],['g-resumen-fijos',gastoFijoTotal]].forEach(([id,v])=>{const el=document.getElementById(id);if(el)el.textContent=fmtNoCents(v);});
  // El total de la cuenta de ahorro abierta y sus intereses de hoy los pinta su pantalla (nu.js, renderDetalleAhorro).

  // Las pantallas lazy (Cuentas, Nu, Préstamos, Mesada, Spotify, Tarjetas) se repintan solas: cada módulo se registra con
  // Refresh.registrar cuando carga, y solo corre mientras su pantalla está activa. Gastos e Inicio hacen lo mismo.
}


/* ---- ANÁLISIS FINANCIERO: migrado a js/modules/analisis.js (renderAnalisis, Ingresos Fijos, Presupuestos).
   calcPatrimonioTotal()/snapshotPatrimonio() se quedan acá — son núcleo, los llama save() en cada guardado. ---- */

// Nu: cajitas, metas de ahorro y CDTs (UI) migrados a js/modules/subcuentas.js.

/* ---- GASTOS VARIABLES ---- */
// (bloque completo: switchGastoTab, renderMesFiltros, setMesFiltro,
// renderGastosVar, addGastoVar, deleteGastoVar, más abrirNuevoGastoVar/
// abrirNuevoGastoFijo) migrado a js/modules/gastos.js — ver docs/gastos.md.

/* ---- INGRESOS FIJOS: migrado a js/modules/analisis.js ---- */
/* ---- GASTOS FIJOS ---- */
// (bloque completo: renderGastosFijos, addGastoFijo, deleteGastoFijo,
// abrirPagarGastoFijo, pgfActualizarSaldo, confirmarPagarGastoFijo)
// migrado a js/modules/gastos.js — ver docs/gastos.md.

// Módulo Préstamos (Me deben / Yo debo / Préstamo con TC) migrado a
// js/modules/prestado.js — ver docs/prestado.md (la integración con Personas vive dentro
// de ese mismo módulo). El <script src> real está más abajo, junto a mesada.js/spotify.js:
// depende de crearSplitWidget() y diffRegistrarInstancia().

/* ---- MOTOR GENÉRICO "SPLIT DE FUENTES": migrado a js/core/split.js (crearSplitWidget,
   splitToggle, splitAgregarRow, splitGetData, splitPreview). Se carga junto con
   js/core/diferencial.js, antes de todos los módulos que dependen de él
   (mesada.js, encargos.js, prestado.js). Ver ese archivo para el detalle de
   qué se migró exactamente. ---- */

// Instancia 'abonoEncCuenta' del motor de split (dividir el abono entre
// varias cuentas de un mismo encargo) migrada a js/modules/prestado.js —
// ver docs/prestado.md. El motor genérico (crearSplitWidget/splitToggle/
// splitAgregarRow/splitGetData/splitPreview) sigue acá, compartido con
// Mesada y Encargos.

// Módulo Spotify migrado a js/modules/spotify.js — ver docs/spotify.md.
// Carga temprana (acá mismo, no más abajo): un par de wirings de botones de
// otros módulos referencian addSpotify/guardarEditarSpotify de forma
// inmediata (no diferida) más adelante en este archivo, y necesitan que ya
// existan. La integración con Personas vive dentro de
// spotify.js (fusionada el 2026-08-03).

// Módulo Mesada migrado a js/modules/mesada.js — ver docs/mesada.md.
// Carga acá y no más arriba (donde vivía antes) porque depende de
// crearSplitWidget(), definido justo arriba en este mismo bloque —
// mismo criterio que Spotify: cargar donde la dependencia más
// exigente ya esté satisfecha.

// Guarda y repinta: lo que casi todo handler de escritura termina llamando.
export function saveAndRefresh() {
  save();
  refresh();
}

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ Refresh, TOPE_CUENTAS_INICIO });
