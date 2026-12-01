/* ================================================================
   EXPORTAR CSV (parte pura) — js/core/exportar-csv.js

   Armar el texto del CSV no toca el DOM ni lee globales (las pantallas lo descargan: configuracion.js), así que se prueba con datos.
   · Una celda de TEXTO que empieza por = + - @ (o tab / retorno) la leería Excel o Sheets como fórmula: se le antepone «'».
     Los MONTOS son números y no se tocan (un gasto va como -5000 y eso es un número, no una fórmula).
   · filasLibro: TODAS las entradas de plata de las cuentas (gastos, ingresos, transferencias, préstamos, abonos, encargos, intereses…),
     que es lo que realmente explica cada saldo. Más nuevas primero.
   ================================================================ */
import { exponerGlobales } from './puente.js';

export function escaparFormula(texto) {
  const t = String(texto == null ? '' : texto);
  return /^[=+\-@\t\r]/.test(t) ? "'" + t : t;
}

// `filas`: arreglos de celdas. `columnasNumero`: índices de columnas con montos (se escriben tal cual, sin escapar).
export function aCSV(filas, columnasNumero = []) {
  return filas.map((fila, i) => fila.map((v, c) => {
    const celda = (i > 0 && columnasNumero.includes(c) && typeof v === 'number') ? String(v) : escaparFormula(v);
    return '"' + celda.replace(/"/g, '""') + '"';
  }).join(',')).join('\n');
}

const TIPOS = { apertura: 'Saldo inicial', ajuste: 'Ajuste', movimiento: 'Movimiento', rendimiento: 'Intereses', cdt: 'CDT', gasto: 'Gasto', ingreso: 'Ingreso', transferencia: 'Transferencia' };

export function filasLibro(S, nombreCuenta) {
  const filas = [['Fecha', 'Cuenta', 'Tipo', 'Descripción', 'Monto', 'Módulo']];
  (S.libro || []).filter(l => l && l.cuenta).slice()
    .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
    .forEach(l => filas.push([l.fecha || '', nombreCuenta(l.cuenta), TIPOS[l.tipo] || l.tipo || '', l.desc || '', l.monto || 0, (l.origen && l.origen.modulo) || '']));
  return filas;
}

// Descarga el texto como archivo. El BOM hace que Excel respete las tildes. La URL se libera DESPUÉS: revocarla justo al hacer clic
// cancela la descarga en algunos navegadores del móvil.
export function descargarCSV(nombre, csv) {
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

exponerGlobales({ escaparFormula, aCSV, filasLibro, descargarCSV });
