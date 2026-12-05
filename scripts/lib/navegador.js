// scripts/lib/navegador.js — banco de pruebas compartido: sirve el repo con un servidor local, abre la app REAL en Chromium sin Firebase
// (bloquea todo lo que no sea localhost), puede congelar el reloj y deja listos los nombres que usan las pruebas (S, refresh, Salud, Periodo…).
// Lo usan scripts/escenarios/*. Raíz de la app: APP_ROOT, o la raíz del repo.
//
// GANCHO DE PRUEBAS: cuando se quiten los nombres globales (M6), la app debe exponer UN solo objeto, `window.__mf = { S, refresh, Loader, Salud,
// Periodo, Libro, Personas, aplicarMigraciones, materializarIntereses, _validarEstructuraJSON, mesActual }`. Mientras existan los globales no
// hace falta; si existe `__mf`, aquí se copia a `window` para que el código de las pruebas siga usando esos nombres sin cambios.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(process.env.APP_ROOT || path.join(__dirname, '..', '..'));
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.webmanifest':'application/json', '.svg':'image/svg+xml', '.png':'image/png' };
function servidor() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
  });
}
async function iniciar() {
  const srv = await servidor(); const url = 'http://localhost:' + srv.address().port + '/';
  const browser = await chromium.launch();
  return { nueva: (hoyISO, opciones) => abrirEn(browser, url, hoyISO, opciones), cerrar: async () => { await browser.close(); srv.close(); } };
}
// opciones.contexto: opciones de newContext que reemplazan a las de por defecto (p. ej. un celular emulado); opciones.initScripts: funciones que
// corren en la página antes que la app (p. ej. un teclado simulado).
async function abrirEn(browser, url, hoyISO, opciones = {}) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 2400 }, timezoneId: 'America/Bogota', ...(opciones.contexto || {}) });
  // Paciencia para PCs lentas: 60 s por acción (antes 30 s) y 60 s para que arranque la app (antes 20 s). ESPERA_MS=120000 la sube más.
  const ESPERA = Number(process.env.ESPERA_MS) || 60000;
  ctx.setDefaultTimeout(ESPERA);
  const page = await ctx.newPage();
  for (const s of opciones.initScripts || []) await page.addInitScript(s);
  const errores = [];
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text().slice(0, 200)); });
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(url)) {
      if (/js\/core\/(firebase-init|firebase-sync|pin-bio|notificaciones-push|sw-registro)\.js/.test(u)) return route.fulfill({ contentType: 'text/javascript', body: '' });
      return route.continue();
    }
    return route.abort();
  });
  if (hoyISO) { // congela el reloj del navegador
    await page.addInitScript(({ t }) => {
      const R = Date; const fijo = new R(t).getTime(); const t0 = R.now();
      class D extends R { constructor(...a) { if (a.length === 0) super(fijo + (R.now() - t0)); else super(...a); } static now() { return fijo + (R.now() - t0); } }
      window.Date = D;
    }, { t: hoyISO + 'T12:00:00-05:00' });
  }
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__mf || (typeof refresh === 'function' && typeof Salud !== 'undefined'), null, { timeout: ESPERA });
  await page.evaluate(() => { if (window.__mf) Object.assign(window, window.__mf); });
  return { page, errores, cerrar: async () => { await ctx.close(); } };
}
async function abrir(hoyISO, opciones) { const b = await iniciar(); const h = await b.nueva(hoyISO, opciones); const c = h.cerrar; h.cerrar = async () => { await c(); await b.cerrar(); }; return h; }
module.exports = { abrir, iniciar, servidor, MIME, ROOT };
