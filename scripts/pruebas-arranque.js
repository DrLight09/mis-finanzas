// scripts/pruebas-arranque.js (npm run arranque) — Chromium real con el firebase-sync.js VERDADERO contra un Firestore simulado:
// el arranque que muestra Inicio con la copia guardada en este dispositivo mientras el servidor confirma (la app se ve pero sigue inerte y sin
// guardar), la transición al llegar el servidor, la espera agotada sin conexión y el caso sin copia (esqueleto hasta que llega el servidor).
// Se sirve el repo (o APP_ROOT=dist) con toda la red bloqueada y solo firebase-init, pin-bio, notificaciones-push y sw-registro vacíos.
'use strict';
const { chromium } = require('playwright');
const { servidor } = require('./lib/navegador.js');

async function abrirApp(browser, url, esperaMs) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 }, timezoneId: 'America/Bogota' });
  ctx.setDefaultTimeout(60000);
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  // (con la red bloqueada las fuentes y demás recursos externos fallan a propósito: no cuentan)
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push('console: ' + m.text().slice(0, 200)); });
  await page.route('**/*', route => {
    const u = route.request().url();
    if (!u.startsWith(url)) return route.abort();
    if (/js\/core\/(firebase-init|pin-bio|notificaciones-push|sw-registro)\.js/.test(u)) return route.fulfill({ contentType: 'text/javascript', body: '' });
    return route.continue();
  });
  await page.addInitScript(ms => { if (ms) window._esperaServidorMs = ms; }, esperaMs);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window._firebaseLoadData === 'function' && typeof refresh === 'function', null, { timeout: 60000 });
  // Firestore simulado: solo lo que usa el listener. El estado base es el S por defecto de la propia app (siempre válido); el dato que cambia es el valor de un bien.
  await page.evaluate(() => {
    window.__envios = [];
    window.__base = JSON.parse(JSON.stringify(S));
    window._firebase = {
      db: {}, doc: (...a) => ({ ruta: a.slice(1).join('/') }),
      onSnapshot: (ref, opts, next, error) => { window.__next = next; window.__error = error; return () => {}; },
      setDoc: async (ref, datos) => { window.__envios.push(datos); },
      runTransaction: async () => { throw new Error('sin red'); },
    };
    window._firebaseUser = { uid: 'u1' };
    window.__snap = (saldo, desdeCache, existe = true) => {
      const est = JSON.parse(JSON.stringify(window.__base)); est.bienes = [{ id: 'b1', nombre: 'Moto', valor: saldo, fecha: '2026-01-01' }];
      return { exists: () => existe, data: () => ({ payload: JSON.stringify(est), updatedAt: Date.now() - 600000, rev: 1 }), metadata: { fromCache: desdeCache, hasPendingWrites: false } };
    };
  });
  return { page, errores, cerrar: () => ctx.close() };
}

const estado = page => page.evaluate(() => {
  const app = document.querySelector('.app'), carga = document.getElementById('fb-loading-screen');
  const hero = document.querySelector('#screen-inicio .hero-amount');
  const color = hero ? getComputedStyle(hero).color : '';
  return {
    inerte: app.hasAttribute('inert'), esqueleto: document.body.classList.contains('cargando-datos'),
    barra: document.body.classList.contains('sincronizando-nube'), pantallaCarga: !!carga && carga.style.display !== 'none',
    guardado: !!window._dataLoaded, saldo: (S.bienes[0] || {}).valor, envios: window.__envios.length,
    heroTransparente: /rgba\(0, 0, 0, 0\)|transparent/.test(color),
    barraAlto: getComputedStyle(document.body, '::before').height,
  };
});
const hasta = (page, f) => page.waitForFunction(f, null, { timeout: 15000 });

(async () => {
  const srv = await servidor(); const url = 'http://localhost:' + srv.address().port + '/';
  const browser = await chromium.launch();
  const fallos = [], ok = (k, v) => { if (!v) fallos.push(k); };
  try {
    // 1) Con copia local: se ve ya (inerte, sin guardar) y al confirmar el servidor se libera, con lo que diga el servidor.
    {
      const h = await abrirApp(browser, url);
      await h.page.evaluate(() => { window._firebaseLoadData(); });
      let e = await estado(h.page);
      ok('esqueleto: al empezar hay esqueleto e inerte', e.esqueleto && e.inerte && !e.pantallaCarga);
      await h.page.evaluate(() => window.__next(window.__snap(123456, true)));
      await hasta(h.page, () => !document.body.classList.contains('cargando-datos'));
      e = await estado(h.page);
      ok('copia: ya no hay esqueleto', !e.esqueleto);
      ok('copia: se pinta con los datos de la copia', e.saldo === 123456 && !e.heroTransparente);
      ok('copia: la app sigue inerte', e.inerte);
      ok('copia: barra de sincronizando visible', e.barra && e.barraAlto === '2px');
      ok('copia: sin guardado y sin escrituras', !e.guardado && e.envios === 0);
      await h.page.waitForTimeout(400);
      ok('copia: sigue así mientras el servidor no responde', (await estado(h.page)).inerte);
      await h.page.evaluate(() => window.__next(window.__snap(222222, false)));
      await hasta(h.page, () => window._dataLoaded === true);
      await h.page.waitForTimeout(300);
      e = await estado(h.page);
      ok('servidor: la app acepta toques y se quita la barra', !e.inerte && !e.barra && !e.esqueleto);
      ok('servidor: se repinta con lo del servidor', e.saldo === 222222);
      ok('servidor: sin errores de página', h.errores.length === 0 || (console.log(h.errores), false));
      await h.cerrar();
    }
    // 2) Sin conexión: la copia se ve y pasado el plazo la app se habilita con ella.
    {
      const h = await abrirApp(browser, url, 500);
      await h.page.evaluate(() => { window._firebaseLoadData(); window.__next(window.__snap(777, true)); });
      await hasta(h.page, () => !document.body.classList.contains('cargando-datos'));
      ok('offline: dentro del plazo sigue inerte', (await estado(h.page)).inerte);
      await hasta(h.page, () => window._dataLoaded === true);
      const e = await estado(h.page);
      ok('offline: agotado el plazo se habilita con la copia', !e.inerte && !e.barra && e.saldo === 777);
      ok('offline: sin errores de página', h.errores.length === 0 || (console.log(h.errores), false));
      await h.cerrar();
    }
    // 3) Sin copia (dispositivo nuevo): esqueleto hasta que llega el servidor, y entonces sin barra ni inerte.
    {
      const h = await abrirApp(browser, url);
      await h.page.evaluate(() => { window._firebaseLoadData(); window.__next(window.__snap(0, true, false)); });
      await h.page.waitForTimeout(500);
      let e = await estado(h.page);
      ok('sin copia: sigue el esqueleto, inerte y sin barra', e.esqueleto && e.inerte && !e.barra);
      await h.page.evaluate(() => window.__next(window.__snap(555, false)));
      await hasta(h.page, () => window._dataLoaded === true);
      await h.page.waitForTimeout(300);
      e = await estado(h.page);
      ok('sin copia: llega el servidor y se muestra libre', !e.esqueleto && !e.inerte && !e.barra && e.saldo === 555);
      ok('sin copia: sin errores de página', h.errores.length === 0 || (console.log(h.errores), false));
      await h.cerrar();
    }
  } finally { await browser.close(); srv.close(); }
  if (fallos.length) { console.error('❌ Fallos:\n - ' + fallos.join('\n - ')); process.exit(1); }
  console.log('✅ TODO OK: arranque con la copia local en Chromium real (con copia, sin conexión y sin copia)');
})().catch(e => { console.error(e); process.exit(1); });
