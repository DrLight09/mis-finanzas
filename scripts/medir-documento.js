// scripts/medir-documento.js (npm run medir:documento) — cuánto pesa el documento único de Firestore (`finanzas`, estado comprimido `gz1:`)
// con 1, 2, 3 y 5 años de historia sintética. El límite de Firestore es 1 MiB por documento: esto dice con cuánto margen se llega a él.
// Usa los mismos datos sintéticos (3 gastos y una transferencia al día, un ingreso y un pago fijo al mes) y el mismo códec que la app.
// El ritmo del dato sintético es mayor que el de una persona normal: es una cota superior. Uso: node scripts/medir-documento.js [--json]
'use strict';
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { cargarApp, generar } = require(path.join(__dirname, '..', 'tests', 'support', 'datos-sinteticos.js'));
const LIMITE = 1048576; // 1 MiB, el máximo de un documento de Firestore (sin contar su sobrecarga de campos)
(async () => {
  const { codificarPayload } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'core', 'payload-codec.js')).href);
  const filas = [];
  for (const anios of [1, 2, 3, 5]) {
    const ctx = cargarApp();
    generar(ctx, { desde: (2026 - anios) + '-11-01', dias: Math.round(anios * 365) });
    const estado = JSON.parse(JSON.stringify(ctx.S));
    const texto = JSON.stringify(estado);
    const t0 = process.hrtime.bigint();
    const payload = await codificarPayload(texto);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    const bytes = Buffer.byteLength(payload);
    filas.push({ anios, sinComprimirKiB: Math.round(texto.length / 1024), comprimidoKiB: Math.round(bytes / 1024), usoDelLimite: Math.round(bytes / LIMITE * 1000) / 10 + ' %', codificarMs: Math.round(ms) });
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(filas, null, 1));
  else console.table(filas);
})().catch(e => { console.error(e); process.exit(1); });
