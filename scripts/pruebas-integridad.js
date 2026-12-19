// scripts/pruebas-integridad.js (npm run integridad) — la tarjeta «Integridad de tus datos» de Configuración en un Chromium real (con APP_ROOT=dist
// prueba lo publicado): con datos sanos dice «Todo en orden»; con una pata del libro sin su registro avisa del problema grave y ofrece copiar el informe.
'use strict';
const { abrir } = require('./lib/navegador.js');
(async () => {
  const h = await abrir('2026-11-30');
  const fallos = [];
  try {
    const p = h.page, ok = (k, v) => { if (!v) fallos.push(k); };
    await p.waitForFunction(() => window._appFullyLoaded === true, null, { timeout: 60000 }).catch(() => {});
    await p.evaluate(() => { const l = document.getElementById('fb-loading-screen'); if (l) l.remove(); document.body.classList.remove('cargando-datos'); });
    await p.evaluate(() => { showScreen('config'); });
    await p.waitForSelector('#cfg-integridad .cfg-tamano-titulo', { timeout: 30000 });
    const texto = () => p.evaluate(() => document.getElementById('cfg-integridad').innerText);
    let t = await texto();
    ok('título', /Integridad de tus datos/.test(t));
    ok('datos sanos: todo en orden', /Todo en orden/.test(t));
    ok('sin botón de copiar si todo está bien', await p.locator('[data-integridad="copiar"]').count() === 0);
    // Rompe a propósito: una pata del libro sin su registro.
    await p.evaluate(() => { const c = S.cuentas[0] || (S.cuentas = [{ id: 'zz', nombre: 'Prueba', producto:'ahorros', saldo: 0 }])[0];
      Libro.registrar('cuenta:' + c.id, -1234, { tipo: 'gasto', fecha: '2026-11-01', origen: { modulo: 'gastos', ref: 'sin-registro' } }, S); });
    await p.click('[data-integridad="revisar"]');
    t = await texto();
    ok('detecta el problema grave', /problemas? graves?/.test(t) && /sin-registro/.test(t));
    ok('ofrece copiar el informe', await p.locator('[data-integridad="copiar"]').count() === 1);
    ok('sin errores de página', !h.errores.some(e => /pageerror/.test(e)));
  } catch (e) { fallos.push('excepción: ' + e.message); }
  await h.cerrar();
  if (fallos.length) { console.error('FALLÓ: ' + fallos.join(' · ')); process.exit(1); }
  console.log('Integridad en Configuración: OK');
})();
