/* ================================================================
   Escenarios de prueba para Inicio de MisFinanzas
   ----------------------------------------------------------------
   Cada escenario es un respaldo COMPLETO (el mismo formato que exporta la app) que deja Inicio en un estado concreto.
   Las fechas se calculan desde `hoyISO` (por defecto, el día en que corres el generador), porque Inicio depende de meses
   completos, vencimientos y días de historial: un respaldo con fechas fijas se «desfasaría» en pocos días.

   Cada escenario trae `esperar`: textos que Inicio debe mostrar (los usa verificar.js contra la app real).
   ================================================================ */

// La versión del modelo de datos se lee de la app (SCHEMA_BASE en js/core/persistencia.js): un número fijo aquí se desfasa en silencio y la app
// rechaza los respaldos «de una versión anterior» (pasó con el 12 cuando la base ya era 14). Sin migraciones, la actual es la base.
const SCHEMA_VERSION = +(require('node:fs').readFileSync(require('node:path').join(__dirname, '../../js/core/persistencia.js'), 'utf8').match(/export const SCHEMA_BASE\s*=\s*(\d+)/) || [])[1];
if (!SCHEMA_VERSION) throw new Error('No pude leer SCHEMA_BASE de js/core/persistencia.js');

// ---------- fechas ----------
const p2 = n => String(n).padStart(2, '0');
const isoDe = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
function crearFechas(hoyISO) {
  const [y, m, d] = hoyISO.split('-').map(Number);
  const hoyD = new Date(y, m - 1, d, 12);
  return {
    hoy: hoyISO,
    diaHoy: d,
    dia: n => isoDe(new Date(y, m - 1, d + n, 12)),                          // hoy ± n días
    mes: off => isoDe(new Date(y, m - 1 + off, 1, 12)).slice(0, 7),          // 'AAAA-MM' de hoy ± off meses
    // día `dd` del mes (hoy + off meses); en el mes actual nunca pasa de hoy
    mesDia: (off, dd) => { const k = isoDe(new Date(y, m - 1 + off, 1, 12)).slice(0, 7); const tope = off === 0 ? d : 28; return k + '-' + p2(Math.max(1, Math.min(dd, tope))); },
    hoyD,
  };
}

// ---------- constructor de estado ----------
let _n = 0;
const id = pref => (pref || 'x') + (++_n).toString(36) + 'q';

function estadoBase(F) {
  _n = 0;
  return {
    schemaVersion: SCHEMA_VERSION,
    subcuentas: [], personas: [], deudores: [], misDeudas: [],
    mesadas: { papa: { cuotas: {}, pagos: {} }, mama: { cuotas: {}, pagos: {} } },
    spotify: { integrantes: [], costo: 0, fuenteId: '', historial: [] },
    gastosFijos: [], bienes: [], pagosGastosFijos: {}, gastosVar: [], encargos: [], movimientos: [], libro: [],
    modulos: { mesada: true, spotify: true },
    catsVar: [], catsFijo: [],
    cuentas: [{ id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', icono: 'efectivo', color: '#f0b840', saldo: 0 }],
    patrimonioHistorial: [], patrimonioCierres: {},
    tarjetasCredito: [], ingresosFijos: [], alcancia: null,
    config: { proteccionAntiguedad: { diasAviso: 90, diasBloqueo: 365,
      spotify: { operacionesAviso: 2, operacionesBloqueo: 5 }, mesada: { operacionesAviso: 2, operacionesBloqueo: 5 },
      prestamos: { operacionesAviso: 2, operacionesBloqueo: 5 }, encargos: { operacionesAviso: 2, operacionesBloqueo: 5 },
      tarjetas: { operacionesAviso: 2, operacionesBloqueo: 5 }, cuentas: { operacionesAviso: 2, operacionesBloqueo: 5 },
      gastos: { operacionesAviso: 2, operacionesBloqueo: 5 }, alcancia: { operacionesAviso: 2, operacionesBloqueo: 5 },
      plataComprometida: { operacionesAviso: 2, operacionesBloqueo: 5 } } },
  };
}

class Esc {
  constructor(F) { this.F = F; this.S = estadoBase(F); }
  efectivo(saldo) { this.S.cuentas.find(c => c.producto === 'efectivo').saldo = saldo; return this; }
  banco(saldo, nombre = 'Bancolombia') {
    const c = this.S.cuentas.find(x => x.id === 'banco');
    if (c) c.saldo = saldo; else this.S.cuentas.push({ id: 'banco', producto: 'ahorros', nombre, icono: 'banco', color: '#60b0f0', saldo });
    return this;
  }
  // Cuenta de ahorros con subcuentas (como Nu). La tasa EA es de la cuenta.
  ahorro(saldo, tasaEA = 9, nombre = 'Nu') {
    if (!this.S.cuentas.find(x => x.id === 'nu')) this.S.cuentas.push({ id: 'nu', producto: 'ahorros', subcuentas: true, nombre, icono: 'nu', color: '#a060f0', tasaEA, historialTasas: [{ fecha: this.F.dia(-400), tasa: tasaEA }] });
    let k = this.S.subcuentas.find(c => c.id === 'subcuenta1');
    if (!k) { k = { id: 'subcuenta1', cuentaId: 'nu', nombre: 'Ahorro', saldo: 0, fecha: this.F.hoy, cdts: [] }; this.S.subcuentas.push(k); }
    k.saldo = saldo;
    return this;
  }
  // CDT dentro de la cajita: vence en `vencePorDias` (negativo = ya venció).
  cdt(monto, vencePorDias, tasa = 11, inicioHaceDias = 60) {
    if (!this.S.subcuentas.length) this.ahorro(0);
    this.S.subcuentas[0].cdts.push({ id: id('cdt'), monto, tasa, inicio: this.F.dia(-inicioHaceDias), vence: this.F.dia(vencePorDias) });
    return this;
  }
  ingreso(mesOff, dia, monto, desc = 'Sueldo') {
    this.S.movimientos.push({ id: id('mov'), tipo: 'entrada', clase: 'ingreso', fuente: 'cuenta:banco', monto, fecha: this.F.mesDia(mesOff, dia), desc });
    return this;
  }
  gasto(mesOff, dia, monto, cat = 'Alimentación', desc, extra = {}) {
    this.S.gastosVar.push(Object.assign({ id: id('g'), desc: desc || cat, monto, fecha: this.F.mesDia(mesOff, dia), cat, fuente: 'cuenta:banco', clase: 'gasto' }, extra));
    return this;
  }
  // Los `n` meses completos anteriores: un ingreso y un gasto repartido en tres compras. Arreglos = valor por mes (del más reciente al más viejo).
  meses(n, ingreso, gasto) {
    const pick = (v, i) => (Array.isArray(v) ? v[i] : v);
    for (let i = 1; i <= n; i++) {
      const ing = pick(ingreso, i - 1), gas = pick(gasto, i - 1);
      if (ing > 0) this.ingreso(-i, 5, ing);
      if (gas > 0) { const t = Math.round(gas / 3); this.gasto(-i, 8, t, 'Alimentación'); this.gasto(-i, 15, t, 'Transporte'); this.gasto(-i, 22, gas - 2 * t, 'Hogar'); }
    }
    return this;
  }
  // Gasto/ingreso del mes en curso.
  esteMes(ingreso, gasto) {
    if (ingreso > 0) this.ingreso(0, 1, ingreso);
    if (gasto > 0) this.gasto(0, 1, gasto, 'Alimentación', 'Compras del mes');
    return this;
  }
  tarjeta({ nombre = 'Visa', cupo = 5000000, deuda = 0, tasaEA = null, estado = 'activa', ajena = false }) {
    this.S.tarjetasCredito.push({
      id: id('tc'), nombre, cupo, deuda, fechaCorte: 10, fechaPago: 25, color: null, banco: '', franquicia: '', estado, tasaEA,
      saldoInicial: null, pagos: [],
      compras: deuda > 0 ? [Object.assign({ id: id('c'), desc: 'Compras', cat: 'Otro', fecha: this.F.dia(-40), monto: deuda, nota: '', eliminado: false }, ajena ? { _desdePlataComprometida: true } : {})] : [],
    });
    return this;
  }
  yoDebo(nombre, monto, tasaEA = null) {
    this.S.misDeudas.push({ id: id('md'), nombre, tasaEA, movimientos: [{ id: id('m'), tipo: 'recibido', monto, fecha: this.F.dia(-60), nota: 'Préstamo recibido' }] });
    return this;
  }
  meDeben(nombre, monto) {
    this.S.deudores.push({ id: id('d'), nombre, movimientos: [{ id: id('m'), tipo: 'prestamo', monto, fecha: this.F.dia(-45), nota: 'Préstamo' }] });
    return this;
  }
  gastoFijo(nombre, monto, dia, opc = {}) {
    const g = { id: id('gf'), nombre, monto, cat: opc.cat || 'Vivienda' };
    if (dia != null) g.dia = dia;
    this.S.gastosFijos.push(g);
    return g;
  }
  ingresoFijo(nombre, monto, dia, desdeMes = -6) {
    this.S.ingresosFijos.push({ id: id('if'), nombre, monto, dia, desde: this.F.mes(desdeMes), cobros: [] });
    return this;
  }
  // Historial de patrimonio: de `desde` (valor) a hoy (valor), un punto cada `paso` días durante `dias`. `forma(t)` (0→1) permite curvas.
  historial(dias, desde, hasta, paso = 5, forma = t => t) {
    const pts = [];
    for (let d = dias; d >= 0; d -= paso) {
      const t = (dias - d) / dias, v = Math.round(desde + (hasta - desde) * forma(t));
      pts.push({ fecha: this.F.dia(-d), valor: v, valorVisible: v, montoBase: 0 });
    }
    if (pts[pts.length - 1].fecha !== this.F.hoy) pts.push({ fecha: this.F.hoy, valor: hasta, valorVisible: hasta, montoBase: 0 });
    this.S.patrimonioHistorial = pts;
    return this;
  }
  cierres(valores) { // valores[i] = patrimonio al cierre del mes -(i+1)  (del más reciente al más viejo)
    valores.forEach((v, i) => { this.S.patrimonioCierres[this.F.mes(-(i + 1))] = { valor: v, valorVisible: v, base: 0 }; });
    return this;
  }
}



// Patrimonio aproximado del estado (sin intereses): para que el último punto del historial coincida con lo que mostrará Inicio.
Esc.prototype.patrimonio = function () {
  const S = this.S;
  const cuentas = S.cuentas.filter(c => !c.subcuentas).reduce((a, c) => a + (c.saldo || 0), 0);
  const subcuentas = S.subcuentas.reduce((a, k) => a + (k.saldo || 0) + (k.cdts || []).reduce((b, c) => b + c.monto, 0), 0);
  const saldo = d => (d.movimientos || []).reduce((a, m) => a + (['prestamo', 'recibido'].includes(m.tipo) ? m.monto : -m.monto), 0);
  const meDeben = S.deudores.reduce((a, d) => a + Math.max(0, saldo(d)), 0);
  const yoDebo = S.misDeudas.reduce((a, d) => a + Math.max(0, saldo(d)), 0);
  const tc = S.tarjetasCredito.reduce((a, t) => a + (t.deuda || 0), 0);
  return cuentas + subcuentas + meDeben - yoDebo - tc;
};
// Historial que termina en el patrimonio de hoy y empieza en `hoy × factor`.
Esc.prototype.hist = function (dias, factor, paso = 5, forma) {
  const hoyV = this.patrimonio();
  return this.historial(dias, Math.round(hoyV * factor), hoyV, paso, forma);
};

// El libro (S.libro) debe sumar EXACTAMENTE el saldo guardado de cada cuenta y cajita (invariante que save() verifica). Los escenarios fijan
// saldos directos, así que se les añade una entrada de apertura por cuenta con ese saldo. Los intereses de las cajitas los materializa la app.
function cuadrarLibro(S, F) {
  S.libro = Array.isArray(S.libro) ? S.libro : [];
  const apertura = (cuenta, monto) => { if (monto) S.libro.push({ id: 'ap-' + cuenta.replace(':', '-'), fecha: F.dia(-120), cuenta, monto, tipo: 'apertura', desc: 'Saldo de apertura', origen: { modulo: 'cuentas' } }); };
  S.cuentas.filter(c => !c.subcuentas).forEach(c => apertura('cuenta:' + c.id, c.saldo));
  S.subcuentas.forEach(k => apertura('subcuenta:' + k.id, k.saldo));
  return S;
}

// Historial de patrimonio COHERENTE con los movimientos: el patrimonio de cada fecha es el de hoy menos lo que entró y salió después
// (ingresos − gastos). Así «¿Por qué cambió tu patrimonio?» (Análisis) cuadra. Se conservan las fechas de los puntos y el de hoy.
// Interés NETO ya ganado por los CDT hasta `fecha`, con la misma fórmula de la app (`_rendimientoCDTaDias`, js/core/rendimiento.js: no se copia aquí).
// El patrimonio de cada fecha pasada debe llevar solo los intereses acumulados HASTA esa fecha; si llevara los de hoy, «¿Por qué cambió tu
// patrimonio?» dejaría sin explicar justo el interés del período.
let _calcApp = null;
function interesCDTHasta(S, fecha) {
  if (!(S.subcuentas || []).some(k => (k.cdts || []).length)) return 0;
  if (!_calcApp) {
    const path = require('path'), { loadApp } = require('../../tests/support/load-app'), core = f => path.join(__dirname, '..', '..', 'js', 'core', f);
    _calcApp = loadApp([core('core-state.js'), core('calc-helpers.js'), core('rendimiento.js')], { permissive: true });
  }
  const dia = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000;
  return S.subcuentas.reduce((a, k) => a + (k.cdts || []).reduce((b, c) => {
    if (!c.inicio) return b;
    const hasta = c.vence && c.vence < fecha ? c.vence : fecha;
    return b + _calcApp._rendimientoCDTaDias(c, Math.max(0, Math.floor(dia(hasta) - dia(c.inicio))));
  }, 0), 0);
}
function coherenciaHistorial(S) {
  const H = S.patrimonioHistorial;
  if (!Array.isArray(H) || H.length < 2) return S;
  const flujos = [].concat(
    (S.movimientos || []).filter(m => m.tipo === 'entrada' && m.clase === 'ingreso').map(m => ({ f: m.fecha, v: m.monto })),
    (S.gastosVar || []).map(g => ({ f: g.fecha, v: -g.monto })),
    ['papa', 'mama'].reduce((a, par) => a.concat(Object.values(((S.mesadas || {})[par] || {}).pagos || {}).filter(x => x && x.fecha).map(x => ({ f: x.fecha, v: x.monto || 0 }))), []));
  const hoyV = H[H.length - 1].valor;
  S.patrimonioHistorial = H.map(h => {
    const v = Math.round(hoyV - flujos.filter(x => x.f > h.fecha).reduce((a, x) => a + x.v, 0) + interesCDTHasta(S, h.fecha));
    return Object.assign({}, h, { valor: v, valorVisible: v });
  });
  return S;
}

// Si el mes en curso no tiene ningún gasto y el anterior sí, añade uno a ritmo normal (lo que gastó el mes anterior, en proporción al día del mes): «Comparación con el mes anterior» no compara contra un mes vacío.
function gastoMesEnCurso(S, F) {
  const mes = F.hoy.slice(0, 7), prev = F.mes(-1);
  const tot = m => (S.gastosVar || []).filter(g => String(g.fecha).slice(0, 7) === m).reduce((a, g) => a + g.monto, 0);
  if (tot(mes) === 0 && tot(prev) > 0 && (S.movimientos || []).concat(S.gastosVar || []).length) {
    // en compras pequeñas (≤ $400.000): ninguna cuenta como «compra grande».
    const total = Math.max(150000, Math.round(tot(prev) * Math.min(F.diaHoy, 28) / 30 / 1000) * 1000), n = Math.ceil(total / 400000);
    for (let i = 0; i < n; i++) S.gastosVar.push({ id: 'gmc-' + (i + 1), desc: 'Compras del mes', monto: Math.round(total / n), fecha: F.mesDia(0, 1), cat: 'Alimentación', fuente: 'cuenta:banco', clase: 'gasto' });
    // y, si el mes anterior tuvo sueldo y este aún no, el sueldo de este mes (así el historial coherente no «cae» solo por un ingreso que falta).
    const ingPrev = (S.movimientos || []).filter(m => m.tipo === 'entrada' && m.clase === 'ingreso' && String(m.fecha).slice(0, 7) === prev).reduce((a, m) => a + m.monto, 0);
    const ingMes = (S.movimientos || []).filter(m => m.tipo === 'entrada' && m.clase === 'ingreso' && String(m.fecha).slice(0, 7) === mes).length;
    if (ingPrev > 0 && !ingMes) S.movimientos.push({ id: 'imc-1', tipo: 'entrada', clase: 'ingreso', fuente: 'cuenta:banco', monto: ingPrev, fecha: F.mesDia(0, 1), desc: 'Sueldo' });
  }
  return S;
}

// Personas: una sola fuente (S.personas). Todo registro de un módulo (Préstamos, Yo debo, Encargos, Spotify) guarda SOLO `personaId`: el
// nombre y el color salen de la persona (Personas.verificar reporta `copia-guardada` si se guardan copias). Los constructores de
// escenarios arman los registros con el nombre por comodidad; aquí se crea la persona (sin repetir) y se quita la copia.
function vincularPersonas(S, F) {
  S.personas = Array.isArray(S.personas) ? S.personas : [];
  if (S.spotify && Array.isArray(S.spotify.personas)) { S.spotify.integrantes = (S.spotify.integrantes || []).concat(S.spotify.personas); delete S.spotify.personas; }
  const COLORES = ['#60b0f0', '#f0b840', '#a060f0', '#4cc9a0', '#f06080'];
  const norm = n => String(n || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const porNombre = new Map(S.personas.map(p => [norm(p.nombre), p]));
  const persona = (nombre, color) => {
    const k = norm(nombre);
    if (!k) return null;
    if (!porNombre.has(k)) { const p = { id: 'per' + (porNombre.size + 1) + 'q', nombre: String(nombre).trim(), color: color || COLORES[porNombre.size % COLORES.length], creadoEn: F.dia(-60) }; S.personas.push(p); porNombre.set(k, p); }
    return porNombre.get(k);
  };
  const vincular = arr => (arr || []).forEach(x => {
    if (!x) return;
    if (!x.personaId) { const p = persona(x.nombre, x.color); if (p) x.personaId = p.id; }
    delete x.nombre; delete x.color;
  });
  vincular(S.deudores); vincular(S.misDeudas); vincular(S.encargos); vincular(S.spotify && S.spotify.integrantes);
  return S;
}

module.exports = { crearFechas, Esc, id, SCHEMA_VERSION, cuadrarLibro, coherenciaHistorial, gastoMesEnCurso, vincularPersonas };
