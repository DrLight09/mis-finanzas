// js/core/cuentas-fuentes.js
//
// Cuentas, libro de movimientos y fuentes de plata: Tipos de cuenta y sus getters, Libro (única vía para tocar saldos), descontarFuente/sumarFuente, Plata, Fuente + fuenteTexto/fuenteHtml, opcionesCuenta (único constructor de <option>s), poblarFuente y getSaldoFuente.
// Parte del antiguo core-state.js (dividido por responsabilidad). Módulo ES. El orden de carga lo fija js/main.js y sale del grafo de imports: cada archivo carga después de los que importa.

import { exponerGlobales, exponerVariables } from './puente.js';
import { MAX, S, escHtml, fmt, fmtInput, hoy } from './estado.js';
import { seccionActiva } from './secciones.js';
import { Ui } from './ui.js';
import { Invariantes } from './invariantes.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ limiteSubcuentas, _buildFuentesOpts, opcionesCuenta, esCuentaFija, asegurarEfectivo, esFuenteCuenta, fuenteDeCuenta, idDeFuenteCuenta, _cuentasArr, getCuenta, getCuentaDeFuente, esCuentaAhorro, disponibleActivo, cuentasTodas, cuentasActivas, cuentasAhorro, cuentasConSaldo, subcuentasDeCuenta, cuentaDeSubcuenta, nombreCuenta, _luminancia, colorLegible, colorCuenta, saldoCuentas, redondearCentavos, ajustarSaldoCuenta, descontarFuente, sumarFuente, _fuenteHuerfana, _listaFuentes, getFuentes, getFuentesSinTC, fuenteTexto, fuenteHtml, fuenteLabel, _clasePorCuenta, fuenteBadgeClass, poblarFuente, getSaldoFuente });

/**
 * _buildFuentesOpts — constructor interno de <option>s de fuentes (privado: las pantallas usan opcionesCuenta, más abajo).
 * Reemplaza: getFuentesOptions, _diffFuentesOptsHtml, poblarFuente,
 *            _plataComprometidaPoblarCuentas (y sirve de base para las variantes de encargos).
 *
 * @param {Object}  opts
 * @param {string}  [opts.selectedVal='']         Valor a pre-seleccionar.
 * @param {boolean} [opts.soloConSaldo=false]      Omitir fuentes con saldo <= 0.
 * @param {boolean} [opts.incluirTC=true]          Incluir tarjetas de crédito.
 * @param {boolean} [opts.mostrarSaldo=false]      Mostrar saldo entre paréntesis.
 * @param {string}  [opts.placeholder='Sin especificar']  Texto del option vacío.
 * @param {Array}   [opts.fuentesCustom=null]      Lista custom (ej: cuentas de encargo).
 *                  Cada item debe tener { val, label } o { cuenta, label, saldo }.
 */
export function _buildFuentesOpts({
  selectedVal = '',
  soloConSaldo = false,
  incluirTC = true,
  mostrarSaldo = false,
  placeholder = 'Sin especificar',
  fuentesCustom = null,
  placeholderDeshabilitado = false
} = {}) {
  const fuentes = fuentesCustom ?? (incluirTC ? getFuentes() : getFuentesSinTC());
  const opts = fuentes
    .map(f => {
      const val   = f.val ?? f.cuenta;
      const saldo = mostrarSaldo || soloConSaldo ? (f.saldo !== undefined ? f.saldo : getSaldoFuente(val)) : 0;
      if (soloConSaldo && saldo <= 0) return null;
      const label = mostrarSaldo ? `${f.label} (${fmt(saldo)})` : f.label;
      // FIX (auditoria-tecnica.md, hallazgo repetido en 8 módulos): f.label
      // puede ser texto libre editado por el usuario (nombre de cuenta
      // personalizada, cajita, etc.) — se escapa acá, en la función núcleo
      // compartida, en vez de en cada caller. `val` también se escapa por
      // las dudas (va dentro de un atributo con comillas dobles).
      return `<option value="${escHtml(val)}"${val === selectedVal ? ' selected' : ''}>${escHtml(label)}</option>`;
    })
    .filter(Boolean)
    .join('');
  const ph = placeholderDeshabilitado ? ` disabled${selectedVal ? '' : ' selected'}` : '';
  return `<option value=""${ph}>${placeholder}</option>${opts}`;
}

/**
 * opcionesCuenta — LA función para «¿de qué cuenta?» / «¿a qué cuenta?» (A2). Cada pantalla declara su configuración en vez de escribir
 * su propia función de <option>s; todas pasan por _buildFuentesOpts (escapa) o FuentesFiltro (filtra por saldo/cupo).
 *   sentido        'sale' (plata que SALE: cuentas con saldo ≥ $1 y tarjetas con cupo) | null (plata que ENTRA o sin filtro de saldo)
 *   preset         clave de FuentesFiltro.PRESET si no es la de salida ('SPOTIFY': saldo ≥ $50)
 *   tarjetas       incluir tarjetas de crédito (por defecto no: solo se piden cuando la plata sale con tarjeta)
 *   soloDe         lista { cuenta, label, saldo } a ofrecer en lugar de todas (p. ej. las cuentas de un encargo); [] = ninguna, null = todas
 *   mostrarSaldo   «Nombre ($saldo)»
 *   soloConSaldo   ofrecer solo las que tienen saldo > 0 (sin el filtro de $1 ni cupo de 'sale')
 *   placeholder / placeholderDeshabilitado / sinOpcionesTexto
 *   extra          HTML de opciones al final, o función (selectedVal) → HTML (p. ej. «Ganancia (no salió plata)» de préstamos)
 */
export function opcionesCuenta({ selectedVal = '', sentido = null, preset = null, tarjetas = false, soloDe = null, mostrarSaldo = false, soloConSaldo = false,
  placeholder, placeholderDeshabilitado = false, sinOpcionesTexto, extra = '' } = {}) {
  const hayCustom = Array.isArray(soloDe); // `soloDe: []` = «ninguna» (solo el placeholder); `null` = todas
  let out;
  if (sentido === 'sale' && !hayCustom) {
    const base = { ...FuentesFiltro.PRESET[preset || 'SALIDA'], selectedVal };
    if (placeholder !== undefined) base.placeholder = placeholder;
    if (sinOpcionesTexto !== undefined) base.sinOpcionesTexto = sinOpcionesTexto;
    out = FuentesFiltro.optsHtml(tarjetas ? getFuentes() : getFuentesSinTC(), base);
  } else {
    const o = { selectedVal, incluirTC: tarjetas, mostrarSaldo, soloConSaldo, placeholderDeshabilitado };
    if (placeholder !== undefined) o.placeholder = placeholder;
    if (hayCustom) o.fuentesCustom = soloDe;
    out = _buildFuentesOpts(o);
  }
  return out + (typeof extra === 'function' ? extra(selectedVal) : extra);
}

/* ---- Resto del motor de Diferencial (diffRenderPartes, diffCalcular, diffResumen,
   _diffActualizarMiCuenta, diffValidarIntercambios, diffAplicar,
   diffRenderHistorial, _diffFuentesOptsHtml, _diffInstancias) ----
   migrado a js/core/diferencial.js. Ver comentario ahí para el detalle de qué se
   migró exactamente (incluida la limpieza de onclick/oninput/onchange en
   diffRenderPartes). ---- */

export const FUENTE_CUENTA_PREFIJO='cuenta:';
// Clases de cuenta. `ahorro` es la única con cajitas y tasa; el resto solo guarda un saldo. `etiqueta` es lo que se ve en el
// rótulo del saldo. Una clase nueva (p. ej. 'inversion') se agrega acá y en el catálogo, no repartida por el código.
// Registro de pantallas propias por clase de cuenta (hoy solo 'ahorro'): cada módulo la presenta aquí al cargar y cuentas.js la
// consulta sin importarlo. Forma: { paneles:[ids], panel:id, reiniciar(), ... }.
export const CuentaPantallas={};

export const PRODUCTOS_CUENTA={
  ahorros:  {nombre:'Cuenta de ahorros'},
  deposito: {nombre:'Depósito o billetera digital'},
  corriente:{nombre:'Cuenta corriente'},
  efectivo: {nombre:'Efectivo', fija:true}
};
// Efectivo es PERMANENTE: casi todo el mundo maneja plata en efectivo, así que existe siempre (se crea sola) y no se archiva ni se
// elimina; sí se puede renombrar o cambiar de color. El resto de cuentas se administran sin restricción.
export function esCuentaFija(c){return !!c&&!!(PRODUCTOS_CUENTA[c.producto]||{}).fija;}
export function asegurarEfectivo(){
  const arr=_cuentasArr();
  const ef=arr.find(c=>c&&c.producto==='efectivo');
  if(!ef){arr.push({id:'efectivo',producto:'efectivo',nombre:'Efectivo',icono:'efectivo',color:'#f0b840'});Libro.hidratar(S);return true;}
  if(ef.archivada){ef.archivada=false;return true;}
  return false;
}
export function esFuenteCuenta(f){return typeof f==='string'&&f.startsWith(FUENTE_CUENTA_PREFIJO);}
export function fuenteDeCuenta(id){return FUENTE_CUENTA_PREFIJO+id;}
export function idDeFuenteCuenta(f){return esFuenteCuenta(f)?f.slice(FUENTE_CUENTA_PREFIJO.length):'';}
export function _cuentasArr(){
  if(!Array.isArray(S.cuentas))S.cuentas=[];
  return S.cuentas;
}
// Cuenta por id; undefined si no existe.
export function getCuenta(id){return _cuentasArr().find(c=>c.id===id);}
// Cuenta a partir de su fuente ('cuenta:ID'); undefined para el resto (cajita:ID, tc:ID…).
export function getCuentaDeFuente(fuente){return esFuenteCuenta(fuente)?getCuenta(idDeFuenteCuenta(fuente)):undefined;}
// ¿Tiene cajitas y tasa propia? (cuenta de ahorro)
export function esCuentaAhorro(c){return !!c&&!!c.subcuentas;}
// El disponible de una cuenta con cajitas es opcional (cuenta.usaDisponible). Con plata adentro siempre se muestra.
export function disponibleActivo(c){return !!c&&(!c.subcuentas||!!c.usaDisponible||Math.abs(c.saldo||0)>=0.01);}
// Todas las cuentas (activas y archivadas), solo las activas y las de ahorro / con saldo propio.
export function cuentasTodas(){return _cuentasArr();}
export function cuentasActivas(){return _cuentasArr().filter(c=>!c.archivada);}
export function cuentasAhorro(opts){return _cuentasArr().filter(c=>esCuentaAhorro(c)&&(!(opts&&opts.soloActivas)||!c.archivada));}
export function cuentasConSaldo(opts){return _cuentasArr().filter(c=>!esCuentaAhorro(c)&&(!(opts&&opts.soloActivas)||!c.archivada));}
// Cajitas de una cuenta de ahorro (las que no son CDT sueltos).
export function subcuentasDeCuenta(cuentaId){return (S.subcuentas||[]).filter(c=>c.cuentaId===cuentaId);}
// Tope de cajitas de la cuenta: el de su banco si lo trae (Occidente 5, RappiPay 50) o el general.
export function limiteSubcuentas(cuentaId){const c=(S.cuentas||[]).find(x=>x&&x.id===cuentaId);return (c&&c.maxSubcuentas)||MAX;}
// Cuenta de ahorro a la que pertenece una cajita (undefined si la cajita quedó huérfana).
export function cuentaDeSubcuenta(c){return c&&c.cuentaId?getCuenta(c.cuentaId):undefined;}
// Nombre de una cuenta para mostrar; las fuentes que ya no existen se muestran como «Cuenta eliminada».
export function nombreCuenta(c){return c?(c.nombre||'Cuenta'):'Cuenta eliminada';}
// Color de una cuenta (hex); gris neutro si no tiene.
// El tema de la app es oscuro (fondo ~#181818): un color de marca muy oscuro (Bancolombia negro, BBVA azul marino) desaparece contra
// el fondo y contra su propio recuadro translúcido. colorLegible() lo aclara (mezclándolo con blanco, conservando el tono) hasta
// alcanzar un contraste mínimo; el color guardado de la cuenta no se toca, solo cómo se pinta. Los colores ya claros no cambian.
export function _luminancia(hex){
  const n=parseInt(String(hex).slice(1,7),16);
  const ch=[(n>>16)&255,(n>>8)&255,n&255].map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});
  return 0.2126*ch[0]+0.7152*ch[1]+0.0722*ch[2];
}
export function colorLegible(hex,minContraste){
  if(!/^#[0-9a-fA-F]{6}$/.test(String(hex||'')))return '#888880';
  const lumFondo=_luminancia('#181818'), min=minContraste||3.5;
  const n=parseInt(hex.slice(1),16), rgb=[(n>>16)&255,(n>>8)&255,n&255];
  for(let t=0;t<=1.0001;t+=0.05){
    const m=rgb.map(v=>Math.round(v+(255-v)*t));
    const c='#'+m.map(v=>v.toString(16).padStart(2,'0')).join('');
    if((_luminancia(c)+0.05)/(lumFondo+0.05)>=min)return t===0?hex:c;
  }
  return '#ffffff';
}
export function colorCuenta(c){return colorLegible((c&&c.color)||'#888880');}
// "Cuenta Mínima" en pesos para mostrar un saldo cuando hay varias cuentas.
export function saldoCuentas(opts){return cuentasConSaldo(opts).reduce((a,c)=>a+(c.saldo||0),0);}

/* ---- LIBRO DE MOVIMIENTOS ----
   S.libro es la lista de entradas de plata de las cuentas con saldo (cuenta:ID, cajita:ID): una entrada por
   cada cambio de saldo. Regla central: el saldo de una cuenta ES la suma de sus entradas (no se guarda: Libro.hidratar lo deriva del libro).
   Vive en el núcleo porque sumarFuente/descontarFuente (la puerta única de saldos) lo necesitan en CUALQUIER pantalla.
   Entrada: { id, fecha, cuenta, monto (con signo), tipo, desc?, origen:{modulo, ref?, rev?} }
     tipo: 'apertura' | 'movimiento' | 'reversion' | 'rendimiento' | 'ajuste' | 'cdt'
   Documentación: libro-de-movimientos.md. */
// El dinero se guarda con 2 decimales como máximo: sumar y restar decimales binarios (0,1 + 0,2) deja residuos como 0,30000000000000004 que
// se acumulan y acaban descuadrando el saldo contra el libro. Todo monto que entra a un saldo o al libro pasa por aquí (puerta única).
// Los pesos van en enteros; los 2 decimales cubren los intereses.
export function redondearCentavos(x){return Math.round((Number(x)||0)*100)/100;}
export const Libro = (() => {
  const TOL = 0.01; // diferencia máxima tolerada entre el saldo guardado y el libro
  let _seq = 0, _ctx = null;
  const _arr = x => (Array.isArray(x) ? x : []);
  const _id = () => 'l' + Date.now().toString(36) + (_seq++).toString(36);
  const esCuenta = k => typeof k === 'string' && (esFuenteCuenta(k) || Fuente.esSubcuenta(k));

  // ÍNDICE DE SALDOS. El saldo de una cuenta o cajita NO se guarda: es la suma de sus entradas del libro. Se mantiene un índice por
  // libro (WeakMap por el arreglo) en CENTAVOS ENTEROS: la suma de enteros no depende del orden ni deja residuos binarios, así que dos
  // dispositivos que fusionan las mismas entradas llegan exactamente al mismo saldo. registrar() lo actualiza de forma incremental; si
  // alguien cambia el largo del libro por fuera (push, carga, fusión, cierre) se reconstruye solo. Libro.reindexar() lo fuerza.
  const _indices = new WeakMap();
  const _cent = x => Math.round((Number(x) || 0) * 100);
  function _indice(estadoActual) {
    const libro = estadoActual.libro;
    if (!Array.isArray(libro)) return { n: 0, m: new Map() };
    let ix = _indices.get(libro);
    if (!ix || ix.n !== libro.length) {
      const m = new Map();
      libro.forEach(l => { if (l && l.cuenta) m.set(l.cuenta, (m.get(l.cuenta) || 0) + _cent(l.monto)); });
      ix = { n: libro.length, m };
      _indices.set(libro, ix);
    }
    return ix;
  }
  const _saldoDe = (estadoActual, fuente) => ((_indice(estadoActual).m.get(fuente)) || 0) / 100;
  // Asignar `cuenta.saldo = x` directamente ya no descuadra nada: queda como un ajuste en el libro por la diferencia (y en modo estricto,
  // que usan las pruebas de invariantes, lanza error para delatar el código que se salta sumarFuente/descontarFuente/ajustarSaldoCuenta).
  function _asignarSaldo(estadoActual, fuente, valor) {
    if (api.estricto) throw new Error('[libro] saldo asignado directamente en ' + fuente + ': usa sumarFuente / descontarFuente / ajustarSaldoCuenta');
    const diferencia = redondearCentavos(redondearCentavos(valor) - _saldoDe(estadoActual, fuente));
    if (Math.abs(diferencia) >= TOL) registrar(fuente, diferencia, { tipo: 'ajuste', desc: 'Asignación directa', origen: { modulo: 'asignacion-directa' } }, estadoActual);
  }
  // Pone en una cuenta o cajita la propiedad `saldo` derivada: accesora y NO enumerable, de modo que JSON.stringify, structuredClone,
  // el guardado local y de la nube y los respaldos nunca la incluyen (un clon se vuelve a hidratar con hidratar()). Si el objeto traía un
  // `saldo` guardado (respaldo viejo, importación, datos de prueba) que el libro no explica, la diferencia queda como un ajuste.
  function _hidratarObjeto(estadoActual, obj, fuente) {
    const d = Object.getOwnPropertyDescriptor(obj, 'saldo');
    if (d && d.get) return;
    const heredado = d && typeof d.value === 'number' && isFinite(d.value) ? redondearCentavos(d.value) : null;
    Object.defineProperty(obj, 'saldo', { enumerable: false, configurable: true, get: () => _saldoDe(estadoActual, fuente), set: v => _asignarSaldo(estadoActual, fuente, v) });
    if (heredado !== null) {
      const diferencia = redondearCentavos(heredado - _saldoDe(estadoActual, fuente));
      if (Math.abs(diferencia) >= TOL) registrar(fuente, diferencia, { tipo: 'ajuste', desc: 'Saldo importado', origen: { modulo: 'hidratacion' } }, estadoActual);
    }
  }
  // Idempotente y barata: se llama al reemplazar o cargar el estado, al crear cuentas y desde la puerta única de saldos.
  function hidratar(estado) {
    const estadoActual = estado || S;
    if (!estadoActual) return;
    _arr(estadoActual.cuentas).forEach(c => { if (c && c.id) _hidratarObjeto(estadoActual, c, FUENTE_CUENTA_PREFIJO + c.id); });
    _arr(estadoActual.subcuentas).forEach(c => { if (c && c.id) _hidratarObjeto(estadoActual, c, 'subcuenta:' + c.id); });
  }
  const asegurar = (obj, fuente, estado) => { if (obj) _hidratarObjeto(estado || S, obj, fuente); };
  const reindexar = estado => { const e = estado || S; if (Array.isArray(e.libro)) _indices.delete(e.libro); };

  function _cuentasDe(estadoActual) {
    const out = {};
    // Toda cuenta tiene saldo disponible propio; las cajitas llevan el suyo aparte.
    _arr(estadoActual.cuentas).forEach(c => { if (c && c.id) out[FUENTE_CUENTA_PREFIJO + c.id] = { saldo: c.saldo || 0, nombre: c.nombre || c.id }; });
    _arr(estadoActual.subcuentas).forEach(c => {
      if (!c || !c.id) return;
      const madre = _arr(estadoActual.cuentas).find(x => x && x.id === c.cuentaId);
      out['subcuenta:' + c.id] = { saldo: c.saldo || 0, nombre: (c.nombre || 'Cajita') + (madre ? ' (' + (madre.nombre || 'ahorro') + ')' : '') };
    });
    return out;
  }

  // Fábrica del «origen» de las patas de saldo de un módulo: `const _origenLibroGastoVariable = Libro.origen('gastos');` y después
  // `_origenLibroGastoVariable(ref)` → { origen:{ modulo:'gastos', ref } } al aplicar, `_origenLibroGastoVariable(ref, true)` → { …, rev:true } al revertir (se pasa como
  // `opts` de sumarFuente/descontarFuente). Antes cada módulo repetía su propia copia de esta función (11 `_origenLibro*` idénticas);
  // un módulo nuevo solo declara su nombre. `ref`/`rev` ausentes no dejan la clave en la entrada (nada de `rev: undefined`).
  function origen(modulo) {
    return (ref, rev) => ({ origen: { modulo, ...(ref ? { ref } : {}), ...(rev ? { rev: true } : {}) } });
  }

  // Contexto de origen para código SÍNCRONO: Libro.conOrigen({modulo, ref, rev}, () => { sumarFuente(...); ... }).
  function conOrigen(origen, fn) { const prev = _ctx; _ctx = origen; try { return fn(); } finally { _ctx = prev; } }

  // Añade una entrada. `o`: { tipo, desc, origen, fecha, etiqueta }. Devuelve su id (o null si la cuenta no tiene saldo en el libro).
  function registrar(cuenta, monto, o, estado) {
    monto = redondearCentavos(monto);
    if (!esCuenta(cuenta) || (!monto && !(o && o.gmf))) return null; // monto 0 solo para anotar lo exento del 4x1000
    const estadoActual = estado || S; if (!Array.isArray(estadoActual.libro)) estadoActual.libro = [];
    const ix = _indice(estadoActual); // fresco ANTES de mutar el libro; abajo se actualiza de forma incremental
    o = o || {};
    const origenLibro = o.origen || _ctx || { modulo: 'sin-origen' };
    const fecha = o.fecha || hoy(), tipo = o.tipo || (origenLibro.rev ? 'reversion' : 'movimiento');
    // `o.id` fijo = movimiento que cualquier dispositivo calcula igual (intereses de una cuenta): si ya existe no se repite.
    if (o.id && estadoActual.libro.some(l => l && l.id === o.id)) return null;
    if (tipo === 'rendimiento' && !o.id) { // intereses: una entrada por cuenta y mes (evita ~1 entrada/día/cajita)
      const mes = fecha.slice(0, 7);
      for (let i = estadoActual.libro.length - 1, n = 0; i >= 0 && n < 400; i--, n++) {
        const l = estadoActual.libro[i];
        if (l && l.cuenta === cuenta && l.tipo === 'rendimiento' && String(l.fecha).slice(0, 7) === mes) { l.monto = redondearCentavos(l.monto + monto); ix.m.set(cuenta, (ix.m.get(cuenta) || 0) + _cent(monto)); if (fecha > l.fecha) l.fecha = fecha; return l.id; }
      }
    }
    const registro = { id: o.id || _id(), fecha, cuenta, monto, tipo };
    if (o.desc) registro.desc = o.desc;
    if (o.gmf) registro.gmf = o.gmf; // { exento, ambito }: lo que este movimiento gastó del tope mensual exento del 4x1000
    if (o.etiqueta) registro.etiqueta = o.etiqueta; // entrada con fila propia en el historial de la cuenta (ver filasPropias): de qué sección viene
    registro.origen = origenLibro;
    estadoActual.libro.push(registro);
    ix.m.set(cuenta, (ix.m.get(cuenta) || 0) + _cent(monto)); ix.n = estadoActual.libro.length;
    return registro.id;
  }

  // Saldo guardado vs suma del libro, por cuenta. ok=false → algún código movió un saldo sin pasar por la puerta única.
  function verificar(estado) {
    const estadoActual = estado || S, cu = _cuentasDe(estadoActual), suma = {};
    _arr(estadoActual.libro).forEach(l => { if (l && cu[l.cuenta]) suma[l.cuenta] = (suma[l.cuenta] || 0) + (l.monto || 0); });
    const filas = Object.keys(cu).map(k => ({ cuenta: k, nombre: cu[k].nombre, guardado: cu[k].saldo, libro: suma[k] || 0, diferencial: cu[k].saldo - (suma[k] || 0) }));
    const descuadres = filas.filter(f => Math.abs(f.diferencial) >= TOL);
    return { ok: descuadres.length === 0, filas, descuadres };
  }
  const saldo = (cuenta, estado) => _saldoDe(estado || S, cuenta);

  // Entradas que NINGÚN registro de módulo representa (no tienen fila propia en el historial de una cuenta): intereses de Nu,
  // ajustes y CDT. getMovimientosCuenta() (cuentas.js) las añade como filas para que el historial explique TODO el saldo.
  function entradasVisibles(estado) {
    return _arr((estado || S).libro).filter(l => l && esCuenta(l.cuenta) && (l.tipo === 'rendimiento' || l.tipo === 'ajuste' || l.tipo === 'cdt' || l.tipo === 'cierre'));
  }

  // Filas del historial de una cuenta que el LIBRO describe por sí solo (Mesada e Ingresos fijos, M-11): entradas con `etiqueta` y `desc`, agrupadas por
  // (ref, cuenta) y netas de sus reversiones; si el neto es 0 (se eliminó) no hay fila. Con `fuente` solo las de esa cuenta. Cada fila:
  // { ref, cuenta, fecha, desc, etiqueta, monto } (monto en pesos, con signo). Ya no existe un espejo en S.movimientos para estas.
  function filasPropias(estado, fuente) {
    const grupos = new Map();
    _arr((estado || S).libro).forEach(l => {
      const ref = l && l.origen && l.origen.ref;
      if (!ref || !esCuenta(l.cuenta) || (fuente && l.cuenta !== fuente)) return;
      const clave = ref + '\u0000' + l.cuenta, g = grupos.get(clave) || { ref, cuenta: l.cuenta, centavos: 0, base: null };
      g.centavos += _cent(l.monto);
      if (l.etiqueta && !g.base) g.base = l;
      grupos.set(clave, g);
    });
    return [...grupos.values()].filter(g => g.base && g.centavos !== 0).map(g => ({ ref: g.ref, cuenta: g.cuenta, fecha: g.base.fecha, desc: g.base.desc || '', etiqueta: g.base.etiqueta, monto: g.centavos / 100 }));
  }
  // ¿Hay una fila propia viva con ese ref? (para saber si «este movimiento ya se eliminó»)
  function filaPropiaPorRef(ref, estado) { return filasPropias(estado).find(f => f.ref === ref) || null; }

  // Coherencia ESPEJO ↔ LIBRO: cada pata del libro con `origen.ref` cuyo saldo neto por (ref, cuenta) no sea cero tiene que apuntar a un
  // registro que EXISTA en el estado (un `id` o una clave de `pagosGastosFijos`). Si no, alguien borró el registro sin revertir la plata
  // (o el cierre de períodos podó uno y dejó el otro). Una pata revertida (neto 0) no necesita registro. No mira las entradas sin `ref`
  // (ajustes, intereses, cierre). Devuelve { ok, huerfanas: [{ ref, cuenta, monto, modulo }] }.
  function verificarEspejo(estado) {
    const estadoActual = estado || S;
    const vivos = new Set();
    (function recorrer(x, esLibro) {
      if (Array.isArray(x)) x.forEach(e => recorrer(e, false));
      else if (x && typeof x === 'object') {
        if (typeof x.id === 'string') vivos.add(x.id);
        if (typeof x._movimientoSecId === 'string') vivos.add(x._movimientoSecId); // fila propia del libro (Mesada, Ingresos fijos): el registro dueño guarda el ref
        Object.keys(x).forEach(k => { if (!esLibro) recorrer(x[k], false); });
      }
    })(Object.assign({}, estadoActual, { libro: [] }));
    Object.keys(estadoActual.pagosGastosFijos || {}).forEach(k => vivos.add(k));
    const netos = new Map();
    _arr(estadoActual.libro).forEach(l => {
      const ref = l && l.origen && l.origen.ref;
      if (!ref) return;
      const clave = ref + '\u0000' + l.cuenta, previo = netos.get(clave) || { centavos: 0, modulo: l.origen.modulo };
      previo.centavos += _cent(l.monto); netos.set(clave, previo);
    });
    const huerfanas = [];
    netos.forEach((v, clave) => {
      if (v.centavos === 0) return;
      const [ref, cuenta] = clave.split('\u0000');
      if (!vivos.has(ref)) huerfanas.push({ ref, cuenta, monto: v.centavos / 100, modulo: v.modulo });
    });
    return { ok: huerfanas.length === 0, huerfanas };
  }
  // Simula eliminar un movimiento (`ref` o lista de refs): quita del libro TODAS las entradas con ese `origen.ref` (aplicación y reversiones juntas, que netean cero
  // sobre el estado final) y recorre el libro por fecha. Devuelve las cuentas que, con la reversión, quedarían en NEGATIVO en alguna fecha
  // en la que hoy no lo están: { ok, problemas: [{ cuenta, fecha, saldo }] } (primera fecha problemática por cuenta, saldo en pesos).
  // Es la verdad financiera del borrado: si ninguna cuenta se descuadra en el tiempo, borrar es seguro sin importar la antigüedad.
  function simularReversion(ref, estado) {
    const libro = _arr((estado || S).libro);
    const refs = new Set([].concat(ref).filter(Boolean));
    if (!refs.size) return { ok: true, problemas: [] };
    const afectadas = new Set();
    libro.forEach(l => { if (l && l.origen && refs.has(l.origen.ref) && esCuenta(l.cuenta)) afectadas.add(l.cuenta); });
    if (!afectadas.size) return { ok: true, problemas: [] };
    const filas = libro.map((l, i) => ({ l, i })).filter(x => x.l && afectadas.has(x.l.cuenta));
    filas.sort((a, b) => (String(a.l.fecha) < String(b.l.fecha) ? -1 : String(a.l.fecha) > String(b.l.fecha) ? 1 : a.i - b.i));
    const antes = new Map(), despues = new Map(), problemas = new Map();
    filas.forEach(({ l }) => {
      const quitada = !!(l.origen && refs.has(l.origen.ref)), c = l.cuenta, m = _cent(l.monto);
      antes.set(c, (antes.get(c) || 0) + m);
      if (!quitada) despues.set(c, (despues.get(c) || 0) + m);
      // Con la reversión el saldo solo importa donde no era ya negativo: un saldo que ya estaba mal no se le imputa a este borrado.
      if ((despues.get(c) || 0) < 0 && antes.get(c) >= 0 && !problemas.has(c)) problemas.set(c, { cuenta: c, fecha: String(l.fecha), saldo: despues.get(c) / 100 });
    });
    return { ok: problemas.size === 0, problemas: [...problemas.values()] };
  }
  const api = { esCuenta, registrar, simularReversion, filasPropias, filaPropiaPorRef, origen, conOrigen, verificar, verificarEspejo, entradasVisibles, saldo, hidratar, asegurar, reindexar, estricto: false, TOL };
  return api;
})();
if (typeof window !== 'undefined') window.Libro = Libro; // los tests lo leen como ctx.Libro

Invariantes.registrar({
  id: 'saldos-libro', titulo: 'Saldos = suma del libro', gravedad: 'grave',
  ayuda: 'El saldo de cada cuenta debe ser la suma de sus movimientos del libro. Si no, algún código movió plata sin dejar rastro: no corrijas a mano, reporta los datos.',
  verificar: estado => Libro.verificar(estado).descuadres.map(f => ({ texto: f.nombre + ': saldo ' + f.guardado + ', libro ' + f.libro, cuenta: f.cuenta })),
});
Invariantes.registrar({
  id: 'espejo-libro', titulo: 'Cada movimiento del libro tiene su registro', gravedad: 'grave',
  ayuda: 'Una entrada del libro apunta a un registro (gasto, ingreso, pago…) que ya no existe: se borró el registro sin devolver la plata, o al revés.',
  verificar: estado => Libro.verificarEspejo(estado).huerfanas.map(h => ({ texto: (h.modulo || 'módulo') + ' · ' + h.cuenta + ': ' + h.monto + ' sin registro (' + h.ref + ')', ref: h.ref, cuenta: h.cuenta })),
});

/* ---- MOVER PLATA ENTRE CUENTAS ---- */
// Todo cambio de saldo de una cuenta con saldo (cuentas y cajitas de las cuentas de ahorro) pasa por sumarFuente /
// descontarFuente / ajustarSaldoCuenta y deja una entrada en S.libro, de modo que el saldo guardado SIEMPRE sea la suma
// del libro. Ningún módulo debe escribir `c.saldo` directamente.
// `opts` (opcional, en ambas): { tipo, desc, origen:{modulo, ref, rev}, fecha } — qué es el movimiento y quién lo originó.
// Sin `origen` queda como 'sin-origen' (o el de Libro.conOrigen).
export const _libroPata = (fuente, monto, opts) => Libro.registrar(fuente, monto, opts);
// Fija el saldo de una cuenta a `nuevoSaldo` (intereses de Nu, chequeo rápido, CDT…) y registra la DIFERENCIA en el
// libro. Devuelve esa diferencia. Es la única forma permitida de asignar un saldo "absoluto".
export function ajustarSaldoCuenta(fuente,nuevoSaldo,opts){
  const c=Fuente.esSubcuenta(fuente)?(S.subcuentas||[]).find(x=>x.id===fuente.split(':')[1]):getCuentaDeFuente(fuente);
  if(!c)return 0;
  nuevoSaldo=redondearCentavos(nuevoSaldo);
  Libro.asegurar(c,fuente);
  const delta=redondearCentavos(nuevoSaldo-(c.saldo||0));
  if(Math.abs(delta)>1e-9)_libroPata(fuente,delta,opts);
  return delta;
}
// Restar plata de una fuente. Antes recortaba el saldo en 0 (y la diferencia se perdía sin avisar); ahora el saldo
// refleja exactamente lo restado, aunque quede negativo — los selectores ya solo ofrecen cuentas con saldo
// suficiente, así que un negativo indica un movimiento mal registrado y se ve en vez de esconderse.
export function descontarFuente(fuente,monto,opts){
  monto=redondearCentavos(monto);
  if(!fuente||!monto)return false;
  if(fuente==='ganancia'){
    // Plata virtual: no salió de ninguna cuenta real, es ganancia futura
    return true;
  }
  if(esFuenteCuenta(fuente)){
    const c=getCuentaDeFuente(fuente);
    if(c){Libro.asegurar(c,fuente);Ui.emitir('materializar-disponible',c);_libroPata(fuente,-monto,opts);return true;}
  } else if(Fuente.esSubcuenta(fuente)){
    const id=fuente.split(':')[1];
    const c=(S.subcuentas||[]).find(x=>x.id===id);
    if(c){
      // FIX: materializarIntereses (nu.js, grupo lazy) sin
      // guard acá — a diferencia del guard que ya existía en firebase-sync.js
      // (arranque), este vive en descontarFuente(), el motor de mover plata
      // usado desde CUALQUIER módulo (Gastos, Encargos, Préstamos) cuando la
      // fuente es una cajita Nu, no solo desde Cuentas. Si nu.js no
      // cargó, se salta la materialización del interés del día (mismo
      // riesgo ya aceptado para mesada/tarjetas: el saldo puede quedar sin
      // el interés de ese día hasta que se visite Cuentas) en vez de tumbar
      // el gasto/movimiento completo con un ReferenceError.
      Libro.asegurar(c,fuente);
      Ui.emitir('materializar-intereses', c);
      _libroPata(fuente,-monto,opts);
      const el=document.getElementById('cs_'+c.id);if(el)el.value=fmtInput(c.saldo);
      return true;
    }
  } else if(Fuente.esTC(fuente)){
    // Para TC: descontar = hacer una compra = aumentar la deuda
    const id=fuente.split(':')[1];
    const tc=(S.tarjetasCredito||[]).find(x=>x.id===id);
    if(tc){tc.deuda=(tc.deuda||0)+monto;return true;}
  }
  return _fuenteHuerfana(fuente);
}
export function sumarFuente(fuente,monto,opts){
  monto=redondearCentavos(monto);
  if(!fuente||!monto)return false;
  if(esFuenteCuenta(fuente)){
    const c=getCuentaDeFuente(fuente);
    if(c){Libro.asegurar(c,fuente);Ui.emitir('materializar-disponible',c);_libroPata(fuente,monto,opts);return true;}
  } else if(Fuente.esSubcuenta(fuente)){
    const id=fuente.split(':')[1];
    const c=(S.subcuentas||[]).find(x=>x.id===id);
    if(c){
      // Ver nota equivalente en descontarFuente() más arriba.
      Libro.asegurar(c,fuente);
      Ui.emitir('materializar-intereses', c);
      _libroPata(fuente,monto,opts);
      const el=document.getElementById('cs_'+c.id);if(el)el.value=fmtInput(c.saldo);
      return true;
    }
  } else if(Fuente.esTC(fuente)){
    // Para TC: sumar = revertir compra = disminuir la deuda
    const id=fuente.split(':')[1];
    const tc=(S.tarjetasCredito||[]).find(x=>x.id===id);
    if(tc){tc.deuda=Math.max(0,(tc.deuda||0)-monto);return true;}
  }
  return _fuenteHuerfana(fuente);
}

// Una fuente que no se pudo aplicar (la cuenta/cajita/TC ya no existe, o es una cuenta de ahorro, que no tiene saldo propio) NO mueve
// plata. Antes callaba: si el otro lado del movimiento sí se aplicaba, la plata se creaba o se perdía sin que nadie se enterara.
// Ahora devuelve false (los callers nuevos lo respetan) y deja el aviso en consola para detectarlo.
export const _huerfanasAvisadas=new Set();
export function _fuenteHuerfana(fuente){
  if(fuente==='alcancia')return true; // la Alcancía se maneja en su propio módulo: aquí no hay saldo que mover
  if(!_huerfanasAvisadas.has(fuente)){_huerfanasAvisadas.add(fuente);try{console.warn('[Plata] fuente sin efecto (no existe o no guarda saldo):',fuente);}catch(_){}}
  return false;
}

/* ---- PLATA: reglas únicas para validar y mover ---- */
// Antes cada módulo comparaba el saldo a su manera (centavos exactos, +0.01, +0.5…) y con su propio mensaje, y cada transferencia
// aplicaba "descontar" y luego "sumar" por separado: si el segundo fallaba, quedaba a medias. Aquí vive la regla única:
//   · Plata.validarSalida(fuente, monto)        → { ok, disponible, motivo }  (compara en centavos; `motivo` es TEXTO plano: toast() y textContent lo pintan seguro; en innerHTML hay que escaparlo)
//   · Plata.validarSalidas([{fuente, monto}])   → { ok, motivo }  suma por fuente antes de comparar (plata dividida entre cuentas)
//   · Plata.resumenSalida(fuente, monto)        → { texto, ok }  el aviso vivo «Saldo disponible» de los formularios
//   · Plata.disponibilidad(fuente, opts)        → { ok, motivo }  ¿esa fuente puede entregar/recibir plata hoy?
//   · Plata.transferir(origen, destino, monto, { og, sinSaldo, permitirArchivada }) → { ok, motivo }  atómica: valida ANTES de tocar.
// Siguen siendo sumarFuente/descontarFuente (y el libro) quienes cambian saldos; Plata solo decide si se puede y los aplica juntos.
export const Plata=(()=>{
  const cent=n=>Math.round((Number(n)||0)*100);
  const tipoDe=f=>{
    if(!f)return null;
    if(f==='ganancia'||f==='alcancia')return'virtual';
    if(esFuenteCuenta(f))return'cuenta';
    if(Fuente.esSubcuenta(f))return'subcuenta';
    if(Fuente.esTC(f))return'tc';
    return null;
  };
  function disponibilidad(fuente,opts){
    const o=opts||{};
    const t=tipoDe(fuente);
    if(!t)return{ok:false,motivo:'Elige una cuenta válida'};
    if(t==='virtual')return{ok:true};
    if(t==='tc'){
      const tc=(S.tarjetasCredito||[]).find(x=>x.id===fuente.split(':')[1]);
      return tc?{ok:true}:{ok:false,motivo:'La tarjeta ya no existe'};
    }
    let cuenta;
    if(t==='cuenta'){
      cuenta=getCuentaDeFuente(fuente);
      if(!cuenta)return{ok:false,motivo:'La cuenta ya no existe'};
      if(!disponibleActivo(cuenta))return{ok:false,motivo:nombreCuenta(cuenta)+' no usa saldo disponible: elige una cajita'};
    }else{
      const subcuenta=(S.subcuentas||[]).find(x=>x.id===fuente.split(':')[1]);
      if(!subcuenta)return{ok:false,motivo:'La cajita ya no existe'};
      if(subcuenta.esCDT)return{ok:false,motivo:'Un CDT no se puede mover como cajita'};
      cuenta=getCuenta(subcuenta.cuentaId);
      if(!cuenta)return{ok:false,motivo:'La cuenta de esa cajita ya no existe'};
    }
    if(cuenta.archivada&&!o.permitirArchivada)return{ok:false,motivo:'"'+nombreCuenta(cuenta)+'" está archivada: reactívala o elige otra cuenta'};
    return{ok:true};
  }
  // ÚNICA regla de "¿alcanza?" de toda la app. `{ok, disponible, motivo}`; `motivo` es TEXTO plano (sin escapar): toast() y textContent lo pintan seguro; si va a innerHTML, escápalo.
  //  · Cuenta/cajita: compara en CENTAVOS contra el saldo disponible. Nunca se permite dejar una cuenta en negativo.
  //  · TC: solo falla si la tarjeta tiene cupo configurado y el cupo disponible no alcanza (sin cupo no hay límite que validar).
  //  · 'ganancia' (plata virtual) y fuente vacía («sin especificar», no mueve plata): siempre ok.
  function validarSalida(fuente,monto){
    if(!fuente||fuente==='ganancia')return{ok:true,disponible:Infinity};
    if(!(Number(monto)>0))return{ok:false,disponible:0,motivo:'Ingresa un monto válido'};
    const t=tipoDe(fuente);
    if(!t)return{ok:false,disponible:0,motivo:'Elige una cuenta válida'};
    const disponible=getSaldoFuente(fuente);
    if(t==='tc'){
      const tc=(S.tarjetasCredito||[]).find(x=>x.id===fuente.slice(3));
      if(tc&&tc.cupo&&cent(monto)>cent(disponible))return{ok:false,disponible,motivo:'Cupo insuficiente en '+fuenteLabel(fuente)+'. Disponible: '+fmt(disponible)};
      return{ok:true,disponible};
    }
    if(disponible===Infinity||cent(monto)<=cent(disponible))return{ok:true,disponible};
    return{ok:false,disponible,motivo:'Saldo insuficiente en '+fuenteLabel(fuente)+'. Disponible: '+fmt(disponible)};
  }
  // Varias salidas a la vez (plata dividida entre cuentas, pagos de varios orígenes…): se SUMA por fuente antes de comparar. Si dos filas
  // sacan de la misma cuenta, cada una por separado puede alcanzar y el total no. [{fuente, monto}] → {ok, motivo, fuente}.
  function validarSalidas(filas){
    const por=new Map();
    (filas||[]).forEach(r=>{if(r&&r.fuente&&Number(r.monto)>0)por.set(r.fuente,(por.get(r.fuente)||0)+Number(r.monto));});
    for(const [fuente,total] of por){
      const v=validarSalida(fuente,total);
      if(!v.ok)return{ok:false,motivo:v.motivo,fuente};
    }
    return{ok:true};
  }
  // Texto vivo para los avisos «Saldo disponible» de los formularios (misma regla que al confirmar). {texto, ok}.
  function resumenSalida(fuente,monto){
    if(!fuente)return{texto:'',ok:true};
    const v=validarSalida(fuente,monto>0?monto:0.01);
    const disp=getSaldoFuente(fuente);
    return{texto:(Fuente.esTC(fuente)?'Cupo disponible: ':'Saldo disponible: ')+fmt(disp),ok:monto>0?v.ok:true};
  }
  /* ---- 4x1000: cuánto cobra esta transferencia. null = no se calcula (apagado, o sin cuenta de origen). ---- */
  const _cuentaDe=f=>{const t=tipoDe(f);return t==='cuenta'?getCuentaDeFuente(f):t==='subcuenta'?getCuenta(((S.subcuentas||[]).find(x=>x.id===f.split(':')[1])||{}).cuentaId):null;};
  const _emisorDe=c=>{if(c.emisor)return c.emisor;const ic=typeof getIconoData==='function'?getIconoData(c.icono):null;return(ic&&ic.emisor)||'propio:'+c.id;};
  function _gmfCalculo(co,kind,monto,fecha){
    const g=S.gmf;
    if(!g||!g.activo||!co||typeof calcularGmf!=='function')return null;
    const ambito=co.producto==='ahorros'?(g.esquema==='consolidado'?'ahorros':co.id):co.producto==='deposito'?'deposito:'+_emisorDe(co):'';
    const mes=fecha.slice(0,7);
    const usado=!ambito?0:(S.libro||[]).reduce((a,l)=>l&&l.gmf&&l.gmf.ambito===ambito&&String(l.fecha).slice(0,7)===mes?a+l.gmf.exento:a,0);
    const r=calcularGmf({monto,destino:kind,usado,bancoAsume:!!co.bancoAsumeGmf,producto:co.producto,compartida:!!co.titularidadCompartida,esCuentaMarcada:g.cuentaMarcada===co.id,esquema:g.esquema||'marcada',anio:+mes.slice(0,4)});
    return{...r,ambito,cuenta:co};
  }
  function gmfDeTransferencia(origen,destino,monto,fecha){
    const co=_cuentaDe(origen),cd=_cuentaDe(destino);
    if(!co||!cd)return null;
    return _gmfCalculo(co,co.id===cd.id||_emisorDe(co)===_emisorDe(cd)?'misma-entidad':'otra-entidad',monto,fecha);
  }
  // Plata que sale de la cuenta hacia afuera (retiro, pago a un tercero): destino 'tercero' o 'efectivo'.
  const _gmfDeSalida=(fuente,destino,monto,fecha)=>{const c=_cuentaDe(fuente);return c?_gmfCalculo(c,destino,monto,fecha):null;};
  const _resumenGmf=g=>g&&(g.cobro>0||g.exento>0)?{cobro:g.cobro,exento:g.exento,ambito:g.ambito,cuenta:g.cuenta.id}:null;
  // Anota el cobro (y lo exento) del mismo movimiento: mismo origen en el libro, así revierte con él.
  function _anotarGmf(origen,gmf,origenLibro){
    if(!gmf||!(gmf.cobro>0||gmf.exento>0))return;
    const marca={...(origenLibro||{}),etiqueta:'4x1000',desc:gmf.cobro>0?'4x1000':'4x1000 (exento)',gmf:{exento:gmf.exento,ambito:gmf.ambito}};
    if(gmf.cobro>0)descontarFuente(origen,gmf.cobro,marca);else _libroPata(fuenteDeCuenta(gmf.cuenta.id),0,marca);
  }
  /* Cobra el 4x1000 de una salida ya descontada. Devuelve lo que hay que guardar en el movimiento (para devolverlo al eliminar). */
  function cobrarSalida(fuente,monto,fecha,destino,origenLibro){
    const g=_gmfDeSalida(fuente,destino,Number(monto),fecha||hoy());
    _anotarGmf(fuente,g,origenLibro);
    const r=_resumenGmf(g);
    return r?{...r,fuente}:null;
  }
  // Varias partes (gasto dividido entre cuentas): devuelve la lista de cobros a guardar en el movimiento, o null.
  function cobrarSalidas(filas,fecha,destino,origenLibro){
    const lista=(filas||[]).map(f=>f&&Number(f.monto)>0?cobrarSalida(f.fuente,f.monto,fecha,destino,origenLibro):null).filter(Boolean);
    return lista.length?lista:null;
  }
  function devolverGmfLista(lista,origenLibro){(lista||[]).forEach(g=>devolverGmf(g,g.fuente,origenLibro));}
  // Igual que validarSalidas, pero cuenta el 4x1000 de cada cuenta (suma por fuente, luego calcula sobre el total).
  function validarSalidasConGmf(filas,fecha,destino){
    const por=new Map();
    (filas||[]).forEach(r=>{if(r&&r.fuente&&Number(r.monto)>0)por.set(r.fuente,(por.get(r.fuente)||0)+Number(r.monto));});
    for(const [fuente,total] of por){
      const g=vistaGmfSalida(fuente,total,fecha,destino),v=validarSalida(fuente,total+(g?g.cobro:0));
      if(!v.ok)return{ok:false,motivo:v.motivo,fuente};
    }
    return{ok:true};
  }
  function vistaGmfSalida(fuente,monto,fecha,destino){
    if(!(Number(monto)>0))return null;
    const g=_gmfDeSalida(fuente,destino,Number(monto),fecha||hoy());
    return g?{cobro:g.cobro,exento:g.exento}:null;
  }

  /* Para avisar antes de confirmar: { cobro, exento } o null si el 4x1000 no aplica. */
  function vistaGmf(origen,destino,monto,fecha){
    if(!(Number(monto)>0))return null;
    const g=gmfDeTransferencia(origen,destino,Number(monto),fecha||hoy());
    return g?{cobro:g.cobro,exento:g.exento}:null;
  }
  function transferir(origen,destino,monto,opts){
    const o=opts||{};
    if(!(Number(monto)>0))return{ok:false,motivo:'Ingresa un monto válido'};
    if(origen===destino)return{ok:false,motivo:'El origen y el destino no pueden ser la misma cuenta'};
    for(const f of [origen,destino]){
      const t=tipoDe(f);
      if(t!=='cuenta'&&t!=='subcuenta')return{ok:false,motivo:'Elige una cuenta o cajita válida'};
      const d=disponibilidad(f,o);
      if(!d.ok)return d;
    }
    const gmf=o.sinGmf?null:gmfDeTransferencia(origen,destino,Number(monto),(o.fecha||hoy())); // sinGmf: reversión, que devuelve el cobro original (devolverGmf)
    if(!o.sinSaldo){const v=validarSalida(origen,Number(monto)+(gmf?gmf.cobro:0));if(!v.ok)return{ok:false,motivo:v.motivo};}
    // Ambos lados existen y pueden operar: recién ahora se toca el saldo (los dos o ninguno).
    descontarFuente(origen,monto,o.origenLibro);
    sumarFuente(destino,monto,o.origenLibro);
    _anotarGmf(origen,gmf,o.origenLibro);
    {const g=_resumenGmf(gmf);return g?{ok:true,gmf:g}:{ok:true};}
  }
  /* Devuelve TODO el 4x1000 que el libro tenga anotado para un registro (mismo `origen` que usó al cobrarse: { origen:{ modulo, ref } }), y libera lo
     exento. Es el inverso de cobrarSalida para los módulos que no guardan el cobro en su registro (tarjeta, préstamos, Spotify, encargos…): como
     el cobro y su reversión llevan `gmf` y el mismo origen, se cuenta el neto por cuenta y por eso no se devuelve dos veces. */
  function devolverGmfDe(origenLibro,fecha){
    const o=origenLibro&&origenLibro.origen;
    if(!o||!o.modulo||!o.ref)return;
    const por=new Map();
    (S.libro||[]).forEach(l=>{
      if(!l||!l.gmf||!l.origen||l.origen.modulo!==o.modulo||l.origen.ref!==o.ref)return;
      const p=por.get(l.cuenta)||{cobro:0,exento:0,ambito:l.gmf.ambito};
      p.cobro-=l.monto||0;p.exento+=l.gmf.exento||0;por.set(l.cuenta,p);
    });
    por.forEach((p,cuenta)=>{
      const cobro=redondearCentavos(p.cobro),marca={origen:{modulo:o.modulo,ref:o.ref,rev:true},etiqueta:'4x1000',desc:'4x1000 (devuelto)',...(fecha?{fecha}:{})};
      if(cobro>0)sumarFuente(cuenta,cobro,{origen:marca.origen,etiqueta:marca.etiqueta,desc:marca.desc,gmf:{exento:0,ambito:p.ambito},...(fecha?{fecha}:{})});
      if(p.exento>0)_libroPata(cuenta,0,{...marca,gmf:{exento:-p.exento,ambito:p.ambito}});
    });
  }
  /* Deshacer el 4x1000 de una transferencia (el `gmf` que devolvió transferir): devuelve el cobro y libera lo exento. */
  function devolverGmf(g,origen,opts){
    if(!g)return;
    const marca={...(opts||{}),etiqueta:'4x1000',desc:'4x1000 (devuelto)'};
    if(g.cobro>0)sumarFuente(origen,g.cobro,marca);
    if(g.exento>0)_libroPata(fuenteDeCuenta(g.cuenta),0,{...marca,gmf:{exento:-g.exento,ambito:g.ambito}});
  }
  return{tipoDe,disponibilidad,validarSalida,validarSalidas,resumenSalida,transferir,devolverGmf,devolverGmfDe,vistaGmf,cobrarSalida,vistaGmfSalida,cobrarSalidas,devolverGmfLista,validarSalidasConGmf,centavos:cent};
})();
if(typeof window!=='undefined')window.Plata=Plata;

// Lista de cuentas que se pueden elegir como origen/destino: las cajitas de cada cuenta de ahorro activa, las demás cuentas
// activas (en el orden en que se crearon) y, si incluirTC, las tarjetas activas. Las archivadas no se ofrecen. getFuentes() y
// getFuentesSinTC() son la misma lista, con y sin TC.
export function _listaFuentes(incluirTC){
  const arr=[];
  const activas=cuentasActivas();
  const activasId=new Set(activas.map(c=>c.id));
  (S.subcuentas||[]).forEach(c=>{
    if(c.esCDT||!activasId.has(c.cuentaId))return;
    arr.push({val:'subcuenta:'+c.id,label:c.nombre+' ('+nombreCuenta(getCuenta(c.cuentaId))+')'});
  });
  activas.filter(disponibleActivo).forEach(c=>arr.push({val:fuenteDeCuenta(c.id),label:c.subcuentas?c.nombre+' (disponible)':c.nombre}));
  if(incluirTC&&seccionActiva('tarjetas'))(S.tarjetasCredito||[]).filter(tc=>(tc.estado||'activa')==='activa').forEach(tc=>arr.push({val:'tc:'+tc.id,label:tc.nombre+' (TC)'}));
  return arr;
}
export function getFuentes(){return _listaFuentes(true);}
export function getFuentesSinTC(){return _listaFuentes(false);}

/* ---- CÓDIGO DE FUENTE: Fuente.parsear y etiquetas ----
   Una «fuente» es el código de dónde sale o a dónde entra la plata: '' (sin especificar), 'alcancia', 'ganancia' (plata virtual),
   'cuenta:ID', 'cajita:ID' o 'tc:ID'. El prefijo se interpreta SOLO acá (Fuente.*), nunca con startsWith/split en cada módulo.
     Fuente.parsear(val) → { tipo: 'vacia'|'alcancia'|'ganancia'|'cuenta'|'cajita'|'tc'|'otra', id }
     Fuente.esCuenta / esCajita / esTC(val) · Fuente.id(val) (la parte tras «:») · Fuente.de(tipo, id) (arma el código)
   Etiquetas (contrato explícito, ya no depende del contexto):
     fuenteTexto(val) → SIEMPRE texto plano. Usar con textContent, toast o dentro de html`` (que lo escapa).
     fuenteHtml(val)  → SIEMPRE HTML seguro (texto escapado; 'ganancia' lleva su ícono). Solo para armar strings de HTML a mano
                        o dentro de raw(); en html`` usar ${raw(fuenteHtml(v))}.
     fuenteLabel(val) → alias de fuenteTexto (compatibilidad). */
export const Fuente = (() => {
  const PREFIJOS = { cuenta: 'cuenta:', subcuenta: 'subcuenta:', tc: 'tc:' };
  const tipoDe = val => {
    if (!val || typeof val !== 'string') return 'vacia';
    if (val === 'alcancia' || val === 'ganancia') return val;
    for (const t in PREFIJOS) if (val.startsWith(PREFIJOS[t])) return t;
    return 'otra';
  };
  return {
    parsear: val => { const tipo = tipoDe(val); return { tipo, id: PREFIJOS[tipo] ? val.slice(PREFIJOS[tipo].length) : '' }; },
    tipo: tipoDe,
    esCuenta: val => tipoDe(val) === 'cuenta',
    esSubcuenta: val => tipoDe(val) === 'subcuenta',
    esTC: val => tipoDe(val) === 'tc',
    id: val => { const t = tipoDe(val); return PREFIJOS[t] ? val.slice(PREFIJOS[t].length) : ''; },
    de: (tipo, id) => (PREFIJOS[tipo] || '') + id,
  };
})();
if (typeof window !== 'undefined') window.Fuente = Fuente;

export function fuenteTexto(val){
  if(!val)return'Sin especificar';
  if(val==='alcancia')return'Alcancía';
  if(val==='ganancia')return'Ganancia (no desembolsada)';
  const f=Fuente.parsear(val);
  if(f.tipo==='cuenta')return nombreCuenta(getCuentaDeFuente(val));
  if(f.tipo==='subcuenta'){
    const c=(S.subcuentas||[]).find(x=>x.id===f.id);
    return c?c.nombre+' ('+nombreCuenta(cuentaDeSubcuenta(c))+')':'Cajita eliminada';
  }
  if(f.tipo==='tc'){
    const tc=(S.tarjetasCredito||[]).find(x=>x.id===f.id);
    return tc?tc.nombre:'Tarjeta de crédito';
  }
  return val;
}
export const _ICONO_GANANCIA='<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ico-inline"><ellipse cx="12" cy="17" rx="8" ry="5"/><path d="M4 17v-4c0-2.76 3.58-5 8-5s8 2.24 8 5v4"/><path d="M4 13c0-2.76 3.58-5 8-5s8 2.24 8 5"/></svg>';
export function fuenteHtml(val){
  return val==='ganancia' ? _ICONO_GANANCIA+' Ganancia (no desembolsada)' : escHtml(fuenteTexto(val));
}
export function fuenteLabel(val){ return fuenteTexto(val); }

/* Clase de «badge» de una fuente. Cada cuenta tiene su propio color, así que la clase se genera por cuenta (bg-cta-<id>) y su regla
   se inyecta una sola vez en <style id="badges-cuentas">: los sitios que escriben class="badge ${fuenteBadgeClass(f)}" no cambian. */
export const _badgesInyectados=new Set();
export function _clasePorCuenta(c){
  const hex=colorCuenta(c);
  const clase='bg-cta-'+String(c.id).replace(/[^a-zA-Z0-9_-]/g,'');
  try{
    if(typeof document!=='undefined'&&document&&typeof document.createElement==='function'&&!_badgesInyectados.has(clase+hex)){
      let estadoActual=document.getElementById('badges-cuentas');
      if(!estadoActual){estadoActual=document.createElement('style');estadoActual.id='badges-cuentas';(document.head||document.documentElement).appendChild(estadoActual);}
      const m=/^#?([0-9a-f]{6})$/i.exec(hex.trim());
      const rgb=m?[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)).join(','):'136,136,128';
      estadoActual.appendChild(document.createTextNode('@layer legado{.'+clase+'{background:rgba('+rgb+',.12);color:'+(m?'#'+m[1]:'var(--text2)')+';}}'));
      _badgesInyectados.add(clase+hex);
    }
  }catch(e){/* sin DOM (tests): la clase se devuelve igual */}
  return clase;
}
export function fuenteBadgeClass(val){
  if(!val)return'bg-blue';
  if(val==='ganancia')return'bg-green';
  if(esFuenteCuenta(val)){const c=getCuentaDeFuente(val);return c?_clasePorCuenta(c):'bg-blue';}
  if(Fuente.esSubcuenta(val)){const c=cuentaDeSubcuenta((S.subcuentas||[]).find(x=>x.id===val.split(':')[1]));return c?_clasePorCuenta(c):'bg-blue';}
  if(Fuente.esTC(val))return'bg-red';
  return'bg-blue';
}

export function poblarFuente(selectId, required=false, incluirTC=true){
  const sel=document.getElementById(selectId);
  if(!sel)return;
  sel.innerHTML=opcionesCuenta({ placeholder: required ? 'Seleccionar cuenta' : 'Sin especificar', tarjetas: incluirTC });
}

export function getSaldoFuente(fuente){
  if(!fuente)return 0;
  if(esFuenteCuenta(fuente)){
    const c=getCuentaDeFuente(fuente);
    if(!c)return 0;
    return esCuentaAhorro(c)?calcC(vistaDisponible(c)).val:(c.saldo||0);
  }
  if(Fuente.esSubcuenta(fuente)){
    const id=fuente.split(':')[1];
    const c=(S.subcuentas||[]).find(x=>x.id===id);
    return c?calcC(c).val:0;
  }
  if(Fuente.esTC(fuente)){
    // TC: retornar el cupo disponible real (cupo - deuda).
    // Si la TC no tiene cupo configurado, retornar Infinity para no bloquear
    // (el gasto en TC no descuenta plata real, solo aumenta la deuda).
    const tcId=fuente.split(':')[1];
    const tc=(S.tarjetasCredito||[]).find(x=>x.id===tcId);
    if(!tc)return 0;
    if(!tc.cupo)return 999999999; // sin cupo configurado: sin restricción
    return Math.max(0,(tc.cupo||0)-(tc.deuda||0));
  }
  return 0;
}
// ¿Se puede sacar `monto` de esta fuente? Un solo lugar para el "Saldo/Cupo insuficiente" que antes
// escribía a mano cada módulo (Gastos, Spotify…) con redacción distinta y, en Spotify, sin escapar el
// nombre de la cuenta. Devuelve {ok:true} o {ok:false, mensaje}, con
// `mensaje` en texto plano (toast() ya no pinta HTML). No toca el DOM ni los saldos.
//  · Cuenta/cajita: falla si el saldo disponible es menor que el monto.
//  · TC: falla solo si la tarjeta tiene cupo configurado y el cupo disponible no alcanza (sin cupo, no
//    hay límite que validar; una TC inexistente tampoco bloquea: eso lo decide quien la busca).
//  · Fuente vacía: ok (el gasto "sin especificar" no mueve plata).
// Comparación estricta (disponible < monto), igual que los módulos que la usaban.

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ FUENTE_CUENTA_PREFIJO, CuentaPantallas, PRODUCTOS_CUENTA, Libro, _libroPata, _huerfanasAvisadas, Plata, Fuente, _ICONO_GANANCIA, _badgesInyectados });
