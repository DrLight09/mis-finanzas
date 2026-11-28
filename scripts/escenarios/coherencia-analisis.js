// scripts/escenarios/coherencia-analisis.js (npm run escenarios:coherencia) — para cada escenario, la conciliación del mes anterior de Análisis
// («¿Por qué cambió tu patrimonio?») debe dejar `sinExplicar` por debajo del umbral (UMBRALES.conciliacion.minimo). Detecta datos que no cuadran
// antes de que lleguen a la persona. Sale con código 1 si algún escenario se pasa y no está en EXCEPCIONES.
// Con VER=1 imprime la tabla completa (delta, explicado, sin explicar, gasto del mes y del anterior).
const path = require('path');
const { iniciar } = require('../lib/navegador');
const { crearFechas } = require('./escenarios');
const { L } = require('./lista');

// Excepciones a propósito. Cada una dice por qué; al resolver la causa se quita de aquí.
const EXCEPCIONES = {
  'salud-07-atencion-patrimonio-cae': 'su historial de patrimonio ES lo que se prueba y contradice los movimientos',
  'proyeccion-04-irregular': 'su historial de patrimonio ES lo que se prueba y contradice los movimientos',
  'hero-04-liquidez-negativa': 'el CDT de 15 M rinde en el mes anterior y el historial sintético no lo incluye (limitación del generador, no de la app; ver §4.3 de pendientes)',
  'salud-09-presion-liquidez': 'el CDT de 15 M rinde en el mes anterior y el historial sintético no lo incluye (limitación del generador, no de la app; ver §4.3 de pendientes)',
};

(async () => {
  const b = await iniciar(); const hoy = process.env.HOY || '2026-11-14';
  const filas = [], fallas = [];
  for (const sc of L) {
    const fecha = sc.fecha || hoy;
    const h = await b.nueva(fecha);
    const S = sc.build(crearFechas(fecha));
    await h.page.evaluate(async data => {
      try { localStorage.clear(); } catch (_) {}
      Object.keys(S).forEach(k => delete S[k]); Object.assign(S, JSON.parse(JSON.stringify(data)));
      aplicarMigraciones(S); window._appFullyLoaded = true;
      try { await Loader.ensureAll(); } catch (e) { /* lo que no cargue no cambia la conciliación */ }
      refresh(); await new Promise(r => setTimeout(r, 150));
    }, S);
    const r = await h.page.evaluate(() => {
      const m = mesActual(), c = Periodo.conciliar(Periodo.mesAnterior(m));
      const b0 = Periodo.balanceDelMes(m, undefined, { conRendimientos: true }), b1 = Periodo.balanceDelMes(Periodo.mesAnterior(m), undefined, { conRendimientos: true });
      return { umbral: (window.UMBRALES && UMBRALES.conciliacion && UMBRALES.conciliacion.minimo) || 30000,
        conc: c && { delta: Math.round(c.delta - c.base), explicado: Math.round(c.explicado), sin: Math.round(c.sinExplicar) }, gasMes: Math.round(b0.gastos.total), gasPrev: Math.round(b1.gastos.total) };
    });
    await h.cerrar();
    filas.push({ id: sc.id, ...r });
    if (r.conc && Math.abs(r.conc.sin) >= r.umbral && !EXCEPCIONES[sc.id]) fallas.push(`${sc.id}: sin explicar $${r.conc.sin} (umbral $${r.umbral})`);
    if (r.conc && Math.abs(r.conc.sin) < r.umbral && EXCEPCIONES[sc.id]) console.log(`aviso: ${sc.id} ya cuadra; quítalo de EXCEPCIONES (${EXCEPCIONES[sc.id]})`);
  }
  await b.cerrar();
  if (process.env.VER) filas.forEach(f => console.log(f.id.padEnd(38), f.conc ? `Δ${f.conc.delta} expl${f.conc.explicado} sin${f.conc.sin}` : 'sin conciliación', ' | gasto mes', f.gasMes, 'prev', f.gasPrev));
  const comprobados = filas.filter(f => f.conc).length;
  console.log(`${comprobados} escenarios con conciliación, ${fallas.length} fuera de umbral (${Object.keys(EXCEPCIONES).length} excepciones documentadas)`);
  fallas.forEach(f => console.log('  FALLA ' + f));
  process.exitCode = fallas.length ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
