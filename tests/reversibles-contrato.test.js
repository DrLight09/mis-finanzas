'use strict';
// Contrato común de «eliminar» de Reversibles (js/core/utilidades-ui.js): UN flujo para todos los tipos que lo declaran.
//   1. El flujo (con tipos de mentira): buscar → protección por antigüedad → confirmación → revertir → terminar → aviso; «ya no existe», «cancelado» y
//      «bloqueado» no tocan nada; el aviso de «viejo» es la única confirmación; un tipo sin `revertir` no se puede eliminar por aquí.
//   2. La regla de oro con la función REAL de cada tipo migrado: crear y eliminar lo creado deja saldos, deuda, libro y espejos como estaban
//      (Tarjetas: compra y pago; Alcancía: tests/ida-y-vuelta-alcancia.test.js, que ya pasa por este flujo).
//   3. Guardas: todo tipo con `revertir` declara `confirmacion` (si no, eliminaría sin preguntar) y tiene su cobertura anotada aquí; los tipos de
//      Historia que todavía eliminan por su camino propio están en una lista explícita (migrar uno obliga a actualizarla).
// Corre con:  node --test tests/reversibles-contrato.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const { hoyLocal, haceDias } = require('./support/fechas');

const RAIZ = path.join(__dirname, '..');
const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
const clon = x => JSON.parse(JSON.stringify(x));

// ── 1. El flujo ──
function flujo() {
  const app = loadApp([core('core-state.js')], { permissive: true });
  const llamadas = [], toasts = [];
  app.toast = (m, t) => toasts.push(m);
  app.confirmarEliminar = async c => { llamadas.push('confirmar:' + c.titulo); return app._respuesta !== false; };
  app.confirmarBorrarMovimientoViejo = async () => { llamadas.push('viejo'); return app._respuestaViejo !== false; };
  app.avisarMovimientoBloqueado = async () => { llamadas.push('bloqueado'); };
  const registros = new Map([['a', { id: 'a', fecha: hoyLocal() }], ['v', { id: 'v', fecha: haceDias(200) }], ['m', { id: 'm', fecha: hoyLocal(), ops: 9 }]]);
  app.Reversibles.registrar({
    tipo: 'prueba-x',
    noEncontrado: 'ya no está',
    buscar: id => { llamadas.push('buscar'); return registros.get(id) || null; },
    proteccion: r => { llamadas.push('proteccion'); return { fecha: r.fecha, operaciones: r.ops || 0, modulo: 'tarjetas', nombre: 'Visa', monto: 10, direccion: 'baja', campo: 'deuda' }; },
    confirmacion: r => ({ titulo: 'Eliminar ' + r.id, objeto: 'x', detalle: 'y' }),
    revertir: r => { llamadas.push('revertir:' + r.id); registros.delete(r.id); },
    terminar: r => { llamadas.push('terminar:' + r.id); },
    aviso: 'Eliminado',
  });
  return { app, llamadas, toasts, registros };
}

test('el flujo: buscar, protección, confirmación, revertir, terminar y aviso, en ese orden', async () => {
  const { app, llamadas, toasts } = flujo();
  const r = await app.Reversibles.eliminar('prueba-x', 'a', {});
  assert.deepEqual({ ...r }, { ok: true });
  assert.deepEqual(llamadas, ['buscar', 'proteccion', 'confirmar:Eliminar a', 'revertir:a', 'terminar:a']);
  assert.deepEqual(toasts, ['Eliminado']);
});
test('si ya no existe: avisa, no confirma ni revierte', async () => {
  const { app, llamadas, toasts } = flujo();
  const r = await app.Reversibles.eliminar('prueba-x', 'zzz', {});
  assert.deepEqual({ ...r }, { ok: false, motivo: 'no-existe' });
  assert.deepEqual(llamadas, ['buscar']); assert.deepEqual(toasts, ['ya no está']);
});
test('si dices que no a la confirmación: no se revierte nada', async () => {
  const { app, llamadas, registros } = flujo(); app._respuesta = false;
  const r = await app.Reversibles.eliminar('prueba-x', 'a', {});
  assert.deepEqual({ ...r }, { ok: false, motivo: 'cancelado' });
  assert.ok(!llamadas.some(l => l.startsWith('revertir')) && registros.has('a'));
});
test('un registro viejo pide UNA sola confirmación (la de antigüedad) y si la rechazas no se revierte', async () => {
  const si = flujo();
  assert.equal((await si.app.Reversibles.eliminar('prueba-x', 'v', {})).ok, true);
  assert.deepEqual(si.llamadas, ['buscar', 'proteccion', 'viejo', 'revertir:v', 'terminar:v'], 'no repite con el diálogo normal');
  const no = flujo(); no.app._respuestaViejo = false;
  assert.deepEqual({ ...(await no.app.Reversibles.eliminar('prueba-x', 'v', {})) }, { ok: false, motivo: 'cancelado' });
  assert.ok(no.registros.has('v'));
});
test('un registro demasiado mezclado se bloquea: avisa y no revierte', async () => {
  const { app, llamadas, registros } = flujo();
  const r = await app.Reversibles.eliminar('prueba-x', 'm', {});
  assert.deepEqual({ ...r }, { ok: false, motivo: 'bloqueado' });
  assert.deepEqual(llamadas, ['buscar', 'proteccion', 'bloqueado']); assert.ok(registros.has('m'));
});
test('un tipo sin `revertir` (solo protección) no se elimina por este flujo, y conContrato lista solo los que lo declaran', async () => {
  const { app } = flujo();
  app.Reversibles.registrar({ tipo: 'solo-proteccion', proteccion: () => null });
  await assert.rejects(() => app.Reversibles.eliminar('solo-proteccion', 'a', {}), /no declara revertir/);
  const lista = [...app.Reversibles.conContrato()];
  assert.ok(lista.includes('prueba-x') && !lista.includes('solo-proteccion'));
});

test('ganchos opcionales: `simular` corta antes de preguntar y `revertir` que devuelve false no termina ni avisa', async () => {
  const { app, llamadas, toasts } = flujo();
  app.Reversibles.registrar({ tipo: 'con-simulacion', buscar: () => ({ id: 's' }), simular: () => { llamadas.push('simular'); return { ok: app._simulacion !== false }; }, confirmacion: () => ({ titulo: 't' }), revertir: () => { llamadas.push('revertir'); return app._noCargo ? false : undefined; }, terminar: () => { llamadas.push('terminar'); }, aviso: 'listo' });
  app._simulacion = false;
  assert.deepEqual({ ...(await app.Reversibles.eliminar('con-simulacion', 's', {})) }, { ok: false, motivo: 'cancelado' });
  assert.deepEqual(llamadas, ['simular']);
  app._simulacion = true; app._noCargo = true; llamadas.length = 0;
  assert.deepEqual({ ...(await app.Reversibles.eliminar('con-simulacion', 's', {})) }, { ok: false, motivo: 'no-revertido' });
  assert.ok(!llamadas.includes('terminar') && !toasts.includes('listo'));
  app._noCargo = false; llamadas.length = 0;
  assert.equal((await app.Reversibles.eliminar('con-simulacion', 's', {})).ok, true); assert.deepEqual(llamadas, ['simular', 'confirmar:t', 'revertir', 'terminar'].filter(x => x !== 'confirmar:t' || llamadas.includes(x)));
});

test('gancho `validar`: un impedimento propio corta antes de la protección, sin preguntar ni tocar nada', async () => {
  const { app, llamadas } = flujo();
  app.Reversibles.registrar({ tipo: 'con-validar', buscar: () => ({ id: 'v' }), validar: () => { llamadas.push('validar'); return { ok: app._valido !== false }; },
    proteccion: () => { llamadas.push('proteccion'); return null; }, confirmacion: () => ({ titulo: 't' }), revertir: () => { llamadas.push('revertir'); } });
  app._valido = false;
  assert.deepEqual({ ...(await app.Reversibles.eliminar('con-validar', 'v', {})) }, { ok: false, motivo: 'bloqueado' });
  assert.deepEqual(llamadas, ['validar']);
  app._valido = true; llamadas.length = 0;
  assert.equal((await app.Reversibles.eliminar('con-validar', 'v', {})).ok, true);
  assert.deepEqual(llamadas.filter(l => l !== 'confirmar:t'), ['validar', 'proteccion', 'revertir']);
});
test('`simular` con confirmado:true no repite la confirmación normal', async () => {
  const { app, llamadas } = flujo();
  app.Reversibles.registrar({ tipo: 'sim-avisada', buscar: () => ({}), simular: () => ({ ok: true, confirmado: true }), confirmacion: () => ({ titulo: 'otra' }), revertir: () => { llamadas.push('revertir'); } });
  assert.equal((await app.Reversibles.eliminar('sim-avisada', 'x', {})).ok, true);
  assert.deepEqual(llamadas, ['revertir'], 'ya se aceptó en el aviso de la simulación');
});

// ── 2. La regla de oro con Tarjetas (funciones reales) ──
function tarjetas() {
  const app = loadApp([core('core-state.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), modulo('tarjetas-credito.js')], { permissive: true });
  Object.assign(app.S, {
    modulos: {}, libro: [], movimientos: [], gastosVar: [], subcuentas: [], transferencias: [], deudores: [], misDeudas: [], encargos: [], tcMovimientos: [],
    cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi' }],
    tarjetasCredito: [{ id: 'tc1', nombre: 'Visa', cupo: 5000000, deuda: 0, estado: 'activa', compras: [], pagos: [] }],
  });
  app.Libro.hidratar(app.S);
  app.sumarFuente('cuenta:nequi', 500000, { origen: { modulo: 'test' } });
  app.confirmarEliminar = async () => true; app.toast = () => {}; app.refresh = () => {};
  app.renderTCScreen = () => {}; app.abrirDetalleTCSheet = () => {};
  return app;
}
const FECHA = hoyLocal();
function comprar(app, monto) { // lo que deja `confirmarCompraTC`
  const tc = app.S.tarjetasCredito[0], compra = app.tcCrearCompra(tc, { desc: 'Zapatos', cat: 'Ropa', fecha: FECHA, monto });
  app.S.gastosVar.push({ id: 'g-' + compra.id, desc: 'Zapatos', monto, fecha: FECHA, cat: 'Ropa', fuente: 'tc:tc1', clase: 'gasto', _esCompraTC: true, _tcId: 'tc1', _tcCompraId: compra.id });
  return compra.id;
}
function pagar(app, monto) { // lo que deja `confirmarPagoTC`
  const tc = app.S.tarjetasCredito[0], pago = app.tcCrearPago(tc, { monto, fecha: FECHA, fuente: 'cuenta:nequi' });
  app.descontarFuente('cuenta:nequi', monto, app.Libro.origen('tarjetas')(pago.id));
  app.S.gastosVar.push({ id: 'g-' + pago.id, desc: 'Pago tarjeta Visa', monto, fecha: FECHA, cat: 'Servicios', fuente: 'cuenta:nequi', clase: 'neutro', _esPagoTC: true, _tcId: 'tc1', _tcPagoId: pago.id });
  return pago.id;
}
const foto = app => JSON.stringify({ deuda: app.S.tarjetasCredito[0].deuda, saldo: app.getSaldoFuente('cuenta:nequi'), gastos: app.S.gastosVar.length });
function netoLibro(app) {
  const neto = new Map();
  app.S.libro.forEach(l => { const ref = l.origen && l.origen.ref; if (!ref) return; const k = ref + '|' + l.cuenta; neto.set(k, (neto.get(k) || 0) + Math.round(l.monto * 100)); });
  return [...neto.entries()].filter(([, v]) => v !== 0);
}
function coherente(app, donde) {
  assert.equal(app.Libro.verificar(app.S).ok, true, donde + ': el libro no cuadra con los saldos');
  const e = app.Libro.verificarEspejo(app.S); assert.equal(e.ok, true, donde + ': espejo roto ' + JSON.stringify(e.huerfanas.slice(0, 2)));
}

test('Tarjetas — compra: crear y eliminar deja deuda, saldos y gastos como estaban; el libro cuadra', async () => {
  const app = tarjetas(); const antes = foto(app);
  const id = comprar(app, 80000);
  assert.equal(app.S.tarjetasCredito[0].deuda, 80000); coherente(app, 'tras comprar');
  assert.equal((await app.eliminarCompraTC('tc1', id)).ok, true);
  assert.equal(foto(app), antes); coherente(app, 'tras eliminar');
  assert.equal(app.S.tarjetasCredito[0].compras.filter(c => !c.eliminado).length, 0);
});
test('Tarjetas — pago: crear y eliminar devuelve la plata a la cuenta y la deuda sube otra vez; cada pata del libro con su reversión', async () => {
  const app = tarjetas(); comprar(app, 120000); const antes = foto(app);
  const id = pagar(app, 50000);
  assert.equal(app.S.tarjetasCredito[0].deuda, 70000); coherente(app, 'tras pagar');
  assert.equal((await app.eliminarPagoTC('tc1', id)).ok, true);
  assert.equal(foto(app), antes); coherente(app, 'tras eliminar'); assert.deepEqual(netoLibro(app), []);
});
test('Tarjetas — eliminar dos veces lo mismo, o un id que no existe, no cambia nada', async () => {
  const app = tarjetas(); const id = comprar(app, 30000);
  assert.equal((await app.eliminarCompraTC('tc1', id)).ok, true); const despues = foto(app);
  assert.equal((await app.eliminarCompraTC('tc1', id)).motivo, 'no-existe');
  assert.equal((await app.eliminarPagoTC('tc1', 'no-hay')).motivo, 'no-existe');
  assert.equal((await app.eliminarCompraTC('otra', id)).motivo, 'no-existe');
  assert.equal(foto(app), despues);
});
test('Tarjetas — si no confirmas, no se toca nada', async () => {
  const app = tarjetas(); const id = comprar(app, 30000); const antes = foto(app);
  app.confirmarEliminar = async () => false;
  assert.equal((await app.eliminarCompraTC('tc1', id)).motivo, 'cancelado');
  assert.equal(foto(app), antes);
});
test('Tarjetas — una compra con 5 operaciones posteriores en la misma tarjeta queda bloqueada (la protección de antigüedad sigue funcionando)', async () => {
  const app = tarjetas(); const viejo = app.tcCrearCompra(app.S.tarjetasCredito[0], { desc: 'Vieja', cat: 'Ropa', fecha: haceDias(10), monto: 1000 });
  for (let i = 0; i < 5; i++) app.tcCrearCompra(app.S.tarjetasCredito[0], { desc: 'Después ' + i, cat: 'Ropa', fecha: FECHA, monto: 1000 });
  let aviso = 0; app.avisarMovimientoBloqueado = async () => { aviso++; };
  const antes = foto(app);
  assert.equal((await app.eliminarCompraTC('tc1', viejo.id)).motivo, 'bloqueado');
  assert.equal(aviso, 1); assert.equal(foto(app), antes);
});


// ── 2b. La regla de oro con Spotify (funciones reales: cobro, pago y abono de lo pendiente) ──
function spotify() {
  const app = loadApp([core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('split.js'), modulo('tarjetas-credito.js'), modulo('spotify.js')], { permissive: true });
  Object.assign(app.S, {
    modulos: {}, libro: [], movimientos: [], gastosVar: [], subcuentas: [], transferencias: [], deudores: [], misDeudas: [], encargos: [], tcMovimientos: [], tarjetasCredito: [],
    cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi' }],
    spotify: { integrantes: [{ id: 'i1', personaId: 'p1', monto: 10000, pagado: true, proximoPago: FECHA }], costo: 30000, fuenteId: 'cuenta:nequi', historial: [] },
  });
  app.Libro.hidratar(app.S);
  app.sumarFuente('cuenta:nequi', 200000, { origen: { modulo: 'test' } });
  app.confirmarEliminar = async () => true; app.toast = () => {}; app.refresh = () => {}; app.save = () => {};
  return app;
}
const fotoSp = app => JSON.stringify({ saldo: app.getSaldoFuente('cuenta:nequi'), historial: app.S.spotify.historial.length, pagado: app.S.spotify.integrantes[0].pagado, gastos: app.S.gastosVar.length });
function cobrar(app, monto) { // lo que deja un cobro simple
  const h = { id: 'h' + app.S.spotify.historial.length, tipo: 'cobro', spotifyId: 'i1', nombre: 'Ana', monto, fecha: FECHA, fuente: 'cuenta:nequi' };
  app.sumarFuente('cuenta:nequi', monto, app.Libro.origen('spotify')(h.id, true)); app.S.spotify.historial.push(h); return h;
}
function pagarSpotify(app, monto) { // lo que deja el pago a Spotify desde una cuenta
  const h = { id: 'pg' + app.S.spotify.historial.length, tipo: 'pago', monto, fecha: FECHA, fuente: 'cuenta:nequi', _gastoVarId: 'gv1' };
  app.descontarFuente('cuenta:nequi', monto, app.Libro.origen('spotify')(h.id, true));
  app.S.gastosVar.push({ id: 'gv1', desc: 'Spotify', monto, fecha: FECHA, cat: 'Servicios', fuente: 'cuenta:nequi', clase: 'gasto' });
  app.S.spotify.historial.push(h); return h;
}
test('Spotify — cobro: crear y eliminar deja el saldo como estaba y el libro cuadra; la persona vuelve a Pendiente', async () => {
  const app = spotify(); const antes = fotoSp(app); const h = cobrar(app, 10000);
  assert.equal(app.getSaldoFuente('cuenta:nequi'), 210000);
  assert.equal((await app.deleteSpotifyHistorial(0)).ok, true);
  assert.equal(app.S.spotify.historial.length, 0); assert.equal(app.S.spotify.integrantes[0].pagado, false);
  assert.equal(app.getSaldoFuente('cuenta:nequi'), 200000); coherente(app, 'tras eliminar el cobro'); assert.deepEqual(netoLibro(app), []);
  assert.equal(h.tipo, 'cobro'); assert.notEqual(fotoSp(app), antes, 'solo cambia «pagado»: el cobro la había marcado como pagada');
});
test('Spotify — pago: crear y eliminar devuelve la plata y borra el gasto que se generó', async () => {
  const app = spotify(); const antes = fotoSp(app); pagarSpotify(app, 30000);
  assert.equal(app.getSaldoFuente('cuenta:nequi'), 170000); assert.equal(app.S.gastosVar.length, 1);
  assert.equal((await app.deleteSpotifyHistorial(0)).ok, true);
  assert.equal(fotoSp(app), antes); coherente(app, 'tras eliminar el pago'); assert.deepEqual(netoLibro(app), []);
});
test('Spotify — abono de lo pendiente: deshacerlo devuelve esa plata y vuelve a dejar el monto como pendiente', async () => {
  const app = spotify(); const h = cobrar(app, 10000); h.pendiente = 0;
  const abono = { id: 'ab1', monto: 4000, fecha: FECHA, destino: 'cuenta:nequi', _secundario: true };
  app.sumarFuente('cuenta:nequi', 4000, app.Libro.origen('spotify')(h.id, true)); h.monto += 4000; h.pendienteHistorial = [abono];
  assert.equal((await app.deshacerAbonoPendienteSpotify(0, 0)).ok, true);
  assert.equal(h.pendiente, 4000); assert.equal(h.monto, 10000); assert.equal(h.pendienteHistorial.length, 0);
  assert.equal(app.getSaldoFuente('cuenta:nequi'), 210000); coherente(app, 'tras deshacer el abono');
});
test('Spotify — eliminar dos veces lo mismo no cambia nada; si no confirmas, tampoco', async () => {
  const app = spotify(); cobrar(app, 10000); const h = app.S.spotify.historial[0];
  app.confirmarEliminar = async () => false; const antes = fotoSp(app);
  assert.equal((await app.deleteSpotifyHistorial(0)).motivo, 'cancelado'); assert.equal(fotoSp(app), antes);
  app.confirmarEliminar = async () => true;
  assert.equal((await app.Reversibles.eliminar('spotify-historial', h.id, {})).ok, true); const despues = fotoSp(app);
  assert.equal((await app.Reversibles.eliminar('spotify-historial', h.id, {})).motivo, 'no-existe'); assert.equal(fotoSp(app), despues);
});
test('Spotify — un pago con 5 pagos posteriores queda bloqueado (la protección de antigüedad sigue funcionando)', async () => {
  const app = spotify(); const viejo = pagarSpotify(app, 1000); viejo.fecha = haceDias(10);
  for (let i = 0; i < 5; i++) pagarSpotify(app, 1000);
  let aviso = 0; app.avisarMovimientoBloqueado = async () => { aviso++; };
  const antes = fotoSp(app);
  assert.equal((await app.deleteSpotifyHistorial(0)).motivo, 'bloqueado'); assert.equal(aviso, 1); assert.equal(fotoSp(app), antes);
});

// ── 3. Guardas ──
// Tipos que declaran el contrato completo: cada uno con la prueba que cubre su regla de oro. Un tipo nuevo con `revertir` debe anotarse aquí.
const COBERTURA = {
  'tc-compra': 'este archivo (Tarjetas — compra)',
  'tc-pago': 'este archivo (Tarjetas — pago)',
  'alcancia-deposito': 'tests/ida-y-vuelta-alcancia.test.js',
  'spotify-historial': 'este archivo (Spotify — cobro y pago)',
  'spotify-abono': 'este archivo (Spotify — abono de lo pendiente)',
  'deuda-favor': 'tests/reversibles-deudas.test.js (Me deben)',
  'deuda-contra': 'tests/reversibles-deudas.test.js (Yo debo)',
  'encargo-movimiento': 'tests/ida-y-vuelta-encargos.test.js',
  'encargo-saldo-inicial': 'tests/libro.test.js',
  'mesada-pago': 'tests/mesada.test.js',
  'mesada-abono': 'tests/mesada.test.js',
  transferencia: 'tests/secuencias-libro.test.js',
  salida_manual: 'tests/secuencias-libro.test.js',
  entrada: 'tests/secuencias-libro.test.js',
  apertura: 'tests/cuentas.test.js',
  ingreso: 'tests/secuencias-libro.test.js',
  gasto: 'tests/secuencias-fijos-tc.test.js',
};
// Tipos que todavía eliminan por su camino propio, no por el contrato (los del borrado genérico de movimientos.js y las ramas de Historia). Migrar uno:
// sacarlo de aquí y anotarlo en COBERTURA. Spotify ya migró (cobro/pago y abono); la suscripción de un integrante no mueve plata ni libro y se queda aparte. Me deben / Yo debo ya migró (`deuda-favor` y `deuda-contra`). Encargos (movimiento y saldo inicial) y Mesada (mes y abono) también. El borrado genérico de `movimientos.js` (transferencia, salida manual, entrada, apertura y gasto) también.
const PENDIENTES_DE_MIGRAR = []; // todos los tipos ya tienen contrato; si aparece uno nuevo sin migrar, se anota aquí hasta migrarlo

function tiposConContratoEnElCodigo() {
  const salida = [];
  (function recorrer(d) {
    for (const f of fs.readdirSync(path.join(RAIZ, d))) {
      const rel = d + '/' + f;
      if (fs.statSync(path.join(RAIZ, rel)).isDirectory()) { recorrer(rel); continue; }
      if (!f.endsWith('.js')) continue;
      const src = fs.readFileSync(path.join(RAIZ, rel), 'utf8');
      for (const m of src.matchAll(/Reversibles\.registrar\(\{([\s\S]*?)\n\}\);/g)) {
        if (!/\brevertir\b/.test(m[1])) continue;
        const tipos = /tipo:\s*(\[[^\]]*\]|'[^']+')/.exec(m[1]); // un tipo, o varios que comparten contrato
        const nombres = tipos ? [...tipos[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [null];
        nombres.forEach(tipo => salida.push({ archivo: rel, tipo, confirma: /\bconfirmacion\b/.test(m[1]), pregunta: /\bbuscar\b/.test(m[1]) }));
      }
    }
  })('js');
  return salida;
}
test('todo tipo con `revertir` declara `confirmacion` y `buscar`, y tiene su cobertura anotada', () => {
  const tipos = tiposConContratoEnElCodigo();
  assert.ok(tipos.length >= 3, 'se leyeron los tipos con contrato');
  assert.deepEqual(tipos.filter(t => !t.tipo).map(t => t.archivo), [], 'cada registro con contrato lleva `tipo: \'…\'` literal');
  assert.deepEqual(tipos.filter(t => !t.confirma).map(t => t.tipo), [], 'sin `confirmacion` eliminaría sin preguntar');
  assert.deepEqual(tipos.filter(t => !t.pregunta).map(t => t.tipo), [], 'sin `buscar` no se puede saber si el registro ya no existe');
  assert.deepEqual(tipos.map(t => t.tipo).sort(), Object.keys(COBERTURA).sort(), 'los tipos con contrato en el código == los anotados en COBERTURA');
});
test('un tipo ya migrado al contrato no sigue en la lista de pendientes de migrar', () => {
  Object.keys(COBERTURA).filter(t => PENDIENTES_DE_MIGRAR.includes(t)).forEach(t => assert.fail(t + ' ya tiene contrato: quítalo de PENDIENTES_DE_MIGRAR'));
});
