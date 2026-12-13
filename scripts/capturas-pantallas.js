'use strict';
// scripts/capturas-pantallas.js (npm run capturas) — capturas de 14 pantallas en móvil (390 px) y escritorio (1280 px), con datos sintéticos y reloj fijo,
// y comparación píxel a píxel entre dos carpetas. Sirve de red al tocar CSS: un cambio que NO debe verse (renombrar clases, mover reglas de capa,
// minificar) deja las capturas idénticas; uno que sí debe verse se revisa a ojo en la carpeta de salida.
//   node scripts/capturas-pantallas.js <carpeta>                    guarda las 28 capturas (APP_ROOT=dist para probar el build)
//   node scripts/capturas-pantallas.js --comparar <carpetaA> <carpetaB>   lista las que difieren (sale con 1 si hay alguna)
// Es determinista: dos corridas sobre el mismo código dan capturas idénticas. Solo cubre pantallas (no hojas inferiores, login ni PIN).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { abrir } = require('./lib/navegador');
const { cargarApp, generar } = require(path.join(__dirname, '..', 'tests', 'support', 'datos-sinteticos.js'));
const PANTALLAS = ['inicio', 'cuentas', 'gastos', 'tarjetas', 'historial', 'alcancia', 'comprometida', 'prestamos', 'mesada', 'spotify', 'encargos', 'analisis', 'config', 'personas'];
const huella = f => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');

async function capturar(salida) {
  fs.mkdirSync(salida, { recursive: true });
  const ctx = cargarApp(); generar(ctx, { desde: '2026-01-01', dias: 300 });
  const estado = JSON.parse(JSON.stringify(ctx.S));
  for (const ancho of [390, 1280]) {
    const banco = await abrir('2026-12-12', { contexto: { viewport: { width: ancho, height: ancho > 500 ? 900 : 800 } } });
    const p = banco.page; await p.waitForTimeout(400);
    await p.evaluate(est => { Object.assign(S, est); try { _initEventListeners(); } catch (e) { /* sin sesión */ } }, estado);
    for (const n of PANTALLAS) {
      await p.evaluate(n => { try { closeAllSheets(); } catch (e) { /* */ } showScreen(n); }, n).catch(() => {});
      await p.waitForTimeout(250);
      await p.screenshot({ path: path.join(salida, `${ancho}-${n}.png`), animations: 'disabled' });
    }
    await banco.cerrar();
  }
  console.log(`${fs.readdirSync(salida).length} capturas en ${salida}`);
}

function comparar(a, b) {
  const archivos = [...new Set([...fs.readdirSync(a), ...fs.readdirSync(b)])].sort();
  const distintas = archivos.filter(f => !fs.existsSync(path.join(a, f)) || !fs.existsSync(path.join(b, f)) || huella(path.join(a, f)) !== huella(path.join(b, f)));
  console.log(distintas.length ? `${distintas.length} de ${archivos.length} difieren:\n  ` + distintas.join('\n  ') : `✅ las ${archivos.length} capturas son idénticas`);
  process.exit(distintas.length ? 1 : 0);
}

const [a, b, c] = process.argv.slice(2);
if (a === '--comparar') comparar(b, c);
else if (a) capturar(a).catch(e => { console.error(e); process.exit(1); });
else { console.error('Uso: node scripts/capturas-pantallas.js <carpeta> | --comparar <A> <B>'); process.exit(2); }
