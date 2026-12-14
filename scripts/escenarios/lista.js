/* Lista de escenarios. Cada uno: { id, grupo, titulo, que, build(F) → estado, esperar, fecha? }
   `esperar`: { region: [textos que deben aparecer], no: { region: [textos que NO deben aparecer] } } — regiones definidas en verificar.js.
   `fecha`: día en que SOLO se puede ver (p. ej. «ya es 25»): verificar.js lo prueba congelando el reloj en esa fecha. */
const { Esc, cuadrarLibro, coherenciaHistorial, gastoMesEnCurso, vincularPersonas } = require('./escenarios');
// Escenarios cuyo historial de patrimonio se deja tal cual (su forma ES lo que se prueba y contradice a propósito los movimientos): ver INDICE.
const HISTORIAL_PROPIO = new Set(['salud-07-atencion-patrimonio-cae', 'proyeccion-04-irregular'].concat((process.env.HIST_PROPIO || '').split(',').filter(Boolean)));

const M = n => '$' + Math.round(n).toLocaleString('es-CO'); // $1.234.567

// Perfil sano de partida: `meses` completos con ingreso y gasto, plata en banco y ahorro, y un historial de patrimonio de 100 días.
function sano(F, { ing = 3000000, gas = 2000000, banco = 6000000, ahorro = 6000000, factorHist = 0.97, meses = 3 } = {}) {
  const e = new Esc(F);
  e.banco(banco);
  if (ahorro) e.ahorro(ahorro);
  e.meses(meses, ing, gas);
  e.hist(100, factorHist);
  return e;
}

// Un gasto fijo que vence `offDias` días desde hoy. Si ese día cae en otro mes, el del mes actual se marca pagado (para que no salga «vencido»).
function gastoFijoEn(e, nombre, monto, offDias) {
  const F = e.F, fecha = F.dia(offDias), dia = Number(fecha.slice(8, 10));
  const g = e.gastoFijo(nombre, monto, dia);
  if (fecha.slice(0, 7) !== F.hoy.slice(0, 7)) {
    const k = offDias > 0 ? F.hoy.slice(0, 7) : F.mes(1);       // mes que NO debe salir
    e.S.pagosGastosFijos[g.id + '_' + k] = { monto, fecha: F.dia(-1), nombre };
  }
  return g;
}
const mesCub = (F, off) => F.mes(off);

const L = [];
const add = (id, grupo, titulo, que, build, esperar, extra = {}) => L.push(Object.assign({ id, grupo, titulo, que, build: F => { const S = vincularPersonas(gastoMesEnCurso(build(F), F), F); if (!HISTORIAL_PROPIO.has(id)) coherenciaHistorial(S); return cuadrarLibro(S, F); }, historialPropio: HISTORIAL_PROPIO.has(id), esperar: esperar || {} }, extra));

/* ================================================================ HERO ================================================================ */
add('hero-01-sano', 'hero', 'Hero sano', 'Patrimonio positivo, liquidez holgada, sin deudas: el monto en verde y la línea de contexto vacía.',
  F => sano(F, { ing: 2600000, gas: 2500000, banco: 6000000, ahorro: 14000000, factorHist: 0.985 }).S,
  { heroEstado: [''], heroClase: ['c-green'], noHeroEstado: true,
    // Sin deudas propias: ni el pilar de Deuda ni consejo alguno habla de endeudarse (un «sin deudas» como tarjeta suelta suena a que algo falta).
    no: { pilaresTitulos: ['Deuda'], salud: ['Sin deudas propias', 'endeud', 'préstamo', 'prestarte'] } });

add('hero-02-negativo', 'hero', 'Hero negativo (rojo)', '«Debes más de lo que tienes»: patrimonio negativo → monto en rojo.',
  F => { const e = sano(F, { banco: 800000, ahorro: 0, factorHist: 1.2 }); e.yoDebo('Laura', 6000000); e.meDeben('Carlos', 500000); e.hist(100, 1.3); return e.S; },
  { heroEstado: ['Debes más de lo que tienes: $4.700.000'], heroClase: ['c-red'] });

add('hero-03-cero', 'hero', 'Hero en cero (compensado)', 'Patrimonio exactamente 0 con datos: «Lo que tienes y lo que debes se compensan».',
  F => { const e = new Esc(F); e.banco(1000000); e.yoDebo('Laura', 1000000); e.esteMes(0, 100000); e.S.gastosVar = []; return e.S; },
  { heroEstado: ['Lo que tienes y lo que debes se compensan'], heroClase: ['c-text2'] });

add('hero-04-liquidez-negativa', 'hero', 'Hero ámbar: valor pero sin liquidez', '«Tienes valor, pero tus deudas superan tu plata disponible»: patrimonio > 0 con liquidez neta < 0 (un CDT grande y una tarjeta).',
  F => { const e = sano(F, { banco: 1000000, ahorro: 0 }); e.cdt(15000000, 90); e.tarjeta({ nombre: 'Visa', cupo: 6000000, deuda: 3000000 }); e.hist(100, 0.97); return e.S; },
  { heroEstado: ['Tienes valor, pero tus deudas superan tu plata disponible en $2.000.000'], heroClase: ['c-amber'], atencion: ['Tus deudas superan la plata que tienes disponible en $2.000.000'], saludEtiqueta: ['Presión'] });

add('hero-05-prestado', 'hero', 'Hero: mucho prestado', '«Sin contar lo que te deben»: lo prestado pesa ≥ 25 % del patrimonio. Además, el consejo de Salud por mucho dinero prestado.',
  F => { const e = sano(F, { banco: 5000000, ahorro: 5000000 }); e.meDeben('Carlos', 6000000); e.hist(100, 0.97); return e.S; },
  { heroEstado: ['Sin contar lo que te deben: $10.000.000'], salud: ['Tienes mucho dinero prestado sin cobrar'], atencion: ['Carlos te debe $6.000.000'] });

add('hero-06-alcancia', 'hero', 'Hero con alcancía oculta', 'Muestra «Patrimonio visible» y el aviso de la alcancía oculta (la plata de la alcancía no entra al monto).',
  F => { const e = sano(F); e.S.alcancia = { saldoRegistrado: 800000, depositos: 2, fechaInicio: F.dia(-30), movimientos: [], historial: [] }; return e.S; },
  { heroLabel: ['Patrimonio visible'], alcancia: ['insignia de alcancía visible'] });

add('hero-07-formula-completa', 'hero', 'Hero: fórmula con todo', '«Cuentas + CDTs + Prestado − Deuda TC − Yo debo − Plata ajena».',
  F => { const e = sano(F, { banco: 8000000, ahorro: 2000000 }); e.cdt(3000000, 120); e.meDeben('Carlos', 400000); e.yoDebo('Laura', 500000); e.tarjeta({ nombre: 'Visa', cupo: 6000000, deuda: 1000000 });
    e.tarjeta({ nombre: 'Ajena', cupo: 3000000, deuda: 600000, ajena: true }); e.hist(100, 0.97); return e.S; },
  { formula: ['Cuentas + CDTs + Prestado − Deuda TC − Yo debo'] });

add('hero-08-gastos-altos', 'hero', 'Aviso: «Gastos altos» (ámbar)', 'Ya gastaste ≥ 80 % del ingreso de referencia este mes.',
  F => { const e = sano(F, { ing: 3000000, gas: 2000000, banco: 6000000, ahorro: 12000000 }); e.ingreso(0, 1, 3000000); e.gasto(0, 1, 800000); e.gasto(0, 1, 800000); e.gasto(0, 1, 800000); return e.S; },
  { indicador: ['Gastos altos'], indicadorClase: ['ix-hero-alerta-amber'] });

add('hero-09-gastas-mas', 'hero', 'Aviso: «Gastas más de lo que ingresas» (rojo)', 'El gasto del mes ya superó el ingreso de referencia → déficit seguro. También pone el estado en Atención.',
  F => { const e = sano(F, { ing: 3000000, gas: 2000000, banco: 6000000, ahorro: 6000000 }); e.ingreso(0, 1, 3000000); e.gasto(0, 1, 1100000); e.gasto(0, 1, 1100000); e.gasto(0, 1, 1100000); return e.S; },
  { indicador: ['Gastas más de lo que ingresas'], indicadorClase: ['ix-hero-alerta-red'], saludEtiqueta: ['Atención'], salud: ['Por ahora estás gastando más de lo que ingresas'],
    no: { consejos: ['CDT'] } }); // con el mes ya en déficit el «sobrante» no se bloquea

add('hero-10-sin-plata', 'hero', 'Aviso: «Sin plata disponible»', 'Sin ingresos registrados, con gastos y sin saldo.',
  F => { const e = new Esc(F); e.gasto(0, 1, 200000, 'Alimentación', 'Almuerzos'); e.S.movimientos = []; return e.S; },
  { indicador: ['Sin plata disponible'], indicadorClase: ['ix-hero-alerta-red'] });

/* ================================================================ CUENTAS ================================================================ */
add('cuentas-01-invitacion', 'cuentas', 'Inicio: «Agrega tu primera cuenta»', 'Solo existe Efectivo y no cerraste el aviso: aparece la invitación a crear una cuenta.',
  F => { const e = new Esc(F); e.efectivo(200000); e.S.invitacionCuentasOculta = false; return e.S; },
  { cuentas: ['Agrega'] });

add('cuentas-02-varias', 'cuentas', 'Resumen con cuentas, CDT y prestado', 'Un recuadro por cuenta, más Prestado y CDTs (hay una cuenta de ahorro).',
  F => { const e = sano(F, { banco: 2500000, ahorro: 4000000 }); e.efectivo(150000); e.cdt(2000000, 90); e.meDeben('Carlos', 300000); e.hist(100, 0.95); return e.S; },
  { cuentas: ['Bancolombia', 'Efectivo', 'Nu'] });

add('cuentas-03-neto-tc', 'cuentas', '«Neto de tarjetas»', 'Disponible menos la deuda TOTAL de las tarjetas, bajo Disponible/Nu libre/Efectivo.',
  F => { const e = sano(F, { banco: 5000000, ahorro: 0 }); e.tarjeta({ nombre: 'Visa', cupo: 6000000, deuda: 2000000 }); e.hist(100, 0.97); return e.S; },
  { netoTC: ['Neto de tarjetas: $3.000.000'] });

/* ================================================================ SALUD ================================================================ */
add('salud-01-sin-datos', 'salud', 'Sin datos', 'App vacía: Salud pide registrar más y Proyección muestra «Sin datos suficientes».',
  F => { const e = new Esc(F); e.S.invitacionCuentasOculta = false; return e.S; },
  { salud: ['Registra más datos para calcular tu salud financiera'], proyeccion: ['Sin datos suficientes'] });

add('salud-02-empezando-sin-ingresos', 'salud', 'Empezando (solo gastos)', 'Usuario nuevo con gastos y sin ingresos: bloque «Todavía no hay datos suficientes» con botón «Registrar ingresos».',
  F => { const e = new Esc(F); e.banco(600000); e.efectivo(80000); e.gasto(0, 1, 120000, 'Alimentación', 'Mercado'); return e.S; },
  { salud: ['Todavía no hay datos suficientes', 'Registrar ingresos'] });

add('salud-03-empezando-con-ingresos', 'salud', 'Empezando (con ingreso)', 'Usuario nuevo con ingreso registrado: el botón pasa a «Registrar gastos».',
  F => { const e = new Esc(F); e.banco(1300000); e.ingreso(0, 1, 1500000); e.gasto(0, 1, 200000, 'Alimentación', 'Mercado'); return e.S; },
  { salud: ['Todavía no hay datos suficientes', 'Registrar gastos'] });

add('salud-04-estable', 'salud', 'Estado «Estable»', 'Patrimonio plano (±3 %), reservas ≥ 3 meses, sin déficit.',
  F => sano(F, { ing: 2500000, gas: 2500000, banco: 6000000, ahorro: 14000000, factorHist: 0.985 }).S,
  { saludEtiqueta: ['Estable'], salud: ['Tus finanzas están en equilibrio'] });

add('salud-05-creciendo', 'salud', 'Estado «Creciendo»', 'Patrimonio subiendo y balance ≥ 0 en 2 de los últimos 3 meses.',
  F => sano(F, { ing: 4000000, gas: 2500000, banco: 6000000, ahorro: 14000000, factorHist: 0.78 }).S,
  { saludEtiqueta: ['Creciendo'], salud: ['Tu patrimonio va en aumento'], pilares: ['Tu patrimonio subió'] });

add('salud-06-atencion-reservas', 'salud', 'Estado «Atención» por reservas bajas', 'Reservas de 1 a 3 meses de gasto.',
  F => sano(F, { ing: 3000000, gas: 2500000, banco: 4000000, ahorro: 0, factorHist: 1.0 }).S,
  { saludEtiqueta: ['Atención'], salud: ['Tus reservas cubren menos de 3 meses de gastos'], pilares: ['Cubres 1,6 meses de gastos'] });

add('salud-07-atencion-patrimonio-cae', 'salud', 'Estado «Atención» por patrimonio cayendo', 'Patrimonio −14 % en 90 días con reservas sólidas.',
  F => sano(F, { ing: 2500000, gas: 2700000, banco: 8000000, ahorro: 10000000, factorHist: 1.16 }).S,
  { saludEtiqueta: ['Atención'], pilares: ['Tu patrimonio bajó'], pilaresTitulos: ['Flujo'],
    no: { consejos: ['CDT'], pilares: ['en déficit de los últimos'] } }); // la racha ya la dice el consejo: el pilar queda solo con el semáforo

add('salud-08-atencion-patrimonio-negativo', 'salud', 'Estado «Atención» con patrimonio negativo', 'Patrimonio < 0 pero la liquidez propia es positiva (la tarjeta es plata ajena que cuidas): no se celebra, pero tampoco es crisis.',
  F => { const e = sano(F, { banco: 2000000, ahorro: 0 }); e.tarjeta({ nombre: 'Visa compartida', cupo: 8000000, deuda: 6000000, ajena: true }); e.hist(100, 1.0); return e.S; },
  { saludEtiqueta: ['Atención'], heroEstado: ['Debes más de lo que tienes: $4.000.000'], atencion: ['Tu patrimonio es negativo: debes $4.000.000 más de lo que tienes'] });

add('salud-09-presion-liquidez', 'salud', 'Estado «Presión» por liquidez', 'Patrimonio positivo pero deudas > plata disponible. Con acciones urgentes.',
  F => { const e = sano(F, { banco: 1000000, ahorro: 0 }); e.cdt(15000000, 90); e.tarjeta({ nombre: 'Visa', cupo: 6000000, deuda: 3000000 }); e.hist(100, 0.97); return e.S; },
  { saludEtiqueta: ['Presión'], salud: ['Lo urgente primero', 'Ver y priorizar tus deudas ($3.000.000)'] });

add('salud-10-presion-racha', 'salud', 'Estado «Presión» por racha de déficit', '3 meses seguidos gastando más de lo que ingresas con menos de 1 mes de reservas.',
  F => { const e = new Esc(F); e.banco(1200000); e.meses(3, 1800000, 3000000); e.hist(100, 1.3); return e.S; },
  { saludEtiqueta: ['Presión'], salud: ['Llevas 3 meses seguidos gastando más de lo que ingresas'], atencion: ['Llevas 3 meses seguidos gastando más de lo que ingresas'],
    no: { pilares: ['en déficit de los últimos'] } });

add('salud-11-crisis', 'salud', 'Estado «Crisis»', 'Patrimonio negativo y liquidez ≤ 0. Tres acciones: deudas, cobrar, revisar gastos.',
  F => { const e = sano(F, { banco: 800000, ahorro: 0 }); e.yoDebo('Laura', 6000000); e.meDeben('Carlos', 500000); e.hist(100, 1.3); return e.S; },
  { saludEtiqueta: ['Crisis'], salud: ['Ver y priorizar tus deudas ($6.000.000)', 'Cobrar lo que te deben ($500.000)', 'Revisar tus gastos fijos y variables'], atencion: ['Tu patrimonio es negativo'],
    pilaresTitulos: ['Liquidez'], no: { pilares: ['Tus deudas superan tu plata disponible'] } }); // el consejo ya lo dice

add('salud-12-puntaje-excelente', 'salud', 'Puntaje «Excelente»', 'Score ≥ 75: anillo verde.',
  F => { const e = sano(F, { ing: 4000000, gas: 2000000, banco: 15000000, ahorro: 15000000, factorHist: 0.8 }); e.cdt(3000000, 150); e.hist(100, 0.8); return e.S; },
  { salud: ['Excelente'] });

add('salud-13-puntaje-regular', 'salud', 'Puntaje medio', 'Score entre 50 y 74: un solo veredicto (el estado); el anillo toma su color.',
  F => sano(F, { ing: 3000000, gas: 2600000, banco: 4500000, ahorro: 4500000, factorHist: 0.97 }).S,
  { salud: ['Puntaje', 'De 0 a 100'] });

add('salud-14-puntaje-bajo', 'salud', 'Puntaje bajo', 'Score < 50 con tarjeta alta y liquidez negativa: estado en rojo.',
  F => { const e = sano(F, { banco: 3000000, ahorro: 0 }); e.tarjeta({ nombre: 'Visa', cupo: 15000000, deuda: 12000000 }); e.hist(100, 1.0); return e.S; },
  { salud: ['Lo urgente primero', 'Tu deuda en TC supera 3 meses de ingresos'] });

add('salud-15-sugiere-cdt', 'salud', 'Consejo: «ponerlos en un CDT»', 'Te sobra plata por encima de 3 meses de reserva y no tienes CDT.',
  F => sano(F, { ing: 3000000, gas: 2000000, banco: 10000000, ahorro: 10000000, factorHist: 0.9 }).S,
  { salud: ['podrías ponerlos en un CDT'], consejosIr: ['cuentas/cuenta:nu'] }); // lleva al detalle de la cuenta de ahorro, donde se crea el CDT

add('salud-16-sin-ingresos', 'salud', 'Consejo: «Registra tus ingresos»', 'Hay meses de gasto y ningún ingreso registrado: el puntaje se limita a 74 y se pide registrar ingresos.',
  F => { const e = new Esc(F); e.banco(5000000); e.meses(3, 0, 2000000); e.gasto(0, 1, 300000, 'Alimentación', 'Compras del mes'); e.hist(100, 1.0); return e.S; },
  { salud: ['Registra tus ingresos y gastos para una evaluación más precisa'] });

add('salud-17-compra-grande', 'salud', 'Consejo: compra grande reciente', 'Una moto marcada como compra grande dejó las reservas bajas: se nombra y se sugiere reconstruir el fondo. En Proyección se separa de tu ritmo.',
  F => { const e = sano(F, { ing: 3000000, gas: 2000000, banco: 6000000, ahorro: 0 }); e.gasto(-1, 10, 6000000, 'Transporte', 'Moto', { grande: true }); e.hist(100, 1.5); return e.S; },
  { salud: ['Tu compra grande reciente (Moto, $6.000.000)'], proyeccion: ['Sin contar tu compra grande (Moto'] });

/* ================================================================ NECESITA ATENCIÓN ================================================================ */
add('atencion-01-runway-critico', 'atencion', 'Runway crítico', 'La liquidez cubre menos de 1 mes de gasto: «Cubres menos de 1 mes de gastos» (ámbar).',
  F => sano(F, { ing: 3000000, gas: 2500000, banco: 1500000, ahorro: 0, factorHist: 1.0 }).S,
  { atencion: ['Cubres menos de 1 mes de gastos'], atencionTipos: ['amber'] });

add('atencion-02-patrimonio-cayendo-2', 'atencion', 'Patrimonio cayendo 2 meses (ámbar)', 'Dos cierres mensuales seguidos a la baja.',
  F => { const e = sano(F, { ing: 3000000, gas: 2000000, banco: 8000000, ahorro: 9000000, factorHist: 1.0 }); e.cierres([17000000, 18000000, 19000000]); return e.S; },
  { atencion: ['Tu patrimonio lleva 2 meses seguidos bajando'], atencionTipos: ['amber'] });

add('atencion-03-patrimonio-cayendo-3', 'atencion', 'Patrimonio cayendo 3 meses (rojo)', 'Tres cierres mensuales seguidos a la baja.',
  F => { const e = sano(F, { ing: 3000000, gas: 2000000, banco: 7000000, ahorro: 8000000, factorHist: 1.0 }); e.cierres([15000000, 16500000, 18000000, 19500000]); return e.S; },
  { atencion: ['Tu patrimonio lleva 3 meses seguidos bajando'], atencionTipos: ['red'] });

add('atencion-04-racha-2', 'atencion', 'Racha de déficit: 2 meses (ámbar)', 'Dos meses seguidos gastando más de lo que ingresas, con reservas < 6 meses.',
  F => { const e = new Esc(F); e.banco(6000000); e.meses(3, [2500000, 2500000, 3500000], 3000000); e.hist(100, 1.05); return e.S; },
  { atencion: ['Llevas 2 meses seguidos gastando más de lo que ingresas'] });

add('atencion-05-racha-3', 'atencion', 'Racha de déficit: 3 meses (rojo)', 'Tres meses seguidos en déficit.',
  F => { const e = new Esc(F); e.banco(7000000); e.meses(3, 2500000, 3000000); e.hist(100, 1.1); return e.S; },
  { atencion: ['Llevas 3 meses seguidos gastando más de lo que ingresas'] });

add('atencion-06-gasto-fijo-3d', 'atencion', 'Gasto fijo vence en 3 días', '«Arriendo vence en 3 días» (ámbar).',
  F => { const e = sano(F); gastoFijoEn(e, 'Arriendo', 900000, 3); return e.S; },
  { atencion: ['Arriendo vence en 3 días ($900.000)'], atencionTipos: ['amber'] });

add('atencion-07-gasto-fijo-hoy', 'atencion', 'Gasto fijo vence hoy', '«Internet vence hoy».',
  F => { const e = sano(F); gastoFijoEn(e, 'Internet', 80000, 0); return e.S; },
  { atencion: ['Internet vence hoy ($80.000)'] });

add('atencion-08-gasto-fijo-vencido', 'atencion', 'Gasto fijo vencido sin pagar (rojo)', '«Arriendo venció hace 4 días y no está pagado». Necesita que hoy sea día 5 o posterior.',
  F => { const e = sano(F); const g = e.gastoFijo('Arriendo', 900000, Math.max(1, F.diaHoy - 4)); return e.S; },
  { atencion: ['Arriendo venció hace 4 días y no está pagado ($900.000)'], atencionTipos: ['red'] }, { minDia: 5 });

add('atencion-09-brecha-caja', 'atencion', 'Brecha de caja', 'Un gasto fijo próximo dejaría tu plata disponible en negativo: «El X tu plata disponible quedaría en −$…».',
  F => { const e = sano(F, { banco: 400000, ahorro: 0, factorHist: 1.0 }); gastoFijoEn(e, 'Arriendo', 900000, 5); return e.S; },
  { atencion: ['tu plata disponible quedaría en -$500.000 (vence Arriendo: $900.000)'], proyeccion: ['Próximos 30 días'] });

add('atencion-10-gasto-fijo-sin-dia', 'atencion', 'Gasto fijo sin día (desde el 25)', '«Ya es 25 y Gym aún no está pagado este mes». Solo aparece si hoy es día 25 o posterior.',
  F => { const e = sano(F); e.gastoFijo('Gimnasio', 120000, null, { cat: 'Salud' }); return e.S; },
  { atencion: ['aún no está pagado este mes ($120.000)'] }, { fecha: '2026-11-26', minDia: 25 });

add('atencion-11-ingreso-fijo-atrasado', 'atencion', 'Ingreso fijo atrasado', '«Sueldo debía llegar el día N y aún no lo registras». Necesita que hoy sea día 2 o posterior.',
  F => { const e = sano(F); e.ingresoFijo('Sueldo', 3000000, Math.max(1, F.diaHoy - 5)); return e.S; },
  { atencion: ['Sueldo debía llegar el día'] }, { minDia: 2 });

add('atencion-12-personas', 'atencion', 'Te deben / le debes', '«Carlos te debe…» y «Le debes … a Laura».',
  F => { const e = sano(F, { banco: 8000000, ahorro: 8000000 }); e.meDeben('Carlos', 300000); e.yoDebo('Laura', 450000); e.hist(100, 0.97); return e.S; },
  { atencion: ['Carlos te debe $300.000', 'Le debes $450.000 a Laura'] });

add('atencion-13-mesada', 'atencion', 'Mesada con pago parcial', '«Papá te debe … de la mesada de …».',
  F => { const e = sano(F); const y = Number(F.hoy.slice(0, 4)), m = Number(F.hoy.slice(5, 7)) - 2; // índice 0-11 del mes anterior
    e.S.mesadas.papa.cuotas[String(y)] = 80000;
    e.S.mesadas.papa.pagos[y + '-' + m] = { monto: 80000, pendiente: 30000, fecha: F.dia(-20), pendienteHistorial: [] }; return e.S; },
  { atencion: ['Papá te debe $30.000 de la mesada de'] });

add('atencion-14-tarjeta-cupo-casi', 'atencion', 'Tarjeta con cupo casi agotado', '≥ 85 % del cupo usado (ámbar).',
  F => { const e = sano(F, { banco: 8000000, ahorro: 8000000 }); e.tarjeta({ nombre: 'Visa', cupo: 2000000, deuda: 1800000 }); e.hist(100, 0.97); return e.S; },
  { atencion: ['Visa: cupo casi agotado (90% usado)'], atencionTipos: ['amber'] });

add('atencion-15-tarjeta-cupo-agotado', 'atencion', 'Tarjeta con cupo agotado', '100 % del cupo (rojo).',
  F => { const e = sano(F, { banco: 8000000, ahorro: 8000000 }); e.tarjeta({ nombre: 'Visa', cupo: 2000000, deuda: 2000000 }); e.hist(100, 0.97); return e.S; },
  { atencion: ['Visa: cupo agotado — deuda $2.000.000'], atencionTipos: ['red'] });

add('atencion-16-tarjeta-inactiva', 'atencion', 'Tarjeta no activa con deuda', '«…: tarjeta bloqueada con deuda de…».',
  F => { const e = sano(F, { banco: 8000000, ahorro: 8000000 }); e.tarjeta({ nombre: 'Visa vieja', cupo: 2000000, deuda: 500000, estado: 'bloqueada' }); e.hist(100, 0.97); return e.S; },
  { atencion: ['Visa vieja: tarjeta bloqueada con deuda de $500.000'] });

add('atencion-17-spotify-vencido', 'atencion', 'Cobro de Spotify vencido', '«Cobro Spotify de Ana vencido» (rojo).',
  F => { const e = sano(F); e.S.spotify.integrantes.push({ id: 'sp1', nombre: 'Ana', pagado: false, proximoPago: F.dia(-5), cuota: 12000 }); e.S.spotify.costo = 60000; return e.S; },
  { atencion: ['Cobro Spotify de Ana vencido'], atencionTipos: ['red'] });

add('atencion-18-cdt-por-vencer', 'atencion', 'CDT por vencer', 'Un CDT que vence en 3 días (ámbar).',
  F => { const e = sano(F, { banco: 8000000, ahorro: 2000000 }); e.cdt(3000000, 3); e.hist(100, 0.97); return e.S; },
  { atencion: ['CDT "Ahorro" vence en 3d'], atencionTipos: ['amber'] });

add('atencion-19-cdt-vencido', 'atencion', 'CDT vencido', '«venció — ¡libera tu plata!» (rojo).',
  F => { const e = sano(F, { banco: 8000000, ahorro: 2000000 }); e.cdt(3000000, -4, 11, 120); e.hist(100, 0.97); return e.S; },
  { atencion: ['CDT "Ahorro" venció — ¡libera tu plata!'], atencionTipos: ['red'] });

add('atencion-20-encargo-comprometido', 'atencion', 'Plata de un encargo comprometida', 'Partes de un encargo vencidas (rojo) o para mañana (ámbar).',
  F => { const e = sano(F); e.S.encargos.push({ id: 'enc1', nombre: 'Sara', nota: 'Viaje', partes: [
    { id: 'p1', desc: 'Boletos', monto: 300000, fecha: F.dia(-3), usada: false }, { id: 'p2', desc: 'Hotel', monto: 500000, fecha: F.dia(1), usada: false } ], movimientos: [] }); return e.S; },
  { atencion: ['Sara: "Boletos" ($300.000) venció hace 3d', 'Sara: "Hotel" ($500.000) es mañana'] });

/* ================================================================ PROYECCIÓN ================================================================ */
add('proyeccion-01-insuficiente', 'proyeccion', 'Tendencia en construcción', 'Menos de 30 días de historial: no se proyecta.',
  F => { const e = sano(F); e.hist(12, 0.99, 3); return e.S; },
  { proyeccion: ['Tendencia en construcción: llevas 12 de 30 días'] });

add('proyeccion-02-estimacion', 'proyeccion', 'Proyección «estimación»', 'Entre 30 y 89 días de historial.',
  F => { const e = sano(F); e.hist(50, 0.96, 2); return e.S; },
  { proyeccion: ['Basado en 50 días de historial', 'estimación'], no: { proyeccion: ['ESTABLE'] } });

add('proyeccion-03-estable', 'proyeccion', 'Proyección «ESTABLE»', '≥ 90 días de historial y ritmo consistente en los tres tercios.',
  F => { const e = sano(F, { ing: 3500000, gas: 2500000, banco: 8000000, ahorro: 10000000 }); e.hist(110, 0.85, 1); return e.S; },
  { proyeccion: ['ESTABLE', '12m'] });

add('proyeccion-04-irregular', 'proyeccion', 'Ritmo irregular', '«Tu ritmo cambió mucho entre períodos»: un tercio sube mucho, otro baja.',
  F => { const e = sano(F, { banco: 8000000, ahorro: 10000000 }); const hoyV = e.patrimonio(); e.historial(100, hoyV * 0.9, hoyV, 2, t => (t < 0.33 ? t * 1.5 : t < 0.66 ? 0.5 - (t - 0.33) * 1.5 : 0 + 0.0 + (t - 0.66) * 2.9 + 0.0)); return e.S; },
  { proyeccion: ['Tu ritmo cambió mucho entre períodos'] });

add('proyeccion-05-runway', 'proyeccion', 'Runway con fecha', '«A este ritmo, tu plata disponible duraría unos N meses, hasta …»: patrimonio bajando y liquidez positiva.',
  F => { const e = sano(F, { ing: 2000000, gas: 3000000, banco: 6000000, ahorro: 6000000 }); e.hist(100, 1.3, 2); return e.S; },
  { proyeccion: ['A este ritmo, tu plata disponible duraría unos'], no: { consejos: ['CDT'] } });

add('proyeccion-06-caja-y-deuda', 'proyeccion', 'Calendario de caja y deuda TC', 'Próximos 30 días con gasto fijo e ingreso fijo programados, y la línea «Deuda TC … ya descontada».',
  F => { const e = sano(F, { banco: 6000000, ahorro: 6000000 }); gastoFijoEn(e, 'Arriendo', 900000, 6); e.ingresoFijo('Sueldo', 3000000, Number(F.dia(12).slice(8, 10)));
    e.tarjeta({ nombre: 'Visa', cupo: 6000000, deuda: 1000000 }); e.hist(100, 0.97); return e.S; },
  { proyeccion: ['Próximos 30 días', 'Deuda TC: $1.000.000'] });

module.exports = { L, M };
