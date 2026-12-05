// scripts/pruebas-buscador.js (npm run buscador) — el buscador global en un Chromium real: teclado, «Ver los N», orden y navegación
// a un módulo que carga bajo demanda (Préstamos). Sale con código 1 si algo falla.
'use strict';
const { abrir } = require('./lib/navegador.js');

(async () => {
  const h = await abrir('2026-11-30');
  const fallos = [];
  try {
    const p = h.page;
    // En un equipo lento la app termina de cargar (datos locales, módulos en segundo plano) DESPUÉS de abrirse y puede reemplazar S:
    // se espera a que termine y los datos se siembran justo antes de buscar.
    await p.waitForFunction(() => window._appFullyLoaded === true, null, { timeout: 60000 }).catch(() => { /* se sigue: la siembra de abajo es la que importa */ });
    const sembrar = () => p.evaluate(() => {
      S.movimientos = Array.from({ length: 12 }, (_, i) => ({ id: 'm' + i, desc: 'almuerzo ' + i, fecha: '2026-0' + (1 + i % 9) + '-1' + (i % 9), monto: 1000 + i, fuente: 'efectivo' }));
      let persona = (S.personas || []).find(x => x.nombre === 'Zulema');
      if (!persona) persona = Personas.crear({ nombre: 'Zulema' }).persona;
      S.deudores = [{ id: 'dz', personaId: persona.id, movimientos: [{ id: 'z0', tipo: 'prestamo', monto: 7000, fecha: '2026-11-01', nota: 'rifa', fuente: 'efectivo', grupoId: 'g' }], grupos: [{ id: 'g', fecha: '2026-11-01' }] }];
    });
    const esperarResultados = async (texto) => {
      await sembrar();
      await p.fill('#busqueda-input', texto);
      try { await p.waitForSelector('button.busqueda-item', { timeout: 45000 }); }
      catch (e) {
        const estado = await p.evaluate(() => ({ abierto: document.getElementById('busqueda-overlay').classList.contains('open'), html: document.getElementById('busqueda-resultados').innerHTML.slice(0, 200), movs: (S.movimientos || []).length }));
        throw new Error('sin resultados para «' + texto + '»: ' + JSON.stringify(estado) + ' · errores: ' + h.errores.join(' | '));
      }
    };
    await p.evaluate(() => { const l = document.getElementById('fb-loading-screen'); if (l) l.remove(); }); // la pantalla de carga previa a la app tapa los clics
    const ok = (k, v) => { if (!v) fallos.push(k); };
    await p.click('#btn-buscar-global');
    ok('foco en el campo', await p.evaluate(() => document.activeElement.id === 'busqueda-input'));
    ok('diálogo modal con nombre', await p.evaluate(() => { const o = document.getElementById('busqueda-overlay'); return o.getAttribute('role') === 'dialog' && o.getAttribute('aria-modal') === 'true' && !!o.getAttribute('aria-label'); }));
    await esperarResultados('almuerzo');
    ok('8 por grupo', await p.locator('button.busqueda-item').count() === 8);
    const fechas = await p.evaluate(() => window._busquedaResultados.map(r => r.fecha));
    ok('más reciente primero', JSON.stringify(fechas) === JSON.stringify([...fechas].sort().reverse()));
    await p.keyboard.press('ArrowDown');
    ok('↓ lleva el foco al primer resultado', await p.evaluate(() => document.activeElement.classList.contains('busqueda-item')));
    await p.click('.busqueda-ver-mas');
    ok('«Ver los 12» muestra todos', await p.locator('button.busqueda-item').count() === 12);
    await p.keyboard.press('Escape');
    ok('Esc cierra y devuelve el foco', await p.evaluate(() => !document.getElementById('busqueda-overlay').classList.contains('open') && document.activeElement.id === 'btn-buscar-global'));
    // Por monto, y abrir un préstamo (módulo lazy) con Enter
    await p.click('#btn-buscar-global');
    await esperarResultados('7.000');
    ok('monto encuentra el préstamo', await p.evaluate(() => window._busquedaResultados.some(r => r.navTipo === 'prestamo_movimiento')));
    await esperarResultados('rifa');
    await p.press('#busqueda-input', 'Enter');
    await p.waitForFunction(() => document.getElementById('screen-prestamos').classList.contains('active') && /Zulema/.test(document.body.innerText), null, { timeout: 20000 }).catch(() => fallos.push('Enter no abrió el deudor'));
    h.errores.filter(e => /pageerror/.test(e)).forEach(e => fallos.push(e));
  } finally { await h.cerrar(); }
  if (fallos.length) { console.error('✖ buscador — FALLÓ:\n  ' + fallos.join('\n  ')); process.exit(1); }
  console.log('✔ buscador: teclado, orden, «Ver más», monto y navegación OK');
})().catch(e => { console.error(e); process.exit(1); });
