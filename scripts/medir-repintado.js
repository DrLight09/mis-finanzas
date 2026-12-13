'use strict';
// scripts/medir-repintado.js (npm run repintado) — cuánto tarda refresh() (lo que corre tras cada guardado) con 5 años de datos sintéticos,
// en Chromium con la CPU frenada (4× por defecto, parecido a un celular de gama media; NO es un celular real) y con el viewport de celular.
// Mediana de 5 repintados por pantalla. Sirve para comprobar que un cambio (o un rediseño) no empeora los tiempos: referencia 2026-12-12 con la
// memoria de Periodo.conMemoria: entre 63 y 146 ms según la pantalla (varía ±25 % entre corridas); sin ella eran 211 a 318 ms.
//   node scripts/medir-repintado.js [freno=4]        APP_ROOT=dist para medir el build
const path = require('node:path');
const { abrir } = require('./lib/navegador');
const { cargarApp, generar } = require(path.join(__dirname, '..', 'tests', 'support', 'datos-sinteticos.js'));
const FRENO = Number(process.argv[2]) || 4;
(async () => {
  const ctx = cargarApp(); generar(ctx, { desde: '2021-12-12', dias: 1826 });
  const estado = JSON.parse(JSON.stringify(ctx.S));
  const banco = await abrir('2026-12-12', { contexto: { viewport: { width: 390, height: 800 } } });
  const p = banco.page; await p.waitForTimeout(400);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: FRENO });
  const res = await p.evaluate(async est => {
    Object.assign(S, est); try { _initEventListeners(); } catch (e) { /* sin sesión */ }
    const out = {};
    for (const pantalla of ['inicio', 'gastos', 'analisis', 'cuentas']) {
      showScreen(pantalla); await new Promise(r => setTimeout(r, 300));
      const t = []; for (let i = 0; i < 5; i++) { const a = performance.now(); refresh(); t.push(performance.now() - a); }
      t.sort((x, y) => x - y); out[pantalla] = Math.round(t[2]);
    }
    return out;
  }, estado);
  console.log(`refresh() con 5 años, CPU ${FRENO}× más lenta (mediana, ms):`, res);
  await banco.cerrar();
})().catch(e => { console.error(e); process.exit(1); });
