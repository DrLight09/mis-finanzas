// scripts/pruebas-foco.js (npm run foco) — M-18: con una hoja abierta, el fondo queda inerte y el foco no se escapa; al cerrar, todo vuelve.
// Chromium real contra el sitio (APP_ROOT=dist prueba lo publicado). Cubre: hoja simple, hojas apiladas, hojas abiertas con classList (sin openSheet),
// avisos y diálogo propio fuera del inerte, Tab sin salir al fondo, y el foco de regreso al botón que abrió la hoja.
'use strict';
const { abrir } = require('./lib/navegador.js');
const FONDO = ['.app > .header', '.app > #scrollArea', '.app > footer', 'body > .mas-menu'];
(async () => {
  const h = await abrir('2026-11-30');
  const fallos = [];
  try {
    const p = h.page, ok = (k, v) => { if (!v) fallos.push(k); };
    await p.waitForFunction(() => window._appFullyLoaded === true, null, { timeout: 60000 }).catch(() => {});
    await p.evaluate(() => { const l = document.getElementById('fb-loading-screen'); if (l) l.remove(); document.body.classList.remove('cargando-datos'); });
    const inertes = () => p.evaluate(f => f.map(s => { const e = document.querySelector(s); return !!(e && e.hasAttribute('inert')); }), FONDO);
    const libres = () => p.evaluate(() => ['toast-container', 'dialog-overlay'].map(id => !document.getElementById(id).closest('[inert]')));

    ok('antes: nada inerte', (await inertes()).every(v => !v));

    // 1) Hoja simple abierta desde un botón enfocado: fondo inerte, avisos y diálogo libres, foco dentro, y de vuelta al cerrar.
    await p.evaluate(() => { const b = document.createElement('button'); b.id = 'origen-prueba'; b.textContent = 'origen'; document.querySelector('.app > footer').appendChild(b); b.focus(); openSheet('gasto-var'); });
    ok('hoja abierta: fondo inerte', (await inertes()).slice(0, 3).every(Boolean));
    ok('hoja abierta: avisos y diálogo NO inertes', (await libres()).every(Boolean));
    ok('el foco entró a la hoja', await p.evaluate(() => !!document.activeElement.closest('#sheet-gasto-var')));
    // Tab muchas veces: el foco nunca cae en el fondo
    let escapo = false;
    for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => !!document.activeElement.closest('.app > .header, .app > #scrollArea, .app > footer'))) escapo = true; }
    ok('Tab no se escapa al fondo', !escapo);
    await p.evaluate(() => closeSheet('gasto-var'));
    ok('cerrada: fondo libre', (await inertes()).every(v => !v));
    ok('el foco volvió al botón de origen', await p.evaluate(() => document.activeElement && document.activeElement.id === 'origen-prueba'));

    // 2) Hojas apiladas: la de abajo queda inerte; al cerrar la de arriba, vuelve a ser interactiva y el fondo sigue inerte.
    await p.evaluate(() => { openSheet('gasto-var'); openSheet('gasto-fijo'); });
    ok('pila: la de abajo está inerte', await p.evaluate(() => document.getElementById('sheet-gasto-var').hasAttribute('inert')));
    ok('pila: la de arriba NO está inerte', await p.evaluate(() => !document.getElementById('sheet-gasto-fijo').hasAttribute('inert')));
    await p.evaluate(() => closeSheet('gasto-fijo'));
    ok('pila: al cerrar la de arriba, la de abajo vuelve', await p.evaluate(() => !document.getElementById('sheet-gasto-var').hasAttribute('inert')));
    ok('pila: el fondo sigue inerte', (await inertes()).slice(0, 3).every(Boolean));
    await p.evaluate(() => closeSheet('gasto-var'));
    ok('pila vacía: todo libre', (await inertes()).every(v => !v) && await p.evaluate(() => !document.querySelector('[inert]')));

    // 3) Hojas que se abren con classList (sin openSheet), como algunas de Personas: el observador también deja el fondo inerte.
    await p.evaluate(() => document.getElementById('sheet-sel-persona').classList.add('open'));
    await p.waitForTimeout(100);
    ok('classList: fondo inerte', (await inertes()).slice(0, 3).every(Boolean));
    ok('classList: la hoja NO está inerte', await p.evaluate(() => !document.getElementById('sheet-sel-persona').hasAttribute('inert')));
    await p.evaluate(() => document.getElementById('sheet-sel-persona').classList.remove('open'));
    await p.waitForTimeout(100);
    ok('classList: al cerrar todo libre', (await inertes()).every(v => !v));

    // 4) Lo que puso otro (arranque-ui) no se toca: si la app ya estaba inerte, cerrar una hoja no se lo quita.
    await p.evaluate(() => { document.querySelector('.app > #scrollArea').setAttribute('inert', ''); openSheet('gasto-var'); closeSheet('gasto-var'); });
    ok('no quita el inerte ajeno', await p.evaluate(() => document.querySelector('.app > #scrollArea').hasAttribute('inert')));
    ok('sin errores de página', !h.errores.some(e => /pageerror/.test(e)));
  } catch (e) { fallos.push('excepción: ' + e.message); }
  await h.cerrar();
  if (fallos.length) { console.error('FALLÓ: ' + fallos.join(' · ')); process.exit(1); }
  console.log('Foco e inerte de las hojas: OK');
})();
