// scripts/pruebas-reversibles.js (npm run reversibles) — el contrato común de «eliminar» (Reversibles.eliminar, js/core/utilidades-ui.js) en el
// bundle real, con Chromium: Tarjetas se carga bajo demanda (Loader) y registra sus tipos al cargarse; aquí se comprueba que ese registro funciona
// dentro del sitio publicado (en las pruebas unitarias todo está en un solo archivo y no se ve). Se toca el botón de eliminar de verdad (data-action),
// se confirma o cancela el diálogo y se mira el estado: la compra y su gasto espejo se van, el pago devuelve la plata a la cuenta, cancelar no toca nada.
'use strict';
const { abrir } = require('./lib/navegador.js');
(async () => {
  const h = await abrir('2026-11-30');
  const fallos = [];
  try {
    const p = h.page, ok = (k, v) => { if (!v) fallos.push(k); };
    await p.waitForFunction(() => window._appFullyLoaded === true, null, { timeout: 60000 }).catch(() => {});
    await p.evaluate(() => { const l = document.getElementById('fb-loading-screen'); if (l) l.remove(); document.body.classList.remove('cargando-datos'); });
    const montaje = await p.evaluate(async () => {
      await Loader.ensure('tarjetas');
      S.tarjetasCredito = [{ id: 'tcx', nombre: 'Visa X', cupo: 5000000, deuda: 0, estado: 'activa', saldoInicial: null, compras: [], pagos: [] }];
      const tc = S.tarjetasCredito[0], f = hoy();
      const compra = tcCrearCompra(tc, { desc: 'Prueba', cat: 'Ropa', fecha: f, monto: 45000 });
      S.gastosVar.push({ id: 'gx', desc: 'Prueba', monto: 45000, fecha: f, cat: 'Ropa', fuente: 'tc:tcx', clase: 'gasto', _esCompraTC: true, _tcId: 'tcx', _tcCompraId: compra.id });
      S.cuentas = [{ id: 'nequix', producto:'deposito', nombre: 'Nequi X' }]; Libro.hidratar(S);
      const fuente = 'cuenta:nequix';
      sumarFuente(fuente, 200000, Libro.origen('test')('semilla'));
      const pago = tcCrearPago(tc, { monto: 15000, fecha: f, fuente });
      descontarFuente(fuente, 15000, Libro.origen('tarjetas')(pago.id));
      S.gastosVar.push({ id: 'gp', desc: 'Pago tarjeta Visa X', monto: 15000, fecha: f, cat: 'Servicios', fuente, clase: 'neutro', _esPagoTC: true, _tcId: 'tcx', _tcPagoId: pago.id });
      const boton = (accion, id) => { const b = document.createElement('button'); b.className = 'btn-prueba'; b.setAttribute('data-action', accion); b.setAttribute('data-args', JSON.stringify(['tcx', id])); document.body.appendChild(b); return b; };
      boton('tarjetas:eliminarCompra', compra.id).id = 'b-compra'; boton('tarjetas:eliminarPago', pago.id).id = 'b-pago';
      window.__fuente = fuente;
      return { deuda: tc.deuda, saldo: getSaldoFuente(fuente) };
    });
    ok('montaje: deuda 30000 (45000 - 15000) y saldo 185000', montaje.deuda === 30000 && montaje.saldo === 185000);
    const estado = () => p.evaluate(() => ({ deuda: S.tarjetasCredito[0].deuda, saldo: getSaldoFuente(window.__fuente), gx: S.gastosVar.some(g => g.id === 'gx'), gp: S.gastosVar.some(g => g.id === 'gp'),
      vivas: S.tarjetasCredito[0].compras.filter(c => !c.eliminado).length, pagos: S.tarjetasCredito[0].pagos.filter(c => !c.eliminado).length }));
    const preguntaYResponde = async (boton, confirmar) => {
      await p.click(boton);
      await p.waitForFunction(() => document.getElementById('dialog-overlay').classList.contains('open'), null, { timeout: 8000 });
      await p.evaluate(c => _closeDialog(c), confirmar);
      await p.waitForTimeout(300);
    };
    // Cancelar no toca nada
    const antes = await estado();
    await preguntaYResponde('#b-compra', false);
    ok('cancelar la compra no cambia nada', JSON.stringify(await estado()) === JSON.stringify(antes));
    // Eliminar la compra: la deuda baja, el gasto espejo se va
    await preguntaYResponde('#b-compra', true);
    const trasCompra = await estado();
    
    ok('eliminar la compra: la deuda baja a 0 (el pago de 15000 supera lo que queda) y se va el gasto espejo', trasCompra.deuda === 0 && !trasCompra.gx && trasCompra.vivas === 0);
    // Eliminar el pago: la plata vuelve a la cuenta y la deuda sube
    await preguntaYResponde('#b-pago', true);
    const trasPago = await estado();

    ok('eliminar el pago: la plata vuelve a la cuenta y no queda gasto espejo', trasPago.saldo === 200000 && !trasPago.gp && trasPago.pagos === 0 && trasPago.deuda === 0);
    ok('el libro sigue cuadrando con los saldos', await p.evaluate(() => Libro.verificar(S).ok));
    ok('sin errores de página', !h.errores.some(e => /pageerror/.test(e)));
  } catch (e) { fallos.push('excepción: ' + e.message); }
  await h.cerrar();
  if (fallos.length) { console.error('FALLÓ: ' + fallos.join(' · ')); process.exit(1); }
  console.log('Contrato de eliminar (Reversibles) en Chromium: OK');
})();
