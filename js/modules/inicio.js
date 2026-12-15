/* ================================================================
   MÓDULO: INICIO (Dashboard) — js/modules/inicio.js
   ================================================================
   Migrado desde index.html — ver auditoria-tecnica.md #3.

   Contiene todo lo que renderiza/afecta específicamente la pantalla
   #screen-inicio: la sección "Necesita atención", el indicador de
   salud financiera y la proyección financiera, más el aviso de
   "Gastos altos" en el hero.

   Qué NO vive acá (a propósito):
   - refresh(): es el orquestador central compartido por las 13
     pantallas (actualiza cuentas, gastos, deudores, mesada, spotify,
     etc. además de Inicio) — moverlo rompería el patrón ya usado en
     TC/Cuentas de dejar en index.html lo que es realmente compartido.
   - El hook _renderMejoras()/_hookRefreshMejoras() que llama a
     renderHealthScore()/renderProyeccion(): sigue en index.html
     porque ese mismo hook también dispara renderPresupuestos()
     (módulo de Análisis, no de Inicio) — es infraestructura
     compartida entre dos módulos, no algo que se pueda partir sin
     tocar Análisis, que está fuera del alcance de esta sesión.

   Requiere estar cargado DESPUÉS de: mesada.js, spotify.js,
   prestado.js, tarjetas-credito.js, cuentas.js (usa spotifyNombreDe,
   getMesadaData, tcCupoUsadoPct, etc. definidos ahí) y después de
   js/core/events.js.

   Nota (2026-08-02): las llamadas a getDeudorSaldo, getMesadaData,
   _getCuotaAnio, tcCupoUsadoPct, spotifyPersonaPagadaVigente y spotifyNombreDe
   ahora tienen guard typeof === 'function' — mismo patrón que ya usaba
   calcPatrimonioTotal/totalPrestadoPendiente/calcC/calcCDT en este
   mismo archivo. No cambia el comportamiento actual (todo sigue
   cargando de entrada); habilita que mesada/spotify/prestado/
   tarjetas-credito puedan volverse lazy sin romper el dashboard.
   Ver auditoria-tecnica.md #4.
   ================================================================ */

import { exponerGlobales, exponerVariables } from '../core/puente.js';
import { UMBRALES } from '../core/umbrales.js';
import { Salud } from '../core/salud.js';
import { Reglas } from '../core/reglas.js';
import { Dinero, S, escHtml, fmt, fmtNoCents, hoy } from '../core/estado.js';
import { _fechaSafe } from '../core/dialogos.js';
import { Fecha } from '../core/fecha.js';
import { mesActual } from '../core/ingresos.js';
import { calcDeudaTcPropia, calcDeudaTcPropiaDeTarjeta, calcLiquidez, calcPatrimonioDesglose, calcPatrimonioVisible } from '../core/patrimonio.js';
import { Periodo } from '../core/periodo.js';
import { ingresoFijoEstadoMes } from '../core/cobros.js';
import { Deudas, _mesNombreDeKey, getDeudorSaldo, getMesadaData, saldosNegativosEnEstado, tcCupoUsadoPct } from '../core/calc-helpers.js';
import { Personas } from '../core/personas-core.js';
import { ahorroTotalGeneral, calcCDT } from '../core/nu-calc.js';
import { Ui } from '../core/ui.js';
import { html, raw } from '../core/html-tag.js';
import { SIN_DATO, emptyInline, emptyState } from '../core/utilidades-ui.js';
import { Events } from '../core/events.js';
import { cuentasAhorro, fuenteDeCuenta, saldoCuentas } from '../core/cuentas-fuentes.js';
import { Refresh } from '../core/refresh.js';
import { showScreen } from '../core/navegacion.js';
import { Loader } from '../core/lazy-loader.js';
import { Duenos } from '../core/movimientos.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ _diasDeUso, _situacion, calcSinBase, _ctxReglas, _fechaCorta, _eventosCaja, calcCalendarioCaja, renderAttencion, _pintarAtencion, _cerrarAtencion, _mesesCubiertos, _nivelRunway, _fmtMeses, calcImpactoCompra, calcHealthScore, renderHealthScore, _deudasPropias, calcEstadoHero, renderHeroEstado, calcEstadoSituacion, _ritmosPorTercio, _nombreTramo, renderProyeccion, _checkGastoAlto, _renderDispNetoTC, _irADestino });

/* ---- DASHBOARD ATENCIÓN ---- */
// Migrado a html`` (js/core/html-tag.js, ver auditoria-tecnica.md "Auditoría
// exhaustiva de .innerHTML" — nota 2026-08-25, cierre de la discrepancia
// abierta desde el 2026-07-22, cuando este módulo había quedado listado como
// "migrado" sin serlo realmente). `texto` ahora se arma con html`` en cada
// `items.push(...)`: el resultado es un fragmento ya-seguro (misma propiedad
// de "anidamiento sin doble escapado" validada con el piloto de
// abrirPresupuestos()/renderPresupuestos() en analisis.js), así que el
// render final (más abajo) puede interpolar `it.texto` sin volver a escapar
// ni perder el escapado ya aplicado acá. d.nombre, tc.nombre, Personas.nombre(p.personaId),
// c.nombre, enc.nombre y p.desc son los seis campos de texto libre reales de
// esta función — pNombre y _mesNombreDeKey(k) son vocabulario fijo/fechas
// calculadas, sin riesgo, pero quedan igual bajo el escapado por defecto de
// html`` sin que eso cambie cómo se ven (dígitos y texto fijo no tienen
// caracteres especiales de HTML).
// Las REGLAS de «Necesita atención» (qué avisar y con qué texto) viven en js/core/reglas.js y las comparte el push (scripts/notificaciones).
// Aquí solo se arman los HECHOS que las reglas necesitan (`_ctxReglas`) y se pinta el resultado.
// Situación: las métricas que leen Salud (pilares, estado) y las reglas de situación — una sola vez por render, con las definiciones
// únicas de la app (calcLiquidez, Periodo, calcPatrimonioVisible).
// Días desde el primer punto del historial de patrimonio (la primera vez que se guardó algo); null si aún no hay. Sirve para saber si un
// «mes completo» de referencia fue en realidad tres días de uso (ver Salud.tieneBase).
export function _diasDeUso(){
  const t=(S.patrimonioHistorial||[]).map(p=>p&&p.fecha?_fechaSafe(p.fecha).getTime():NaN).filter(isFinite);
  if(!t.length) return null;
  const d=Fecha.diasEntre(Fecha.iso(new Date(Math.min(...t))),hoy());
  return isFinite(d)?Math.max(0,d):null;
}
export function _situacion(){
  const mes=mesActual();
  const U=UMBRALES.salud;
  const liquidez=calcLiquidez();
  const gP=Periodo.gastoPromedioPrevio(mes,U.mesesReferencia), iP=Periodo.ingresoPromedioPrevio(mes,U.mesesReferencia);
  const gastoTipico=gP.promedio;
  const ingresoTipico=iP.promedio;
  const ingresosMes=Periodo.ingresosDelMes(mes).total;
  const ingresoRef=Math.max(ingresosMes,ingresoTipico);
  const racha=Periodo.rachaDeficit(mes,6);
  const balances=[];
  for(let i=1;i<=UMBRALES.salud.pilares.flujo.meses;i++){
    const b=Periodo.balanceDelMes(Periodo.mesDesplazado(mes,-i));
    if(Periodo.balanceEvaluable(b)) balances.push(b.balanceRecurrente); // un mes sin movimiento, o con gastos y sin ingresos anotados, no es superávit ni déficit
  }
  const patrimonio=calcPatrimonioVisible();
  const m={
    patrimonio, liquidezNeta:liquidez.neta, activosLiquidos:liquidez.libre+liquidez.cdtsVencidos,
    tcPropia:liquidez.tcPropia, deudaPropia:liquidez.tcPropia+liquidez.yoDebo, meDeben:liquidez.meDeben,
    ingresoTipico, ingresoRef, gastoTipico, mesesCubiertos:_mesesCubiertos(liquidez.neta,gastoTipico),
    racha, balances, deficitMesActual:ingresoRef>0&&Periodo.gastosDelMes(mes).total>ingresoRef,
    tendencia:Salud.tendenciaPatrimonio(S.patrimonioHistorial,hoy()),
    patrimonioCayendo:Salud.mesesCayendo(S.patrimonioCierres,mes,{gastoTipico}),
    mesesReferencia:Math.max(gP.meses,iP.meses), diasDeUso:_diasDeUso(),
    sinDatos:patrimonio===0&&liquidez.libre===0&&liquidez.cdts===0&&liquidez.tcPropia===0&&liquidez.yoDebo===0&&liquidez.meDeben===0&&liquidez.ajeno===0&&Periodo.gastosDelMes(mes).total===0,
  };
  // Sin base (usuario nuevo): no hay con qué evaluar ahorro, flujo ni tendencia. La falta de registros no es una situación negativa.
  m.sinBase=!Salud.tieneBase(m);
  return m;
}
// ¿Estamos sin base para evaluar? Lo leen Análisis y el aviso del hero para no dar por «déficit» lo que es solo falta de historial.
export function calcSinBase(){ return _situacion().sinBase; }

// El contexto de las reglas del canal 'atencion'. `api`: lo que solo la app sabe calcular. Cada función se omite si su módulo (lazy) aún no
// cargó, y la regla correspondiente simplemente no dice nada (mismo criterio de antes con los `typeof … === 'function'`).
export function _ctxReglas(){
  const hoyStr=hoy(), mes=mesActual();
  const api={
    gastosFijosProgramados:()=>[...Periodo.gastosFijosProgramados(mes,hoyStr),...Periodo.gastosFijosProgramados(Periodo.mesDesplazado(mes,1),hoyStr)],
    gastosFijosSinDia:()=>Periodo.gastosFijosSinDia(mes),
    calendarioCaja:calcCalendarioCaja,
    saldosNegativos:()=>saldosNegativosEnEstado(S),
  };
  {
    api.ingresosFijosAtrasados=()=>{
      const out=[];
      (S.ingresosFijos||[]).forEach(ingreso=>{
        const f=Periodo.diaDelMes(ingreso.dia,mes,hoyStr);
        if(!f||f.dias>=0)return;
        const est=ingresoFijoEstadoMes(ingreso,mes);
        if(!est.esperado||est.cobrado>0)return;
        out.push({nombre:ingreso.nombre||'Un ingreso fijo',dia:f.dia,monto:ingreso.monto||0});
      });
      return out;
    };
  }
  {
    api.deudas=tipo=>Deudas.lista(tipo).map(d=>({nombre:Personas.nombre(d.personaId),saldo:getDeudorSaldo(d)}));
  }
  if((S.modulos&&S.modulos.mesada)){
    api.mesadaPendientes=()=>{
      const out=[];
      ['papa','mama'].forEach(parent=>{
        const data=getMesadaData(parent);
        Object.keys(data).forEach(k=>{ const info=data[k]; if(info&&info.pendiente>0) out.push({quien:parent==='papa'?'Papá':'Mamá',mes:_mesNombreDeKey(k),pendiente:info.pendiente}); });
      });
      return out;
    };
  }
  api.tcCupoUsadoPct=tcCupoUsadoPct;
  return { hoy:hoyStr, mes, S, fmt, umbrales:UMBRALES, situacion:_situacion(), api };
}

// «5 de nov» para un 'YYYY-MM-DD' (una sola definición: Reglas.fechaCorta).
export function _fechaCorta(f){ return Reglas.fechaCorta(f); }

// Eventos de caja CONOCIDOS de antemano, para Periodo.saldoProyectado (el calendario de caja):
//   · sale: cada gasto fijo con día que aún no se paga (el vencido sin pagar se cuenta hoy: es lo primero que saldrá);
//   · entra: cada ingreso fijo con día esperado que aún no llegó y cuyo día NO ha pasado (uno atrasado no se da por hecho: igual que
//     «lo que te deben» no cuenta hasta que llega) y cada CDT que vence dentro del horizonte (desde el día siguiente al vencimiento ya
//     es plata libre, ver cdtVencido).
// Mira el mes actual y el siguiente (el día 30, el arriendo del día 1 ya está a un paso). No hay evento de tarjeta ni de deudas: la
// liquidez neta (calcLiquidez) ya viene descontando lo que debes, pagarlo no la cambia.
export function _eventosCaja(hoyStr, dias){
  const ev=[];
  const mes=mesActual();
  [mes,Periodo.mesDesplazado(mes,1)].forEach(m=>{
    Periodo.gastosFijosProgramados(m,hoyStr).forEach(g=>ev.push({fecha:g.dias<0?hoyStr:g.fecha,monto:-g.monto,tipo:'gasto',texto:g.nombre}));
    (S.ingresosFijos||[]).forEach(ingreso=>{
      const f=Periodo.diaDelMes(ingreso.dia,m,hoyStr);
      if(!f||f.dias<0||typeof ingresoFijoEstadoMes!=='function')return;
      const est=ingresoFijoEstadoMes(ingreso,m);
      if(!est.esperado||est.cobrado>0)return;
      ev.push({fecha:f.fecha,monto:ingreso.monto||0,tipo:'ingreso',texto:ingreso.nombre||'Ingreso fijo'});
    });
  });
  (S.cajitas||[]).forEach(c=>(c.cdts||[]).forEach(cdt=>{
    const v=cdt&&cdt.vence?_fechaSafe(cdt.vence):null;
    if(!v||isNaN(v))return;
    const fecha=Fecha.sumarDias(cdt.vence,1);
    if(fecha>hoyStr)ev.push({fecha,monto:calcCDT(cdt).val,tipo:'cdt',texto:'CDT de '+(c.nombre||'una cajita')});
  }));
  return ev;
}

// Calendario de caja desde hoy: { saldoProyectado… } con lo ya programado en el horizonte (UMBRALES.caja.horizonteDias).
export function calcCalendarioCaja(){
  const H=UMBRALES.caja.horizonteDias;
  const hoyStr=hoy();
  return Periodo.saldoProyectado(calcLiquidez().neta,_eventosCaja(hoyStr,H),hoyStr,H);
}

/* «Necesita atención»: la pinta _pintarAtencion() y luego avisa con el evento 'atencion' (js/core/ui.js) para que otros módulos
   (Plata comprometida) agreguen sus propias alertas sin envolver esta función. Un fallo en la base no corta a los ganchos. */
export function renderAttencion(){
  try { _pintarAtencion(); } catch (e) { console.error('[renderAttencion]', e); }
  Ui.emitir('atencion');
  _cerrarAtencion();
}
// Contador y tope (docs/guia-rediseno.md §8.2), cuando ya están todos los avisos (los de la app y los que agregan otros módulos).
export const TOPE_AVISOS = { celular: 3, pc: 4 };
export function _cerrarAtencion(){
  const sec = document.getElementById('s-attn-section'), list = document.getElementById('s-attn-list');
  if(!sec || !list || !list.children) return;
  const filas = [...list.children].filter(f => !f.classList.contains('inicio-mas'));
  const esPc = typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 900px)').matches;
  const tope = esPc ? TOPE_AVISOS.pc : TOPE_AVISOS.celular;
  const recorta = filas.length > tope + 1; // si sobra solo uno, se muestran todos
  filas.forEach((f, i) => f.classList.toggle('inicio-attn-extra', recorta && i >= tope));
  list.querySelectorAll('.inicio-mas').forEach(b => b.remove());
  if(recorta){
    const boton = document.createElement('button');
    boton.type = 'button'; boton.className = 'inicio-mas';
    const pintar = () => { boton.textContent = list.classList.contains('todos') ? 'Ver menos' : 'Ver ' + (filas.length - tope) + ' más'; };
    boton.onclick = () => { list.classList.toggle('todos'); pintar(); };
    pintar(); list.appendChild(boton);
  }
  const contador = sec.querySelector && sec.querySelector('.inicio-attn-badge');
  if(contador){
    contador.textContent = String(filas.length);
    const rojo = filas.some(f => f.classList.contains('inicio-attn-rojo'));
    contador.classList.toggle('inicio-attn-badge-red', rojo);
    contador.classList.toggle('inicio-attn-badge-amber', !rojo);
  }
}
export function _pintarAtencion(){
  // Las reglas devuelven TEXTO PLANO; html`` lo escapa (nombres de personas, tarjetas, encargos… son texto libre del usuario).
  // Rojo antes que ámbar; dentro de cada gravedad se conserva el orden de registro de las reglas (Array.prototype.sort es estable).
  const items=Reglas.evaluar('atencion',_ctxReglas()).map(it=>({tipo:it.tipo,texto:html`${it.texto}`})).sort((a,b)=>(a.tipo==='red'?0:1)-(b.tipo==='red'?0:1));
  const sec=document.getElementById('s-attn-section');
  const list=document.getElementById('s-attn-list');
  if(!items.length){sec.style.display='none';return;}
  sec.style.display='';

  // Toggle colapsable con detección de items nuevos
  const hasRed = items.some(i=>i.tipo==='red');
  const titleEl = sec.querySelector('.sec-title');
  if(titleEl) {
    // Fingerprint = string con los textos de todos los items actuales
    const fingerprint = items.map(i=>i.texto).sort().join('|');
    const lastFingerprint = localStorage.getItem('attn-fingerprint');
    const storedOpen = localStorage.getItem('attn-open');
    // `items` depende de Préstamos/Spotify/Tarjetas/Mesada (getDeudorSaldo,
    // getMesadaData, etc. más abajo, todos con guard typeof), que son módulos
    // lazy (lazy-loader.js). renderAttencion() corre en cada refresh(), y hay
    // refresh() tempranos (antes de que esos módulos terminen de cargar) donde
    // `items` viene incompleto. Si se comparara ese fingerprint parcial contra
    // el completo de la sesión anterior, `hayNuevos` daría true por la carga
    // en sí (no porque haya algo realmente nuevo) y reabriría la sección
    // aunque la hubieras dejado cerrada. Por eso solo se compara/guarda una
    // vez que `window._appFullyLoaded` es true (lazy-loader.js la pone en
    // true recién cuando ensureAll() termina y dispara su refresh() final,
    // con todos los módulos ya cargados). Si Loader no existe (entorno sin
    // lazy-loading), se trata como ya cargado.
    const appLoaded = typeof window._appFullyLoaded === 'undefined' ? true : window._appFullyLoaded;
    // Abrir automáticamente solo si los items cambiaron desde la última vez que se vieron.
    // Se usa localStorage (no sessionStorage) para que esta comparación sobreviva a cerrar
    // el navegador del todo: si no, al no haber lastFingerprint en una sesión nueva,
    // hayNuevos daba siempre true y abría la sección aunque no hubiera nada nuevo.
    const hayNuevos = appLoaded && fingerprint !== lastFingerprint;
    const isOpen = hayNuevos ? true : (storedOpen === '1');
    // Si había items nuevos y ahora abrimos, guardar el fingerprint como "visto"
    if(appLoaded && hayNuevos){ try{ localStorage.setItem('attn-fingerprint', fingerprint); }catch(_){} }
    titleEl.innerHTML = `<span class="inicio-attn-nombre">Necesita atención <span class="inicio-attn-badge ${hasRed?'inicio-attn-badge-red':'inicio-attn-badge-amber'}">${items.length}</span></span><svg aria-hidden="true" class="inicio-attn-flecha" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>`;
    // NOTA: renderAttencion() corre en cada refresh() y titleEl es el MISMO
    // nodo del DOM entre renders (solo se le pisa el innerHTML, no se
    // recrea) — por eso hay que sacar el listener anterior antes de agregar
    // uno nuevo. Antes se hacía addEventListener sin guardar referencia
    // para sacarlo: se iban acumulando uno por cada refresh(), y con un
    // número par acumulado, un click disparaba todos y se cancelaban entre
    // sí (abre-cierra-abre-cierra), sin efecto visible — bug real, detectado
    // en producción, no relacionado con la extracción de navegacion.js.
    // No alcanza con guardar el handler una sola vez (ej. patrón
    // sheet._personaHook de otros módulos): `items` es una variable local
    // de este renderAttencion(), y el handler la usa en el badge al hacer
    // toggle — si el handler quedara fijo del primer render, mostraría
    // el `items.length` de ESE momento para siempre, no el actual.
    if(titleEl._attnClickHandler) titleEl.removeEventListener('click', titleEl._attnClickHandler);
    titleEl._attnClickHandler = () => {
      const nowOpen = list.style.display === 'none';
      list.style.display = nowOpen ? '' : 'none';
      try{ localStorage.setItem('attn-open', nowOpen ? '1' : '0'); }catch(_){}
      sec.classList.toggle('plegada', !nowOpen);
    };
    titleEl.addEventListener('click', titleEl._attnClickHandler);
    // El userSelect:none/touchAction:manipulation de arriba no alcanza en algunos
    // navegadores Android (Brave/Chrome) para bloquear el "doble tap = seleccionar
    // palabra". Mismo patrón que ya usa renderProyeccion() (header/cards 3m-6m-12m):
    // preventDefault() en touchend evita que el navegador dispare la selección nativa.
    if(titleEl._attnTouchHandler) titleEl.removeEventListener('touchend', titleEl._attnTouchHandler);
    titleEl._attnTouchHandler = (e) => { e.preventDefault(); titleEl._attnClickHandler(); };
    titleEl.addEventListener('touchend', titleEl._attnTouchHandler, {passive:false});
    list.style.display = isOpen ? '' : 'none';
    if(sec.classList) sec.classList.toggle('plegada', !isOpen);
    try{ localStorage.setItem('attn-open', isOpen ? '1' : '0'); }catch(_){}
  }

  // it.texto ya es un fragmento html`` seguro (armado más arriba, en cada
  // items.push) — se interpola tal cual, sin volver a pasar por escapado
  // (misma propiedad de anidamiento que abrirPresupuestos()/renderPresupuestos()
  // en analisis.js). raw(it.tipo) porque tipo es vocabulario fijo del propio
  // código ('red'/'amber'), nunca texto del usuario.
  const icono=rojo=>raw(`<span class="inicio-attn-icono" aria-hidden="true"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${rojo?'<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>':'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>'}</svg></span>`);
  list.innerHTML=html`${items.map(it=>html`<div class="inicio-attn-item ${raw(it.tipo==='red'?'inicio-attn-rojo':'inicio-attn-ambar')}">${icono(it.tipo==='red')}<div class="inicio-attn-texto">${it.texto}</div></div>`)}`;
}

/* ====================================================
   INDICADOR DE SALUD FINANCIERA
==================================================== */
/* ----------------------------------------------------------------
   Reglas compartidas por Salud y «Necesita atención» (una sola definición: antes cada una habría tenido su copia y habrían derivado)
   ---------------------------------------------------------------- */
// «Runway»: cuántos meses de gasto típico cubre tu liquidez, sin contar ingresos. null si aún no hay gasto típico; 0 si la liquidez no
// es positiva.
// (la definición vive en js/core/reglas.js: la comparten Salud, Atención y el push; aquí quedan los nombres que ya usaba el resto del módulo)
export function _mesesCubiertos(liquidoReal, gastoRef){ return Reglas.mesesCubiertos(liquidoReal, gastoRef); }
// Nivel del runway según UMBRALES.runway: 'critico' | 'atencion' | 'ok'.
export function _nivelRunway(meses){ return Reglas.nivelRunway(meses, UMBRALES); }
// «3,4 meses» / «1 mes» / «menos de 1 mes» / «más de 24 meses».
export function _fmtMeses(meses){ return Reglas.fmtMeses(meses); }
// Texto del runway («Cubres 3,4 meses de gastos»).

// Impacto de un gasto grande ANTES de hacerlo: qué parte de tu plata disponible es y cuántos meses de gastos cubrirías después.
// `grande` = sugerencia de marcarlo como compra grande (UMBRALES.compraGrande). Pagar con tarjeta pesa igual: la deuda propia resta de
// la liquidez neta (calcLiquidez) lo mismo que si saliera de una cuenta. → { monto, grande, pctLiquidez, pctPatrimonio, antes, despues,
// netaDespues, nivel ('red'|'amber'|'gris'), texto } — null si el monto es menor al mínimo (no hay nada que advertir).
export function calcImpactoCompra(monto){
  const C = UMBRALES.compraGrande;
  if(!(monto >= C.minimo)) return null;
  const liquidez = calcLiquidez();
  const gastoRef = Periodo.gastoPromedioPrevio(mesActual(), UMBRALES.salud.mesesReferencia).promedio;
  const netaDespues = liquidez.neta - monto;
  const antes = _mesesCubiertos(liquidez.neta, gastoRef);
  const despues = _mesesCubiertos(netaDespues, gastoRef);
  const pctLiquidez = liquidez.neta > 0 ? monto / liquidez.neta : null;
  const patrimonio = calcPatrimonioVisible();
  const pctPatrimonio = patrimonio > 0 ? monto / patrimonio : null;
  const grande = (pctLiquidez !== null && pctLiquidez >= C.fraccionLiquidez) || (gastoRef > 0 && monto >= C.mesesDeGasto * gastoRef) || netaDespues < 0;
  const pct = x => Math.round(x * 100) + ' %';
  let texto, nivel;
  if(netaDespues < 0){
    nivel = 'red';
    texto = 'Con esto tus deudas superarían tu plata disponible en ' + fmtNoCents(-netaDespues) + '.';
  } else {
    const partes = [];
    if(pctLiquidez !== null) partes.push('Es el ' + pct(pctLiquidez) + ' de tu plata disponible' + (pctPatrimonio !== null ? ' y el ' + pct(pctPatrimonio) + ' de tu patrimonio' : '') + '.');
    if(despues !== null){
      partes.push('Después cubrirías ' + _fmtMeses(despues) + ' de gastos' + (antes !== null ? ' (hoy: ' + _fmtMeses(antes) + ')' : '') + '.');
      nivel = _nivelRunway(despues) === 'critico' ? 'red' : _nivelRunway(despues) === 'atencion' ? 'amber' : 'gris';
    } else nivel = 'gris';
    texto = partes.join(' ');
  }
  return { monto, grande, pctLiquidez, pctPatrimonio, antes, despues, netaDespues, nivel, texto };
}
export function calcHealthScore(sit){
  const S = window.S || {};
  if(!S.cajitas) return null;
  sit = sit || _situacion(); // renderHealthScore pasa la suya: una sola lectura de la situación por render
  const mes = mesActual ? mesActual() : '';
  const U = UMBRALES.salud;
  const _gMes = Periodo.gastosDelMes(mes);
  const ingresosMes = Periodo.ingresosDelMes(mes).total;
  const _desde90 = Fecha.sumarDias(hoy(), -90);
  const gastoRef = Periodo.gastoPromedioPrevio(mes, U.mesesReferencia).promedio;
  const e = {
    patrimonio: calcPatrimonioVisible(), gastoVariableMes: _gMes.gastoVariableTotal, gastosMes: _gMes.total,
    deudaTC: calcDeudaTcPropia(),
    // Ingreso de REFERENCIA: el mayor entre lo de este mes y el típico de los últimos 3 meses con ingreso (ver Salud.puntaje).
    ingresoRef: Math.max(ingresosMes, Periodo.ingresoPromedioPrevio(mes, 3).promedio),
    liquidez: calcLiquidez(), gastoRef,
    ingresoTipico: Periodo.ingresoPromedioPrevio(mes, U.mesesReferencia).promedio,
    racha: Periodo.rachaDeficit(mes, 6),
    cdtsActivos: (S.cajitas||[]).reduce((a,c)=>a+(c.cdts||[]).length,0),
    comprasGrandes: Periodo.comprasGrandesEntre(_desde90, hoy()),
    sinBase: sit.sinBase,
    // Destino del consejo «ponerlos en un CDT»: el detalle de la primera cuenta de ahorro activa, donde se crea; sin ninguna, la lista de Cuentas.
    rutaAhorro: (() => { const ahorro = cuentasAhorro({ soloActivas: true })[0]; return ahorro ? 'cuentas/' + fuenteDeCuenta(ahorro.id) : 'cuentas'; })(),
    fmt
  };
  const r = Salud.puntaje(e);
  return Object.assign(r, { ingresosMes, rendimientoCDTMes: Periodo.rendimientosDelMes(mes).total }); // los CDT rinden pero siguen bloqueados: no son flujo de caja
}

// Tarjeta de Salud financiera. De arriba abajo: el estado (una sola vez; en presión y crisis, con sus acciones), el puntaje con lo que
// conviene hacer (máx. 3, lo urgente primero, cada uno lleva a donde se resuelve) y los cuatro pilares con semáforo. Sin base (usuario nuevo)
// no hay puntaje —un número inventado— ni pilares sin datos: solo el estado neutro, lo que sí se sabe y qué registrar.
// No se repite la misma cifra en tres sitios: el runway («Cubres X meses») vive solo en el pilar Liquidez.
export const SALUD_MAX_CONSEJOS = 3;
export function renderHealthScore(){
  const el = document.getElementById('health-score-card');
  if(!el) return;
  const sit = _situacion();
  const res = calcHealthScore(sit);
  // El min-height:148px inline (ver comentario en index.html) solo existe para
  // que el skeleton no cause CLS mientras carga. Una vez que hay contenido real
  // (con o sin datos) el alto lo debe definir el contenido, no el skeleton —
  // si no, queda espacio vacío de sobra cuando el contenido es corto.
  el.style.minHeight = '';
  if(!res || res.sinDatos){
    el.innerHTML = emptyInline('Registra más datos para calcular tu salud financiera.');
    _pintarSaludResumen({ estado: 'Sin datos', linea: 'Registra más datos para calcular tu salud financiera.', vacio: true });
    return;
  }
  const { score, consejos } = res;
  const sinBase = sit.sinBase;
  // Un solo punto asigna color e ícono según el TIPO del consejo (no según su texto). Íconos de Font Awesome de la app.
  const ESTILO = {
    ok:         { clase: 'inicio-tip-ok',   ico: 'fa-circle-check' },
    alerta:     { clase: 'inicio-tip-mal',  ico: 'fa-triangle-exclamation' },
    aviso:      { clase: 'inicio-tip-warn', ico: 'fa-triangle-exclamation' },
    sugerencia: { clase: 'inicio-tip-info', ico: 'fa-circle-info' }
  };
  const est = Salud.estado(sit);
  // Sin base, el bloque «Todavía no hay datos suficientes» ya pide registrar: ese consejo no se repite.
  const inicial = sinBase && !!est && est.id === 'inicial';
  const mostrados = consejos.filter(c => !(inicial && c.id === 'registro')).slice(0, SALUD_MAX_CONSEJOS);
  const tipsHtml = mostrados.map(c => {
    const e = ESTILO[c.tipo] || ESTILO.sugerencia;
    const cuerpo = `<i class="fa-solid ${e.ico} inicio-tip-ico"></i><span>${escHtml(c.texto)}</span>`;
    // Un consejo accionable lleva a donde se resuelve.
    return c.ir
      ? `<button type="button" class="inicio-tip ${e.clase} inicio-tip-accion" ${Events.attr('inicio:irConsejo', c.ir)}>${cuerpo}<i class="fa-solid fa-arrow-right inicio-tip-ir"></i></button>`
      : `<div class="inicio-tip ${e.clase}">${cuerpo}</div>`;
  }).join('');
  // Estado global (6 niveles) y pilares con semáforo: el número solo no dice CUÁL de las cosas va mal. Ver js/core/salud.js.
  const irBtn = (ir, cuerpo, clase) => ir
    ? `<button type="button" class="${clase} inicio-pilar-accion" ${Events.attr('inicio:irConsejo', ir)}>${cuerpo}</button>`
    : `<div class="${clase}">${cuerpo}</div>`;
  const estadoHtml = !est ? '' : `<div class="inicio-estado inicio-estado-${est.tono}">
      <div class="inicio-estado-cab"><span class="inicio-estado-etq">${escHtml(est.etiqueta)}</span><span class="inicio-estado-frase">${escHtml(est.frase)}</span></div>
      ${est.acciones.map(a => irBtn(a.ir, `<i class="fa-solid fa-arrow-right inicio-estado-ico"></i><span>${escHtml(a.texto)}</span>`, 'inicio-estado-accion')).join('')}
    </div>`;
  // Pilares: sin deudas propias no se muestra el de Deuda (un «sin deudas» como tarjeta suelta suena a que algo falta, y nunca es una tarea).
  // Sin base solo se muestran los que ya señalan algo (ámbar o rojo): un pilar sin datos o en verde no dice nada de quien apenas empieza.
  const pilares = Salud.pilares(sit).filter(p => !(p.id === 'deuda' && !(sit.deudaPropia > 0)) && (!sinBase || p.nivel === 'ambar' || p.nivel === 'rojo'));
  // Un pilar en ámbar o rojo cuyo hecho ya dice un consejo visible (`c.pilar`) queda solo con su semáforo: el texto sería la misma frase otra vez.
  const dichos = new Set(mostrados.map(c => c.pilar).filter(Boolean));
  const pilaresHtml = !pilares.length ? '' : `<div class="inicio-pilares">${pilares.map(p =>
    irBtn(p.ir, `<span class="inicio-pilar-punto inicio-pilar-${p.nivel}" aria-hidden="true"></span><span class="inicio-pilar-tit">${escHtml(p.titulo)}</span>${dichos.has(p.id) && p.nivel !== 'verde' ? '' : `<span class="inicio-pilar-txt">${escHtml(p.texto)}</span>`}`, 'inicio-pilar')
  ).join('')}</div>`;
  // PC (guía §12): la tarjeta muestra los cuatro pilares con una palabra; la explicación queda en el detalle.
  const PALABRA = { verde:'Bien', ambar:'Revisar', rojo:'Urgente' };
  const CLASE = { verde:'inicio-pc-verde', ambar:'inicio-pc-ambar', rojo:'inicio-pc-rojo' };
  const pilaresPc = Salud.pilares(sit).map(p => {
    const nivel = p.id === 'deuda' && !(sit.deudaPropia > 0) ? 'verde' : p.nivel;
    return { titulo: p.titulo, nivel, palabra: PALABRA[nivel] || 'Sin datos', clase: CLASE[nivel] || '' };
  });
  _pintarSaludResumen({
    pilares: inicial || sinBase ? [] : pilaresPc,
    vacio: inicial,
    estado: est ? est.etiqueta : 'Salud',
    tono: est ? est.tono : '',
    puntaje: sinBase ? null : score,
    linea: inicial || !mostrados.length ? (est ? est.frase : '') : mostrados[0].texto,
    // Presión y crisis: además, la primera acción urgente.
    urgente: est && est.tono === 'rojo' && est.acciones.length ? est.acciones[0].texto : ''
  });
  if(inicial){
    // Usuario nuevo: un solo bloque tranquilo (sin puntaje, sin «estado», sin pilares vacíos) que dice qué falta y lleva a registrarlo.
    const irA = sit.ingresoRef > 0 ? 'gastos' : 'analisis/ingresos';
    const btn = sit.ingresoRef > 0 ? 'Registrar gastos' : 'Registrar ingresos';
    el.innerHTML = `<div class="inicio-inicial">
      <div class="inicio-inicial-tit">Todavía no hay datos suficientes</div>
      <div class="inicio-inicial-txt">Registra tus ingresos y gastos durante un mes y aquí verás la evaluación de tus finanzas.</div>
      <button type="button" class="inicio-inicial-btn" ${Events.attr('inicio:irConsejo', irA)}>${btn} <i class="fa-solid fa-arrow-right"></i></button>
    </div>${tipsHtml ? `<div class="inicio-salud-tips">${tipsHtml}</div>` : ''}${pilaresHtml}`;
    return;
  }
  if(sinBase){
    el.innerHTML = `${estadoHtml}<div class="inicio-salud-tips">${tipsHtml}</div>${pilaresHtml}`;
    return;
  }
  el.innerHTML = `${estadoHtml}<div class="inicio-puntaje">
    <div class="inicio-puntaje-cab">
      ${_anilloSalud(score, est ? est.tono : '', 76)}
      <div><div class="inicio-puntaje-titulo">Puntaje</div><div class="inicio-puntaje-sub">De 0 a 100</div></div>
    </div>
    <div class="inicio-salud-tips">${tipsHtml}</div>
  </div>${pilaresHtml}`;
}

// Anillo del puntaje, del color del ESTADO (un solo veredicto: el número no trae su propia escala de colores).
function _anilloSalud(puntaje, tono, lado){
  const grosor = lado > 60 ? 7 : 5;
  const r = (lado - grosor - 2) / 2, c = lado / 2, circ = 2 * Math.PI * r;
  // A 100 el patrón trazo/hueco deja una costura donde se cierra: se dibuja el círculo completo.
  const trazo = puntaje >= 100 ? 'stroke-linecap="butt"' : `stroke-dasharray="${(puntaje / 100 * circ).toFixed(1)} ${circ.toFixed(1)}" stroke-linecap="round"`;
  return `<span class="inicio-anillo inicio-tono-${tono || 'neutro'}">
    <svg aria-hidden="true" class="health-ring" width="${lado}" height="${lado}" viewBox="0 0 ${lado} ${lado}">
      <circle class="inicio-anillo-fondo" cx="${c}" cy="${c}" r="${r}" fill="none" stroke-width="${grosor}"/>
      <circle class="inicio-anillo-valor" cx="${c}" cy="${c}" r="${r}" fill="none" stroke-width="${grosor}" ${trazo} transform="rotate(-90 ${c} ${c})"/>
    </svg>
    <span class="inicio-anillo-num">${puntaje == null ? '–' : puntaje}</span>
  </span>`;
}

const _ICONO_PULSO = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3 8 4-16 3 8h4"/></svg>';
const _ICONO_SIGUE = '<svg aria-hidden="true" class="inicio-resumen-sigue" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';

function _pintarSaludResumen({ estado, tono = '', puntaje = null, linea = '', urgente = '', pilares = [], vacio = false }){
  const el = document.getElementById('salud-resumen');
  if(!el) return;
  el.classList.toggle('inicio-pc-vacio', vacio);
  const pc = vacio
    ? html`<div class="inicio-pc inicio-pc-cab"><h2 class="inicio-pc-titulo">Salud financiera</h2></div>
      <div class="inicio-pc inicio-pc-nada"><span class="inicio-resumen-caja">${raw(_ICONO_PULSO)}</span><p>Registra más datos para calcular tu salud financiera.</p></div>`
    : html`<div class="inicio-pc inicio-pc-cab"><h2 class="inicio-pc-titulo">Salud financiera</h2><button type="button" class="inicio-pc-enlace" ${raw(Events.attr('inicio:verSalud'))}>Ver detalle ${raw(_ICONO_SIGUE)}</button></div>
      <div class="inicio-pc inicio-pc-fila">${raw(_anilloSalud(puntaje, tono, 56))}<span class="inicio-resumen-txt"><span class="inicio-pc-estado">${estado}</span>${linea ? html`<span class="inicio-resumen-linea">${linea}</span>` : ''}</span></div>
      ${urgente ? html`<button type="button" class="inicio-pc inicio-pc-urgente" ${raw(Events.attr('inicio:verSalud'))}><span>${urgente}</span>${raw(_ICONO_SIGUE)}</button>` : ''}
      ${pilares.length ? html`<div class="inicio-pc inicio-pc-pilares">${pilares.map(x => html`<span class="inicio-pc-pilar"><span class="inicio-pilar-punto inicio-pilar-${x.nivel}" aria-hidden="true"></span><span class="inicio-pc-pilar-tit">${x.titulo}</span><span class="inicio-pc-palabra ${x.clase}">${x.palabra}</span></span>`)}</div>` : ''}`;
  el.innerHTML = html`<button type="button" class="inicio-resumen-btn inicio-movil" ${raw(Events.attr('inicio:verSalud'))}>
    ${raw(_anilloSalud(puntaje, tono, 46))}
    <span class="inicio-resumen-txt">
      <span class="inicio-resumen-rotulo">Salud financiera</span>
      <span class="inicio-resumen-titulo">${estado}</span>
      ${linea ? html`<span class="inicio-resumen-linea">${linea}</span>` : ''}
      ${urgente ? html`<span class="inicio-resumen-linea inicio-resumen-urgente">${urgente}</span>` : ''}
    </span>
    ${raw(_ICONO_SIGUE)}
  </button>${pc}`.toString();
}

/* ====================================================
   DEUDAS PROPIAS — las usa Análisis para el costo mensual de la deuda (m.costoDeuda → Salud)
==================================================== */
// Deudas PROPIAS: la parte de cada tarjeta que es tuya (no encargos ni plata de otros) y lo que debes a personas. La tasa E.A. es opcional (tarjeta).
export function _deudasPropias(){
  const out = [];
  (S.tarjetasCredito || []).forEach(tc => {
    const saldo = calcDeudaTcPropiaDeTarjeta(tc);
    if(saldo > 0) out.push({ id: tc.id, nombre: tc.nombre, tipo: 'tarjeta', saldo, tasaEA: tc.tasaEA > 0 ? tc.tasaEA : null });
  });
  if((typeof Deudas !== 'undefined')){
    Deudas.lista('contra').forEach(d => { const saldo = getDeudorSaldo(d); if(saldo > 0) out.push({ id: d.id, nombre: Personas.nombre(d.personaId), tipo: 'persona', saldo, tasaEA: d.tasaEA > 0 ? d.tasaEA : null }); });
  }
  return out;
}

/* ====================================================
   HERO: estado del patrimonio (color y una línea de contexto)
==================================================== */
// El hero era verde fijo: un patrimonio de −$800.000 se veía igual que uno de +$8.000.000 (solo el signo «−» lo delataba), y quien
// tenía valor pero liquidez negativa (un CDT y una tarjeta alta) veía «todo bien» mientras Salud gritaba alerta.
// → { estado, clase (color del monto), tono ('red'|'amber'|'gris'|''), mensaje }. Prioridad: negativo > cero > liquidez negativa > prestado.
export function calcEstadoHero(d, liquidez){
  d = d || calcPatrimonioDesglose();
  liquidez = liquidez || calcLiquidez();
  const p = d.visible;
  if(!isFinite(p)) return { estado:'desconocido', clase:'c-green', tono:'', mensaje:'' };
  if(p < 0) return { estado:'negativo', clase:'c-red', tono:'red', mensaje:'Debes más de lo que tienes: ' + fmtNoCents(-p) };
  const hayDatos = (d.activos - d.alcancia) > 0 || d.pasivos > 0; // la alcancía no cuenta: está oculta a propósito
  if(p === 0 && hayDatos) return { estado:'cero', clase:'c-text2', tono:'gris', mensaje:'Lo que tienes y lo que debes se compensan' };
  if(liquidez.neta < 0) return { estado:'liquidez-negativa', clase:'c-amber', tono:'amber', mensaje:'Tienes valor, pero tus deudas superan tu plata disponible en ' + fmtNoCents(-liquidez.neta) };
  // «Me deben» cuenta al 100 % en el patrimonio sin provisión de incobrabilidad: si pesa mucho, se muestra también sin eso.
  if(liquidez.meDeben > 0 && liquidez.meDeben >= p * UMBRALES.hero.meDebenFraccion) return { estado:'prestado', clase:'c-green', tono:'gris', mensaje:'Sin contar lo que te deben: ' + fmtNoCents(p - liquidez.meDeben) };
  return { estado:'sano', clase:'c-green', tono:'', mensaje:'' };
}
export function renderHeroEstado(d){
  const hero = document.getElementById('heroTotal');
  if(!hero) return;
  d = d || calcPatrimonioDesglose();
  const e = calcEstadoHero(d);
  ['c-green','c-red','c-amber','c-text2'].forEach(c => hero.classList.remove(c));
  hero.classList.add(e.clase);
  const tarjeta = document.getElementById('inicio-hero'); // el tono va en la tarjeta entera
  if(tarjeta){
    ['inicio-hero-rojo','inicio-hero-ambar','inicio-hero-vacio'].forEach(c => tarjeta.classList.remove(c));
    const sinDatos = e.estado === 'sano' && d.visible === 0 && d.activos === 0 && d.pasivos === 0; // recién creado: gris, no verde
    const tono = e.clase === 'c-red' ? 'inicio-hero-rojo' : e.clase === 'c-amber' ? 'inicio-hero-ambar' : (e.clase === 'c-text2' || sinDatos) ? 'inicio-hero-vacio' : '';
    if(tono) tarjeta.classList.add(tono);
  }
  const el = document.getElementById('hero-estado');
  if(!el) return;
  el.textContent = e.mensaje;
  ['red','amber','gris'].forEach(t => el.classList.remove('ix-hero-estado-' + t));
  if(e.tono) el.classList.add('ix-hero-estado-' + e.tono);
}

// Estado de situación (Empezando, Creciendo … Crisis) o null sin datos. Lo leen la tarjeta de Salud y cualquier pantalla que deba ajustar el tono
// (Análisis, Wrapped): con `serio` (presión o crisis) no se celebra, se habla claro y se señala la acción.
export function calcEstadoSituacion(){
  const est = Salud.estado(_situacion());
  return est ? Object.assign({ serio: est.id === 'presion' || est.id === 'crisis' }, est) : null;
}

/* ====================================================
   PROYECCIÓN FINANCIERA
==================================================== */
// Ritmo mensual (cambio neto ÷ días × 30) de cada tercio del historial, en orden. `intervalos`: [{dias, cambio}] entre puntos
// consecutivos. Un intervalo cae en el tercio donde está su punto medio.
export function _ritmosPorTercio(intervalos, diasTotal){
  const t = [{d:0,c:0},{d:0,c:0},{d:0,c:0}];
  let acum = 0;
  intervalos.forEach(it => {
    const i = Math.min(2, Math.floor(((acum + it.dias/2) / diasTotal) * 3));
    t[i].d += it.dias; t[i].c += it.cambio; acum += it.dias;
  });
  return t.filter(x => x.d > 0).map(x => x.c / x.d * 30);
}

// Nombre del tramo del historial (los ritmos van del más antiguo al más reciente). Con tres tramos: primero, del medio y último.
export function _nombreTramo(indice, total){
  if(indice === total - 1) return 'el tramo más reciente';
  return indice === 0 ? 'el tramo más antiguo' : 'el tramo del medio';
}

export function renderProyeccion(){
  const el = document.getElementById('proyeccion-card');
  if(!el) return;
  const S = window.S || {};
  // Formato SIN decimales, específico de esta card: los centavos en una proyección
  // a 3/6/12 meses no aportan nada (es una estimación, no un saldo exacto) y solo
  // generan ruido visual. No se usa window.fmt aquí para no depender de si ese
  // formateador global decide mostrar decimales.
  const fmt = x=>Dinero.fmt(x,{decimales:0});
  // ── Patrimonio VISIBLE (sin alcancía) ─────────────────────────────────
  // Una sola definición en js/core/patrimonio.js (calcPatrimonioVisible): la misma del hero y de `valorVisible` en el historial, que es
  // de donde sale la tendencia. Esta card muestra un número puntual en cada render; con el total crudo, depositar en la alcancía
  // haría saltar 3m/6m/12m por el monto exacto del depósito y delataría la sorpresa. Cuando se destape, esa plata entra a una
  // cuenta real y el patrimonio visible sube solo.
  const patrimonio = calcPatrimonioVisible();
  // «Sin datos» = no hay ningún activo visible ni deuda (la alcancía no cuenta: está oculta a propósito y no debe delatarse). Un patrimonio
  // EXACTAMENTE cero con cuentas y deudas es un caso real (todo gastado, o cuentas compensadas con deuda), no «sin datos».
  const _dp = calcPatrimonioDesglose();
  const sinNada = _dp ? ((_dp.activos - _dp.alcancia) === 0 && _dp.pasivos === 0) : !patrimonio;
  if(sinNada){
    el.innerHTML = emptyState(
      '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>',
      'Sin datos suficientes',
      'Registra movimientos para ver tu proyección a 3, 6 y 12 meses.',
      null, null, { compacto: true });
    _pintarProyeccionResumen({ mensaje: 'Sin datos suficientes', apoyo: 'Registra movimientos para ver tu proyección.', vacio: true });
    return;
  }

  // ── Tendencia mensual: única fuente de verdad = crecimiento real del patrimonio ──
  // crecimiento real = cambio de patrimonio día a día, restando exactamente el monto
  // que correspondió a saldos iniciales o ajustes de base ese día (montoBase, ver
  // snapshotPatrimonio). No se usan ingresos/gastos registrados por separado: cualquier
  // cambio real de patrimonio (ingreso, gasto, interés de cajita, rendimiento, pérdida)
  // ya queda reflejado aquí, sin depender de si el usuario registró un movimiento formal.
  // Transferencias entre cuentas propias y préstamos a terceros no afectan el patrimonio
  // total, así que tampoco distorsionan este cálculo.
  // Últimos 120 puntos (≈ 4 meses): con 90 la ventana nunca llegaba a los 90 días que exige «estable» (89 días con un punto diario).
  const historial = (S.patrimonioHistorial||[]).slice(-UMBRALES.proyeccion.puntosHistorial);
  let tendenciaMensual = 0;
  let historialInsuficiente = false;
  // Niveles: 'insuficiente' | 'normal' | 'estable'
  let nivelConfianza = 'insuficiente';

  // Mínimo de separación temporal real para mostrar una proyección: un mes. Con menos días, un solo movimiento
  // grande (una mesada, un pago) domina el promedio y se extrapola a 3/6/12 meses como si se repitiera cada
  // semana (una mesada de $80.000 en una ventana de 9 días daba +$267.000 al mes, unos 3 millones al año).
  const MIN_DIAS_PARA_TENDENCIA = UMBRALES.proyeccion.diasMinimos;

  let diasReales = 0; // declarado en scope externo para usarlo en el template del footer
  let ritmos = [];    // ritmo mensual de cada tercio del historial (para saber si la tendencia fue consistente)
  const intervalos = [];
  const comprasGrandes = []; // compras grandes dentro de la ventana: son un golpe real (ya está en el patrimonio de hoy), no un ritmo
  if(historial.length >= 2){
    // Cambio neto total (sin aperturas/ajustes) y días totales transcurridos —
    // ver más abajo por qué se promedia así en vez de por-intervalo.
    let cambioNetoTotal = 0;
    for(let i=1;i<historial.length;i++){
      // _fechaSafe: una fecha mal formada («2026-9-26») haría NaN en toda la tendencia; si aun así no se puede leer, el intervalo cuenta 1 día.
      const _dd = Fecha.diasEntre(historial[i-1].fecha, historial[i].fecha);
      const diasEntre = isFinite(_dd) ? Math.max(1, _dd) : 1;
      // valorVisible (sin alcancía) en vez de valor crudo — mismo motivo que
      // el patrimonio de arriba: un depósito/destape de alcancía no debe
      // aparecer como un salto de tendencia. Fallback a .valor para puntos
      // del historial guardados antes de que existiera valorVisible.
      const vHoy  = (historial[i].valorVisible!=null)   ? historial[i].valorVisible   : historial[i].valor;
      const vAyer = (historial[i-1].valorVisible!=null) ? historial[i-1].valorVisible : historial[i-1].valor;
      // Una compra grande de ese intervalo (marcada por el usuario) bajó el patrimonio, pero no es su RITMO: se suma de vuelta para la
      // pendiente. Sin esto, una moto de 15 M se extrapolaba como −15 M cada mes (o dejaba la tendencia en «estimación» para siempre).
      const _cg = Periodo.comprasGrandesEntre(historial[i-1].fecha, historial[i].fecha);
      _cg.forEach(g => comprasGrandes.push(g));
      const cambioDelDia = (vHoy - vAyer) - (historial[i].montoBase||0) + _cg.reduce((a, g) => a + (g.monto||0), 0);
      cambioNetoTotal += cambioDelDia;
      diasReales += diasEntre;
      intervalos.push({ dias: diasEntre, cambio: cambioDelDia });
    }

    if(diasReales < MIN_DIAS_PARA_TENDENCIA){
      historialInsuficiente = true;
      nivelConfianza = 'insuficiente';
    } else {
      // Promedio ponderado por días (cambio neto total ÷ días totales), no
      // promedio de tasas por-intervalo: el ingreso real llega en pocos días
      // grandes (mesada, pagos), no repartido parejo día a día. Una mediana o
      // un trimmed-mean de tasas por-intervalo termina mirando casi siempre un
      // día "de solo interés" e ignorando esos días de ingreso real —
      // subestimando la tendencia real. Sumar el cambio neto y dividir por los
      // días totales sí refleja el ingreso real proporcionalmente, y de paso
      // autocorrige una caída de un día que se revierte al siguiente (el par
      // se cancela casi solo en la suma), sin necesitar filtrar outliers a mano.
      tendenciaMensual = (cambioNetoTotal / diasReales) * 30;

      // «Estable» exige 90 días (antes 60: dos meses de datos no son estables y la etiqueta da confianza) Y que el ritmo haya ido en la
      // misma dirección en los tres tercios del historial. Si una compra grande cayó en un solo tercio, el ritmo no fue consistente y la
      // proyección dice «estimación» y muestra el rango, en vez de extrapolar esa compra como si fuera un ritmo mensual.
      ritmos = _ritmosPorTercio(intervalos, diasReales);
      const _tol = Math.abs(tendenciaMensual) * 0.1;
      const consistente = ritmos.length >= 3 && ritmos.every(r => r * Math.sign(tendenciaMensual) >= -_tol);
      nivelConfianza = (diasReales >= UMBRALES.proyeccion.diasEstable && consistente) ? 'estable' : 'normal';
    }
  } else {
    historialInsuficiente = true;
    nivelConfianza = 'insuficiente';
  }

  const p3 = patrimonio + tendenciaMensual * 3;
  const p6 = patrimonio + tendenciaMensual * 6;
  const p12 = patrimonio + tendenciaMensual * 12;

  // Deuda de tarjeta descontada del patrimonio: el patrimonio resta la deuda TOTAL (incluida la parte de encargos y préstamos), así que el
  // texto muestra el total y, si difiere, cuánto de eso es propio. Antes decía «Deuda TC propia: $400.000 ya descontada» cuando se
  // descontaban $1.000.000.
  const deudaTCPropia = calcDeudaTcPropia();
  const deudaTCTotal = _dp ? _dp.deudaTC : deudaTCPropia;
  const deudaInfo = deudaTCTotal > 0
    ? `<div class="inicio-proy-deuda">${Math.abs(deudaTCTotal - deudaTCPropia) > 0.5 ? 'Deuda TC total ' + fmt(deudaTCTotal) + ': ' + fmt(deudaTCPropia) + ' tuya y ' + fmt(deudaTCTotal - deudaTCPropia) + ' de encargos y préstamos' : 'Deuda TC: ' + fmt(deudaTCTotal)} (ya descontada del patrimonio)</div>` : '';
  // Compras grandes dentro de la ventana: se dice en claro que bajaron el patrimonio (ya está descontado del punto de partida) y que la
  // proyección usa el ritmo SIN ellas. No se esconde el golpe: solo se separa de lo que se repite.
  const _cgTotal = comprasGrandes.reduce((a, g) => a + (g.monto||0), 0);
  const extraInfo = (!historialInsuficiente && comprasGrandes.length)
    ? `<div class="inicio-proy-extra">Sin contar ${comprasGrandes.length === 1 ? 'tu compra grande' : 'tus compras grandes'} (${comprasGrandes.slice(0, 2).map(g => escHtml(String(g.desc || 'una compra'))).join(', ')}: ${fmt(_cgTotal)}), tu ritmo es ${tendenciaMensual >= 0 ? '+' : ''}${fmt(tendenciaMensual)} al mes. Ya está descontada de tu patrimonio de hoy; la proyección no la repite.</div>` : '';
  // Calendario de caja a 30 días con lo ya programado (sin necesidad de historial: no depende de la tendencia).
  const cal = calcCalendarioCaja();
  let cajaInfo = '';
  if(cal.puntos.length){
    const aviso = cal.primerDeficit
      ? `<div class="inicio-proy-caja-red">El ${_fechaCorta(cal.primerDeficit.fecha)}, tu plata disponible quedaría en ${fmt(cal.primerDeficit.saldo)}${cal.primerDeficit.evento ? ' (vence ' + escHtml(String(cal.primerDeficit.evento.texto)) + ')' : ''}.</div>` : '';
    const caja = (rotulo, valor) => `<div class="inicio-proy-cifra"><div class="inicio-proy-card-k">${rotulo}</div><div class="inicio-proy-card-v ${valor < 0 ? 'inicio-proy-neg' : ''}">${fmt(valor)}</div></div>`;
    const hayBajo = cal.minimo.fecha !== hoy() && cal.minimo.saldo < cal.saldoInicial;
    cajaInfo = `<div class="inicio-proy-caja">
      <div class="inicio-proy-seccion">Próximos ${UMBRALES.caja.horizonteDias} días, con lo ya programado</div>
      <div class="inicio-proy-grid">${caja('Hoy', cal.saldoInicial)}${hayBajo ? caja('Lo más bajo · ' + _fechaCorta(cal.minimo.fecha), cal.minimo.saldo) : ''}${caja('En ' + UMBRALES.caja.horizonteDias + ' días', cal.final)}</div>
      ${aviso}
    </div>`;
  }
  // Cuánto aguanta tu plata disponible si el patrimonio sigue bajando a este ritmo (solo con tendencia negativa y liquidez positiva).
  let runwayInfo = '';
  let mesesRunway = null;
  if((!historialInsuficiente && tendenciaMensual < 0)){
    const ln = calcLiquidez().neta;
    if(ln > 0){
      const ag = Salud.fechaAgotamiento(ln, tendenciaMensual, hoy());
      const m = ag.meses;
      if(m <= UMBRALES.proyeccion.maxMesesRunway){
        mesesRunway = m;
        const NM = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
        const hasta = NM[Number(ag.mes.slice(5,7)) - 1] + ' de ' + ag.mes.slice(0,4); // P4: «hasta {mes}», no solo «unos N meses»
        runwayInfo = `<div class="inicio-proy-runway">A este ritmo, tu plata disponible duraría unos ${m} ${m === 1 ? 'mes' : 'meses'}, hasta ${hasta}</div>`;
      }
    }
  }
  // Ritmo irregular: se muestra el rango en vez de una cifra que no representa ningún período.
  const irregularInfo = (!historialInsuficiente && nivelConfianza !== 'estable' && ritmos.length >= 3 && (Math.max(...ritmos) - Math.min(...ritmos)) > Math.abs(tendenciaMensual))
    ? `<div class="inicio-proy-irregular">Tu ritmo cambió mucho entre períodos: ${_nombreTramo(ritmos.indexOf(Math.max(...ritmos)), ritmos.length)} fue el mejor (${fmt(Math.max(...ritmos))} al mes) y ${_nombreTramo(ritmos.indexOf(Math.min(...ritmos)), ritmos.length)} el peor (${fmt(Math.min(...ritmos))} al mes): toma la proyección con cautela</div>` : '';

  // Calcular diferencias absolutas para el tooltip de cada card
  const proyCards = [
    { lbl:'3 meses', key:'3m', val:p3, meses:3 },
    { lbl:'6 meses', key:'6m', val:p6, meses:6 },
    { lbl:'1 año',   key:'12m', val:p12, meses:12 }
  ];

  // Resumen de Inicio: un solo mensaje (docs/guia-rediseno.md §8.6).
  const conSigno = v => (v >= 0 ? '+' : '') + fmt(v);
  const bajo30 = cal.puntos.length && cal.minimo.fecha !== hoy() && cal.minimo.saldo < cal.saldoInicial
    ? ` · lo más bajo en ${UMBRALES.caja.horizonteDias} días: ${fmt(cal.minimo.saldo)} el ${_fechaCorta(cal.minimo.fecha)}` : '';
  if(historialInsuficiente){
    const faltan = Math.max(1, MIN_DIAS_PARA_TENDENCIA - diasReales);
    _pintarProyeccionResumen({ mensaje: 'Tendencia en construcción', apoyo: `Estará lista en ${faltan} ${faltan === 1 ? 'día' : 'días'}${bajo30}` });
  } else {
    // Si «Necesita atención» ya dice cuántos meses de gastos cubres, aquí va el valor a 6 meses (no repetir la misma cifra).
    const yaDicho = /meses? de gastos/.test((document.getElementById('s-attn-list') || {}).textContent || '');
    const mensaje = (mesesRunway && !yaDicho) ? `Tu plata duraría unos ${mesesRunway} ${mesesRunway === 1 ? 'mes' : 'meses'}`
      : (p6 < 0 && patrimonio >= 0) ? 'En 6 meses pasarías a números rojos'
      : `En 6 meses tendrías ${fmt(p6)}`;
    _pintarProyeccionResumen({ mensaje, apoyo: `${conSigno(tendenciaMensual)} al mes${bajo30}`, chip: nivelConfianza === 'estable' ? 'estable' : 'est', baja: tendenciaMensual < 0,
      cifras: [['3 meses', p3], ['6 meses', p6], ['1 año', p12]].map(([rotulo, v]) => ({ rotulo, valor: fmt(v), sube: v >= patrimonio })) });
  }

  // En PC (guía §12) las tres partes van en columnas: proyección · próximos 30 días · cómo se calcula.
  el.innerHTML = historialInsuficiente ? `
    <div class="proy-principal">
    <div class="inicio-pc inicio-pc-cab"><h2 class="inicio-pc-titulo">Proyección</h2></div>
    <div class="inicio-proy-fila">
      <span class="inicio-proy-etiqueta">Tendencia mensual<span class="inicio-proy-info"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="8"/><line x1="12" y1="12" x2="12" y2="16"/></svg></span></span>
      <span class="inicio-proy-valor inicio-proy-valor-nulo">${SIN_DATO}</span>
    </div>
    <div class="inicio-proy-aviso">
      <div class="inicio-proy-aviso-txt">Tendencia en construcción: llevas ${Math.min(diasReales, MIN_DIAS_PARA_TENDENCIA)} de ${MIN_DIAS_PARA_TENDENCIA} días de historial.<br>Estará lista en ${Math.max(1, MIN_DIAS_PARA_TENDENCIA - diasReales)} día${MIN_DIAS_PARA_TENDENCIA - diasReales > 1 ? 's' : ''}: vuelve entonces para ver tendencias y proyecciones.</div>
    </div>
    </div>
    ${cajaInfo}
    ${deudaInfo ? `<div class="proy-calculo"><div class="inicio-pc inicio-pc-cab"><h2 class="inicio-pc-titulo">Cómo se calcula</h2></div>${deudaInfo}</div>` : ''}
  ` : `
    <div class="proy-principal">
    <div class="inicio-pc inicio-pc-cab"><h2 class="inicio-pc-titulo">Proyección</h2></div>
    <div id="_proy-header" class="inicio-proy-fila inicio-proy-fila-click" data-tendencia="${tendenciaMensual}">
      <span class="inicio-proy-etiqueta">Tendencia mensual<span class="inicio-proy-info"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="8"/><line x1="12" y1="12" x2="12" y2="16"/></svg></span></span>
      <span class="inicio-proy-valor ${tendenciaMensual>=0?'inicio-proy-pos':'inicio-proy-neg'}">${tendenciaMensual>=0?'+':''}${fmt(tendenciaMensual)}</span>
    </div>
    <div id="_proy-cards-wrap" class="inicio-proy-grid">
      ${proyCards.map(({lbl,key,val,meses})=>{
        const diff = val - patrimonio;
        // Porcentaje solo sobre una base positiva: sobre cero o negativa no significa nada (antes salía «0.0 %» fijo).
        const pct = patrimonio > 0 ? ((diff/patrimonio)*100).toFixed(1) : '';
        return`<div
          data-proy-key="${key}"
          data-proy-lbl="${lbl}"
          data-proy-val="${val}"
          data-proy-diff="${diff}"
          data-proy-pct="${pct}"
          data-proy-hoy="${patrimonio}"
          data-proy-meses="${meses}"
          class="inicio-proy-card">
          <div class="inicio-proy-card-k">${key}</div>
          <div class="inicio-proy-card-v ${val>=patrimonio?'inicio-proy-pos':'inicio-proy-neg'}">${fmt(val)}</div>
        </div>`;
      }).join('')}
      <div id="_proy-tt" class="inicio-proy-tt" style="display:none;"></div>
    </div>
    </div>
    ${cajaInfo}
    <div class="proy-calculo">
    <div class="inicio-pc inicio-pc-cab"><h2 class="inicio-pc-titulo">Cómo se calcula</h2></div>
    ${deudaInfo}
    ${extraInfo}
    ${runwayInfo}
    ${irregularInfo}
    <div class="inicio-proy-pie">
      <span class="inicio-proy-base">Basado en ${diasReales} días de historial</span>
      ${nivelConfianza==='estable'
        ? `<span class="inicio-proy-chip inicio-proy-chip-estable">ESTABLE</span>`
        : `<span class="inicio-proy-chip inicio-proy-chip-est">estimación</span>`
      }
    </div>
    </div>`;

  // Bind listeners DESPUÉS de setear innerHTML
  (function(){
    const fmt2 = x=>Dinero.fmt(x,{decimales:0});
    const tooltip = el.querySelector('#_proy-tt');
    if(!tooltip) return;
    function showTooltip(html){ tooltip.innerHTML=html; tooltip.style.display='block'; clearTimeout(window._proyTooltip_t); window._proyTooltip_t=setTimeout(()=>{ tooltip.style.display='none'; },3000); }
    // Header (tendencia mensual)
    const header = el.querySelector('#_proy-header');
    if(header){
      function bindHeader(ev){ ev.stopPropagation(); const t=parseFloat(header.dataset.tendencia)||0; const pos=t>=0; showTooltip(`<div class="inicio-tt-titulo">¿Qué significa esto?</div><div class="inicio-tt-cuerpo">Ritmo mensual de <b class="${pos?'inicio-tt-pos':'inicio-tt-neg'}">crecimiento real del patrimonio</b> (ingresos, gastos, intereses y rendimientos — sin contar saldos iniciales ni ajustes de base).</div><div class="inicio-tt-nota inicio-tt-nota-top">${pos?'Tu patrimonio está creciendo ~'+fmt2(t)+' por mes en promedio.':'Tu patrimonio está bajando ~'+fmt2(Math.abs(t))+'/mes en promedio.'}</div>`); }
      header.addEventListener('click', bindHeader);
      header.addEventListener('touchend', function(e){ e.preventDefault(); bindHeader(e); });
    }
    // Cards 3m/6m/12m
    const wrap = el.querySelector('#_proy-cards-wrap');
    if(wrap){
      function bindCard(card, e){ e.stopPropagation(); const lbl=card.dataset.proyLbl; const val=parseFloat(card.dataset.proyVal)||0; const diff=parseFloat(card.dataset.proyDiff)||0; const pct=card.dataset.proyPct; const meses=card.dataset.proyMeses; const hoyV=parseFloat(card.dataset.proyHoy)||0;
        // Con base ≤ 0 no hay porcentaje: se dice qué pasa con el signo (números rojos) y se muestra el cambio absoluto.
        const nota = (val<0 && hoyV>=0) ? 'Pasarías a números rojos' : (val>=0 && hoyV<0) ? 'Saldrías de números rojos' : pct ? `${diff>=0?'+':''}${pct}% vs hoy` : (val<0 ? 'Seguirías en números rojos' : 'vs hoy'); const claseDelta=diff>=0?'inicio-tt-pos':'inicio-tt-neg'; const ico=diff>=0?'<i class="fa-solid fa-arrow-up"></i>':'<i class="fa-solid fa-arrow-down"></i>'; showTooltip(`<div class="inicio-tt-titulo">Proyección a ${lbl}</div><div class="inicio-tt-fila"><span class="inicio-tt-monto">${fmt2(val)}</span><span class="inicio-tt-delta ${claseDelta}">${ico} ${diff>=0?'+':''}${fmt2(diff)}</span></div><div class="inicio-tt-nota">${nota} · acumulado ${meses} meses</div>`); card.style.background='var(--bg4)'; setTimeout(()=>{ card.style.background='var(--bg3)'; },200); }
      wrap.addEventListener('click', function(e){ const card=e.target.closest('[data-proy-key]'); if(card) bindCard(card,e); });
      wrap.addEventListener('touchend', function(e){ const card=e.target.closest('[data-proy-key]'); if(card){ e.preventDefault(); bindCard(card,e); } });
    }
    // "Cerrar al tocar fuera": un solo listener global (más abajo, _initCierreTooltipProyeccion),
    // no uno nuevo por cada render — esta función corre en cada refresh().
  })();
}

function _pintarProyeccionResumen({ mensaje, apoyo, chip = '', baja = false, cifras = null, vacio = false }){
  const el = document.getElementById('proy-resumen');
  if(!el) return;
  const trazo = baja ? '<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>' : '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>';
  const etiqueta = chip === 'estable' ? '<span class="inicio-proy-chip inicio-proy-chip-estable">ESTABLE</span>' : chip === 'est' ? '<span class="inicio-proy-chip inicio-proy-chip-est">estimación</span>' : '';
  el.classList.toggle('inicio-pc-vacio', vacio);
  const caja = html`<span class="inicio-resumen-caja ${baja ? 'inicio-resumen-caja-baja' : ''}"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${raw(trazo)}</svg></span>`;
  const pc = vacio
    ? html`<div class="inicio-pc inicio-pc-cab"><h2 class="inicio-pc-titulo">Proyección</h2></div>
      <div class="inicio-pc inicio-pc-nada">${caja}<b>${mensaje}</b><p>${apoyo}</p></div>`
    : html`<div class="inicio-pc inicio-pc-cab"><h2 class="inicio-pc-titulo">Proyección ${raw(etiqueta)}</h2><button type="button" class="inicio-pc-enlace" ${raw(Events.attr('inicio:verProyeccion'))}>Ver en Análisis ${raw(_ICONO_SIGUE)}</button></div>
      <div class="inicio-pc inicio-pc-fila">${caja}<span class="inicio-resumen-txt"><span class="inicio-resumen-titulo">${mensaje}</span><span class="inicio-resumen-linea">${apoyo}</span></span></div>
      ${cifras ? html`<div class="inicio-pc inicio-pc-cifras">${cifras.map(c => html`<span class="inicio-pc-cifra"><span>${c.rotulo}</span><b class="${c.sube ? 'inicio-proy-pos' : 'inicio-proy-neg'}">${c.valor}</b></span>`)}</div>` : ''}`;
  el.innerHTML = html`<button type="button" class="inicio-resumen-btn inicio-movil" ${raw(Events.attr('inicio:verProyeccion'))}>
    <span class="inicio-resumen-caja ${baja ? 'inicio-resumen-caja-baja' : ''}"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${raw(trazo)}</svg></span>
    <span class="inicio-resumen-txt">
      <span class="inicio-resumen-rotulo">Proyección ${raw(etiqueta)}</span>
      <span class="inicio-resumen-titulo">${mensaje}</span>
      <span class="inicio-resumen-linea">${apoyo}</span>
    </span>
    ${raw(_ICONO_SIGUE)}
  </button>${pc}`.toString();
}

// Cierra el tooltip de Proyección al tocar fuera de la tarjeta. Se registra UNA vez al cargar el
// módulo y busca el tooltip vigente en cada click (el DOM de la tarjeta se reemplaza en cada render).
(function _initCierreTooltipProyeccion(){
  document.addEventListener('click', function(e){
    if(e.target.closest('#proyeccion-card')) return;
    const tooltip = document.getElementById('_proy-tt');
    if(tooltip) tooltip.style.display = 'none';
  });
})();

/* ================================================================
   ALERTA DE GASTO ALTO EN EL HERO
   ================================================================ */
export function _checkGastoAlto() {
  const indicator = document.getElementById('hero-change-indicator');
  if (!indicator) return;
  // Gasto real del mes: definición única (periodo.js).
  const mes = mesActual();
  const gastoMes = Periodo.gastosDelMes(mes).total;
  // Contra el INGRESO (el mismo de referencia de Salud: el mayor entre lo de este mes y lo típico), no contra el disponible de ahora.
  // Antes se comparaba con el disponible, que ya descuenta ese gasto: no medía si gastas más de lo que ingresas, y con disponible ≤ 0
  // (justo el caso peor) no avisaba nada. Gastar «hasta hoy» más que el ingreso de referencia es déficit seguro (el mes solo puede crecer).
  const ingresoRef = Math.max(Periodo.ingresosDelMes(mes).total, Periodo.ingresoPromedioPrevio(mes, UMBRALES.salud.mesesReferencia).promedio);
  let nivel = '', texto = '';
  if (ingresoRef > 0) {
    // Sin base (usuario nuevo) no se concluye «gastas más de lo que ingresas»: en el primer mes los ingresos pueden estar a medio anotar
    // (o gastarse de un saldo inicial, que no es ingreso). Mismo criterio que la tarjeta de Salud y Análisis.
    if (calcSinBase()) { /* sin aviso: aún no hay con qué comparar */ }
    else if (gastoMes > ingresoRef) { nivel = 'red'; texto = 'Gastas más de lo que ingresas'; }
    else if (gastoMes >= ingresoRef * UMBRALES.gastoAlto.fraccionDelIngreso) { nivel = 'amber'; texto = 'Gastos altos'; }
  } else if (gastoMes > 0) {
    // Sin ingresos registrados no hay contra qué comparar: solo se avisa si ya no queda plata disponible.
    const disp = ahorroTotalGeneral() + saldoCuentas();
    if (disp <= 0) { nivel = 'red'; texto = 'Sin plata disponible'; }
  }
  indicator.textContent = texto;
  indicator.classList.remove('ix-hero-alerta-red', 'ix-hero-alerta-amber');
  if (nivel) indicator.classList.add('ix-hero-alerta-' + nivel);
}

/* ================================================================
   DISPONIBLE NETO DE DEUDA DE TC (2026-09-20: rehecho — ver
   changelog/inicio.md)
   ================================================================
   No toca tarjetas-credito.js ni le agrega fechas de corte/pago —
   esa es una decisión de diseño explícita de ese módulo (ver
   tarjetas-credito.md §7: "no simula un banco real"). Este bloque
   solo AGREGA una segunda lectura junto a "Disponible". Se resta la
   deuda TOTAL de cada tarjeta, sin descontar lo confirmado como
   ajeno (ver el comentario dentro de _renderDispNetoTC por qué).

   El disponible bruto (#s-disp) no se toca ni se reemplaza — sigue
   mostrando lo mismo que hoy. Esto es información adicional, no un
   reemplazo: los días en que sabes que va a entrar plata antes de
   pagar la tarjeta (ej. "me pagan en 3 días"), el bruto sigue siendo
   la cifra correcta a mirar; el resto de los días, el neto es el que
   avisa que parte de ese disponible ya tiene dueño.
   ================================================================ */
export function _renderDispNetoTC() {
  const el = document.getElementById('s-disp-neto-tc');
  if (!el) return;
  // Se resta la deuda TOTAL de la tarjeta, IGNORANDO qué parte es "ajena".
  // La app sabe distinguir deuda propia de ajena (calcDeudaAjenaDeTarjeta),
  // pero no sabe si esa parte ajena ya te la devolvieron aparte (efectivo/
  // Nequi/Nu) o sigue pendiente — calcDeudaAjenaDeTarjeta solo baja cuando
  // hay un PAGO real a la tarjeta, no cuando recibes el reembolso por otro
  // lado. Restar solo lo propio asumía sin poder verificarlo que seguía
  // pendiente; si ya te pagaron, esa plata ya está contada en tu disponible
  // Y la deuda de la tarjeta por esa parte sigue siendo 100% tuya de pagar
  // hasta que hagas el pago real. Sin forma de distinguir los dos casos,
  // se asume el peor caso: toda la deuda es tuya de pagar (mismo criterio
  // que ya usa el widget de "cobertura" de Tarjetas de crédito —
  // tarjetas-credito.md §2: "el banco cobra el 100% sin importar esta
  // distinción").
  // Math.max(0, ...) por tarjeta, NO sobre la suma total: si una tarjeta
  // tiene tc.deuda negativo (saldo a favor — pagaste de más), esa tarjeta
  // no debe restar del total de deuda de las demás. Un saldo a favor no es
  // plata que tengas disponible ahora mismo (hay que pedir reembolso o
  // esperar a que se aplique a compras futuras), así que tampoco debe
  // inflar el "peor caso" de Neto por encima de Disponible.
  const deudaTCTotal = (S.tarjetasCredito||[]).reduce((a,tc)=>a+Math.max(0,tc.deuda||0), 0);
  const aFavor = (S.tarjetasCredito||[]).reduce((a,tc)=>a+Math.max(0,-(tc.deuda||0)), 0);
  if (!deudaTCTotal || deudaTCTotal <= 0) {
    // Solo saldo a favor: no resta nada, pero se muestra aparte (no es plata disponible hasta que te la devuelvan).
    el.textContent = aFavor > 0 ? `Saldo a favor en tarjeta: ${fmt(aFavor)} (no cuenta como disponible)` : '';
    el.style.color = 'var(--text3)';
    return;
  }
  // Ya NO se recalcula "disponible" acá (nu+nequi+ef+customTotal por
  // separado) — eso ya causó dos veces que Neto quedara desalineado de
  // Disponible por pequeñas diferencias entre este cálculo y el real. Se
  // usa directamente window._dispActualHoy, el MISMO número que refresh()
  // (el núcleo) acaba de usar para pintar #s-disp — por definición no
  // se pueden desalinear. refresh() corre _refreshNucleo() (que
  // setea window._dispActualHoy) ANTES de llamar a esta función, así que
  // siempre llega actualizado.
  const disp = window._dispActualHoy || 0;
  const neto = disp - deudaTCTotal;
  el.textContent = `Neto de tarjetas: ${fmt(neto)}` + (aFavor > 0 ? ` · Saldo a favor en tarjeta: ${fmt(aFavor)}` : '');
  el.style.color = neto < 0 ? 'var(--red)' : 'var(--text3)';
}

// Hook _checkGastoAlto/_renderDispNetoTC en refresh. refresh() se define en js/core/refresh.js, que
// carga antes que este módulo; calcC/ahorroTotal (nu-calc.js) también son núcleo de entrada, así que
// no hace falta ningún reintento ni guard por carga lazy.
// Se registran con Refresh (js/core/refresh.js) y corren después de _refreshNucleo(), que es quien deja listo window._dispActualHoy.
// El núcleo (refresh.js, modulos-activos.js) no conoce a Inicio: emite eventos y Inicio se suscribe.
Refresh.registrar('inicio-atencion', renderAttencion, { orden: 0 }); // «Necesita atención» se repinta en cada refresh()
Ui.en('modulos', () => renderAttencion(), { key: 'inicio-atencion' }); // y al activar o desactivar un módulo
Ui.en('hero-estado', renderHeroEstado, { key: 'inicio-hero' }); // color y mensaje del hero (refresh() pasa el patrimonio calculado)
Refresh.registrar('inicio-gasto-alto', _checkGastoAlto);
Refresh.registrar('inicio-neto-tc', _renderDispNetoTC);

// Primer intento inmediato al cargar el módulo, sin esperar al próximo
// refresh() real.
_renderDispNetoTC();

// Nota: "Necesita atención" depende de getMesadaData/
// _getCuotaAnio (mesada) y tcCupoUsadoPct (tarjetas de crédito), que
// hasta acá vivían en mesada.js/tarjetas-credito.js — módulos lazy que
// solo cargan cuando el usuario visita esas pantallas (ver
// js/core/lazy-loader.js). Como Inicio es la pantalla de entrada,
// esas funciones podían no existir todavía en el primer render y sus
// ítems se salteaban en silencio (guard typeof==='function' de más
// abajo) sin que nada los volviera a pedir.
// Se resolvió de raíz: esas 3 funciones puras (solo dependen de `S`,
// sin DOM/UI) se movieron a js/core/calc-helpers.js, que carga de
// entrada — así están disponibles desde el arranque sin tener que
// forzar la descarga de mesada.js/tarjetas-credito.js completos (44KB
// + 60KB) solo para leer un par de números. El guard typeof de abajo
// se deja igual, como red de seguridad, pero en la práctica ya
// debería cumplirse siempre.


// Destino de un consejo o pilar: «pantalla» o «pantalla/detalle». El detalle lleva al sitio exacto donde se hace lo recomendado:
//   cuentas/<fuente>        abre esa cuenta ('cuentas/cuenta:ID': si es de ahorro, ahí se crea un CDT)
//   prestamos/me-deben|yo-debo   abre esa pestaña de Préstamos
//   analisis/ingresos       deja a la vista los ingresos fijos (donde se registra un cobro)
// Una pantalla lazy puede no haber cargado: se espera a que cargue antes de abrir el detalle. Sin detalle (o sin su función) queda en la pantalla.
export function _irADestino(destino){
  const i = String(destino || '').indexOf('/'); // el detalle puede traer ':' pero no '/'
  const [pantalla, detalle] = i < 0 ? [String(destino || ''), ''] : [String(destino).slice(0, i), String(destino).slice(i + 1)];
  if (typeof showScreen !== 'function' || !document.getElementById('screen-' + pantalla)) return;
  const abrirDetalle = () => {
    if (!detalle) return;
    if (pantalla === 'cuentas' && Duenos.cuentas) Duenos.cuentas.abrirCuenta(detalle);
    else if (pantalla === 'prestamos' && Duenos.prestamos && (detalle === 'me-deben' || detalle === 'yo-debo')) Duenos.prestamos.cambiarTabPrestamos(detalle);
    else if (pantalla === 'analisis' && detalle === 'ingresos') { const e = document.getElementById('an-ingresos-fijos-list'); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center' }); }
  };
  showScreen(pantalla);
  if (!detalle) return;
  if (typeof Loader !== 'undefined' && Loader.GROUPS[pantalla] && !Loader.isLoaded(pantalla)) Loader.ensure(pantalla).then(() => setTimeout(abrirDetalle, 0)).catch(() => {});
  else abrirDetalle();
}

// Consejo de «Salud financiera» accionable: abre la pantalla donde se resuelve (y, si el destino lo pide, el lugar exacto).
Events.registerAll('inicio', {
  abrirCuenta: fuente => _irADestino('cuentas/' + fuente),
  verCuentas: () => showScreen('cuentas'),
  irConsejo: (destino) => _irADestino(destino),
  verGastos: () => showScreen('gastos'),
  verSalud: () => showScreen('salud'),
  verProyeccion: () => showScreen('analisis'),
  volver: () => showScreen('inicio')
});
// El detalle de Salud es parte de Inicio: su pestaña sigue marcada.
Ui.pantalla('salud', () => { ['nav-inicio'].forEach(id => { const b = document.getElementById(id); if(b) b.classList.add('active'); }); }, { key: 'salud-pestana' });

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ SALUD_MAX_CONSEJOS, TOPE_AVISOS });
