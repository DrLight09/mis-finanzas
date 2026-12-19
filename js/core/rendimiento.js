/* ═══════════════════════════════════════════════════════════════
   js/core/rendimiento.js

   Cálculo puro de las CUENTAS DE AHORRO (cajitas con interés compuesto por
   tramos de tasa EA, y CDTs). Nu es solo un preset del catálogo que crea una
   cuenta de este tipo: nada acá nombra a Nu. Cada cuenta de ahorro lleva su
   propia tasa (cuenta.tasaEA y cuenta.historialTasas) y sus cajitas apuntan a
   ella con subcuenta.cuentaId. (El archivo conserva su nombre histórico.)
   Sin DOM, sin UI: solo depende de `S`, hoy(), _fechaSafe() y
   _saldoEncargosEnCuenta() (js/core/calc-helpers.js).

   Por qué vive en el núcleo: calcPatrimonioTotal(), snapshotPatrimonio(),
   la salud financiera, Encargos, Inicio y Cuentas necesitan estos números
   en CUALQUIER pantalla. Antes estaban en cuentas.js (lazy) y el núcleo
   se protegía con `typeof calcC === 'function'` y valores de respaldo:
   un patrimonio artificialmente bajo quedaba grabado en el historial si
   se guardaba antes de que cargara Cuentas. Con el cálculo siempre
   disponible esos guards ya no existen.

   Carga de entrada (js/main.js) justo después del núcleo.
   Lo que muta datos (materializarIntereses, registrarTasaNuHistorial)
   sigue en cuentas.js: acá solo se calcula.
   ═══════════════════════════════════════════════════════════════ */

import { exponerGlobales, exponerVariables } from './puente.js';
import { Fuente, subcuentasDeCuenta, cuentasAhorro, getCuenta, fuenteDeCuenta, ajustarSaldoCuenta, esFuenteCuenta, _libroPata } from './cuentas-fuentes.js';
import { S, hoy } from './estado.js';
import { Fecha } from './fecha.js';
import { _fechaSafe } from './dialogos.js';
import { _saldoEncargosEnCuenta } from './calc-helpers.js';
import { Ui } from './ui.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ liquidarRendimientos, configurarRendimiento, vistaDisponible, materializarDisponible, configurarDisponible, _saldoEncargosEnSubcuenta, ahorroTasaConfigurada, getTasaCuenta, tasaSanear, tasaDesdeTexto, tasaATexto, ahorroAplicarTasaEscrita, _historialTasas, _tasaVigenteEnFecha, _diasEntreFechas, _segmentosTasa, _saldoEncargosEnSubcuentaEnFecha, _fechasCambioEncargoEnSubcuenta, calcC, rendimientoSubcuentaPorMes, _tasaCDT, cdtVencido, calcCDT, _rendimientoCDTaDias, calcRendimientoCDTMes, calcRendimientoCDTsMes, ahorroTotal, ahorroTotalGeneral, ahorroValorEsperadoSubcuenta, subcuentaGeneraIntereses, subcuentaChequeable, subcuentasChequeables, getSubcuentaNombre });

const _claveFuente=id=>esFuenteCuenta(id)?id:'subcuenta:'+id;

/* Saldo disponible de una cuenta con cajitas, visto como una cajita para reusar calcC(): misma fórmula de interés
   diario, con su propia tasa (cuenta.tasaDisponible) y su propio reloj (cuenta.fechaDisponible). Antes de cambiar la
   tasa o de mover plata se sella (materializarDisponible), así que no necesita historial de tasas. */
export function vistaDisponible(c){
  // (cuentas con cajitas; las demás rinden con liquidarRendimientos)
  return{id:fuenteDeCuenta(c.id),cuentaId:c.id+'#disp',saldo:c.saldo||0,fecha:c.fechaDisponible};
}
export function materializarDisponible(c){
  if(!c||!c.subcuentas)return;
  const v=vistaDisponible(c),k=calcC(v);
  if(k.dias>0&&k.ganado>0.005){
    const porMes=rendimientoSubcuentaPorMes(v);
    if(!c.rendimientos)c.rendimientos={};
    Object.keys(porMes).forEach(m=>{c.rendimientos[m]=Math.round(((c.rendimientos[m]||0)+porMes[m])*100)/100;});
    ajustarSaldoCuenta(v.id,k.val,{tipo:'rendimiento',desc:'Intereses',origen:{modulo:'cuentas'}});
    c.fechaDisponible=hoy();
  }else if(!c.fechaDisponible||(!v.saldo&&!_saldoEncargosEnCuenta(v.id)))c.fechaDisponible=hoy();
}
/* Ajustes del disponible: usarlo o no, y su tasa EA (0 = no genera). No se puede ocultar con plata adentro. */
export function configurarDisponible(cuentaId,{usar,tasa}){
  const c=getCuenta(cuentaId);
  if(!c||!c.subcuentas)return false;
  if(usar===false&&Math.abs(c.saldo||0)>=0.01)return false;
  materializarDisponible(c);
  if(usar!==undefined)c.usaDisponible=!!usar;
  if(tasa!==undefined){c.tasaDisponible=tasa>0?tasa:0;c.fechaDisponible=hoy();}
  return true;
}
/* Rendimiento de las cuentas SIN cajitas (p. ej. Nequi): interés diario sobre el saldo de CIERRE de cada día, que se
   reconstruye desde el libro (saldo actual − lo fechado después). cuenta.rinde = { tasaEA, pago:'mensual'|'diario',
   desde, acumulado }. 'mensual' paga solo meses completos y lo pendiente no genera interés; 'diario' capitaliza. */
const _diaSig=f=>Fecha.sumarDias(f,1);
function _devengar(c,hasta){
  const r=c.rinde,fuente=fuenteDeCuenta(c.id),tasaDia=Math.pow(1+r.tasaEA/100,1/365)-1;
  const movimientos=(S.libro||[]).filter(l=>l.cuenta===fuente&&String(l.fecha)>=r.desde);
  let interes=r.acumulado||0;
  for(let d=r.desde;d<=hasta;d=_diaSig(d)){
    const despues=movimientos.reduce((a,l)=>String(l.fecha)>d?a+l.monto:a,0);
    const cierre=(c.saldo||0)-despues+(r.pago==='diario'?interes:0);
    if(cierre>0&&tasaDia>0)interes+=cierre*tasaDia;
  }
  return interes;
}
export function liquidarRendimientos(fechaHoy=hoy()){
  let pagado=0;
  (S.cuentas||[]).forEach(c=>{
    const r=c.rinde;
    if(!r||c.subcuentas||c.producto==='efectivo'||!r.desde)return;
    let limite=Fecha.sumarDias(fechaHoy,-1);
    if(r.pago!=='diario'&&_diaSig(limite).slice(0,7)===limite.slice(0,7)){ // mes sin terminar: hasta el fin del anterior
      limite=Fecha.sumarDias(limite.slice(0,7)+'-01',-1);
    }
    while(r.desde<=limite){
      const [a,m]=r.desde.split('-').map(Number);
      const finMes=Fecha.mesKey(a,m)+'-'+Fecha.ultimoDiaDelMes(a,m);
      const hasta=r.pago==='diario'?r.desde:(finMes<limite?finMes:limite);
      const interes=_devengar(c,hasta),monto=Math.floor(interes*100)/100;
      if(monto>0){
        // Id fijo (cuenta + mes, o cuenta + día): si dos dispositivos liquidan lo mismo, al unirlos queda un solo abono.
        const periodo=r.pago==='diario'?hasta:hasta.slice(0,7);
        _libroPata(fuenteDeCuenta(c.id),monto,{tipo:'rendimiento',desc:'Intereses',fecha:hasta,id:'rend:'+c.id+':'+periodo,origen:{modulo:'cuentas'}});
        pagado+=monto;
      }
      r.acumulado=interes-monto;
      r.desde=_diaSig(hasta);
    }
  });
  return pagado;
}
/* Cambiar tasa o forma de pago no es retroactivo: lo ganado hasta ayer con lo anterior queda en `acumulado`. */
export function configurarRendimiento(cuentaId,{tasa,pago},fechaHoy=hoy()){
  const c=getCuenta(cuentaId);
  if(!c||c.subcuentas||c.producto==='efectivo')return false;
  liquidarRendimientos(fechaHoy);
  const r=c.rinde;
  let acumulado=r?r.acumulado||0:0;
  if(r&&r.desde<fechaHoy){
    acumulado=_devengar(c,Fecha.sumarDias(fechaHoy,-1));
  }
  c.rinde={tasaEA:tasa!==undefined?Math.max(0,tasa):(r?r.tasaEA:0),pago:pago||(r&&r.pago)||'mensual',desde:fechaHoy,acumulado};
  return true;
}
Ui.en('liquidar-rendimientos', () => liquidarRendimientos(), { key: 'liquidar' });
Ui.en('materializar-disponible', materializarDisponible, { key: 'disponible' });

export function _saldoEncargosEnSubcuenta(subcuentaId){
  if(!subcuentaId)return 0;
  return _saldoEncargosEnCuenta(_claveFuente(subcuentaId));
}

// ── Tasa EA de una cuenta de ahorro: cuenta.tasaEA (null = sin configurar), con su historial por tramos en cuenta.historialTasas ──
// Todas las cajitas de la cuenta usan esa tasa. Los CDT son la excepción: cada uno guarda su propia tasa (cdt.tasa).
export function ahorroTasaConfigurada(cuentaId){
  const c=getCuenta(cuentaId);
  return !!c&&Number.isFinite(c.tasaEA)&&c.tasaEA>0;
}
// Tasa EA vigente de la cuenta (0 si todavía no se configuró: sin tasa no hay intereses, en vez de inventar una).
export function getTasaCuenta(cuentaId){
  if(String(cuentaId).endsWith('#disp'))return(getCuenta(cuentaId.slice(0,-5))||{}).tasaDisponible||0;
  return ahorroTasaConfigurada(cuentaId)?getCuenta(cuentaId).tasaEA:0;
}

// Campo de tasa EA: solo dígitos y UN separador decimal (coma o punto), hasta 3 enteros y 4 decimales. Quita lo demás
// mientras se escribe (letras, signos, un segundo separador); no valida el valor, eso es tasaDesdeTexto().
export function tasaSanear(texto){
  const solo=String(texto==null?'':texto).replace(/[^0-9.,]/g,'');
  const i=solo.search(/[.,]/);
  if(i<0)return solo.slice(0,3);
  return solo.slice(0,i).slice(0,3)+solo[i]+solo.slice(i+1).replace(/[.,]/g,'').slice(0,4);
}

// Lo que el usuario escribió en el campo de tasa → número, o null si no sirve: vacío, con letras o símbolos ("9abc"), con
// separador sin decimales ("9,"), 0 o más de 100 (una tasa EA no llega ahí: es un error de digitación).
export function tasaDesdeTexto(texto){
  const t=String(texto==null?'':texto).trim();
  if(!/^\d{1,3}([.,]\d{1,4})?$/.test(t))return null;
  const v=parseFloat(t.replace(',','.'));
  return v>0&&v<=100?v:null;
}

// Una tasa lista para mostrarse en un campo (coma decimal, como se escribe en Colombia).
export function tasaATexto(n){
  return String(n).replace('.',',');
}

// Aplica la tasa que el usuario confirmó en el campo de una cuenta de ahorro (al salir o con Enter). Devuelve:
//   'invalida' → el texto no sirve (vacío, letras, 0, más de 100) o la cuenta no existe: no se toca nada
//   'igual'    → ya es la tasa vigente hoy: no hay cambio que anotar (no se crean entradas repetidas en el historial)
//   'cambio'   → cuenta.tasaEA = tasa nueva y queda anotada en cuenta.historialTasas desde hoy (registrarTasaHistorial)
// No toca saldos, movimientos, rendimientos ya sellados ni CDTs (cada CDT guarda su tasa); el que llama guarda y refresca.
export function ahorroAplicarTasaEscrita(cuentaId,texto){
  const c=getCuenta(cuentaId);
  const v=tasaDesdeTexto(texto);
  if(!c||v==null)return'invalida';
  if(ahorroTasaConfigurada(cuentaId)&&_tasaVigenteEnFecha(hoy(),cuentaId)===v)return'igual';
  c.tasaEA=v;
  Ui.emitir('tasa-historial', cuentaId, hoy(), v);
  return'cambio';
}

// Historial de tasas de una cuenta, ordenado por fecha ([] si no tiene).
export function _historialTasas(cuentaId){
  const c=getCuenta(cuentaId);
  return ((c&&c.historialTasas)||[]).slice().sort((a,b)=>a.fecha<b.fecha?-1:(a.fecha>b.fecha?1:0));
}

// Devuelve la tasa EA vigente de la cuenta en una fecha dada, según su historial.
// Si la fecha es anterior a cualquier cambio registrado, usa la primera tasa del historial (o la base si no hay).
export function _tasaVigenteEnFecha(fechaStr,cuentaId){
  const historial=_historialTasas(cuentaId);
  let tasa=getTasaCuenta(cuentaId);
  let encontrada=null;
  for(const h of historial){
    if(h.fecha<=fechaStr) encontrada=h.tasa; else break;
  }
  if(encontrada!=null) tasa=encontrada;
  else if(historial.length) tasa=historial[0].tasa;
  return tasa;
}

export function _diasEntreFechas(a,b){
  // Ver _fechaSafe() en js/core/dialogos.js: new Date(str+'T00:00:00') da Invalid
  // Date si a/b no tienen mes/día de 2 dígitos, propagando NaN en silencio
  // a calcC() y todo lo que dependa de esta función.
  return Fecha.diasEntre(a,b);
}
export function _segmentosTasa(cuentaId,desdeStr,hastaStr){
  const cambios=_historialTasas(cuentaId)
    .filter(h=>h.fecha>desdeStr&&h.fecha<hastaStr);
  const puntos=[desdeStr,...cambios.map(h=>h.fecha),hastaStr];
  const segmentos=[];
  for(let i=0;i<puntos.length-1;i++){
    const dias=_diasEntreFechas(puntos[i],puntos[i+1]);
    if(dias<=0)continue;
    segmentos.push({desde:puntos[i],hasta:puntos[i+1],dias,tasa:_tasaVigenteEnFecha(puntos[i],cuentaId)});
  }
  return segmentos;
}

// Reconstruye cuánto saldo de encargos había en una cajita a una fecha dada (solo contando
// movimientos del encargo hasta esa fecha inclusive) — a diferencia de
// _saldoEncargosEnSubcuenta()/_saldoEncargosEnCuenta(), que siempre da el saldo de HOY.
// Se usa en calcC() para no darle intereses retroactivos a plata de un encargo que
// todavía no había entrado en tramos anteriores del periodo (ver changelog/cuentas.md).
export function _saldoEncargosEnSubcuentaEnFecha(subcuentaId,fechaStr){
  const cuentaKey=_claveFuente(subcuentaId);
  let total=0;
  (S.encargos||[]).forEach(encargo=>{
    const map={};
    if((encargo.saldoInicial||0)>0){
      const k=encargo.cuentaInicial||'__sin__';
      map[k]=(map[k]||0)+(encargo.saldoInicial||0);
    }
    (encargo.movimientos||[]).forEach(m=>{
      if((m.fecha||'')>fechaStr)return; // ignora movimientos posteriores a la fecha pedida
      const k=m.cuenta||'__sin__';
      if(m.tipo==='entrada')map[k]=(map[k]||0)+(m.monto||0);
      else map[k]=(map[k]||0)-(m.monto||0);
    });
    const v=map[cuentaKey]||0;
    if(v>0)total+=v;
  });
  return total;
}

// Fechas (dentro de (desde, hasta]) en que algún movimiento de encargo tocó esta cajita —
// puntos donde el saldo de encargos "vigente" cambia, para partir el cálculo de interés ahí.
export function _fechasCambioEncargoEnSubcuenta(subcuentaId,desdeStr,hastaStr){
  const cuentaKey=_claveFuente(subcuentaId);
  const fechas=new Set();
  (S.encargos||[]).forEach(encargo=>{
    (encargo.movimientos||[]).forEach(m=>{
      if((m.cuenta||'')===cuentaKey&&m.fecha>desdeStr&&m.fecha<=hastaStr)fechas.add(m.fecha);
    });
  });
  return fechas;
}

export function calcC(c,hastaStr){
  // hastaStr (opcional, 'YYYY-MM-DD'): calcula el valor a esa fecha en vez de hoy; se usa para repartir el
  // interés por mes (ver rendimientoSubcuentaPorMes). Sin argumento todo funciona exactamente como siempre.
  // Interés diario compuesto sobre el saldo total físico en la cajita (propio + lo que haya
  // de encargos guardado ahí — Nu no distingue de quién es la plata al pagar interés; esos
  // intereses son del dueño de la cajita, ver nota en el núcleo). c.saldo guarda solo la
  // porción propia; el saldo de encargos se reconstruye aparte con _saldoEncargosEnSubcuenta().
  //
  // IMPORTANTE: el cálculo se hace POR TRAMOS, partiendo tanto en cada cambio de tasa EA
  // (ver cuenta.historialTasas) como en cada fecha en que cambió el saldo de encargos dentro
  // de esta cajita — así una plata de encargo que entra a mitad del periodo solo compone
  // intereses desde el día en que realmente llegó, no desde la última vez que se
  // materializó la cajita completa.
  // Corregido (ver changelog/cuentas.md): antes se usaba el saldo de encargos DE HOY
  // aplicado a TODO el periodo compuesto, dándole intereses retroactivos a cualquier plata
  // de encargo recién depositada.
  const saldoPropio=c.saldo||0;
  const tasaHoy=_tasaVigenteEnFecha(hoy(),c.cuentaId);
  const saldoEncargosHoy=_saldoEncargosEnSubcuenta(c.id);
  if(!c.fecha||(!saldoPropio&&!saldoEncargosHoy))return{val:saldoPropio,ganado:0,dias:0,tasaDiaria:0,tasa:tasaHoy,saldoEncargos:saldoEncargosHoy};
  const hoyStr=hastaStr||hoy();
  if(hoyStr<=c.fecha)return{val:saldoPropio,ganado:0,dias:0,tasaDiaria:0,tasa:tasaHoy,saldoEncargos:saldoEncargosHoy};
  const cambiosTasa=_historialTasas(c.cuentaId).filter(h=>h.fecha>c.fecha&&h.fecha<=hoyStr).map(h=>h.fecha);
  const cambiosEncargo=[..._fechasCambioEncargoEnSubcuenta(c.id,c.fecha,hoyStr)];
  const puntos=[...new Set([c.fecha,...cambiosTasa,...cambiosEncargo,hoyStr])].sort();
  let saldoEncargoActual=_saldoEncargosEnSubcuentaEnFecha(c.id,c.fecha);
  let valor=saldoPropio+saldoEncargoActual;
  let diasTotal=0;
  for(let i=0;i<puntos.length-1;i++){
    const desde=puntos[i],hasta=puntos[i+1];
    const dias=_diasEntreFechas(desde,hasta);
    if(dias>0){
      const tasaTramo=_tasaVigenteEnFecha(desde,c.cuentaId);
      const tasaDiariaTramo=Math.pow(1+tasaTramo/100,1/365)-1;
      valor=valor*Math.pow(1+tasaDiariaTramo,dias);
      diasTotal+=dias;
    }
    // Al llegar a este punto, actualizar el saldo de encargos vigente desde acá en
    // adelante (si el quiebre fue por un movimiento de encargo, no solo por tasa).
    const nuevoSaldoEncargo=_saldoEncargosEnSubcuentaEnFecha(c.id,hasta);
    if(nuevoSaldoEncargo!==saldoEncargoActual){
      valor+=(nuevoSaldoEncargo-saldoEncargoActual);
      saldoEncargoActual=nuevoSaldoEncargo;
    }
  }
  const val=valor-saldoEncargoActual; // saldoEncargoActual ya quedó igual a saldoEncargosHoy
  const ganado=val-saldoPropio;
  const tasaDiaria=Math.pow(1+tasaHoy/100,1/365)-1;
  return{val,ganado,dias:diasTotal,tasaDiaria,tasa:tasaHoy,saldoEncargos:saldoEncargoActual};
}

// Reparte por mes el interés que una cajita lleva acumulado SIN materializar (desde c.fecha hasta hoy):
// { 'YYYY-MM': pesos }. Es la misma cuenta de calcC() cortada en cada fin de mes (la suma de los meses da
// calcC(c).ganado). Sirve para saber cuánto rindió la cajita EN un mes, no solo en total.
export function rendimientoSubcuentaPorMes(c){
  const out={};
  if(!c||!c.fecha)return out;
  const hasta=hoy();
  if(hasta<=c.fecha)return out;
  const p2=n=>String(n).padStart(2,'0');
  let[a,m]=c.fecha.slice(0,7).split('-').map(Number);
  let prev=0;
  for(;;){
    const mes=a+'-'+p2(m);
    const fin=mes+'-'+p2(new Date(a,m,0).getDate());
    if(fin>=hasta)break; // el último tramo (hasta hoy) se cierra abajo
    if(fin>c.fecha){const g=calcC(c,fin).ganado;out[mes]=g-prev;prev=g;}
    m++;if(m>12){m=1;a++;}
  }
  out[hasta.slice(0,7)]=(out[hasta.slice(0,7)]||0)+(calcC(c,hasta).ganado-prev);
  Object.keys(out).forEach(k=>{if(!(out[k]>0))delete out[k];});
  return out;
}

// Calcula intereses del CDT de una subcuenta
// Nu calcula el CDT así:
// 1. Rendimiento bruto = monto × ((1 + EA)^(dias/365) - 1)  [compuesto, base 365]
// 2. Nu redondea el bruto al $0,50 más cercano: round(bruto × 2) / 2
// 3. RTE = bruto_redondeado × tasaRetencion%
// 4. Rendimiento neto = bruto_redondeado - RTE
// 5. Total neto = monto + rendimiento neto
// Verificado con dos CDTs reales: replica exactamente los valores de la app Nu.
// Tasa E.A. (en %) de un CDT. Un CDT sin tasa (dato editado a mano, importado o corrupto) hacía NaN en calcCDT → NaN en el
// patrimonio → snapshotPatrimonio dejaba de grabar el historial en silencio (mismo fallo que el de la fecha sin cero, otra puerta).
// Sin tasa válida se toma 0 %: el capital se conserva, no hay rendimiento, y queda UNA advertencia por CDT en consola.
export const _cdtSinTasaAvisados=new Set();
export function _tasaCDT(cdt){
  const t=Number(cdt&&cdt.tasa);
  if(cdt&&cdt.tasa!==''&&cdt.tasa!=null&&isFinite(t)&&t>=0)return t;
  const id=cdt&&cdt.id;
  if(!_cdtSinTasaAvisados.has(id)){_cdtSinTasaAvisados.add(id);console.warn('[calcCDT] CDT sin tasa válida (id: '+id+') — se calcula sin rendimiento. Revisa su tasa en la cajita.');}
  return 0;
}

// ¿El CDT ya venció? Misma regla que el aviso «venció — ¡libera tu plata!» de Inicio: desde el día SIGUIENTE al de vencimiento.
// Un CDT vencido ya no está bloqueado (la plata se puede retirar), aunque siga registrado en la cajita hasta que lo liberes.
export function cdtVencido(cdt,ahora){
  if(!cdt||!cdt.vence)return false;
  const v=_fechaSafe(cdt.vence);
  if(isNaN(v))return false;
  return Math.ceil((v-(ahora||new Date()))/Fecha.MS_DIA)<0;
}

export function calcCDT(cdt){
  if(!cdt||!cdt.monto||!cdt.inicio)return{val:cdt?cdt.monto:0,ganado:0,ganado_bruto:0,retencion:0,dias:0};
  const rate=_tasaCDT(cdt)/100;
  const tasaRetencion=(cdt.tasaRetencion!=null?cdt.tasaRetencion:4)/100; // retención en fuente (default 4%)
  const desde=_fechaSafe(cdt.inicio);
  const hasta=cdt.vence?_fechaSafe(cdt.vence):new Date();
  const ahora=new Date();
  const fechaFin=ahora<hasta?ahora:hasta;
  const dias=Math.max(0,Math.floor((fechaFin-desde)/Fecha.MS_DIA));
  // Rendimiento bruto compuesto (fórmula EA base 365, igual que Nu)
  const ganado_bruto_exacto=cdt.monto*(Math.pow(1+rate,dias/365)-1);
  // Nu redondea el bruto al $0,50 más cercano antes de calcular RTE
  const ganado_bruto=Math.round(ganado_bruto_exacto*2)/2;
  // RTE se aplica sobre el bruto redondeado
  const retencion=ganado_bruto*tasaRetencion;
  const ganado=ganado_bruto-retencion;
  const val=cdt.monto+ganado;
  return{val,ganado,ganado_bruto,retencion,dias};
}

// Rendimiento neto acumulado de un CDT después de N días (misma fórmula que calcCDT, sin fechas).
export function _rendimientoCDTaDias(cdt,dias){
  if(dias<=0)return 0;
  const rate=_tasaCDT(cdt)/100;
  const tasaRetencion=(cdt.tasaRetencion!=null?cdt.tasaRetencion:4)/100;
  const ganado_bruto_exacto=cdt.monto*(Math.pow(1+rate,dias/365)-1);
  const ganado_bruto=Math.round(ganado_bruto_exacto*2)/2;
  const retencion=ganado_bruto*tasaRetencion;
  return ganado_bruto-retencion;
}

// Calcula el rendimiento neto de un CDT que corresponde específicamente a un mes dado (formato 'YYYY-MM').
// No es flujo de caja disponible (el dinero sigue bloqueado en el CDT), pero sí es
// "rendimiento generado" ese mes — patrimonio que aumenta día a día aunque el efectivo
// disponible no cambie (Opción 2: patrimonio real, sin movimiento visible).
export function calcRendimientoCDTMes(cdt,mesK){
  if(!cdt||!cdt.monto||!cdt.inicio||!mesK)return 0;
  const inicio=_fechaSafe(cdt.inicio);
  const [anioM,mesM]=mesK.split('-').map(Number);
  const inicioMes=new Date(anioM,mesM-1,1);
  const finMes=new Date(anioM,mesM,0); // último día del mes
  const ahora=new Date();
  const vence=cdt.vence?_fechaSafe(cdt.vence):null;
  const limiteSup=vence&&vence<ahora?vence:ahora;
  if(limiteSup<inicioMes||inicio>finMes)return 0;
  // Días acumulados desde el inicio del CDT hasta el corte de inicio/fin de este mes
  const cortePrev=inicioMes>inicio?inicioMes:inicio;
  const corteFin=limiteSup<finMes?limiteSup:finMes;
  const diasPrev=Math.max(0,Math.floor((cortePrev-inicio)/Fecha.MS_DIA));
  const diasFin=Math.max(0,Math.floor((corteFin-inicio)/Fecha.MS_DIA));
  if(diasFin<=diasPrev)return 0;
  return Math.max(0,_rendimientoCDTaDias(cdt,diasFin)-_rendimientoCDTaDias(cdt,diasPrev));
}

// Suma el rendimiento de TODOS los CDTs (en todas las cajitas) generado durante un mes dado.
// Esto es "rendimiento acumulado/patrimonio" — el patrimonio total aumenta, pero NO es
// efectivo disponible (el dinero sigue bloqueado hasta que el CDT venza/se cobre).
export function calcRendimientoCDTsMes(mesK){
  let total=0;
  (S.subcuentas||[]).forEach(c=>{
    (c.cdts||[]).forEach(cdt=>{
      total+=calcRendimientoCDTMes(cdt,mesK);
    });
  });
  return total;
}

// Total de una cuenta de ahorro: sus cajitas con intereses + sus CDTs.
export function ahorroTotal(cuentaId){
  const cta=getCuenta(cuentaId);
  const disponible=cta?calcC(vistaDisponible(cta)).val:0;
  return disponible+subcuentasDeCuenta(cuentaId).reduce((a,c)=>{
    const k=calcC(c);
    const cdtVal=(c.cdts||[]).reduce((b,cdt)=>b+calcCDT(cdt).val,0);
    return a+k.val+cdtVal;
  },0);
}
// Total de todas las cuentas de ahorro (activas o archivadas).
export function ahorroTotalGeneral(){
  return cuentasAhorro().reduce((a,c)=>a+ahorroTotal(c.id),0);
}

// Lo que el banco debería mostrar HOY en esta cajita: el saldo propio con sus intereses MÁS el dinero de encargos guardado ahí
// (físicamente está en la cajita y Nu no distingue de quién es; los intereses de esa plata son del dueño de la cajita,
// ver calcC). `propio` es lo que la app cuenta como suyo; `total` es lo que se compara con la app del banco.
export function ahorroValorEsperadoSubcuenta(c){
  const k=calcC(c);
  const encargos=k.saldoEncargos||0;
  return{propio:k.val,encargos,total:k.val+encargos,ganado:k.ganado};
}

// ¿Esta cajita ya generó intereses durante al menos un día completo? Se mide con el reloj REAL de sus
// intereses, el mismo de calcC() (c.fecha: último sellado de intereses o primer depósito), no con la
// fecha de creación: una cajita creada hace una semana pero vacía hasta hoy no ha generado nada.
// calcC().dias solo cuenta días con plata adentro (propia o de encargos) y con tasa configurada.
export function subcuentaGeneraIntereses(c){
  return !!c&&ahorroTasaConfigurada(c.cuentaId)&&calcC(c).dias>=1;
}

// ¿Entra esta cajita en el Chequeo rápido? Cuando ya generó intereses un día completo, o cuando ya se chequeó HOY: el
// chequeo reinicia el reloj de la cajita (c.fecha = hoy), y sin esta segunda condición no se podría corregir una lectura
// mal anotada hasta el día siguiente. Sale de S.chequeosAhorro, que ya existe: no hay estado nuevo.
export function subcuentaChequeable(c){
  if(!c||!ahorroTasaConfigurada(c.cuentaId))return false;
  return subcuentaGeneraIntereses(c)||(S.chequeosAhorro||[]).some(x=>x.subcuentaId===c.id&&x.fecha===hoy());
}

// Las cajitas del Chequeo rápido, cada una evaluada por su cuenta (una nueva no afecta a las demás).
export function subcuentasChequeables(cuentaId){
  return (S.subcuentas||[]).filter(c => (!cuentaId || c.cuentaId === cuentaId) && subcuentaChequeable(c));
}

export function getSubcuentaNombre(fuente) {
  if (!fuente || !Fuente.esSubcuenta(fuente)) return null;
  const id = fuente.split(':')[1];
  const c = (S.subcuentas || []).find(x => x.id === id);
  return c ? (c.nombre || 'Cajita') : null;
}

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ _cdtSinTasaAvisados });
