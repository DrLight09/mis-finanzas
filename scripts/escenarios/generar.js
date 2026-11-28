#!/usr/bin/env node
/* Genera los respaldos de prueba de Inicio.
     node generar.js [AAAA-MM-DD] [carpeta-salida]
   Sin argumentos: usa la fecha de HOY (zona America/Bogota) y escribe en escenarios-generados/ (raíz del repo, ignorada por git).
   Importante: las fechas de cada respaldo son relativas al día que pases aquí; impórtalos el mismo día en que los generas. */
const fs = require('fs'), path = require('path');
const { crearFechas } = require('./escenarios');
const { L } = require('./lista');

const hoyISO = process.argv[2] || new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const salida = path.resolve(process.argv[3] || path.join(__dirname, '..', '..', 'escenarios-generados')); // carpeta ignorada por git
if (!/^\d{4}-\d{2}-\d{2}$/.test(hoyISO)) { console.error('La fecha debe ser AAAA-MM-DD'); process.exit(1); }
fs.mkdirSync(salida, { recursive: true });
fs.readdirSync(salida).filter(f => f.endsWith('.json')).forEach(f => fs.unlinkSync(path.join(salida, f)));

const F = crearFechas(hoyISO);
const GRUPOS = { hero: 'Hero (monto y avisos de arriba)', cuentas: 'Resumen de cuentas', salud: 'Salud financiera', atencion: 'Necesita atención', proyeccion: 'Proyección' };
const filas = {};
L.forEach(sc => {
  const S = sc.build(F);
  fs.writeFileSync(path.join(salida, sc.id + '.json'), JSON.stringify(S, null, 2));
  const nota = sc.minDia && F.diaHoy < sc.minDia ? ` ⚠ Hoy es día ${F.diaHoy}: este escenario solo se ve a partir del día ${sc.minDia} del mes.` : '';
  const notaHist = sc.historialPropio ? ' ℹ Su historial de patrimonio es el que se prueba y no cuadra con los movimientos: en Análisis, «¿Por qué cambió tu patrimonio?» mostrará plata «sin explicar» (a propósito).' : '';
  (filas[sc.grupo] = filas[sc.grupo] || []).push(`- **\`${sc.id}.json\`** — ${sc.titulo}. ${sc.que}${nota}${notaHist}`);
});
let md = `# Escenarios de Inicio — generados para el ${hoyISO}\n\nCada archivo es un respaldo completo que deja Inicio en un estado concreto. Las fechas son relativas al ${hoyISO}.\n`;
Object.keys(GRUPOS).forEach(g => { if (filas[g]) md += `\n## ${GRUPOS[g]}\n\n${filas[g].join('\n')}\n`; });
fs.writeFileSync(path.join(salida, 'INDICE.md'), md);
console.log(`${L.length} escenarios escritos en ${salida} (fecha base ${hoyISO}); índice en ${path.join(salida, 'INDICE.md')}`);
