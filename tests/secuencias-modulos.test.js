'use strict';
// Secuencias ALEATORIAS que MEZCLAN Préstamos (Me deben, incluido el abono vía encargo), Encargos, Alcancía y Mesada sobre las MISMAS cuentas, vigilando el libro después de CADA paso.
// Cada módulo ya tiene su prueba de «aplicar y revertir» aislada (ida-y-vuelta*.test.js); aquí lo nuevo es el ENTRELAZADO: se crea y se elimina
// en orden cualquiera (no en pila), así que una reversión de un módulo no puede pisar la plata de otro. Se comprueba tras cada paso:
//   · el saldo de cada cuenta == lo que dice un modelo independiente (saldo inicial + efecto de lo que sigue vivo);
//   · el libro cuadra (Libro.verificar) y es coherente con los registros (Libro.verificarEspejo);
// y al eliminar TODO lo que quedó: cada saldo vuelve al inicial, el libro no deja plata neta por ningún ref y no queda ningún registro.
// Limitación conocida (la misma que ida-y-vuelta-*.test.js): el estado de CREACIÓN de Encargos y Alcancía se arma a mano replicando lo que
// escriben sus formularios (que leen el DOM); la ELIMINACIÓN usa las funciones reales de la app. Semilla fija: si falla, se reproduce.
// Corre con:  node --test tests/secuencias-modulos.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('periodo.js'), core('rendimiento.js'), core('split.js'), core('diferencial.js'), core('movimientos.js'),
  modulo('subcuentas.js'), modulo('cuentas.js'), modulo('mesada.js'), modulo('tarjetas-credito.js'), modulo('prestado.js'), modulo('alcancia.js'), modulo('encargos.js')];
const FECHA = require('./support/fechas').hoyLocal(); // de hoy: con una fecha fija la protección por antigüedad cambiaría el resultado con el tiempo
const CUENTAS = ['cuenta:nequi', 'cuenta:efectivo'];
const INICIAL = [500000, 300000];

function entorno() {
  const app = loadApp(ARCHIVOS, { permissive: true });
  Object.assign(app.S, {
    modulos: {}, libro: [], movimientos: [], gastosVar: [], ingresosExtra: [], transferencias: [], subcuentas: [], tcMovimientos: [], misDeudas: [],
    tarjetasCredito: [{ id: 'tc1', nombre: 'Visa', cupo: 5000000, deuda: 0, estado: 'activa', compras: [], pagos: [] }],
    cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi' }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo' }],
    encargos: [{ id: 'e1', nombre: 'Encargo', saldoInicial: 0, cuentaInicial: '', movimientos: [] }],
    deudores: [{ id: 'd1', nombre: 'Ana', color: '', movimientos: [{ id: 'm0', tipo: 'prestamo', monto: 10000000, fecha: '2026-09-01', fuente: 'cuenta:nequi', grupoId: 'g0' }],
      grupos: [{ id: 'g0', nombre: 'Préstamo', fechaInicio: '2026-09-01', estado: 'abierto' }] }],
    alcancia: { saldoRegistrado: 0, depositos: 0, fechaInicio: FECHA, movimientos: [], historial: [] },
  });
  app.Libro.hidratar(app.S);
  app._ensureMesadas(); ['papa', 'mama'].forEach(p => { app.S.mesadas[p].cuotas = { '2000': 1000000 }; }); // cuota > cualquier pago de la prueba: «quedó debiendo» siempre deja pendiente
  CUENTAS.forEach((c, i) => app.sumarFuente(c, INICIAL[i], { origen: { modulo: 'test' } })); // saldo inicial sin ref: no cuenta como movimiento
  app.dialogo = async () => true; app.confirmarEliminar = async () => true; app.avisarMovimientoBloqueado = async () => {};
  app.refresh = () => {}; app.save = () => {}; app.toast = () => {};
  app.TextEncoder = TextEncoder; app.TextDecoder = TextDecoder; app.btoa = btoa; app.atob = atob; // el saldo oculto de la alcancía se ofusca con esto
  return app;
}
const saldosApp = app => CUENTAS.map(c => app.getSaldoFuente(c));
function netoPorRef(app) {
  const neto = new Map();
  app.S.libro.forEach(l => { const ref = l.origen && l.origen.ref; if (!ref) return; const k = ref + '|' + l.cuenta; neto.set(k, (neto.get(k) || 0) + Math.round(l.monto * 100)); });
  return Array.from(neto.entries()).filter(([, v]) => v !== 0).map(([k, v]) => k + '=' + v / 100);
}
const plan = (app, o) => Object.assign({ d: app.S.deudores[0], tipo: 'abono', fecha: FECHA, nota: '', perdon: false, encargo: null, destinos: null, destino: '', tieneExtra: false, extraMonto: 0, extPartes: [] }, o);

async function correrSecuencia(semilla, pasos) {
  const app = entorno();
  let s = semilla, contador = 0;
  const azar = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const elegir = lista => lista[Math.floor(azar() * lista.length)];
  const modelo = INICIAL.slice();
  const delta = (cuenta, valor) => { const d = CUENTAS.map(() => 0); d[CUENTAS.indexOf(cuenta)] += valor; return d; };
  let deudaTc = 0;  // lo que debe la tarjeta según el modelo
  const aplicar = efecto => efecto.forEach((v, i) => { modelo[i] += v; });
  const vivos = []; // { que, efecto: [delta por cuenta], borrar: async () => void }
  const revisar = (paso, que) => {
    assert.deepEqual(saldosApp(app), modelo, `semilla ${semilla}, paso ${paso} (${que}): el saldo no coincide con el modelo`);
    assert.equal(app.S.tarjetasCredito[0].deuda, deudaTc, `semilla ${semilla}, paso ${paso} (${que}): la deuda de la tarjeta no coincide con el modelo`);
    assert.equal(app.Libro.verificar(app.S).ok, true, `semilla ${semilla}, paso ${paso} (${que}): el libro no cuadra con los saldos`);
    // M-11 (spike): el historial de cada cuenta (getMovimientosCuenta, que parte de los espejos de S.movimientos) tiene EXACTAMENTE los montos que dice el
    // libro netos por registro (ref): lo que no se revirtió. Es la «prueba dorada» que permitirá generar el historial desde el libro y quitar los espejos.
    // Se excluye el préstamo de partida del deudor `m0`, armado a mano en entorno() sin pata en el libro.
    CUENTAS.forEach(f => {
      const historial = (app.getMovimientosCuenta(f) || []).map(x => Math.round(x.monto * 100)).filter(c => c !== -1000000000).sort((p, q) => p - q);
      const netos = {};
      app.S.libro.filter(l => l.cuenta === f && l.origen && l.origen.modulo !== 'test').forEach((l, i) => { const k = l.origen.ref || 'sin-ref-' + i; netos[k] = (netos[k] || 0) + Math.round(l.monto * 100); });
      const delLibro = Object.values(netos).filter(v => v !== 0).sort((p, q) => p - q);
      assert.deepEqual(Array.from(historial), delLibro, `semilla ${semilla}, paso ${paso} (${que}): el historial de ${f} no coincide con el libro`);
    });
    const espejo = app.Libro.verificarEspejo(app.S);
    assert.equal(espejo.ok, true, `semilla ${semilla}, paso ${paso} (${que}): espejo roto ${JSON.stringify(espejo.huerfanas.slice(0, 2))}`);
  };
  const sumar = (a, b) => a.map((v, i) => v + b[i]);
  const ultimoDeudor = () => { const d = app.S.deudores[0]; return d.movimientos[d.movimientos.length - 1]; };

  // Cada operación crea con la ruta real (o replicando el formulario) y devuelve cómo se elimina y qué efecto tiene en las cuentas.
  const OPERACIONES = [
    ['préstamo (me deben)', monto => {
      const fuente = elegir(CUENTAS);
      app._aplicarMovimiento(plan(app, { tipo: 'prestamo', monto, montoSalio: monto, hayMargen: false, fuentes: null, fuente }));
      const m = ultimoDeudor();
      return { efecto: delta(fuente, -monto), borrar: async () => app._revertirMovimientoDeudor(app.S.deudores[0], m) };
    }],
    ['abono a una cuenta', monto => {
      const destino = elegir(CUENTAS);
      app._aplicarMovimiento(plan(app, { monto, destino }));
      const m = ultimoDeudor();
      return { efecto: delta(destino, monto), borrar: async () => app._revertirMovimientoDeudor(app.S.deudores[0], m) };
    }],
    ['abono dividido entre cuentas', monto => {
      const a = Math.floor(monto / 200) * 100, b = monto - a;
      app._aplicarMovimiento(plan(app, { monto, destinos: [{ fuente: CUENTAS[0], monto: a }, { fuente: CUENTAS[1], monto: b }] }));
      const m = ultimoDeudor();
      return { efecto: sumar(delta(CUENTAS[0], a), delta(CUENTAS[1], b)), borrar: async () => app._revertirMovimientoDeudor(app.S.deudores[0], m) };
    }],
    ['abono vía encargo (sale del encargo, llega a mi cuenta)', monto => {
      const destino = elegir(CUENTAS);
      app._aplicarMovimiento(plan(app, { monto, destino, encargo: app.S.encargos[0], encargoCuentaSplits: null, encargoCuenta: '' }));
      const m = ultimoDeudor();
      assert.equal(m._viaEncargo, true, 'el abono debe haber ido por la ruta del encargo');
      return { efecto: delta(destino, monto), borrar: async () => app._revertirMovimientoDeudor(app.S.deudores[0], m) };
    }],
    ['mesada: pago a una cuenta', monto => {
      const destino = elegir(CUENTAS), parent = elegir(['papa', 'mama']), key = (2000 + (++contador)) + '-0';
      assert.equal(app.mesadaRegistrarPago({ parent, key, monto, fecha: FECHA, nota: '', destino }).ok, true);
      return { efecto: delta(destino, monto), borrar: () => app.mesadaBorrarPago(parent, key) };
    }],
    ['mesada: pago dividido entre dos cuentas', monto => {
      const parent = elegir(['papa', 'mama']), key = (2000 + (++contador)) + '-0', a = Math.floor(monto / 200) * 100, b = monto - a;
      const r = app.mesadaRegistrarPago({ parent, key, monto, fecha: FECHA, nota: '', destino: '', splitMode: true, splits: [{ fuente: CUENTAS[0], monto: a }, { fuente: CUENTAS[1], monto: b }] });
      assert.equal(r.ok, true);
      return { efecto: sumar(delta(CUENTAS[0], a), delta(CUENTAS[1], b)), borrar: () => app.mesadaBorrarPago(parent, key) };
    }],
    ['mesada: pago parcial y luego abono del pendiente', monto => {
      const parent = elegir(['papa', 'mama']), key = (2000 + (++contador)) + '-0', d1 = elegir(CUENTAS), d2 = elegir(CUENTAS), abono = Math.max(100, Math.floor(monto / 200) * 100);
      assert.equal(app.mesadaRegistrarPago({ parent, key, monto, fecha: FECHA, nota: '', destino: d1, quedaDebiendo: true }).ok, true);
      assert.equal(app.mesadaAbonarPendiente({ parent, key, monto: abono, fecha: FECHA, nota: '', destino: d2 }).ok, true);
      return { efecto: sumar(delta(d1, monto), delta(d2, abono)), borrar: () => app.mesadaBorrarPago(parent, key) };
    }],
    ['encargo: «Yo puse la plata»', monto => {
      const fuente = elegir(CUENTAS), id = 'mov-mia-' + (++contador);
      app.S.encargos[0].movimientos.push({ id, tipo: 'salida', desc: 'Compra', monto, fecha: FECHA, _miaCuentaSale: fuente, ts: contador });
      app.descontarFuente(fuente, monto, app.Libro.origen('encargos')(id));
      app.S.movimientos.push({ id: 'esp-' + id, tipo: 'transferencia', fuente, _encargoMovimientoId: id, clase: 'neutro', _esIntercambioEncargo: true, _intercambioSalida: true, _secundario: true, monto, fecha: FECHA, desc: 'Yo puse la plata: Compra' });
      return { efecto: delta(fuente, -monto), borrar: () => app.deleteMovimientoEncargo('e1', id) };
    }],
    ['encargo: «Me lo regalaron» (traspaso a mi cuenta)', monto => {
      const destino = elegir(CUENTAS), id = 'mov-traspaso-' + (++contador);
      app.S.encargos[0].movimientos.push({ id, tipo: 'salida', desc: 'Regalo', monto, cuenta: '', fecha: FECHA, nota: 'Traspaso a cuenta propia', _traspasoEncargo: true, _destino: destino, ts: contador });
      app.sumarFuente(destino, monto, app.Libro.origen('encargos')(id));
      app.S.movimientos.push({ id: 'esp-' + id, tipo: 'entrada', fuente: destino, monto, fecha: FECHA, desc: 'Regalo (de encargo)', _encargoMovimientoId: id, clase: 'ingreso', _esExtraIngreso: true });
      return { efecto: delta(destino, monto), borrar: () => app.deleteMovimientoEncargo('e1', id) };
    }],
    ['encargo: compra pagada con tarjeta (la plata del encargo llega a mi cuenta y sube la deuda de la tarjeta)', monto => {
      const destino = elegir(CUENTAS), id = 'mov-tc-' + (++contador), tc = app.S.tarjetasCredito[0];
      app.S.encargos[0].movimientos.push({ id, tipo: 'salida', desc: 'Compra pagada con TC: Zapatos', monto, cuenta: '', fecha: FECHA, nota: 'Compra de encargo pagada con TC', _esTcEncargo: true, _encargoId: 'e1', _destino: destino, _tcId: tc.id, _tcMonto: monto, _dijoMonto: monto, _destinoMonto: monto, ts: contador });
      app.sumarFuente(destino, monto, app.Libro.origen('encargos')(id));
      app.S.movimientos.push({ id: 'esp-' + id, tipo: 'entrada', fuente: destino, _encargoMovimientoId: id, clase: 'neutro', _esTcEncargo: true, monto, fecha: FECHA, desc: 'TC encargo: Zapatos', ts: contador });
      tc.deuda = (tc.deuda || 0) + monto;
      app.S.tcMovimientos.push({ id: 'tcm-' + id, tcId: tc.id, tipo: 'cargo_encargo', desc: 'Compra encargo: Zapatos', monto, fecha: FECHA, encargoId: 'e1', _encargoMovimientoId: id });
      return { efecto: delta(destino, monto), deudaTc: monto, borrar: () => app.deleteMovimientoEncargo('e1', id) };
    }],
    ['mesada: pago con plata que ya estaba guardada en un encargo', monto => {
      const destino = elegir(CUENTAS), parent = elegir(['papa', 'mama']), key = (2000 + (++contador)) + '-0', encargo = app.S.encargos[0], idEntrada = 'ent-enc-' + contador;
      // La plata ajena que ya tenía el encargo (sin cuenta, no es de nadie de las cuentas propias): lo justo para cubrir este pago aunque otras salidas ya la hayan usado.
      const disponible = app.mesadaDisponibleEncargo('e1', '').disponible;
      encargo.movimientos.push({ id: idEntrada, tipo: 'entrada', desc: 'Plata guardada', monto: Math.max(0, monto - disponible), cuenta: '', fecha: FECHA, ts: contador });
      assert.equal(app.mesadaRegistrarPago({ parent, key, monto, fecha: FECHA, nota: '', destino, encargo: { id: 'e1', cuentaSel: '' } }).ok, true);
      return { efecto: delta(destino, monto), borrar: () => { app.mesadaBorrarPago(parent, key); encargo.movimientos = encargo.movimientos.filter(m => m.id !== idEntrada); } };
    }],
    ['alcancía: depósito desde una cuenta', monto => {
      const fuente = elegir(CUENTAS), id = 'dep-' + (++contador), a = app.S.alcancia;
      app.S.transferencias.push({ id, fecha: FECHA, origen: fuente, destino: 'alcancia', monto, desc: 'Depósito en alcancía', _esAlcancia: true, _secundario: true, _origenSeccion: 'Alcancía', ts: contador });
      app.descontarFuente(fuente, monto, app.Libro.origen('alcancia')(id));
      a.saldoRegistrado += monto; a.depositos += 1;
      a.movimientos.push({ id, monto, tipo: 'yo_cuenta', fuenteOrigen: fuente, desc: 'Depósito en alcancía', fecha: FECHA, ts: contador });
      return { efecto: delta(fuente, -monto), borrar: () => app.alcanciaEliminarDeposito(id) };
    }],
  ];

  for (let paso = 1; paso <= pasos; paso++) {
    if (vivos.length && azar() < 0.4) {
      const i = Math.floor(azar() * vivos.length), v = vivos[i];
      await v.borrar();
      vivos.splice(i, 1); aplicar(v.efecto.map(x => -x)); deudaTc -= v.deudaTc || 0; revisar(paso, 'eliminar ' + v.que);
    } else {
      const [que, crear] = elegir(OPERACIONES), monto = (1 + Math.floor(azar() * 99)) * 100; // 100 … 9.900
      const r = crear(monto);
      vivos.push({ que, efecto: r.efecto, deudaTc: r.deudaTc, borrar: r.borrar }); aplicar(r.efecto); deudaTc += r.deudaTc || 0; revisar(paso, que);
    }
  }
  // Se elimina TODO lo que quedó, en orden aleatorio: los saldos vuelven al inicial y el libro no deja plata neta por ningún ref.
  while (vivos.length) {
    const i = Math.floor(azar() * vivos.length), v = vivos[i];
    await v.borrar(); vivos.splice(i, 1); aplicar(v.efecto.map(x => -x)); deudaTc -= v.deudaTc || 0;
  }
  assert.equal(app.S.tarjetasCredito[0].deuda, 0, `semilla ${semilla}: la tarjeta no volvió a deuda 0 tras eliminar todo`);
  assert.equal(app.S.tcMovimientos.length, 0, 'no queda ningún cargo de encargo en el historial de la tarjeta');
  assert.deepEqual(saldosApp(app), INICIAL, `semilla ${semilla}: tras eliminar todo los saldos no vuelven al inicial`);
  assert.equal(JSON.stringify(netoPorRef(app)), '[]', `semilla ${semilla}: quedó plata neta en el libro tras eliminar todo`);
  assert.equal(app.S.encargos[0].movimientos.length + app.S.movimientos.length + app.S.transferencias.length + app.S.alcancia.movimientos.length, 0, 'no queda ningún registro de encargos ni alcancía');
  assert.equal(app.S.deudores[0].movimientos.length, 1, 'del deudor solo queda su préstamo inicial');
  assert.deepEqual(['papa', 'mama'].map(p => Object.keys(app.S.mesadas[p].pagos).length), [0, 0], 'no queda ningún mes de mesada registrado');
  assert.equal(app.Libro.verificarEspejo(app.S).ok, true);
  assert.equal(app.Libro.verificar(app.S).ok, true);
}

for (const semilla of [3, 77, 2026, 90210, 424242, 1234567, 31337, 8675309]) {
  test('secuencia aleatoria que mezcla Préstamos, Encargos (con tarjeta), Alcancía y Mesada (con plata de encargo), semilla ' + semilla + ': saldos, libro y espejo coherentes en cada paso', async () => {
    await correrSecuencia(semilla, 120);
  });
}
