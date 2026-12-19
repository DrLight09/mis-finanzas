// scripts/pruebas-saldos.js (npm run saldos) — invariante: un saldo de deuda o de encargo NUNCA queda negativo.
// Se prueba en un Chromium real porque las validaciones (_planMovimiento…) leen el formulario. Cada caso intenta la operación que antes dejaba
// el saldo en negativo (y, en «Me deben», inflaba el patrimonio) y comprueba que se rechaza SIN tocar nada, y que la operación legítima sigue funcionando.
// También: los botones se atenúan con saldo $0 y la importación de JSON rechaza archivos con saldos negativos.
// Sale con código 1 si algo falla.
'use strict';
const { abrir } = require('./lib/navegador.js');

(async () => {
  const h = await abrir('2026-11-30');
  const fallos = [];
  try {
    const r = await h.page.evaluate(async () => {
      for (const g of Object.keys(Loader.GROUPS)) { try { await Loader.ensure(g); } catch (e) { /* grupo no cargable en la prueba */ } }
      const o = {};
      const nuevaPersona = n => Personas.crear({ nombre: n }).persona.id;
      const aceptar = () => setTimeout(() => _closeDialog(true), 30);
      const preparar = () => {
        S.cuentas = [{ id: 'nequi', producto:'deposito', nombre: 'Nequi', saldo: 200000 }];
        S.libro.push({ id: 'l' + Math.random(), fecha: '2026-11-01', cuenta: 'cuenta:nequi', monto: 200000, tipo: 'apertura', origen: { modulo: 'prueba' } });
        S.deudores = []; S.encargos = [];
      };
      // ── Me deben: abonar de más ──
      preparar();
      const pid = nuevaPersona('Ana');
      S.deudores = [{ id: 'd1', personaId: pid, movimientos: [{ id: 'm0', tipo: 'prestamo', monto: 100000, fecha: '2026-11-01', fuente: 'cuenta:nequi', grupoId: 'g0' }], grupos: [{ id: 'g0', nombre: 'Préstamo', fechaInicio: '2026-11-01', estado: 'abierto' }] }];
      abrirDeudor('d1'); _abrirSheetAbono();
      const abonar = monto => { document.getElementById('mov_monto').value = monto; document.getElementById('mov_destino').value = 'cuenta:nequi'; return _planMovimiento(); };
      const pat0 = calcPatrimonioTotal();
      o.exceso = !!abonar('500.000').error;
      o.excesoPorPoco = !!abonar('100.001').error;     // 1 peso de más: fuera de la tolerancia fina (0,5)
      o.abonoValido = !abonar('40.000').error;
      o.pagoCompleto = !abonar('100.000').error;
      o.sinTocar = getDeudorSaldo(S.deudores[0]) === 100000 && S.cuentas[0].saldo === 200000 && calcPatrimonioTotal() === pat0;
      // ── Me deben: deuda ya saldada, cualquier abono sobra ──
      S.deudores[0].movimientos.push({ id: 'm1', tipo: 'abono', monto: 100000, fecha: '2026-11-02', destino: 'cuenta:nequi', grupoId: 'g0' });
      o.saldadaRechaza = !!abonar('1.000').error;
      // ── Otras validaciones de «Me deben» (se rechazan sin tocar nada; la operación legítima pasa) ──
      preparar(); const pv = nuevaPersona('Fabi');
      S.deudores = [{ id: 'dv', personaId: pv, movimientos: [{ id: 'v0', tipo: 'prestamo', monto: 100000, fecha: '2026-11-01', fuente: 'cuenta:nequi', grupoId: 'g' }], grupos: [{ id: 'g', fecha: '2026-11-01' }] }];
      abrirDeudor('dv');
      const form = (monto, extra) => { document.getElementById('mov_monto').value = monto; document.getElementById('mov_fuente').value = 'cuenta:nequi'; document.getElementById('mov_destino').value = 'cuenta:nequi'; Object.assign(document.getElementById('mov_perdon') || {}, { checked: !!(extra && extra.perdon) }); return _planMovimiento(); };
      _abrirSheetNuevoPrestamo();
      o.prestamoSinFondos = !!form('300.000').error;      // la cuenta solo tiene 200.000
      o.prestamoConFondos = !form('150.000').error;
      closeSheet('registrar-movimiento');
      _abrirSheetAbono();
      o.perdonDeMas = !!form('100.001', { perdon: true }).error;
      o.perdonParcial = !form('30.000', { perdon: true }).error;
      o.perdonTodo = !form('100.000', { perdon: true }).error;
      document.getElementById('mov_perdon').checked = false;
      const extra = document.getElementById('mov_tiene_extra'); extra.checked = true; document.getElementById('mov_extra_monto').value = '';
      o.extraSinMonto = !!form('10.000').error;
      extra.checked = false;
      o.sinTocarOtras = getDeudorSaldo(S.deudores[0]) === 100000 && S.cuentas[0].saldo === 200000;
      closeSheet('registrar-movimiento');
      // ── Encargos: borrar lo que sostiene salidas ya hechas ──
      preparar(); const pe = nuevaPersona('Beto');
      const enc = (id, ini, movs) => ({ id, personaId: pe, nota: id, saldoInicial: ini, cuentaInicial: ini ? 'cuenta:nequi' : '', movimientos: movs });
      S.encargos = [enc('e1', 100000, [{ id: 's1', tipo: 'salida', monto: 80000, fecha: '2026-11-10', cuenta: 'cuenta:nequi', desc: 'compra' }])];
      aceptar(); await deleteMovimientoEncargo('e1', '__saldo_ini__');
      o.saldoIniBloqueado = S.encargos[0].saldoInicial === 100000;
      S.encargos = [enc('e2', 0, [{ id: 'en1', tipo: 'entrada', monto: 50000, fecha: '2026-11-05', cuenta: 'cuenta:nequi' }, { id: 'sa1', tipo: 'salida', monto: 40000, fecha: '2026-11-10', cuenta: 'cuenta:nequi' }])];
      aceptar(); await deleteMovimientoEncargo('e2', 'en1');
      o.entradaBloqueada = S.encargos[0].movimientos.length === 2;
      // legítimo: borrar la SALIDA siempre se puede, y luego la entrada
      aceptar(); await deleteMovimientoEncargo('e2', 'sa1');
      aceptar(); await deleteMovimientoEncargo('e2', 'en1');
      o.legitimoOk = S.encargos[0].movimientos.length === 0;
      // saldo inicial sin salidas: se puede quitar
      S.encargos = [enc('e3', 100000, [])]; aceptar(); await deleteMovimientoEncargo('e3', '__saldo_ini__');
      o.saldoIniLibre = S.encargos[0].saldoInicial === 0;
      // ── Botones: atenuados con la deuda/encargo en $0, normales cuando hay saldo ──
      const apagado = id => document.getElementById(id).getAttribute('aria-disabled') === 'true' && document.getElementById(id).style.opacity === '0.45';
      const normal = id => document.getElementById(id).getAttribute('aria-disabled') !== 'true' && document.getElementById(id).style.opacity === '';
      preparar(); const pb = nuevaPersona('Caro');
      S.deudores = [{ id: 'dd', personaId: pb, movimientos: [{ id: 'p1', tipo: 'prestamo', monto: 50000, fecha: '2026-11-01', fuente: 'cuenta:nequi', grupoId: 'g' }], grupos: [{ id: 'g', nombre: 'P', fechaInicio: '2026-11-01', estado: 'abierto' }] }];
      abrirDeudor('dd'); o.btnDeudaConSaldo = normal('btn-registrar-abono') && normal('btn-pagar-prestamo');
      S.deudores[0].movimientos.push({ id: 'p2', tipo: 'abono', monto: 50000, fecha: '2026-11-02', destino: 'cuenta:nequi', grupoId: 'g' });
      abrirDeudor('dd'); o.btnDeudaEnCero = apagado('btn-registrar-abono') && apagado('btn-pagar-prestamo');
      S.misDeudas = [{ id: 'md', personaId: pb, movimientos: [{ id: 'r1', tipo: 'recibido', monto: 30000, fecha: '2026-11-01', grupoId: 'g' }] }];
      abrirMiDeuda('md'); o.btnYoDebo = normal('btn-pagar-mi-deuda');
      S.misDeudas[0].movimientos.push({ id: 'r2', tipo: 'pago', monto: 30000, fecha: '2026-11-02', fuente: 'cuenta:nequi', grupoId: 'g' });
      abrirMiDeuda('md'); o.btnYoDeboEnCero = apagado('btn-pagar-mi-deuda');
      S.encargos = [{ id: 'eb', personaId: pb, nota: 'x', saldoInicial: 0, movimientos: [] }];
      abrirEncargoDetalle('eb'); o.btnEncargoVacio = apagado('enc-reubicar-link') && apagado('enc-btn-salio');
      S.encargos[0].movimientos.push({ id: 'x1', tipo: 'entrada', monto: 10000, fecha: '2026-11-03', cuenta: 'cuenta:nequi' });
      abrirEncargoDetalle('eb'); o.btnEncargoConSaldo = normal('enc-reubicar-link') && normal('enc-btn-salio');
      // ── Importar JSON: saldos negativos se rechazan; un archivo bueno pasa ──
      const base = () => ({ cuentas: [{ id: 'nequi', producto:'deposito', nombre: 'Nequi', saldo: 0 }], personas: [{ id: 'pp', nombre: 'Dani' }] });
      const bueno = Object.assign(base(), { deudores: [{ id: 'a', personaId: 'pp', movimientos: [{ id: '1', tipo: 'prestamo', monto: 100 }, { id: '2', tipo: 'abono', monto: 100 }] }] });
      o.importBueno = _validarEstructuraJSON(bueno).length === 0;
      const negDeuda = Object.assign(base(), { deudores: [{ id: 'a', personaId: 'pp', movimientos: [{ id: '1', tipo: 'prestamo', monto: 100000 }, { id: '2', tipo: 'abono', monto: 500000 }] }] });
      o.importDeudaNegativa = _validarEstructuraJSON(negDeuda).some(t => /Dani/.test(t) && /negativo/.test(t));
      const negMiDeuda = Object.assign(base(), { misDeudas: [{ id: 'a', personaId: 'pp', movimientos: [{ id: '1', tipo: 'recibido', monto: 100 }, { id: '2', tipo: 'pago', monto: 900 }] }] });
      o.importMiDeudaNegativa = _validarEstructuraJSON(negMiDeuda).length > 0;
      const negEnc = Object.assign(base(), { encargos: [{ id: 'e', personaId: 'pp', saldoInicial: 100, cuentaInicial: 'cuenta:nequi', movimientos: [{ id: 's', tipo: 'salida', monto: 300, cuenta: 'cuenta:nequi' }] }] });
      o.importEncargoNegativo = _validarEstructuraJSON(negEnc).length > 0;
      // ── Dispositivos desactualizados ──
      // (1) Abrir una hoja relee la nube (si otro dispositivo ya registró lo mismo, llega antes de que la persona decida).
      let relecturas = 0; const original = window._refrescarDesdeServidor; window._refrescarDesdeServidor = () => { relecturas++; };
      const hoja = document.querySelector('[id^="sheet-"]').id.replace('sheet-', '');
      openSheet(hoja); closeSheet(hoja); window._refrescarDesdeServidor = original;
      o.hojaRelee = relecturas === 1;
      // (2) Si aun así dos dispositivos registran el mismo abono y se fusionan, la deuda en negativo aparece en rojo en «Necesita atención».
      preparar(); const pc = nuevaPersona('Eli');
      S.deudores = [{ id: 'dn', personaId: pc, movimientos: [{ id: 'q0', tipo: 'prestamo', monto: 100000, fecha: '2026-11-01', fuente: 'cuenta:nequi', grupoId: 'g' }, { id: 'q1', tipo: 'abono', monto: 100000, fecha: '2026-11-30', destino: 'cuenta:nequi', grupoId: 'g' }, { id: 'q2', tipo: 'abono', monto: 100000, fecha: '2026-11-30', destino: 'cuenta:nequi', grupoId: 'g' }], grupos: [{ id: 'g', nombre: 'P', fechaInicio: '2026-11-01', estado: 'abierto' }] }];
      const { Reglas } = await import('/js/core/reglas.js');
      const rojos = Reglas.evaluar('atencion', _ctxReglas()).filter(i => i.regla === 'saldo-negativo');
      o.atencionNegativo = rojos.length === 1 && rojos[0].tipo === 'red' && /Eli/.test(rojos[0].texto);
      S.deudores[0].movimientos.pop();
      o.atencionLimpia = Reglas.evaluar('atencion', _ctxReglas()).filter(i => i.regla === 'saldo-negativo').length === 0;
      return o;
    });
    const esperado = { exceso: true, excesoPorPoco: true, abonoValido: true, pagoCompleto: true, sinTocar: true, saldadaRechaza: true, saldoIniBloqueado: true, entradaBloqueada: true, legitimoOk: true, saldoIniLibre: true,
      btnDeudaConSaldo: true, btnDeudaEnCero: true, btnYoDebo: true, btnYoDeboEnCero: true, btnEncargoVacio: true, btnEncargoConSaldo: true,
      importBueno: true, importDeudaNegativa: true, importMiDeudaNegativa: true, importEncargoNegativo: true,
      prestamoSinFondos: true, prestamoConFondos: true, perdonDeMas: true, perdonParcial: true, perdonTodo: true, extraSinMonto: true, sinTocarOtras: true,
      hojaRelee: true, atencionNegativo: true, atencionLimpia: true };
    Object.keys(esperado).forEach(k => { if (r[k] !== esperado[k]) fallos.push(`${k}: esperado ${esperado[k]}, obtuve ${r[k]}`); });
    h.errores.filter(e => /pageerror/.test(e)).forEach(e => fallos.push(e));
  } finally { await h.cerrar(); }
  if (fallos.length) { console.error('✖ saldos no negativos — FALLÓ:\n  ' + fallos.join('\n  ')); process.exit(1); }
  console.log('✔ saldos no negativos: 30 comprobaciones OK');
})().catch(e => { console.error(e); process.exit(1); });
