'use strict';
const { htmlClasico } = require('./support/html-clasico');
const { leerEstado, REL: PARTES_ESTADO, esParte } = require('./support/nucleo-estado');

// tests/cuentas.test.js — Cuentas y Nu: historial de cada cuenta, interés de cajitas y CDT, chequeo rápido, Restar dinero.
// Un archivo por sección de la app. Cada bloque `describe` es lo que antes era un archivo suelto.
// Corre con:  node --test tests/cuentas.test.js   (o todo: npm test)
const { describe } = require('node:test');

// Deja abierta la pantalla de una cuenta de ahorro (lo que hace el usuario al tocarla) sin pintarla: estos tests miran la lógica.
function abrirAhorro(app, id = 'nu') {
  const real = app.renderDetalleCuenta;
  app.renderDetalleCuenta = () => {};
  app.abrirCuenta('cuenta:' + id);
  app.renderDetalleCuenta = real;
}

// Estado de prueba en la forma del modelo único: no hay cuentas fijas. `aplicar` acepta además los atajos de Nu de los
// tests ("nuRate", "historialTasasNu", "chequeosNu"): los vuelve la cuenta de ahorro 'nu' (tasaEA, historialTasas) y
// S.chequeosAhorro, y pone cuentaId:'nu' a las cajitas que no lo traen.
function aplicar(S, over = {}) {
  const o = { ...over };
  const cuentas = (o.cuentas || S.cuentas || []).slice();
  const hayNu = 'nuRate' in o || 'historialTasasNu' in o || (o.subcuentas || []).some(c => !c.cuentaId);
  if (hayNu && !cuentas.some(c => c.id === 'nu')) cuentas.push({ id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu', tasaEA: null });
  const nu = cuentas.find(c => c.id === 'nu');
  if (nu && 'nuRate' in o) nu.tasaEA = o.nuRate;
  if (nu && o.historialTasasNu) nu.historialTasas = o.historialTasasNu;
  if ('chequeosNu' in o) o.chequeosAhorro = o.chequeosNu;
  if (o.subcuentas) o.subcuentas = o.subcuentas.map(c => (c.cuentaId ? c : { ...c, cuentaId: 'nu' }));
  delete o.nuRate; delete o.historialTasasNu; delete o.chequeosNu;
  if (cuentas.length || 'cuentas' in o) o.cuentas = cuentas;
  Object.assign(S, o);
  return S;
}

describe('historial-cuenta', () => {
  // tests/historial-cuenta.test.js — historial de una cuenta: UNA función (cuentas.js)
  //
  // getMovimientosCuenta junta lo que afecta a una cuenta desde todas las fuentes: S.movimientos (el historial de TODAS las
  // cuentas, con `fuente`), gastos variables, préstamos dados, transferencias, cobros de Spotify y las entradas del libro sin
  // fila propia (intereses, ajustes, CDT). Estas pruebas fijan lo que debe mostrar cada cuenta y las reglas de presentación.
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];

  const plano = x => JSON.parse(JSON.stringify(x)); // saca los undefined y los prototipos del vm

  // Fixture en la forma única: S.movimientos con `fuente` (ninguna cuenta tiene lista propia).
  function fixture(S) {
    const D = (n) => '2026-10-0' + n;
    S.cuentas = [
      { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 },
      { id: 'z', producto: 'ahorros', nombre: 'Ahorro', saldo: 0 }, { id: 'y', producto: 'ahorros', nombre: 'Otra', saldo: 0 },
      { id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu', tasaEA: 9.25 },
    ];
    S.subcuentas = [{ id: 'k1', cuentaId: 'nu', nombre: 'K1', saldo: 0 }, { id: 'k2', cuentaId: 'nu', nombre: 'K2', saldo: 0 }];
    S.libro = [];
    S.movimientos = [
      { id: 'm01', tipo: 'entrada', fuente: 'cuenta:nequi', monto: 100000, fecha: D(1), desc: 'Sueldo' },
      { id: 'm02', tipo: 'salida_manual', fuente: 'cuenta:efectivo', monto: 5000, fecha: D(1), desc: 'Almuerzo' },
      { id: 'm03', tipo: 'entrada', fuente: 'cuenta:efectivo', monto: 800, fecha: D(1) },
      { id: 'm04', tipo: 'salida_manual', fuente: 'cuenta:nequi', monto: 700, fecha: D(1) },
      { id: 'm05', tipo: 'apertura', fuente: 'cuenta:nequi', monto: 60000, fecha: '2026-09-01' },
      { id: 'm06', tipo: 'transferencia', fuente: 'cuenta:nequi', monto: 30, fecha: D(2), _esIntercambioEncargo: true, _encargoMovimientoId: 'em1', _intercambioSalida: true, _fuenteDestino: 'cuenta:efectivo' },
      { id: 'm07', tipo: 'transferencia', fuente: 'cuenta:efectivo', monto: 30, fecha: D(2), _esIntercambioEncargo: true, _encargoMovimientoId: 'em1', _intercambioEntrada: true, _fuenteDestino: 'cuenta:nequi' },
      { id: 'm08', tipo: 'transferencia', fuente: 'cuenta:nequi', monto: 12, fecha: D(2), _fuenteDestino: 'cuenta:efectivo' },
      { id: 'm09', tipo: 'entrada', fuente: 'cuenta:nequi', monto: 50, fecha: D(2), _esReposicionPlataComprometida: true, desc: 'Reposición: algo' },
      { id: 'm10', tipo: 'entrada', fuente: 'cuenta:nequi', monto: 60, fecha: D(2), desc: 'Margen de encargo' },
      { id: 'm11', tipo: 'entrada', fuente: 'cuenta:nequi', monto: 8000, fecha: D(3), desc: 'Mesada papá', _secundario: true, _origenSeccion: 'Mesada' },
      { id: 'm12', tipo: 'entrada', fuente: 'cuenta:nequi', monto: 99, fecha: D(3), _esAlcanciaIngreso: true, desc: 'alc' },
      { id: 'm13', tipo: 'entrada', fuente: 'subcuenta:k1', monto: 400, fecha: D(3), desc: 'Sueldo cajita' },
      { id: 'm14', tipo: 'salida_manual', fuente: 'subcuenta:k2', monto: 40, fecha: D(3) },
      { id: 'm15', tipo: 'entrada', fuente: 'cuenta:z', monto: 70, fecha: D(3), desc: 'Propina' },
      { id: 'm16', tipo: 'salida_manual', fuente: 'cuenta:z', monto: 80, fecha: D(3), desc: 'Retiro S' },
      { id: 'm17', tipo: 'transferencia', fuente: 'cuenta:z', monto: 25, fecha: D(4), _esIntercambioEncargo: true, _encargoMovimientoId: 'em2', _intercambioSalida: true, _fuenteDestino: 'cuenta:nequi' },
      { id: 'm18', tipo: 'transferencia', fuente: 'cuenta:nequi', monto: 25, fecha: D(4), _esIntercambioEncargo: true, _encargoMovimientoId: 'em2', _intercambioEntrada: true, _fuenteDestino: 'cuenta:z' },
      { id: 'm19', tipo: 'entrada', fuente: 'cuenta:z', monto: 6000, fecha: D(4), desc: 'Mesada mamá', _secundario: true, _origenSeccion: 'Mesada' },
      { id: 'm20', tipo: 'entrada', fuente: 'cuenta:z', monto: 99, fecha: D(4), _esAlcanciaIngreso: true },
      { id: 'm21', tipo: 'entrada', fuente: 'cuenta:z', monto: 45, fecha: D(4), desc: 'Encargo X' },
      { id: 'm22', tipo: 'entrada', fuente: 'cuenta:y', monto: 11, fecha: D(4), desc: 'otra cuenta' },
      // lo que antes vivía en cuenta.movimientos / subcuenta.historial, ya en la lista única
      { id: 'zc1', tipo: 'entrada', fuente: 'cuenta:z', monto: 1000, fecha: D(2), desc: 'ingreso de la cuenta' },
      { id: 'zc2', tipo: 'salida', fuente: 'cuenta:z', monto: 200, fecha: D(3), desc: 'retiro propio' },
      { id: 'zc3', tipo: 'apertura', fuente: 'cuenta:z', monto: 5000, fecha: '2026-09-01' },
      { id: 'zc4', tipo: 'entrada', fuente: 'cuenta:z', monto: 300, fecha: D(4), desc: 'espejo', _secundario: true, _esEspejo: true, _origenSeccion: 'Prestado · Me deben' },
      { id: 'zc7', tipo: 'salida', fuente: 'cuenta:z', monto: 15, fecha: D(5) },
      { id: 'zc8', tipo: 'entrada', fuente: 'cuenta:z', monto: 9, fecha: D(5) },
      { id: 'yc1', tipo: 'entrada', fuente: 'cuenta:y', monto: 7, fecha: D(5), desc: 'y' },
      { id: 'h1', tipo: 'entrada', fuente: 'subcuenta:k1', monto: 100, fecha: D(2), desc: 'espejo', _secundario: true, _origenSeccion: 'Prestado · Me deben' },
      { id: 'h2', tipo: 'salida', fuente: 'subcuenta:k1', monto: 50, fecha: D(3), desc: 'x', _secundario: true },
      { id: 'h4', tipo: 'salida', fuente: 'subcuenta:k2', monto: 4, fecha: D(1), _secundario: true },
      { tipo: 'entrada', fuente: 'cuenta:nequi', monto: 1, fecha: D(5), desc: 'sin id A' },     // legado sin id: el orden depende de _idx
      { tipo: 'salida_manual', fuente: 'cuenta:nequi', monto: 2, fecha: D(5), desc: 'sin id B' },
    ];
    S.gastosVar = [
      { id: 'g01', fuente: 'cuenta:nequi', desc: 'Mercado', cat: 'Comida', nota: 'n1', monto: 9000, fecha: D(2) },
      { id: 'g02', fuente: 'cuenta:efectivo', desc: 'Fijo', esPagoGastoFijo: true, monto: 100, fecha: D(2) },
      { id: 'g03', fuente: 'cuenta:nequi', desc: 'Pago TC', _esPagoTC: true, monto: 200, fecha: D(2) },
      { id: 'g04', fuente: 'cuenta:nequi', desc: 'Extra', _esExtraPrestamo: true, monto: 300, fecha: D(2) },
      { id: 'g05', fuente: 'cuenta:nequi', desc: 'Con nota', nota: 'pagado por encargo', monto: 400, fecha: D(2) },
      { id: 'g07', fuente: 'cuenta:nequi', desc: 'Espejo', _secundario: true, _origenSeccion: 'Prestado · Me deben', monto: 600, fecha: D(3) },
      { id: 'g08', fuente: 'subcuenta:k1', desc: 'Gasto cajita', cat: 'Otro', monto: 77, fecha: D(3) },
      { id: 'g09', fuente: 'cuenta:z', desc: 'Cine', cat: 'Ocio', nota: 'zn', monto: 88, fecha: D(3) },
      { id: 'g10', fuente: 'cuenta:z', desc: 'Mandado', nota: 'encargo foo', monto: 89, fecha: D(3) },
      { id: 'g12', fuente: 'cuenta:z', desc: 'Fijo z', esPagoGastoFijo: true, monto: 91, fecha: D(3) },
      { id: 'g13', fuente: 'cuenta:y', desc: 'y', monto: 3, fecha: D(3) },
      { fuente: 'cuenta:nequi', desc: 'gasto sin id', monto: 5, fecha: D(5) },
    ];
    S.deudores = [{ id: 'd1', nombre: 'Ana', movimientos: [
      { id: 'p1', tipo: 'prestamo', fuente: 'cuenta:nequi', monto: 30000, fecha: D(2), nota: 'a' },
      { id: 'p2', tipo: 'prestamo', fuente: '', monto: 30000, fecha: D(2), fuentes: [{ fuente: 'cuenta:efectivo', monto: 20000 }, { fuente: 'cuenta:nequi', monto: 10000 }] },
      { id: 'p3', tipo: 'prestamo', fuente: 'cuenta:z', monto: 5000, fecha: D(2) },
      { id: 'p4', tipo: 'prestamo', fuente: '', monto: 300, fecha: D(3), fuentes: [{ fuente: 'cuenta:z', monto: 100 }, { fuente: 'subcuenta:k1', monto: 200 }] },
      { id: 'p5', tipo: 'prestamo', fuente: 'cuenta:nequi', monto: 50, fecha: D(3), fuentes: [{ fuente: 'cuenta:efectivo', monto: 5 }] },
      { id: 'p6', tipo: 'abono', fuente: 'cuenta:nequi', monto: 10, fecha: D(3) },
      { id: 'p7', tipo: 'prestamo', fuente: 'subcuenta:k2', monto: 9, fecha: D(3) },
    ] }];
    S.spotify.historial = [
      { id: 'sp1', tipo: 'cobro', nombre: 'Ana', fuente: 'cuenta:nequi', fecha: D(2), monto: 15000, pendienteHistorial: [
        { id: 'ab1', fecha: D(3), monto: 5000, destino: 'cuenta:efectivo' }, { id: 'ab2', fecha: D(3), monto: 2000, destino: 'cuenta:z' }, { id: 'ab3', fecha: D(3), monto: 1000, destino: 'subcuenta:k1' }] },
      { id: 'sp9', tipo: 'cobro', nombre: 'Ana', fuente: 'cuenta:z', fecha: D(3), monto: 700 },
      { id: 'sp3', tipo: 'pago', nombre: 'Plan', fuente: 'cuenta:nequi', fecha: D(3), monto: 1 },
      { id: 'sp4', tipo: 'cobro', nombre: 'Beto', fuente: 'subcuenta:k1', fecha: D(4), monto: 600 },
    ];
    S.transferencias = [
      { id: 't01', origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 1000, fecha: D(2), nota: 'nt' },
      { id: 't02', origen: 'cuenta:efectivo', destino: 'subcuenta:k1', monto: 200, fecha: D(2) },
      { id: 't03', origen: 'subcuenta:k1', destino: 'subcuenta:k2', monto: 33, fecha: D(3) },
      { id: 't04', origen: 'cuenta:nequi', destino: 'alcancia', monto: 44, fecha: D(3), desc: 'Depósito' },
      { id: 't05', origen: 'cuenta:z', destino: 'cuenta:nequi', monto: 55, fecha: D(3) },
      { id: 't06', origen: 'cuenta:nequi', destino: 'cuenta:z', monto: 66, fecha: D(3), _secundario: true },
      { id: 't07', origen: 'cuenta:y', destino: 'cuenta:z', monto: 12, fecha: D(3) },
      { origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 1, fecha: D(5) },
      { id: 't09', origen: 'cuenta:z', destino: 'alcancia', monto: 13, fecha: D(3) },
    ];
  }

  function cargar() {
    const app = loadApp(ARCHIVOS, { permissive: true });
    fixture(app.S);
    return app;
  }
  const filas = (app, tipo) => plano(app.getMovimientosCuenta(tipo));
  const ids = (app, tipo) => filas(app, tipo).map(m => m._movimientoId || '?');
  const fila = (app, tipo, id) => filas(app, tipo).find(m => m._movimientoId === id);

  describe('qué filas muestra cada cuenta, y en qué orden (fecha desc; misma fecha: id más reciente primero)', () => {
    const ESPERADO = {
      'cuenta:nequi': '?,?,?,?,m18,t06,t05,t04,p5,m11,g07,t01,sp1,p2,p1,m10,m09,m08,m06,g05,g04,g03,g01,m04,m01,m05',
      'cuenta:efectivo': '?,p5,ab1,t02,t01,p2,m07,g02,m03,m02',
      'cuenta:nu': 'sp4,t03,t03,p7,p4,m14,m13,h2,g08,ab3,t02,h1,h4',
      'subcuenta:k1': 'sp4,t03,p4,m13,h2,g08,ab3,t02,h1',
      'cuenta:z': 'zc8,zc7,zc4,m21,m19,m17,zc2,t09,t07,t06,t05,sp9,p4,m16,m15,g12,g10,g09,ab2,zc1,p3,zc3',
      'cuenta:y': 'yc1,m22,t07,g13',
    };
    for (const [cuenta, esperado] of Object.entries(ESPERADO)) {
      test(cuenta, () => assert.equal(ids(cargar(), cuenta).join(','), esperado));
    }
    test('una cuenta cuyo historial está todo en S.movimientos no necesita ninguna lista propia', () => {
      const app = cargar();
      assert.ok(app.S.cuentas.every(c => !('movimientos' in c)) && app.S.subcuentas.every(c => !('historial' in c)));
      assert.ok(filas(app, 'cuenta:z').length > 0 && filas(app, 'subcuenta:k1').length > 0);
    });
  });

  describe('el tipo de una salida manual es el mismo en todas las cuentas (movimientos.js elige el borrado por ese tipo)', () => {
    test('cuenta personalizada: "salida_manual", como las demás (ya no existe "egreso")', () => {
      const app = cargar();
      assert.equal(fila(app, 'cuenta:z', 'm16').tipo, 'salida_manual');
      assert.equal(fila(app, 'cuenta:z', 'zc2').tipo, 'salida_manual');
      assert.ok(!filas(app, 'cuenta:z').some(m => m.tipo === 'egreso'));
    });
    test('Nequi, Efectivo y subcuentas: "salida_manual"', () => {
      const app = cargar();
      for (const [tipo, id] of [['cuenta:nequi', 'm04'], ['cuenta:efectivo', 'm02'], ['cuenta:nu', 'm14']]) assert.equal(fila(app, tipo, id).tipo, 'salida_manual', tipo);
    });
  });

  describe('cómo se presenta cada fila', () => {
    test('un gasto trae categoría y nota', () => {
      const g = fila(cargar(), 'cuenta:z', 'g09');
      assert.equal(g.cat, 'Ocio'); assert.equal(g.nota, 'zn');
    });
    test('un gasto con "encargo" en la nota se etiqueta Encargos', () => {
      const app = cargar();
      assert.equal(fila(app, 'cuenta:z', 'g10')._origen, 'Encargos');
      assert.equal(fila(app, 'cuenta:nequi', 'g05')._origen, 'Encargos');
    });
    test('un préstamo dividido muestra las otras cuentas', () => {
      assert.deepEqual(fila(cargar(), 'cuenta:z', 'p4')._otrasCuentas, [{ fuente: 'subcuenta:k1', monto: -200 }]);
    });
    test('un movimiento automático lleva la sección que lo originó (Mesada, Préstamos…) y candado', () => {
      const app = cargar();
      assert.equal(fila(app, 'cuenta:z', 'm19')._origen, 'Mesada');
      assert.equal(fila(app, 'cuenta:z', 'm19')._secundario, true);
      assert.equal(fila(app, 'subcuenta:k1', 'h1')._origen, 'Prestado · Me deben');
    });
  });

  describe('reglas que la función debe cumplir', () => {
    test('un ingreso de Alcancía sin cuenta de origen no aparece en el historial', () => {
      const app = cargar();
      for (const tipo of ['cuenta:nequi', 'cuenta:z']) assert.ok(!filas(app, tipo).some(m => m._movimientoId === 'm12' || m._movimientoId === 'm20'), tipo);
    });
    test('un depósito a la alcancía sale como fila "alcancia" con monto oculto, en cuenta estándar y personalizada', () => {
      const app = cargar();
      const e = fila(app, 'cuenta:nequi', 't04'), c = fila(app, 'cuenta:z', 't09');
      assert.equal(e.tipo, 'alcancia'); assert.equal(e._alcanciaOculto, true);
      assert.equal(c.tipo, 'alcancia'); assert.equal(c._alcanciaOculto, true);
    });
    test('el cobro de Spotify descuenta los abonos ya recibidos (no cuenta la plata dos veces)', () => {
      const app = cargar();
      assert.equal(fila(app, 'cuenta:nequi', 'sp1').monto, 15000 - (5000 + 2000 + 1000));
      assert.equal(fila(app, 'cuenta:efectivo', 'ab1').monto, 5000);
      assert.equal(fila(app, 'cuenta:z', 'ab2').monto, 2000);
    });
    test('la pantalla de Nu ("nu") junta las filas de TODAS las cajitas, y solo de cajitas', () => {
      const fuentes = new Set(filas(cargar(), 'cuenta:nu').map(m => m.fuente));
      assert.ok(fuentes.has('subcuenta:k1') && fuentes.has('subcuenta:k2'));
      assert.ok([...fuentes].every(f => f.startsWith('subcuenta:')));
    });
    test('los espejos de una cajita salen en su cajita y en "nu", no en otras cuentas', () => {
      const app = cargar();
      const nu = ids(app, 'cuenta:nu');
      assert.ok(nu.includes('h1') && nu.includes('h2') && nu.includes('h4'));
      assert.ok(ids(app, 'subcuenta:k1').includes('h2') && !ids(app, 'subcuenta:k1').includes('h4'));
      assert.ok(!ids(app, 'cuenta:nequi').includes('h1'));
    });
    test('una cuenta personalizada que ya no existe no revienta y aún muestra lo que apuntaba a ella', () => {
      const app = cargar();
      app.S.cuentas = app.S.cuentas.filter(c => c.id !== 'z');
      assert.ok(ids(app, 'cuenta:z').includes('zc1'));
    });
    test('sin datos devuelve una lista vacía', () => {
      const app = loadApp(ARCHIVOS, { permissive: true });
      assert.deepEqual(plano(app.getMovimientosCuenta('cuenta:nequi')), []);
      assert.deepEqual(plano(app.getMovimientosCuenta('cuenta:nada')), []);
    });
    test('orden: fecha descendente', () => {
      const fs = filas(cargar(), 'cuenta:nequi').map(m => m.fecha);
      assert.deepEqual(fs, [...fs].sort((a, b) => b.localeCompare(a)));
    });
  });

  describe('entradas del libro sin fila de módulo: intereses, ajustes y CDT salen como filas con candado', () => {
    const conLibro = () => {
      const app = cargar();
      app.S.libro = [
        { id: 'l1', fecha: '2026-10-05', cuenta: 'subcuenta:k1', monto: 12.5, tipo: 'rendimiento', desc: 'Intereses de Nu', origen: { modulo: 'cuentas' } },
        { id: 'l2', fecha: '2026-10-06', cuenta: 'subcuenta:k2', monto: -2000, tipo: 'cdt', desc: 'Capital invertido en CDT', origen: { modulo: 'cuentas' } },
        { id: 'l3', fecha: '2026-10-07', cuenta: 'cuenta:efectivo', monto: -30, tipo: 'ajuste', desc: 'Diferencia sin explicar', origen: { modulo: 'cuentas' } },
        { id: 'l4', fecha: '2026-10-07', cuenta: 'cuenta:efectivo', monto: 99, tipo: 'movimiento', origen: { modulo: 'prestado', ref: 'x' } },
      ];
      return app;
    };
    test('aparecen en la cuenta que cambiaron, en "nu" para las cajitas, con candado y origen "Libro"', () => {
      const app = conLibro();
      const r = fila(app, 'subcuenta:k1', 'l1');
      assert.deepEqual([r.tipo, r.monto, r._secundario, r._origen], ['ingreso', 12.5, true, 'Libro · Intereses']);
      assert.ok(ids(app, 'cuenta:nu').includes('l1') && ids(app, 'cuenta:nu').includes('l2'));
      const c = fila(app, 'cuenta:nu', 'l2');
      assert.deepEqual([c.tipo, c.monto, c._origen], ['salida_manual', -2000, 'Libro · CDT']);
      assert.deepEqual([fila(app, 'cuenta:efectivo', 'l3').tipo, fila(app, 'cuenta:efectivo', 'l3')._origen], ['salida_manual', 'Libro · Ajuste']);
    });
    test('los movimientos de módulos del libro NO se duplican como fila: ya tienen la suya', () => {
      assert.ok(!ids(conLibro(), 'cuenta:efectivo').includes('l4'));
    });
    test('no aparecen en otras cuentas', () => {
      assert.ok(!ids(conLibro(), 'cuenta:nequi').includes('l1') && !ids(conLibro(), 'cuenta:z').includes('l3'));
    });
  });
});

describe('calcC-calcCDT', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const CORE_DIR = process.env.MIS_FINANZAS_CORE_DIR
    || path.join(__dirname, '..', 'js', 'core');
  const MODULES_DIR = process.env.MIS_FINANZAS_MODULES_DIR
    || path.join(__dirname, '..', 'js', 'modules');

  // calcC/calcCDT viven en js/core/rendimiento.js (núcleo, carga de entrada); cuentas.js sigue cargándose
  // por sus funciones de UI/mutación (materializarIntereses, etc.). cuentas.js referencia funciones de UI de otros archivos core que no
  // están en este harness (openSheet/toast/dialogo — navegacion.js /
  // events.js) a nivel de módulo. permissive:true las deja caer a no-op.
  // Ver tests/support/load-app.js para el porqué y el riesgo de esto.
  //
  // Se cargan prestado.js y calc-helpers.js también (aunque estos tests no
  // prueban sus funciones directamente): calcPatrimonioTotal() consulta
  // `Deudas` (js/core/calc-helpers.js) con un guard `typeof Deudas!=='undefined'`
  // — en modo permissive ESE guard siempre da true (el Proxy inventa un valor
  // para cualquier nombre), así que sin calc-helpers.js real cargado el guard
  // pasaría y `Deudas.totalPendiente(...)` no devolvería un número (NaN en la
  // resta final). Cargar el archivo real evita ese falso positivo del guard.
  // Orden igual que index.html: core-state.js → calc-helpers.js → módulos.
  function freshApp(sOverrides = {}) {
    const ctx = loadApp([
      path.join(CORE_DIR, 'core-state.js'), path.join(CORE_DIR, 'periodo.js'), path.join(CORE_DIR, 'rendimiento.js'),
      path.join(CORE_DIR, 'calc-helpers.js'),
      path.join(MODULES_DIR, 'subcuentas.js'),
      path.join(MODULES_DIR, 'cuentas.js'),
      path.join(CORE_DIR, 'split.js'), path.join(CORE_DIR, 'diferencial.js'), path.join(MODULES_DIR, 'prestado.js'),
    ], { permissive: true });
    aplicar(ctx.S, sOverrides);
    return ctx;
  }

  function daysAgo(n) {
    const d = new Date(Date.now() - n * 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  test('calcC — cajita sin fecha (recién creada, saldo aún no empezó a ganar) devuelve el saldo tal cual', () => {
    const ctx = freshApp({ nuRate: 9.3 });
    const c = { id: 'nu1', cuentaId: 'nu', nombre: 'Ahorros', saldo: 500000, fecha: null };
    const r = ctx.calcC(c);
    assert.equal(r.val, 500000);
    assert.equal(r.ganado, 0);
  });

  test('calcC — 365 días exactos a 9.3003% EA gana aprox el 9.3003% del saldo (la tasa ES la EA por definición)', () => {
    // Este es justo el número que laboratorio-subcuentas-nu.html validó contra
    // la app real de Nu (ver memoria del proyecto): 9.3003% EA, diario
    // compuesto, base 365. Un año exacto de interés compuesto diario a la
    // tasa EA X% debe dar como resultado EXACTAMENTE X% de crecimiento —
    // es la propiedad matemática que define qué es una tasa "efectiva anual".
    const ctx = freshApp({ nuRate: 9.3003 });
    const c = { id: 'nu1', cuentaId: 'nu', nombre: 'Ahorros', saldo: 1000000, fecha: daysAgo(365) };
    const r = ctx.calcC(c);
    const esperado = 1000000 * 1.093003;
    assert.ok(Math.abs(r.val - esperado) < 1, `esperaba ~${esperado}, dio ${r.val}`);
    assert.equal(r.dias, 365);
  });

  test('calcC — cambio de tasa a mitad de periodo compone por tramos, no con la tasa de hoy sobre todo', () => {
    // Simula: la cajita lleva 20 días abierta; la tasa era 9.0% los
    // primeros 10 días y subió a 9.3% hace 10 días. Los primeros 10 días
    // deben componer a la tasa vieja, los últimos 10 a la nueva — NO los
    // 20 días completos a la tasa nueva (lo que daría un cálculo ingenuo
    // sin tramos).
    //
    // OJO con _tasaVigenteEnFecha: una fecha anterior a CUALQUIER entrada
    // de historialTasasNu usa hist[0].tasa, NO nuRate — por eso acá
    // hay que registrar la tasa vieja como su propia entrada del
    // historial (no alcanza con nuRate solo).
    const tasaVieja = 9.0;
    const tasaNueva = 9.3;
    const inicioPeriodo = daysAgo(20);
    const fechaCambio = daysAgo(10);
    const ctxTramos = freshApp({
      nuRate: tasaNueva,
      historialTasasNu: [
        { fecha: inicioPeriodo, tasa: tasaVieja },
        { fecha: fechaCambio, tasa: tasaNueva },
      ],
    });
    const c1 = { id: 'nu1', cuentaId: 'nu', saldo: 1000000, fecha: inicioPeriodo };
    const porTramos = ctxTramos.calcC(c1).val;

    const ctxIngenuo = freshApp({ nuRate: tasaNueva }); // sin historial → toda la tasa nueva
    const c2 = { id: 'nu1', cuentaId: 'nu', saldo: 1000000, fecha: inicioPeriodo };
    const ingenuo = ctxIngenuo.calcC(c2).val;

    // Con tasa nueva > tasa vieja, componer 10 días a la vieja + 10 a la
    // nueva debe dar MENOS que componer los 20 días completos a la nueva.
    assert.ok(porTramos < ingenuo, `por tramos (${porTramos}) debería ser menor que ingenuo (${ingenuo})`);
  });

  test('calcC — incluye el saldo de encargos guardados en esa cajita como base del interés (gana intereses también)', () => {
    const ctx = freshApp({
      nuRate: 9.3,
      subcuentas: [{ id: 'nu1', cuentaId: 'nu', saldo: 500000, fecha: daysAgo(30) }],
      encargos: [{ saldoInicial: 200000, cuentaInicial: 'subcuenta:nu1', movimientos: [] }],
    });
    const c = ctx.S.subcuentas[0];
    const conEncargo = ctx.calcC(c).val;

    const ctxSinEncargo = freshApp({
      nuRate: 9.3,
      subcuentas: [{ id: 'nu1', cuentaId: 'nu', saldo: 500000, fecha: daysAgo(30) }],
    });
    const sinEncargo = ctxSinEncargo.calcC(ctxSinEncargo.S.subcuentas[0]).val;

    // Con más base (500k + 200k de encargo) el saldo PROPIO calculado
    // (val, que ya excluye el encargo) debe ser mayor que sin encargo,
    // porque el encargo también generó interés que queda a favor de quien
    // presta la cajita — ver comentario de calcC() en cuentas.js.
    assert.ok(conEncargo > sinEncargo, `con encargo (${conEncargo}) debería ganar más que sin encargo (${sinEncargo})`);
  });

  test('calcCDT — CDT vencido hoy mismo, sin fecha de vencimiento futura, calcula sobre los días transcurridos', () => {
    const ctx = freshApp();
    const cdt = { monto: 5000000, tasa: 9.5, tasaRetencion: 4, inicio: daysAgo(90) };
    const r = ctx.calcCDT(cdt);
    assert.equal(r.dias, 90);
    assert.ok(r.ganado > 0, 'debería haber ganado algo en 90 días');
    assert.ok(r.retencion > 0, 'debería haber retención (RTE)');
    assert.equal(r.val, cdt.monto + r.ganado);
  });

  test('calcCDT — el bruto se redondea a los $0,50 más cercanos antes de aplicar RTE (regla real de Nu)', () => {
    const ctx = freshApp();
    const cdt = { monto: 3173456, tasa: 9.12, tasaRetencion: 4, inicio: daysAgo(47) };
    const r = ctx.calcCDT(cdt);
    // El bruto redondeado siempre debe ser múltiplo de 0.5
    const esMultiploDeMedio = Math.abs((r.ganado_bruto * 2) - Math.round(r.ganado_bruto * 2)) < 1e-9;
    assert.ok(esMultiploDeMedio, `ganado_bruto (${r.ganado_bruto}) no es múltiplo de 0.5`);
  });

  test('calcCDT — sin monto o sin fecha de inicio, devuelve el monto tal cual sin ganar nada', () => {
    const ctx = freshApp();
    // JSON.parse/stringify: el objeto que devuelve calcCDT() lo crea el
    // código corriendo DENTRO del contexto vm (su propio realm, con su
    // propio Object.prototype) — assert.deepEqual directo contra un
    // objeto literal de este archivo compara también el prototipo y da
    // un falso negativo aunque los valores sean idénticos. Round-trip
    // por JSON lo normaliza a un objeto plano de este realm.
    assert.deepEqual(JSON.parse(JSON.stringify(ctx.calcCDT(null))), { val: 0, ganado: 0, ganado_bruto: 0, retencion: 0, dias: 0 });
    assert.equal(ctx.calcCDT({ monto: 100000 }).val, 100000); // sin `inicio`
  });

  test('calcPatrimonioTotal — usa calcC (interés real de rendimiento.js), no el saldo crudo', () => {
    const ctx = freshApp({
      nuRate: 9.3003,
      subcuentas: [{ id: 'nu1', cuentaId: 'nu', saldo: 1000000, fecha: daysAgo(365) }],
    });
    const patrimonio = ctx.calcPatrimonioTotal();
    // Sin interés daría exactamente 1000000; con calcC debe ser ~1093003 (ver test de 365 días arriba).
    assert.ok(patrimonio > 1050000, `esperaba patrimonio > 1.05M con interés real, dio ${patrimonio}`);
  });


  // ── Rendimientos por mes (Periodo.rendimientosDelMes): el interés se reparte por mes y se anota al materializar ──
  const mesDe = f => f.slice(0, 7);

  test('rendimientoSubcuentaPorMes — repartido por mes suma exactamente calcC(c).ganado y cada mes cae en su mes', () => {
    const ctx = freshApp({ nuRate: 9.3, subcuentas: [] });
    const c = { id: 'nu1', cuentaId: 'nu', nombre: 'Ahorros', saldo: 1000000, fecha: daysAgo(75) };
    const porMes = ctx.rendimientoSubcuentaPorMes(c);
    const suma = Object.values(porMes).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(suma - ctx.calcC(c).ganado) < 0.01, `suma ${suma} vs ${ctx.calcC(c).ganado}`);
    assert.ok(Object.keys(porMes).length >= 3, 'más de 75 días cruzan al menos 3 meses');
    assert.ok(Object.keys(porMes).every(k => /^\d{4}-\d{2}$/.test(k) && k >= mesDe(c.fecha)));
    assert.ok(porMes[mesDe(daysAgo(0))] > 0, 'el mes en curso también rinde');
  });

  test('calcC(c, hasta) — sin argumento es idéntico a antes; con una fecha pasada da el valor a ese día', () => {
    const ctx = freshApp({ nuRate: 9.3 });
    const c = { id: 'nu1', cuentaId: 'nu', nombre: 'Ahorros', saldo: 1000000, fecha: daysAgo(40) };
    assert.equal(ctx.calcC(c).val, ctx.calcC(c, daysAgo(0)).val);
    assert.equal(ctx.calcC(c, c.fecha).ganado, 0);
    assert.ok(ctx.calcC(c, daysAgo(20)).ganado < ctx.calcC(c).ganado);
  });

  test('materializarIntereses — anota lo ganado por mes en c.rendimientos y Periodo.rendimientosDelMes lo reporta sin tocar el ingreso', () => {
    const c = { id: 'nu1', cuentaId: 'nu', nombre: 'Ahorros', saldo: 1000000, fecha: daysAgo(75) };
    const ctx = freshApp({ nuRate: 9.3, subcuentas: [c], movimientos: [], gastosVar: [], modulos: {}, ingresosFijos: [], pagosGastosFijos: {} });
    const ganado = ctx.calcC(c).ganado;
    ctx.materializarIntereses(c);
    const anotado = Object.values(c.rendimientos).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(anotado - ganado) < 0.05, `anotado ${anotado} vs ganado ${ganado}`);
    assert.equal(c.fecha, daysAgo(0), 'el saldo ya incluye el interés y el conteo reinicia');
    const mes = mesDe(daysAgo(0));
    assert.ok(Math.abs(ctx.Periodo.rendimientosDelMes(mes).subcuentas - c.rendimientos[mes]) < 0.05, 'materializado + pendiente (≈0)');
    assert.equal(ctx.Periodo.ingresosDelMes(mes).total, 0, 'los rendimientos NO entran al ingreso operativo');
    assert.ok(ctx.Periodo.balanceDelMes(mes).rendimientos.total > 0);
  });
});

describe('cdt-campos', () => {
  // tests/cdt-campos.test.js — validación de campos del CDT y edición de un CDT existente (cuentas.js)
  // validarCamposCDT es pura y la usan crear y editar (misma regla en los dos). La edición no depende del saldo
  // de la cajita: el capital ya está invertido. Antes, al editar corrían a la vez el listener de "crear" y el
  // de "guardar": con la cajita en $0 salía "Saldo insuficiente" y, con saldo, se creaba un CDT duplicado.
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const plano = x => JSON.parse(JSON.stringify(x));

  const AHORA = new Date('2026-10-05T12:00:00');
  const base = { tasa: '9,25', tasaRetencion: '4,00', inicio: '2026-10-01', vence: '2027-01-01', tasaDefecto: 9.25, tasaRetencionDefecto: 4, inicioDefecto: '2026-10-05' };

  describe('validarCamposCDT', () => {
    const app = loadApp(ARCHIVOS, { permissive: true });
    const v = (campos) => plano(app.validarCamposCDT({ ...base, ...campos }, AHORA));

    test('campos válidos: devuelve tasa, tasaRetencion y fechas ya interpretadas', () => {
      assert.deepEqual(v({}), { ok: true, tasa: 9.25, tasaRetencion: 4, inicio: '2026-10-01', vence: '2027-01-01' });
    });
    test('tasa vacía usa el valor por defecto; tasa 0, negativa o texto se rechaza (no se vuelve 9,25 en silencio)', () => {
      assert.equal(v({ tasa: '' }).tasa, 9.25);
      assert.equal(v({ tasa: '', tasaDefecto: 11.5 }).tasa, 11.5);
      for (const tasa of ['0', '0,00', 'abc', '-3']) {
        const r = v({ tasa });
        assert.equal(r.ok, false, `tasa ${tasa}`);
        assert.match(r.mensaje, /tasa/i);
      }
    });
    test('tasa con tope: hasta 100 vale, y 925 (un 9,25 con la coma mal puesta) se rechaza igual que en Ahorro y Tarjetas', () => {
      assert.equal(v({ tasa: '100' }).tasa, 100);
      for (const tasa of ['925', '100,5', '101']) {
        const r = v({ tasa });
        assert.equal(r.ok, false, `tasa ${tasa}`);
        assert.match(r.mensaje, /entre 0 y 100/);
      }
    });
    test('RTE: vacía usa el defecto, 0 se respeta, punto o coma valen', () => {
      assert.equal(v({ tasaRetencion: '' }).tasaRetencion, 4);
      assert.equal(v({ tasaRetencion: '', tasaRetencionDefecto: 7 }).tasaRetencion, 7);
      assert.equal(v({ tasaRetencion: '0' }).tasaRetencion, 0);
      assert.equal(v({ tasaRetencion: '3,5' }).tasaRetencion, 3.5);
      assert.equal(v({ tasaRetencion: '3.5' }).tasaRetencion, 3.5);
    });
    test('RTE no numérica, negativa o mayor a 100 se rechaza', () => {
      for (const tasaRetencion of ['abc', '-1', '4%', '4,5,6']) assert.match(v({ tasaRetencion: tasaRetencion }).mensaje, /no es un número válido/, `tasaRetencion ${tasaRetencion}`);
      assert.match(v({ tasaRetencion: '150' }).mensaje, /no puede pasar de 100/);
    });
    test('apertura vacía usa el defecto; una apertura futura se rechaza', () => {
      assert.equal(v({ inicio: '' }).inicio, '2026-10-05');
      assert.match(v({ inicio: '2030-01-01' }).mensaje, /no puede ser futura/);
    });
    test('vencimiento obligatorio y posterior a la apertura (el mismo día tampoco vale)', () => {
      assert.match(v({ vence: '' }).mensaje, /Debes definir la fecha de vencimiento/);
      assert.match(v({ vence: '2026-10-01' }).mensaje, /posterior a la apertura/);
      assert.match(v({ vence: '2026-09-01' }).mensaje, /posterior a la apertura/);
      assert.equal(v({ vence: '2026-10-02' }).ok, true);
    });
  });

  describe('editar un CDT existente', () => {
    function domFalso(app) {
      const cache = {};
      const el = () => ({ value: '', textContent: '', innerHTML: '', checked: false, style: {}, dataset: {}, readOnly: false, focus() {}, addEventListener() {},
        dispatchEvent() {}, querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
      app.document.getElementById = id => (cache[id] = cache[id] || el());
      return cache;
    }
    function entorno({ saldo }) {
      const app = loadApp(ARCHIVOS, { permissive: true });
      aplicar(app.S, { movimientos: [], gastosVar: [], encargos: [], historialTasasNu: [],
        cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }],
        subcuentas: [{ id: 'a', cuentaId: 'nu', nombre: 'A', saldo, fecha: app.hoy(),
          cdts: [{ id: 'd1', monto: 1000000, tasa: 9.25, tasaRetencion: 4, inicio: '2026-01-01', vence: '2027-01-01' }] }] });
      const campos = domFalso(app);
      const toasts = [], cerrados = [];
      let guardados = 0;
      app.toast = (msg, tipo) => toasts.push({ msg, tipo });
      app.dialogo = async () => true;
      app.closeSheet = n => cerrados.push(n);
      app.openSheet = () => {};
      app.save = () => { guardados++; };
      app.refresh = () => {};
      return { app, campos, toasts, cerrados, guardados: () => guardados, subcuenta: () => app.S.subcuentas[0], cdt: () => app.S.subcuentas[0].cdts[0] };
    }
    async function abrirEdicion(e) {
      await e.app.editarCDT('a', 'd1');
      assert.equal(e.campos.cdt_monto.readOnly, true, 'el capital queda de solo lectura');
      assert.equal(e.campos.cdtSheetTitle.textContent, 'Editar CDT');
      assert.equal(e.campos['btn-confirmar-crear-cdt'].textContent, 'Guardar cambios');
    }

    for (const saldo of [0, 5000000]) {
      test(`con la cajita en $${saldo}: solo "CDT actualizado", sin crear otro CDT ni mover plata`, async () => {
        const e = entorno({ saldo }); await abrirEdicion(e);
        e.campos.cdt_tasa.value = '10,5'; e.campos.cdt_vence.value = '2027-06-01';
        e.app.confirmarSheetCDT();
        assert.deepEqual(plano(e.toasts), [{ msg: 'CDT actualizado', tipo: 'ok' }]);
        assert.equal(e.subcuenta().cdts.length, 1);
        assert.equal(e.subcuenta().saldo, saldo);
        assert.equal(e.cdt().tasa, 10.5);
        assert.equal(e.cdt().vence, '2027-06-01');
        assert.equal(e.cdt().monto, 1000000, 'el capital no cambia');
        assert.deepEqual(plano(e.cerrados), ['crear-cdt']);
        assert.equal(e.campos['btn-confirmar-crear-cdt'].textContent, 'Crear CDT', 'el sheet vuelve a modo crear');
      });
    }
    test('un error de validación no modifica el CDT y el sheet sigue abierto para corregir', async () => {
      for (const [campo, valor] of [['cdt_vence', '2026-01-01'], ['cdt_vence', ''], ['cdt_rte', 'abc'], ['cdt_rte', '150'], ['cdt_tasa', '0'], ['cdt_inicio', '2030-01-01']]) {
        const e = entorno({ saldo: 0 }); await abrirEdicion(e);
        e.campos[campo].value = valor;
        e.app.confirmarSheetCDT();
        assert.equal(e.toasts.at(-1).tipo, 'err', `${campo}=${valor}`);
        assert.equal(e.cdt().tasa, 9.25, `${campo}=${valor}`);
        assert.equal(e.cerrados.length, 0, `${campo}=${valor}: no se cierra`);
        assert.equal(e.guardados(), 0, `${campo}=${valor}: no se guarda`);
      }
    });
    test('la RTE 0 se acepta al editar', async () => {
      const e = entorno({ saldo: 0 }); await abrirEdicion(e);
      e.campos.cdt_rte.value = '0'; e.app.confirmarSheetCDT();
      assert.equal(e.cdt().tasaRetencion, 0);
    });
    test('cancelar la edición y abrir "crear": el sheet vuelve a modo crear y no pisa el CDT anterior', async () => {
      const e = entorno({ saldo: 5000000 }); await abrirEdicion(e);
      e.app.abrirCrearCDT('a');
      assert.equal(e.campos.cdt_monto.readOnly, false);
      assert.equal(e.campos.cdtSheetTitle.textContent, 'Crear CDT en cajita');
      assert.equal(e.campos['btn-confirmar-crear-cdt'].textContent, 'Crear CDT');
      e.campos.cdt_monto.value = '200.000,00'; e.campos.cdt_tasa.value = '8';
      e.campos.cdt_inicio.value = '2026-10-01'; e.campos.cdt_vence.value = '2027-06-01'; e.campos.cdt_rte.value = '4';
      e.app.confirmarSheetCDT();
      assert.equal(e.subcuenta().cdts.length, 2);
      assert.equal(Math.round(e.subcuenta().saldo), 4800000);
      assert.equal(e.subcuenta().cdts[0].tasa, 9.25, 'el CDT existente no se toca');
    });
  });
});

describe('chequeo-nu', () => {
  // tests/chequeo-nu.test.js — "Chequeo rápido de cajitas Nu" y "Agregar dinero" (cuentas.js)
  // Para el chequeo, un campo vacío o en 0 significa "no anoté nada": antes se guardaba como lectura real, ponía la cajita en
  // 0 y ensuciaba S.chequeosNu.
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const plano = x => JSON.parse(JSON.stringify(x));

  function entornoChequeo({ subcuentas, lecturas, dialogoRespuesta = true }) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    const hoyStr = app.hoy();
    // El chequeo solo existe con la tasa configurada y con cajitas que ya llevan un día completo de intereses
    // (por defecto, 3 días: así las pruebas de abajo siguen midiendo lo suyo; qué cajitas entran se prueba en
    // 'chequeo-nu — qué cajitas entran').
    const hace3 = new Date(Date.now() - 3 * 86400000);
    const fechaApta = hace3.getFullYear() + '-' + String(hace3.getMonth() + 1).padStart(2, '0') + '-' + String(hace3.getDate()).padStart(2, '0');
    aplicar(app.S, { movimientos: [], gastosVar: [], encargos: [], chequeosNu: [], historialTasasNu: [], nuRate: 9.3,
      cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }],
      subcuentas: subcuentas.map(c => ({ nombre: c.id.toUpperCase(), fecha: fechaApta, ...c })) });
    abrirAhorro(app);
    const inputs = Object.entries(lecturas).map(([id, value]) => ({ value, dataset: { chqSubcuenta: id } }));
    app.document.querySelectorAll = sel => (String(sel).includes('data-chq-subcuenta') ? inputs : []);
    const toasts = [], dialogos = [], cerrados = [];
    let guardados = 0;
    app.toast = (msg, tipo) => toasts.push({ msg, tipo });
    app.dialogo = async (...a) => { dialogos.push(a); return dialogoRespuesta; };
    app.closeSheet = n => cerrados.push(n);
    app.save = () => { guardados++; };
    app.refresh = () => {};
    return { app, hoyStr, toasts, dialogos, cerrados, guardados: () => guardados,
      subcuenta: id => app.S.subcuentas.find(c => c.id === id) };
  }

  describe('guardarChequeoNu — campos sin anotar', () => {
    test('una cajita real + otra que se tocó y quedó en 0,00: solo se guarda la real', async () => {
      const e = entornoChequeo({ subcuentas: [{ id: 'a', cuentaId: 'nu', saldo: 100000 }, { id: 'b', cuentaId: 'nu', saldo: 500000 }], lecturas: { a: '100.500,00', b: '0,00' } });
      await e.app.guardarChequeoNu();
      assert.equal(e.subcuenta('a').saldo, 100500);
      assert.equal(e.subcuenta('b').saldo, 500000, 'la cajita sin anotar no se toca (antes quedaba en 0)');
      assert.deepEqual(plano(e.app.S.chequeosAhorro), [{ fecha: e.hoyStr, subcuentaId: 'a', saldoReal: 100500 }]);
      assert.equal(e.guardados(), 1);
    });
    test('una cajita con saldo chico (< $1.000) tampoco se pone en 0 por tocarla', async () => {
      // Con el código anterior el aviso de "se aleja mucho" no saltaba por debajo de $1.000: se ponía en 0 en silencio.
      const e = entornoChequeo({ subcuentas: [{ id: 'a', cuentaId: 'nu', saldo: 100000 }, { id: 'b', cuentaId: 'nu', saldo: 800 }], lecturas: { a: '100.000,00', b: '0,00' } });
      await e.app.guardarChequeoNu();
      assert.equal(e.subcuenta('b').saldo, 800);
      assert.equal(e.app.S.chequeosAhorro.some(c => c.subcuentaId === 'b'), false);
    });
    test('todo en 0,00 o vacío: avisa y no guarda nada', async () => {
      for (const lecturas of [{ a: '0,00', b: '0,00' }, { a: '', b: '' }]) {
        const e = entornoChequeo({ subcuentas: [{ id: 'a', cuentaId: 'nu', saldo: 1000 }, { id: 'b', cuentaId: 'nu', saldo: 2000 }], lecturas });
        await e.app.guardarChequeoNu();
        assert.match(e.toasts.at(-1).msg, /No pusiste ningún saldo/);
        assert.equal(e.guardados(), 0);
        assert.equal(e.cerrados.length, 0);
        assert.equal(e.app.S.chequeosAhorro.length, 0);
        assert.equal(e.subcuenta('a').saldo, 1000);
      }
    });
  });

  describe('guardarChequeoNu — comportamiento que no debe cambiar', () => {
    test('una lectura normal corrige el saldo, la fecha y guarda el chequeo', async () => {
      const e = entornoChequeo({ subcuentas: [{ id: 'a', cuentaId: 'nu', saldo: 100000, fecha: '2026-01-01' }], lecturas: { a: '100.300,00' } });
      // fecha vieja → el calculado ya incluye intereses de meses: se acepta lo anotado de todos modos
      await e.app.guardarChequeoNu();
      assert.equal(e.subcuenta('a').saldo, 100300);
      assert.equal(e.subcuenta('a').fecha, e.hoyStr);
      assert.equal(e.app.S.chequeosAhorro.length, 1);
    });
    test('un valor muy lejano al calculado pide confirmación; si se cancela no se guarda nada', async () => {
      const e = entornoChequeo({ subcuentas: [{ id: 'a', cuentaId: 'nu', saldo: 100000 }], lecturas: { a: '900.000,00' }, dialogoRespuesta: false });
      await e.app.guardarChequeoNu();
      assert.equal(e.dialogos.length, 1);
      assert.equal(e.subcuenta('a').saldo, 100000);
      assert.equal(e.app.S.chequeosAhorro.length, 0);
      assert.equal(e.guardados(), 0);
    });
    test('si se confirma el aviso, se guarda', async () => {
      const e = entornoChequeo({ subcuentas: [{ id: 'a', cuentaId: 'nu', saldo: 100000 }], lecturas: { a: '900.000,00' }, dialogoRespuesta: true });
      await e.app.guardarChequeoNu();
      assert.equal(e.subcuenta('a').saldo, 900000);
      assert.equal(e.app.S.chequeosAhorro.length, 1);
    });
    test('un segundo chequeo el mismo día reemplaza al primero (no duplica)', async () => {
      const e = entornoChequeo({ subcuentas: [{ id: 'a', cuentaId: 'nu', saldo: 100000 }], lecturas: { a: '100.100,00' } });
      await e.app.guardarChequeoNu();
      e.app.document.querySelectorAll = () => [{ value: '100.200,00', dataset: { chqSubcuenta: 'a' } }];
      await e.app.guardarChequeoNu();
      assert.equal(e.app.S.chequeosAhorro.length, 1);
      assert.equal(e.app.S.chequeosAhorro[0].saldoReal, 100200);
    });
  });

  describe('Mover plata · Agregar', () => {
    const { domMover } = require('./support/dom-mover');
    function entornoAgregar({ monto, desc = 'Mesada', apertura = false }) {
      const app = loadApp(ARCHIVOS, { permissive: true });
      aplicar(app.S, { subcuentas: [], movimientos: [], gastosVar: [],
        cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 1000 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }] });
      const campos = domMover(app);
      const toasts = [], cerrados = [];
      let guardados = 0;
      app.toast = (msg, tipo) => toasts.push({ msg, tipo });
      app.closeSheet = n => cerrados.push(n);
      app.openSheet = () => {};
      app.save = () => { guardados++; };
      app.refresh = () => {};
      app.fuenteLabel = f => ({ 'cuenta:nequi': 'Nequi' }[f] || f);
      app.abrirAgregarDinero('cuenta:nequi');
      guardados = 0;
      campos.moverDestino.value = 'cuenta:nequi';
      campos.moverMonto.value = monto; campos.moverDesc.value = desc; campos.moverFecha.value = '2026-10-05'; campos.moverEsApertura.checked = apertura;
      return { app, toasts, cerrados, guardados: () => guardados, saldo: () => app.getSaldoFuente('cuenta:nequi') };
    }
    test('un monto válido suma, registra y cierra', () => {
      const e = entornoAgregar({ monto: '500,00' });
      e.app.confirmarMoverPlata();
      assert.equal(e.saldo(), 1500);
      assert.equal(e.app.S.movimientos.length, 1);
      assert.deepEqual(plano(e.cerrados), ['mover-plata']);
    });
    test('monto 0 o vacío avisa (antes: no pasaba nada y no se sabía por qué) y no mueve nada', () => {
      for (const monto of ['0,00', '']) {
        const e = entornoAgregar({ monto });
        e.app.confirmarMoverPlata();
        assert.equal(e.toasts.at(-1).msg, 'Ingresa un monto válido');
        assert.equal(e.saldo(), 1000);
        assert.equal(e.app.S.movimientos.length, 0);
        assert.equal(e.guardados(), 0);
      }
    });
    test('sin descripción pide la descripción', () => {
      const e = entornoAgregar({ monto: '500,00', desc: '' });
      e.app.confirmarMoverPlata();
      assert.match(e.toasts.at(-1).msg, /Describe/);
      assert.equal(e.saldo(), 1000);
    });
    test('como saldo inicial la descripción es opcional y queda registrado como apertura', () => {
      const e = entornoAgregar({ monto: '500,00', desc: '', apertura: true });
      e.app.confirmarMoverPlata();
      assert.equal(e.saldo(), 1500);
      assert.equal(e.app.S.movimientos[0].tipo, 'apertura');
    });
  });
});

describe('nu-cdt', () => {
  // tests/nu-cdt.test.js — "Salió plata de Nu" y "Crear CDT" (cuentas.js)
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const plano = x => JSON.parse(JSON.stringify(x));

  // Elemento DOM falso que se crea al pedirlo por id (los campos del sheet se llenan DESPUÉS de abrirlo,
  // porque abrirNuMovimiento/abrirCrearCDT los limpian).
  function domFalso(app) {
    const cache = {};
    const el = () => ({ value: '', textContent: '', innerHTML: '', checked: false, hidden: false, placeholder: '', selectedIndex: 0, style: {}, dataset: {}, focus() {}, addEventListener() {}, setAttribute() {},
      querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
    app.document.getElementById = id => (cache[id] = cache[id] || el());
    return cache;
  }

  function entornoNu({ tipo = 'salida', saldo = 5000, monto, desc = 'Pago', nombre = 'Cajita <A>' }) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    aplicar(app.S, { movimientos: [], gastosVar: [], encargos: [], historialTasasNu: [], nuRate: 9.3,
      cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }],
      subcuentas: [{ id: 'a', cuentaId: 'nu', nombre, saldo, fecha: app.hoy() }] });
    const campos = domFalso(app);
    const toasts = [], cerrados = [];
    let guardados = 0;
    app.toast = (msg, t, ms) => toasts.push({ msg, tipo: t, ms });
    app.closeSheet = n => cerrados.push(n);
    app.openSheet = () => {};
    app.save = () => { guardados++; };
    app.refresh = () => {};
    abrirAhorro(app);
    app.abrirNuMovimiento(tipo);
    guardados = 0;
    campos.moverOrigen.value = 'subcuenta:a'; campos.moverDestino.value = 'subcuenta:a';
    campos.moverMonto.value = monto; campos.moverDesc.value = desc; campos.moverFecha.value = '2026-10-05';
    const saldoSubcuenta = () => app.getSaldoFuente('subcuenta:a');
    return { app, toasts, cerrados, guardados: () => guardados, saldoSubcuenta, subcuenta: () => app.S.subcuentas[0] };
  }

  describe('Mover plata desde Nu — salida', () => {
    test('sacar menos que el saldo: descuenta, registra el movimiento y cierra', () => {
      const e = entornoNu({ saldo: 5000, monto: '2.000,00' });
      e.app.confirmarMoverPlata();
      assert.equal(Math.round(e.saldoSubcuenta()), 3000);
      assert.equal(e.app.S.movimientos.length, 1);
      assert.equal(e.app.S.movimientos[0].monto, 2000);
      assert.equal(e.app.S.movimientos[0].fuente, 'subcuenta:a');
      assert.equal(e.guardados(), 1);
      assert.deepEqual(plano(e.cerrados), ['mover-plata']);
    });
    test('sacar exactamente todo el saldo funciona', () => {
      const e = entornoNu({ saldo: 5000, monto: '5.000,00' });
      e.app.confirmarMoverPlata();
      assert.equal(Math.round(e.saldoSubcuenta()), 0);
      assert.equal(e.app.S.movimientos.length, 1);
    });
    test('sacar MÁS que el saldo: no mueve nada, no toca la cajita y avisa (antes: saldo 0 y movimiento por el monto completo)', () => {
      const e = entornoNu({ saldo: 5000, monto: '20.000,00' });
      const antes = JSON.stringify(e.subcuenta());
      e.app.confirmarMoverPlata();
      assert.equal(JSON.stringify(e.subcuenta()), antes, 'ni siquiera materializa intereses a medias');
      assert.equal(e.app.S.movimientos.length, 0);
      assert.equal(e.guardados(), 0);
      assert.equal(e.cerrados.length, 0);
      assert.match(e.toasts.at(-1).msg, /Saldo insuficiente en Cajita <A> \(Nu\). Disponible: \$5\.000/);
      assert.equal(e.toasts.at(-1).ms, 3500);
    });
    test('una ENTRADA no se limita por el saldo', () => {
      const e = entornoNu({ tipo: 'entrada', saldo: 100, monto: '20.000,00', desc: 'Sueldo' });
      e.app.confirmarMoverPlata();
      assert.equal(Math.round(e.saldoSubcuenta()), 20100);
      assert.equal(e.app.S.movimientos.length, 1);
    });
    test('monto 0 avisa y no mueve nada', () => {
      const e = entornoNu({ saldo: 5000, monto: '0,00' });
      e.app.confirmarMoverPlata();
      assert.equal(e.app.S.movimientos.length, 0);
      assert.equal(e.guardados(), 0);
    });
  });

  describe('cerrar un CDT: el valor real que depositó el banco manda (vencido o antes de vencer)', () => {
    function entornoCierre({ vence, anticipado }) {
      const app = loadApp(ARCHIVOS, { permissive: true });
      aplicar(app.S, { movimientos: [], gastosVar: [], encargos: [], historialTasasNu: [],
        cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }],
        subcuentas: [{ id: 'a', cuentaId: 'nu', nombre: 'A', saldo: 50000, fecha: app.hoy(),
          cdts: [{ id: 'd1', monto: 1000000, tasa: 9.25, tasaRetencion: 4, inicio: '2026-01-01', vence }] }] });
      const campos = domFalso(app), dialogos = [], toasts = [];
      app.dialogo = async (titulo, texto, boton, peligro) => { dialogos.push({ titulo, texto, boton, peligro }); return app._responde !== false; };
      app.toast = (msg, t) => toasts.push({ msg, tipo: t }); app.openSheet = () => {}; app.closeSheet = () => {}; app.save = () => {}; app.refresh = () => {};
      app.abrirCobrarCDT('a', 'd1', false, anticipado);
      return { app, campos, dialogos, toasts, subcuenta: () => app.S.subcuentas[0] };
    }
    const venceFuturo = String(new Date().getFullYear() + 1) + '-06-15';
    test('antes de vencer: se acredita lo que de verdad depositó el banco (menos que el estimado por penalización), no el rendimiento teórico', async () => {
      const e = entornoCierre({ vence: venceFuturo, anticipado: true });
      assert.equal(e.campos.cobrar_intro.textContent.includes('aún no vence'), true);
      e.campos.cobrar_valor.value = '1.020.000,00';
      await e.app.confirmarCobrarCDT();
      assert.equal(Math.round(e.subcuenta().saldo), 1070000, 'saldo previo 50.000 + 1.020.000 reales');
      assert.equal((e.subcuenta().cdts || []).length, 0);
      assert.match(e.dialogos[0].titulo, /antes de vencer/); assert.match(e.dialogos[0].texto, /menos que el estimado/);
      assert.equal(e.dialogos[0].peligro, false);
    });
    test('antes de vencer puede volver menos que el capital (venta en el mercado): se permite pero se avisa cuánto se pierde', async () => {
      const e = entornoCierre({ vence: venceFuturo, anticipado: true });
      e.campos.cobrar_valor.value = '950.000,00';
      await e.app.confirmarCobrarCDT();
      assert.match(e.dialogos[0].texto, /perderías \$50\.000/); assert.equal(e.dialogos[0].peligro, true);
      assert.equal(Math.round(e.subcuenta().saldo), 1000000);
      assert.equal((e.subcuenta().cdts || []).length, 0);
    });
    test('antes de vencer, si no confirmas el aviso no se toca nada', async () => {
      const e = entornoCierre({ vence: venceFuturo, anticipado: true }); e.app._responde = false;
      e.campos.cobrar_valor.value = '950.000,00';
      await e.app.confirmarCobrarCDT();
      assert.equal(Math.round(e.subcuenta().saldo), 50000); assert.equal(e.subcuenta().cdts.length, 1);
    });
    test('un CDT vencido sigue sin aceptar menos que el capital', async () => {
      const e = entornoCierre({ vence: '2026-02-01', anticipado: false });
      e.campos.cobrar_valor.value = '950.000,00';
      await e.app.confirmarCobrarCDT();
      assert.equal(e.dialogos.length, 0); assert.equal(e.toasts.at(-1).tipo, 'err');
      assert.equal(Math.round(e.subcuenta().saldo), 50000); assert.equal(e.subcuenta().cdts.length, 1);
    });
    test('liberarCDTManual (el botón «Cerrar CDT») abre el flujo con valor real en modo anticipado', async () => {
      const e = entornoCierre({ vence: venceFuturo, anticipado: false });
      await e.app.liberarCDTManual('a', 'd1');
      assert.equal(e.campos.cobrar_intro.textContent.includes('aún no vence'), true);
      assert.equal(e.subcuenta().cdts.length, 1, 'abrir el flujo no cierra nada por sí solo');
    });
  });

  describe('confirmarCrearCDT — RTE', () => {
    function entornoCDT({ tasaRetencion: tasaRetencion, monto = '100.000,00', saldo = 1000000 }) {
      const app = loadApp(ARCHIVOS, { permissive: true });
      aplicar(app.S, { movimientos: [], gastosVar: [], encargos: [], historialTasasNu: [],
        cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }],
        subcuentas: [{ id: 'a', cuentaId: 'nu', nombre: 'A', saldo, fecha: app.hoy() }] });
      const campos = domFalso(app);
      const toasts = [], cerrados = [];
      let guardados = 0;
      app.toast = (msg, t) => toasts.push({ msg, tipo: t });
      app.closeSheet = n => cerrados.push(n);
      app.openSheet = () => {};
      app.save = () => { guardados++; };
      app.refresh = () => {};
      app.abrirCrearCDT('a');
      guardados = 0;
      const venceAnio = String(new Date().getFullYear() + 1) + '-06-15';
      Object.assign(campos.cdt_monto, { value: monto }); Object.assign(campos.cdt_tasa, { value: '9,25' });
      Object.assign(campos.cdt_rte, { value: tasaRetencion }); Object.assign(campos.cdt_inicio, { value: app.hoy() });
      Object.assign(campos.cdt_vence, { value: venceAnio });
      return { app, toasts, cerrados, guardados: () => guardados, cdts: () => app.S.subcuentas[0].cdts || [] };
    }
    test('RTE "4,00" (el valor por defecto del formulario) → 4', () => {
      const e = entornoCDT({ tasaRetencion: '4,00' }); e.app.confirmarCrearCDT();
      assert.equal(e.cdts().length, 1); assert.equal(e.cdts()[0].tasaRetencion, 4);
    });
    test('RTE vacío → 4 (por defecto)', () => {
      const e = entornoCDT({ tasaRetencion: '' }); e.app.confirmarCrearCDT();
      assert.equal(e.cdts().length, 1); assert.equal(e.cdts()[0].tasaRetencion, 4);
    });
    test('RTE 0 se respeta (antes la creación lo convertía en 4; la edición ya lo aceptaba)', () => {
      for (const tasaRetencion of ['0', '0,00']) {
        const e = entornoCDT({ tasaRetencion: tasaRetencion }); e.app.confirmarCrearCDT();
        assert.equal(e.cdts().length, 1, `tasaRetencion ${tasaRetencion}`); assert.equal(e.cdts()[0].tasaRetencion, 0, `tasaRetencion ${tasaRetencion}`);
      }
    });
    test('RTE con decimales y punto o coma', () => {
      for (const [tasaRetencion, esperado] of [['3,5', 3.5], ['3.5', 3.5], ['7', 7]]) {
        const e = entornoCDT({ tasaRetencion: tasaRetencion }); e.app.confirmarCrearCDT();
        assert.equal(e.cdts()[0].tasaRetencion, esperado, `tasaRetencion ${tasaRetencion}`);
      }
    });
    test('RTE no numérico, negativo o > 100 se rechaza y no crea nada ni toca el saldo', () => {
      for (const tasaRetencion of ['abc', '-1', '4%', '150', '4,5,6']) {
        const e = entornoCDT({ tasaRetencion: tasaRetencion }); e.app.confirmarCrearCDT();
        assert.equal(e.cdts().length, 0, `tasaRetencion ${tasaRetencion}`);
        assert.equal(e.guardados(), 0, `tasaRetencion ${tasaRetencion}`);
        assert.equal(Math.round(e.app.S.subcuentas[0].saldo), 1000000, `tasaRetencion ${tasaRetencion}`);
        assert.equal(e.toasts.at(-1).tipo, 'err', `tasaRetencion ${tasaRetencion}`);
      }
    });
    test('un CDT válido descuenta el monto de la cajita', () => {
      const e = entornoCDT({ tasaRetencion: '4,00', monto: '100.000,00' }); e.app.confirmarCrearCDT();
      assert.equal(Math.round(e.app.S.subcuentas[0].saldo), 900000);
      assert.equal(e.cdts()[0].monto, 100000);
    });
    test('monto mayor al saldo de la cajita se rechaza', () => {
      const e = entornoCDT({ tasaRetencion: '4,00', monto: '2.000.000,00' }); e.app.confirmarCrearCDT();
      assert.equal(e.cdts().length, 0);
      assert.match(e.toasts.at(-1).msg, /Saldo insuficiente/);
    });
  });
});

describe('restar-dinero', () => {
  // tests/restar-dinero.test.js — "Restar dinero" de una cuenta (cuentas.js)
  // descontarFuente() recorta el saldo en 0, pero registrarSalida() guarda el monto COMPLETO. Sin una
  // guarda de saldo, restar más de lo que hay deja el historial diciendo que salió más plata de la que
  // había, y borrar ese movimiento (sumarFuente(monto)) devuelve de más.
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const plano = x => JSON.parse(JSON.stringify(x));

  function entorno({ fuente = 'cuenta:nequi', saldo = 5000, monto, desc = 'Retiro de prueba' }) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    aplicar(app.S, { subcuentas: [], movimientos: [], gastosVar: [], cuentas: [
      { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 },
      { id: 'z', producto: 'ahorros', nombre: 'Ahorro <z>', saldo: 0, movimientos: [] }] });
    app.getCuenta('nequi').saldo = fuente === 'cuenta:nequi' ? saldo : 0;
    app.getCuenta('z').saldo = fuente === 'cuenta:z' ? saldo : 0;
    const campos = require('./support/dom-mover').domMover(app);
    const toasts = [], cerrados = [];
    let guardados = 0;
    app.toast = (msg, tipo, ms) => toasts.push({ msg, tipo, ms });
    app.closeSheet = n => cerrados.push(n);
    app.openSheet = () => {};
    app.save = () => { guardados++; };
    app.refresh = () => {};
    app.fuenteLabel = f => ({ 'cuenta:nequi': 'Nequi', 'cuenta:efectivo': 'Efectivo', 'cuenta:z': 'Ahorro <z>' }[f] || f);
    app.abrirRestarDinero(fuente); // abre la ventana y limpia los campos: se llenan DESPUÉS
    guardados = 0; // abrir hace un save(): no cuenta como efecto de confirmar
    campos.moverOrigen.value = fuente;
    campos.moverMonto.value = monto; campos.moverDesc.value = desc; campos.moverFecha.value = '2026-10-05';
    return { app, toasts, cerrados, guardados: () => guardados, saldo: () => app.getSaldoFuente(fuente) };
  }

  describe('Mover plata · Retirar', () => {
    test('restar menos que el saldo: descuenta, registra el movimiento y cierra', () => {
      const e = entorno({ saldo: 5000, monto: '2.000,00' });
      e.app.confirmarMoverPlata();
      assert.equal(e.saldo(), 3000);
      assert.equal(e.app.S.movimientos.length, 1);
      assert.equal(e.app.S.movimientos[0].monto, 2000);
      assert.equal(e.app.S.movimientos[0].tipo, 'salida_manual');
      assert.equal(e.app.S.movimientos[0].clase, 'gasto', 'restar dinero es un gasto del mes');
      assert.equal(e.guardados(), 1);
      assert.deepEqual(plano(e.cerrados), ['mover-plata']);
    });
    test('restar exactamente todo el saldo funciona', () => {
      const e = entorno({ saldo: 5000, monto: '5.000,00' });
      e.app.confirmarMoverPlata();
      assert.equal(e.saldo(), 0);
      assert.equal(e.app.S.movimientos.length, 1);
    });
    test('restar MÁS que el saldo: no mueve nada y avisa (antes: saldo 0 y movimiento por el monto completo)', () => {
      const e = entorno({ saldo: 5000, monto: '20.000,00' });
      e.app.confirmarMoverPlata();
      assert.equal(e.saldo(), 5000, 'el saldo no cambia');
      assert.equal(e.app.S.movimientos.length, 0, 'no se registra ningún movimiento');
      assert.equal(e.guardados(), 0);
      assert.equal(e.cerrados.length, 0, 'el sheet sigue abierto para corregir el monto');
      assert.match(e.toasts.at(-1).msg, /Saldo insuficiente en Nequi. Disponible: \$5\.000/);
      assert.equal(e.toasts.at(-1).tipo, 'err');
    });
    test('un centavo de más ya es "insuficiente" (compara en centavos)', () => {
      const e = entorno({ saldo: 5000, monto: '5.000,01' });
      e.app.confirmarMoverPlata();
      assert.equal(e.app.S.movimientos.length, 0);
      assert.match(e.toasts.at(-1).msg, /Saldo insuficiente/);
    });
    test('el nombre de la cuenta va tal cual en el aviso (toast() lo pinta como texto, no como HTML)', () => {
      const e = entorno({ fuente: 'cuenta:z', saldo: 100, monto: '500,00' });
      e.app.confirmarMoverPlata();
      assert.match(e.toasts.at(-1).msg, /Ahorro <z>/);
      assert.ok(!e.toasts.at(-1).msg.includes('&lt;'), 'sin escapar: escapar es cosa de quien pinta');
    });
    test('monto 0 o vacío avisa (antes: no pasaba nada y no se sabía por qué) y no mueve nada', () => {
      for (const monto of ['0,00', '']) {
        const e = entorno({ saldo: 5000, monto });
        e.app.confirmarMoverPlata();
        assert.equal(e.saldo(), 5000);
        assert.equal(e.app.S.movimientos.length, 0);
        assert.equal(e.toasts.at(-1).msg, 'Ingresa un monto válido');
      }
    });
    test('sin descripción: avisa primero lo de la descripción y no mueve nada', () => {
      const e = entorno({ saldo: 5000, monto: '1.000,00', desc: '' });
      e.app.confirmarMoverPlata();
      assert.equal(e.saldo(), 5000);
      assert.match(e.toasts.at(-1).msg, /Describe/);
    });
    test('restar y borrar el movimiento deja el saldo como estaba (consistencia con la reversión)', () => {
      const e = entorno({ saldo: 5000, monto: '2.000,00' });
      e.app.confirmarMoverPlata();
      const m = e.app.S.movimientos[0];
      e.app.sumarFuente(m.fuente, m.monto); // lo que hace movimientos.js al borrar una salida_manual
      assert.equal(e.saldo(), 5000);
    });
  });
});

describe('transferir', () => {
  // tests/transferir.test.js — validación y confirmación de Transferir (cuentas.js)
  // Carga los archivos REALES con tests/support/load-app.js (permissive: cuentas.js
  // referencia funciones de UI que el harness no carga). Orden = index.html:
  // core-state → calc-helpers → cuenta-efectos → cuentas.
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const plano = x => JSON.parse(JSON.stringify(x)); // objetos del vm → datos planos

  function cargar() {
    const app = loadApp(ARCHIVOS, { permissive: true });
    app.S.cuentas = [
      { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 },
      { id: 'x', producto: 'ahorros', nombre: 'Ahorro <x>', saldo: 0 },
    ];
    return app;
  }
  const validar = cargar().validarTransferencia;
  const T = o => validar({ saldoOrigen: 1e9, ...o });

  describe('validarTransferencia — formulario incompleto o inválido', () => {
    test('sin origen o sin destino → falta_cuenta', () => {
      assert.equal(T({ origen: '', destino: 'cuenta:nequi', monto: 100 }).codigo, 'falta_cuenta');
      assert.equal(T({ origen: 'cuenta:nequi', destino: '', monto: 100 }).codigo, 'falta_cuenta');
      assert.equal(validar().codigo, 'falta_cuenta');
    });
    test('origen igual a destino → mismo (antes que el monto)', () => {
      assert.equal(T({ origen: 'cuenta:nequi', destino: 'cuenta:nequi', monto: 100 }).codigo, 'mismo');
      assert.equal(T({ origen: 'cuenta:nequi', destino: 'cuenta:nequi', monto: 0 }).codigo, 'mismo');
    });
    test('monto 0, negativo, NaN, Infinity, texto o ausente → sin_monto', () => {
      for (const monto of [0, -100, -0.01, NaN, Infinity, -Infinity, '100', null, undefined]) {
        const r = T({ origen: 'subcuenta:a', destino: 'subcuenta:b', monto });
        assert.equal(r.ok, false, `monto ${String(monto)} debía fallar`);
        assert.equal(r.codigo, 'sin_monto', `monto ${String(monto)}`);
      }
    });
    test('monto menor a medio centavo (redondea a 0) → sin_monto', () => {
      assert.equal(T({ origen: 'subcuenta:a', destino: 'subcuenta:b', monto: 0.004 }).codigo, 'sin_monto');
    });
  });

  describe('validarTransferencia — centavos', () => {
    test('entre cajitas de Nu SÍ se aceptan centavos', () => {
      assert.deepEqual(plano(T({ origen: 'subcuenta:a', destino: 'subcuenta:b', monto: 9.9 })), { ok: true });
      assert.deepEqual(plano(T({ origen: 'subcuenta:a', destino: 'subcuenta:b', monto: 0.01 })), { ok: true });
    });
    test('cajita → Nequi exige entero (9 y 10 sí, 9,90 no)', () => {
      assert.equal(T({ origen: 'subcuenta:a', destino: 'cuenta:nequi', monto: 9 }).ok, true);
      assert.equal(T({ origen: 'subcuenta:a', destino: 'cuenta:nequi', monto: 10 }).ok, true);
      const r = T({ origen: 'subcuenta:a', destino: 'cuenta:nequi', monto: 9.9 });
      assert.equal(r.codigo, 'monto');
      assert.match(r.mensaje, /Solo entre cajitas de una cuenta de ahorro/);
    });
    test('con cuenta personalizada exige entero, en cualquier dirección', () => {
      assert.equal(T({ origen: 'cuenta:x', destino: 'subcuenta:a', monto: 100.5 }).codigo, 'monto');
      assert.equal(T({ origen: 'subcuenta:a', destino: 'cuenta:x', monto: 100.5 }).codigo, 'monto');
      assert.equal(T({ origen: 'cuenta:x', destino: 'cuenta:nequi', monto: 100.5 }).codigo, 'monto');
      assert.equal(T({ origen: 'cuenta:x', destino: 'cuenta:nequi', monto: 100 }).ok, true);
    });
    test('con Efectivo y centavos, el mensaje habla del efectivo', () => {
      const r = T({ origen: 'cuenta:efectivo', destino: 'cuenta:nequi', monto: 100.5 });
      assert.equal(r.codigo, 'monto');
      assert.match(r.mensaje, /El efectivo no tiene centavos/);
    });
    test('0,1 + 0,2 (flotantes) no cuela centavos falsos', () => {
      assert.equal(T({ origen: 'cuenta:nequi', destino: 'cuenta:x', monto: 0.1 + 0.2 }).codigo, 'monto');
    });
  });

  describe('validarTransferencia — mínimo con Efectivo', () => {
    test('$49 falla, $50 pasa (desde y hacia Efectivo)', () => {
      for (const [origen, destino] of [['cuenta:efectivo', 'cuenta:nequi'], ['cuenta:nequi', 'cuenta:efectivo'], ['subcuenta:a', 'cuenta:efectivo'], ['cuenta:efectivo', 'cuenta:x']]) {
        const bajo = T({ origen, destino, monto: 49 });
        assert.equal(bajo.codigo, 'monto', `${origen}→${destino}`);
        assert.match(bajo.mensaje, /mínimo.*Efectivo/i);
        assert.equal(T({ origen, destino, monto: 50 }).ok, true, `${origen}→${destino}`);
      }
    });
    test('sin Efectivo no hay mínimo ($1 entre Nequi y personalizada, o entre subcuentas)', () => {
      assert.equal(T({ origen: 'cuenta:nequi', destino: 'cuenta:x', monto: 1 }).ok, true);
      assert.equal(T({ origen: 'subcuenta:a', destino: 'subcuenta:b', monto: 1 }).ok, true);
    });
  });

  describe('validarTransferencia — saldo', () => {
    test('monto mayor al saldo → saldo, con la etiqueta recibida y fmt real', () => {
      const r = validar({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 500, saldoOrigen: 499, etiquetaOrigen: 'Nequi' });
      assert.equal(r.codigo, 'saldo');
      assert.match(r.mensaje, /Saldo insuficiente en Nequi. Disponible: \$499/);
    });
    test('monto igual al saldo pasa (mover todo)', () => {
      assert.equal(validar({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 500, saldoOrigen: 500 }).ok, true);
    });
    test('compara en centavos: 100,10 contra 100,10 pasa; contra 100,09 no', () => {
      assert.equal(validar({ origen: 'subcuenta:a', destino: 'subcuenta:b', monto: 100.1, saldoOrigen: 100.1 }).ok, true);
      assert.equal(validar({ origen: 'subcuenta:a', destino: 'subcuenta:b', monto: 100.1, saldoOrigen: 100.09 }).codigo, 'saldo');
    });
    test('sin saldoOrigen numérico no se valida saldo (uso de la vista previa)', () => {
      assert.equal(validar({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 500 }).ok, true);
      assert.equal(validar({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 500, saldoOrigen: NaN }).ok, true);
    });
    test('un error de monto se avisa antes que el de saldo', () => {
      assert.equal(validar({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 10, saldoOrigen: 1 }).codigo, 'monto');
    });
  });

  // ── confirmarTransferir: cableado completo con las funciones reales de saldo ──
  // confirmarTransferir con las funciones reales de saldo (getSaldoFuente/descontarFuente/sumarFuente/fmt/escHtml/parseMoney/uid).
  function entorno({ origen, destino, monto, nota = '', nequi = 0, efectivo = 0 }) {
    const app = cargar();
    app.S.cuentas.push({ id: 'gate', producto: 'ahorros', nombre: 'Gate', saldo: 1e6 }); // garantiza que la pestaña Transferir se pueda abrir aunque las cuentas del caso estén en 0
    const campos = require('./support/dom-mover').domMover(app);
    const toasts = [], cerrados = [];
    let guardados = 0;
    app.toast = (msg, tipo, ms) => toasts.push({ msg, tipo, ms });
    app.closeSheet = n => cerrados.push(n);
    app.save = () => { guardados++; };
    app.refresh = () => {};
    app.fuenteLabel = f => ({ 'cuenta:nequi': 'Nequi', 'cuenta:efectivo': 'Efectivo', 'cuenta:x': 'Ahorro <x>' }[f] || f);
    // window.S === S (core-state.js:127), así que el test lee/escribe el estado real.
    // Los saldos viven en S.cuentas[] (no en S.nequiSaldo, que es el modelo viejo).
    app.getCuenta('nequi').saldo = nequi; app.getCuenta('efectivo').saldo = efectivo; app.S.transferencias = [];
    app.openSheet = () => {};
    app.abrirTransferir('cuenta:gate'); // abre en la pestaña Transferir y limpia los campos: se llenan DESPUÉS
    guardados = 0;
    campos.moverOrigen.value = origen; campos.moverDestino.value = destino; campos.moverMonto.value = monto; campos.moverNota.value = nota; campos.moverFecha.value = '2026-10-04';
    const estado = () => plano({ n: app.getCuenta('nequi').saldo, e: app.getCuenta('efectivo').saldo, t: app.S.transferencias });
    return { app, toasts, cerrados, estado, guardados: () => guardados };
  }
  const intacto = (e, inicial) => {
    assert.deepEqual(e.estado(), inicial);
    assert.equal(e.guardados(), 0);
    assert.equal(e.cerrados.length, 0);
  };

  describe('Mover plata · Transferir', () => {
    test('transferencia válida: mueve el saldo, registra, guarda y cierra', () => {
      const e = entorno({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: '1.000,00', nequi: 5000, efectivo: 200, nota: 'pasé plata' });
      e.app.confirmarMoverPlata();
      const s = e.estado();
      assert.equal(s.n, 4000);
      assert.equal(s.e, 1200);
      assert.equal(s.t.length, 1);
      assert.deepEqual({ ...s.t[0], id: 'x' }, { id: 'x', fecha: '2026-10-04', origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 1000, nota: 'pasé plata' });
      assert.equal(e.guardados(), 1);
      assert.deepEqual(plano(e.cerrados), ['mover-plata']);
      assert.equal(e.toasts.at(-1).tipo, 'ok');
    });
    test('la plata total no cambia (neto cero entre cuentas propias)', () => {
      const e = entorno({ origen: 'cuenta:efectivo', destino: 'cuenta:nequi', monto: '250,00', nequi: 100, efectivo: 1000 });
      e.app.confirmarMoverPlata();
      const s = e.estado();
      assert.equal(s.n + s.e, 1100);
    });
    test('monto negativo no mueve nada (red de seguridad: money-input no deja escribir "-")', () => {
      const e = entorno({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: '-500', nequi: 5000 });
      e.app.confirmarMoverPlata();
      intacto(e, { n: 5000, e: 0, t: [] });
      assert.equal(e.toasts[0].msg, 'Ingresa un monto válido');
    });
    test('monto 0 o vacío no mueve nada', () => {
      for (const monto of ['0,00', '']) {
        const e = entorno({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto, nequi: 5000 });
        e.app.confirmarMoverPlata();
        intacto(e, { n: 5000, e: 0, t: [] });
      }
    });
    test('origen = destino y falta de cuenta no mueven nada', () => {
      let e = entorno({ origen: 'cuenta:nequi', destino: 'cuenta:nequi', monto: '100,00', nequi: 5000 });
      e.app.confirmarMoverPlata(); intacto(e, { n: 5000, e: 0, t: [] });
      assert.equal(e.toasts[0].msg, 'El origen y destino deben ser diferentes');
      e = entorno({ origen: '', destino: 'cuenta:nequi', monto: '100,00', nequi: 5000 });
      e.app.confirmarMoverPlata(); intacto(e, { n: 5000, e: 0, t: [] });
      assert.equal(e.toasts[0].msg, 'Elige origen y destino');
    });
    test('mínimo con Efectivo: aviso de 3500 ms y nada se mueve', () => {
      const e = entorno({ origen: 'cuenta:efectivo', destino: 'cuenta:nequi', monto: '49,00', efectivo: 5000 });
      e.app.confirmarMoverPlata(); intacto(e, { n: 0, e: 5000, t: [] });
      assert.equal(e.toasts[0].ms, 3500);
      assert.match(e.toasts[0].msg, /mínimo/i);
    });
    test('saldo insuficiente: nada se mueve y el nombre de cuenta va escapado', () => {
      // 'cuenta:x' no tiene saldo en el simulador → 0, monto 1.000 → insuficiente
      const e = entorno({ origen: 'cuenta:x', destino: 'cuenta:nequi', monto: '1.000,00' });
      e.app.confirmarMoverPlata(); intacto(e, { n: 0, e: 0, t: [] });
      assert.match(e.toasts[0].msg, /Saldo insuficiente en Ahorro &lt;x&gt;. Disponible: \$0/);
      assert.ok(!e.toasts[0].msg.includes('<x>'));
    });
    test('mover exactamente todo el saldo funciona', () => {
      const e = entorno({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: '5.000,00', nequi: 5000 });
      e.app.confirmarMoverPlata();
      assert.equal(e.estado().n, 0);
      assert.equal(e.estado().e, 5000);
    });
  });
});

describe('spotify-subcuenta', () => {
  // REGRESIÓN: spotify.js llamaba a _calcCSafe() (eliminada del núcleo el 2026-10-08 al mover calcC a
  // js/core/rendimiento.js) y getSpSubcuentaSaldo() lanzaba ReferenceError al abrir Spotify. Ningún test lo cubría.
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const CORE_DIR = process.env.MIS_FINANZAS_CORE_DIR || path.join(__dirname, '..', 'js', 'core');
  const MODULES_DIR = process.env.MIS_FINANZAS_MODULES_DIR || path.join(__dirname, '..', 'js', 'modules');

  function freshApp(S = {}) {
    const ctx = loadApp([
      path.join(CORE_DIR, 'core-state.js'), path.join(CORE_DIR, 'periodo.js'), path.join(CORE_DIR, 'rendimiento.js'),
      path.join(CORE_DIR, 'calc-helpers.js'), path.join(CORE_DIR, 'split.js'), path.join(MODULES_DIR, 'spotify.js'),
    ], { permissive: true });
    aplicar(ctx.S, S);
    return ctx;
  }
  const hace = n => { const d = new Date(Date.now() - n * 86400000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  const NU = { id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu', saldo: 0 };
  const NEQUI = { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 };
  const spotify = fuenteId => ({ integrantes: [], costo: 0, fuenteId, historial: [] });

  test('getSpotifyFuenteSaldo — sin cuenta elegida da 0', () => {
    assert.equal(freshApp({ subcuentas: [] }).getSpotifyFuenteSaldo(), 0);
  });

  test('getSpotifyFuenteSaldo — cajita recién creada (sin fecha) vale su saldo', () => {
    const ctx = freshApp({ cuentas: [NU], subcuentas: [{ id: 's1', cuentaId: 'nu', nombre: 'Para la música', saldo: 12000 }], spotify: spotify('subcuenta:s1') });
    assert.equal(ctx.getSpotifyFuenteSaldo(), 12000);
  });

  test('getSpotifyFuenteSaldo — suma el interés real de calcC cuando la cajita tiene fecha', () => {
    const ctx = freshApp({ nuRate: 9.3003, cuentas: [NU], subcuentas: [{ id: 's1', cuentaId: 'nu', nombre: 'Spotify', saldo: 1000000, fecha: hace(365) }], spotify: spotify('subcuenta:s1') });
    assert.ok(ctx.getSpotifyFuenteSaldo() > 1050000);
  });

  test('sirve CUALQUIER cuenta (no solo subcuentas): Nequi como cuenta de Spotify', () => {
    const ctx = freshApp({ cuentas: [NEQUI], spotify: spotify('cuenta:nequi') });
    ctx.getSaldoFuente = () => 33000;
    assert.equal(ctx.getSpotifyFuente(), 'cuenta:nequi');
  });

  test('llamarse «Spotify» NO vincula la cajita; tampoco se auto-asigna', () => {
    const ctx = freshApp({ cuentas: [NU], subcuentas: [{ id: 's1', cuentaId: 'nu', nombre: 'Spotify', saldo: 5000 }] });
    assert.equal(ctx.getSpotifyFuente(), null);
    assert.equal(ctx.getSpotifyFuenteSaldo(), 0);
    assert.equal(ctx.S.spotify.fuenteId, '');
  });

  test('renombrar la cajita vinculada no la pierde; dos cajitas «spotify» no se confunden', () => {
    const ctx = freshApp({
      cuentas: [NU],
      subcuentas: [{ id: 'a', cuentaId: 'nu', nombre: 'Spotify viejo', saldo: 1000 }, { id: 'b', cuentaId: 'nu', nombre: 'Spotify', saldo: 7000 }],
      spotify: spotify('subcuenta:a'),
    });
    assert.equal(ctx.getSpotifyFuente(), 'subcuenta:a');
    ctx.S.subcuentas[0].nombre = 'Música';
    assert.equal(ctx.getSpotifyFuente(), 'subcuenta:a');
    assert.equal(ctx.getSpotifyFuenteSaldo(), 1000);
  });

  test('una referencia rota (cajita inexistente, cuenta archivada) cuenta como «sin elegir»', () => {
    assert.equal(freshApp({ subcuentas: [], spotify: spotify('subcuenta:fantasma') }).getSpotifyFuente(), null);
    assert.equal(freshApp({ cuentas: [{ ...NEQUI, archivada: true }], spotify: spotify('cuenta:nequi') }).getSpotifyFuente(), null);
  });

  test('las acciones del botón «Elegir» están registradas (en el primer bloque del módulo)', () => {
    const fs = require('node:fs');
    const t = fs.readFileSync(path.join(MODULES_DIR, 'spotify.js'), 'utf8');
    const primer = t.slice(t.indexOf("Events.registerAll('spotify', {"));
    const hasta = primer.indexOf('\n});');
    assert.ok(primer.slice(0, hasta).includes('abrirElegirFuente') && primer.slice(0, hasta).includes('guardarFuente'));
    const html = htmlClasico(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
    for (const a of ['spotify:abrirElegirFuente', 'spotify:guardarFuente']) assert.ok(html.includes('data-action="' + a + '"'), a);
  });

  test('el código ya no busca la cajita (ni el gasto de Spotify) por el texto «spotify» en un nombre', () => {
    const fs = require('node:fs');
    const spotify = fs.readFileSync(path.join(MODULES_DIR, 'spotify.js'), 'utf8');
    const ga = fs.readFileSync(path.join(MODULES_DIR, 'gastos.js'), 'utf8');
    assert.ok(!/nombre&&x\.nombre\.toLowerCase\(\)\.includes\('spotify'\)/.test(spotify));
    assert.ok(!/gv\.desc[^;]*includes\('spotify'\)/.test(ga));
    assert.ok(!/__spotify__|_virtual/.test(ga), 'Gastos fijos ya no inventa una fila virtual de Spotify');
  });
});

describe('gastos-ida-y-vuelta', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const { createFakeDom } = require('./support/fake-dom');
  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('gmf.js'), core('calc-helpers.js'), core('cuenta-efectos.js'), core('movimientos.js'), modulo('tarjetas-credito.js'), core('split.js'), modulo('gastos.js')];
  const plano = x => JSON.parse(JSON.stringify(x));

  function entorno(campos) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    aplicar(app.S, { modulos: {}, libro: [], movimientos: [], gastosVar: [], subcuentas: [], pagosGastosFijos: {}, tcMovimientos: [],
      tarjetasCredito: [{ id: 'tc1', nombre: 'Visa', cupo: 1e6, deuda: 0, estado: 'activa', compras: [], pagos: [], saldoInicial: null }],
      cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }] });
    app.sumarFuente('cuenta:nequi', 100000, { origen: { modulo: 't', ref: 'base' } });
    const dom = createFakeDom({ gv_desc: { value: 'Almuerzo' }, gv_monto: { value: '25.000,00' }, gv_fecha: { value: '' }, gv_cat: { value: 'Comida' }, gv_nota: { value: '' }, ...campos });
    app.document = dom.document;
    app.dialogo = async () => true; app.save = () => {}; app.refresh = () => {}; app.toast = () => {};
    return app;
  }
  const sinLibro = S => { const c = plano(S); delete c.libro; return c; };
  const netoLibroDesde = (S, n) => { const t = {}; S.libro.slice(n).forEach(e => { t[e.cuenta] = (t[e.cuenta] || 0) + e.monto; }); return Object.values(t).filter(v => Math.abs(v) > 1e-9); };

  test('gasto desde una cuenta: registrar y eliminar deja todo como estaba', async () => {
    const app = entorno({ gv_fuente: { value: 'cuenta:nequi' } });
    const antes = sinLibro(app.S), n = app.S.libro.length;
    app.addGastoVar();
    assert.equal(app.getSaldoFuente('cuenta:nequi'), 75000);
    assert.equal(app.S.gastosVar.length, 1);
    await app.deleteGastoVar(app.S.gastosVar[0].id);
    assert.deepEqual(sinLibro(app.S), antes);
    assert.deepEqual(netoLibroDesde(app.S, n), [], 'el libro suma cero');
    assert.equal(app.Libro.verificar().ok, true);
  });

  test('4x1000 en un gasto: cobra, no deja gastar sin plata para el cobro, y eliminar devuelve gasto y cobro', async () => {
    const app = entorno({ gv_fuente: { value: 'cuenta:nequi' } });
    app.S.gmf.activo = true;
    app.S.cuentas.find(c => c.id === 'nequi').producto = 'ahorros'; // sin cuenta marcada: paga todo
    const antes = sinLibro(app.S);
    app.addGastoVar();
    assert.equal(app.getSaldoFuente('cuenta:nequi'), 100000 - 25000 - 100, '25.000 × 0,4 % = 100');
    assert.equal(app.S.gastosVar[0].gmf[0].cobro, 100);
    await app.deleteGastoVar(app.S.gastosVar[0].id);
    assert.deepEqual(sinLibro(app.S), antes);
    assert.equal(app.getSaldoFuente('cuenta:nequi'), 100000);
    assert.equal(app.Libro.verificar().ok, true);
  });

  test('4x1000 en un gasto: si el monto cabe pero monto + cobro no, no se registra', () => {
    const app = entorno({ gv_fuente: { value: 'cuenta:nequi' }, gv_monto: { value: '100.000,00' } });
    app.S.gmf.activo = true;
    app.S.cuentas.find(c => c.id === 'nequi').producto = 'ahorros';
    app.addGastoVar();
    assert.equal(app.S.gastosVar.length, 0);
    assert.equal(app.getSaldoFuente('cuenta:nequi'), 100000);
  });

  test('gasto con tarjeta: registrar y eliminar deja la deuda y las compras como estaban', async () => {
    const app = entorno({ gv_fuente: { value: 'tc:tc1' } });
    app.addGastoVar();
    assert.equal(app.S.tarjetasCredito[0].deuda, 25000);
    await app.deleteGastoVar(app.S.gastosVar[0].id);
    assert.equal(app.S.gastosVar.length, 0);
    assert.equal(app.S.tarjetasCredito[0].deuda, 0);
    assert.equal(app.getSaldoFuente('cuenta:nequi'), 100000, 'ninguna cuenta se movió');
    app.tcNormalizarTarjetas();
    assert.equal(app.S.tarjetasCredito[0].deuda, 0, 'y sigue en 0 tras recalcular');
  });

  test('eliminar un gasto desde la pantalla de Gastos usa el contrato común: una sola pregunta con su texto, aviso propio, y dos veces no cambia nada', async () => {
    const app = entorno({ gv_fuente: { value: 'cuenta:nequi' } });
    app.addGastoVar(); const id = app.S.gastosVar[0].id;
    const dialogos = [], avisos = [];
    app.confirmarEliminar = async o => { dialogos.push(o); return true; }; app.toast = (m) => avisos.push(m);
    await app.deleteGastoVar(id);
    assert.equal(dialogos.length, 1); assert.equal(dialogos[0].titulo, 'Eliminar gasto'); assert.deepEqual(avisos, ['Gasto eliminado']);
    const despues = sinLibro(app.S);
    await app.deleteGastoVar(id);
    assert.deepEqual(sinLibro(app.S), despues, 'el segundo borrado no toca nada');
    assert.equal(app.getSaldoFuente('cuenta:nequi'), 100000);
  });

  test('un gasto generado desde otra sección no se borra desde Gastos (se avisa dónde borrarlo)', async () => {
    const app = entorno({ gv_fuente: { value: 'cuenta:nequi' } });
    app.addGastoVar(); const g = app.S.gastosVar[0]; g._secundario = true; g._origenSeccion = 'Spotify';
    let aviso = '';
    app.avisarNoSePuede = async (_t, texto) => { aviso = texto; };
    await app.deleteGastoVar(g.id);
    assert.equal(app.S.gastosVar.length, 1); assert.match(aviso, /Spotify/); assert.equal(app.getSaldoFuente('cuenta:nequi'), 75000);
  });
});

describe('eliminar-movimiento', () => {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const { createFakeDom } = require('./support/fake-dom');
  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f), modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('gmf.js'), core('calc-helpers.js'), core('cuenta-efectos.js'),
    modulo('tarjetas-credito.js'), modulo('subcuentas.js'), modulo('cuentas.js'), core('split.js'), modulo('gastos.js'), core('movimientos.js')];
  const plano = x => JSON.parse(JSON.stringify(x));
  const HOY = require('./support/fechas').hoyLocal(); // dinámica: con una fecha fija, el movimiento deja de ser «reciente» y la protección por antigüedad cambia el resultado

  function entorno(campos = {}) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    aplicar(app.S, { modulos: {}, libro: [], movimientos: [], gastosVar: [], subcuentas: [], transferencias: [], pagosGastosFijos: {}, tcMovimientos: [], tarjetasCredito: [],
      cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }, { id: 'z', producto: 'ahorros', nombre: 'Z', saldo: 0 }] });
    const dom = createFakeDom({ gv_desc: { value: 'Almuerzo' }, gv_monto: { value: '2.000,00' }, gv_fecha: { value: '' }, gv_cat: { value: 'Comida' }, gv_nota: { value: '' }, ...campos });
    app.document = dom.document;
    let dialogos = 0;
    app.dialogo = async () => { dialogos++; await Promise.resolve(); return true; };
    app.save = () => {}; app.refresh = () => {}; app.toast = () => {}; app.fuenteLabel = f => f;
    return { app, dialogos: () => dialogos, saldo: id => app.getSaldoFuente(id) };
  }
  // La fila que pinta la pantalla: los datos del movimiento viajan en dataset, y el botón sabe encontrar su fila.
  const boton = (tipo, id, fuente, monto) => { const item = { dataset: { movimientoId: id, movimientoTipo: tipo, movimientoFuente: fuente, movimientoMonto: String(monto), movimientoFecha: HOY } }; return { closest: () => item }; };
  const neto = S => { const t = {}; S.libro.forEach(e => { t[e.cuenta] = (t[e.cuenta] || 0) + e.monto; }); return t; };

  test('saldo inicial: eliminar lo deja en 0 (no en −10), con UN solo diálogo', async () => {
    const e = entorno();
    e.app.registrarEntradaConApertura('cuenta:efectivo', 10, HOY, 'Saldo inicial', true, '');
    const m = e.app.S.movimientos[0];
    assert.equal(e.saldo('cuenta:efectivo'), 10);
    await e.app.eliminarMovimiento(boton('apertura', m.id, 'cuenta:efectivo', 10));
    assert.equal(e.saldo('cuenta:efectivo'), 0);
    assert.equal(e.dialogos(), 1, 'una sola confirmación');
    assert.equal(e.app.S.movimientos.length, 0);
    assert.equal(e.app.Libro.verificar().ok, true);
  });

  test('4x1000 en Retirar: cobra, avisa, y al ELIMINAR el retiro vuelve el retiro y su cobro', async () => {
    const e = entorno({ rdMonto: { value: '2.000,00' } });
    e.app.sumarFuente('cuenta:nequi', 10000, { origen: { modulo: 't', ref: 'base' } });
    e.app.S.gmf.activo = true;
    e.app.S.cuentas.find(c => c.id === 'nequi').producto = 'ahorros'; // sin cuenta marcada: paga todo
    assert.equal(e.app.Plata.vistaGmfSalida('cuenta:nequi', 2000, HOY, 'tercero').cobro, 8);
    assert.equal(e.app.moverRetirar({ fuente: 'cuenta:nequi', monto: 2000, fecha: HOY, desc: 'Mercado' }).ok, true);
    assert.equal(e.saldo('cuenta:nequi'), 7992);
    const m = e.app.S.movimientos.find(x => x.tipo === 'salida_manual');
    assert.equal(m.gmf.cobro, 8);
    assert.equal(e.app.moverRetirar({ fuente: 'cuenta:nequi', monto: 7992, fecha: HOY, desc: 'Todo' }).ok, false, 'no alcanza para monto + cobro');
    await e.app.eliminarMovimiento(boton('salida_manual', m.id, 'cuenta:nequi', 2000));
    assert.equal(e.saldo('cuenta:nequi'), 10000);
    assert.equal(e.app.Libro.verificar().ok, true);
  });

  test('retiro de una cuenta: 10.000 − 2.000 = 8.000 y al eliminar vuelve a 10.000 (no a 12.000)', async () => {
    const e = entorno({ rdMonto: { value: '2.000,00' } });
    e.app.sumarFuente('cuenta:nequi', 10000, { origen: { modulo: 't', ref: 'base' } });
    e.app.registrarSalida('cuenta:nequi', 2000, HOY, 'Retiro', '');
    assert.equal(e.saldo('cuenta:nequi'), 8000);
    const m = e.app.S.movimientos.find(x => x.tipo === 'salida_manual');
    await e.app.eliminarMovimiento(boton('salida_manual', m.id, 'cuenta:nequi', 2000));
    assert.equal(e.saldo('cuenta:nequi'), 10000);
    assert.equal(e.dialogos(), 1);
  });

  test('retiro de una cuenta personalizada: vuelve a 10.000 y no a 12.000', async () => {
    const e = entorno();
    e.app.sumarFuente('cuenta:z', 10000, { origen: { modulo: 't', ref: 'base' } });
    e.app.registrarSalida('cuenta:z', 2000, HOY, 'Retiro', '');
    assert.equal(e.saldo('cuenta:z'), 8000);
    const m = e.app.S.movimientos.find(x => x.tipo === 'salida_manual');
    await e.app.eliminarMovimiento(boton('salida_manual', m.id, 'cuenta:z', 2000));
    assert.equal(e.saldo('cuenta:z'), 10000);
    assert.equal(e.dialogos(), 1);
    assert.equal(e.app.Libro.verificar().ok, true);
  });

  test('ingreso manual: eliminarlo baja el saldo una sola vez', async () => {
    const e = entorno();
    e.app.registrarEntradaConApertura('cuenta:nequi', 5000, HOY, 'Sueldo', false, '');
    const m = e.app.S.movimientos[0];
    await e.app.eliminarMovimiento(boton('entrada', m.id, 'cuenta:nequi', 5000));
    assert.equal(e.saldo('cuenta:nequi'), 0);
    assert.equal(e.dialogos(), 1);
  });

  test('transferencia: se revierte una sola vez, con UN solo diálogo', async () => {
    const e = entorno();
    e.app.sumarFuente('cuenta:nequi', 10000, { origen: { modulo: 't', ref: 'base' } });
    assert.equal(e.app.moverTransferir({ origen: 'cuenta:nequi', destino: 'cuenta:efectivo', monto: 3000, fecha: HOY, nota: '' }).ok, true);
    assert.equal(e.saldo('cuenta:nequi'), 7000); assert.equal(e.saldo('cuenta:efectivo'), 3000);
    const t = e.app.S.transferencias[0];
    await e.app.eliminarMovimiento(boton('transferencia', t.id, 'cuenta:nequi', 3000));
    assert.equal(e.saldo('cuenta:nequi'), 10000); assert.equal(e.saldo('cuenta:efectivo'), 0);
    assert.equal(e.dialogos(), 1);
  });

  test('gasto desde la cuenta: un solo diálogo y se revierte bien', async () => {
    const e = entorno({ gv_fuente: { value: 'cuenta:nequi' } });
    e.app.sumarFuente('cuenta:nequi', 10000, { origen: { modulo: 't', ref: 'base' } });
    e.app.addGastoVar();
    assert.equal(e.saldo('cuenta:nequi'), 8000);
    const g = e.app.S.gastosVar[0];
    await e.app.eliminarMovimiento(boton('gasto', g.id, 'cuenta:nequi', 2000));
    assert.equal(e.saldo('cuenta:nequi'), 10000);
    assert.equal(e.dialogos(), 1);
    assert.equal(e.app.S.gastosVar.length, 0);
  });

  test('SEGURIDAD — dos disparos del mismo clic: un diálogo, una reversión', async () => {
    const e = entorno();
    e.app.registrarEntradaConApertura('cuenta:efectivo', 10, HOY, 'Saldo inicial', true, '');
    const m = e.app.S.movimientos[0], b = boton('apertura', m.id, 'cuenta:efectivo', 10);
    await Promise.all([e.app.eliminarMovimiento(b), e.app.eliminarMovimiento(b)]);
    assert.equal(e.saldo('cuenta:efectivo'), 0, 'antes: −10');
    assert.equal(e.dialogos(), 1);
  });

  test('SEGURIDAD — un movimiento que ya no existe no pregunta ni revierte (la fila quedó pintada)', async () => {
    const e = entorno();
    e.app.sumarFuente('cuenta:nequi', 10000, { origen: { modulo: 't', ref: 'base' } });
    e.app.registrarSalida('cuenta:nequi', 2000, HOY, 'Retiro', '');
    const m = e.app.S.movimientos.find(x => x.tipo === 'salida_manual');
    const b = boton('salida_manual', m.id, 'cuenta:nequi', 2000);
    await e.app.eliminarMovimiento(b);
    assert.equal(e.saldo('cuenta:nequi'), 10000);
    await e.app.eliminarMovimiento(b); // la pantalla todavía mostraba la fila
    assert.equal(e.saldo('cuenta:nequi'), 10000, 'no se devuelve otra vez');
    assert.equal(e.dialogos(), 1, 'y no vuelve a preguntar');
    for (const [tipo, fuente] of [['apertura', 'cuenta:nequi'], ['salida_manual', 'cuenta:z'], ['entrada', 'cuenta:nequi'], ['gasto', 'cuenta:nequi'], ['transferencia', 'cuenta:nequi']]) {
      const antes = e.saldo(fuente);
      await e.app.eliminarMovimiento(boton(tipo, 'no-existe', fuente, 999));
      assert.equal(e.saldo(fuente), antes, `${tipo}: ningún saldo cambia`);
    }
    assert.equal(e.dialogos(), 1);
  });

  test('gasto dividido entre dos cuentas: aparece en CADA cuenta con su parte, y eliminarlo desde una devuelve las dos', async () => {
    const e = entorno();
    e.app.sumarFuente('cuenta:nequi', 10000, { origen: { modulo: 't', ref: 'b1' } });
    e.app.sumarFuente('cuenta:efectivo', 5000, { origen: { modulo: 't', ref: 'b2' } });
    // lo que deja addGastoVar en modo dividido: sin `fuente` y con la lista `splits`
    const g = { id: 'gs1', desc: 'Mercado', monto: 3000, fecha: HOY, cat: 'Comida', fuente: '', splits: [{ fuente: 'cuenta:nequi', monto: 2000 }, { fuente: 'cuenta:efectivo', monto: 1000 }], clase: 'gasto' };
    e.app.S.gastosVar.push(g);
    e.app.descontarFuente('cuenta:nequi', 2000, { origen: { modulo: 'gastos', ref: 'gs1' } });
    e.app.descontarFuente('cuenta:efectivo', 1000, { origen: { modulo: 'gastos', ref: 'gs1' } });
    const fila = (cuenta) => plano(e.app.getMovimientosCuenta(cuenta)).filter(m => m._movimientoId === 'gs1');
    const fn = fila('cuenta:nequi'), fe = fila('cuenta:efectivo');
    assert.equal(fn.length, 1, 'aparece en Nequi'); assert.equal(fe.length, 1, 'aparece en Efectivo');
    assert.equal(fn[0].monto, -2000); assert.equal(fe[0].monto, -1000);
    assert.deepEqual(fn[0]._otrasCuentas, [{ fuente: 'cuenta:efectivo', monto: -1000 }]);
    assert.equal(fila('cuenta:z').length, 0, 'y en ninguna otra cuenta');
    await e.app.eliminarMovimiento(boton('gasto', 'gs1', 'cuenta:nequi', 2000));
    assert.equal(e.saldo('cuenta:nequi'), 10000); assert.equal(e.saldo('cuenta:efectivo'), 5000);
    assert.equal(e.dialogos(), 1);
    assert.equal(e.app.S.gastosVar.length, 0);
  });
});

describe('cuenta-iconos-colores', () => {
  // "Nueva cuenta" / "Editar cuenta": el ícono y el color elegidos se marcan (cuentas.js + js/core/color-picker.js).
  // Causa del bug: color-picker.js no tenía <script> en index.html, así que selColorNuevaCuenta() lanzaba ReferenceError antes de
  // que selIconoNuevaCuenta() terminara de pintar; la cuenta se guardaba bien pero la pantalla seguía mostrando "Otra".
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('html-tag.js'), core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('color-picker.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const ACENTO = '2px solid var(--accent)';

  // Círculos de color e íconos falsos: lo único que importa es qué borde les queda.
  function pantalla(app, { colores = [], iconos = [] }) {
    const circulos = colores.map(color => ({ dataset: { color }, style: {} }));
    const botones = iconos.map(id => ({ dataset: { icono: id }, style: {} }));
    app.document.querySelectorAll = sel => (sel === '.nc-color-opt' ? circulos : sel === '.nc-icon-opt' ? botones : []);
    return { circulos, botones };
  }

  test('index.html carga color-picker.js (sin ese <script>, selColorNuevaCuenta no existía en la página)', () => {
    const html = htmlClasico(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'));
    assert.match(html, /<script src="js\/core\/color-picker\.js" defer><\/script>/);
  });

  test('elegir un color marca solo ese círculo', () => {
    const app = loadApp(ARCHIVOS, { permissive: true });
    const p = pantalla(app, { colores: ['#60b0f0', '#f06868', '#b090f0'] });
    app.selColorNuevaCuenta('#f06868');
    assert.deepEqual(p.circulos.map(c => c.style.border), ['2px solid transparent', ACENTO, '2px solid transparent']);
    app.selColorNuevaCuenta('#b090f0');
    assert.deepEqual(p.circulos.map(c => c.style.border), ['2px solid transparent', '2px solid transparent', ACENTO]);
  });

  test('elegir un ícono no lanza, lo marca (el grid se redibuja), desmarca "Otra" y marca el color de esa marca', () => {
    const app = loadApp(ARCHIVOS, { permissive: true });
    const colorNequi = app.getIconoData('nequi').color;
    const p = pantalla(app, { colores: ['#000001', colorNequi] });
    const grid = { innerHTML: '' };
    const getReal = app.document.getElementById;
    app.document.getElementById = id => (id === 'nc-icon-grid' ? grid : getReal.call(app.document, id));
    assert.doesNotThrow(() => app.selIconoNuevaCuenta('nequi'));
    const sel = [...String(grid.innerHTML).matchAll(/class="[^"]*cuenta-ico-op-sel[^"]*"\s+data-icono="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(sel, ['nequi'], 'solo el ícono elegido queda marcado (no "Otra")');
    assert.equal(p.circulos[1].style.border, ACENTO, 'el color de la marca queda marcado');
    assert.equal(p.circulos[0].style.border, '2px solid transparent');
  });

  test('editar una cuenta vuelve a dibujar el grid de íconos (marca SU ícono, no el último que se dibujó)', () => {
    const app = loadApp(ARCHIVOS, { permissive: true });
    app.S.cuentas = [{ id: 'c1', producto: 'ahorros', nombre: 'Mi banco', icono: 'bbva', color: '#60b0f0', saldo: 0 }];
    const el = () => ({ value: '', style: {}, closest: () => ({ style: {} }), dataset: {} });
    app.document.getElementById = () => el();
    app.document.querySelector = () => el();
    pantalla(app, { colores: ['#60b0f0'] });
    let dibujos = 0;
    app.renderIconGrid = () => { dibujos++; };
    app.openSheet = () => {};
    app.editarCuenta('c1');
    assert.equal(dibujos, 1);
  });
});

describe('nu-tasa-global', () => {
  // Cada cuenta de ahorro tiene UNA tasa EA para todas sus cajitas: cuenta.tasaEA (null = sin configurar). Los CDT guardan la suya.
  const plano = x => JSON.parse(JSON.stringify(x));
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const hace = n => { const d = new Date(Date.now() - n * 86400000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const app = (S = {}) => { const a = loadApp(ARCHIVOS, { permissive: true }); aplicar(a.S, S); return a; };

  describe('qué cuenta como "tasa configurada"', () => {
    test('el estado nuevo no trae tasa (ya no se inventa 9,25)', () => {
      const a = app();
      assert.deepEqual(plano(a.S.cuentas), [], 'sin cuentas fijas: el estado nuevo no trae ninguna');
      assert.equal('nuRate' in a.S, false);
      assert.equal('nuTasaGlobal' in a.S, false);
      assert.equal(a.ahorroTasaConfigurada('nu'), false);
      assert.equal(a.getTasaCuenta('nu'), 0);
      const b = app({ cuentas: [{ id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu' }] });
      assert.equal(b.getCuenta('nu').tasaEA == null, true, 'una cuenta de ahorro nueva no inventa tasa');
      assert.equal(b.ahorroTasaConfigurada('nu'), false);
    });
    test('solo un número mayor que 0 cuenta', () => {
      for (const [v, ok] of [[9.25, true], [0.5, true], [0, false], [-1, false], [null, false], [undefined, false], ['9', false], [NaN, false]]) {
        assert.equal(app({ nuRate: v }).ahorroTasaConfigurada('nu'), ok, String(v));
      }
    });
    test('tasaDesdeTexto: acepta "9,25" y "12.5"; vacío, texto, 0 y negativos son null', () => {
      const a = app();
      assert.equal(a.tasaDesdeTexto('9,25'), 9.25);
      assert.equal(a.tasaDesdeTexto('12.5'), 12.5);
      for (const t of ['', ' ', '0', '-3', 'abc', null, undefined]) assert.equal(a.tasaDesdeTexto(t), null, String(t));
    });
  });

  describe('todas las cajitas de una cuenta calculan con la tasa de ESA cuenta; el CDT con la suya', () => {
    test('calcC usa la tasa de la cuenta (una cajita sin campo `tasa`)', () => {
      const a = app({ nuRate: 12 });
      const c = { id: 'a', cuentaId: 'nu', saldo: 100000, fecha: hace(10) };
      assert.equal(a.calcC(c).tasa, 12);
      const esperado = 100000 * (Math.pow(1.12, 10 / 365) - 1);
      assert.ok(Math.abs(a.calcC(c).ganado - esperado) < 0.01);
    });
    test('dos cajitas con distinto saldo usan la misma tasa; cambiar la tasa de la cuenta cambia las dos', () => {
      const a = app({ nuRate: 10 });
      const c1 = { id: 'a', cuentaId: 'nu', saldo: 100000, fecha: hace(30) }, c2 = { id: 'b', cuentaId: 'nu', saldo: 50000, fecha: hace(30) };
      assert.equal(a.calcC(c1).tasa, a.calcC(c2).tasa);
      const antes = a.calcC(c1).ganado;
      a.getCuenta('nu').tasaEA = 20;
      assert.ok(a.calcC(c1).ganado > antes);
    });
    test('sin tasa configurada no hay intereses (en vez de inventar una)', () => {
      const a = app({ nuRate: null });
      const r = a.calcC({ id: 'a', cuentaId: 'nu', saldo: 100000, fecha: hace(30) });
      assert.equal(r.ganado, 0);
      assert.equal(r.val, 100000);
    });
    test('un CDT conserva su tasa propia aunque cambie la global', () => {
      const a = app({ nuRate: 12 });
      const cdt = { monto: 100000, tasa: 5, tasaRetencion: 0, inicio: hace(73), vence: hace(-300) };
      const esperado = Math.round(100000 * (Math.pow(1.05, 73 / 365) - 1) * 2) / 2;
      assert.equal(a.calcCDT(cdt).ganado_bruto, esperado);
      a.getCuenta('nu').tasaEA = 30;
      assert.equal(a.calcCDT(cdt).ganado_bruto, esperado);
    });
    test('el historial de tasas de la cuenta manda sobre su tasa actual para los días anteriores al cambio', () => {
      const a = app({ nuRate: 9.3, historialTasasNu: [{ fecha: hace(20), tasa: 9 }, { fecha: hace(10), tasa: 9.3 }] });
      assert.equal(a.calcC({ id: 'a', cuentaId: 'nu', saldo: 1000000, fecha: hace(20) }).tasa, 9.3, 'la tasa de hoy es la de la cuenta');
      assert.ok(a.calcC({ id: 'a', cuentaId: 'nu', saldo: 1000000, fecha: hace(20) }).val < 1000000 * Math.pow(1.093, 20 / 365));
    });
  });

  describe('el campo de tasa solo acepta números con coma o punto decimal', () => {
    test('tasaSanear quita letras, signos y separadores de más mientras se escribe', () => {
      const a = app();
      const casos = [['9,25', '9,25'], ['9.3', '9.3'], ['9abc,2', '9,2'], ['abc', ''], ['-9,2', '9,2'], ['1.234,5', '1.2345'],
        ['9,2,5', '9,25'], ['12345', '123'], ['9,123456', '9,1234'], ['', ''], [null, ''], ['9 %', '9']];
      for (const [entra, sale] of casos) assert.equal(a.tasaSanear(entra), sale, String(entra));
    });
    test('tasaDesdeTexto solo da número con un valor completo y razonable', () => {
      const a = app();
      for (const [t, v] of [['9,25', 9.25], ['12.5', 12.5], ['9', 9], ['100', 100], ['0,5', 0.5], ['9.3003', 9.3003], [' 9,25 ', 9.25]]) assert.equal(a.tasaDesdeTexto(t), v, t);
      for (const t of ['', ' ', '0', '0,0', '-3', 'abc', '9abc', '9,', ',5', '9,2,5', '1.234,5', '101', '1000', '9 %', null, undefined]) assert.equal(a.tasaDesdeTexto(t), null, String(t));
    });
    test('tasaATexto la muestra con coma decimal y vuelve a ser la misma tasa', () => {
      const a = app();
      assert.equal(a.tasaATexto(9.25), '9,25');
      assert.equal(a.tasaATexto(10), '10');
      assert.equal(a.tasaDesdeTexto(a.tasaATexto(9.3003)), 9.3003);
    });
    test('confirmarCambioTasaNu rechaza una tasa con letras o fuera de rango y no toca nada', () => {
      for (const malo of ['9abc', 'abc', '0', '150', '']) {
        const a = app({ nuRate: 9.3, historialTasasNu: [] });
        const avisos = [];
        a.toast = (m, t) => avisos.push({ m, t });
        a.closeSheet = () => {}; a.save = () => {}; a.refresh = () => {};
        a.document.getElementById = id => ({ id, value: id === 'ctn-tasa' ? malo : '', style: {} });
        a._abrirConfirmarTasaNu({ sugerida: 10, desde: hace(5) }, 'nu');
        a.confirmarCambioTasaNu();
        assert.equal(a.getCuenta('nu').tasaEA, 9.3, malo);
        assert.deepEqual(plano(a.getCuenta('nu').historialTasas), [], malo);
        assert.equal(avisos.at(-1).t, 'err', malo);
      }
    });
  });

  describe('guardar y precargar', () => {
    test('save() no copia la tasa a cada cajita', () => {
      const a = app({ nuRate: 9.3, subcuentas: [{ id: 'a', cuentaId: 'nu', nombre: 'A', saldo: 0, cdts: [] }] });
      a.save();
      assert.equal('tasa' in a.S.subcuentas[0], false);
    });
    test('el CDT nuevo se precarga con la tasa de su cuenta (se puede cambiar) y vacío si no hay tasa', () => {
      for (const [nuRate, esperado] of [[11.5, '11,5'], [null, '']]) {
        const a = app({ nuRate, subcuentas: [{ id: 'a', cuentaId: 'nu', nombre: 'A', saldo: 5000, fecha: hace(2), cdts: [] }] });
        const cache = {};
        const el = () => ({ value: 'x', textContent: '', innerHTML: '', style: {}, dataset: {}, focus() {}, readOnly: false });
        a.document.getElementById = id => (cache[id] = cache[id] || el());
        a.openSheet = () => {};
        a.abrirCrearCDT('a');
        assert.equal(cache.cdt_tasa.value, esperado);
      }
    });
  });
});

describe('nu-acciones', () => {
  // "Entró plata", "Salió plata", "Chequeo rápido" y "Agregar cajita" dependen de la tasa y de las cajitas: el botón sale
  // deshabilitado con su motivo y cada acción lo vuelve a comprobar (por si se llama de otra forma). Chequeo rápido: solo
  // entran las cajitas que ya generaron intereses un día completo, cada una por su cuenta.
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const hace = n => { const d = new Date(Date.now() - n * 86400000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const caja = (id, saldo, fecha) => ({ id, cuentaId: 'nu', nombre: 'Cajita ' + id, saldo, fecha, cdts: [] });

  function entorno({ nuRate = 9.3, subcuentas = [], chequeosNu = [] } = {}) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    aplicar(app.S, { nuRate, subcuentas, chequeosNu, movimientos: [], gastosVar: [], encargos: [], historialTasasNu: [], libro: [],
      cuentas: [{ id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }] });
    abrirAhorro(app);
    const cache = {};
    const el = () => ({ value: '', textContent: '', innerHTML: '', disabled: false, title: '', style: {}, dataset: {}, attrs: {}, enfocado: false,
      setAttribute(k, v) { this.attrs[k] = v; }, focus() { this.enfocado = true; }, addEventListener() {},
      querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
    app.document.getElementById = id => (cache[id] = cache[id] || el());
    const toasts = [], abiertos = [];
    app.toast = (msg, tipo, ms) => toasts.push({ msg, tipo, ms });
    app.openSheet = n => abiertos.push(n);
    app.closeSheet = () => {};
    app.save = () => {};
    app.refresh = () => {};
    return { app, campos: cache, toasts, abiertos, btn: id => app.document.getElementById(id) };
  }

  describe('botones de Nu', () => {
    test('sin subcuentas: Entró, Salió y Chequeo salen deshabilitados', () => {
      const e = entorno({ subcuentas: [] });
      e.app.actualizarBotonesNu();
      for (const id of ['btn-nu-entro', 'btn-nu-salio', 'btn-nu-chequeo']) {
        assert.equal(e.btn(id).disabled, true, id);
        assert.match(e.btn(id).title, /cajita/i, id + ': el título dice por qué');
      }
    });
    test('sin tasa: no se puede crear cajita, el aviso de tasa se ve y las acciones siguen cerradas', () => {
      const e = entorno({ nuRate: null, subcuentas: [] });
      e.app.actualizarBotonesNu();
      assert.equal(e.btn('btnAddSubcuenta').disabled, true);
      assert.notEqual(e.btn('nuTasaAviso').style.display, 'none');
      e.app.getCuenta('nu').tasaEA = 9.3; e.app.actualizarBotonesNu();
      assert.equal(e.btn('btnAddSubcuenta').disabled, false);
      assert.equal(e.btn('nuTasaAviso').style.display, 'none');
    });
    test('cajita sin saldo: Entró sí; Salió y Chequeo no', () => {
      const e = entorno({ subcuentas: [caja('a', 0, hace(0))] });
      e.app.actualizarBotonesNu();
      assert.equal(e.btn('btn-nu-entro').disabled, false);
      assert.equal(e.btn('btn-nu-salio').disabled, true);
      assert.equal(e.btn('btn-nu-chequeo').disabled, true);
    });
    test('cajita con saldo y un día de intereses: los tres se habilitan', () => {
      const e = entorno({ subcuentas: [caja('a', 50000, hace(1))] });
      e.app.actualizarBotonesNu();
      for (const id of ['btn-nu-entro', 'btn-nu-salio', 'btn-nu-chequeo']) assert.equal(e.btn(id).disabled, false, id);
    });
    test('se actualizan solos cuando cambia el estado (renderSubcuentas los reevalúa)', () => {
      const e = entorno({ subcuentas: [] });
      e.app.renderSubcuentas();
      assert.equal(e.btn('btn-nu-entro').disabled, true);
      e.app.S.subcuentas.push(caja('a', 50000, hace(0)));
      e.app.renderSubcuentas();
      assert.equal(e.btn('btn-nu-entro').disabled, false);
      assert.equal(e.btn('btn-nu-chequeo').disabled, true, 'la cajita es de hoy: aún no cumple su primer día');
      e.app.S.subcuentas[0].fecha = hace(1);
      e.app.renderSubcuentas();
      assert.equal(e.btn('btn-nu-chequeo').disabled, false);
    });
  });

  describe('la lógica de cada acción también lo comprueba', () => {
    test('abrirNuMovimiento sin cajitas no abre la ventana y explica', () => {
      const e = entorno({ subcuentas: [] });
      e.app.abrirNuMovimiento('entrada'); e.app.abrirNuMovimiento('salida');
      assert.deepEqual(e.abiertos, []);
      assert.equal(e.toasts.length, 2);
      assert.match(e.toasts[0].msg, /cajita/i);
    });
    test('abrirNuMovimiento sin tasa no abre el sheet', () => {
      const e = entorno({ nuRate: null, subcuentas: [caja('a', 1000, hace(1))] });
      e.app.abrirNuMovimiento('entrada');
      assert.deepEqual(e.abiertos, []);
      assert.match(e.toasts.at(-1).msg, /tasa/i);
    });
    test('"Salió plata" exige alguna cajita con saldo; "Entró plata" no', () => {
      const e = entorno({ subcuentas: [caja('a', 0, hace(0))] });
      e.app.abrirNuMovimiento('salida');
      assert.deepEqual(e.abiertos, []);
      e.app.abrirNuMovimiento('entrada');
      assert.deepEqual(e.abiertos, ['mover-plata']);
    });
    test('addSubcuenta sin tasa: no crea nada, avisa y lleva el cursor al campo de la tasa', () => {
      const e = entorno({ nuRate: null });
      e.app.addSubcuenta();
      assert.equal(e.app.S.subcuentas.length, 0);
      assert.match(e.toasts.at(-1).msg, /tasa/i);
      assert.equal(e.btn('nuTasaGlobal').enfocado, true);
      e.app.getCuenta('nu').tasaEA = 9.3;
      e.app.addSubcuenta();
      assert.equal(e.app.S.subcuentas.length, 1);
      assert.equal('tasa' in e.app.S.subcuentas[0], false, 'la cajita no guarda tasa propia');
    });
  });

  describe('qué cajitas entran al Chequeo rápido (una por una)', () => {
    test('subcuentaGeneraIntereses mide el reloj de los intereses: con saldo y al menos un día', () => {
      const e = entorno({ subcuentas: [caja('a', 100000, hace(3)), caja('b', 100000, hace(0)), caja('c', 0, hace(9))] });
      const [a, b, c] = e.app.S.subcuentas;
      assert.equal(e.app.subcuentaGeneraIntereses(a), true);
      assert.equal(e.app.subcuentaGeneraIntereses(b), false, 'de hoy: aún no cumple un día');
      assert.equal(e.app.subcuentaGeneraIntereses(c), false, 'vacía: no genera nada aunque lleve días creada');
    });
    test('sin tasa ninguna cajita cuenta', () => {
      const e = entorno({ nuRate: null, subcuentas: [caja('a', 100000, hace(3))] });
      assert.equal(e.app.subcuentaGeneraIntereses(e.app.S.subcuentas[0]), false);
    });
    test('una cajita nueva no sale en el chequeo mientras las que ya cumplen siguen', () => {
      const e = entorno({ subcuentas: [caja('a', 100000, hace(3)), caja('b', 100000, hace(0))] });
      assert.deepEqual(e.app.subcuentasChequeables().map(c => c.id), ['a']);
      e.app.S.subcuentas[1].fecha = hace(1); // pasó su primer día
      assert.deepEqual(e.app.subcuentasChequeables().map(c => c.id), ['a', 'b']);
    });
    test('una cajita ya chequeada HOY sigue disponible hoy (para corregir la lectura)', () => {
      const e = entorno({ subcuentas: [caja('a', 100000, hace(0))], chequeosNu: [{ fecha: hace(0), subcuentaId: 'a', saldoReal: 100000 }] });
      assert.deepEqual(e.app.subcuentasChequeables().map(c => c.id), ['a']);
      e.app.S.chequeosAhorro[0].fecha = hace(1);
      assert.deepEqual(e.app.subcuentasChequeables(), [], 'un chequeo de ayer no la mantiene');
    });
    test('abrirChequeoNu: no abre si ninguna cumple y explica; abre si alguna cumple', () => {
      const e = entorno({ subcuentas: [caja('b', 100000, hace(0))] });
      e.app.abrirChequeoNu();
      assert.deepEqual(e.abiertos, []);
      assert.match(e.toasts.at(-1).msg, /día completo/);
      e.app.S.subcuentas.push(caja('a', 100000, hace(2)));
      e.app.abrirChequeoNu();
      assert.deepEqual(e.abiertos, ['chequeo-nu']);
    });
    test('guardarChequeoNu ignora la cajita que aún no cumple aunque llegue su campo', async () => {
      const e = entorno({ subcuentas: [caja('a', 100000, hace(3)), caja('b', 100000, hace(0))] });
      e.app.dialogo = async () => true;
      e.app.document.querySelectorAll = sel => (String(sel).includes('data-chq-subcuenta')
        ? [{ value: '100.500,00', dataset: { chqSubcuenta: 'a' } }, { value: '999.999,00', dataset: { chqSubcuenta: 'b' } }] : []);
      await e.app.guardarChequeoNu();
      assert.equal(e.app.S.subcuentas[1].saldo, 100000, 'b no se toca');
      assert.deepEqual(e.app.S.chequeosAhorro.map(c => c.subcuentaId), ['a']);
    });
    test('guardarChequeoNu sin ninguna cajita que cumpla: avisa y no guarda', async () => {
      const e = entorno({ subcuentas: [caja('b', 100000, hace(0))] });
      e.app.document.querySelectorAll = () => [{ value: '100.000,00', dataset: { chqSubcuenta: 'b' } }];
      await e.app.guardarChequeoNu();
      assert.deepEqual(e.app.S.chequeosAhorro, []);
      assert.match(e.toasts.at(-1).msg, /día completo/);
    });
  });

  describe('Chequeo rápido con encargos: se muestra y se anota el TOTAL que marca Nu', () => {
    // Una cajita con plata propia y plata de encargos (física en la misma cajita). Nu muestra la suma; antes el chequeo mostraba
    // solo lo propio y obligaba a restar los encargos a mano (y adivinaba qué número había anotado el usuario).
    const conEncargos = (propio = 100000, encargo = 200000) => {
      const e = entorno({ subcuentas: [caja('a', propio, hace(3))] });
      e.app.S.encargos = [{ id: 'e1', nombre: 'Papá', saldoInicial: encargo, cuentaInicial: 'subcuenta:a', movimientos: [] }];
      e.app.dialogo = async () => true;
      return e;
    };
    const texto = n => n.toFixed(2).replace('.', ',');
    const lectura = (e, valor) => { e.app.document.querySelectorAll = sel => (String(sel).includes('data-chq-subcuenta') ? [{ value: valor, dataset: { chqSubcuenta: 'a' } }] : []); };

    test('ahorroValorEsperadoSubcuenta: total = propio con intereses + encargos guardados en la cajita', () => {
      const e = conEncargos();
      const v = e.app.ahorroValorEsperadoSubcuenta(e.app.S.subcuentas[0]);
      assert.equal(v.encargos, 200000);
      assert.ok(v.propio > 100000, 'el propio ya trae sus intereses');
      assert.ok(Math.abs(v.total - (v.propio + 200000)) < 0.001);
    });
    test('sin encargos el total es el propio (nada cambia para el resto de subcuentas)', () => {
      const e = entorno({ subcuentas: [caja('a', 100000, hace(3))] });
      const v = e.app.ahorroValorEsperadoSubcuenta(e.app.S.subcuentas[0]);
      assert.equal(v.encargos, 0);
      assert.equal(v.total, v.propio);
    });
    test('la lectura se interpreta siempre como total: saldo propio = lectura − encargos; la referencia es el total esperado', () => {
      const e = conEncargos();
      const c = e.app.S.subcuentas[0];
      const t = e.app.ahorroValorEsperadoSubcuenta(c).total;
      const r = e.app._interpretarLecturaChequeoNu(c, t);
      assert.ok(Math.abs(r.saldoPropio - e.app.ahorroValorEsperadoSubcuenta(c).propio) < 0.001);
      assert.equal(r.referencia, t);
      assert.equal(r.encargos, 200000);
    });
    test('anotar el total de Nu corrige el saldo propio SIN contar los encargos, y no pide confirmar', async () => {
      const e = conEncargos();
      const c = e.app.S.subcuentas[0];
      const total = Math.round(e.app.ahorroValorEsperadoSubcuenta(c).total * 100) / 100;
      let preguntas = 0;
      e.app.dialogo = async () => { preguntas++; return true; };
      lectura(e, texto(total));
      await e.app.guardarChequeoNu();
      assert.equal(preguntas, 0, 'es justo lo que se esperaba');
      assert.ok(Math.abs(c.saldo - (total - 200000)) < 0.01, 'el saldo propio no incluye los encargos');
      assert.equal(e.app.S.chequeosAhorro.at(-1).saldoReal, total, 'el chequeo guarda lo que marcó Nu');
    });
    test('anotar solo lo propio (como antes) ya no se acepta en silencio: avisa que es menor que los encargos y no guarda nada', async () => {
      const e = conEncargos();
      const c = e.app.S.subcuentas[0];
      const antes = c.saldo;
      lectura(e, texto(e.app.ahorroValorEsperadoSubcuenta(c).propio));
      await e.app.guardarChequeoNu();
      assert.equal(c.saldo, antes);
      assert.deepEqual(e.app.S.chequeosAhorro, []);
      assert.equal(e.toasts.at(-1).tipo, 'err');
      assert.match(e.toasts.at(-1).msg, /encargos/);
    });
    test('un total que se aleja mucho de lo esperado sí pide confirmar (se compara contra el total, no contra lo propio)', async () => {
      const e = conEncargos();
      const c = e.app.S.subcuentas[0];
      const total = e.app.ahorroValorEsperadoSubcuenta(c).total;
      let mensaje = '';
      e.app.dialogo = async (t, m) => { mensaje = m; return false; };
      lectura(e, texto(total + 50000));
      await e.app.guardarChequeoNu();
      assert.match(mensaje, /anotaste/);
      assert.deepEqual(e.app.S.chequeosAhorro, [], 'cancelado: no se guarda');
    });
  });

  describe('el reloj de los intereses arranca con el primer depósito', () => {
    // materializarIntereses() solo avanzaba c.fecha si había intereses que sellar. Con la cajita en $0 se quedaba en el día
    // de creación y el primer depósito (días después) ganaba intereses retroactivos de los días que la cajita estuvo vacía.
    test('depósito en una cajita vacía creada hace 5 días: no hay intereses retroactivos', () => {
      const e = entorno({ subcuentas: [caja('a', 0, hace(5))] });
      e.app.sumarFuente('subcuenta:a', 100000, { origen: { modulo: 'test', ref: 'r1' } });
      const c = e.app.S.subcuentas[0];
      assert.equal(c.fecha, hace(0));
      assert.equal(e.app.calcC(c).dias, 0);
      assert.equal(e.app.calcC(c).ganado, 0);
      assert.equal(e.app.subcuentaGeneraIntereses(c), false, 'recién depositada: aún no cumple su primer día');
    });
    test('con saldo ya existente no cambia nada: los intereses se sellan como siempre', () => {
      const e = entorno({ subcuentas: [caja('a', 100000, hace(30))] });
      const antes = e.app.calcC(e.app.S.subcuentas[0]).ganado;
      e.app.materializarIntereses(e.app.S.subcuentas[0]);
      assert.ok(antes > 0);
      assert.ok(Math.abs(e.app.S.subcuentas[0].saldo - (100000 + antes)) < 0.01);
    });
  });
});

describe('retirar-sin-saldo', () => {
  // Efectivo, Nequi y cuentas personalizadas (y cajitas): el botón de retirar sale deshabilitado con saldo 0 y abrirRestarDinero()
  // lo vuelve a comprobar. Que un monto mayor al saldo se rechace ya lo cubre 'restar-dinero'.
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');

  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('core-state.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];

  const FUENTES = [['cuenta:efectivo', 'cuenta:efectivo'], ['Nequi', 'cuenta:nequi'], ['cuenta personalizada', 'cuenta:z']];

  function entorno(fuente, saldo) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    aplicar(app.S, { subcuentas: [], movimientos: [], gastosVar: [], cuentas: [
      { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: fuente === 'cuenta:nequi' ? saldo : 0 }, { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: fuente === 'cuenta:efectivo' ? saldo : 0 },
      { id: 'z', producto: 'ahorros', nombre: 'Ahorro', saldo: fuente === 'cuenta:z' ? saldo : 0 }] });
    const campos = {};
    const el = () => ({ value: '', textContent: '', innerHTML: '', checked: false, hidden: false, placeholder: '', selectedIndex: 0, className: '', style: {}, disabled: false, title: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
    app.document.getElementById = id => (campos[id] = campos[id] || el());
    const toasts = [], abiertos = [];
    app.toast = (msg, tipo) => toasts.push({ msg, tipo });
    app.openSheet = n => abiertos.push(n);
    app.save = () => {};
    app.fuenteLabel = f => f;
    return { app, toasts, abiertos, boton: el() };
  }

  for (const [nombre, fuente] of FUENTES) {
    test(nombre + ': con saldo 0 el botón sale deshabilitado, con motivo; con saldo se habilita', () => {
      const e = entorno(fuente, 0);
      e.app.actualizarBotonRetirar(e.boton, fuente);
      assert.equal(e.boton.disabled, true);
      assert.equal(e.boton.attrs['aria-disabled'], 'true');
      assert.match(e.boton.title, /saldo/i);
      const e2 = entorno(fuente, 5000);
      e2.app.actualizarBotonRetirar(e2.boton, fuente);
      assert.equal(e2.boton.disabled, false);
      assert.equal(e2.boton.title, '');
    });
    test(nombre + ': abrirRestarDinero con saldo 0 no abre el sheet y explica por qué', () => {
      const e = entorno(fuente, 0);
      e.app.abrirRestarDinero(fuente, 'Cuenta');
      assert.deepEqual(e.abiertos, []);
      assert.match(e.toasts.at(-1).msg, /saldo/i);
      assert.equal(e.toasts.at(-1).tipo, 'err');
    });
    test(nombre + ': abrirRestarDinero con saldo abre el sheet', () => {
      const e = entorno(fuente, 5000);
      e.app.abrirRestarDinero(fuente, 'Cuenta');
      assert.deepEqual(e.abiertos, ['mover-plata']);
    });
  }
  test('un centavo de saldo ya permite retirar; menos de un centavo no', () => {
    const e = entorno('cuenta:efectivo', 0.01);
    e.app.actualizarBotonRetirar(e.boton, 'cuenta:efectivo');
    assert.equal(e.boton.disabled, false);
    const e2 = entorno('cuenta:efectivo', 0.004);
    e2.app.actualizarBotonRetirar(e2.boton, 'cuenta:efectivo');
    assert.equal(e2.boton.disabled, true);
  });
});

describe('cuentas-textos', () => {
  // Misma nomenclatura en todas las cuentas ("Agregar dinero" / "Retirar dinero"), campos de tasa solo numéricos y toast de salida roja.
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const RAIZ = path.join(__dirname, '..');
  const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
  const index = htmlClasico(leer('index.html'));
  const etiquetaDe = id => { const i = index.indexOf('id="' + id + '"'); return /cuenta-action-btn-label">([^<]+)</.exec(index.slice(i))[1].trim(); };

  test('Nu usa los mismos botones que las demás cuentas', () => {
    assert.equal(etiquetaDe('btn-nu-entro'), etiquetaDe('btn-agregar-cuenta-det'));
    assert.equal(etiquetaDe('btn-nu-salio'), etiquetaDe('btn-restar-cuenta-det'));
    assert.equal(etiquetaDe('btn-nu-entro'), 'Agregar');
    assert.equal(etiquetaDe('btn-nu-salio'), 'Retirar');
  });
  test('el detalle de una cajita también', () => {
    assert.equal(etiquetaDe('subcuenta-det-agregar'), 'Agregar');
    assert.equal(etiquetaDe('subcuenta-det-retirar'), 'Retirar');
  });
  test('los sheets y mensajes del retiro y del movimiento de Nu usan "retirar"/"agregar", no "restar"/"entró"/"salió"', () => {
    assert.match(index, /id="mover-tab-retirar"[^>]*>Retirar</);
    assert.match(index, /id="mover-tab-agregar"[^>]*>Agregar</);
    assert.doesNotMatch(index, /id="(rdTitle|nuMovimientoTitle|btn-confirmar-restar)"/, 'las hojas sueltas de agregar/retirar ya no existen: es una sola ventana');
    for (const f of ['js/modules/cuentas.js', 'js/modules/subcuentas.js']) assert.doesNotMatch(leer(f), /'Entró plata a |'Salió plata de |'Restar de /, f);
  });
  const etiquetaInput = id => { const i = index.indexOf('id="' + id + '"'); return index.slice(index.lastIndexOf('<', i), index.indexOf('>', i)); };
  test('los campos de tasa son de solo números: maxlength, sin autocompletar y (CDT y sugerida) con el saneo delegado', () => {
    for (const id of ['nuTasaGlobal', 'ctn-tasa', 'cdt_tasa']) {
      const tag = etiquetaInput(id);
      assert.match(tag, /maxlength="8"/, id);
      assert.match(tag, /autocomplete="off"/, id);
      assert.match(tag, /inputmode="decimal"/, id);
    }
    assert.match(etiquetaInput('ctn-tasa'), /data-tasa-ea/);
    assert.match(etiquetaInput('cdt_tasa'), /data-tasa-ea/);
  });
  test('todas las formas de meter plata a una cuenta dicen "Agregar" (el menú +, sus sheets y los avisos), no "Sumar"', () => {
    assert.doesNotMatch(index, /Sumar dinero|Sumar al saldo/);
    assert.match(index, /action-card-label">Agregar dinero</);
    for (const f of ['js/modules/cuentas.js', 'js/modules/subcuentas.js']) assert.doesNotMatch(leer(f), /'Sumaste dinero en |' sumado — |' sumado a /, f);
  });
  test('convención de toast: la plata que sale (retirar, gasto, pago de gasto fijo) es "salida"; transferir entre cuentas es éxito neutro ("ok")', () => {
    const gastos = leer('js/modules/gastos.js');
    assert.match(gastos, /toast\('Gasto registrado', 'salida'\)/);
    assert.match(gastos, /toast\('Gasto registrado — dividido entre ' \+ splits\.length \+ ' cuentas', 'salida'\)/);
    assert.match(gastos, /toast\('Pago registrado correctamente', 'salida'\)/);
    assert.match(leer('js/modules/cuentas.js'), /tipo: 'ok', dur: 3500, msg: `\$\{fmt\(monto\)\} transferido de \$\{fuenteLabel\(origen\)\} a \$\{fuenteLabel\(destino\)\}`/);
  });
  test('cambiar la tasa ya no muestra el aviso "Cajitas recalculadas" (no recalculaba nada hacia atrás)', () => {
    assert.doesNotMatch(leer('js/core/firebase-sync.js'), /recalculadas/);
    assert.doesNotMatch(leer('js/core/firebase-sync.js'), /nuTasaVigenciaFecha/, 'el campo "Vigente desde" ya no existe en la página');
  });
  test('retirar dinero (cuentas y Nu) avisa con el toast de salida, no con el azul de info', () => {
    assert.match(leer('js/modules/cuentas.js'), /tipo: 'salida', msg: '− ' \+ fmt\(monto\) \+ ' retirado — ' \+ desc/);
    assert.match(index, /\.toast\.toast-salida\{/);
  });
});

describe('cuentas-nu-archivos', () => {
  // Cuentas se reparte en dos archivos del mismo grupo lazy: subcuentas.js (todo lo de Nu) y cuentas.js (el resto). Estas pruebas
  // protegen esa estructura: dependencia en un solo sentido (Nu → Cuentas), orden de carga, botones registrados, y que ningún
  // test se olvide de cargar subcuentas.js.
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const RAIZ = path.join(__dirname, '..');
  const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const BASE = [core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), core('movimientos.js')];

  test('el grupo lazy "cuentas" carga los dos archivos (subcuentas.js y cuentas.js)', () => {
    const m = /cuentas:\s*\[([^\]]*)\]/.exec(leer('js/core/lazy-loader.js'));
    assert.ok(m, 'no se encontró el grupo cuentas en lazy-loader.js');
    const archivos = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
    assert.deepEqual([...archivos].sort(), ['js/modules/cuentas.js', 'js/modules/subcuentas.js']);
  });

  test('cada archivo carga SOLO: ninguno necesita al otro al cargar (el orden no importa)', () => {
    assert.doesNotThrow(() => loadApp([...BASE, modulo('subcuentas.js')]), 'subcuentas.js solo');
    assert.doesNotThrow(() => loadApp([...BASE, modulo('cuentas.js')]), 'cuentas.js solo');
    assert.doesNotThrow(() => loadApp([...BASE, modulo('cuentas.js'), modulo('subcuentas.js')]), 'en el orden contrario');
  });

  test('cada función vive en UN solo archivo: nada declarado a nivel superior en los dos', () => {
    const nombres = f => [...leer(f).matchAll(/^(?:export )?(?:async function |function |let |const |var )([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
    const enNu = new Set(nombres('js/modules/subcuentas.js'));
    const repetidas = nombres('js/modules/cuentas.js').filter(n => enNu.has(n));
    assert.deepEqual(repetidas, []);
  });

  // Frontera entre las dos capas. Se lee el código SIN comentarios ni cadenas de documentación, porque lo que cuenta es qué usa de verdad.
  const sinComentarios = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const declaradas = t => new Set([...t.matchAll(/^(?:export )?(?:async function |function |let |const |var )([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
  const usadasDe = (codigo, nombres) => [...nombres].filter(n => new RegExp('(?<![\\w$.])' + n.replace(/\$/g, '\\$') + '(?![\\w$])').test(codigo)).sort();

  test('la dependencia va en UN solo sentido: cuentas.js no usa nada de subcuentas.js (Nu se le presenta registrándose en CuentaPantallas)', () => {
    const usadas = usadasDe(sinComentarios(leer('js/modules/cuentas.js')), declaradas(leer('js/modules/subcuentas.js')));
    assert.deepEqual(usadas, [], 'cuentas.js nombra cosas de subcuentas.js: muévelas a subcuentas.js o pásalas por CuentaPantallas');
    assert.match(leer('js/modules/subcuentas.js'), /CuentaPantallas\.subcuentas\s*=/);
    assert.match(leerEstado(), /const CuentaPantallas\s*=\s*\{\s*\}/);
  });

  test('lo que Nu toma de cuentas.js es esta lista (si cambia, se decide a propósito y se actualiza la cabecera de subcuentas.js)', () => {
    const usadas = usadasDe(sinComentarios(leer('js/modules/subcuentas.js')), declaradas(leer('js/modules/cuentas.js')));
    assert.deepEqual(usadas, ['_MIN_RETIRO', '_descriptorDeCuenta', '_pintarAdministrarCuenta', '_setBtnEstado', '_setBtnTransferir', '_showCuentasPanel',
      '_tituloCuentaHtml', 'abrirAgregarDinero', 'abrirMoverPlata', 'abrirRestarDinero', 'abrirTransferir', 'actualizarBotonRetirar', 'actualizarBotonesTransferir',
      'cuentaActual', 'getMovimientosCuenta', 'renderMovimientosCuenta']);
  });

  test('todo botón data-action="cuentas:…" / "nu:…" (en index.html y en el HTML que arman los módulos) está registrado en su namespace', () => {
    const fuentes = ['index.html', 'js/modules/cuentas.js', 'js/modules/subcuentas.js'];
    const registrado = ns => {
      const claves = new Set();
      for (const f of ['js/modules/cuentas.js', 'js/modules/subcuentas.js']) {
        const t = leer(f);
        const i = t.indexOf("Events.registerAll('" + ns + "', {");
        if (i < 0) continue;
        const bloque = t.slice(i, t.indexOf('\n});', i)).split('\n').slice(1).map(l => l.replace(/\/\/.*$/, '')).join('\n');
        for (const m of bloque.matchAll(/^\s*([A-Za-z_]\w*)\s*(?::|,)/gm)) claves.add(m[1]);
      }
      return claves;
    };
    const registros = { cuentas: registrado('cuentas'), nu: registrado('nu') };
    assert.ok(registros.cuentas.size > 3 && registros.nu.size > 10, 'no se pudieron leer los registros');
    const usadas = [];
    for (const f of fuentes) {
      const t = leer(f);
      for (const m of t.matchAll(/(?:data-action="|Events\.attr\(\s*')(cuentas|nu):([A-Za-z_]\w*)/g)) usadas.push([f, m[1], m[2]]);
    }
    assert.ok(usadas.length > 20, 'no se encontraron usos');
    const rotas = usadas.filter(([, ns, nombre]) => !registros[ns].has(nombre)).map(([f, ns, n]) => f + ' → ' + ns + ':' + n);
    assert.deepEqual([...new Set(rotas)], []);
  });

  test('ningún test carga cuentas.js sin cargar también subcuentas.js (permissive lo taparía en silencio)', () => {
    const tests = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js'));
    const sinNu = tests.filter(f => {
      const t = fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
      return /['"]cuentas\.js['"]/.test(t) && !/['"]subcuentas\.js['"]/.test(t);
    });
    assert.deepEqual(sinNu, []);
  });
});

describe('cuentas-abono-con-extra', () => {
  // Mejora 5: el abono de una deuda y su extra se guardan como dos movimientos (el abono es neutro, el extra es ingreso real),
  // pero la cuenta muestra UN movimiento por lo que recibió.
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const RAIZ = path.join(__dirname, '..');
  const ARCH = ['core-state.js', 'periodo.js', 'rendimiento.js', 'calc-helpers.js', 'cuenta-efectos.js'].map(f => path.join(RAIZ, 'js', 'core', f))
    .concat(['subcuentas.js', 'cuentas.js'].map(f => path.join(RAIZ, 'js', 'modules', f)));
  // M-11: ya no hay espejos. Cada parte es una pata del libro con la misma ref (el id del abono); el historial las suma por cuenta.
  const parte = (app, cuenta, monto, desc, clase) => {
    app.moverEnCuenta({ cuenta, flujo: 'entrada', monto, fecha: '2026-10-20', desc, origen: 'Prestado · Me deben', origenLibro: app._origenLibroTest, ref: 'a1' });
    if (clase === 'ingreso') app.S.movimientos.push({ id: 'i' + monto, tipo: 'entrada', fuente: '', monto, fecha: '2026-10-20', desc, clase: 'ingreso', _prestadoDirectamente: true, _esExtraIngreso: true, _secundario: true });
  };
  const cargar = (...partes) => {
    const app = loadApp(ARCH, { permissive: true });
    app._origenLibroTest = app.Libro.origen('prestado');
    app.S.movimientos = [];
    ['nequi', 'efectivo'].forEach(id => { if (!app.S.cuentas.some(c => c.id === id)) app.S.cuentas.push({ id, producto: 'ahorros', nombre: id, saldo: 0 }); });
    partes.forEach(([cuenta, monto, desc, clase]) => parte(app, cuenta, monto, desc, clase));
    return app;
  };
  const ABONO = 'Abono de deuda — Ana', EXTRA = 'Extra de pago — Ana';

  test('abono y extra a la misma cuenta: una sola fila por el total', () => {
    const app = cargar(['cuenta:nequi', 50000, ABONO], ['cuenta:nequi', 5000, EXTRA, 'ingreso']);
    const filas = Array.from(app.getMovimientosCuenta('cuenta:nequi'));
    assert.equal(filas.length, 1);
    assert.equal(filas[0].monto, 55000);
    assert.equal(filas[0]._movimientoId, 'a1');
    assert.equal(filas[0]._secundario, true, 'se sigue borrando desde el préstamo, no desde la cuenta');
  });

  test('a cuentas distintas: una fila por cuenta, cada una con la otra en «otras cuentas»', () => {
    const app = cargar(['cuenta:nequi', 50000, ABONO], ['cuenta:efectivo', 5000, EXTRA, 'ingreso']);
    const nequi = Array.from(app.getMovimientosCuenta('cuenta:nequi')), efectivo = Array.from(app.getMovimientosCuenta('cuenta:efectivo'));
    assert.equal(nequi.length, 1); assert.equal(efectivo.length, 1);
    assert.equal(nequi[0].monto, 50000); assert.equal(efectivo[0].monto, 5000);
    assert.deepEqual(JSON.parse(JSON.stringify(nequi[0]._otrasCuentas)), [{ fuente: 'cuenta:efectivo', monto: 5000 }]);
    assert.deepEqual(JSON.parse(JSON.stringify(efectivo[0]._otrasCuentas)), [{ fuente: 'cuenta:nequi', monto: 50000 }]);
  });

  test('un abono sin extra, y un ingreso ajeno al abono, no se tocan', () => {
    const app = cargar(['cuenta:nequi', 50000, ABONO]);
    app.S.movimientos.push({ id: 'm9', tipo: 'entrada', fuente: 'cuenta:nequi', monto: 7000, fecha: '2026-10-21', desc: 'Ingreso' });
    const filas = Array.from(app.getMovimientosCuenta('cuenta:nequi'));
    assert.equal(filas.length, 2);
    assert.deepEqual(filas.map(f => f.monto).sort((a, b) => a - b), [7000, 50000]);
  });

  test('los ingresos del mes siguen contando solo el extra (el abono no es plata nueva)', () => {
    const app = cargar(['cuenta:nequi', 50000, ABONO], ['cuenta:nequi', 5000, EXTRA, 'ingreso']);
    assert.equal(Array.from(app.entradasIngresoReal()).reduce((a, m) => a + m.monto, 0), 5000);
  });
});

describe('nu-cambio-de-tasa', () => {
  // Mejora 10: cambiar la tasa de Nu solo mira hacia adelante, no toca saldos ni movimientos, y solo se anota si cambió.
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const RAIZ = path.join(__dirname, '..');
  const ARCH = ['core-state.js', 'periodo.js', 'rendimiento.js', 'calc-helpers.js', 'cuenta-efectos.js'].map(f => path.join(RAIZ, 'js', 'core', f))
    .concat([path.join(RAIZ, 'js', 'modules', 'subcuentas.js')]);
  function cargar() {
    const app = loadApp(ARCH, { permissive: true });
    const hoy = app.hoy();
    const hace = n => { const d = new Date(hoy + 'T00:00:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
    app.S.cuentas = [{ id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu', tasaEA: 9.25, historialTasas: [{ fecha: hace(30), tasa: 9.25 }] }];
    app.S.subcuentas = [{ id: 'k1', cuentaId: 'nu', nombre: 'Ahorros', saldo: 1000000, fecha: hace(20), cdts: [{ id: 'c1', monto: 500000, tasa: 11, fechaInicio: hace(10), dias: 90, tasaRetencion: 7 }] }];
    return { app, hoy, hace };
  }
  const foto = app => JSON.stringify({ val: app.calcC(app.S.subcuentas[0]).val, cdt: app.calcCDT(app.S.subcuentas[0].cdts[0]).val, saldo: app.S.subcuentas[0].saldo, movimientos: (app.S.movimientos || []).length });

  test('una tasa nueva se anota desde hoy y no cambia saldos, intereses ya ganados ni el CDT', () => {
    const { app, hoy } = cargar(); const antes = foto(app);
    const nu = app.getCuenta('nu');
    assert.equal(app.ahorroAplicarTasaEscrita('nu', '10,5'), 'cambio');
    assert.equal(nu.tasaEA, 10.5);
    assert.equal(nu.historialTasas.length, 2);
    assert.equal(nu.historialTasas[1].fecha, hoy);
    assert.equal(foto(app), antes, 'cambiar la tasa hoy no mueve nada hacia atrás');
  });

  test('la misma tasa no anota nada, y un texto que no sirve no toca nada', () => {
    const { app } = cargar(); const antes = foto(app);
    const nu = app.getCuenta('nu');
    assert.equal(app.ahorroAplicarTasaEscrita('nu', '9,25'), 'igual');
    assert.equal(nu.historialTasas.length, 1);
    for (const malo of ['', '   ', '9abc', '9,', '0', '101', '-5', 'abc']) assert.equal(app.ahorroAplicarTasaEscrita('nu', malo), 'invalida', malo);
    assert.equal(app.ahorroAplicarTasaEscrita('no-existe', '10'), 'invalida', 'una cuenta que no existe no se toca');
    assert.equal(nu.tasaEA, 9.25); assert.equal(nu.historialTasas.length, 1);
    assert.equal(foto(app), antes);
  });

  test('corregir con una fecha pasada solo recalcula el interés aún no sellado: saldos, movimientos y CDT siguen igual', () => {
    const { app, hace } = cargar(); const antes = JSON.parse(foto(app));
    app.registrarTasaHistorial('nu', hace(8), 10.5);
    const despues = JSON.parse(foto(app));
    assert.ok(despues.val > antes.val, 'el interés pendiente se recalcula con la tasa corregida');
    assert.equal(despues.saldo, antes.saldo); assert.equal(despues.movimientos, antes.movimientos); assert.equal(despues.cdt, antes.cdt);
  });

  test('el mensaje del historial de tasas ya no existe en la pantalla ni en el código', () => {
    const fs = require('node:fs');
    assert.ok(!htmlClasico(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8')).includes('nuTasaHistorialTag'));
    assert.ok(!fs.readFileSync(path.join(RAIZ, 'js', 'modules', 'subcuentas.js'), 'utf8').includes('_renderTasaHistorialTag'));
  });
});


describe('cuentas-modelo-unico', () => {
  // Sin cuentas fijas: cada persona crea las suyas (un banco, Nequi, efectivo, una cuenta de ahorro…), puede archivar la que deja de usar
  // y borrar solo la que nunca usó. Las cuentas de ahorro tienen cajitas, tasa EA propia y su total = cajitas + CDTs.
  const { test, describe } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('html-tag.js'), core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'),
    core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const plano = x => JSON.parse(JSON.stringify(x));
  const hace = n => { const d = new Date(Date.now() - n * 86400000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function entorno(S = {}) {
    const app = loadApp(ARCHIVOS, { permissive: true });
    Object.assign(app.S, { libro: [], movimientos: [], encargos: [], cuentas: [], subcuentas: [] }, S);
    const toasts = [], dialogos = [];
    let guardados = 0;
    app.toast = (msg, tipo) => toasts.push({ msg, tipo });
    app.dialogo = async (titulo, msg) => { dialogos.push({ titulo, msg }); return true; };
    app.save = () => { guardados++; };
    app.refresh = () => {}; app.volverSelector = () => {}; app.renderSelectorCuentas = () => {}; app.renderDetalleCuenta = () => {};
    return { app, toasts, dialogos, guardados: () => guardados };
  }
  const banco = (id, extra = {}) => ({ id, producto: 'ahorros', nombre: id.toUpperCase(), saldo: 0, ...extra });

  describe('estado sin cuentas', () => {
    test('el estado vacío no inventa ninguna cuenta y todo responde en cero', () => {
      const { app } = entorno();
      assert.deepEqual(plano(app.cuentasTodas()), []);
      assert.deepEqual(plano(app.cuentasActivas()), []);
      assert.equal(app.saldoCuentas({ soloActivas: true }), 0);
      assert.equal(app.ahorroTotalGeneral(), 0);
      assert.equal(app.getCuenta('nequi'), undefined);
      assert.deepEqual(plano(app.getMovimientosCuenta('cuenta:nequi')), []);
    });
    test('las fuentes disponibles son solo las cuentas que la persona creó', () => {
      const { app } = entorno({ cuentas: [banco('cs'), { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 }] });
      const fuentes = plano(app.getFuentes()).map(f => f.val);
      assert.ok(fuentes.includes('cuenta:cs') && fuentes.includes('cuenta:nequi'));
      assert.ok(!fuentes.includes('cuenta:efectivo') && !fuentes.includes('cuenta:nu'));
    });
  });

  describe('dos cuentas, sin las de la autora', () => {
    test('quien usa solo Banco Caja Social + Nequi opera con ellas: sumar, descontar y saldo total', () => {
      const { app } = entorno({ cuentas: [banco('cs', { saldo: 100000 }), { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 50000 }] });
      app.sumarFuente('cuenta:cs', 20000, { origen: { modulo: 't', ref: 'x' } });
      app.descontarFuente('cuenta:nequi', 10000, { origen: { modulo: 't', ref: 'y' } });
      assert.equal(app.getCuenta('cs').saldo, 120000);
      assert.equal(app.getCuenta('nequi').saldo, 40000);
      assert.equal(app.saldoCuentas({ soloActivas: true }), 160000);
      assert.equal(app.fuenteLabel('cuenta:cs'), 'CS');
    });
  });

  describe('archivar, reactivar y eliminar', () => {
    test('una cuenta con saldo no se archiva: avisa por qué y no cambia nada', async () => {
      const e = entorno({ cuentas: [banco('a', { saldo: 5000 })], movimientos: [{ id: 'm1', tipo: 'entrada', fuente: 'cuenta:a', monto: 5000, fecha: '2026-10-01' }] });
      await e.app.archivarCuenta('a');
      assert.equal(e.app.getCuenta('a').archivada, undefined);
      assert.match(e.dialogos.at(-1).msg, /en cero/);
      assert.equal(e.guardados(), 0);
    });
    test('una cuenta en cero se archiva, deja de salir como fuente, conserva su historial y se reactiva', async () => {
      const e = entorno({ cuentas: [banco('a'), banco('b')], movimientos: [{ id: 'm1', tipo: 'entrada', fuente: 'cuenta:a', monto: 5, fecha: '2026-10-01' }] });
      const { app } = e;
      await app.archivarCuenta('a');
      assert.equal(app.getCuenta('a').archivada, true);
      assert.deepEqual(plano(app.cuentasActivas()).map(c => c.id), ['b']);
      assert.deepEqual(plano(app.cuentasTodas()).map(c => c.id), ['a', 'b'], 'archivada sigue existiendo (el historial la nombra)');
      assert.equal(app.getMovimientosCuenta('cuenta:a').length, 1);
      assert.equal(app.nombreCuenta(app.getCuenta('a')), 'A');
      app.reactivarCuenta('a');
      assert.equal(app.getCuenta('a').archivada, undefined);
      assert.deepEqual(plano(app.cuentasActivas()).map(c => c.id), ['a', 'b']);
    });
    test('una cuenta archivada no cuenta en el saldo de Inicio', async () => {
      const e = entorno({ cuentas: [banco('a'), banco('b', { saldo: 700 })] });
      await e.app.archivarCuenta('a');
      assert.equal(e.app.saldoCuentas({ soloActivas: true }), 700);
    });
    test('solo se elimina una cuenta que nunca se usó; con movimientos o libro se archiva', async () => {
      const e = entorno({ cuentas: [banco('nueva'), banco('usada'), banco('conLibro')],
        movimientos: [{ id: 'm1', tipo: 'entrada', fuente: 'cuenta:usada', monto: 5, fecha: '2026-10-01' }],
        libro: [{ id: 'l1', cuenta: 'cuenta:conLibro', monto: 5, tipo: 'movimiento', fecha: '2026-10-01', origen: { modulo: 'x', ref: 'r' } }] });
      assert.equal(e.app.cuentaSePuedeEliminar('nueva'), true);
      assert.equal(e.app.cuentaSePuedeEliminar('usada'), false);
      assert.equal(e.app.cuentaSePuedeEliminar('conLibro'), false);
      await e.app.eliminarCuenta('usada');
      assert.ok(e.app.getCuenta('usada'), 'no se borra: pierde historial');
      await e.app.eliminarCuenta('nueva');
      assert.equal(e.app.getCuenta('nueva'), undefined);
    });
    test('una cuenta con plata de encargos guardada no se archiva', async () => {
      const e = entorno({ cuentas: [banco('a')], encargos: [{ id: 'e1', nombre: 'Tío', saldoInicial: 3000, cuentaInicial: 'cuenta:a', movimientos: [] }] });
      await e.app.archivarCuenta('a');
      assert.equal(e.app.getCuenta('a').archivada, undefined);
      assert.match(e.dialogos.at(-1).msg, /encargos/);
    });
  });

  describe('crear cuentas desde el catálogo', () => {
    test('cada preset del catálogo trae tipo, color e ícono válidos y ninguno es una cuenta fija', () => {
      const { app } = entorno();
      for (const id of ['nequi', 'nu', 'efectivo', 'bancolombia', 'otro']) {
        const ic = app.getIconoData(id);
        assert.equal(ic.id, id);
        assert.match(ic.color, /^#[0-9a-f]{6}$/i, id);
      assert.ok(['ahorros', 'deposito', 'corriente', 'efectivo'].includes(ic.producto), id + ' tiene un producto conocido');
        assert.ok(ic.svg || ic.logo, id);
      }
      const tipo = id => { const i = app.getIconoData(id); return i.subcuentas ? 'subcuentas' : i.producto; };
      assert.deepEqual([tipo('bancolombia'), tipo('nequi'), tipo('efectivo'), tipo('nu')], ['ahorros', 'deposito', 'efectivo', 'subcuentas']);
    });
    test('elegir "Bancolombia" fija nombre, color y clase de cuenta', () => {
      const { app } = entorno();
      const campos = {};
      const el = id => (campos[id] = campos[id] || { value: '', style: {}, dataset: {}, closest: () => null, textContent: '' });
      app.document.getElementById = el;
      app.document.querySelectorAll = () => [];
      app.selIconoNuevaCuenta('bancolombia');
      assert.equal(campos.nc_nombre.value, 'Bancolombia');
    });
    test('el id de la cuenta creada sale del nombre y los repetidos no chocan', async () => {
      const e = entorno();
      const campos = { nc_nombre: { value: 'Bancolombia', dataset: {} }, nc_saldo: { value: '1.000,00', closest: () => null, style: {} } };
      e.app.document.getElementById = id => campos[id] || { value: '', style: {}, dataset: {}, closest: () => null };
      e.app.document.querySelectorAll = () => [];
      e.app.closeSheet = () => {};
      e.app.selIconoNuevaCuenta('bancolombia');
      campos.nc_nombre.value = 'Bancolombia';
      await e.app.crearCuenta();
      assert.equal(e.app.cuentasTodas().length, 1);
      const c = e.app.cuentasTodas()[0];
      assert.equal(c.nombre, 'Bancolombia');
      assert.equal(c.producto, 'ahorros');
      assert.equal(c.saldo, 1000);
      assert.equal(e.guardados() >= 1, true);
      await e.app.crearCuenta();
      assert.equal(e.app.cuentasTodas().length, 1, 'mismo nombre: no se duplica');
      assert.equal(e.toasts.at(-1).tipo, 'err');
    });
  });

  describe('dos cuentas de ahorro con tasas distintas', () => {
    function dosAhorros() {
      return entorno({
        cuentas: [{ id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu', tasaEA: 9 }, { id: 'lulo', producto: 'ahorros', subcuentas: true, nombre: 'Lulo', tasaEA: 12 }],
        subcuentas: [{ id: 'k1', cuentaId: 'nu', nombre: 'Viaje', saldo: 1000000, fecha: hace(365) }, { id: 'k2', cuentaId: 'lulo', nombre: 'Moto', saldo: 1000000, fecha: hace(365) }],
      });
    }
    test('cada cajita gana con la tasa de SU cuenta', () => {
      const { app } = dosAhorros();
      const a = app.calcC(app.S.subcuentas[0]), b = app.calcC(app.S.subcuentas[1]);
      assert.equal(a.tasa, 9); assert.equal(b.tasa, 12);
      assert.ok(Math.abs(a.val - 1090000) < 1, String(a.val));
      assert.ok(Math.abs(b.val - 1120000) < 1, String(b.val));
    });
    test('cambiar la tasa de una cuenta no toca a la otra y queda en su historial', () => {
      const { app } = dosAhorros();
      assert.equal(app.ahorroAplicarTasaEscrita('lulo', '13,5'), 'cambio');
      assert.equal(app.getCuenta('lulo').tasaEA, 13.5);
      assert.equal(app.getCuenta('nu').tasaEA, 9);
      assert.equal(app.getCuenta('nu').historialTasas, undefined, 'la otra cuenta no anota nada');
      assert.equal(app.getCuenta('lulo').historialTasas.at(-1).tasa, 13.5);
      assert.equal(app.calcC(app.S.subcuentas[0]).tasa, 9);
    });
    test('el total de cada cuenta suma solo sus cajitas', () => {
      const { app } = dosAhorros();
      assert.deepEqual(plano(app.subcuentasDeCuenta('nu')).map(c => c.id), ['k1']);
      assert.deepEqual(plano(app.subcuentasDeCuenta('lulo')).map(c => c.id), ['k2']);
      assert.ok(app.ahorroTotal('lulo') > app.ahorroTotal('nu'));
      assert.ok(Math.abs(app.ahorroTotalGeneral() - (app.ahorroTotal('nu') + app.ahorroTotal('lulo'))) < 0.01);
    });
    test('una cuenta de ahorro con cajitas no se elimina ni se archiva con plata dentro', async () => {
      const e = dosAhorros();
      assert.equal(e.app.cuentaSePuedeEliminar('nu'), false);
      await e.app.archivarCuenta('nu');
      assert.equal(e.app.getCuenta('nu').archivada, undefined);
    });
    test('el chequeo rápido y los botones miran solo las cajitas de la cuenta abierta', () => {
      const { app } = dosAhorros();
      app.S.subcuentas[0].fecha = hace(3); app.S.subcuentas[1].fecha = hace(0);
      assert.deepEqual(plano(app.subcuentasChequeables('nu')).map(c => c.id), ['k1']);
      assert.deepEqual(plano(app.subcuentasChequeables('lulo')).map(c => c.id), []);
    });
    test('un cambio de tasa archivado no afecta a una cuenta archivada: sigue calculando con su tasa', async () => {
      const { app } = dosAhorros();
      app.getCuenta('lulo').archivada = true;
      assert.equal(app.calcC(app.S.subcuentas[1]).tasa, 12);
      assert.deepEqual(plano(app.cuentasAhorro({ soloActivas: true })).map(c => c.id), ['nu']);
    });
  });
});

describe('cuentas-efectivo-permanente-y-administracion', () => {
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('html-tag.js'), core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'),
    core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const entorno = (S = {}) => {
    const app = loadApp(ARCHIVOS, { permissive: true });
    Object.assign(app.S, { libro: [], movimientos: [], encargos: [], cuentas: [], subcuentas: [] }, S);
    app.toast = () => {}; app.dialogo = async () => true; app.save = () => {}; app.refresh = () => {};
    app.volverSelector = () => {}; app.renderSelectorCuentas = () => {}; app.renderDetalleCuenta = () => {};
    return app;
  };

  test('Efectivo se crea solo, una única vez, y reaparece si faltara o estuviera archivado', () => {
    const app = entorno();
    assert.equal(app.asegurarEfectivo(), true);
    assert.equal(app.S.cuentas.filter(c => c.producto === 'efectivo').length, 1);
    assert.equal(app.asegurarEfectivo(), false);
    app.S.cuentas[0].archivada = true;
    assert.equal(app.asegurarEfectivo(), true);
    assert.equal(app.S.cuentas[0].archivada, false);
  });

  test('Efectivo no se archiva ni se elimina; las demás cuentas sí', async () => {
    const app = entorno({ cuentas: [{ id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }, { id: 'cs', producto: 'ahorros', nombre: 'Caja Social', saldo: 0 }] });
    assert.equal(app.cuentaSePuedeEliminar('efectivo'), false);
    assert.notEqual(app._motivoNoArchivar(app.getCuenta('efectivo')), '');
    await app.archivarCuenta('efectivo');
    assert.equal(!!app.getCuenta('efectivo').archivada, false);
    assert.equal(app.cuentaSePuedeEliminar('cs'), true);
    assert.match(app._motivoNoArchivar(app.getCuenta('cs')), /no tiene movimientos/, 'sin movimientos no se archiva: se elimina');
    app.S.movimientos.push({ id: 'm1', tipo: 'entrada', fuente: 'cuenta:cs', monto: 5, fecha: '2026-10-01' });
    assert.equal(app._motivoNoArchivar(app.getCuenta('cs')), '');
  });

  test('Nequi nace rindiendo 0,1 % EA sobre el saldo de cierre; un banco sin tasa y una cuenta con bolsillos, no', () => {
    const app = entorno();
    const nequi = app.crearCuentaDeCatalogo('nequi');
    assert.equal(nequi.rinde.tasaEA, 0.1);
    assert.equal(nequi.rinde.pago, 'mensual');
    assert.equal(app.crearCuentaDeCatalogo('bancolombia').rinde, undefined);
    assert.equal(app.crearCuentaDeCatalogo('nu').rinde, undefined);
  });
  test('el tope de cajitas es el del banco (Occidente 5, RappiPay 50) y, sin él, el general', () => {
    const app = entorno({ cuentas: [{ id: 'oc', producto: 'ahorros', subcuentas: true, nombre: 'Occidente', maxSubcuentas: 5 }, { id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu' }] });
    assert.equal(app.limiteSubcuentas('oc'), 5);
    assert.equal(app.limiteSubcuentas('nu'), 10);
    const e = { find: f => ['rappipay', 'banco-occidente', 'lulo', 'plata', 'mercado-pago'].map(id => app.getIconoData(id)).find(f) };
    assert.equal(e.find(x => x.id === 'rappipay').maxSubcuentas, 50);
    assert.equal(e.find(x => x.id === 'banco-occidente').maxSubcuentas, 5);
    assert.ok(e.find(x => x.id === 'lulo').subcuentas && e.find(x => x.id === 'plata').subcuentas, 'Lulo y Plata traen bolsillos');
    assert.ok(!e.find(x => x.id === 'mercado-pago').subcuentas, 'Mercado Pago es solo billetera');
  });
  test('una cuenta de ahorro también se puede archivar y el detalle de ahorro tiene sus botones', async () => {
    const app = entorno({ cuentas: [{ id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu', tasaEA: 9 }], subcuentas: [{ id: 'c1', cuentaId: 'nu', nombre: 'Viajes', saldo: 0, cdts: [] }] });
    assert.equal(app._motivoNoArchivar(app.getCuenta('nu')), '');
    await app.archivarCuenta('nu');
    assert.equal(app.getCuenta('nu').archivada, true);
    const html = htmlClasico(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'));
    const i = html.indexOf('id="cuentas-detalle-nu"');
    const bloque = html.slice(i, i + 4000);
    for (const id of ['btn-editar-cuenta-ah', 'banner-archivada-ah']) assert.ok(bloque.includes('id="' + id + '"'), id);
    assert.ok(!bloque.includes('id="btn-archivar-cuenta-ah"') && !bloque.includes('id="btn-eliminar-cuenta-ah"'), 'la cabecera ya no trae archivar ni eliminar');
    for (const id of ['cfg-archivar', 'cfg-eliminar']) assert.ok(html.includes('id="' + id + '"'), id);
  });

  test('al crear no se ofrece "Efectivo" como preset (y el tipo es un solo interruptor de ahorro); Caja Social usa el rojo y el azul de la marca', () => {
    const app = entorno();
    const src = fs.readFileSync(path.join(RAIZ, 'js/modules/cuentas.js'), 'utf8');
    assert.ok(/filter\(ic=>_nuevaCuentaModoEdicion\|\|ic\.producto!=='efectivo'\)/.test(src) && !/>Efectivo<\/button>/.test(src));
    const cs = app.getIconoData('cajasocial');
    assert.equal(cs.color, '#E2222E');
    assert.equal(cs.logo, 'caja-social/cuadro');
    const svg = fs.readFileSync(path.join(RAIZ, 'recursos/logos-fuente/caja-social/isotipo.svg'), 'utf8');
    assert.ok(svg.includes('#008FD1') && svg.includes('#E2222E'));
  });

  test('todo preset se dibuja en el selector (logo o icono: nunca un recuadro vacío) y la cuenta creada guarda su logo y su emisor', () => {
    const app = entorno();
    const ids = [...fs.readFileSync(path.join(RAIZ, 'js/core/catalogo-entidades.js'), 'utf8').matchAll(/"id": "([\w-]+)"/g)].map(m => m[1]).concat(['efectivo', 'ahorro', 'otro']);
    assert.ok(ids.length >= 11);
    for (const ic of ids.map(id => app.getIconoData(id))) {
      assert.ok(ids.includes(ic.id), 'preset desconocido');
      const h = app.iconoPresetHtml(ic);
      assert.ok(h && /<svg/.test(h), ic.id + ': el selector no dibuja nada');
      if (ic.logo) assert.match(h, /img\/entidades\/_selector\.svg#[\w-]+/, ic.id + ': el selector usa el archivo único');
    }
    const nu = app.aparienciaDePreset('nu');
    assert.deepEqual(JSON.parse(JSON.stringify(nu)), { icono: 'nu', logo: 'nu/cuadro', emisor: 'nu' });
    assert.deepEqual(JSON.parse(JSON.stringify(app.aparienciaDePreset('efectivo'))), { icono: 'efectivo' });
    // Una cuenta con su propio logo se pinta sin consultar el catálogo, y pide el archivo de SU marca (no el del selector).
    const h = String(app.renderIconoCustom({ icono: 'desconocido', logo: 'lulo/cuadro', color: '#7d8a11', nombre: 'X' }, 40));
    assert.match(h, /img\/entidades\/lulo\.svg#cuadro/);
    assert.match(String(app.renderIconoCustom({ icono: 'nu', color: '#c060f0', nombre: 'Nu' }, 26, { catalogo: true })), /_selector\.svg#nu/);
  });

  test('el selector pinta todas las cuentas en una sola grilla (sin pastillas aparte)', () => {
    const src = fs.readFileSync(path.join(RAIZ, 'js/modules/cuentas.js'), 'utf8');
    assert.ok(!src.includes('cuenta-pill'));
    const app = entorno({ cuentas: [{ id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }] });
    assert.equal(app._descriptorCuenta('cuenta:efectivo').estilo, 'tarjeta');
  });
  test('Inicio: una fila por cuenta, con tope de 4; si solo sobra una se muestran todas', () => {
    const casos = [[1, 1, 0], [4, 4, 0], [5, 5, 0], [6, 4, 2], [9, 4, 5]]; // [cuentas, filas, escondidas]
    for (const [n, filas, resto] of casos) {
      const app = entorno();
      app.S.cuentas = Array.from({ length: n }, (_, i) => ({ id: 'b' + i, producto: 'ahorros', nombre: 'B' + i, saldo: 0, color: '#112233' }));
      const el = { innerHTML: '' };
      app.document.getElementById = () => el;
      app.renderCuentasInicio();
      const html = String(el.innerHTML);
      assert.equal([...html.matchAll(/class="inicio-cuenta"/g)].length, filas, n + ' cuentas');
      assert.equal(html.includes('Ver ' + resto + ' cuentas más'), resto > 0, n + ' cuentas: botón de las demás');
    }
  });
  test('el interruptor de bolsillos aparece en toda cuenta menos Efectivo (el preset solo marca el valor por defecto) y se oculta al editar', () => {
    const app = entorno();
    const bloque = { style: { display: '' } };
    app.document.getElementById = id => (id === 'nc-tipos' ? { closest: () => bloque, style: {} } : { value: '', style: {}, dataset: {}, closest: () => null, textContent: '' });
    app.document.querySelectorAll = () => [];
    const visible = id => { app.selIconoNuevaCuenta(id); return bloque.style.display === ''; };
    assert.equal(visible('otro'), true);
    assert.equal(visible('cajasocial'), true);
    assert.equal(visible('nu'), true);
    assert.equal(visible('nequi'), true);
    assert.equal(visible('efectivo'), false);
  });
});

describe('cuentas-colores-legibles', () => {
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const core = f => path.join(__dirname, '..', 'js', 'core', f);
  const app = loadApp([core('html-tag.js'), core('core-state.js')], { permissive: true });
  const contraste = hex => (app._luminancia(hex) + 0.05) / (app._luminancia('#181818') + 0.05);

  test('colores de marca muy oscuros se aclaran para verse sobre el fondo oscuro de la app', () => {
    for (const oscuro of ['#000000', '#004580', '#1f2a44', '#0a0a0a']) assert.ok(contraste(app.colorLegible(oscuro)) >= 3.4, oscuro);
  });
  test('los colores ya claros no cambian, y un color inválido cae a gris', () => {
    for (const claro of ['#FDDA24', '#c060f0', '#ff4da6', '#E2222E', '#f0b840', '#60f0b0']) assert.equal(app.colorLegible(claro), claro);
    assert.equal(app.colorLegible('rojo'), '#888880');
  });
  test('el color pintado de la cuenta sale de colorCuenta (el guardado no se toca)', () => {
    const c = { id: 'b', color: '#000000' };
    assert.notEqual(app.colorCuenta(c), '#000000');
    assert.equal(c.color, '#000000');
  });
  test('las archivadas no se ven en el selector (solo un botón con la cantidad); su pantalla aparte las lista como tarjetas abribles', () => {
    const app = loadApp([core('html-tag.js'), core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), (f => path.join(__dirname, '..', 'js', 'modules', f))('subcuentas.js'), (f => path.join(__dirname, '..', 'js', 'modules', f))('cuentas.js')], { permissive: true });
    Object.assign(app.S, { libro: [], movimientos: [{ id: 'm', tipo: 'entrada', fuente: 'cuenta:b', monto: 5, fecha: '2026-10-01' }], encargos: [], subcuentas: [],
      cuentas: [{ id: 'a', producto: 'ahorros', nombre: 'A', saldo: 0 }, { id: 'b', producto: 'ahorros', nombre: 'B', saldo: 0, archivada: true }] });
    const sel = { innerHTML: '' }, lista = { innerHTML: '' };
    app.document.getElementById = id => (id === 'selector-cuentas-lista' ? sel : id === 'archivadas-lista' ? lista : { style: {}, setAttribute() {}, querySelector: () => null });
    app.renderSelectorCuentas();
    const out = String(sel.innerHTML);
    assert.ok(out.includes('Cuentas archivadas (1)'), 'botón con la cantidad');
    assert.ok(!out.includes('data-fuente="cuenta:b"'), 'la archivada no se pinta en el selector');
    assert.ok(out.includes('data-fuente="cuenta:a"'));
    app.renderArchivadas();
    assert.ok(/cuenta-card cuenta-card-archivada" data-fuente="cuenta:b"/.test(String(lista.innerHTML)), 'la archivada es una tarjeta con data-fuente');
    assert.equal(app.cuentaSePuedeEliminar('a'), true);
  });
  test('la fórmula del hero solo nombra lo que existe, y con solo Efectivo se ofrece agregar otra cuenta', () => {
    const app = loadApp([core('html-tag.js'), core('core-state.js')], { permissive: true });
    assert.equal(app.patrimonioFormulaTexto({ cdts: 0, meDeben: 0 }), 'Efectivo');
    app.S.cuentas = [{ id: 'b', producto: 'ahorros', nombre: 'Mi banco', saldo: 0 }];
    assert.equal(app.patrimonioFormulaTexto({ cdts: 0, meDeben: 0 }), 'Cuentas');
    assert.equal(app.patrimonioFormulaTexto({ cdts: 5, meDeben: 0 }), 'Cuentas + CDTs');
    assert.equal(app.patrimonioFormulaTexto({ cdts: 5, meDeben: 9, yoDebo: 1 }), 'Cuentas + CDTs + Prestado − Yo debo');
    app.S.cuentas = [{ id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 }];
    const el = { innerHTML: '' };
    app.document.getElementById = () => el;
    app.renderCuentasInicio();
    assert.ok(String(el.innerHTML).includes('Efectivo') && String(el.innerHTML).includes('Agregar cuenta'));
    app.S.cuentas.push({ id: 'b', producto: 'ahorros', nombre: 'Mi banco', saldo: 0 });
    app.renderCuentasInicio();
    assert.ok(!String(el.innerHTML).includes('Agregar cuenta'), 'con otra cuenta ya no se ofrece');
  });
  test('una cuenta mencionada en cualquier registro (p. ej. plata comprometida) no se puede eliminar aunque nunca haya movido plata', () => {
    const m = f => path.join(__dirname, '..', 'js', 'modules', f);
    const app = loadApp([core('html-tag.js'), core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'), core('cuenta-efectos.js'), m('subcuentas.js'), m('cuentas.js')], { permissive: true });
    Object.assign(app.S, { libro: [], movimientos: [], encargos: [], subcuentas: [], cuentas: [{ id: 'cs', producto: 'ahorros', nombre: 'Caja Social', saldo: 0 }] });
    assert.equal(app.cuentaSePuedeEliminar('cs'), true);
    app.S.plataComprometida = [{ id: 'p1', cuentaDestino: 'cuenta:cs', monto: 5 }];
    assert.equal(app.cuentaSePuedeEliminar('cs'), false);
  });
});

describe('plata-reglas-unicas', () => {
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const core = f => path.join(__dirname, '..', 'js', 'core', f);
  const nuevo = () => {
    const app = loadApp([core('html-tag.js'), core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('gmf.js'), core('calc-helpers.js')], { permissive: true });
    Object.assign(app.S, { libro: [], movimientos: [], transferencias: [], encargos: [], tarjetasCredito: [],
      cuentas: [{ id: 'a', producto: 'ahorros', nombre: 'A', saldo: 0 }, { id: 'b', producto: 'ahorros', nombre: 'B', saldo: 0 },
        { id: 'old', producto: 'ahorros', nombre: 'Vieja', saldo: 0, archivada: true }, { id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu', tasaEA: 9 }],
      subcuentas: [{ id: 'c1', cuentaId: 'nu', nombre: 'Viaje', saldo: 0, cdts: [] }] });
    app.sumarFuente('cuenta:a', 10000);
    return app;
  };
  const sumaLibro = app => app.S.libro.reduce((t, l) => t + l.monto, 0);

  test('validarSalida compara en centavos con un solo mensaje (en texto plano)', () => {
    const app = nuevo();
    assert.equal(app.Plata.validarSalida('cuenta:a', 10000).ok, true);
    const r = app.Plata.validarSalida('cuenta:a', 10000.01);
    assert.equal(r.ok, false);
    assert.match(r.motivo, /^Saldo insuficiente en A. Disponible: \$10\.000$/);
    assert.equal(app.Plata.validarSalida('cuenta:a', 0).ok, false);
    assert.equal(app.Plata.validarSalida('ganancia', 5).ok, true, 'la ganancia futura es virtual');
    app.S.cuentas[0].nombre = '<b>x</b>';
    assert.ok(app.Plata.validarSalida('cuenta:a', 99999).motivo.includes('<b>x</b>'), 'texto plano: no se escapa aquí');
  });

  test('validarSalidas SUMA por fuente: dos filas que alcanzan solas pero no juntas se rechazan', () => {
    const app = nuevo();
    assert.equal(app.Plata.validarSalidas([{ fuente: 'cuenta:a', monto: 6000 }, { fuente: 'cuenta:a', monto: 4000 }]).ok, true);
    const r = app.Plata.validarSalidas([{ fuente: 'cuenta:a', monto: 6000 }, { fuente: 'cuenta:a', monto: 4000.01 }]);
    assert.equal(r.ok, false);
    assert.equal(r.fuente, 'cuenta:a');
    assert.match(r.motivo, /^Saldo insuficiente en A\. Disponible: \$10\.000$/);
    assert.equal(app.Plata.validarSalidas([{ fuente: 'cuenta:a', monto: 6000 }, { fuente: 'cuenta:b', monto: 1 }]).ok, false, 'B está en 0');
    assert.equal(app.Plata.validarSalidas([]).ok, true);
    assert.equal(app.Plata.validarSalidas([{ fuente: '', monto: 5 }, { fuente: 'ganancia', monto: 5 }]).ok, true);
  });

  test('resumenSalida da el texto vivo con la misma regla que al confirmar', () => {
    const app = nuevo();
    const ok = app.Plata.resumenSalida('cuenta:a', 500);
    assert.deepEqual({ ...ok }, { texto: 'Saldo disponible: $10.000', ok: true });
    assert.equal(app.Plata.resumenSalida('cuenta:a', 10001).ok, false);
    assert.equal(app.Plata.resumenSalida('', 5).texto, '');
  });

  test('no queda ningún validador de saldo paralelo (validarSalidaFuente) en la app', () => {
    const fs = require('node:fs');
    const dir = path.join(__dirname, '..', 'js');
    const hallados = [];
    const rec = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) return rec(f);
      if (e.name.endsWith('.js') && fs.readFileSync(f, 'utf8').includes('validarSalidaFuente')) hallados.push(f);
    });
    rec(dir);
    assert.deepEqual(hallados, []);
  });

  test('transferir mueve los dos lados juntos y el libro sigue sumando lo mismo', () => {
    const app = nuevo();
    const antes = sumaLibro(app);
    assert.deepEqual({ ...app.Plata.transferir('cuenta:a', 'cuenta:b', 4000) }, { ok: true });
    assert.equal(app.getSaldoFuente('cuenta:a'), 6000);
    assert.equal(app.getSaldoFuente('cuenta:b'), 4000);
    assert.equal(sumaLibro(app), antes);
    assert.equal(app.Libro.verificar().ok, true);
  });

  const hace = dias => { const d = new Date(); d.setDate(d.getDate() - dias); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const vale = (real, esperado) => assert.ok(Math.abs(real - esperado) < 0.011, real + ' ≠ ' + esperado);

  test('disponible apagado: no se ofrece ni recibe transferencias', () => {
    const app = nuevo();
    assert.equal(app.getFuentes().some(f => f.val === 'cuenta:nu'), false);
    assert.equal(app.Plata.transferir('cuenta:a', 'cuenta:nu', 100).ok, false);
  });

  test('disponible: mover plata de ida y vuelta conserva el total, y como origen solo vale el disponible (no las cajitas)', () => {
    const app = nuevo(), nu = () => app.S.cuentas.find(c => c.id === 'nu');
    app.configurarDisponible('nu', { usar: true });
    app.sumarFuente('subcuenta:c1', 5000);
    assert.equal(app.Plata.transferir('cuenta:a', 'cuenta:nu', 1000).ok, true);
    vale(nu().saldo, 1000);
    vale(app.ahorroTotal('nu'), 6000);
    assert.equal(app.Plata.validarSalida('cuenta:nu', 1001).ok, false, 'las cajitas no cuentan como disponible');
    assert.equal(app.configurarDisponible('nu', { usar: false }), false, 'con plata adentro no se oculta');
    assert.equal(app.Plata.transferir('cuenta:nu', 'cuenta:a', 1000).ok, true);
    vale(nu().saldo, 0);
    assert.equal(app.configurarDisponible('nu', { usar: false }), true);
  });

  test('disponible: rinde con su propia tasa, se sella al mover y suma en los rendimientos del mes', () => {
    const app = nuevo(), nu = () => app.S.cuentas.find(c => c.id === 'nu');
    app.configurarDisponible('nu', { usar: true, tasa: 10 });
    app.sumarFuente('cuenta:nu', 1000000);
    nu().fechaDisponible = hace(365);
    vale(app.ahorroTotal('nu'), 1100000);
    app.descontarFuente('cuenta:nu', 100000);
    vale(nu().saldo, 1000000);
    const sellado = Object.values(nu().rendimientos).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sellado - 100000) < 1, 'rendimientos anotados: ' + sellado);
    app.configurarDisponible('nu', { tasa: 0 });
    nu().fechaDisponible = hace(30);
    vale(app.ahorroTotal('nu'), 1000000);
  });

  test('rendimiento mensual: saldo de cierre de cada día, se paga al terminar el mes y una sola vez', () => {
    const app = nuevo(), a = () => app.S.cuentas.find(c => c.id === 'a');
    const base = a().saldo;
    app.configurarRendimiento('a', { tasa: 10, pago: 'mensual' }, '2030-01-01');
    app.Libro.registrar('cuenta:a', 1000000, { fecha: '2030-01-17', origen: { modulo: 'prueba' } });
    assert.equal(app.liquidarRendimientos('2030-01-31'), 0, 'mes sin terminar');
    const dia = Math.pow(1.1, 1 / 365) - 1;
    vale(app.liquidarRendimientos('2030-02-01'), Math.floor((base * 31 + 1000000 * 15) * dia * 100) / 100);
    assert.equal(app.liquidarRendimientos('2030-02-01'), 0);
    assert.equal(app.S.libro.filter(l => l.tipo === 'rendimiento' && l.fecha === '2030-01-31').length, 1);
  });

  test('rendimiento: dos dispositivos que liquidan lo mismo no pagan doble al unir sus datos', async () => {
    const fuente = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/core/fusion.js'), 'utf8').replace(/^import .*$/gm, '');
    const { fusionarEstados } = await import('data:text/javascript,' + encodeURIComponent(fuente));
    const A = nuevo(), B = nuevo();
    for (const app of [A, B]) app.configurarRendimiento('a', { tasa: 10, pago: 'mensual' }, '2030-01-01');
    const base = JSON.parse(JSON.stringify({ libro: A.S.libro }));
    const pagoA = A.liquidarRendimientos('2030-02-01'), pagoB = B.liquidarRendimientos('2030-02-01');
    assert.ok(pagoA > 0); vale(pagoA, pagoB);
    const unido = fusionarEstados(base, { libro: A.S.libro }, { libro: B.S.libro }).libro.filter(l => l.tipo === 'rendimiento');
    assert.equal(unido.length, 1);
    vale(unido[0].monto, pagoA);
  });

  test('rendimiento diario: un abono por día, y volver a liquidar no repite', () => {
    const app = nuevo();
    app.configurarRendimiento('a', { tasa: 10, pago: 'diario' }, '2030-01-01');
    app.liquidarRendimientos('2030-01-04');
    assert.equal(app.S.libro.filter(l => l.tipo === 'rendimiento').length, 3);
    assert.equal(app.liquidarRendimientos('2030-01-04'), 0);
  });

  test('4x1000: apagado no cobra; encendido cobra al pasar a OTRA entidad, no a la misma', () => {
    const app = nuevo(), a = () => app.S.cuentas.find(c => c.id === 'a');
    app.sumarFuente('cuenta:a', 1000000);
    const antes = a().saldo;
    assert.equal(app.Plata.transferir('cuenta:a', 'cuenta:b', 100000).gmf, undefined);
    app.S.gmf.activo = true;
    const r = app.Plata.transferir('cuenta:a', 'cuenta:b', 100000, { origenLibro: { modulo: 'prueba', ref: 'p1' } });
    assert.equal(r.ok, true);
    vale(r.gmf.cobro, 400);
    vale(a().saldo, antes - 100000 - 100000 - 400);
    assert.equal(app.Plata.validarSalida('cuenta:a', a().saldo + 1).ok, false);
  });

  test('4x1000: exenta consume el tope del mes; sin plata para monto + cobro no se transfiere', () => {
    const app = nuevo(), a = () => app.S.cuentas.find(c => c.id === 'a');
    Object.assign(app.S.gmf, { activo: true, cuentaMarcada: 'a' });
    app.sumarFuente('cuenta:a', 30000000);
    const r = app.Plata.transferir('cuenta:a', 'cuenta:b', 500000);
    assert.equal(r.gmf.cobro, 0, 'dentro del tope: sin cobro');
    assert.ok(app.S.libro.some(l => l.gmf && l.gmf.exento === 500000));
    const todo = a().saldo;
    assert.equal(app.Plata.transferir('cuenta:a', 'cuenta:b', todo).ok, false, 'todo el saldo no deja plata para el cobro');
    const r2 = app.Plata.transferir('cuenta:a', 'cuenta:b', todo - 50000);
    assert.equal(r2.ok, true);
    assert.ok(r2.gmf.cobro > 0 && r2.gmf.cobro < 50000, 'cobra solo sobre lo que pasa del tope');
  });

  test('4x1000: deshacer la transferencia devuelve el cobro y libera lo exento, sin cobrar otra vez', () => {
    const app = nuevo(), a = () => app.S.cuentas.find(c => c.id === 'a');
    Object.assign(app.S.gmf, { activo: true, cuentaMarcada: 'a' });
    app.sumarFuente('cuenta:a', 30000000);
    const antes = a().saldo, tope = 19485550; // 350 UVT con el último valor conocido (2027)
    const r = app.Plata.transferir('cuenta:a', 'cuenta:b', 20000000, { origenLibro: { modulo: 'prueba', ref: 'x' }, fecha: '2030-03-10' });
    vale(r.gmf.cobro, (20000000 - tope) * 0.004);
    const rev = app.Plata.transferir('cuenta:b', 'cuenta:a', 20000000, { sinSaldo: true, sinGmf: true, fecha: '2030-03-10' });
    assert.equal(rev.gmf, undefined, 'revertir no cobra');
    app.Plata.devolverGmf(r.gmf, 'cuenta:a', { modulo: 'prueba', ref: 'x', rev: true });
    vale(a().saldo, antes);
    const usado = app.S.libro.filter(l => l.gmf && String(l.fecha).startsWith('2030-03')).reduce((x, l) => x + l.gmf.exento, 0);
    vale(usado, 0);
  });

  test('4x1000: vistaGmf avisa el cobro antes de confirmar, y es null si está apagado o no hay monto', () => {
    const app = nuevo();
    assert.equal(app.Plata.vistaGmf('cuenta:a', 'cuenta:b', 100000), null);
    app.S.gmf.activo = true;
    assert.equal(app.Plata.vistaGmf('cuenta:a', 'cuenta:b', 0), null);
    vale(app.Plata.vistaGmf('cuenta:a', 'cuenta:b', 100000).cobro, 400);
    assert.equal(app.S.libro.filter(l => l.gmf).length, 0, 'solo mira: no anota nada');
  });

  test('rendimiento: cambiar la tasa a mitad de mes no es retroactivo; efectivo no rinde', () => {
    const app = nuevo(), base = app.S.cuentas.find(c => c.id === 'a').saldo;
    app.configurarRendimiento('a', { tasa: 10 }, '2030-01-01');
    app.configurarRendimiento('a', { tasa: 0 }, '2030-01-11');
    vale(app.liquidarRendimientos('2030-02-01'), Math.floor(base * 10 * (Math.pow(1.1, 1 / 365) - 1) * 100) / 100);
    assert.equal(app.configurarRendimiento('efectivo', { tasa: 10 }), false);
  });

  test('transferir NO toca nada si un lado no puede operar (antes quedaba a medias)', () => {
    const app = nuevo();
    const snap = () => JSON.stringify([app.S.cuentas, app.S.libro]);
    const antes = snap();
    for (const [o, d] of [['cuenta:a', 'cuenta:fantasma'], ['cuenta:a', 'cuenta:old'], ['cuenta:a', 'cuenta:a']]) {
      const r = app.Plata.transferir(o, d, 100);
      assert.equal(r.ok, false, o + ' → ' + d);
      assert.equal(snap(), antes, 'sin cambios: ' + d);
    }
    assert.equal(app.Plata.transferir('cuenta:a', 'cuenta:b', 999999).ok, false, 'sin saldo');
    assert.equal(snap(), antes);
  });

  test('revertir sí puede pasar por una cuenta archivada y sin exigir saldo', () => {
    const app = nuevo();
    const r = app.Plata.transferir('cuenta:b', 'cuenta:old', 50, { sinSaldo: true, permitirArchivada: true });
    assert.equal(r.ok, true);
    assert.equal(app.getSaldoFuente('cuenta:old'), 50);
  });

  test('las cajitas de una cuenta de ahorro también se pueden mover entre sí y con cuentas', () => {
    const app = nuevo();
    assert.equal(app.Plata.transferir('cuenta:a', 'subcuenta:c1', 3000).ok, true);
    assert.equal(app.getSaldoFuente('subcuenta:c1'), 3000);
    assert.equal(app.Plata.transferir('subcuenta:c1', 'cuenta:b', 1000).ok, true);
    assert.equal(app.Libro.verificar().ok, true);
  });

  test('descontar/sumar avisan con false cuando la fuente no existe en vez de callar', () => {
    const app = nuevo();
    assert.equal(app.sumarFuente('cuenta:fantasma', 10), false);
    assert.equal(app.descontarFuente('subcuenta:zzz', 10), false);
    assert.equal(app.sumarFuente('cuenta:a', 10), true);
  });
});

describe('cuentas-orden-personalizable', () => {
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('html-tag.js'), core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'),
    core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const ef = { id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', saldo: 0 };
  const nq = { id: 'nequi', producto: 'deposito', nombre: 'Nequi', saldo: 0 };
  const cs = { id: 'cs', producto: 'ahorros', nombre: 'Caja Social', saldo: 0 };
  const entorno = cuentas => {
    const app = loadApp(ARCHIVOS, { permissive: true });
    Object.assign(app.S, { libro: [], movimientos: [], encargos: [], subcuentas: [], cuentas: cuentas.map(c => ({ ...c })) });
    app.save = () => { app._guardados = (app._guardados || 0) + 1; };
    return app;
  };
  const ids = app => app.cuentasActivas().map(c => c.id);

  test('Efectivo puede dejar de ser la primera: se mueve al final paso a paso', () => {
    const app = entorno([ef, nq, cs]);
    assert.equal(app.moverCuenta('efectivo', 1), true);
    assert.deepEqual(ids(app), ['nequi', 'efectivo', 'cs']);
    assert.equal(app.moverCuenta('efectivo', 1), true);
    assert.deepEqual(ids(app), ['nequi', 'cs', 'efectivo']);
    assert.equal(app._guardados, 2, 'cada movimiento se guarda');
  });

  test('en los extremos no hace nada ni guarda; un id desconocido tampoco', () => {
    const app = entorno([ef, nq, cs]);
    assert.equal(app.moverCuenta('efectivo', -1), false);
    assert.equal(app.moverCuenta('cs', 1), false);
    assert.equal(app.moverCuenta('fantasma', 1), false);
    assert.deepEqual(ids(app), ['efectivo', 'nequi', 'cs']);
    assert.equal(app._guardados || 0, 0);
  });

  test('las archivadas se saltan y conservan su sitio en el arreglo', () => {
    const app = entorno([ef, { ...nq, archivada: true }, cs]);
    assert.equal(app.moverCuenta('efectivo', 1), true);
    assert.deepEqual(ids(app), ['cs', 'efectivo']);
    assert.deepEqual(app.S.cuentas.map(c => c.id), ['cs', 'nequi', 'efectivo'], 'nequi (archivada) queda en medio');
  });

  test('el orden elegido sobrevive a asegurarEfectivo y a las cuentas nuevas se añaden al final', () => {
    const app = entorno([nq, cs, ef]);
    assert.equal(app.asegurarEfectivo(), false);
    assert.deepEqual(ids(app), ['nequi', 'cs', 'efectivo']);
    app.S.cuentas.push({ id: 'nueva', producto: 'ahorros', nombre: 'Nueva', saldo: 0 });
    assert.deepEqual(ids(app), ['nequi', 'cs', 'efectivo', 'nueva']);
  });

  test('mover cuentas no toca saldos ni el libro', () => {
    const app = entorno([{ ...ef, saldo: 5000 }, nq, cs]);
    app.S.libro = [{ cuenta: 'cuenta:efectivo', monto: 5000 }];
    app.moverCuenta('efectivo', 1);
    assert.equal(app.S.cuentas.find(c => c.id === 'efectivo').saldo, 5000);
    assert.equal(app.S.libro.length, 1);
  });

  test('la interfaz está cableada: botón Ordenar, acciones registradas y estilos', () => {
    const html = htmlClasico(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'));
    assert.ok(html.includes('id="btn-ordenar-cuentas"') && html.includes('data-action="cuentas:alternarOrdenCuentas"'));
    const js = fs.readFileSync(modulo('cuentas.js'), 'utf8');
    assert.match(js, /alternarOrdenCuentas,/);
    assert.match(js, /Reordenable\.activar\(_selectorCuentasLista/, 'el arrastre se activa sobre el selector');
    assert.ok(html.includes('src="js/core/reordenable.js"'), 'el núcleo del arrastre se carga');
    const css = fs.readFileSync(path.join(RAIZ, 'css', 'styles.css'), 'utf8');
    for (const c of ['sec-fila', 'btn-ordenar-cuentas', 'cuentas-ord-ayuda', 'cuenta-card-ord', 'cuenta-ord-grip', 'reord-activo', 'reord-mueve', 'reord-arrastrando', 'reord-encaja']) assert.ok(css.includes('.' + c), c);
  });

  test('ordenarCuentas aplica un orden completo: las archivadas no se mueven, ids raros se ignoran, lo que falta queda al final', () => {
    const app = entorno([ef, { ...nq, archivada: true }, cs, { id: 'nu', producto: 'ahorros', subcuentas: true, nombre: 'Nu' }]);
    assert.equal(app.ordenarCuentas(['nu', 'cs', 'efectivo']), true);
    assert.deepEqual(app.S.cuentas.map(c => c.id), ['nu', 'nequi', 'cs', 'efectivo'], 'nequi (archivada) sigue en su sitio');
    assert.equal(app.ordenarCuentas(['nu', 'cs', 'efectivo']), false, 'mismo orden: no hay cambio ni guardado');
    assert.equal(app.ordenarCuentas(['fantasma', 'efectivo', 'efectivo']), true);
    assert.deepEqual(ids(app), ['efectivo', 'nu', 'cs'], 'repetidos ignorados; nu y cs (omitidas) conservan su orden relativo');
    assert.equal(app._guardados, 2);
  });
});

require('node:test')('emisor: Daviplata y Davivienda son la misma entidad legal (cuenta para el 4x1000)', () => {
  const fuente = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/core/catalogo-entidades.js'), 'utf8');
  require('node:assert/strict').equal((fuente.match(/"emisor": "davivienda"/g) || []).length, 2);
});


require('node:test')('logos: cada marca es un archivo con símbolos, el catálogo coincide y todo preset con logo apunta a un símbolo que existe', () => {
  const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
  const dir = path.join(__dirname, '../img/entidades');
  const catalogo = JSON.parse(fs.readFileSync(path.join(dir, 'catalogo.json'), 'utf8'));
  const archivos = fs.readdirSync(dir).filter(f => f.endsWith('.svg') && !f.startsWith('_')).map(f => f.slice(0, -4)).sort(); // `_selector.svg` no es una marca
  assert.deepEqual(Object.keys(catalogo).sort(), archivos, 'cada marca del catálogo tiene su archivo y al revés');
  for (const [marca, datos] of Object.entries(catalogo)) {
    const svg = fs.readFileSync(path.join(dir, marca + '.svg'), 'utf8');
    assert.ok(Buffer.byteLength(svg) <= 16 * 1024, marca + ' pesa más de 16 KB');
    assert.ok(!/<(image|script|style|foreignObject)\b/i.test(svg), marca + ': solo formas vectoriales');
    const ids = [...svg.matchAll(/<symbol id="([\w-]+)"/g)].map(m => m[1]);
    assert.deepEqual(ids, datos.simbolos, marca + ': los símbolos del archivo y del catálogo coinciden');
    assert.ok(ids.includes('cuadro'), marca + ': falta el símbolo `cuadro` (el logo con su fondo, el predeterminado)');
    ['nombre', 'color', 'producto', 'emisor'].forEach(c => assert.ok(datos[c], marca + ' sin ' + c));
  }
  const fuente = fs.readFileSync(path.join(__dirname, '../js/core/catalogo-entidades.js'), 'utf8');
  for (const [, marca, simbolo] of fuente.matchAll(/"logo": "([\w-]+)\/([\w-]+)"/g))
    assert.ok(catalogo[marca] && catalogo[marca].simbolos.includes(simbolo), `preset con logo ${marca}/${simbolo} sin símbolo`);
});

/* ═══ Apariencia de la cuenta: logo (con fondo o solo símbolo) · icono de la biblioteca · iniciales ═══ */
describe('apariencia de la cuenta', () => {
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const { loadApp } = require('./support/load-app');
  const RAIZ = path.join(__dirname, '..');
  const core = f => path.join(RAIZ, 'js', 'core', f);
  const modulo = f => path.join(RAIZ, 'js', 'modules', f);
  const ARCHIVOS = [core('html-tag.js'), core('core-state.js'), core('periodo.js'), core('rendimiento.js'), core('calc-helpers.js'), core('fuentes-filtro.js'),
    core('cuenta-efectos.js'), modulo('subcuentas.js'), modulo('cuentas.js')];
  const entorno = () => {
    const app = loadApp(ARCHIVOS, { permissive: true });
    Object.assign(app.S, { libro: [], movimientos: [], encargos: [], cuentas: [], subcuentas: [] });
    app.toast = () => {}; app.dialogo = async () => true; app.save = () => {}; app.refresh = () => {};
    app.volverSelector = () => {}; app.renderSelectorCuentas = () => {}; app.renderDetalleCuenta = () => {};
    return { app };
  };
  const crear = async (cfg) => {
    const e = entorno();
    const campos = { nc_nombre: { value: cfg.nombre, dataset: {} }, nc_saldo: { value: '0,00', closest: () => null, style: {} } };
    e.app.document.getElementById = id => campos[id] || { value: '', style: {}, dataset: {}, closest: () => null, innerHTML: '' };
    e.app.document.querySelectorAll = () => [];
    e.app.closeSheet = () => {};
    e.app.selIconoNuevaCuenta(cfg.preset);
    campos.nc_nombre.value = cfg.nombre;
    cfg.antes && cfg.antes(e.app, campos);
    await e.app.crearCuenta();
    return { e, cuenta: JSON.parse(JSON.stringify(e.app.cuentasTodas().find(c => c.nombre === cfg.nombre))) };
  };
  test('por defecto una marca se guarda con su logo con fondo (cuadro) y su emisor', async () => {
    const { cuenta } = await crear({ preset: 'nu', nombre: 'Nu mía' });
    assert.equal(cuenta.logo, 'nu/cuadro'); assert.equal(cuenta.emisor, 'nu'); assert.equal(cuenta.glifo, undefined);
  });
  test('«Solo símbolo» guarda el isotipo', async () => {
    const { cuenta } = await crear({ preset: 'nu', nombre: 'Nu símbolo', antes: app => app.selVarianteNuevaCuenta('isotipo') });
    assert.equal(cuenta.logo, 'nu/isotipo');
  });
  test('un icono de la biblioteca reemplaza al logo pero la cuenta sigue siendo del mismo banco', async () => {
    const { cuenta } = await crear({ preset: 'nu', nombre: 'Nu casa', antes: app => app.selGlifoNuevaCuenta('casa') });
    assert.equal(cuenta.glifo, 'casa'); assert.equal(cuenta.logo, undefined); assert.equal(cuenta.emisor, 'nu');
    const h = String(entorno().app.renderIconoCustom(cuenta, 40));
    assert.match(h, /img\/iconos\.svg#casa/); assert.doesNotMatch(h, /entidades/);
  });
  test('un icono inexistente se ignora', async () => {
    const { cuenta } = await crear({ preset: 'otro', nombre: 'Sin icono', antes: app => app.selGlifoNuevaCuenta('no-existe') });
    assert.equal(cuenta.glifo, undefined);
  });
  test('iniciales: las que escribe la persona, o las del nombre si las deja vacías; nunca el logo del preset', async () => {
    const a = await crear({ preset: 'nu', nombre: 'Nu viajes', antes: app => app.selModoApariencia('iniciales') });
    assert.equal(a.cuenta.iniciales, 'NV'); assert.equal(a.cuenta.logo, undefined);
    const h = String(entorno().app.renderIconoCustom(a.cuenta, 40));
    assert.match(h, /NV/); assert.doesNotMatch(h, /entidades/);
  });
  test('el panel dibuja las tres pestañas y el contenido de cada una', () => {
    const app = entorno().app; const campos = {};
    app.document.getElementById = id => (campos[id] = campos[id] || { value: '', style: {}, dataset: {}, closest: () => null, innerHTML: '' });
    app.document.querySelectorAll = () => [];
    app.selIconoNuevaCuenta('nu');
    app.renderIconGrid();
    let h = String(campos['nc-icon-grid'].innerHTML);
    for (const t of ['Logos', 'Iconos', 'Iniciales']) assert.match(h, new RegExp('>' + t + '<'));
    assert.match(h, /Con fondo/); assert.match(h, /Solo símbolo/); assert.match(h, /_selector\.svg#nu/);
    app.selModoApariencia('icono'); h = String(campos['nc-icon-grid'].innerHTML);
    assert.match(h, /data-glifo="casa"/); assert.match(h, /img\/iconos\.svg#casa/);
    app.selModoApariencia('iniciales'); h = String(campos['nc-icon-grid'].innerHTML);
    assert.match(h, /id="nc_iniciales"/);
  });
  test('la biblioteca: cada icono del catálogo existe en el sprite, con id estable y sin contenido activo', () => {
    const sprite = fs.readFileSync(path.join(RAIZ, 'img/iconos.svg'), 'utf8');
    const ids = [...fs.readFileSync(path.join(RAIZ, 'js/core/catalogo-iconos.js'), 'utf8').matchAll(/"id": "([\w-]+)"/g)].map(m => m[1]);
    assert.ok(ids.length >= 30);
    assert.equal(new Set(ids).size, ids.length, 'ids repetidos');
    for (const id of ids) assert.ok(sprite.includes(`<symbol id="${id}"`), id + ': falta en img/iconos.svg');
    assert.doesNotMatch(sprite, /<script|<image|<style|onload|href="http/i);
    assert.ok(Buffer.byteLength(sprite) < 24 * 1024, 'la sprite de iconos pesa más de 24 KB');
  });
});
