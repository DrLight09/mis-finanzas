// scripts/pruebas-arrastre.js (npm run arrastre) — en la app REAL con un Chromium que imita un celular, cada hoja (sheet) se abre y se cierra
// con un arrastre táctil de verdad (eventos de toque del navegador) desde su agarre y desde su cuerpo. Sale con código 1 si alguna no cierra.
'use strict';
const { devices } = require('playwright');
const { iniciar } = require('./lib/navegador.js');
const dormir = ms => new Promise(r => setTimeout(r, ms));

// Teclado falso (como en pruebas-teclado.js): imita navigator.virtualKeyboard; el alto lo fija __vkSet.
function simularTeclado() {
  const vk = new EventTarget(); vk.overlaysContent = false; vk.boundingRect = { x: 0, y: 0, width: 0, height: 0, top: 0 };
  window.__vkSet = h => {
    vk.boundingRect = { x: 0, y: innerHeight - h, width: innerWidth, height: h, top: innerHeight - h };
    for (let i = 0; i < 3; i++) vk.dispatchEvent(new Event('geometrychange'));
  };
  Object.defineProperty(navigator, 'virtualKeyboard', { value: vk, configurable: true });
}

async function arrastrar(page, cdp, x, y0, y1, pausa = 12) {
  const toque = (tipo, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  await toque('touchStart', y0);
  const pasos = 14;
  for (let i = 1; i <= pasos; i++) { await toque('touchMove', y0 + ((y1 - y0) * i) / pasos); await dormir(pausa); }
  await dormir(pausa * 4);   // el dedo se detiene antes de soltar: sin empujón, decide solo la distancia
  await toque('touchEnd', y1);
}

(async () => {
  const srv = await iniciar();
  const movil = await srv.nueva('2026-11-30', { contexto: { ...devices['Pixel 7'], viewport: { width: 412, height: 839 } }, initScripts: [simularTeclado] });
  const { page } = movil;
  await page.evaluate(async () => {
    for (const g of Object.keys(Loader.GROUPS)) { try { await Loader.ensure(g); } catch (e) { /* grupo no cargable en la prueba */ } }
    const l = document.getElementById('fb-loading-screen'); if (l) l.remove();
  });
  await dormir(300);
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => document.addEventListener('touchstart', e => { window.__toqueEnCampo = !!(e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')); }, true));
  const ids = await page.evaluate(() => [...document.querySelectorAll('.overlay[id^="sheet-"]')].map(e => e.id.slice(6)));
  const fallan = [];
  for (const id of ids) {
    for (const zona of ['agarre', 'cuerpo']) {
      await page.evaluate(i => { document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open')); openSheet(i); }, id);
      await dormir(450);
      const r = await page.evaluate(i => { const s = document.querySelector('#sheet-' + i + ' .sheet'); if (!s) return null; const b = s.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), top: Math.round(b.top), h: Math.round(b.height) }; }, id);
      if (!r || r.h < 40) { continue; }
      const y0 = zona === 'agarre' ? r.top + 14 : r.top + Math.min(r.h - 20, 120);
      await page.evaluate(() => { window.__toqueEnCampo = false; });
      await arrastrar(page, cdp, r.x, y0, y0 + 330);
      await dormir(500);
      const abierta = await page.evaluate(i => document.getElementById('sheet-' + i).classList.contains('open'), id);
      if (abierta && zona === 'agarre') fallan.push(id + ' (agarre)');
      // Desde el cuerpo, un campo bajo el dedo es del campo (cursor, selección): no cuenta como fallo.
      else if (abierta) {
        // Dónde cayó el toque de verdad: el navegador «imanta» el toque al campo cercano, así que no basta con mirar el punto exacto.
        const sobreCampo = await page.evaluate(() => !!window.__toqueEnCampo);
        if (!sobreCampo) fallan.push(id + ' (cuerpo)');
      }
    }
  }
  console.log('Hojas probadas:', ids.length);
  // Con el teclado abierto: un arrastre decidido desde el agarre cierra el teclado Y la hoja; uno corto solo el teclado.
  for (const [dist, debeCerrar] of [[330, true], [30, false]]) {
    await page.evaluate(() => {
      document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
      openSheet('crear-persona-global'); document.getElementById('cpg_nombre').focus(); window.__vkSet(320);
      document.addEventListener('focusout', () => setTimeout(() => window.__vkSet(0), 120), { once: true });   // el teclado se va al soltar el foco
    });
    await dormir(700);
    const r = await page.evaluate(() => { const b = document.querySelector('#sheet-crear-persona-global .sheet').getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), top: Math.round(b.top) }; });
    await arrastrar(page, cdp, r.x, r.top + 14, r.top + 14 + dist, 60);
    await dormir(900);
    const abierta = await page.evaluate(() => document.getElementById('sheet-crear-persona-global').classList.contains('open'));
    if (abierta === debeCerrar) fallan.push('teclado abierto, arrastre de ' + dist + ' px: ' + (debeCerrar ? 'no cerró la hoja' : 'cerró la hoja sin querer'));
  }
  await movil.cerrar(); await srv.cerrar();
  if (fallan.length) { console.log('NO se cerraron arrastrando:', fallan.join(', ')); process.exit(1); }
  console.log('✔ arrastre: todas las hojas se cierran con el dedo');
})().catch(e => { console.error(e); process.exit(1); });
