// Comprueba en la página real que el 4x1000 se cobra y se devuelve en los flujos que antes no lo tenían: Me deben (prestar), Yo debo (pagar) y pago de tarjeta.
// Con 1.000.000 en una cuenta de ahorros sin tope exento: prestar 100.000 deja 899.600 y revertir devuelve todo.
const { abrir } = require('./lib/navegador.js');
(async () => {
  const h = await abrir('2026-12-19'); const out = {};
  try {
    out.r = await h.page.evaluate(async () => {
      for (const g of Object.keys(Loader.GROUPS)) { try { await Loader.ensure(g); } catch (e) {} }
      const o = {};
      const aceptar = () => setTimeout(() => _closeDialog(true), 30);
      const saldo = id => Libro.saldo('cuenta:' + id);
      const preparar = () => {
        S.cuentas = [{ id: 'efectivo', producto: 'efectivo', nombre: 'Efectivo', movimientos: [] }, { id: 'bc', producto: 'ahorros', nombre: 'Bancolombia', emisor: 'bancolombia', movimientos: [] }];
        S.libro = []; S.libro.push({ id: 'ap', fecha: '2026-12-01', cuenta: 'cuenta:bc', monto: 1000000, tipo: 'apertura', origen: { modulo: 'prueba' } });
        S.gmf = { activo: true, esquema: 'marcada', cuentaMarcada: null };
        S.deudores = []; S.misDeudas = []; S.tarjetasCredito = []; S.tcMovimientos = []; Libro.hidratar(S);
      };
      const ok = () => Libro.verificar(S).ok;
      // ── A) Me deben: prestar 100.000
      preparar();
      const pid = Personas.crear({ nombre: 'Ana' }).persona.id;
      S.deudores = [{ id: 'd1', personaId: pid, movimientos: [], grupos: [] }];
      abrirDeudor('d1'); _abrirSheetNuevoPrestamo();
      document.getElementById('mov_monto').value = '100.000'; document.getElementById('mov_fuente').value = 'cuenta:bc'; document.getElementById('mov_fecha').value = '2026-12-19';
      const plan = _planMovimiento(); o.A_planError = plan.error || null;
      _aplicarPrestamo(plan);
      o.A_saldo = saldo('bc'); o.A_libroOk = ok();
      const m = S.deudores[0].movimientos[0];
      _revertirMovimientoDeudor(S.deudores[0], m); S.deudores[0].movimientos = [];
      o.A_saldoTrasRevertir = saldo('bc'); o.A_libroOkRev = ok();
      Plata.devolverGmfDe({ origen: { modulo: 'prestado', ref: m.id } }); o.A_gmfDobleRev = saldo('bc'); // idempotente: pedir la devolución otra vez no suma de más

      // ── B) Saldo insuficiente por el 4x1000: 999.800 con 1.000.000 → 999.800+3.999,2 > 1.000.000
      preparar(); S.deudores = [{ id: 'd1', personaId: pid, movimientos: [], grupos: [] }];
      abrirDeudor('d1'); _abrirSheetNuevoPrestamo();
      document.getElementById('mov_monto').value = '999.800'; document.getElementById('mov_fuente').value = 'cuenta:bc'; document.getElementById('mov_fecha').value = '2026-12-19';
      o.B_rechaza = !!_planMovimiento().error;
      // ── C) Tarjeta: pago de 200.000
      preparar();
      S.tarjetasCredito = [{ id: 'tc1', nombre: 'Visa', cupo: 5000000, pagos: [], compras: [] }];
      const tc = S.tarjetasCredito[0]; tcCrearCompra(tc, { monto: 300000, fecha: '2026-12-10', desc: 'Compra' }); tcRecalcular(tc);
      abrirPagarTC ? abrirPagarTC('tc1') : 0;
      document.getElementById('ptc_monto').value = '200.000'; document.getElementById('ptc_fecha').value = '2026-12-19';
      const sel = document.getElementById('ptc_fuente'); sel.innerHTML = '<option value="cuenta:bc">bc</option>'; sel.value = 'cuenta:bc';
      confirmarPagarTC();
      o.C_saldo = saldo('bc'); o.C_libroOk = ok();
      const pago = tc.pagos[0]; o.C_pago = !!pago;
      if (pago) { aceptar(); await eliminarPagoTC('tc1', pago.id); await new Promise(r => setTimeout(r, 200)); }
      o.C_saldoTrasEliminar = saldo('bc'); o.C_libroOkRev = ok();
      // ── D) Yo debo: pagar 50.000
      preparar();
      const pm = Personas.crear({ nombre: 'Beto' }).persona.id;
      S.misDeudas = [{ id: 'md1', personaId: pm, movimientos: [{ id: 'r0', tipo: 'recibido', monto: 200000, fecha: '2026-12-01', grupoId: 'g' }], grupos: [{ id: 'g', fecha: '2026-12-01' }] }];
      abrirMiDeuda('md1');
      abrirMovimientoMiDeuda('pago');
      document.getElementById('md_monto').value = '50.000'; document.getElementById('md_cuenta').value = 'cuenta:bc'; document.getElementById('md_fecha').value = '2026-12-19';
      const pl = _planMovimientoMiDeuda(); o.D_planError = pl && pl.error || null;
      if (pl && !pl.error) {
        _aplicarMovimientoMiDeuda(pl);
        o.D_saldo = saldo('bc'); o.D_libroOk = ok();
        const mm = S.misDeudas[0].movimientos.find(x => x.tipo === 'pago');
        _revertirMovimientoMiDeuda(mm);
        o.D_saldoTrasRev = saldo('bc'); o.D_libroOkRev = ok();
      }
      return o;
    });
    out.errores = h.errores;
  } finally { await h.cerrar(); }
  const r = out.r || {}, esp = { A_saldo: 899600, A_saldoTrasRevertir: 1000000, A_gmfDobleRev: 1000000, B_rechaza: true, C_saldo: 799200, C_saldoTrasEliminar: 1000000, D_saldo: 949800, D_saldoTrasRev: 1000000 };
  const fallas = Object.entries(esp).filter(([k, v]) => r[k] !== v).map(([k, v]) => k + ': esperado ' + v + ', salió ' + r[k]);
  ['A_libroOk', 'A_libroOkRev', 'C_libroOk', 'C_libroOkRev', 'D_libroOk', 'D_libroOkRev'].forEach(k => { if (r[k] !== true) fallas.push(k + ': el libro no cuadra'); });
  if (fallas.length) { console.log('FALLÓ el 4x1000 en los flujos:\n  ' + fallas.join('\n  ')); process.exit(1); }
  console.log('✔ 4x1000: préstamo (me deben y yo debo) y pago de tarjeta lo cobran, lo devuelven al eliminar y el libro cuadra');
})();
