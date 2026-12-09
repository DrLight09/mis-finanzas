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

// ── 2. La regla de oro con Tarjetas (funciones reales) ──
function tarjetas() {
  const app = loadApp([core('core-state.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), modulo('tarjetas-credito.js')], { permissive: true });
  Object.assign(app.S, {
    modulos: {}, libro: [], movimientos: [], gastosVar: [], cajitas: [], transferencias: [], deudores: [], misDeudas: [], encargos: [], tcMovimientos: [],
    cuentas: [{ id: 'nequi', tipo: 'billetera', nombre: 'Nequi' }],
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

// ── 3. Guardas ──
// Tipos que declaran el contrato completo: cada uno con la prueba que cubre su regla de oro. Un tipo nuevo con `revertir` debe anotarse aquí.
const COBERTURA = {
  'tc-compra': 'este archivo (Tarjetas — compra)',
  'tc-pago': 'este archivo (Tarjetas — pago)',
  'alcancia-deposito': 'tests/ida-y-vuelta-alcancia.test.js',
};
// Tipos que todavía eliminan por su camino propio, no por el contrato (los del borrado genérico de movimientos.js y las ramas de Historia). Migrar uno:
// sacarlo de aquí y anotarlo en COBERTURA. Spotify (3 flujos: pago, abono pendiente y suscripción) es el siguiente.
const PENDIENTES_DE_MIGRAR = ['entrada', 'apertura', 'salida_manual', 'gasto', 'transferencia', 'prestamo', 'abono', 'spotify', 'spotify-abono', 'encargo'];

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
        const tipo = /tipo:\s*'([^']+)'/.exec(m[1]);
        salida.push({ archivo: rel, tipo: tipo && tipo[1], confirma: /\bconfirmacion\b/.test(m[1]), pregunta: /\bbuscar\b/.test(m[1]) });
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
