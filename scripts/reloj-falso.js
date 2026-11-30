// Reloj falso para correr las pruebas «como si hoy fuera otro día»:
//   FAKE_NOW=2026-11-30T03:00:00Z TZ=America/Bogota NODE_OPTIONS="--require ./scripts/reloj-falso.js" node --test
// (o  npm run test:fecha  con FAKE_NOW en el entorno). `new Date()` y `Date.now()` arrancan en esa fecha y siguen avanzando. Sirve para cazar
// pruebas que dependen del día: el 30/31 del mes, pasadas las 7 p. m. en Colombia (UTC ya es «mañana»), el cambio de año, o con el paso de los
// meses (la protección por antigüedad de los borrados cambia el resultado si la prueba usa una fecha fija).
const Real = Date, base = Date.parse(process.env.FAKE_NOW), t0 = Real.now();
class FakeDate extends Real {
  constructor(...a) { if (a.length === 0) super(base + (Real.now() - t0)); else super(...a); }
  static now() { return base + (Real.now() - t0); }
}
global.Date = FakeDate;
