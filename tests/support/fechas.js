'use strict';
// Fechas «de hoy» para las pruebas, en hora LOCAL (como las usa la app). No usar `new Date().toISOString().slice(0, 10)`: da la fecha en UTC y,
// pasadas las 7 p. m. en Colombia, ya es «mañana». Tampoco fijar una fecha como '2026-10-13' en una prueba que pase por la protección por
// antigüedad de los borrados: con el tiempo el movimiento deja de ser reciente y la prueba falla sola.
const dos = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
const hoyLocal = () => iso(new Date());
const haceDias = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
module.exports = { hoyLocal, haceDias };
