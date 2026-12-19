'use strict';
// tests/mesada.test.js — Mesada: reglas de dominio (registrar, abonar, borrar) y capa de pantalla.
// Un archivo por sección de la app. Cada bloque `describe` es lo que antes era un archivo suelto.
// Corre con:  node --test tests/mesada.test.js   (o todo: npm test)
const { describe } = require('node:test');

describe('mesada-reglas', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const ROOT = process.env.MIS_FINANZAS_ROOT || path.join(__dirname, '..');
  const CORE = process.env.MIS_FINANZAS_CORE_DIR || path.join(ROOT, 'js', 'core');
  const MODS = process.env.MIS_FINANZAS_MODULES_DIR || path.join(ROOT, 'js', 'modules');

  const clone = o => JSON.parse(JSON.stringify(o));

  // Encargos real es otro grupo lazy: acá se simula SOLO su API pública (la misma que
  // consulta mesada.js (Parte 1) con guards typeof), sobre S.encargos.
  function stubEncargos(ctx) {
    const movimiento = (encargo, cuenta) => (encargo.movimientos || []).reduce((a, m) => {
      if ((m.cuenta || '') !== (cuenta || '')) return a;
      return a + (m.tipo === 'entrada' ? m.monto : -m.monto);
    }, 0);
    ctx.getEncargo = id => (ctx.S.encargos || []).find(e => e.id === id);
    ctx.encargoSaldo = encargo => (encargo.movimientos || []).reduce((a, m) => a + (m.tipo === 'entrada' ? m.monto : -m.monto), 0);
    ctx._getEncargoSaldoEnCuenta = (encargo, cuenta) => movimiento(encargo, cuenta);
    ctx._getEncargoSaldoSinCuenta = encargo => movimiento(encargo, '');
    ctx._getEncargoSaldoPorCuenta = encargo => {
      const set = new Set((encargo.movimientos || []).map(m => m.cuenta).filter(Boolean));
      return [...set].map(c => ({ cuenta: c, label: c, saldo: movimiento(encargo, c) }));
    };
  }

  function fresh({ nequi = 0, efectivo = 0, encargos = [], extra = {} } = {}) {
    const ctx = loadApp([
      path.join(CORE, 'core-state.js'), path.join(CORE, 'periodo.js'), path.join(CORE, 'rendimiento.js'),
      path.join(CORE, 'calc-helpers.js'),
      path.join(CORE, 'cuenta-efectos.js'),
      path.join(CORE, 'split.js'),          // mesada.js registra su widget de split al cargar
      path.join(CORE, 'movimientos.js'),    // mesada.js se registra como dueño de sus movimientos (registrarDueno)
      path.join(MODS, 'mesada.js'),         // reglas (Parte 1) + pantalla (Parte 2); solo se ejercitan las reglas
    ]);
    Object.assign(ctx.S, {
      cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: nequi }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: efectivo }],
      movimientos: [],
      encargos,
      personas: Object.entries(PERS).map(([id, nombre]) => ({ id, nombre })),
      ...extra,
    });
    stubEncargos(ctx);
    return ctx;
  }

  const saldo = (ctx, id) => ctx.S.cuentas.find(c => c.id === String(id).replace('cuenta:', '')).saldo;
  // El nombre de un encargo es el de su persona (única fuente): cada encargo de prueba trae su persona en S.personas.
  const PERS = {};
  const encargo = (id, nombre, movimientos) => { PERS['p' + id] = nombre; return { id, personaId: 'p' + id, movimientos: movimientos }; };
  const entrada = (monto, cuenta = '') => ({ id: 'm' + monto + cuenta, tipo: 'entrada', monto, cuenta });
  const pago = (ctx, over = {}) => ctx.mesadaRegistrarPago({
    parent: 'papa', key: '2026-3', monto: 80000, fecha: '2026-04-05', nota: '', destino: '', ...over,
  });

  /* ── Registrar pago: forma de lo guardado (no cambió respecto a antes) ── */

  test('registrar — a una cuenta: sube el saldo, deja espejo automático y guarda la forma de siempre', () => {
    const ctx = fresh({ nequi: 1000 });
    const r = pago(ctx, { destino: 'cuenta:nequi', nota: 'n' });
    assert.equal(r.ok, true);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 81000);
    const info = ctx.getMesadaData('papa')['2026-3'];
    assert.deepEqual(Object.keys(info).sort(), ['_movimientoSecId', 'destino', 'fecha', 'monto', 'nota']);
    assert.equal(ctx.S.movimientos.length, 0, 'ya no hay espejo en S.movimientos: la fila la describe el libro (M-11)');
    const fila = ctx.Libro.filasPropias(ctx.S).find(f => f.ref === info._movimientoSecId);
    assert.ok(fila && fila.etiqueta === 'Mesada' && fila.monto === 80000 && fila.cuenta === 'cuenta:nequi');
    assert.equal(fila.desc, 'Mesada — Papá · Abr 2026');
    assert.equal(fila.fecha, '2026-04-05');
  });

  test('registrar — "no especificar / lo gasté": ningún saldo ni espejo, y cuenta como recibido', () => {
    const ctx = fresh({ nequi: 1000 });
    pago(ctx, { destino: '' });
    assert.equal(saldo(ctx, 'cuenta:nequi'), 1000);
    assert.equal(ctx.S.movimientos.length, 0);
    assert.deepEqual(clone(ctx.getMesadaData('papa')['2026-3']), { monto: 80000, fecha: '2026-04-05', destino: '', nota: '' });
  });

  test('registrar — dividido: cada fuente suma lo suyo con su espejo; lo sin asignar no mueve nada', () => {
    const ctx = fresh();
    const r = pago(ctx, { splitMode: true, splits: [{ fuente: 'cuenta:nequi', monto: 50000 }, { fuente: 'cuenta:efectivo', monto: 20000 }] });
    assert.equal(r.ok, true);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 50000);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 20000);
    const info = ctx.getMesadaData('papa')['2026-3'];
    assert.equal(info.destino, '');
    assert.equal(info.monto, 80000);
    assert.ok(info.splits.every(s => s._movimientoSecId));
    assert.equal(ctx.Libro.filasPropias(ctx.S).length, 2);
  });

  test('registrar — dividido que excede el monto se rechaza sin tocar nada', () => {
    const ctx = fresh();
    const antes = clone(ctx.S);
    const r = pago(ctx, { splitMode: true, splits: [{ fuente: 'cuenta:nequi', monto: 90000 }] });
    assert.deepEqual([r.ok, r.motivo], [false, 'split-excede']);
    assert.deepEqual(clone(ctx.S), antes);
  });

  test('registrar — datos incompletos', () => {
    const ctx = fresh();
    assert.equal(pago(ctx, { monto: 0 }).motivo, 'datos-incompletos');
    assert.equal(pago(ctx, { parent: '' }).motivo, 'datos-incompletos');
  });

  test('registrar — "quedó debiendo" usa la cuota del AÑO del mes, no la del año visible', () => {
    const ctx = fresh();
    ctx.mesadaFijarAnioVista(2030);
    ctx._ensureMesadas();
    ctx.S.mesadas.papa.cuotas = { '2025': 90000, '2026': 100000 };
    const r = pago(ctx, { key: '2025-3', monto: 60000, quedaDebiendo: true });
    assert.equal(r.pendiente, 30000);
    const info = ctx.getMesadaData('papa')['2025-3'];
    assert.deepEqual(clone([info.cuotaEsperada, info.pendiente, info.pendienteHistorial]), [90000, 30000, []]);
  });

  test('registrar — monto menor a la cuota SIN marcar el toggle no genera deuda', () => {
    const ctx = fresh();
    ctx._ensureMesadas(); ctx.S.mesadas.papa.cuotas = { '2026': 90000 };
    pago(ctx, { monto: 60000, quedaDebiendo: false });
    assert.equal(ctx.getMesadaData('papa')['2026-3'].pendiente, undefined);
  });

  /* ── Pagar con plata de un encargo ───────────────────────────────── */

  test('encargo — descuenta del encargo, suma a la cuenta destino y marca sumado', () => {
    const ctx = fresh({ encargos: [encargo('e1', 'Plata de papá', [entrada(100000, 'cuenta:nequi')])] });
    const r = pago(ctx, { destino: 'cuenta:nequi', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    assert.equal(r.ok, true);
    const info = ctx.getMesadaData('papa')['2026-3'];
    assert.deepEqual(clone(info.origenEncargo), { encargoId: 'e1', movimientoId: info.origenEncargo.movimientoId, nombre: 'Plata de papá', sumado: true });
    assert.equal(ctx.encargoSaldo(ctx.S.encargos[0]), 20000);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 80000);
  });

  test('encargo — saldo insuficiente se rechaza sin dejar rastro', () => {
    const ctx = fresh({ encargos: [encargo('e1', 'Papá', [entrada(10000, 'cuenta:nequi')])] });
    const antes = clone(ctx.S);
    const r = pago(ctx, { destino: 'cuenta:nequi', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    assert.deepEqual([r.ok, r.motivo, r.disponible, r.encargoNombre], [false, 'encargo-insuficiente', 10000, 'Papá']);
    assert.deepEqual(clone(ctx.S), antes);
  });

  test('encargo inexistente se rechaza', () => {
    const ctx = fresh();
    assert.equal(pago(ctx, { encargo: { id: 'nope', cuentaSel: '' } }).motivo, 'encargo-invalido');
  });

  test('REGRESIÓN bug 1 — encargo + dividido que excede NO deja la salida huérfana en el encargo', () => {
    // Antes: la salida se agregaba al encargo ANTES de validar el split; si fallaba, quedaba
    // descontada y al reintentar se descontaba dos veces.
    const ctx = fresh({ encargos: [encargo('e1', 'Papá', [entrada(200000, 'cuenta:nequi')])] });
    const antes = clone(ctx.S);
    const r = pago(ctx, { splitMode: true, splits: [{ fuente: 'cuenta:nequi', monto: 99999 }], encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    assert.equal(r.motivo, 'split-excede');
    assert.deepEqual(clone(ctx.S), antes);
    assert.equal(ctx.encargoSaldo(ctx.S.encargos[0]), 200000);
  });

  test('encargo sin destino: la salida del encargo existe pero sumado=false y no sube ningún saldo', () => {
    const ctx = fresh({ encargos: [encargo('e1', 'Papá', [entrada(100000)])] });
    pago(ctx, { destino: '', encargo: { id: 'e1', cuentaSel: '' } });
    assert.equal(ctx.getMesadaData('papa')['2026-3'].origenEncargo.sumado, false);
    assert.equal(saldo(ctx, 'cuenta:nequi'), 0);
    assert.equal(ctx.encargoSaldo(ctx.S.encargos[0]), 20000);
  });

  /* ── Abonar lo pendiente ──────────────────────────────────────────── */

  function conPendiente(ctx) {
    ctx._ensureMesadas(); ctx.S.mesadas.papa.cuotas = { '2026': 80000 };
    pago(ctx, { monto: 60000, destino: 'cuenta:nequi', quedaDebiendo: true });
  }

  test('abonar — suma al monto, resta del pendiente y guarda el abono en el historial', () => {
    const ctx = fresh();
    conPendiente(ctx);
    const r = ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 5000, fecha: '2026-05-01', nota: '', destino: 'cuenta:efectivo' });
    assert.deepEqual([r.ok, r.pendiente], [true, 15000]);
    const info = ctx.getMesadaData('papa')['2026-3'];
    assert.deepEqual([info.monto, info.pendiente, info.pendienteHistorial.length], [65000, 15000, 1]);
    assert.equal(saldo(ctx, 'cuenta:efectivo'), 5000);
  });

  test('abonar — recorta al pendiente si se pasa', () => {
    const ctx = fresh();
    conPendiente(ctx);
    const r = ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 999999, fecha: '2026-05-01', destino: 'cuenta:nequi' });
    assert.deepEqual([r.pendiente, r.monto], [0, 20000]);
    assert.equal(ctx.getMesadaData('papa')['2026-3'].monto, 80000);
  });

  test('abonar — mes sin pendiente se rechaza', () => {
    const ctx = fresh();
    pago(ctx, { destino: 'cuenta:nequi' });
    assert.equal(ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 1, destino: '' }).motivo, 'sin-pendiente');
  });

  test('abonar con encargo insuficiente se rechaza sin tocar nada', () => {
    const ctx = fresh({ encargos: [encargo('e1', 'Papá', [entrada(1000, 'cuenta:nequi')])] });
    conPendiente(ctx);
    const antes = clone(ctx.S);
    const r = ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 5000, destino: 'cuenta:nequi', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    assert.equal(r.motivo, 'encargo-insuficiente');
    assert.deepEqual(clone(ctx.S), antes);
  });

  test('marcar como pendiente: retroactivo, y rechaza un mes ya completo', () => {
    const ctx = fresh();
    ctx._ensureMesadas(); ctx.S.mesadas.papa.cuotas = { '2026': 80000 };
    pago(ctx, { monto: 60000 });
    assert.equal(ctx.mesadaMarcarPendiente('papa', '2026-3').pendiente, 20000);
    pago(ctx, { key: '2026-4', monto: 80000 });
    assert.equal(ctx.mesadaMarcarPendiente('papa', '2026-4').motivo, 'completo');
  });

  /* ── Borrar y deshacer: ida y vuelta EXACTA ───────────────────────── */

  // El libro (S.libro) nunca borra: registrar y deshacer deja un par entrada + reversión. Lo que se exige es que S quede
  // exactamente igual SALVO el libro, y que lo que el libro sumó después de `antes` neto a cero por cuenta.
  // El saldo de cuentas y cajitas es derivado del libro (no se serializa): `sinLibro` compara la forma guardada y `saldosDe` los saldos derivados.
  const sinLibro = S => { const c = clone(S); delete c.libro; return c; };
  const saldosDe = S => JSON.stringify([(S.cuentas || []).map(x => [x.id, x.saldo]), (S.subcuentas || []).map(x => [x.id, x.saldo])]);
  function netoLibroDesde(S, n) {
    const neto = {};
    (S.libro || []).slice(n).forEach(e => { neto[e.cuenta] = (neto[e.cuenta] || 0) + e.monto; });
    return Object.values(neto).filter(v => Math.abs(v) > 1e-9);
  }

  // Invariante central: registrar (+ abonar) y luego borrar deja S exactamente como estaba.
  function idaYVuelta(nombre, preparar) {
    test('ida y vuelta — ' + nombre, () => {
      const ctx = fresh({ nequi: 5000, efectivo: 700, encargos: [encargo('e1', 'Mamá', [entrada(300000, 'cuenta:nequi'), entrada(50000)])] });
      ctx.S.cuentas.push({ id: 'c1', producto: 'ahorros', nombre: 'C1', saldo: 100, movimientos: [] });
      ctx._ensureMesadas(); ctx.S.mesadas.papa.cuotas = { '2026': 80000 };
      ctx.Libro.hidratar(ctx.S); // los saldos de las cuentas sembradas pasan a derivarse del libro antes de tomar la foto
      const antes = clone(ctx.S), saldosAntes = saldosDe(ctx.S);
      preparar(ctx);
      assert.notDeepEqual(sinLibro(ctx.S), sinLibro(antes), 'el escenario debería haber cambiado algo');
      assert.equal(ctx.mesadaBorrarPago('papa', '2026-3'), true);
      assert.deepEqual(sinLibro(ctx.S), sinLibro(antes));
      assert.equal(saldosDe(ctx.S), saldosAntes, 'los saldos vuelven a ser los de antes');
      assert.deepEqual(netoLibroDesde(ctx.S, (antes.libro || []).length), [], 'el libro suma cero por cuenta');
    });
  }

  idaYVuelta('cuenta simple', ctx => pago(ctx, { destino: 'cuenta:nequi' }));
  idaYVuelta('cuenta personalizada', ctx => pago(ctx, { destino: 'cuenta:c1' }));
  idaYVuelta('dividido', ctx => pago(ctx, { splitMode: true, splits: [{ fuente: 'cuenta:nequi', monto: 30000 }, { fuente: 'cuenta:c1', monto: 50000 }] }));
  idaYVuelta('con encargo y cuenta simple', ctx => pago(ctx, { destino: 'cuenta:efectivo', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } }));
  idaYVuelta('con encargo y dividido', ctx => pago(ctx, { splitMode: true, splits: [{ fuente: 'cuenta:nequi', monto: 40000 }, { fuente: 'cuenta:efectivo', monto: 40000 }], encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } }));
  idaYVuelta('con encargo sin destino', ctx => pago(ctx, { monto: 40000, destino: '', encargo: { id: 'e1', cuentaSel: '' } }));
  idaYVuelta('sin especificar', ctx => pago(ctx, { destino: '' }));
  idaYVuelta('con abonos del pendiente a cuentas distintas (incl. uno con encargo)', ctx => {
    pago(ctx, { monto: 50000, destino: 'cuenta:nequi', quedaDebiendo: true });
    ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 10000, fecha: '2026-05-01', destino: 'cuenta:efectivo' });
    ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 10000, fecha: '2026-05-02', destino: 'cuenta:c1', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
  });

  test('deshacer un abono deja el mes exactamente como antes de ese abono', () => {
    const ctx = fresh({ encargos: [encargo('e1', 'Papá', [entrada(300000, 'cuenta:nequi')])] });
    conPendiente(ctx);
    ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 5000, fecha: '2026-05-01', destino: 'cuenta:efectivo' });
    ctx.Libro.hidratar(ctx.S);
    const antes = clone(ctx.S);
    ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 7000, fecha: '2026-05-02', destino: 'cuenta:nequi', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    assert.equal(ctx.mesadaDeshacerAbono('papa', '2026-3', 1), true);
    assert.deepEqual(sinLibro(ctx.S), sinLibro(antes));
    assert.deepEqual(netoLibroDesde(ctx.S, (antes.libro || []).length), [], 'el libro suma cero por cuenta');
    assert.equal(ctx.mesadaDeshacerAbono('papa', '2026-3', 9), false);
  });

  test('REGRESIÓN bug 2 — si la salida del encargo ya no existe, borrar IGUAL devuelve la plata a la cuenta', () => {
    // Antes: el monto a devolver se leía del movimiento del encargo; sin él quedaba en 0, no se
    // descontaba nada y el espejo sí se borraba → saldo inflado y sin rastro.
    const ctx = fresh({ nequi: 1000, encargos: [encargo('e1', 'Papá', [entrada(100000, 'cuenta:nequi')])] });
    pago(ctx, { destino: 'cuenta:nequi', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    assert.equal(saldo(ctx, 'cuenta:nequi'), 81000);
    ctx.S.encargos[0].movimientos = ctx.S.encargos[0].movimientos.filter(m => m.tipo === 'entrada'); // alguien la borró
    ctx.mesadaBorrarPago('papa', '2026-3');
    assert.equal(saldo(ctx, 'cuenta:nequi'), 1000);
    assert.equal(ctx.S.movimientos.length, 0);
  });

  test('borrar un mes que no existe devuelve false', () => {
    assert.equal(fresh().mesadaBorrarPago('papa', '2026-0'), false);
  });

  /* ── Vista normalizada y protección por antigüedad ────────────────── */

  test('mesadaAbonosDe — el original es monto − abonos y todos tienen la misma forma', () => {
    const ctx = fresh();
    conPendiente(ctx);
    ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 5000, fecha: '2026-05-01', destino: 'cuenta:efectivo' });
    const abs = ctx.mesadaAbonosDe(ctx.getMesadaData('papa')['2026-3']);
    assert.deepEqual(clone(abs.map(a => [a.esOriginal, a.monto, a.destino])), [[true, 60000, 'cuenta:nequi'], [false, 5000, 'cuenta:efectivo']]);
    assert.deepEqual(Object.keys(abs[0]).sort(), Object.keys(abs[1]).sort());
  });

  test('antigüedad — las cuentas de los abonos también cuentan (antes solo las del pago original)', () => {
    const ctx = fresh();
    pago(ctx, { monto: 50000, destino: '', quedaDebiendo: true });
    ctx.S.mesadas.papa.cuotas = { '2026': 80000 };
    ctx.mesadaMarcarPendiente('papa', '2026-3');
    ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 5000, fecha: '2026-05-01', destino: 'cuenta:nequi' });
    const info = ctx.getMesadaData('papa')['2026-3'];
    assert.deepEqual(ctx.mesadaFuentesDe(info), ['cuenta:nequi']);
    assert.equal(ctx.mesadaTieneCuentaAfectada(info), true);
  });

  test('antigüedad — un pago 100% "no especificar" no tiene nada que proteger', () => {
    const ctx = fresh();
    pago(ctx, { destino: '' });
    assert.equal(ctx.mesadaTieneCuentaAfectada(ctx.getMesadaData('papa')['2026-3']), false);
  });

  /* ── Pantalla principal: estados y vencimientos ───────────────────── */

  const d = (y, m, dia) => new Date(y, m, dia);

  test('vencimiento — papá vence el día 30 del propio mes; mamá el día 1 del mes siguiente', () => {
    const ctx = fresh();
    // Mes en curso: octubre 2026 (mes 9) con 31 días
    assert.equal(ctx.mesadaMesVencido('papa', 2026, 9, d(2026, 9, 30)), false);
    assert.equal(ctx.mesadaMesVencido('papa', 2026, 9, d(2026, 9, 31)), true);
    assert.equal(ctx.mesadaMesVencido('mama', 2026, 9, d(2026, 9, 31)), false);
    assert.equal(ctx.mesadaMesVencido('mama', 2026, 8, d(2026, 9, 1)), true);
    assert.equal(ctx.mesadaMesVencido('papa', 2026, 10, d(2026, 9, 31)), false);
    assert.equal(ctx.mesadaMesVencido('papa', 2025, 11, d(2026, 0, 1)), true);
    assert.equal(ctx.mesadaMesVencido('papa', 2027, 0, d(2026, 9, 31)), false);
  });

  test('resumen del año — estados, totales y esperados', () => {
    const ctx = fresh();
    ctx._ensureMesadas(); ctx.S.mesadas.papa.cuotas = { '2026': 80000 }; ctx.S.mesadas.mama.cuotas = { '2026': 80000 };
    pago(ctx, { key: '2026-0', monto: 80000, destino: '' });
    pago(ctx, { key: '2026-1', monto: 60000, destino: '', quedaDebiendo: true });
    pago(ctx, { parent: 'mama', key: '2026-0', monto: 80000, destino: '' });
    const r = ctx.mesadaResumenAnio(2026, d(2026, 3, 15)); // 15 de abril: marzo ya venció, abril (mes en curso) no
    const papa = r.padres.papa;
    assert.deepEqual(clone(papa.meses.slice(0, 4).map(m => m.estado)), ['pagado', 'pendiente', 'perdido', 'vacio']);
    assert.deepEqual(clone([papa.totalRecibido, papa.mesesPagados, papa.mesesPerdidos, papa.totalPendiente, papa.mesesPendientes]), [140000, 2, 1, 20000, 1]);
    assert.deepEqual(clone([r.totalAnio, r.pagadosAnio, r.esperadosAnio]), [220000, 3, 8]);
    assert.equal(ctx.mesadaResumenAnio(2027, d(2026, 3, 15)).esperadosAnio, 0);
    assert.equal(ctx.mesadaResumenAnio(2025, d(2026, 3, 15)).esperadosAnio, 24);
  });

  /* ── Encargos candidatos ──────────────────────────────────────────── */

  const candidatos = (ctx, p) => ctx.mesadaEncargosDelParent(p).map(x => x.encargo.id);

  test('encargos candidatos — por nombre, palabra completa, con saldo y de mayor a menor', () => {
    const ctx = fresh({ encargos: [
      encargo('a', 'Plata de papá para el mercado', [entrada(1000)]),
      encargo('b', 'Papi', [entrada(5000)]),
      encargo('c', 'papayera', [entrada(9000)]),
      encargo('d', 'Papás', [entrada(100)]),
      encargo('e', 'Papá sin saldo', []),
      encargo('f', 'Mamá', [entrada(7000)]),
      encargo('g', 'MADRE', [entrada(100)]),
    ] });
    // 'Papás' (plural) entra; 'papayera' no. 'Papas' a secas (las del almuerzo) es indistinguible de 'Papás':
    // la forma de evitarlo es ponerle otro nombre al encargo.
    assert.deepEqual(candidatos(ctx, 'papa'), ['b', 'a', 'd']);
    assert.deepEqual(candidatos(ctx, 'mama'), ['f', 'g']);
  });

  test('sin Encargos cargado no hay candidatos (guard)', () => {
    const ctx = fresh({ encargos: [encargo('a', 'Papá', [entrada(1000)])] });
    ctx.encargoSaldo = undefined;
    assert.deepEqual(clone(ctx.mesadaEncargosDelParent('papa')), []);
  });

  /* ── Protección en Encargos ───────────────────────────────────────── */

  test('mesadaOrigenDeMovimientoEncargo — reconoce la salida de un pago y la de un abono; ignora las demás', () => {
    const ctx = fresh({ encargos: [encargo('e1', 'Papá', [entrada(300000, 'cuenta:nequi')])] });
    ctx._ensureMesadas(); ctx.S.mesadas.papa.cuotas = { '2026': 80000 };
    pago(ctx, { monto: 50000, destino: 'cuenta:nequi', quedaDebiendo: true, encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 10000, destino: '', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    const info = ctx.getMesadaData('papa')['2026-3'];
    assert.deepEqual(clone(ctx.mesadaOrigenDeMovimientoEncargo(info.origenEncargo.movimientoId)), { parent: 'papa', key: '2026-3' });
    assert.deepEqual(clone(ctx.mesadaOrigenDeMovimientoEncargo(info.pendienteHistorial[0].origenEncargo.movimientoId)), { parent: 'papa', key: '2026-3' });
    assert.equal(ctx.mesadaOrigenDeMovimientoEncargo('m300000nequi'), null);
    assert.equal(ctx.mesadaOrigenDeMovimientoEncargo(''), null);
  });

  test('mesadaOrigenDeMovimientoEncargo — tras borrar el mes ya no bloquea (la salida desapareció)', () => {
    const ctx = fresh({ encargos: [encargo('e1', 'Papá', [entrada(300000, 'cuenta:nequi')])] });
    pago(ctx, { destino: 'cuenta:nequi', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    const movimientoId = ctx.getMesadaData('papa')['2026-3'].origenEncargo.movimientoId;
    ctx.mesadaBorrarPago('papa', '2026-3');
    assert.equal(ctx.mesadaOrigenDeMovimientoEncargo(movimientoId), null);
  });
});

describe('mesada-ui', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const { createFakeDom, createHtmlTag } = require('./support/fake-dom');

  const ROOT = process.env.MIS_FINANZAS_ROOT || path.join(__dirname, '..');
  const CORE = path.join(ROOT, 'js', 'core');
  const MODS = path.join(ROOT, 'js', 'modules');
  const clone = o => JSON.parse(JSON.stringify(o));

  // Carga la capa de pantalla REAL (mesada.js) sobre el dominio real, con un DOM simulado.
  // Modo permissive: las funciones de UI de otros archivos (openSheet, closeSheet, refresh...) son no-op.
  function ui({ dom = {}, encargos = [] } = {}) {
    const ctx = loadApp([
      path.join(CORE, 'core-state.js'), path.join(CORE, 'periodo.js'), path.join(CORE, 'rendimiento.js'), path.join(CORE, 'calc-helpers.js'), path.join(CORE, 'cuenta-efectos.js'),
      path.join(CORE, 'split.js'), path.join(CORE, 'movimientos.js'), path.join(MODS, 'mesada.js'),
    ], { permissive: true });
    Object.assign(ctx.S, {
      cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 1000 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }],
      movimientos: [], encargos,
      personas: Object.entries(PERS).map(([id, nombre]) => ({ id, nombre })),
    });
    const movimiento = (e, c) => (e.movimientos || []).reduce((a, m) => (m.cuenta || '') !== (c || '') ? a : a + (m.tipo === 'entrada' ? m.monto : -m.monto), 0);
    ctx.getEncargo = id => ctx.S.encargos.find(e => e.id === id);
    ctx.encargoSaldo = e => e.movimientos.reduce((a, m) => a + (m.tipo === 'entrada' ? m.monto : -m.monto), 0);
    ctx._getEncargoSaldoEnCuenta = movimiento; ctx._getEncargoSaldoSinCuenta = e => movimiento(e, '');
    ctx._getEncargoSaldoPorCuenta = e => [...new Set(e.movimientos.map(m => m.cuenta).filter(Boolean))].map(c => ({ cuenta: c, label: c, saldo: movimiento(e, c) }));
    const tag = createHtmlTag(ctx.escHtml); ctx.html = tag.html; ctx.raw = tag.raw;
    const toasts = []; ctx.toast = (m, t) => toasts.push([m, t]);
    ctx.save = () => {}; ctx.refresh = () => {};
    ctx.confirmarEliminar = async () => true; // el diálogo de «¿Borrar?»: aquí se acepta; abajo hay un test que lo rechaza
    const d = createFakeDom(dom); ctx.document = d.document;
    ctx._msCablear(); // re-cablea los listeners sobre el DOM simulado
    ctx._ensureMesadas(); ctx.S.mesadas.papa.cuotas = { '2026': 80000 };
    return { ctx, d, toasts };
  }
  const PERS = {};
  const encargo = (id, nombre, monto, cuenta) => { PERS['p' + id] = nombre; return { id, personaId: 'p' + id, movimientos: [{ id: 'in' + id, tipo: 'entrada', monto, cuenta }] }; };

  test('UI — registrar un pago simple de punta a punta (abrir, escribir, confirmar)', () => {
    const { ctx, d } = ui();
    ctx.abrirRegistrarMesada('papa', '2026-3', 'Abr 2026');
    assert.equal(d.el('mesadaPagoTitle').textContent, 'Papá · Abr 2026');
    // Precargado con separador de miles (mejora 1), igual que cuando se escribe; y se lee de vuelta como 80000.
    assert.equal(d.el('mesadaPagoMonto').value, '80.000');
    assert.equal(ctx.parseMoney(d.el('mesadaPagoMonto').value), 80000);
    d.el('mesadaPagoMonto').value = '80000'; d.el('mesadaPagoFecha').value = '2026-04-05'; d.el('mesadaPagoDestino').value = 'cuenta:nequi';
    d.fire('mesadaPagoMonto', 'input');
    assert.match(d.el('mesadaPagoPreview').textContent, /\+/);
    d.fire('btn-confirmar-mesada', 'click');
    assert.equal(ctx.S.cuentas[0].saldo, 81000);
    assert.equal(ctx.getMesadaData('papa')['2026-3'].destino, 'cuenta:nequi');
  });

  test('UI — con encargo: el widget aparece, valida saldo y descuenta al confirmar', () => {
    const { ctx, d } = ui({ encargos: [encargo('e1', 'Plata de papá', 100000, 'cuenta:nequi')] });
    ctx.abrirRegistrarMesada('papa', '2026-3', 'Abr 2026');
    assert.equal(d.el('mesadaPagoEncargoBox').style.display, '');
    assert.match(d.el('mesadaPagoEncargoSub').textContent, /^Tienes .* guardados de Papá en encargos$/);
    d.el('mesadaPagoMonto').value = '80000'; d.el('mesadaPagoFecha').value = '2026-04-05';
    d.el('mesadaPagoUsarEncargo').click();
    d.el('mesadaPagoEncargoCuentaSel').value = 'cuenta:nequi';
    assert.equal(d.el('mesadaPagoEncargoDetalle').style.display, '');
    d.el('mesadaPagoDestino').value = 'cuenta:nequi';
    d.fire('btn-confirmar-mesada', 'click');
    assert.equal(ctx.encargoSaldo(ctx.S.encargos[0]), 20000);
    assert.equal(ctx.S.cuentas[0].saldo, 81000);
  });

  test('UI — sin candidatos el widget de encargo queda oculto', () => {
    const { ctx, d } = ui({ encargos: [encargo('e1', 'Carlos', 100000, 'cuenta:nequi')] });
    ctx.abrirRegistrarMesada('papa', '2026-3', 'Abr 2026');
    assert.equal(d.el('mesadaPagoEncargoBox').style.display, 'none');
  });

  test('REGRESIÓN bug 3 — el nombre del encargo va como texto (no HTML) en el toast de saldo insuficiente', () => {
    const nombre = 'Papá <img src=x onerror=alert(1)>';
    const { ctx, d, toasts } = ui({ encargos: [encargo('e1', nombre, 1000, 'cuenta:nequi')] });
    ctx.abrirRegistrarMesada('papa', '2026-3', 'Abr 2026');
    d.el('mesadaPagoMonto').value = '80000';
    d.el('mesadaPagoUsarEncargo').click();
    d.fire('btn-confirmar-mesada', 'click');
    assert.equal(toasts.length, 1);
    // toast() pinta texto (textContent): el nombre viaja tal cual y el navegador no lo interpreta como HTML (tests/toast.test.js)
    assert.ok(toasts[0][0].includes(nombre), toasts[0][0]);
    assert.ok(!toasts[0][0].includes('&lt;'), 'sin doble escape');
    assert.equal(ctx.encargoSaldo(ctx.S.encargos[0]), 1000); // y no se tocó nada
  });

  test('UI — dividido que excede muestra el aviso y NO deja la salida del encargo huérfana', () => {
    const { ctx, d } = ui({ encargos: [encargo('e1', 'Papá', 200000, 'cuenta:nequi')] });
    ctx.abrirRegistrarMesada('papa', '2026-3', 'Abr 2026');
    d.el('mesadaPagoMonto').value = '80000';
    d.el('mesadaPagoUsarEncargo').click();
    d.el('mesadaPagoEncargoCuentaSel').value = 'cuenta:nequi';
    d.el('mesadaPagoSplitRows').children = [
      { style: {}, querySelector: q => q === 'select' ? { value: 'cuenta:nequi' } : q === 'input' ? { value: '99999' } : null },
    ];
    ctx.splitToggle('mesadaPago'); // modo dividido
    d.fire('btn-confirmar-mesada', 'click');
    assert.match(d.el('mesadaPagoPreview').textContent, /supera el monto/);
    assert.equal(ctx.encargoSaldo(ctx.S.encargos[0]), 200000);
    assert.equal(ctx.S.mesadas.papa.pagos['2026-3'], undefined);
  });

  test('UI — pago de lo pendiente: abrir, previsualizar y confirmar', () => {
    const { ctx, d } = ui();
    ctx.mesadaRegistrarPago({ parent: 'papa', key: '2026-3', monto: 60000, fecha: '2026-04-05', destino: 'cuenta:nequi', quedaDebiendo: true });
    ctx.abrirResolverPendiente('papa', '2026-3');
    assert.equal(d.el('mesadaPagoPendienteDesc').textContent.startsWith('Te debía'), true);
    d.el('mesadaPagoPendienteMonto').value = '20000'; d.el('mesadaPagoPendienteDestino').value = 'cuenta:efectivo';
    d.fire('mesadaPagoPendienteMonto', 'input');
    assert.match(d.el('mesadaPagoPendientePreview').textContent, /saldado/);
    d.fire('btn-confirmar-mesada-pend', 'click');
    assert.equal(ctx.getMesadaData('papa')['2026-3'].pendiente, 0);
    assert.equal(ctx.S.cuentas[1].saldo, 20000);
  });

  test('el año que se mira en Mesada no es un dato: cambiarlo no toca S (nada que guardar ni sincronizar)', () => {
    const { ctx } = ui();
    const antes = JSON.stringify(ctx.S);
    const hoyAnio = new Date().getFullYear();
    ctx.cambiarAnio(1);
    assert.equal(ctx.mesadaAnioVista(), hoyAnio + 1);
    assert.equal(JSON.stringify(ctx.S), antes, 'el estado quedó idéntico');
    assert.ok(!('mesadaAnio' in ctx.S));
    ctx.cambiarAnio(-5); // fuera de rango (±2 años): no cambia
    assert.equal(ctx.mesadaAnioVista(), hoyAnio + 1);
  });

  test('UI — pantalla principal: pinta la grilla, el resumen y el banner de pendiente', () => {
    const { ctx, d } = ui();
    ctx.mesadaRegistrarPago({ parent: 'papa', key: '2026-0', monto: 60000, fecha: '2026-01-05', destino: '', quedaDebiendo: true });
    ctx.mesadaFijarAnioVista(2026);
    ctx.renderMesada();
    assert.match(d.el('mesadaGridPapa').innerHTML, /mes-dot on mes-dot-pend/);
    assert.match(d.el('ms-pendiente-texto').textContent, /Papá te debe/); // el texto va en su propio elemento; la etiqueta «Pendiente» es fija en el HTML
    // El resumen bajo el nombre es solo lo recibido (lo pendiente ya está en el cuadro «Pendiente» y en la casilla del mes).
    assert.match(d.el('ms-papa-sub').textContent, /recibidos \(\d+\/12\)$/);
    assert.doesNotMatch(d.el('ms-papa-sub').textContent, /pendiente/);
  });

  test('UI — detalle de un mes con abonos usa las clases (sin estilos inline) y escapa textos libres', () => {
    const { ctx, d } = ui();
    ctx.mesadaRegistrarPago({ parent: 'papa', key: '2026-3', monto: 60000, fecha: '2026-04-05', nota: '<b>x</b>', destino: 'cuenta:nequi', quedaDebiendo: true });
    ctx.mesadaAbonarPendiente({ parent: 'papa', key: '2026-3', monto: 5000, fecha: '2026-05-01', nota: '<i>y</i>', destino: 'cuenta:efectivo' });
    ctx.abrirDetalleMesada('papa', '2026-3', 'Abr 2026');
    const h = d.el('mdContent').innerHTML;
    assert.match(h, /ms-pend-card debe/);
    assert.match(h, /ms-hist-row/);
    assert.ok(!h.includes('<b>x</b>') && !h.includes('<i>y</i>'));
    assert.ok(!/style="margin-bottom/.test(h));
  });

  test('UI — borrar un mes pide confirmación y, si se rechaza, no borra nada', async () => {
    const { ctx } = ui();
    ctx.mesadaRegistrarPago({ parent: 'papa', key: '2026-3', monto: 80000, fecha: hoyISO(), destino: '' });
    let pedido = null;
    ctx.confirmarEliminar = async (o) => { pedido = o; return false; };
    await ctx.eliminarMesadaPago('papa', '2026-3');
    assert.ok(ctx.S.mesadas.papa.pagos['2026-3'], 'sigue ahí');
    assert.match(pedido.objeto, /Papá · /);
  });

  test('UI — borrar un mes revierte todo', async () => {
    const { ctx, d } = ui({ encargos: [encargo('e1', 'Papá', 100000, 'cuenta:nequi')] });
    ctx.mesadaRegistrarPago({ parent: 'papa', key: '2026-3', monto: 80000, fecha: hoyISO(), destino: 'cuenta:nequi', encargo: { id: 'e1', cuentaSel: 'cuenta:nequi' } });
    await ctx.eliminarMesadaPago('papa', '2026-3');
    assert.equal(ctx.S.cuentas[0].saldo, 1000);
    assert.equal(ctx.encargoSaldo(ctx.S.encargos[0]), 100000);
    assert.equal(ctx.S.mesadas.papa.pagos['2026-3'], undefined);
  });
  function hoyISO() { return require('./support/fechas').hoyLocal(); }

  test('UI — borrar dos veces el mismo mes, o uno que no existe, no cambia nada', async () => {
    const { ctx } = ui();
    ctx.mesadaRegistrarPago({ parent: 'papa', key: '2026-3', monto: 80000, fecha: hoyISO(), destino: 'cuenta:nequi' });
    assert.equal((await ctx.eliminarMesadaPago('papa', '2026-3')).ok, true);
    const despues = JSON.stringify(ctx.S.cuentas);
    assert.equal((await ctx.eliminarMesadaPago('papa', '2026-3')).motivo, 'no-existe');
    assert.equal((await ctx.eliminarMesadaPago('papa', '2026-9')).motivo, 'no-existe');
    assert.equal(JSON.stringify(ctx.S.cuentas), despues);
  });

  test('UI — aviso informativo si la fecha del pago cae en otro mes que el que cubre (la Mesada cuenta en el mes en que te pagan)', () => {
    const { ctx, d } = ui();
    ctx.abrirRegistrarMesada('papa', '2026-0', 'Ene 2026');
    // Se abre con la fecha de hoy: si hoy no cae en enero de 2026, avisa con el nombre del mes de hoy (nunca «este mes»).
    const hoyMes = ctx.mesActual();
    if (hoyMes === '2026-01') assert.equal(d.el('mesadaPagoAvisoMes').textContent, '');
    else assert.match(d.el('mesadaPagoAvisoMes').textContent, /^Corresponde a Ene 2026, pero se cuenta como ingreso de [A-Za-zñ]{3} \d{4}, el mes de la fecha de pago\.$/);
    // Cambiar la fecha actualiza el aviso al escribir.
    d.el('mesadaPagoFecha').value = '2026-03-15'; d.fire('mesadaPagoFecha', 'input');
    assert.equal(d.el('mesadaPagoAvisoMes').textContent, 'Corresponde a Ene 2026, pero se cuenta como ingreso de Mar 2026, el mes de la fecha de pago.');
    d.el('mesadaPagoFecha').value = '2026-01-20'; d.fire('mesadaPagoFecha', 'change');
    assert.equal(d.el('mesadaPagoAvisoMes').textContent, '', 'la fecha cae en el mes que cubre: sin aviso');
    d.el('mesadaPagoFecha').value = ''; d.fire('mesadaPagoFecha', 'input');
    assert.equal(d.el('mesadaPagoAvisoMes').textContent, '', 'sin fecha no hay nada que avisar');
  });

  test('UI — mesadaAvisoMesPago: casos de borde (diciembre, año distinto, clave inválida)', () => {
    const { ctx } = ui();
    assert.equal(ctx.mesadaAvisoMesPago('2026-11', '2026-12-31'), '', 'diciembre = índice 11');
    assert.equal(ctx.mesadaAvisoMesPago('2026-11', '2027-01-02'), 'Corresponde a Dic 2026, pero se cuenta como ingreso de Ene 2027, el mes de la fecha de pago.');
    assert.equal(ctx.mesadaAvisoMesPago('2026-0', '2027-01-15'), 'Corresponde a Ene 2026, pero se cuenta como ingreso de Ene 2027, el mes de la fecha de pago.', 'mismo mes de otro año también avisa');
    assert.equal(ctx.mesadaAvisoMesPago('2026-1', '2026-02-10'), '', 'misma fecha y mes pagado: sin aviso');
    assert.match(ctx.mesadaAvisoMesPago('2026-1', '2026-11-19'), /Feb 2026.*Nov 2026/, 'siempre el nombre del mes, nunca «este mes»');
    assert.equal(ctx.mesadaAvisoMesPago('', '2026-01-15'), '');
    assert.equal(ctx.mesadaAvisoMesPago('2026-0', 'x'), '');
  });
});
